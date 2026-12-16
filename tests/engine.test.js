import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/core/engine.js';
import * as F from '../src/core/formulas.js';
import { fleetValue, cloneFleet } from '../src/core/combat.js';
import { saveGame, loadGame, clearGame, SAVE_KEY, migrateState } from '../src/core/persistence.js';

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function fresh(now = T0) {
  const state = E.createNewGame({ now });
  E.completeOnboarding(state, { faction: 'cartografos', stationName: 'Génesis I' });
  E.consumeReport(state, now);
  return state;
}

test('nueva partida: niveles iniciales, recursos y escudo de novato', () => {
  const state = E.createNewGame({ now: T0 });
  assert.equal(state.buildings.command.level, 1);
  assert.equal(state.buildings.warehouse.level, 1);
  assert.equal(state.buildings.dock.level, 1);
  assert.equal(state.buildings.hydro.level, 0);
  assert.equal(E.getCapacity(state), 2000);
  assert.equal(E.getRouteLimit(state), 1);
  assert.equal(E.getQueueSlots(state), 1);
  assert.equal(state.faction, 'cartografos');
  const shield = E.getShieldStatus(state, T0 + 1000);
  assert.equal(shield.active, true);
  assert.equal(shield.type, 'novato');
  // sectores descubiertos inicialmente: home y sus 4 vecinos
  const discovered = Object.values(state.sectors).filter((s) => s.discovered).length;
  assert.equal(discovered, 5);
});

test('Hidroponía nivel 1 es instantánea y produce 20 Alimento/h', () => {
  const state = fresh();
  const before = state.resources.metal;
  const res = E.startUpgrade(state, 'hydro', T0);
  assert.equal(res.instant, true);
  assert.equal(state.buildings.hydro.level, 1);
  assert.equal(state.resources.metal, before - 100);
  E.advanceTime(state, T0 + HOUR);
  assert.ok(Math.abs(state.resources.food - (300 + 20)) < 1e-6);
  assert.ok(Math.abs(state.resources.energy - (150 + 30)) < 1e-6);
  const report = E.consumeReport(state, T0 + HOUR);
  assert.ok(Math.abs(report.produced.food - 20) < 1e-6);
  assert.ok(Math.abs(report.produced.energy - 30) < 1e-6);
});

test('mejora con evento programado, tiempo de fórmula y finalización diferida', () => {
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0); // nivel 1 instantáneo
  const metalBefore = state.resources.metal;
  const started = E.startUpgrade(state, 'hydro', T0); // nivel 2
  assert.equal(started.instant, false);
  const expectedTime = 90 * 1.48; // tiempo_base × 1,48^(2−1)
  assert.ok(Math.abs((started.event.finishAt - T0) / 1000 - expectedTime) < 1e-6);
  assert.equal(state.resources.metal, metalBefore - 155);
  // antes de terminar sigue en nivel 1
  E.advanceTime(state, T0 + expectedTime * 1000 - 1000);
  assert.equal(state.buildings.hydro.level, 1);
  const finishAt = T0 + expectedTime * 1000;
  const resolved = E.advanceTime(state, finishAt);
  assert.equal(state.buildings.hydro.level, 2);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].type, 'building');
  // producción nivel 2 = 20 × 1,38 = 27,6/h durante una hora exacta
  const foodAtFinish = state.resources.food;
  E.advanceTime(state, finishAt + HOUR);
  const delta = state.resources.food - foodAtFinish;
  assert.ok(Math.abs(delta - 27.6) < 1e-6);
});

test('cola de construcción: segunda mejora bloqueada y cancelación con 80%', () => {
  const state = fresh();
  E.startUpgrade(state, 'command', T0); // ocupa la única cola
  assert.throws(() => E.startUpgrade(state, 'hydro', T0), /Cola de construcción ocupada/);
  const metalBefore = state.resources.metal;
  const { refund } = E.cancelUpgrade(state, 'command', T0 + 1000);
  // la Consola ya está en nivel 1: la mejora a nivel 2 cuesta 120 × 1,55 = 185 metal
  assert.equal(refund.metal, Math.floor(185 * 0.8));
  assert.equal(state.resources.metal, metalBefore + 148);
  assert.equal(state.events.filter((e) => e.type === 'building').length, 0);
  // ahora sí se puede iniciar otra
  assert.doesNotThrow(() => E.startUpgrade(state, 'hydro', T0 + 2000));
});

