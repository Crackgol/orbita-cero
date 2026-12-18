import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARMOR_LEVELS, BOSSES, DIFFICULTIES, FLOORS, GRENADE_LEVELS, PISTOL_LEVELS,
  SHIELD_LEVELS, SPAWN_INTERVALS, MAG_SIZE, HEAT_COLD_SHOTS, SPIDER_WAVE_INTERVAL,
  SPIDER_WAVE_COUNT, HIVE_BURST_COUNT, HIVE_HP, HIVE_COUNT,
  addAmmo, addGrenades, addMedkits, addScrap,
  applyShieldHit, balanceTable, bossStats, buyUpgrade, createRun, defeatBoss,
  descendFloor, deserializeRun, enemyStats, firePistol, fragmentCount,
  grenadeDamage, hurtPlayer, loadRun, pistolCycle, pistolStats, progressMission,
  raiseShield, reloadPistol, respawn, saveRun, serializeRun, shieldStats,
  simulateSpawner, throwGrenade, tickSpawner, tickState, upgradeCost, upgradeInfo, useMedkit,
} from '../vortice/core.js';

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

/** Avanza el tiempo hasta que el arma pueda volver a disparar. */
function fireAndCool(state, opts) {
  const r = firePistol(state, opts);
  if (r.ok) tickState(state, r.cooldown + 1e-6);
  return r;
}

test('V7 · tabla maestra 10.2 respeta los invariantes de balance', () => {
  const rows = balanceTable();
  assert.equal(rows.length, 7);
  for (const row of rows) {
    assert.ok(row.spiderHp <= row.grenadeDamage, `piso ${row.floor}: la granada debe matar arañas`);
    assert.equal(row.shotsToKill, 6, `piso ${row.floor}: 6 disparos a un Pinzatento`);
    assert.ok(row.grenadePct >= 5.4 && row.grenadePct <= 5.8, `piso ${row.floor}: granada ≈5,5 % (${row.grenadePct})`);
    assert.equal(row.shieldCapacity, row.bossLight + row.bossHeavy, `piso ${row.floor}: escudo = ligero + pesado`);
    assert.ok(row.shieldEqualsBoss);
    assert.ok(row.bossHeavyPct <= 60, `piso ${row.floor}: pesado ≤60 % de PV`);
  }
  // Casos concretos del GDD
  assert.equal(enemyStats(1, 'spider').hp, 10);
  assert.equal(enemyStats(1, 'pinzatento').hp, 180);
  assert.equal(enemyStats(7, 'pinzatento').hp, 324);
  assert.equal(BOSSES.cerbero.hp, 1500);
  assert.equal(BOSSES.ouroboros.heavy, 250);
  assert.equal(SHIELD_LEVELS[0].capacity, 110);
  assert.equal(SHIELD_LEVELS[6].capacity, 350);
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(upgradeCost), [120, 186, 288, 447, 693, 1074]);
});

test('V7 · pistola: cargador de 30 (18 fríos, 19–29 recalentados, 30.º bloquea y recarga)', () => {
  assert.equal(MAG_SIZE, 30);
  assert.equal(HEAT_COLD_SHOTS, 18);
  const state = createRun();
  assert.equal(state.player.weapon.ammoMag, 30);
  assert.equal(state.player.weapon.reserve, 90);
  const cycle = pistolCycle(1);
  assert.ok(Math.abs(cycle.total - 17.57) < 1e-9);
  assert.equal(cycle.mag, 30);
  assert.equal(cycle.coldShots, 18);
  assert.equal(cycle.hotShots, 11);
  assert.ok(cycle.sustainedDps > 51 && cycle.sustainedDps < 52);

  const shots = [];
  for (let i = 0; i < 29; i++) shots.push(fireAndCool(state));
  shots.push(firePistol(state));
  assert.equal(shots[17].heat, 'cold');
  assert.ok(Math.abs(shots[18].cooldown - 0.67) < 1e-9);
  assert.equal(shots[18].heat, 'hot');
  assert.equal(shots[28].heat, 'hot');
  assert.equal(shots[29].heat, 'blocked');
  assert.ok(state.player.weapon.blocked);
  assert.equal(state.player.weapon.ammoMag, 0);
  assert.equal(state.player.weapon.reserve, 90);

  // Al terminar el bloqueo consume 30 de reserva y deja el cargador lleno
  tickState(state, 3.0);
  assert.equal(state.player.weapon.blocked, false);
  assert.equal(state.player.weapon.reserve, 60);
  assert.equal(state.player.weapon.ammoMag, 30);
  assert.equal(state.player.weapon.shotsFired, 0);

  // 6 disparos × 30 = 180 PV: mata justo a un Pinzatento del piso 1
  assert.equal(6 * PISTOL_LEVELS[0].damage, enemyStats(1, 'pinzatento').hp);
});

