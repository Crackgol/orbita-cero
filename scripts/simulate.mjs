#!/usr/bin/env node
/**
 * Simulador de economía de Órbita Cero (56 días = una temporada).
 * Ejecuta una política de jugador activo sencilla sobre el motor real y compara
 * la curva resultante con la curva de referencia del GDD (sección 8.7).
 *
 * Uso: npm run simulate
 */
import * as E from '../src/core/engine.js';
import { BUILDINGS, BUILDING_ORDER, TECH_ORDER, MAP_NODE_BY_ID, NODE_TYPES, CONTROL_HOLD_MS } from '../src/core/data.js';
import { fleetValue } from '../src/core/combat.js';
import { GDD_PROGRESSION_CURVE } from '../src/core/formulas.js';

const DAY = 24 * 3600 * 1000;
const STEP = 15 * 60 * 1000; // decisiones cada 15 minutos simulados
const TOTAL_DAYS = 56;
const T0 = Date.UTC(2026, 0, 5, 8, 0, 0);

const state = E.createNewGame({ now: T0, faction: 'cartografos', stationName: 'Simulación' });
E.completeOnboarding(state, { faction: 'cartografos', stationName: 'Simulación' });
E.consumeReport(state, T0);

const UPGRADE_SCORE = {
  command: 100,
  hydro: 90,
  warehouse: 82,
  dock: 78,
  genetics: 70,
  lab: 64,
  shipyard: 40,
  comms: 25,
  gates: 20,
  shieldGen: 18,
};

function totalProductionPerHour(now) {
  const { rates } = E.getProduction(state, now);
  let total = 0;
  for (const [res, rate] of Object.entries(rates)) {
    if (res === 'victory') continue;
    total += rate;
  }
  return total;
}