test('prerrequisito de Consola de Mando', () => {
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0); // hidro nivel 1
  E.advanceTime(state, T0 + 1);
  // subir hidro a nivel 2 permitido (command 1 + 1 = 2)
  E.startUpgrade(state, 'hydro', T0 + 2);
  // cancelar para liberar cola y forzar hidro a nivel 2 completándolo
  E.cancelUpgrade(state, 'hydro', T0 + 3);
  state.events = [];
  state.buildings.hydro.level = 2;
  state.buildings.command.level = 1;
  assert.throws(() => E.startUpgrade(state, 'hydro', T0 + 4), /Requiere Consola de Mando nivel 2/);
});

test('el almacén limita la producción acumulada', () => {
  const state = fresh();
  state.resources.energy = 1990;
  E.advanceTime(state, T0 + HOUR);
  assert.equal(state.resources.energy, 2000);
  const before = state.resources.energy;
  E.advanceTime(state, T0 + 2 * HOUR);
  assert.equal(state.resources.energy, before);
});

test('avance de tiempo grande con múltiples eventos intermedios', () => {
  const state = fresh();
  state.resources.metal = 5000;
  state.meta.seasonPass = true; // 2ª cola de construcción
  assert.equal(E.getQueueSlots(state), 2);
  E.startUpgrade(state, 'hydro', T0); // nivel 1 instantáneo
  E.startUpgrade(state, 'command', T0); // cola 1
  E.startUpgrade(state, 'hydro', T0); // cola 2: nivel 2
  assert.equal(state.events.length, 2);
  const tEnd = T0 + 10 * HOUR;
  const resolved = E.advanceTime(state, tEnd);
  assert.equal(resolved.length, 2);
  assert.equal(state.events.length, 0);
  assert.equal(state.buildings.command.level, 2);
  assert.equal(state.buildings.hydro.level, 2);
  assert.equal(state.lastTick, tEnd);
});

test('reclamar sector: coste, ruta automática y límite de rutas', () => {
  const state = fresh();
  assert.throws(() => E.claimSector(state, 'n5', T0), /no explorado|adyacente/);
  const metal0 = state.resources.metal;
  const fuel0 = state.resources.fuel;
  const res = E.claimSector(state, 'n1', T0);
  assert.equal(res.routeActivated, true);
  assert.equal(state.sectors.n1.owner, 'player');
  assert.equal(state.sectors.n1.route, true);
  assert.equal(state.resources.metal, metal0 - 100);
  assert.equal(state.resources.fuel, fuel0 - 30);
  // n5 se revela al reclamar n1
  assert.equal(state.sectors.n5.discovered, true);
  // n2 adyacente a home: se puede reclamar pero sin ruta (límite 1)
  const res2 = E.claimSector(state, 'n2', T0);
  assert.equal(res2.routeActivated, false);
  assert.equal(state.sectors.n2.route, false);
  assert.throws(() => E.toggleRoute(state, 'n2', T0), /Límite de rutas/);
  // la ruta de n1 produce Metal 40/h
  const metal1 = state.resources.metal;
  E.advanceTime(state, T0 + HOUR);
  assert.ok(Math.abs(state.resources.metal - (metal1 + 40)) < 1e-6);
  // mejorar el muelle a nivel 2 permite segunda ruta
  E.startUpgrade(state, 'dock', T0 + HOUR);
  E.advanceTime(state, T0 + HOUR + 150 * 1.48 * 1000);
  assert.equal(state.buildings.dock.level, 2);
  assert.equal(E.getRouteLimit(state), 2);
  E.toggleRoute(state, 'n2', T0 + 2 * HOUR);
  assert.equal(state.sectors.n2.route, true);
});