test('V7 · pistola: recarga manual, recarga parcial y modo emergencia', () => {
  const state = createRun();
  fireAndCool(state);
  fireAndCool(state);
  const r = reloadPistol(state);
  assert.equal(r.ok, true);
  assert.equal(state.player.weapon.reloading, true);
  tickState(state, 1.8);
  assert.equal(state.player.weapon.reloading, false);
  assert.equal(state.player.weapon.ammoMag, 30);
  assert.equal(state.player.weapon.reserve, 60);

  // Reserva parcial: carga solo lo que queda
  const partial = createRun();
  fireAndCool(partial);
  partial.player.weapon.reserve = 12;
  reloadPistol(partial);
  tickState(partial, 1.8);
  assert.equal(partial.player.weapon.ammoMag, 12);
  assert.equal(partial.player.weapon.reserve, 0);

  // Sin reserva tras el 30.º disparo → emergencia (60 % de daño, 1,2 s)
  const s2 = createRun();
  s2.player.weapon.reserve = 0;
  s2.player.weapon.ammoMag = 1;
  s2.player.weapon.shotsFired = 29;
  const last = firePistol(s2);
  assert.equal(last.ok, true);
  assert.equal(last.heat, 'blocked');
  tickState(s2, 3.0);
  assert.equal(s2.player.weapon.emergency, true);
  const em = firePistol(s2);
  assert.equal(em.ok, true);
  assert.equal(em.damage, 18); // 30 × 0,6
  assert.equal(em.cooldown, 1.2);
  addAmmo(s2, 10);
  assert.equal(s2.player.weapon.emergency, false);
});

test('V7 · granada: mata enjambres, 5,5 % al Pinzatento y mitad a jefes', () => {
  const state = createRun();
  for (let floor = 1; floor <= 7; floor++) {
    state.floor = floor;
    const spider = enemyStats(floor, 'spider');
    const pinza = enemyStats(floor, 'pinzatento');
    const g = GRENADE_LEVELS[floor - 1];
    state.player.upgrades.grenade = floor;
    assert.ok(g.damage >= spider.hp, `piso ${floor}: granada mata arañas`);
    const pct = grenadeDamage(state.player, { target: 'pinzatento', floor }) / pinza.hp;
    assert.ok(pct > 0.05 && pct < 0.062, `piso ${floor}: ${(pct * 100).toFixed(2)} %`);
  }
  state.player.upgrades.grenade = 1;
  const boss = grenadeDamage(state.player, { target: 'boss' });
  assert.equal(boss, GRENADE_LEVELS[0].damage * 0.5);

  const t = throwGrenade(state);
  assert.equal(t.ok, true);
  assert.equal(state.player.grenades, 2);
  const again = throwGrenade(state);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'Reutilizando');
  tickState(state, 2.5);
  assert.equal(throwGrenade(state).ok, true);
});

