/**
 * Combate asíncrono determinista (GDD 10.3 y Apéndice A.8).
 * - 3 rondas.
 * - Multiplicadores de clase 1,25 / 1,0 / 0,8.
 * - Aleatoriedad controlada de ±5 %.
 * - El daño se aplica primero a escudos y luego a casco (modelados como un
 *   pool de vitalidad por tipo de nave; los escudos se consumen antes que el casco).
 * - Gana quien conserve más valor de flota al final de la ronda 3.
 */
import { SHIPS, SHIP_TYPES, CLASS_MULTIPLIER } from './data.js';
import { mulberry32, hashString } from './rng.js';

export function cloneFleet(fleet = {}) {
  const out = {};
  for (const type of SHIP_TYPES) out[type] = Math.max(0, Math.floor(fleet?.[type] || 0));
  return out;
}

export function addFleets(...fleets) {
  const out = cloneFleet({});
  for (const fleet of fleets) {
    for (const type of SHIP_TYPES) out[type] += Math.max(0, Math.floor(fleet?.[type] || 0));
  }
  return out;
}

export function fleetValue(fleet = {}) {
  let total = 0;
  for (const type of SHIP_TYPES) total += Math.max(0, fleet?.[type] || 0) * SHIPS[type].value;
  return total;
}

export function fleetUnits(fleet = {}) {
  let total = 0;
  for (const type of SHIP_TYPES) total += Math.max(0, fleet?.[type] || 0);
  return total;
}

export function fleetAttack(fleet = {}) {
  let total = 0;
  for (const type of SHIP_TYPES) total += Math.max(0, fleet?.[type] || 0) * SHIPS[type].attack;
  return total;
}

export function fleetSummary(fleet = {}) {
  return SHIP_TYPES.filter((t) => (fleet?.[t] || 0) > 0).map((t) => `${fleet[t]} ${SHIPS[t].name}${fleet[t] > 1 ? 's' : ''}`);
}

export function emptyFleet(fleet = {}) {
  return fleetUnits(fleet) === 0;
}

/** Multiplicador de clase del atacante `a` contra el defensor `b`. */
export function classMultiplier(a, b) {
  if (a === b) return CLASS_MULTIPLIER.neutral;
  if (SHIPS[a]?.strongVs === b) return CLASS_MULTIPLIER.advantage;
  if (SHIPS[b]?.strongVs === a) return CLASS_MULTIPLIER.disadvantage;
  return CLASS_MULTIPLIER.neutral;
}

function initSide(fleet = {}) {
  const units = [];
  for (const type of SHIP_TYPES) {
    const count = Math.max(0, Math.floor(fleet?.[type] || 0));
    if (count <= 0) continue;
    const maxHP = SHIPS[type].hull + SHIPS[type].shield;
    units.push({ type, count, hp: count * maxHP, maxHP });
  }
  return units;
}

function sideFleet(units) {
  const out = cloneFleet({});
  for (const unit of units) out[unit.type] = unit.count;
  return out;
}

function sideHP(units) {
  return units.reduce((sum, u) => sum + u.hp, 0);
}

function sideCount(units) {
  return units.reduce((sum, u) => sum + u.count, 0);
}

/** Daño de una ronda: Σ(ataque × cantidad) × mult_clase × (1 ± 0,05). */
function computeDamage(attackers, defenders, rng) {
  if (sideCount(attackers) === 0 || sideCount(defenders) === 0) return 0;
  const totalDefCount = sideCount(defenders);
  let totalDamage = 0;
  const breakdown = [];
  for (const unit of attackers) {
    if (unit.count <= 0) continue;
    const ship = SHIPS[unit.type];
    if (ship.attack <= 0) continue;
    let weightedMult = 0;
    for (const target of defenders) {
      if (target.count <= 0) continue;
      weightedMult += (target.count / totalDefCount) * classMultiplier(unit.type, target.type);
    }
    const luck = 0.95 + rng() * 0.1;
    const damage = unit.count * ship.attack * weightedMult * luck;
    totalDamage += damage;
    breakdown.push({ type: unit.type, damage });
  }
  return { totalDamage, breakdown };
}