test('sector hostil no se reclama directamente', () => {
  const state = fresh();
  state.sectors.n6.discovered = true;
  assert.throws(() => E.claimSector(state, 'n6', T0), /hostil/i);
});

test('control de sector tras 24 h consecutivas con ruta activa', () => {
  const state = fresh();
  E.claimSector(state, 'n1', T0);
  assert.equal(state.sectors.n1.controlled, false);
  E.advanceTime(state, T0 + 23 * HOUR);
  assert.equal(state.sectors.n1.controlled, false);
  E.advanceTime(state, T0 + 24 * HOUR);
  assert.equal(state.sectors.n1.controlled, true);
  assert.equal(E.getControlledSectorIds(state).length, 1);
  // +5% de producción global: energía 30 → 31,5/h
  const prod = E.getProduction(state, T0 + 24 * HOUR);
  assert.ok(Math.abs(prod.rates.energy - 31.5) < 1e-6);
  // desactivar ruta reinicia el control
  E.toggleRoute(state, 'n1', T0 + 24 * HOUR);
  assert.equal(state.sectors.n1.controlled, false);
  assert.equal(state.sectors.n1.controlMs, 0);
});

test('influencia de puesto avanzado según fórmula A.9', () => {
  const state = fresh();
  E.claimSector(state, 'n4', T0); // Puesto Vigía, ruta activa
  state.sectors.n4.route = true;
  assert.equal(E.getSectorInfluence(state, 'n4'), 14);
  const inf0 = state.resources.influence;
  E.advanceTime(state, T0 + HOUR);
  assert.ok(Math.abs(state.resources.influence - (inf0 + 10)) < 1e-6);
});

test('investigación: requiere laboratorio, una a la vez y aplica bonificación', () => {
  const state = fresh();
  assert.throws(() => E.startResearch(state, 'cartografia', T0), /Laboratorio/);
  E.startUpgrade(state, 'lab', T0);
  E.advanceTime(state, T0 + 180 * 1000 + 1000);
  assert.equal(state.buildings.lab.level, 1);
  const now = state.lastTick;
  E.startResearch(state, 'cartografia', now);
  assert.throws(() => E.startResearch(state, 'hidroponia', now), /una investigación en curso/);
  // bonificación de laboratorio nivel 1: 2% de velocidad
  const evt = state.events.find((e) => e.type === 'research');
  const expected = 300 * 0.98 * 1000;
  assert.ok(Math.abs(evt.finishAt - now - expected) < 1e-6);
  E.advanceTime(state, evt.finishAt);
  assert.deepEqual(state.research.completed, ['cartografia']);
  // +10% en rutas
  E.claimSector(state, 'n1', state.lastTick);
  const prod = E.getProduction(state, state.lastTick);
  assert.ok(Math.abs(prod.rates.metal - 44) < 1e-6);
});

test('fabricación de componentes y construcción de naves', () => {
  const state = fresh();
  const metal0 = state.resources.metal;
  const crystal0 = state.resources.crystal;
  const comp0 = state.resources.components;
  E.craft(state, 'components', 2, T0);
  assert.equal(state.resources.metal, metal0 - 4);
  assert.equal(state.resources.crystal, crystal0 - 2);
  E.advanceTime(state, T0 + 1200 * 1000);
  assert.equal(state.resources.components, comp0 + 2);

  assert.throws(() => E.buildShips(state, 'caza', 1, state.lastTick), /Astillero/);
  E.startUpgrade(state, 'shipyard', state.lastTick);
  E.advanceTime(state, state.lastTick + 210 * 1000 + 1000);
  const t = state.lastTick;
  const cazas0 = state.fleet.caza;
  E.buildShips(state, 'caza', 2, t);
  E.advanceTime(state, t + 61 * 1000);
  assert.equal(state.fleet.caza, cazas0 + 2);
});