test('V7 · escudo: capacidad = pesado + ligero y rotura con sobrante del 50 %', () => {
  for (let floor = 1; floor <= 7; floor++) {
    const state = createRun();
    state.floor = floor;
    state.player.upgrades.shield = floor;
    const sh = shieldStats(state.player);
    const boss = bossStats(floor);
    state.player.shield.charge = sh.capacity;
    state.player.shield.max = sh.capacity;
    assert.equal(sh.capacity, boss.light + boss.heavy);
    const a = applyShieldHit(state, boss.heavy);
    const b = applyShieldHit(state, boss.light);
    assert.equal(a.blocked, true);
    assert.equal(b.blocked, true);
    assert.equal(state.player.shield.charge, 0);
    assert.equal(b.broken, true, 'el golpe que deja la carga a 0 rompe el escudo');
    const c = applyShieldHit(state, boss.light);
    assert.equal(c.blocked, false, 'durante el enfriamiento no bloquea');
    assert.ok(state.player.shield.brokenUntil > state.time);
    // Sobrante del 50 % al romper con carga insuficiente
    const s2 = createRun();
    s2.player.shield.charge = 30;
    const over = applyShieldHit(s2, boss.heavy);
    assert.equal(over.broken, true);
    assert.ok(over.overflow > 0 && over.overflow <= boss.heavy * 0.5);
  }
  // Parry: cuesta la mitad
  const state = createRun();
  state.player.shield.charge = 110;
  const r = applyShieldHit(state, 80, { parry: true });
  assert.equal(r.cost, 40);
  assert.equal(state.player.shield.charge, 70);
  // Regeneración tras 3 s sin golpes
  state.time = 10;
  state.player.shield.lastHitAt = 0;
  state.player.shield.charge = 50;
  tickState(state, 1);
  assert.ok(state.player.shield.charge > 70);
});

test('V7 · relojes de aparición: solo 2 arañas cada 1,3 min (78 s) + Pinzatentos', () => {
  assert.equal(SPIDER_WAVE_INTERVAL, 78);
  assert.equal(SPIDER_WAVE_COUNT, 2);
  assert.equal(HIVE_BURST_COUNT, 10);
  assert.equal(HIVE_HP, 120);
  assert.equal(HIVE_COUNT, 2);
  const { spawns } = simulateSpawner(1, 1900, { difficulty: 'normal' });
  const byType = spawns.reduce((acc, s) => ((acc[s.type] = (acc[s.type] || 0) + 1), acc), {});
  assert.equal(byType.spiders, 24, '1900 s / 78 s = 24 oleadas');
  assert.equal(byType.single, 4);
  assert.equal(byType.pair, 2);
  assert.equal(byType.pack, undefined);
  assert.equal(byType.patrol, undefined);

  // Cada oleada de arañas es exactamente de 2 y cae en múltiplos de 78 s
  const waves = spawns.filter((s) => s.type === 'spiders');
  assert.equal(waves.length, 24);
  waves.forEach((w, i) => {
    assert.equal(w.count, 2, 'cada oleada son solo 2 arañas');
    assert.ok(Math.abs(w.at - (i + 1) * 78) < 0.6, `oleada ${i + 1} en ${(i + 1) * 78} s`);
  });

  // Colisión del minuto 30 y del 15: la pareja reemplaza al Pinzatento solo
  const at = (type, sec) => spawns.some((s) => s.type === type && Math.abs(s.at - sec) < 0.6);
  assert.ok(at('pair', 900), 'pareja en 15:00');
  assert.ok(at('pair', 1800), 'pareja en 30:00');
  assert.ok(!spawns.some((s) => s.type === 'single' && Math.abs(s.at - 900) < 1));
  assert.ok(!spawns.some((s) => s.type === 'single' && Math.abs(s.at - 1800) < 1));
});

