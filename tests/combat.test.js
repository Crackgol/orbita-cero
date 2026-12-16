import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classMultiplier,
  resolveBattle,
  predictBattle,
  cloneFleet,
  fleetValue,
  fleetSummary,
} from '../src/core/combat.js';

test('multiplicadores piedra-papel-tijera suave', () => {
  assert.equal(classMultiplier('caza', 'bombardero'), 1.25);
  assert.equal(classMultiplier('bombardero', 'caza'), 0.8);
  assert.equal(classMultiplier('bombardero', 'crucero'), 1.25);
  assert.equal(classMultiplier('crucero', 'bombardero'), 0.8);
  assert.equal(classMultiplier('crucero', 'caza'), 1.25);
  assert.equal(classMultiplier('caza', 'crucero'), 0.8);
  assert.equal(classMultiplier('caza', 'caza'), 1.0);
  assert.equal(classMultiplier('escolta', 'crucero'), 1.0);
});

test('la misma semilla produce exactamente el mismo resultado', () => {
  const atk = { caza: 8, bombardero: 3, crucero: 2 };
  const def = { caza: 5, bombardero: 2, crucero: 1 };
  const a = resolveBattle(atk, def, { seed: 42, defenseReduction: 0.1 });
  const b = resolveBattle(atk, def, { seed: 42, defenseReduction: 0.1 });
  assert.deepEqual(a, b);
  assert.ok(a.rounds.length <= 3 && a.rounds.length >= 1);
});

test('una fuerza abrumadoramente superior gana y conserva valor', () => {
  const atk = { crucero: 20, bombardero: 15, caza: 20 };
  const def = { caza: 2 };
  const res = resolveBattle(atk, def, { seed: 7 });
  assert.equal(res.winner, 'attacker');
  assert.ok(fleetValue(res.attackerRemaining) > fleetValue(res.defenderRemaining));
  assert.equal(res.defenderValueRemaining, 0);
  assert.ok(res.attackerLosses.caza + res.attackerLosses.bombardero + res.attackerLosses.crucero >= 0);
});

test('el defensor gana en empate de valor de flota', () => {
  const res = resolveBattle({ transporte: 2 }, { transporte: 2 }, { seed: 3 });
  assert.equal(res.winner, 'defender');
});

test('la reducción de defensa disminuye el daño recibido', () => {
  const atk = { caza: 10 };
  const def = { caza: 10 };
  const noDef = resolveBattle(atk, def, { seed: 5, defenseReduction: 0 });
  const highDef = resolveBattle(atk, def, { seed: 5, defenseReduction: 0.5 });
  assert.ok(highDef.rounds[0].damageToDefender < noDef.rounds[0].damageToDefender);
});

test('predictBattle etiqueta el resultado probable', () => {
  const strong = predictBattle({ crucero: 20, bombardero: 10 }, { caza: 2 }, {});
  assert.equal(strong.label, 'Victoria probable');
  assert.equal(strong.tone, 'good');
  const weak = predictBattle({ caza: 1 }, { crucero: 20, bombardero: 10 }, {});
  assert.equal(weak.label, 'Derrota probable');
  assert.equal(weak.tone, 'danger');
});

test('utilidades de flota', () => {
  const f = cloneFleet({ caza: 2, crucero: 1 });
  assert.equal(fleetValue(f), 2 * 60 + 200);
  assert.deepEqual(fleetSummary(f), ['2 Cazas', '1 Crucero']);
});
