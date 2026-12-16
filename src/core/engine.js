/**
 * Motor de juego de Órbita Cero: Dominio Orbital (prototipo).
 * Servidor autoritativo simulado en el cliente: reloj por marcas de tiempo,
 * cola de eventos, producción acumulada, rutas, combate asíncrono, escudos,
 * mercado y modo vacaciones. Todas las funciones reciben `now` (ms UTC).
 */
import {
  RESOURCES,
  BASIC_RESOURCES,
  CAPPED_RESOURCES,
  FACTIONS,
  AREAS,
  AREA_ORDER,
  BUILDINGS,
  BUILDING_ORDER,
  RECIPES,
  TECHS,
  TECH_ORDER,
  SHIPS,
  SHIP_TYPES,
  NODE_TYPES,
  MAP_NODES,
  MAP_NODE_BY_ID,
  PIRATE_SECTORS,
  CLAIM_COST,
  CONTROL_HOLD_MS,
  NEWBIE_SHIELD_MS,
  TACTICAL_SHIELD_HOURS,
  TACTICAL_SHIELD_CRYSTAL_COST,
  TACTICAL_SHIELD_COOLDOWN_MS,
  POST_DEFEAT_SHIELD_MS,
  VACATION_NOTICE_MS,
  VACATION_MAX_DAYS,
  VACATION_PRODUCTION_MULT,
  MARKET_BASE_PRICES,
  MARKET_FLUCTUATION,
  MARKET_COMMISSION,
  DAY_MS,
  HOUR_MS,
} from './data.js';
import * as F from './formulas.js';
import {
  cloneFleet,
  fleetValue,
  fleetAttack,
  fleetSummary,
  predictBattle,
  resolveBattle,
  battleSeed,
  emptyFleet,
} from './combat.js';
import { hashString } from './rng.js';

export const SAVE_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

export function dayKey(now) {
  return new Date(now).toISOString().slice(0, 10);
}