test('V7 · relojes: pausa, dificultad y oleadas iguales en todos los pisos', () => {
  const sp = createRun().spawner;
  const before = sp.clock;
  tickSpawner(sp, 10, { paused: true });
  assert.equal(sp.clock, before);
  tickSpawner(sp, 10);
  assert.ok(sp.clock > before);

  const slow = createRun({ difficulty: 'explorador' }).spawner;
  const fast = createRun({ difficulty: 'pesadilla' }).spawner;
  tickSpawner(slow, 100);
  tickSpawner(fast, 100);
  assert.ok(slow.clock < fast.clock, 'Explorador espacia más los relojes');

  for (let floor = 1; floor <= 7; floor++) {
    const waves = simulateSpawner(floor, 1800, { difficulty: 'normal' }).spawns.filter((s) => s.type === 'spiders');
    assert.equal(waves.length, 23, `piso ${floor}: 23 oleadas en 30 min`);
    assert.ok(waves.every((w) => w.count === 2), `piso ${floor}: todas las oleadas son de 2`);
    assert.equal(waves[0].at, 78, `piso ${floor}: primera oleada a los 78 s`);
  }
});

test('V7 · misión obligatoria, fragmento, jefe y descenso con curación', () => {
  const state = createRun();
  assert.equal(state.mission.main.id, 'M1');
  assert.equal(state.arenaOpen, false);
  for (let i = 0; i < 3; i++) progressMission(state, 'main');
  assert.equal(state.mission.main.done, true);
  assert.equal(state.arenaOpen, true);
  assert.equal(fragmentCount(state), 1);
  assert.ok(state.player.fragments & 1);

  state.player.hp = 100;
  const reward = defeatBoss(state);
  assert.equal(reward.core, 1);
  assert.equal(state.player.cores, 1);
  assert.equal(state.elevatorActive, true);
  assert.equal(state.player.maxUpgradeLevel, 2);

  const down = descendFloor(state);
  assert.equal(down.ok, true);
  assert.equal(state.floor, 2);
  assert.ok(state.player.hp > 100, 'cura 25 % al bajar');
  assert.equal(state.mission.main.id, 'M3');
  assert.equal(state.elevatorActive, false);
  assert.equal(state.arenaOpen, false);
  assert.equal(state.spawner.floor, 2);

  // Sin jefe derrotado no hay ascensor
  assert.equal(descendFloor(state).ok, false);
});

test('V7 · misiones opcionales dan recompensa y el fragmento se conserva al morir', () => {
  const state = createRun();
  for (let i = 0; i < 3; i++) progressMission(state, 'main');
  const opt = state.mission.optional[0];
  assert.equal(opt.id, 'M2');
  const scrap = state.player.scrap;
  state.player.weapon.reserve = 20;
  const ammo = state.player.weapon.reserve;
  for (let i = 0; i < opt.total; i++) progressMission(state, 0);
  assert.ok(state.player.scrap >= scrap + 40);
  assert.ok(state.player.weapon.reserve >= ammo + 10);

  const fragments = state.player.fragments;
  respawn(state);
  assert.equal(state.player.fragments, fragments);
  assert.ok(state.player.medkits >= 2);
  assert.ok(state.player.weapon.reserve >= 90);
  assert.equal(state.player.weapon.ammoMag, 30);
});

test('V7 · mejoras bloqueadas hasta el jefe y costes exactos', () => {
  const state = createRun();
  state.player.scrap = 10000;
  const locked = upgradeInfo(state, 'pistol');
  assert.equal(locked.can, false);
  assert.equal(locked.locked, true);

  defeatBoss(state); // desbloquea nivel 2
  const info = upgradeInfo(state, 'pistol');
  assert.equal(info.can, true);
  assert.equal(info.cost, 120);
  const bought = buyUpgrade(state, 'pistol');
  assert.equal(bought.ok, true);
  assert.equal(state.player.upgrades.pistol, 2);
  assert.equal(state.player.scrap, 10000 + 150 - 120);

  const hpBefore = state.player.maxHp;
  state.player.upgrades.armor = 1;
  state.player.scrap = 10000;
  state.player.maxUpgradeLevel = 2;
  buyUpgrade(state, 'armor');
  assert.equal(state.player.maxHp, ARMOR_LEVELS[1].hp);
  assert.ok(state.player.maxHp > hpBefore);
});