function tryDecisions(now) {
  // 1. Investigación (una a la vez)
  for (const techId of TECH_ORDER) {
    const info = E.getResearchInfo(state, techId);
    if (info.can) {
      E.startResearch(state, techId, now);
      break;
    }
  }

  // 1b. Fabricar Componentes si la siguiente tecnología los necesita.
  for (const techId of TECH_ORDER) {
    const info = E.getResearchInfo(state, techId);
    if (info.completed) continue;
    if (!info.active) {
      const missing = Math.ceil((info.cost.components || 0) - (state.resources.components || 0));
      if (missing > 0) {
        try {
          E.craft(state, 'components', missing, now);
        } catch {
          // faltan Metal o Cristal
        }
      }
    }
    break;
  }

  // 2. Gestión de rutas: asignar los cupos del Muelle a los sectores con
  //    producción más útil (primero Cristal, luego Metal, Combustible...).
  //    En el juego esto se hace a mano desde el Mapa; el simulador lo automatiza.
  const routePriority = { metal: 10, crystal: 9.5, fuel: 6, food: 4, biomaterial: 3, credits: 2, influence: 1, victory: 1 };
  const routeScore = (id) => {
    const node = MAP_NODE_BY_ID[id];
    const yields = NODE_TYPES[node.type]?.yield || {};
    return Math.max(0, ...Object.entries(yields).map(([res, v]) => (routePriority[res] || 1) + v / 100));
  };
  const routeLimit = E.getRouteLimit(state);
  const ownedSectors = Object.keys(state.sectors)
    .filter((id) => id !== 'home' && state.sectors[id].owner === 'player')
    .sort((a, b) => routeScore(b) - routeScore(a));
  // Un cupo por tipo de recurso (oro, cristal, combustible...) antes de duplicar.
  const wanted = new Set();
  const chosenResources = new Set();
  for (const id of ownedSectors) {
    if (wanted.size >= routeLimit) break;
    const node = MAP_NODE_BY_ID[id];
    const yields = NODE_TYPES[node.type]?.yield || {};
    const primary = Object.keys(yields).sort((a, b) => (routePriority[b] || 0) - (routePriority[a] || 0))[0] || 'none';
    if (chosenResources.has(primary)) continue;
    chosenResources.add(primary);
    wanted.add(id);
  }
  for (const id of ownedSectors) {
    if (wanted.size >= routeLimit) break;
    wanted.add(id);
  }
  for (const id of ownedSectors) {
    const sector = state.sectors[id];
    const shouldBeActive = wanted.has(id);
    if (sector.route === shouldBeActive) continue;
    if (!shouldBeActive) {
      try {
        E.toggleRoute(state, id, now);
      } catch {
        // ruta bloqueada
      }
      continue;
    }
    if (E.getActiveRoutesCount(state) >= routeLimit) {
      // liberar el cupo de la ruta activa con menor prioridad
      const active = ownedSectors.filter((other) => state.sectors[other].route).reverse();
      const victim = active.find((other) => !wanted.has(other)) || active[0];
      if (victim) {
        try {
          E.toggleRoute(state, victim, now);
        } catch {
          // ignorar
        }
      }
    }
    try {
      E.toggleRoute(state, id, now);
    } catch {
      // sin cupo
    }
  }

  // 2b. Mercado: vender excedentes de recursos que no sean Metal y comprar
  //     Metal (el cuello de botella de casi todas las mejoras).
  try {
    const cap = E.getCapacity(state);
    const metalStock = state.resources.metal || 0;
    const metalTarget = cap * 0.3;
    if (metalStock < metalTarget * 0.8) {
      for (const res of ['crystal', 'food', 'fuel']) {
        const stock = state.resources[res] || 0;
        if (stock > cap * 0.6) {
          const excess = Math.floor(stock - cap * 0.4);
          const qty = Math.min(excess, 300);
          if (qty > 0) E.sellResource(state, res, qty, now);
        }
      }
      const price = E.getMarketPrices(state, now).metal.buy;
      const room = Math.max(0, Math.floor(metalTarget - (state.resources.metal || 0)));
      const affordable = Math.floor((state.resources.credits || 0) / price);
      const qty = Math.min(room, affordable, 150);
      if (qty > 0) E.buyResource(state, 'metal', qty, now);
    }
  } catch {
    // sin créditos o almacén lleno
  }

  // 5. Mejoras de edificios: mientras haya cola libre y algo asequible
  for (let guard = 0; guard < 5; guard++) {
    if (E.activeBuildingEvents(state).length >= E.getQueueSlots(state)) break;
    const options = BUILDING_ORDER.map((id) => ({ id, info: E.getUpgradeInfo(state, id) }))
      .filter(({ info }) => info.can)
      .sort((a, b) => {
        let scoreA = UPGRADE_SCORE[a.id] || 10;
        let scoreB = UPGRADE_SCORE[b.id] || 10;
        // Priorizar el Muelle si hay rutas llenas y sectores propios esperando.
        const playerSectors = Object.values(state.sectors).filter((s) => s.owner === 'player').length;
        const routesFull = E.getActiveRoutesCount(state) >= E.getRouteLimit(state);
        if (routesFull && playerSectors > E.getActiveRoutesCount(state)) {
          if (a.id === 'dock') scoreA += 90;
          if (b.id === 'dock') scoreB += 90;
        }
        // Priorizar Almacén si algún recurso está cerca del tope.
        const cap = E.getCapacity(state);
        const nearFull = Object.values(state.resources).some((v) => v > cap * 0.85);
        if (nearFull && a.id === 'warehouse') scoreA += 60;
        if (nearFull && b.id === 'warehouse') scoreB += 60;
        // Laboratorio y Astillero solo interesan una vez desbloqueados.
        if (a.id === 'lab' && a.info.currentLevel >= 1) scoreA -= 45;
        if (b.id === 'lab' && b.info.currentLevel >= 1) scoreB -= 45;
        if (a.id === 'shipyard' && a.info.currentLevel >= 1) scoreA -= 35;
        if (b.id === 'shipyard' && b.info.currentLevel >= 1) scoreB -= 35;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.info.timeSec - b.info.timeSec;
      });
    if (!options.length) break;
    try {
      E.startUpgrade(state, options[0].id, now);
    } catch {
      break;
    }
  }

  // 5. Sectores neutros adyacentes (reclamar activa ruta si hay muelle libre)
  const neutralCandidates = Object.keys(state.sectors)
    .filter((id) => id !== 'home')
    .filter((id) => {
      const sector = state.sectors[id];
      const node = MAP_NODE_BY_ID[id];
      if (sector.owner !== 'neutral' || !sector.discovered) return false;
      return node.links.some((link) => state.sectors[link].owner === 'player');
    });
  for (const id of neutralCandidates) {
    try {
      E.claimSector(state, id, now);
    } catch {
      // sin recursos o sin ruta: se intentará más adelante
    }
  }

  // 6. Asaltar objetivos piratas solo cuando la simulación previa es favorable.
  const pirateTargets = E.getPirateTargets(state)
    .filter((t) => E.predictSectorAttack(state, t.nodeId).prediction.tone === 'good')
    .sort((a, b) => a.garrisonValue - b.garrisonValue);
  for (const target of pirateTargets) {
    try {
      const preview = E.predictSectorAttack(state, target.nodeId);
      if (preview.prediction.tone !== 'good') continue;
      E.attackSector(state, target.nodeId, now);
    } catch {
      // flota insuficiente
    }
  }

  // 7. Reponer flota en el Astillero solo con el excedente claro de recursos
  //    (para no competir con las mejoras de edificios).
  if ((state.buildings.shipyard?.level || 0) >= 1 && fleetValue(state.fleet) < 1600) {
    const info = E.getShipBuildInfo(state, 'caza', 1);
    if (
      info.can &&
      state.resources.metal >= info.cost.metal + 260 &&
      state.resources.crystal >= info.cost.crystal + 70
    ) {
      try {
        E.buildShips(state, 'caza', 1, now);
      } catch {
        // sin recursos
      }
    }
  }
}

