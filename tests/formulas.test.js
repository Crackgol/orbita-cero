import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/core/formulas.js';

test('A.1 coste de mejora sigue coste_base × 1,55^(n−1) redondeado', () => {
  const base = 100;
  // La tabla 8.7 del GDD está redondeada a mano (2130/5120); la fórmula del
  // Apéndice A.1 da 2149,4 y 5164,0, que es lo que aplica el motor.
  assert.equal(F.costForLevel(base, 1), 100);
  assert.equal(F.costForLevel(base, 2), 155);
  assert.equal(F.costForLevel(base, 3), 240);
  assert.equal(F.costForLevel(base, 5), 580);
  assert.equal(F.costForLevel(base, 8), 2150);
  assert.equal(F.costForLevel(base, 10), 5160);
  assert.ok(F.costForLevel(base, 12) > F.costForLevel(base, 11));
});

test('A.2/A.3 tiempo y producción escalan con las fórmulas del GDD', () => {
  assert.equal(F.productionAt(20, 1), 20);
  assert.ok(Math.abs(F.productionAt(20, 5) - 20 * Math.pow(1.38, 4)) < 1e-9);
  assert.equal(Math.round(F.productionAt(20, 5)), 73); // tabla del GDD
  assert.ok(Math.abs(F.productionAt(20, 10) - 20 * Math.pow(1.38, 9)) < 1e-9);
  const t2 = F.timeForLevel(90, 2);
  assert.ok(Math.abs(t2 - 90 * 1.48) < 1e-9);
  const t2bonus = F.timeForLevel(90, 2, 0.25);
  assert.ok(Math.abs(t2bonus - 90 * 1.48 * 0.75) < 1e-9);
});

test('A.4 capacidad de almacén y fracción protegida', () => {
  assert.equal(F.storageCapacity(1), 2000);
  assert.equal(F.storageCapacity(2), 2900);
  assert.ok(Math.abs(F.protectedFraction(1) - 0.115) < 1e-9);
  assert.ok(Math.abs(F.protectedFraction(10) - 0.25) < 1e-9);
  assert.equal(F.protectedFraction(20), 0.40);
  assert.equal(F.protectedFraction(30), 0.40);
});

test('A.6/A.7 viaje y combustible', () => {
  assert.equal(F.travelTimeHours(200, 100, 1), 2);
  assert.equal(F.travelTimeHours(200, 100, 1.2), 2.4);
  assert.equal(F.fuelForTravel(200, 10), 40);
});

test('A.9 influencia de sector', () => {
  assert.equal(F.influenceValue({ outposts: 1, activeRoutes: 1 }), 14);
  assert.equal(
    F.influenceValue({ outposts: 2, activeRoutes: 3, stationedFleets: 1, treaties: 2, sabotages: 1 }),
    20 + 12 + 2 + 6 - 5,
  );
});

test('A.10 botín de asedio y de convoy', () => {
  assert.equal(F.siegeLoot(1000, 1), 200);
  assert.equal(F.siegeLoot(1000, 0.5), 100);
  // factor_diferencia se limita a 0.3
  assert.ok(Math.abs(F.siegeLoot(1000, 0.1) - 60) < 1e-9);
  assert.equal(F.convoyLoot(500), 150);
});

test('A.11 coste de aceleradores con rendimiento decreciente', () => {
  assert.equal(F.speedupCost(10, 0), 2);
  assert.equal(F.speedupCost(10, 1), Math.ceil(2 * 1.15));
  assert.equal(F.speedupCost(360, 0), 60);
  assert.equal(F.speedupCost(0, 0), 0);
  assert.equal(F.DAILY_SPEEDUP_CAP_MINUTES, 2880);
});

test('curva de progresión de referencia del GDD', () => {
  assert.equal(F.GDD_PROGRESSION_CURVE.length, 6);
  assert.deepEqual(F.GDD_PROGRESSION_CURVE[5], { day: 56, commandLevel: 30, productionPerHour: 55000 });
});