test('V7 · daño, curación, munición y chatarra respetan el GDD', () => {
  const state = createRun();
  state.player.hp = 100;
  assert.equal(hurtPlayer(state, 30), false);
  assert.equal(state.player.hp, 70);
  assert.equal(hurtPlayer(state, 100), true);
  assert.equal(state.player.hp, 0);

  const med = createRun();
  med.player.hp = 50;
  const medResult = useMedkit(med);
  assert.equal(medResult.ok, true);
  assert.equal(med.player.hp, 110);
  assert.equal(med.player.medkits, 2);
  assert.equal(useMedkit(med).ok, true);
  med.player.hp = med.player.maxHp;
  assert.equal(useMedkit(med).ok, false);

  const ammoState = createRun();
  ammoState.player.weapon.reserve = 20;
  assert.equal(addAmmo(ammoState, 15), 15);
  assert.equal(ammoState.player.weapon.reserve, 35);
  assert.equal(addAmmo(ammoState, 100), 55, 'tope de reserva 90 en nivel 1');
  assert.equal(addGrenades(ammoState, 10), 0, 'tope de granadas nivel 1 = 3');
  assert.equal(addMedkits(ammoState, 10), 0);
  assert.equal(addScrap(ammoState, 100), 100);
  assert.equal(ammoState.player.scrap, 100);
  assert.equal(DIFFICULTIES.explorador.loot, 1.25);
  assert.equal(addScrap(createRun({ difficulty: 'explorador' }), 100), 125);
});

test('V7 · guardado y carga conservan la partida', () => {
  const state = createRun({ difficulty: 'veterano', demoFactor: 2 });
  state.floor = 2;
  state.player.scrap = 777;
  state.player.hp = 123;
  state.player.upgrades.pistol = 2;
  state.mission = { main: null, optional: [] };
  const json = serializeRun(state);
  const loaded = deserializeRun(json);
  assert.ok(loaded);
  assert.equal(loaded.floor, 2);
  assert.equal(loaded.difficulty, 'veterano');
  assert.equal(loaded.player.scrap, 777);
  assert.equal(loaded.player.hp, 123);
  assert.equal(loaded.player.upgrades.pistol, 2);
  assert.ok(loaded.mission);
  assert.ok(loaded.spawner);

  const storage = memStorage();
  assert.equal(saveRun(storage, state), true);
  const fromStorage = loadRun(storage);
  assert.equal(fromStorage.player.scrap, 777);

  assert.equal(deserializeRun('{"version":"otra"}'), null);
  assert.equal(deserializeRun('no json'), null);
});

test('V7 · datos del GDD: 7 pisos, radios, jefes y relojes base', () => {
  assert.equal(FLOORS.length, 7);
  assert.deepEqual(FLOORS.map((f) => f.radius), [140, 120, 100, 85, 70, 50, 35]);
  assert.deepEqual(FLOORS.map((f) => f.boss), ['cerbero', 'hidra', 'minotauro', 'gorgona', 'quimera', 'leviatan', 'ouroboros']);
  assert.deepEqual(SPAWN_INTERVALS, { pair: 900, single: 300, spiders: 78 });
  assert.equal(pistolStats(createRun().player).reserveMax, 90);
  assert.equal(pistolStats({ upgrades: { pistol: 5 } }).reserveMax, 110);
  assert.equal(pistolStats(createRun().player).mag, 30);
  assert.equal(pistolCycle(7).damage, 54);
  assert.equal(pistolCycle(7).mag, 30);
  assert.ok(pistolCycle(7).sustainedDps > 110);
});