test('aceleración: coste A.11, tope diario y finalización inmediata', () => {
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0);
  const metalBefore = state.resources.metal;
  E.startUpgrade(state, 'hydro', T0); // nivel 2, 133,2 s
  assert.equal(state.resources.metal, metalBefore - 155);
  const evt = state.events.find((e) => e.type === 'building');
  const crystals0 = state.resources.timeCrystals;
  const res = E.applySpeedup(state, evt.id, T0 + 1000);
  assert.equal(res.cost, 1);
  assert.equal(state.resources.timeCrystals, crystals0 - 1);
  assert.equal(state.buildings.hydro.level, 2);
  assert.equal(state.speedups.purchases, 1);
  assert.equal(state.events.length, 0);

  // tope diario: evento ficticio de 49 h
  state.events.push({ id: 'evt_big', type: 'ship', finishAt: T0 + 1000 + 49 * HOUR, payload: { shipType: 'caza', qty: 1 } });
  assert.throws(() => E.applySpeedup(state, 'evt_big', T0 + 1000), /Tope diario/);
});

test('mercado: precios en ±30% con comisión del 5%', () => {
  const state = fresh();
  const prices = E.getMarketPrices(state, T0);
  for (const res of ['metal', 'crystal', 'food', 'fuel']) {
    const base = E.MARKET_BASE_PRICES[res];
    const factor = E.marketPriceFactor(res, T0);
    assert.ok(factor >= 0.7 - 1e-9 && factor <= 1.3 + 1e-9);
    assert.ok(Math.abs(prices[res].sell - base * factor * 0.95) < 0.011);
    assert.ok(Math.abs(prices[res].buy - base * factor * 1.05) < 0.011);
  }
  const credits0 = state.resources.credits;
  const metal0 = state.resources.metal;
  const sold = E.sellResource(state, 'metal', 10, T0);
  assert.equal(state.resources.metal, metal0 - 10);
  assert.equal(state.resources.credits, Math.round((credits0 + sold.revenue) * 100) / 100);
  const credits1 = state.resources.credits;
  const food0 = state.resources.food;
  const bought = E.buyResource(state, 'food', 5, T0);
  assert.equal(state.resources.food, food0 + 5);
  assert.equal(state.resources.credits, Math.round((credits1 - bought.cost) * 100) / 100);
  assert.throws(() => E.buyResource(state, 'food', 999999, T0), /Créditos insuficientes|Almacén lleno/);
});

test('escudo de novato bloquea ataques entrantes y se rompe al atacar', () => {
  const state = fresh();
  const fleet0 = cloneFleet(state.fleet);
  const raid = E.simulateIncomingRaid(state, T0 + 1000);
  assert.equal(raid.blockedByShield, true);
  assert.deepEqual(state.fleet, fleet0);
  assert.equal(state.stats.raidsBlockedByShield, 1);

  state.sectors.n6.discovered = true;
  state.fleet = cloneFleet({ caza: 40, crucero: 20, bombardero: 20 });
  const res = E.attackSector(state, 'n6', T0 + 2000);
  assert.equal(res.captured, true);
  const shield = E.getShieldStatus(state, T0 + 3000);
  assert.equal(shield.active, false);
});

test('escudo táctico: coste, bloqueo, recarga de 48 h', () => {
  const state = fresh();
  state.shield.until = 0; // expira el escudo de novato
  const crystal0 = state.resources.crystal;
  const res = E.activateTacticalShield(state, 8, T0);
  assert.equal(res.cost, 40);
  assert.equal(state.resources.crystal, crystal0 - 40);
  const raid = E.simulateIncomingRaid(state, T0 + 1000);
  assert.equal(raid.blockedByShield, true);
  assert.equal(raid.shieldType, 'tactico');
  // al caducar, sigue la recarga
  assert.throws(() => E.activateTacticalShield(state, 8, T0 + 8 * HOUR + 1), /recarga/);
  // pasadas 48 h desde la activación, se puede volver a usar
  assert.doesNotThrow(() => E.activateTacticalShield(state, 8, T0 + 48 * HOUR + 1));
});

test('protocolo escudo activa escudo táctico automáticamente', () => {
  const state = fresh();
  state.shield.until = 0;
  state.protocols.shield = true;
  const crystal0 = state.resources.crystal;
  const raid = E.simulateIncomingRaid(state, T0 + 1000);
  assert.equal(raid.blockedByShield, true);
  assert.equal(raid.protocolActivated, true);
  assert.equal(state.resources.crystal, crystal0 - 40);
  assert.equal(E.getShieldStatus(state, T0 + 2000).type, 'tactico');
});