/** Distribuye el daño proporcionalmente a la vitalidad actual de cada tipo. */
function applyDamage(units, rawDamage) {
  const totalHP = sideHP(units);
  if (totalHP <= 0 || rawDamage <= 0) return;
  const damage = Math.min(rawDamage, totalHP);
  for (const unit of units) {
    if (unit.count <= 0) continue;
    const share = damage * (unit.hp / totalHP);
    unit.hp = Math.max(0, unit.hp - share);
    let newCount = unit.hp <= 1e-9 ? 0 : Math.ceil((unit.hp - 1e-9) / unit.maxHP);
    newCount = Math.min(unit.count, Math.max(0, newCount));
    unit.count = newCount;
    if (newCount === 0) unit.hp = 0;
    else unit.hp = Math.min(unit.hp, newCount * unit.maxHP);
  }
}

/**
 * Resuelve una batalla.
 * @param {object} attackerFleet
 * @param {object} defenderFleet
 * @param {{seed?: number, defenseReduction?: number}} options
 */
export function resolveBattle(attackerFleet, defenderFleet, options = {}) {
  const seed = (options.seed ?? 1) >>> 0;
  const defenseReduction = Math.min(0.8, Math.max(0, options.defenseReduction ?? 0));
  const rng = mulberry32(seed);
  const attackerStart = cloneFleet(attackerFleet);
  const defenderStart = cloneFleet(defenderFleet);
  const attacker = initSide(attackerStart);
  const defender = initSide(defenderStart);
  const rounds = [];

  for (let round = 1; round <= 3; round++) {
    if (sideCount(attacker) === 0 || sideCount(defender) === 0) break;
    const attackerStrike = computeDamage(attacker, defender, rng);
    const defenderStrike = computeDamage(defender, attacker, rng);
    const damageToDefender = attackerStrike.totalDamage * (1 - defenseReduction);
    const damageToAttacker = defenderStrike.totalDamage;

    applyDamage(defender, damageToDefender);
    applyDamage(attacker, damageToAttacker);

    rounds.push({
      round,
      damageToDefender,
      damageToAttacker,
      defenderBreakdown: attackerStrike.breakdown,
      attackerBreakdown: defenderStrike.breakdown,
      attackerRemaining: sideFleet(attacker),
      defenderRemaining: sideFleet(defender),
      attackerHP: sideHP(attacker),
      defenderHP: sideHP(defender),
    });
  }

  const attackerRemaining = sideFleet(attacker);
  const defenderRemaining = sideFleet(defender);
  const attackerValueStart = fleetValue(attackerStart);
  const defenderValueStart = fleetValue(defenderStart);
  const attackerValueRemaining = fleetValue(attackerRemaining);
  const defenderValueRemaining = fleetValue(defenderRemaining);

  let winner = 'defender';
  if (attackerValueRemaining > defenderValueRemaining && attackerValueRemaining > 0) winner = 'attacker';
  else if (attackerValueStart > 0 && defenderValueRemaining <= 0 && attackerValueRemaining > 0) winner = 'attacker';

  return {
    seed,
    defenseReduction,
    winner,
    rounds,
    attackerStart,
    defenderStart,
    attackerRemaining,
    defenderRemaining,
    attackerValueStart,
    defenderValueStart,
    attackerValueRemaining,
    defenderValueRemaining,
    attackerLosses: fleetLosses(attackerStart, attackerRemaining),
    defenderLosses: fleetLosses(defenderStart, defenderRemaining),
  };
}

function fleetLosses(start, remaining) {
  const losses = {};
  for (const type of SHIP_TYPES) losses[type] = Math.max(0, (start[type] || 0) - (remaining[type] || 0));
  return losses;
}

/**
 * Simulador previo: prueba 9 semillas y etiqueta el resultado probable
 * (victoria probable / ajustada / derrota probable), como en GDD 16.5.
 */
export function predictBattle(attackerFleet, defenderFleet, options = {}) {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  let wins = 0;
  const samples = [];
  for (const seed of seeds) {
    const result = resolveBattle(attackerFleet, defenderFleet, { ...options, seed });
    samples.push(result);
    if (result.winner === 'attacker') wins++;
  }
  const winRate = wins / seeds.length;
  let label = 'Derrota probable';
  let tone = 'danger';
  if (winRate >= 0.75) {
    label = 'Victoria probable';
    tone = 'good';
  } else if (winRate >= 0.4) {
    label = 'Ajustada';
    tone = 'warn';
  }
  return {
    winRate,
    wins,
    total: seeds.length,
    label,
    tone,
    sample: samples[0],
    seeds,
  };
}

/** Semilla determinista para una batalla concreta del servidor simulado. */
export function battleSeed(...parts) {
  return hashString(parts.join('|')) || 1;
}