const targetByDay = new Map(GDD_PROGRESSION_CURVE.map((p) => [p.day, p]));
const rows = [];

for (let step = 0; step < (TOTAL_DAYS * DAY) / STEP; step++) {
  const now = T0 + (step + 1) * STEP;
  E.advanceTime(state, now);
  tryDecisions(now);

  // Una vez al día (al final del día simulado) tomamos una foto.
  if ((step + 1) % (DAY / STEP) === 0) {
    const day = (step + 1) / (DAY / STEP);
    const target = targetByDay.get(day);
    const prod = totalProductionPerHour(now);
    const owned = Object.values(state.sectors).filter((s) => s.owner === 'player').length;
    const activeRoutes = E.getActiveRoutesCount(state);
    rows.push({
      day,
      commandLevel: state.buildings.command.level,
      productionPerHour: Math.round(prod),
      targetLevel: target?.commandLevel ?? null,
      targetProduction: target?.productionPerHour ?? null,
      sectors: owned,
      routes: activeRoutes,
      techs: state.research.completed.length,
      warehouse: state.buildings.warehouse.level,
    });
  }
  // Limpiar actividad acumulada del informe para no crecer indefinidamente.
  if ((step + 1) % (4 * 60) === 0) E.consumeReport(state, now);
}

const showDays = new Set([1, 3, 7, 14, 30, 56]);
const pad = (v, n) => String(v).padStart(n);

console.log('ÓRBITA CERO · Simulador de economía (56 días, jugador activo)');
console.log('Política: investigar · gestionar rutas por recurso · mejorar edificios · reclamar sectores');
console.log('          neutros · usar el mercado para comprar Metal · atacar piratas favorables · reponer flota.');
console.log('');
console.log(
  'Día | Nivel Consola | Prod/h sim. | Objetivo GDD (nivel / prod/h) | Sectores | Rutas | Tecnologías | Almacén',
);
console.log(
  '----+---------------+-------------+-------------------------------+----------+-------+-------------+--------',
);
for (const row of rows) {
  if (!showDays.has(row.day) && row.day !== 2 && row.day !== 5) continue;
  const targetText =
    row.targetLevel != null ? `${pad(row.targetLevel, 2)} / ${pad(row.targetProduction, 6)}` : '—';
  console.log(
    `${pad(row.day, 3)} | ${pad(row.commandLevel, 13)} | ${pad(row.productionPerHour, 11)} | ${pad(targetText, 29)} | ${pad(row.sectors, 8)} | ${pad(row.routes, 5)} | ${pad(row.techs, 11)} | ${pad(row.warehouse, 7)}`,
  );
}

const last = rows[rows.length - 1];
console.log('');
console.log(
  `Resultado día 56: Consola nivel ${last.commandLevel} (objetivo GDD 30), ${last.productionPerHour}/h (objetivo GDD 55.000/h), ${last.sectors} sectores, ${last.routes} rutas activas, ${last.techs}/4 tecnologías.`,
);
console.log('');
console.log('Lectura: el prototipo no alcanza la curva objetivo del GDD porque solo tiene 1 cola de');
console.log('construcción, 15 sectores, 4 nodos de investigación sin multiplicadores de producción y no');
console.log('usa Cristales de Tiempo. La curva del GDD (sección 8.7) parece objetivo de diseño a largo');
console.log('plazo. Usa este simulador para calibrar costes/tiempos base, rendimientos de nodos y las');
console.log('bonificaciones de tecnología antes de fijar las tablas de balance.');