test('ataque pirata entrante: derrota saquea según A.10 y activa escudo post-derrota', () => {
  const state = fresh();
  state.shield.until = 0;
  state.protocols.shield = false;
  state.protocols.reinforce = false;
  state.fleet = cloneFleet({ transporte: 1 });
  state.resources.metal = 1000;
  state.resources.crystal = 1000;
  const raid = E.simulateIncomingRaid(state, T0 + 1000);
  assert.equal(raid.defeated, true);
  assert.equal(raid.winner, 'attacker');
  // protección almacén nivel 1 = 11,5 % → no protegido 885; botín = 885 × 0,20 × 1 = 177
  const protection = F.protectedFraction(1);
  const expectedLoot = Math.floor(1000 * (1 - protection) * 0.2 * raid.factor);
  assert.equal(raid.loot.metal, expectedLoot);
  assert.equal(state.resources.metal, 1000 - expectedLoot);
  const shield = E.getShieldStatus(state, T0 + 2000);
  assert.equal(shield.active, true);
  assert.equal(shield.type, 'post_derrota');
  assert.ok(Math.abs(shield.remainingMs - (6 * HOUR - 1000)) < 1e-6);
  assert.equal(state.stats.raidsLooted, 1);
  // protocolo evacuación aumenta la fracción protegida en 15 puntos
  state.protocols.evacuate = true;
  assert.ok(Math.abs(E.getEffectiveProtectedFraction(state) - (protection + 0.15)) < 1e-9);
});

test('protocolo refuerzo añade guarnición aliada a la defensa', () => {
  const state = fresh();
  state.shield.until = 0;
  state.protocols.shield = false;
  state.protocols.reinforce = true;
  state.fleet = cloneFleet({ caza: 2 });
  const raid = E.simulateIncomingRaid(state, T0 + 1000);
  assert.ok(raid.defenseFleet.caza >= 6);
  assert.ok(raid.defenseFleet.crucero >= 2);
});

test('asedio y captura de sector pirata con botín', () => {
  const state = fresh();
  state.sectors.n6.discovered = true;
  state.fleet = cloneFleet({ crucero: 30, bombardero: 20, caza: 30 });
  const preview = E.predictSectorAttack(state, 'n6');
  assert.equal(preview.prediction.label, 'Victoria probable');
  assert.equal(preview.garrison.caza, 6);
  const metal0 = state.resources.metal;
  const res = E.attackSector(state, 'n6', T0 + 1000);
  assert.equal(res.captured, true);
  assert.equal(res.routeActivated, true);
  assert.equal(state.sectors.n6.owner, 'player');
  assert.equal(state.sectors.n6.route, true);
  assert.equal(res.loot.metal, 300);
  assert.equal(state.resources.metal, metal0 + 300);
  assert.equal(state.stats.piratesDefeated, 1);
  assert.equal(state.stats.battlesWon, 1);
  // n14 y n11 se revelan al capturar n6
  assert.equal(state.sectors.n14.discovered, true);
  assert.equal(state.sectors.n11.discovered, true);
  // n6 produce Metal 40/h
  const prod = E.getProduction(state, T0 + 1000);
  assert.ok(prod.rates.metal >= 40);
  // ya no es objetivo pirata
  assert.ok(!E.getPirateTargets(state).some((t) => t.nodeId === 'n6'));
});

test('derrota al atacar deja guarnición reducida y flota superviviente', () => {
  const state = fresh();
  state.fleet = cloneFleet({ caza: 1 });
  const res = E.attackSector(state, 'n6', T0 + 1000);
  assert.equal(res.captured, false);
  assert.equal(state.sectors.n6.owner, 'pirate');
  assert.equal(state.stats.battlesLost, 1);
  assert.ok(fleetValue(state.sectors.n6.garrison) <= fleetValue({ caza: 6, bombardero: 2, crucero: 1 }));
});