function emptyActivity() {
  return { produced: {}, events: [], battles: [], loot: {} };
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function nextEventId(state) {
  state.nextEventId = (state.nextEventId || 1) + 1;
  return `evt_${state.nextEventId - 1}`;
}

function pushLog(state, type, text, t) {
  state.log.push({ t, type, text });
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}

function addActivityEvent(state, event) {
  state.activity.events.push(event);
}

function canAfford(state, cost) {
  for (const [res, amount] of Object.entries(cost || {})) {
    if ((state.resources[res] || 0) + 1e-9 < amount) return false;
  }
  return true;
}

function missingResources(state, cost) {
  const missing = {};
  for (const [res, amount] of Object.entries(cost || {})) {
    const diff = amount - (state.resources[res] || 0);
    if (diff > 1e-9) missing[res] = Math.ceil(diff);
  }
  return missing;
}

function missingText(state, cost) {
  return Object.entries(missingResources(state, cost))
    .map(([res, amount]) => `${amount} ${RESOURCES[res]?.name || res}`)
    .join(', ');
}

function deductResources(state, cost) {
  if (!canAfford(state, cost)) {
    throw new Error(`Recursos insuficientes. Faltan: ${missingText(state, cost)}`);
  }
  for (const [res, amount] of Object.entries(cost)) {
    state.resources[res] = Math.max(0, (state.resources[res] || 0) - amount);
  }
}

function addCapped(state, res, amount) {
  if (amount <= 0) return 0;
  const cap = CAPPED_RESOURCES.includes(res) ? getCapacity(state) : Infinity;
  const current = state.resources[res] || 0;
  const added = Math.max(0, Math.min(amount, cap - current));
  state.resources[res] = current + added;
  return added;
}

function ensureDaily(state, now) {
  const key = dayKey(now);
  if (!state.speedups || state.speedups.day !== key) {
    state.speedups = { day: key, purchases: 0, minutesAccelerated: 0 };
  }
}

function lootText(loot) {
  const parts = Object.entries(loot || {})
    .filter(([, v]) => v > 0)
    .map(([res, v]) => `${Math.round(v)} ${RESOURCES[res]?.short || res}`);
  return parts.length ? parts.join(', ') : 'sin botín';
}

/* ------------------------------------------------------------------ */
/* Creación de partida                                                 */
/* ------------------------------------------------------------------ */

export function createNewGame(options = {}) {
  const now = options.now ?? Date.now();
  const faction = FACTIONS[options.faction] ? options.faction : 'cartografos';

  const buildings = {};
  for (const id of BUILDING_ORDER) buildings[id] = { level: 0 };
  buildings.command.level = 1;
  buildings.warehouse.level = 1;
  buildings.dock.level = 1;

  const sectors = {};
  for (const node of MAP_NODES) {
    const owner = node.owner || 'neutral';
    const isHome = node.id === 'home';
    const discovered = isHome || MAP_NODE_BY_ID.home.links.includes(node.id);
    sectors[node.id] = {
      owner,
      discovered,
      route: false,
      controlMs: 0,
      controlled: false,
      garrison: owner === 'pirate' ? cloneFleet(PIRATE_SECTORS[node.id]?.garrison || {}) : null,
    };
  }

  const state = {
    version: SAVE_VERSION,
    createdAt: now,
    lastTick: now,
    lastSeen: now,
    nextEventId: 1,
    faction,
    meta: {
      onboarded: false,
      stationName: (options.stationName || 'Estación Génesis').slice(0, 28),
      seasonPass: false,
      demo: true,
    },
    resources: {
      metal: 700,
      crystal: 320,
      food: 300,
      fuel: 220,
      energy: 150,
      biomaterial: 30,
      components: 12,
      influence: 0,
      credits: 600,
      timeCrystals: 80,
      artifacts: 0,
    },
    buildings,
    events: [],
    sectors,
    fleet: cloneFleet({ caza: 6, bombardero: 2, crucero: 1, escolta: 2, transporte: 2, ingeniero: 1 }),
    research: { completed: [] },
    protocols: { shield: true, reinforce: false, evacuate: false },
    shield: {
      type: 'novato',
      until: now + NEWBIE_SHIELD_MS,
      cooldownUntil: 0,
    },
    vacation: { active: false, activateAt: 0, until: 0 },
    speedups: { day: dayKey(now), purchases: 0, minutesAccelerated: 0 },
    stats: {
      victoryPoints: 0,
      battlesWon: 0,
      battlesLost: 0,
      piratesDefeated: 0,
      raidsAttempted: 0,
      raidsBlockedByShield: 0,
      raidsRepelled: 0,
      raidsLooted: 0,
      totalProduced: {},
      totalLooted: {},
    },
    activity: emptyActivity(),
    lastReport: null,
    log: [],
  };

  pushLog(
    state,
    'info',
    `Bienvenido, comandante. ${state.meta.stationName} en línea. Escudo de novato activo durante 7 días.`,
    now,
  );
  return state;
}

export function completeOnboarding(state, { faction, stationName } = {}) {
  if (faction && FACTIONS[faction]) state.faction = faction;
  if (typeof stationName === 'string' && stationName.trim()) {
    state.meta.stationName = stationName.trim().slice(0, 28);
  }
  state.meta.onboarded = true;
  pushLog(state, 'info', `Facción elegida: ${FACTIONS[state.faction].name}. Estación renombrada: ${state.meta.stationName}.`, state.lastTick);
  return state;
}

/* ------------------------------------------------------------------ */
/* Consultas de estado                                                 */
/* ------------------------------------------------------------------ */

export function getCapacity(state) {
  const level = Math.max(1, state.buildings.warehouse?.level || 0);
  return F.storageCapacity(level);
}

export function getProtectedInfo(state) {
  const level = Math.max(1, state.buildings.warehouse?.level || 0);
  const base = F.protectedFraction(level);
  const evacuate = !!state.protocols.evacuate;
  return {
    warehouseLevel: level,
    baseFraction: base,
    fraction: F.clamp(base + (evacuate ? 0.15 : 0), 0, 0.6),
    evacuate,
  };
}

export function getEffectiveProtectedFraction(state) {
  return getProtectedInfo(state).fraction;
}

export function getQueueSlots(state) {
  const cmd = state.buildings.command?.level || 0;
  return 1 + (cmd >= 5 ? 1 : 0) + (state.meta.seasonPass ? 1 : 0);
}

export function activeBuildingEvents(state) {
  return state.events.filter((e) => e.type === 'building');
}

export function getActiveRoutesCount(state) {
  return Object.values(state.sectors).filter((s) => s.owner === 'player' && s.route).length;
}

export function getRouteLimit(state) {
  const dock = state.buildings.dock?.level || 0;
  const tech = state.research.completed.includes('logistica') ? 1 : 0;
  return dock + tech;
}

export function getControlledSectorIds(state) {
  return Object.keys(state.sectors).filter((id) => state.sectors[id].owner === 'player' && state.sectors[id].controlled);
}

export function getResearchTimeBonus(state) {
  const lab = state.buildings.lab?.level || 0;
  return Math.min(0.5, lab * 0.02);
}

export function isVacationActive(state, now) {
  return !!state.vacation.active && now < state.vacation.until;
}

export function getShieldStatus(state, now) {
  const shield = state.shield || { until: 0, cooldownUntil: 0 };
  const active = (shield.until || 0) > now;
  return {
    active,
    type: active ? shield.type : null,
    until: shield.until || 0,
    remainingMs: active ? shield.until - now : 0,
    cooldownMs: Math.max(0, (shield.cooldownUntil || 0) - now),
  };
}

export function getPlayerDefenseReduction(state) {
  const gates = state.buildings.gates?.level || 0;
  const faction = FACTIONS[state.faction]?.bonus?.defense || 0;
  const tech = state.research.completed.includes('blindaje') ? 0.10 : 0;
  return F.clamp(gates * 0.02 + faction + tech, 0, 0.5);
}

/* ------------------------------------------------------------------ */
/* Producción acumulada                                                */
/* ------------------------------------------------------------------ */

export function getProduction(state, now) {
  const rates = {};
  const sources = [];
  const controlledIds = getControlledSectorIds(state);
  const controlMult = 1 + Math.min(0.25, controlledIds.length * 0.05);
  const vacationMult = isVacationActive(state, now) ? VACATION_PRODUCTION_MULT : 1;
  const globalMult = controlMult * vacationMult;
  const factionBonus = FACTIONS[state.faction]?.bonus || {};
  const completed = state.research.completed;

  const resourceMultiplier = (res) => {
    let mult = globalMult;
    if (res === 'food') {
      mult *= 1 + (factionBonus.food || 0);
      if (completed.includes('hidroponia')) mult *= 1.15;
    }
    if (res === 'biomaterial') mult *= 1 + (factionBonus.biomaterial || 0);
    return mult;
  };

  const addRate = (res, amount) => {
    if (amount > 0) rates[res] = (rates[res] || 0) + amount;
  };

  for (const id of BUILDING_ORDER) {
    const def = BUILDINGS[id];
    const level = state.buildings[id]?.level || 0;
    if (level <= 0 || !def.prod) continue;
    for (const [res, base] of Object.entries(def.prod)) {
      const amount = F.productionAt(base, level, resourceMultiplier(res));
      addRate(res, amount);
      sources.push({ id, icon: def.icon, label: def.name, res, amount, kind: 'building' });
    }
  }

  const routeTech = completed.includes('cartografia') ? 1.10 : 1;
  for (const [nodeId, sector] of Object.entries(state.sectors)) {
    if (sector.owner !== 'player' || !sector.route) continue;
    const node = MAP_NODE_BY_ID[nodeId];
    const type = NODE_TYPES[node.type];
    if (!node || !type?.yield) continue;
    for (const [res, base] of Object.entries(type.yield)) {
      const amount = res === 'victory' ? base * routeTech : base * routeTech * globalMult;
      addRate(res, amount);
      sources.push({
        id: `route_${nodeId}`,
        icon: type.icon,
        label: `Ruta · ${node.name}`,
        res,
        amount,
        kind: 'route',
      });
    }
  }

  return {
    rates,
    sources,
    controlMult,
    vacationMult,
    globalMult,
    controlledSectors: controlledIds.length,
  };
}

function accumulate(state, from, to) {
  const dt = to - from;
  if (dt <= 0) return;
  const dtHours = dt / HOUR_MS;
  const { rates } = getProduction(state, from);

  for (const [res, rate] of Object.entries(rates)) {
    if (rate <= 0) continue;
    const gain = rate * dtHours;
    if (res === 'victory') {
      state.stats.victoryPoints = (state.stats.victoryPoints || 0) + gain;
      state.activity.produced.victory = (state.activity.produced.victory || 0) + gain;
      state.stats.totalProduced.victory = (state.stats.totalProduced.victory || 0) + gain;
      continue;
    }
    const actual = addCapped(state, res, gain);
    if (actual > 0) {
      state.activity.produced[res] = (state.activity.produced[res] || 0) + actual;
      state.stats.totalProduced[res] = (state.stats.totalProduced[res] || 0) + actual;
    }
  }

  for (const [id, sector] of Object.entries(state.sectors)) {
    if (id === 'home') continue;
    if (sector.owner === 'player' && sector.route && !sector.controlled) {
      sector.controlMs = Math.min(CONTROL_HOLD_MS, (sector.controlMs || 0) + dt);
      if (sector.controlMs >= CONTROL_HOLD_MS) {
        sector.controlled = true;
        const node = MAP_NODE_BY_ID[id];
        pushLog(state, 'sector', `Control consolidado en ${node.name}: +5% de producción global.`, to);
        addActivityEvent(state, { t: to, type: 'sector', text: `Control consolidado en ${node.name}` });
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Cola de eventos y avance temporal                                   */
/* ------------------------------------------------------------------ */

function resolveEvent(state, evt, at = evt.finishAt) {
  const { type, payload } = evt;
  if (type === 'building') {
    const def = BUILDINGS[payload.buildingId];
    state.buildings[payload.buildingId].level = payload.toLevel;
    const text = `${def.icon} ${def.name} mejorado a nivel ${payload.toLevel}.`;
    pushLog(state, 'building', text, at);
    addActivityEvent(state, { t: at, type: 'building', text });
  } else if (type === 'research') {
    const def = TECHS[payload.techId];
    if (!state.research.completed.includes(payload.techId)) state.research.completed.push(payload.techId);
    const text = `${def.icon} Investigación completada: ${def.name}.`;
    pushLog(state, 'research', text, at);
    addActivityEvent(state, { t: at, type: 'research', text });
  } else if (type === 'ship') {
    const { shipType, qty } = payload;
    state.fleet[shipType] = (state.fleet[shipType] || 0) + qty;
    const text = `🚀 Astillero: ${qty} ${SHIPS[shipType].name}${qty > 1 ? 's' : ''} listo${qty > 1 ? 's' : ''}.`;
    pushLog(state, 'fleet', text, at);
    addActivityEvent(state, { t: at, type: 'fleet', text });
  } else if (type === 'craft') {
    const recipe = RECIPES[payload.recipeId];
    const parts = [];
    for (const [res, base] of Object.entries(recipe.output)) {
      const wanted = base * payload.qty;
      const added = addCapped(state, res, wanted);
      parts.push(`${added}/${wanted} ${RESOURCES[res].name}`);
    }
    const text = `${recipe.icon} Producción completada: ${parts.join(', ')}.`;
    pushLog(state, 'craft', text, at);
    addActivityEvent(state, { t: at, type: 'craft', text });
  } else if (type === 'vacation_start') {
    state.vacation.active = true;
    state.vacation.until = payload.until;
    state.vacation.activateAt = 0;
    const text = '🏖️ Modo vacaciones activado: producción al 50%.';
    pushLog(state, 'info', text, at);
    addActivityEvent(state, { t: at, type: 'info', text });
  } else if (type === 'vacation_cancel') {
    state.vacation.active = false;
    state.vacation.until = 0;
  }
}

/**
 * Avanza el estado hasta `now` resolviendo producción y eventos pendientes.
 * Devuelve los eventos resueltos en esta llamada.
 */
export function advanceTime(state, now) {
  const resolved = [];
  if (!Number.isFinite(now)) return resolved;
  if (now < state.lastTick) state.lastTick = now;
  ensureDaily(state, now);

  let guard = 0;
  while (guard++ < 10000) {
    const next = state.events.length
      ? state.events.reduce((earliest, e) => (e.finishAt <= earliest.finishAt ? e : earliest))
      : null;
    if (next && next.finishAt <= now) {
      const until = Math.max(state.lastTick, next.finishAt);
      accumulate(state, state.lastTick, until);
      state.lastTick = until;
      state.events = state.events.filter((e) => e.id !== next.id);
      resolveEvent(state, next, next.finishAt);
      resolved.push(next);
    } else {
      accumulate(state, state.lastTick, now);
      state.lastTick = now;
      break;
    }
  }

  if (state.vacation.active && now >= state.vacation.until) {
    state.vacation.active = false;
    state.vacation.until = 0;
    pushLog(state, 'info', 'Modo vacaciones finalizado.', now);
  }

  return resolved;
}

/* ------------------------------------------------------------------ */
/* Edificios                                                           */
/* ------------------------------------------------------------------ */

export function getBuildingCost(state, id, targetLevel = null) {
  const def = BUILDINGS[id];
  if (!def) throw new Error(`Edificio desconocido: ${id}`);
  const level = targetLevel ?? (state.buildings[id]?.level || 0) + 1;
  const cost = {};
  for (const [res, base] of Object.entries(def.baseCost)) cost[res] = F.costForLevel(base, level);
  return cost;
}

export function getBuildingTimeSec(state, id, targetLevel = null) {
  const def = BUILDINGS[id];
  if (!def) throw new Error(`Edificio desconocido: ${id}`);
  const level = targetLevel ?? (state.buildings[id]?.level || 0) + 1;
  if (level === 1 && def.instantFirstLevel) return 0;
  return F.timeForLevel(def.baseTime, level, getResearchTimeBonus(state));
}

export function getBuildingBusyEvent(state, id) {
  return state.events.find((e) => e.type === 'building' && e.payload.buildingId === id) || null;
}

export function getUpgradeInfo(state, id) {
  const def = BUILDINGS[id];
  if (!def) throw new Error(`Edificio desconocido: ${id}`);
  const currentLevel = state.buildings[id]?.level || 0;
  const targetLevel = currentLevel + 1;
  const cost = getBuildingCost(state, id, targetLevel);
  const timeSec = getBuildingTimeSec(state, id, targetLevel);
  const busyEvent = getBuildingBusyEvent(state, id);
  const commandLevel = state.buildings.command?.level || 0;
  const maxed = targetLevel > def.maxLevel;
  const queueFull = activeBuildingEvents(state).length >= getQueueSlots(state);
  let can = true;
  let reason = '';
  if (maxed) {
    can = false;
    reason = 'Nivel máximo alcanzado';
  } else if (busyEvent) {
    can = false;
    reason = 'Mejora en curso';
  } else if (id !== 'command' && targetLevel > commandLevel + 1) {
    can = false;
    reason = `Requiere Consola de Mando nivel ${Math.max(1, targetLevel - 1)}`;
  } else if (queueFull) {
    can = false;
    reason = 'Cola de construcción ocupada';
  } else if (!canAfford(state, cost)) {
    can = false;
    reason = `Faltan recursos: ${missingText(state, cost)}`;
  }
  return {
    id,
    def,
    currentLevel,
    targetLevel,
    cost,
    timeSec,
    can,
    reason,
    busyEvent,
    maxed,
    queueFull,
    missing: missingResources(state, cost),
  };
}

export function startUpgrade(state, id, now) {
  advanceTime(state, now);
  const info = getUpgradeInfo(state, id);
  if (!info.can) throw new Error(info.reason);
  deductResources(state, info.cost);
  const def = BUILDINGS[id];
  if (def.instantFirstLevel && info.targetLevel === 1) {
    state.buildings[id].level = 1;
    const text = `${def.icon} ${def.name} construido (nivel 1, instantáneo).`;
    pushLog(state, 'building', text, now);
    addActivityEvent(state, { t: now, type: 'building', text });
    return { instant: true, buildingId: id, level: 1 };
  }
  const evt = {
    id: nextEventId(state),
    type: 'building',
    finishAt: now + info.timeSec * 1000,
    createdAt: now,
    payload: { buildingId: id, toLevel: info.targetLevel },
  };
  state.events.push(evt);
  pushLog(
    state,
    'building',
    `🏗️ Mejora iniciada: ${def.name} → nivel ${info.targetLevel} (${formatDuration(info.timeSec * 1000)}).`,
    now,
  );
  return { instant: false, event: evt };
}

export function cancelUpgrade(state, buildingId, now) {
  advanceTime(state, now);
  const evt = getBuildingBusyEvent(state, buildingId);
  if (!evt) throw new Error('No hay ninguna mejora en curso para ese edificio');
  state.events = state.events.filter((e) => e.id !== evt.id);
  const cost = getBuildingCost(state, buildingId, evt.payload.toLevel);
  const refund = {};
  for (const [res, amount] of Object.entries(cost)) {
    const back = Math.floor(amount * 0.8);
    refund[res] = back;
    addCapped(state, res, back);
  }
  const def = BUILDINGS[buildingId];
  pushLog(
    state,
    'building',
    `↩️ Mejora de ${def.name} cancelada. Devolución del 80%: ${lootText(refund)}.`,
    now,
  );
  return { refund };
}

export function applySpeedup(state, eventId, now) {
  advanceTime(state, now);
  ensureDaily(state, now);
  const evt = state.events.find((e) => e.id === eventId);
  if (!evt) throw new Error('La tarea ya ha terminado');
  const remainingMs = Math.max(0, evt.finishAt - now);
  const remainingMinutes = remainingMs / 60000;
  if (state.speedups.minutesAccelerated + remainingMinutes > F.DAILY_SPEEDUP_CAP_MINUTES + 1e-9) {
    throw new Error('Tope diario de aceleración alcanzado (48 h equivalentes)');
  }
  const cost = F.speedupCost(remainingMinutes, state.speedups.purchases);
  if ((state.resources.timeCrystals || 0) < cost) {
    throw new Error(`Necesitas ${cost} Cristales de Tiempo y tienes ${Math.floor(state.resources.timeCrystals || 0)}`);
  }
  state.resources.timeCrystals -= cost;
  state.speedups.purchases += 1;
  state.speedups.minutesAccelerated += remainingMinutes;
  state.events = state.events.filter((e) => e.id !== evt.id);
  resolveEvent(state, evt, now);
  pushLog(
    state,
    'building',
    `⏳ Aceleración aplicada (${cost} Cristales de Tiempo, ${Math.ceil(remainingMinutes)} min ahorrados).`,
    now,
  );
  return { cost, minutes: remainingMinutes, event: evt };
}

/* ------------------------------------------------------------------ */
/* Investigación, fabricación y naves                                  */
/* ------------------------------------------------------------------ */

export function getResearchInfo(state, techId) {
  const def = TECHS[techId];
  if (!def) throw new Error(`Tecnología desconocida: ${techId}`);
  const completed = state.research.completed.includes(techId);
  const active = state.events.find((e) => e.type === 'research') || null;
  const labLevel = state.buildings.lab?.level || 0;
  const timeSec = def.timeSec * (1 - getResearchTimeBonus(state));
  let can = true;
  let reason = '';
  if (completed) {
    can = false;
    reason = 'Tecnología ya investigada';
  } else if (labLevel < 1) {
    can = false;
    reason = 'Requiere Laboratorio de Investigación (Puente)';
  } else if (active) {
    can = false;
    reason = 'Ya hay una investigación en curso';
  } else if (!canAfford(state, def.cost)) {
    can = false;
    reason = `Faltan recursos: ${missingText(state, def.cost)}`;
  }
  return { id: techId, def, completed, active, labLevel, cost: def.cost, timeSec, can, reason };
}

export function startResearch(state, techId, now) {
  advanceTime(state, now);
  const info = getResearchInfo(state, techId);
  if (!info.can) throw new Error(info.reason);
  deductResources(state, info.cost);
  const evt = {
    id: nextEventId(state),
    type: 'research',
    finishAt: now + info.timeSec * 1000,
    createdAt: now,
    payload: { techId },
  };
  state.events.push(evt);
  pushLog(
    state,
    'research',
    `🔬 Investigación iniciada: ${info.def.name} (${formatDuration(info.timeSec * 1000)}).`,
    now,
  );
  return { event: evt };
}

export function getRecipeCost(recipeId, qty = 1) {
  const recipe = RECIPES[recipeId];
  if (!recipe) throw new Error(`Receta desconocida: ${recipeId}`);
  const cost = {};
  for (const [res, amount] of Object.entries(recipe.inputs)) cost[res] = amount * qty;
  return cost;
}

export function craft(state, recipeId, qty = 1, now = Date.now()) {
  advanceTime(state, now);
  const recipe = RECIPES[recipeId];
  if (!recipe) throw new Error(`Receta desconocida: ${recipeId}`);
  const n = Math.max(1, Math.floor(qty));
  const cost = getRecipeCost(recipeId, n);
  if (!canAfford(state, cost)) throw new Error(`Recursos insuficientes. Faltan: ${missingText(state, cost)}`);
  deductResources(state, cost);
  const timeSec = recipe.timeSec * n;
  const evt = {
    id: nextEventId(state),
    type: 'craft',
    finishAt: now + timeSec * 1000,
    createdAt: now,
    payload: { recipeId, qty: n },
  };
  state.events.push(evt);
  pushLog(
    state,
    'craft',
    `${recipe.icon} Fabricación iniciada: ${n} × ${recipe.name} (${formatDuration(timeSec * 1000)}).`,
    now,
  );
  return { event: evt };
}

export function getShipCost(shipType, qty = 1) {
  const ship = SHIPS[shipType];
  if (!ship) throw new Error(`Nave desconocida: ${shipType}`);
  const cost = {};
  for (const [res, amount] of Object.entries(ship.cost)) {
    if (amount > 0) cost[res] = amount * qty;
  }
  return cost;
}

export function getShipBuildTimeSec(state, shipType, qty = 1) {
  const ship = SHIPS[shipType];
  if (!ship) throw new Error(`Nave desconocida: ${shipType}`);
  const shipyard = state.buildings.shipyard?.level || 0;
  const bonus = 1 + shipyard * 0.02;
  return (ship.timeSec * qty) / bonus;
}

export function getShipBuildInfo(state, shipType, qty = 1) {
  const ship = SHIPS[shipType];
  if (!ship) throw new Error(`Nave desconocida: ${shipType}`);
  const n = Math.max(1, Math.floor(qty));
  const shipyard = state.buildings.shipyard?.level || 0;
  const cost = getShipCost(shipType, n);
  const timeSec = getShipBuildTimeSec(state, shipType, n);
  let can = true;
  let reason = '';
  if (shipyard < 1) {
    can = false;
    reason = 'Requiere Astillero (Hangar)';
  } else if (!canAfford(state, cost)) {
    can = false;
    reason = `Faltan recursos: ${missingText(state, cost)}`;
  }
  return { id: shipType, ship, qty: n, cost, timeSec, can, reason };
}

export function buildShips(state, shipType, qty = 1, now = Date.now()) {
  advanceTime(state, now);
  const info = getShipBuildInfo(state, shipType, qty);
  if (!info.can) throw new Error(info.reason);
  deductResources(state, info.cost);
  const evt = {
    id: nextEventId(state),
    type: 'ship',
    finishAt: now + info.timeSec * 1000,
    createdAt: now,
    payload: { shipType, qty: info.qty },
  };
  state.events.push(evt);
  pushLog(
    state,
    'fleet',
    `🚀 Astillero: construyendo ${info.qty} ${info.ship.name}${info.qty > 1 ? 's' : ''} (${formatDuration(info.timeSec * 1000)}).`,
    now,
  );
  return { event: evt };
}

/* ------------------------------------------------------------------ */
/* Mapa, sectores y rutas                                              */
/* ------------------------------------------------------------------ */

export function getSectorInfluence(state, nodeId) {
  const sector = state.sectors[nodeId];
  const node = MAP_NODE_BY_ID[nodeId];
  if (!sector || !node) return 0;
  return F.influenceValue({
    outposts: node.type === 'outpost' && sector.owner === 'player' ? 1 : 0,
    activeRoutes: sector.owner === 'player' && sector.route ? 1 : 0,
    stationedFleets: 0,
    treaties: 0,
    sabotages: 0,
  });
}

function revealNeighbors(state, nodeId) {
  const node = MAP_NODE_BY_ID[nodeId];
  const revealed = [];
  for (const link of node.links) {
    const sector = state.sectors[link];
    if (sector && !sector.discovered) {
      sector.discovered = true;
      revealed.push(MAP_NODE_BY_ID[link].name);
    }
  }
  return revealed;
}

export function claimSector(state, nodeId, now) {
  advanceTime(state, now);
  const node = MAP_NODE_BY_ID[nodeId];
  if (!node) throw new Error('Sector desconocido');
  if (nodeId === 'home') throw new Error('Tu estación no se puede reclamar');
  const sector = state.sectors[nodeId];
  if (sector.owner === 'player') throw new Error('El sector ya te pertenece');
  if (sector.owner === 'pirate') {
    throw new Error('Sector hostil: derrota a su guarnición desde la pestaña Flota');
  }
  if (!sector.discovered) throw new Error('Sector no explorado');
  const adjacent = node.links.some((link) => state.sectors[link]?.owner === 'player');
  if (!adjacent) throw new Error('El sector debe ser adyacente a tu territorio');
  if (!canAfford(state, CLAIM_COST)) {
    throw new Error(`Recursos insuficientes. Faltan: ${missingText(state, CLAIM_COST)}`);
  }
  deductResources(state, CLAIM_COST);
  sector.owner = 'player';
  sector.controlMs = 0;
  sector.controlled = false;
  const revealed = revealNeighbors(state, nodeId);
  let routeActivated = false;
  if (getActiveRoutesCount(state) < getRouteLimit(state)) {
    sector.route = true;
    routeActivated = true;
  }
  const extra = routeActivated
    ? 'Ruta comercial activada.'
    : 'Sin muelle libre: mejora el Muelle de Convoyes para activar su ruta.';
  pushLog(state, 'sector', `🚩 ${node.name} reclamado. ${extra}`, now);
  addActivityEvent(state, { t: now, type: 'sector', text: `${node.name} reclamado` });
  return { nodeId, routeActivated, revealed };
}

export function toggleRoute(state, nodeId, now) {
  advanceTime(state, now);
  if (nodeId === 'home') throw new Error('La Estación Génesis es tu base, no una ruta');
  const sector = state.sectors[nodeId];
  const node = MAP_NODE_BY_ID[nodeId];
  if (!sector || !node) throw new Error('Sector desconocido');
  if (sector.owner !== 'player') throw new Error('Primero debes controlar el sector');
  if (sector.route) {
    sector.route = false;
    sector.controlMs = 0;
    sector.controlled = false;
    pushLog(state, 'sector', `Ruta desactivada: ${node.name}.`, now);
    return { active: false };
  }
  const limit = getRouteLimit(state);
  if (getActiveRoutesCount(state) >= limit) {
    throw new Error(`Límite de rutas alcanzado (${limit}). Mejora el Muelle de Convoyes o investiga Rutas múltiples.`);
  }
  sector.route = true;
  sector.controlMs = 0;
  sector.controlled = false;
  const type = NODE_TYPES[node.type];
  pushLog(state, 'sector', `🚚 Ruta activada: ${node.name} (${type.yieldText}).`, now);
  return { active: true };
}

/* ------------------------------------------------------------------ */
/* Escudos, protocolos y vacaciones                                    */
/* ------------------------------------------------------------------ */

function breakNewbieShield(state, now) {
  if (state.shield && state.shield.type === 'novato' && state.shield.until > now) {
    state.shield.until = now;
    pushLog(state, 'info', '🛡️ Escudo de novato desactivado: has iniciado un ataque.', now);
  }
}

export function activateTacticalShield(state, hours, now) {
  advanceTime(state, now);
  if (!TACTICAL_SHIELD_HOURS.includes(hours)) {
    throw new Error('Duración de escudo no válida (8, 16 o 24 h)');
  }
  const status = getShieldStatus(state, now);
  if (status.active) throw new Error('Ya tienes un escudo activo');
  if (status.cooldownMs > 0) {
    throw new Error(`Escudo táctico en recarga: faltan ${formatDuration(status.cooldownMs)}`);
  }
  const shieldGen = state.buildings.shieldGen?.level || 0;
  const discount = Math.min(0.3, shieldGen * 0.02);
  const baseCost = TACTICAL_SHIELD_CRYSTAL_COST[hours];
  const cost = Math.max(1, Math.round(baseCost * (1 - discount)));
  if ((state.resources.crystal || 0) < cost) {
    throw new Error(`Necesitas ${cost} Cristal y tienes ${Math.floor(state.resources.crystal || 0)}`);
  }
  state.resources.crystal -= cost;
  state.shield = {
    type: 'tactico',
    until: now + hours * HOUR_MS,
    cooldownUntil: now + TACTICAL_SHIELD_COOLDOWN_MS,
  };
  const text = `🔆 Escudo táctico activado durante ${hours} h (${cost} Cristal).`;
  pushLog(state, 'info', text, now);
  addActivityEvent(state, { t: now, type: 'info', text });
  return { cost, hours, until: state.shield.until };
}

export function setProtocol(state, key, value) {
  if (!(key in state.protocols)) throw new Error('Protocolo desconocido');
  state.protocols[key] = !!value;
  return state.protocols;
}

export function scheduleVacation(state, now, days = 7) {
  advanceTime(state, now);
  if (state.vacation.active) throw new Error('El modo vacaciones ya está activo');
  if (state.vacation.activateAt > 0) throw new Error('El modo vacaciones ya está programado');
  const d = F.clamp(Math.floor(days), 1, VACATION_MAX_DAYS);
  const activateAt = now + VACATION_NOTICE_MS;
  const until = activateAt + d * DAY_MS;
  const evt = {
    id: nextEventId(state),
    type: 'vacation_start',
    finishAt: activateAt,
    createdAt: now,
    payload: { until, days: d },
  };
  state.events.push(evt);
  state.vacation.activateAt = activateAt;
  pushLog(
    state,
    'info',
    `🏖️ Modo vacaciones programado (${d} días) con 12 h de aviso. Producción reducida al 50% mientras esté activo.`,
    now,
  );
  return { activateAt, until };
}

export function cancelVacationSchedule(state, now) {
  advanceTime(state, now);
  if (state.vacation.active) throw new Error('El modo vacaciones ya está activo; no se puede cancelar');
  if (state.vacation.activateAt <= 0) throw new Error('No hay modo vacaciones programado');
  state.events = state.events.filter((e) => e.type !== 'vacation_start');
  state.vacation.activateAt = 0;
  pushLog(state, 'info', 'Modo vacaciones programado cancelado.', now);
}

/* ------------------------------------------------------------------ */
/* Mercado dinámico                                                    */
/* ------------------------------------------------------------------ */

export function marketPriceFactor(resource, now) {
  const hourBucket = Math.floor(now / HOUR_MS);
  const hash = hashString(`${hourBucket}:${resource}`);
  const noise = ((hash % 10000) / 9999) * 2 - 1;
  return 1 + MARKET_FLUCTUATION * noise;
}

export function getMarketPrices(state, now) {
  const out = {};
  for (const [res, base] of Object.entries(MARKET_BASE_PRICES)) {
    const factor = marketPriceFactor(res, now);
    out[res] = {
      resource: res,
      base,
      factor,
      buy: round2(base * factor * (1 + MARKET_COMMISSION)),
      sell: round2(base * factor * (1 - MARKET_COMMISSION)),
      sellPrice: round2(base * factor + 0.05), // compatibilidad visual
    };
  }
  return out;
}

export function sellResource(state, res, qty, now) {
  advanceTime(state, now);
  const n = Math.floor(qty);
  if (!Number.isFinite(n) || n <= 0) throw new Error('Cantidad no válida');
  const prices = getMarketPrices(state, now);
  if (!prices[res]) throw new Error('Recurso no comerciable');
  if ((state.resources[res] || 0) + 1e-9 < n) throw new Error(`No tienes ${n} ${RESOURCES[res].name}`);
  const revenue = round2(n * prices[res].sell);
  state.resources[res] -= n;
  state.resources.credits = round2((state.resources.credits || 0) + revenue);
  pushLog(state, 'market', `🪙 Venta: ${n} ${RESOURCES[res].name} → ${revenue} créditos.`, now);
  return { revenue, price: prices[res].sell };
}

export function buyResource(state, res, qty, now) {
  advanceTime(state, now);
  const n = Math.floor(qty);
  if (!Number.isFinite(n) || n <= 0) throw new Error('Cantidad no válida');
  const prices = getMarketPrices(state, now);
  if (!prices[res]) throw new Error('Recurso no comerciable');
  const cost = round2(n * prices[res].buy);
  if ((state.resources.credits || 0) + 1e-9 < cost) throw new Error('Créditos insuficientes');
  const cap = getCapacity(state);
  if ((state.resources[res] || 0) + n > cap + 1e-9) {
    throw new Error(`Almacén lleno: capacidad ${Math.floor(cap)} por recurso`);
  }
  state.resources.credits = round2(state.resources.credits - cost);
  addCapped(state, res, n);
  pushLog(state, 'market', `🪙 Compra: ${n} ${RESOURCES[res].name} por ${cost} créditos.`, now);
  return { cost, price: prices[res].buy };
}

/* ------------------------------------------------------------------ */
/* Combate asíncrono                                                   */
/* ------------------------------------------------------------------ */

export function getPirateTargets(state) {
  return Object.entries(state.sectors)
    .filter(([id, sector]) => sector.owner === 'pirate' && sector.discovered)
    .map(([id, sector]) => {
      const node = MAP_NODE_BY_ID[id];
      const def = PIRATE_SECTORS[id] || {};
      const garrison = cloneFleet(sector.garrison || def.garrison || {});
      return {
        nodeId: id,
        name: node.name,
        type: node.type,
        garrison,
        garrisonValue: fleetValue(garrison),
        loot: def.loot || {},
        defenseReduction: def.defenseReduction ?? 0.08,
      };
    });
}

export function predictSectorAttack(state, nodeId) {
  const node = MAP_NODE_BY_ID[nodeId];
  const sector = state.sectors[nodeId];
  if (!node || !sector) throw new Error('Sector desconocido');
  if (sector.owner !== 'pirate') throw new Error('El sector no es hostil');
  const def = PIRATE_SECTORS[nodeId] || {};
  const garrison = cloneFleet(sector.garrison || def.garrison || {});
  const defenseReduction = def.defenseReduction ?? 0.08;
  const attackerFleet = cloneFleet(state.fleet);
  const prediction = predictBattle(attackerFleet, garrison, { defenseReduction });
  return {
    nodeId,
    name: node.name,
    attackerFleet,
    attackerValue: fleetValue(attackerFleet),
    garrison,
    garrisonValue: fleetValue(garrison),
    defenseReduction,
    loot: def.loot || {},
    prediction,
  };
}

export function attackSector(state, nodeId, now) {
  advanceTime(state, now);
  const node = MAP_NODE_BY_ID[nodeId];
  const sector = state.sectors[nodeId];
  if (!node || !sector) throw new Error('Sector desconocido');
  if (sector.owner !== 'pirate') throw new Error('El sector no es hostil');
  if (fleetAttack(state.fleet) <= 0) throw new Error('No tienes naves de combate en la flota');
  if (emptyFleet(state.fleet)) throw new Error('Tu flota está vacía');

  breakNewbieShield(state, now);
  const def = PIRATE_SECTORS[nodeId] || {};
  const defenseReduction = def.defenseReduction ?? 0.08;
  const garrison = cloneFleet(sector.garrison || def.garrison || {});
  const seed = battleSeed('sector', nodeId, now, state.stats.battlesWon, state.stats.battlesLost);
  const result = resolveBattle(state.fleet, garrison, { seed, defenseReduction });

  state.fleet = cloneFleet(result.attackerRemaining);

  if (result.winner === 'attacker') {
    sector.garrison = null;
    sector.owner = 'player';
    sector.route = false;
    sector.controlMs = 0;
    sector.controlled = false;
    const revealed = revealNeighbors(state, nodeId);
    let routeActivated = false;
    if (getActiveRoutesCount(state) < getRouteLimit(state)) {
      sector.route = true;
      routeActivated = true;
    }
    const loot = grantLoot(state, def.loot || {}, now);
    state.stats.battlesWon += 1;
    state.stats.piratesDefeated += 1;
    const routeMsg = routeActivated ? ' Ruta comercial activada.' : '';
    const text = `💥 ¡Victoria! ${node.name} capturado. Botín: ${lootText(loot)}.${routeMsg}`;
    pushLog(state, 'battle', text, now);
    state.activity.battles.push({
      kind: 'sector',
      nodeId,
      name: node.name,
      winner: 'attacker',
      result,
      loot,
      captured: true,
      routeActivated,
      revealed,
      t: now,
    });
    return { result, loot, captured: true, routeActivated, revealed, nodeId };
  }

  sector.garrison = cloneFleet(result.defenderRemaining);
  state.stats.battlesLost += 1;
  pushLog(
    state,
    'battle',
    `☠️ Derrota en ${node.name}. La guarnición enemiga resiste con ${fleetValue(sector.garrison)} de valor de flota.`,
    now,
  );
  state.activity.battles.push({
    kind: 'sector',
    nodeId,
    name: node.name,
    winner: 'defender',
    result,
    loot: {},
    captured: false,
    routeActivated: false,
    t: now,
  });
  return { result, loot: {}, captured: false, routeActivated: false, nodeId };
}

function grantLoot(state, loot, now) {
  const gained = {};
  for (const [res, amount] of Object.entries(loot || {})) {
    const n = Math.floor(amount);
    if (n <= 0) continue;
    const added = addCapped(state, res, n);
    if (added > 0) {
      gained[res] = added;
      state.activity.loot[res] = (state.activity.loot[res] || 0) + added;
      state.stats.totalLooted[res] = (state.stats.totalLooted[res] || 0) + added;
    }
  }
  return gained;
}

function buildRaidFleet(state, now) {
  const attempts = state.stats.raidsAttempted || 0;
  const tier = F.clamp(
    1 + Math.floor((now - state.createdAt) / (2 * DAY_MS)) + Math.floor(attempts / 3),
    1,
    8,
  );
  return cloneFleet({
    caza: 4 + 2 * tier,
    bombardero: 1 + tier,
    crucero: Math.floor(tier / 2),
  });
}

/**
 * Simula un ataque pirata entrante (PvE) contra la estación del jugador.
 * Aplica escudos, protocolos preprogramados, reducción de daño de defensa,
 * saqueo máximo del 20% de recursos no protegidos y escudo post-derrota.
 */
export function simulateIncomingRaid(state, now) {
  advanceTime(state, now);
  const raidIndex = (state.stats.raidsAttempted || 0) + 1;
  const raidFleet = buildRaidFleet(state, now);
  const raidValue = fleetValue(raidFleet);
  state.stats.raidsAttempted = raidIndex;

  // 1. Escudo ya activo (novato, táctico o post-derrota).
  const shield = getShieldStatus(state, now);
  if (shield.active) {
    state.stats.raidsBlockedByShield = (state.stats.raidsBlockedByShield || 0) + 1;
    const text = `🛡️ Ataque pirata bloqueado por el escudo (${shieldLabel(shield.type)}).`;
    pushLog(state, 'battle', text, now);
    const entry = {
      kind: 'raid',
      winner: 'defender',
      blockedByShield: true,
      shieldType: shield.type,
      raidFleet,
      loot: {},
      t: now,
    };
    state.activity.battles.push(entry);
    return { ...entry, raidFleet, raidValue, defenseFleet: cloneFleet(state.fleet) };
  }

  // 2. Protocolo Escudo: activa un escudo táctico de 8 h automáticamente.
  if (state.protocols.shield) {
    try {
      activateTacticalShield(state, 8, now);
      state.stats.raidsBlockedByShield = (state.stats.raidsBlockedByShield || 0) + 1;
      const text = '🛡️ Protocolo Escudo ejecutado: escudo táctico de 8 h activado y ataque bloqueado.';
      pushLog(state, 'battle', text, now);
      const entry = {
        kind: 'raid',
        winner: 'defender',
        blockedByShield: true,
        protocolActivated: true,
        raidFleet,
        loot: {},
        t: now,
      };
      state.activity.battles.push(entry);
      return { ...entry, raidFleet, raidValue, defenseFleet: cloneFleet(state.fleet) };
    } catch {
      // Sin Cristal, en recarga o escudo ocupado: la defensa convencional decide.
    }
  }

  // 3. Combate convencional con flota + refuerzo opcional.
  const defenseFleet = cloneFleet(state.fleet);
  if (state.protocols.reinforce) {
    defenseFleet.caza = (defenseFleet.caza || 0) + 4;
    defenseFleet.crucero = (defenseFleet.crucero || 0) + 2;
  }
  const defenseReduction = getPlayerDefenseReduction(state);
  const seed = battleSeed('raid', now, raidIndex, state.stats.battlesWon, state.stats.battlesLost);
  const result = resolveBattle(raidFleet, defenseFleet, { seed, defenseReduction });
  state.fleet = cloneFleet(result.defenderRemaining);

  if (result.winner === 'defender') {
    state.stats.battlesWon += 1;
    state.stats.raidsRepelled = (state.stats.raidsRepelled || 0) + 1;
    const text = `🛡️ Ataque pirata repelido. Defensa victoriosa con ${fleetValue(result.defenderRemaining)} de valor de flota restante.`;
    pushLog(state, 'battle', text, now);
    state.activity.battles.push({
      kind: 'raid',
      winner: 'defender',
      blockedByShield: false,
      raidFleet,
      defenseFleet,
      result,
      loot: {},
      defenseReduction,
      protocols: { ...state.protocols },
      t: now,
    });
    return {
      result,
      loot: {},
      winner: 'defender',
      disguised: false,
      raidFleet,
      raidValue,
      defenseFleet,
      defenseReduction,
      defeated: false,
      t: now,
    };
  }

  // 4. Derrota: saqueo según A.10.
  const protection = getEffectiveProtectedFraction(state);
  const factor = F.clamp(raidValue / Math.max(1, fleetValue(defenseFleet)), 0.3, 1.0);
  const loot = {};
  for (const res of ['metal', 'crystal', 'food', 'fuel']) {
    const amount = state.resources[res] || 0;
    const unprotected = amount * (1 - protection);
    const stolen = Math.min(amount, Math.floor(F.siegeLoot(unprotected, factor)));
    if (stolen > 0) {
      state.resources[res] = amount - stolen;
      loot[res] = stolen;
      state.activity.loot[res] = (state.activity.loot[res] || 0) + stolen;
      state.stats.totalLooted[res] = (state.stats.totalLooted[res] || 0) + stolen;
    }
  }
  state.stats.battlesLost += 1;
  state.stats.raidsLooted = (state.stats.raidsLooted || 0) + 1;
  state.shield = {
    type: 'post_derrota',
    until: now + POST_DEFEAT_SHIELD_MS,
    cooldownUntil: state.shield?.cooldownUntil || 0,
  };
  const text = `☠️ Ataque pirata: la estación fue saqueada (${lootText(loot)}). Escudo post-derrota de 6 h activo.`;
  pushLog(state, 'battle', text, now);
  state.activity.battles.push({
    kind: 'raid',
    winner: 'attacker',
    blockedByShield: false,
    raidFleet,
    defenseFleet,
    result,
    loot,
    protection,
    factor,
    defenseReduction,
    protocols: { ...state.protocols },
    defeated: true,
    t: now,
  });
  return {
    result,
    loot,
    winner: 'attacker',
    raidFleet,
    raidValue,
    defenseFleet,
    defenseReduction,
    protection,
    factor,
    defeated: true,
    t: now,
  };
}

function shieldLabel(type) {
  return { novato: 'escudo de novato', tactico: 'escudo táctico', post_derrota: 'escudo post-derrota' }[type] || type;
}

/* ------------------------------------------------------------------ */
/* Informe de ausencia                                                 */
/* ------------------------------------------------------------------ */

export function consumeReport(state, now) {
  const from = state.lastSeen ?? now;
  const report = {
    from,
    to: now,
    elapsedMs: Math.max(0, now - from),
    produced: { ...state.activity.produced },
    events: state.activity.events.slice(),
    battles: state.activity.battles.slice(),
    loot: { ...state.activity.loot },
  };
  state.lastReport = report;
  state.activity = emptyActivity();
  state.lastSeen = now;
  return report;
}

/** Marca el estado como visto/guardado: reinicia la actividad del informe. */
export function markSeen(state, now) {
  state.lastSeen = now;
  state.activity = emptyActivity();
}

/* ------------------------------------------------------------------ */
/* Utilidades de presentación                                          */
/* ------------------------------------------------------------------ */

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0 s';
  let seconds = Math.ceil(ms / 1000);
  const days = Math.floor(seconds / 86400);
  seconds -= days * 86400;
  const hours = Math.floor(seconds / 3600);
  seconds -= hours * 3600;
  const minutes = Math.floor(seconds / 60);
  seconds -= minutes * 60;
  const parts = [];
  if (days > 0) parts.push(`${days} d`);
  if (hours > 0) parts.push(`${hours} h`);
  if (minutes > 0 && days === 0) parts.push(`${minutes} min`);
  if (seconds > 0 && hours === 0 && days === 0) parts.push(`${seconds} s`);
  return parts.length ? parts.join(' ') : '0 s';
}

export { RESOURCES, BASIC_RESOURCES, CAPPED_RESOURCES, FACTIONS, AREAS, AREA_ORDER, BUILDINGS, BUILDING_ORDER, RECIPES, TECHS, TECH_ORDER, SHIPS, SHIP_TYPES, NODE_TYPES, MAP_NODES, MAP_NODE_BY_ID, PIRATE_SECTORS, CLAIM_COST, CONTROL_HOLD_MS, TACTICAL_SHIELD_HOURS, MARKET_BASE_PRICES };