test('modo vacaciones: aviso de 12 h, producción al 50% y caducidad', () => {
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0);
  const { activateAt } = E.scheduleVacation(state, T0, 7);
  assert.equal(activateAt, T0 + 12 * HOUR);
  // antes de 12 h la producción es normal
  E.advanceTime(state, T0 + HOUR);
  assert.ok(Math.abs(E.getProduction(state, T0 + HOUR).rates.food - 20) < 1e-6);
  E.advanceTime(state, activateAt + 1000);
  assert.equal(state.vacation.active, true);
  assert.ok(Math.abs(E.getProduction(state, activateAt + 1000).rates.food - 10) < 1e-6);
  // sigue activo al día 6, inactivo tras 7 días
  E.advanceTime(state, activateAt + 6 * DAY);
  assert.equal(state.vacation.active, true);
  E.advanceTime(state, activateAt + 7 * DAY + 1000);
  assert.equal(state.vacation.active, false);
});

test('bonificación de facción Cultivadores Verdes (+5% alimento y biomateriales)', () => {
  const state = E.createNewGame({ now: T0, faction: 'cultivadores' });
  state.buildings.hydro.level = 1;
  assert.ok(Math.abs(E.getProduction(state, T0).rates.food - 21) < 1e-9);
  state.buildings.genetics.level = 1;
  assert.ok(Math.abs(E.getProduction(state, T0).rates.biomaterial - 8.4) < 1e-9);
  // Guardia Ámbar: +5% defensa
  const guard = E.createNewGame({ now: T0, faction: 'guardia' });
  assert.ok(Math.abs(E.getPlayerDefenseReduction(guard) - 0.05) < 1e-9);
});

test('informe de ausencia: producción, eventos y batallas desde la última visita', () => {
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0);
  E.startUpgrade(state, 'command', T0); // termina en 180 s
  const later = T0 + 2 * HOUR;
  E.advanceTime(state, later);
  const report = E.consumeReport(state, later);
  assert.equal(report.elapsedMs, 2 * HOUR);
  assert.ok(Math.abs(report.produced.food - 40) < 1e-6);
  assert.ok(report.produced.energy > 60); // comando nivel 2 desde los 180 s
  // evento instantáneo de Hidroponía + finalización de la Consola
  assert.equal(report.events.length, 2);
  assert.ok(report.events.some((e) => /Consola de Mando/.test(e.text)));
  assert.ok(report.events.some((e) => /Cultivos Hidropónicos/.test(e.text)));
  // tras consumir, un nuevo consumo sin tiempo no duplica producción
  const report2 = E.consumeReport(state, later);
  assert.equal(report2.elapsedMs, 0);
  assert.deepEqual(report2.produced, {});
});

test('persistencia: guardar, cargar y migrar', () => {
  const storage = memoryStorage();
  const state = fresh();
  E.startUpgrade(state, 'hydro', T0);
  E.advanceTime(state, T0 + 30 * 60 * 1000);
  E.markSeen(state, T0 + 30 * 60 * 1000);
  assert.equal(saveGame(state, storage), true);
  assert.ok(storage.getItem(SAVE_KEY));
  const loaded = loadGame(storage, T0 + 2 * HOUR);
  assert.equal(loaded.buildings.hydro.level, 1);
  assert.equal(loaded.meta.stationName, 'Génesis I');
  // el tiempo offline se resuelve al avanzar
  E.advanceTime(loaded, T0 + 2 * HOUR - 30 * 60 * 1000 + 30 * 60 * 1000);
  const report = E.consumeReport(loaded, T0 + 2 * HOUR);
  assert.ok(Math.abs(report.produced.food - 30) < 1e-6);
  clearGame(storage);
  assert.equal(loadGame(storage, T0), null);
  // migración de un guardado incompleto
  const migrated = migrateState({ createdAt: T0, resources: { metal: 123 } }, T0);
  assert.equal(migrated.resources.metal, 123);
  assert.equal(migrated.buildings.command.level, 1);
  assert.equal(migrated.fleet.caza, 6);
});
