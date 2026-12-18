/**
 * VÓRTICE-7: Descenso al Cono — núcleo determinista (GDD v1.0 + ampliación v1.1).
 *
 * JavaScript puro, sin dependencias del DOM ni de Three.js: se puede probar en Node
 * y reutilizar en un servidor autoritativo. La escena 3D (vortice/*.js) solo consume
 * estas reglas y este estado serializable.
 *
 * Decisiones de interpretación (ver README):
 *  - Pistola: cargador de 30 cartuchos; disparos 1–18 fríos, 19–29 recalentados
 *    (cadencia ×0,6), 30.º bloquea 3,0 s (según nivel) y recarga 30 de la reserva.
 *    Sin reserva → emergencia.
 *  - Granada: 10 de daño de área (mata arañas de 10 PV; ~5,5 % a un Pinzatento) + aturde.
 *  - Escudo: capacidad = golpe pesado + ligero del jefe del piso (tabla 7.3 / 11.4).
 *  - Núcleos Xeno: cada jefe desbloquea el siguiente nivel de mejoras (nivel N tras jefe N−1).
 *  - Arañas: oleada de 2 cada 78 s (1,3 min). Al destruir una colmena salen 10 arañas.
 */
import { mulberry32 } from '../src/core/rng.js';

export const SAVE_VERSION = 'vortice7-1';
export const MVP_FLOOR = 3; // alcance mínimo viable del GDD (17.3): pisos 1–3

/* -------------------------------------------------------------------------- */
/* Datos del GDD                                                               */
/* -------------------------------------------------------------------------- */

export const FLOORS = [
  { n: 1, name: 'Puerta de servicio', radius: 140, height: 9, color: '#59d6ff', accent: '#ffb347', fog: 0x08121e, boss: 'cerbero', env: 'estación orbital · acero, núcleo de cristal y colmenas' },
  { n: 2, name: 'Invernadero contaminado', radius: 120, height: 8, color: '#7ee06b', accent: '#d6ff6b', fog: 0x06170c, boss: 'hidra', env: 'domo agrietado, enredaderas y esporas' },
  { n: 3, name: 'Laberinto de cristal', radius: 100, height: 8, color: '#6fd8ff', accent: '#a6c8ff', fog: 0x071423, boss: 'minotauro', env: 'cristales, láseres y el dron Lumen' },
  { n: 4, name: 'Ruinas de observación', radius: 85, height: 7, color: '#7d8cff', accent: '#ffd6a0', fog: 0x070a1c, boss: 'gorgona', env: 'ventanales al vacío, antenas y escombros' },
  { n: 5, name: 'Hangar de fundición', radius: 70, height: 7, color: '#ff8a3d', accent: '#ffd24a', fog: 0x1b0b04, boss: 'quimera', env: 'lava, hornos y plasma' },
  { n: 6, name: 'Cámaras inundadas', radius: 50, height: 6, color: '#3ddc97', accent: '#66e6ff', fog: 0x03161a, boss: 'leviatan', env: 'agua bioluminiscente y cascadas' },
  { n: 7, name: 'El núcleo', radius: 35, height: 6, color: '#ff3b4e', accent: '#ff9f43', fog: 0x1c0308, boss: 'ouroboros', env: 'luz roja intensa y el corazón sellado' },
];

/** Escalado de enemigos por piso (GDD 10.2). */
export const ENEMY_SCALE = [1.0, 1.1, 1.22, 1.35, 1.5, 1.65, 1.8];

/** Jefes finales (GDD 9.0). `light` = golpe ligero, `heavy` = golpe pesado. */
export const BOSSES = {
  cerbero: {
    key: 'cerbero', name: 'Cerbero Xeno-Guardián', myth: 'Cerbero', hp: 1500, light: 30, heavy: 80, phases: 2,
    weakspot: 'Cabezas ×1,5', color: '#59d6ff',
    attacks: ['Mordida rápida (ligero 30)', 'Embestida (pesado 80)', 'Triple mordisco (3 × 30, fase 2)', 'Aullido aturdidor (fase 2)', 'Invoca 10 arañas al 75 %'],
  },
  hidra: {
    key: 'hidra', name: 'Hidra de Esporas', myth: 'Hidra de Lerna', hp: 2200, light: 40, heavy: 100, phases: 2,
    weakspot: 'Cabezas ×1,5', color: '#7ee06b',
    attacks: ['Escupitajo ácido (ligero 40, proyectil)', 'Latigazo de cuello (pesado 100)', 'Nube de esporas (8/s, fase 2)', 'Cabezas que renacen en 12 s'],
  },
  minotauro: {
    key: 'minotauro', name: 'Minotauro de Cristal', myth: 'Minotauro', hp: 3000, light: 50, heavy: 125, phases: 2,
    weakspot: 'Cuernos ×1,5', color: '#c9a7ff',
    attacks: ['Hachazo (ligero 50)', 'Carga cornamenta (pesado 125)', 'Rugido de cristales (15 en abanico, fase 2)'],
  },
  gorgona: {
    key: 'gorgona', name: 'Gorgona del Vacío', myth: 'Medusa', hp: 3800, light: 60, heavy: 150, phases: 3,
    weakspot: 'Ojo central ×1,5 (×2 en enfriamiento)', color: '#8fb8ff',
    attacks: ['Latigazo de cola (ligero 60)', 'Mirada petrificante (pesado 150, rayo)', 'Invoca arañas', 'Doble rayo alternado (fase 3)'],
  },
  quimera: {
    key: 'quimera', name: 'Quimera Estelar', myth: 'Quimera', hp: 4800, light: 70, heavy: 175, phases: 3,
    weakspot: 'Cabeza de cabra ×1,5', color: '#ff8a3d',
    attacks: ['Zarpazo del león (ligero 70)', 'Aliento de plasma (pesado 175)', 'Mordida de cola (ligero 70, por detrás)', 'Salto de plasma (fase 3)'],
  },
  leviatan: {
    key: 'leviatan', name: 'Leviatán de las Profundidades', myth: 'Kraken / Leviatán', hp: 6000, light: 80, heavy: 200, phases: 3,
    weakspot: 'Núcleo en la boca ×2', color: '#3ddc97',
    attacks: ['Tentáculo barrido (ligero 80)', 'Latigazo (pesado 200)', 'Invoca pareja de Pinzatentos', 'Remolino (10/s, fase 3)'],
  },
  ouroboros: {
    key: 'ouroboros', name: 'Ouroboros, Serpiente del Vacío', myth: 'Ouroboros', hp: 8000, light: 100, heavy: 250, phases: 3,
    weakspot: 'Cola ×1,5 (×2 expuesta)', color: '#ff3b4e',
    attacks: ['Mordida (ligero 100)', 'Aplastamiento del anillo (pesado 250)', 'Ciclo infinito: se cura 3 %/s salvo daño', 'Ataques rápidos (fase 3)'],
  },
};

/** Nombres e identificadores de los 10 jefes/pisos para misiones. */
export const MISSION_META = {
  M1: { id: 'M1', floor: 1, name: 'Reparar circuitos en cadena', kind: 'Puzzle bajo presión + defensa', mandatory: true, fragment: 1, objectives: 3, verb: 'Reparar paneles', difficulty: 2, minutes: '6–8' },
  M2: { id: 'M2', floor: 1, name: 'Purga del nido', kind: 'Exterminio con tiempo', mandatory: false, fragment: 0, objectives: 3, verb: 'Destruir nidos', difficulty: 3, minutes: '5–6', reward: { scrap: 40, ammo: 10 } },
  M3: { id: 'M3', floor: 2, name: 'Muestras bajo las esporas', kind: 'Transporte frágil + rutas', mandatory: true, fragment: 2, objectives: 4, verb: 'Recoger muestras', difficulty: 3, minutes: '8–10' },
  M4: { id: 'M4', floor: 3, name: 'Escolta del dron Lumen', kind: 'Escolta', mandatory: false, fragment: 0, objectives: 3, verb: 'Acompañar al dron', difficulty: 3, minutes: '6–7', reward: { scrap: 50, ammo: 0 } },
  M5: { id: 'M5', floor: 3, name: 'Código de cristal', kind: 'Puzzle de rayo láser', mandatory: true, fragment: 3, objectives: 3, verb: 'Activar sensores', difficulty: 3, minutes: '7–9' },
  M6: { id: 'M6', floor: 4, name: 'Defensa de las antenas', kind: 'Supervivencia por oleadas', mandatory: false, fragment: 0, objectives: 3, verb: 'Alinear antenas', difficulty: 4, minutes: '7–8', reward: { scrap: 160, ammo: 0 } },
  M7: { id: 'M7', floor: 5, name: 'Fundir el sello', kind: 'Transporte + puntería', mandatory: true, fragment: 4, objectives: 3, verb: 'Fundir núcleos', difficulty: 4, minutes: '9–12' },
  M8: { id: 'M8', floor: 6, name: 'Rescate de la teniente Nara', kind: 'Rescate y decisión', mandatory: false, fragment: 0, objectives: 1, verb: 'Rescatar a Nara', difficulty: 4, minutes: '6–8', reward: { scrap: 190, ammo: 0, medkits: 1 } },
  M9: { id: 'M9', floor: 6, name: 'Drenar la cámara', kind: 'Carrera contra el tiempo', mandatory: false, fragment: 0, objectives: 3, verb: 'Activar bombas', difficulty: 5, minutes: '6', reward: { scrap: 200, ammo: 0 } },
  M10: { id: 'M10', floor: 7, name: 'Sobrecarga del corazón', kind: 'Resistencia final', mandatory: false, fragment: 0, objectives: 3, verb: 'Mantener consolas', difficulty: 5, minutes: '8–10', reward: { scrap: 0, ammo: 0 } },
};

/** Misión principal y opcionales de cada piso (GDD 19.2 y 21). */
export const FLOOR_MISSIONS = {
  1: { main: 'M1', optional: ['M2'] },
  2: { main: 'M3', optional: [] },
  3: { main: 'M5', optional: ['M4'] },
  4: { main: null, optional: ['M6'] },
  5: { main: 'M7', optional: [] },
  6: { main: null, optional: ['M8', 'M9'] },
  7: { main: 'M10', optional: [] },
};

export const PISTOL_LEVELS = [
  { damage: 30, cooldown: 3.0, rateBonus: 0, weakspot: 1.5, reserveBonus: 0 },
  { damage: 33, cooldown: 3.0, rateBonus: 0, weakspot: 1.5, reserveBonus: 0 },
  { damage: 37, cooldown: 2.6, rateBonus: 0, weakspot: 1.5, reserveBonus: 0 },
  { damage: 41, cooldown: 2.4, rateBonus: 0.05, weakspot: 1.6, reserveBonus: 0 },
  { damage: 45, cooldown: 2.2, rateBonus: 0.08, weakspot: 1.6, reserveBonus: 20 },
  { damage: 50, cooldown: 1.8, rateBonus: 0.12, weakspot: 1.6, reserveBonus: 20 },
  { damage: 54, cooldown: 1.3, rateBonus: 0.15, weakspot: 1.75, reserveBonus: 20 },
];

export const GRENADE_LEVELS = [
  { damage: 10, radius: 4.0, stun: 1.0, max: 3, reuse: 2.5 },
  { damage: 11, radius: 4.2, stun: 1.0, max: 3, reuse: 2.4 },
  { damage: 12, radius: 4.4, stun: 1.2, max: 4, reuse: 2.3 },
  { damage: 14, radius: 4.6, stun: 1.2, max: 4, reuse: 2.1 },
  { damage: 15, radius: 4.8, stun: 1.4, max: 5, reuse: 1.9 },
  { damage: 17, radius: 5.0, stun: 1.4, max: 5, reuse: 1.7 },
  { damage: 18, radius: 5.2, stun: 1.6, max: 6, reuse: 1.5 },
];

export const SHIELD_LEVELS = [
  { capacity: 110, regen: 25, breakCooldown: 8.0, speed: 2.5, parry: 0.25 },
  { capacity: 140, regen: 28, breakCooldown: 7.5, speed: 2.6, parry: 0.25 },
  { capacity: 175, regen: 32, breakCooldown: 7.0, speed: 2.8, parry: 0.27 },
  { capacity: 210, regen: 36, breakCooldown: 6.5, speed: 3.0, parry: 0.27 },
  { capacity: 245, regen: 40, breakCooldown: 6.0, speed: 3.2, parry: 0.30 },
  { capacity: 280, regen: 46, breakCooldown: 5.5, speed: 3.4, parry: 0.30 },
  { capacity: 350, regen: 55, breakCooldown: 5.0, speed: 3.5, parry: 0.33 },
];

export const ARMOR_LEVELS = [
  { hp: 200, medkitHeal: 60, maxMedkits: 3 },
  { hp: 230, medkitHeal: 65, maxMedkits: 3 },
  { hp: 265, medkitHeal: 75, maxMedkits: 4 },
  { hp: 300, medkitHeal: 85, maxMedkits: 4 },
  { hp: 340, medkitHeal: 95, maxMedkits: 5 },
  { hp: 380, medkitHeal: 105, maxMedkits: 5 },
  { hp: 420, medkitHeal: 115, maxMedkits: 5 },
];

/** Modificadores por dificultad (GDD 10.5 y 20.8). */
export const DIFFICULTIES = {
  explorador: { label: 'Explorador', enemyHp: 0.75, enemyDmg: 0.7, loot: 1.25, warn: 1.25, assist: 0.4, intervalFactor: 1.25 },
  normal: { label: 'Normal', enemyHp: 1, enemyDmg: 1, loot: 1, warn: 1, assist: 0.25, intervalFactor: 1 },
  veterano: { label: 'Veterano', enemyHp: 1.2, enemyDmg: 1.25, loot: 0.9, warn: 0.85, assist: 0.1, intervalFactor: 0.9 },
  pesadilla: { label: 'Pesadilla', enemyHp: 1.4, enemyDmg: 1.5, loot: 0.8, warn: 0.8, assist: 0, intervalFactor: 0.8 },
};

/** Cargador de la pistola y umbrales de calor (1–18 fríos, 19–29 recalentados, 30.º bloquea). */
export const MAG_SIZE = 30;
export const HEAT_COLD_SHOTS = 18;
export const HEAT_HOT_SHOTS = 11;

/** Aparición de arañas: 2 cada 1,3 min (78 s). Las colmenas liberan 10 al destruirse. */
export const SPIDER_WAVE_INTERVAL = 78;
export const SPIDER_WAVE_COUNT = 2;
export const HIVE_BURST_COUNT = 10;
export const HIVE_HP = 120;
export const HIVE_COUNT = 2;

export const SPAWN_INTERVALS = { pair: 900, single: 300, spiders: SPIDER_WAVE_INTERVAL };
export const SPAWN_ORDER = ['pair', 'spiders', 'single']; // prioridad decreciente (1 = más alta)
export const SPAWN_WARN_SEC = 5;
export const SPAWN_COLLISION_WINDOW = 20;
export const SPAWN_COLLISION_DELAY = 45;
export const SPAWN_CAPS = { spiders: 30, pinzatentos: 4 };
export const SPAWN_DELAY_MAX = 30;

export const BOSS_REWARD_SCRAP = [150, 200, 280, 380, 500, 650, 0];
/** Chatarra objetivo de ingresos por piso (GDD 11.6) para pruebas de cobertura. */
export const FLOOR_SCRAP_INCOME = [432, 670, 1037, 1609, 2495, 3866];

export const MISSION_REWARDS = {
  M2: { scrap: 40, ammo: 10 },
  M4: { scrap: 50, ammo: 0 },
  M6: { scrap: 160, ammo: 0 },
  M8: { scrap: 190, ammo: 0, medkits: 1 },
  M9: { scrap: 200, ammo: 0 },
  M10: { scrap: 0, ammo: 0 },
};

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                  */
/* -------------------------------------------------------------------------- */

export function floorDef(n) {
  return FLOORS[Math.max(0, Math.min(FLOORS.length - 1, n - 1))];
}

export function bossForFloor(n) {
  return BOSSES[floorDef(n).boss];
}

export function enemyScale(floor) {
  return ENEMY_SCALE[Math.max(0, Math.min(ENEMY_SCALE.length - 1, floor - 1))];
}

export function packRange(floor) {
  if (floor <= 2) return [10, 12];
  if (floor <= 5) return [12, 15];
  return [15, 15];
}

/** Estadísticas de enemigos comunes escaladas por piso y dificultad (GDD 8, 10.2, 10.5). */
export function enemyStats(floor, type, difficulty = 'normal') {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  const m = enemyScale(floor);
  if (type === 'spider') {
    return {
      hp: Math.round(10 * m * diff.enemyHp),
      damage: 6 * m * diff.enemyDmg,
      speed: 5.0,
      attackCd: 1.2,
      aggroRange: 20,
      lootChance: 0.2,
    };
  }
  if (type === 'pinzatento') {
    return {
      hp: Math.round(180 * m * diff.enemyHp),
      damage: (25 * m) * diff.enemyDmg,
      speed: 3.8,
      chargeSpeed: 6.5,
      attackCd: 1.2,
      grabDps: 8 * m * diff.enemyDmg,
      lootScrap: 12 + 3 * (floor - 1),
      weakspotMult: 1.5,
      aggroRange: 26,
    };
  }
  throw new Error(`Tipo de enemigo desconocido: ${type}`);
}

export function bossStats(floor, difficulty = 'normal') {
  const boss = bossForFloor(floor);
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  return {
    ...boss,
    hp: Math.round(boss.hp * diff.enemyHp),
    light: boss.light * diff.enemyDmg,
    heavy: boss.heavy * diff.enemyDmg,
    warnLight: 0.6 * diff.warn,
    warnHeavy: 1.0 * diff.warn,
  };
}

/**
 * DPS de la pistola con cargador de 30: 18 disparos fríos (t1), 11 recalentados (t2)
 * y el 30.º bloquea durante `cooldown`. El burst excluye el bloqueo final.
 */
export function pistolCycle(level = 1) {
  const lv = PISTOL_LEVELS[Math.max(0, Math.min(6, level - 1))];
  const t1 = 0.4 / (1 + lv.rateBonus);
  const t2 = 0.67 / (1 + lv.rateBonus);
  const coldShots = HEAT_COLD_SHOTS;
  const hotShots = MAG_SIZE - HEAT_COLD_SHOTS - 1;
  const preBlock = coldShots * t1 + hotShots * t2;
  const total = preBlock + lv.cooldown;
  return {
    t1, t2, cooldown: lv.cooldown, total, mag: MAG_SIZE, coldShots, hotShots,
    burstDps: ((coldShots + hotShots) * lv.damage) / preBlock,
    sustainedDps: (MAG_SIZE * lv.damage) / total,
    damage: lv.damage,
  };
}

/** Coste de mejora por ítem: 120 × 1,55^(nivel−2) (GDD 11.6). */
export function upgradeCost(targetLevel) {
  if (targetLevel < 2) return 0;
  return Math.round(120 * Math.pow(1.55, targetLevel - 2));
}

/** Multiplicador de enemigo del Apéndice A (aproximado; la tabla 10.2 es la referencia). */
export function enemyScaleFormula(floor) {
  const n = floor - 1;
  return 1 + 0.1 * n + 0.0125 * n * n;
}

/* -------------------------------------------------------------------------- */
/* Estado de partida                                                           */
/* -------------------------------------------------------------------------- */

function createWeapon() {
  return {
    ammoMag: MAG_SIZE,
    reserve: 90,
    shotsFired: 0,
    blocked: false,
    blockUntil: 0,
    reloading: false,
    reloadUntil: 0,
    nextShotAt: 0,
    emergency: false,
    lastShotAt: -99,
  };
}

function createShield(level) {
  const def = SHIELD_LEVELS[level - 1];
  return { charge: def.capacity, max: def.capacity, brokenUntil: 0, lastHitAt: -99, raised: false, raiseStartAt: -99 };
}

export function createPlayer() {
  return {
    hp: 200,
    maxHp: 200,
    upgrades: { pistol: 1, grenade: 1, shield: 1, armor: 1 },
    maxUpgradeLevel: 1,
    scrap: 0,
    cores: 0,
    fragments: 0,
    ammo: 0, // capacidad de reserva extra acumulada (mejoras/eventos)
    weapon: createWeapon(),
    shield: createShield(1),
    grenades: 3,
    medkits: 3,
    stats: {
      killsSpiders: 0, killsPinzatentos: 0, killsBosses: 0, deaths: 0,
      shots: 0, reloads: 0, grenadesUsed: 0, parries: 0,
      damageTaken: 0, scrapEarned: 0, upgradesBought: 0,
    },
  };
}

export function createMissionState(floor) {
  const meta = FLOOR_MISSIONS[floor] || { main: null, optional: [] };
  const mk = (id) => {
    const m = MISSION_META[id];
    return { id, name: m.name, verb: m.verb, total: m.objectives, progress: 0, done: false, mandatory: m.mandatory, fragment: m.fragment };
  };
  return {
    main: meta.main ? mk(meta.main) : null,
    optional: (meta.optional || []).map(mk),
  };
}

export function createSpawner(floor, { difficulty = 'normal', demoFactor = 1, seed = null } = {}) {
  // Solo tres relés: pareja de Pinzatentos (15:00), oleada de 2 arañas (1:18) y Pinzatento solo (5:00).
  const defs = [
    { id: 'pair', interval: SPAWN_INTERVALS.pair, countMin: 2, countMax: 2 },
    { id: 'spiders', interval: SPIDER_WAVE_INTERVAL, countMin: SPIDER_WAVE_COUNT, countMax: SPIDER_WAVE_COUNT },
    { id: 'single', interval: SPAWN_INTERVALS.single, countMin: 1, countMax: 1 },
  ];
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
  return {
    floor,
    clock: 0,
    seed: seed ?? (floor * 7919 + 17),
    rngState: seed ?? (floor * 7919 + 17),
    rate: demoFactor / diff.intervalFactor,
    timers: defs.map((d) => ({ ...d, next: d.interval })),
    queue: [],
    warned: {},
    idSeq: 1,
    alive: { spiders: 0, pinzatentos: 0 },
    paused: false,
    pausedBy: null,
  };
}

function spawnerRand(sp) {
  sp.rngState = (sp.rngState + 0x6d2b79f5) >>> 0;
  return mulberry32(sp.rngState)();
}

/** Tiempo de juego restante hasta el próximo evento programado (para el HUD). */
export function nextSpawnerEvent(sp) {
  if (!sp || !sp.timers.length) return null;
  let best = null;
  for (const t of sp.timers) {
    if (!best || t.next < best.at) best = { type: t.id, at: t.next };
  }
  const queued = sp.queue.reduce((acc, q) => (acc === null || q.at < acc ? q.at : acc), null);
  const at = queued !== null ? Math.min(queued, best.at) : best.at;
  return { type: best.type, at, remaining: Math.max(0, at - sp.clock) };
}

export function createRun({ difficulty = 'normal', demoFactor = 1, seed = 20260717, camera = '1p', assist = 0.25 } = {}) {
  const player = createPlayer();
  const state = {
    version: SAVE_VERSION,
    difficulty,
    demoFactor,
    seed: seed >>> 0,
    rngState: seed >>> 0,
    camera,
    assist,
    floor: 1,
    player,
    mission: createMissionState(1),
    arenaOpen: false,
    bossDefeated: false,
    elevatorActive: false,
    bossFight: false,
    safeRoom: false,
    deathsOnFloor: 0,
    totalDeaths: 0,
    time: 0,
    spawner: createSpawner(1, { difficulty, demoFactor, seed: (seed ^ 0x51ed) >>> 0 }),
    stats: {
      killsSpiders: 0, killsPinzatentos: 0, killsBosses: 0, deaths: 0,
      shots: 0, reloads: 0, grenadesUsed: 0, parries: 0, damageTaken: 0,
      scrapEarned: 0, upgradesBought: 0, floorTimes: [0, 0, 0, 0, 0, 0, 0], roomsEntered: 0,
    },
    log: [],
  };
  syncDerived(state);
  return state;
}

export function runRand(state) {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  return mulberry32(state.rngState)();
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ at: Math.round(state.time), floor: state.floor, text, kind });
  if (state.log.length > 80) state.log.shift();
}

/* -------------------------------------------------------------------------- */
/* Estadísticas derivadas                                                      */
/* -------------------------------------------------------------------------- */

export function pistolStats(player) {
  const lv = PISTOL_LEVELS[player.upgrades.pistol - 1];
  return { ...lv, level: player.upgrades.pistol, mag: MAG_SIZE, reserveMax: 90 + lv.reserveBonus };
}
export function grenadeStats(player) {
  const lv = GRENADE_LEVELS[player.upgrades.grenade - 1];
  return { ...lv, level: player.upgrades.grenade };
}
export function shieldStats(player) {
  const lv = SHIELD_LEVELS[player.upgrades.shield - 1];
  return { ...lv, level: player.upgrades.shield };
}
export function armorStats(player) {
  const lv = ARMOR_LEVELS[player.upgrades.armor - 1];
  return { ...lv, level: player.upgrades.armor };
}

export function reserveMax(player) {
  return pistolStats(player).reserveMax + Math.max(0, player.ammo || 0);
}

export function syncDerived(state) {
  const p = state.player;
  const armor = armorStats(p);
  const wasMax = p.maxHp ?? armor.hp;
  p.maxHp = armor.hp;
  if (p.hp > p.maxHp) p.hp = p.maxHp;
  if (p.maxHp > wasMax) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - wasMax));
  const sh = shieldStats(p);
  p.shield.max = sh.capacity;
  if (p.shield.charge > sh.capacity) p.shield.charge = sh.capacity;
  const reserveCap = pistolStats(p).reserveMax;
  if (p.weapon.reserve > reserveCap) p.weapon.reserve = reserveCap;
  return state;
}

/* -------------------------------------------------------------------------- */
/* Pistola: máquina de estados del calor 7/10                                  */
/* -------------------------------------------------------------------------- */

/**
 * Dispara la pistola si es posible.
 * @returns {{ok:boolean, reason?:string, damage?:number, heat?:string, cooldown?:number, shot?:number}}
 */
export function firePistol(state, { weakspot = false } = {}) {
  const p = state.player;
  const w = p.weapon;
  const lv = PISTOL_LEVELS[p.upgrades.pistol - 1];
  const now = state.time;
  if (w.blocked) return { ok: false, reason: 'bloqueada', heat: 'blocked', remaining: Math.max(0, w.blockUntil - now) };
  if (w.reloading) return { ok: false, reason: 'recargando', remaining: Math.max(0, w.reloadUntil - now) };
  if (now < w.nextShotAt) return { ok: false, reason: 'cadencia', remaining: w.nextShotAt - now };

  if (w.emergency) {
    const damage = Math.round(lv.damage * 0.6 * (weakspot ? lv.weakspot : 1));
    w.nextShotAt = now + 1.2;
    w.lastShotAt = now;
    state.stats.shots += 1;
    return { ok: true, damage, heat: 'emergency', cooldown: 1.2, shot: 0 };
  }

  if (w.ammoMag <= 0) {
    if (w.reserve > 0) {
      // Recarga automática de emergencia si el cargador quedó vacío
      w.blocked = true;
      w.blockUntil = now + lv.cooldown;
      w.nextShotAt = w.blockUntil;
      return { ok: false, reason: 'recargando', heat: 'blocked', remaining: lv.cooldown };
    }
    w.emergency = true;
    w.nextShotAt = now + 0.25;
    return { ok: false, reason: 'emergencia', heat: 'emergency', remaining: 0.25 };
  }

  w.ammoMag -= 1;
  w.shotsFired += 1;
  w.lastShotAt = now;
  state.stats.shots += 1;
  const shot = w.shotsFired;
  let cooldown;
  let heat;
  if (shot <= HEAT_COLD_SHOTS) {
    cooldown = 0.4 / (1 + lv.rateBonus);
    heat = 'cold';
  } else if (shot < MAG_SIZE) {
    cooldown = 0.67 / (1 + lv.rateBonus);
    heat = 'hot';
  } else {
    cooldown = lv.cooldown;
    heat = 'blocked';
    w.blocked = true;
    w.blockUntil = now + cooldown;
  }
  w.nextShotAt = now + cooldown;
  const damage = Math.round(lv.damage * (weakspot ? lv.weakspot : 1));
  return { ok: true, damage, heat, cooldown, shot, ammoMag: w.ammoMag };
}

/** Recarga manual anticipada (1,8 s; consume hasta 30 cartuchos de la reserva y reinicia el calor). */
export function reloadPistol(state) {
  const p = state.player;
  const w = p.weapon;
  const lv = PISTOL_LEVELS[p.upgrades.pistol - 1];
  const now = state.time;
  if (w.blocked) return { ok: false, reason: 'bloqueada' };
  if (w.reloading) return { ok: false, reason: 'recargando' };
  if (w.ammoMag >= MAG_SIZE) return { ok: false, reason: 'cargador lleno' };
  if (w.reserve <= 0) return { ok: false, reason: 'reserva insuficiente' };
  // No se puede recargar si el arma está recalentada y aún no se ha enfriado 1,5 s (GDD 7.1)
  w.reloading = true;
  w.reloadUntil = now + 1.8;
  w.nextShotAt = w.reloadUntil;
  return { ok: true, duration: 1.8, level: lv };
}

function finishReload(state) {
  const p = state.player;
  const w = p.weapon;
  w.reloading = false;
  const load = Math.min(MAG_SIZE, w.reserve);
  w.reserve = Math.max(0, w.reserve - load);
  w.ammoMag = load;
  w.shotsFired = 0;
  w.emergency = false;
  p.stats.reloads += 1;
  state.stats.reloads += 1;
  return { event: 'reloaded', text: 'Recarga completada' };
}

function resolveBlock(state) {
  const p = state.player;
  const w = p.weapon;
  w.blocked = false;
  p.stats.reloads += 1;
  state.stats.reloads += 1;
  const load = Math.min(MAG_SIZE, w.reserve);
  if (load >= MAG_SIZE) {
    w.reserve -= load;
    w.ammoMag = load;
    w.shotsFired = 0;
    w.emergency = false;
    return { event: 'blockEnded', text: 'Enfriada y recargada' };
  }
  if (load > 0) {
    // Reserva parcial: se carga lo que queda y, al agotarla, se pasa a modo emergencia
    w.reserve = 0;
    w.ammoMag = load;
    w.shotsFired = 0;
    w.emergency = false;
    return { event: 'blockEnded', text: 'Recarga parcial: reserva agotada' };
  }
  w.ammoMag = 0;
  w.shotsFired = 0;
  w.emergency = true;
  return { event: 'emergency', text: 'Sin reserva: modo emergencia (60 % de daño, 1 disparo/1,2 s)' };
}

/** Avanza el tiempo del estado (arma, escudo). Devuelve eventos para la UI. */
export function tickState(state, dt) {
  state.time += dt;
  const p = state.player;
  const w = p.weapon;
  const events = [];
  if (w.reloading && state.time >= w.reloadUntil) events.push(finishReload(state));
  if (w.blocked && state.time >= w.blockUntil) events.push(resolveBlock(state));

  const sh = shieldStats(p);
  const s = p.shield;
  if (s.charge < sh.capacity && state.time >= s.brokenUntil && state.time - s.lastHitAt > 3) {
    s.charge = Math.min(sh.capacity, s.charge + sh.regen * dt);
  }
  // La regeneración del escudo roto empieza cuando termina el enfriamiento
  if (s.brokenUntil && state.time >= s.brokenUntil) s.brokenUntil = 0;
  return events;
}

/* -------------------------------------------------------------------------- */
/* Escudo                                                                      */
/* -------------------------------------------------------------------------- */

export function raiseShield(state, raised) {
  const s = state.player.shield;
  if (raised && !s.raised) s.raiseStartAt = state.time;
  s.raised = !!raised;
}

/**
 * Aplica un golpe al escudo levantado. `parry` = el escudo se alzó dentro de la
 * ventana de parry antes del impacto (cuesta la mitad y deja al atacante vulnerable).
 */
export function applyShieldHit(state, damage, { frontal = true, parry = false } = {}) {
  const p = state.player;
  const sh = shieldStats(p);
  const s = p.shield;
  if (!frontal) return { blocked: false, overflow: damage, broken: false, parry: false };
  if (state.time < s.brokenUntil) return { blocked: false, overflow: damage, broken: false, parry: false, reason: 'roto' };
  if (s.charge <= 0) {
    s.brokenUntil = state.time + sh.breakCooldown;
    s.lastHitAt = state.time;
    return { blocked: false, overflow: damage, broken: false, parry: false, reason: 'sin carga' };
  }
  const cost = damage * (parry ? 0.5 : 1);
  s.charge -= cost;
  s.lastHitAt = state.time;
  let broken = false;
  let overflow = 0;
  if (s.charge <= 0) {
    const excess = -s.charge;
    s.charge = 0;
    s.brokenUntil = state.time + sh.breakCooldown;
    overflow = Math.min(excess, damage * 0.5);
    broken = true;
  }
  return { blocked: true, overflow, broken, parry, cost };
}

/* -------------------------------------------------------------------------- */
/* Daño, curación y munición                                                   */
/* -------------------------------------------------------------------------- */

/** Aplica daño directo al jugador (ignora escudo). Devuelve true si muere. */
export function hurtPlayer(state, amount) {
  const p = state.player;
  if (amount <= 0 || p.hp <= 0) return p.hp <= 0;
  p.hp -= amount;
  state.stats.damageTaken += amount;
  p.stats.damageTaken += amount;
  if (p.hp <= 0) {
    p.hp = 0;
    return true;
  }
  return false;
}

/** Botiquín: cura `medkitHeal` PV en 2 s (la UI llama a healPlayer al terminar). */
export function useMedkit(state) {
  const p = state.player;
  const arm = armorStats(p);
  if (p.medkits <= 0) return { ok: false, reason: 'Sin botiquines' };
  if (p.hp >= p.maxHp) return { ok: false, reason: 'Vida llena' };
  p.medkits -= 1;
  const healed = Math.min(arm.medkitHeal, p.maxHp - p.hp);
  p.hp += healed;
  return { ok: true, healed, duration: 2 };
}

export function addAmmo(state, rounds) {
  const p = state.player;
  const cap = pistolStats(p).reserveMax;
  const before = p.weapon.reserve;
  p.weapon.reserve = Math.min(cap, p.weapon.reserve + rounds);
  if (p.weapon.reserve > 0) p.weapon.emergency = false;
  return p.weapon.reserve - before;
}

export function addGrenades(state, count) {
  const p = state.player;
  const cap = grenadeStats(p).max;
  const before = p.grenades;
  p.grenades = Math.min(cap, p.grenades + count);
  return p.grenades - before;
}

export function addMedkits(state, count) {
  const p = state.player;
  const cap = armorStats(p).maxMedkits;
  const before = p.medkits;
  p.medkits = Math.min(cap, p.medkits + count);
  return p.medkits - before;
}

export function addScrap(state, amount) {
  const p = state.player;
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  const gain = Math.max(0, Math.round(amount * diff.loot));
  p.scrap += gain;
  state.stats.scrapEarned += gain;
  return gain;
}

export function addReserveBonus(state, rounds) {
  state.player.ammo = Math.max(0, (state.player.ammo || 0) + rounds);
  return addAmmo(state, 0);
}

/* -------------------------------------------------------------------------- */
/* Granada                                                                     */
/* -------------------------------------------------------------------------- */

/** Daño de la granada a un objetivo (`boss` aplica ×0,5; araña muere si daño ≥ 10). */
export function grenadeDamage(player, { target = 'enemy', floor = 1 } = {}) {
  const g = grenadeStats(player);
  const scale = enemyScale(floor);
  if (target === 'boss') return g.damage * 0.5;
  if (target === 'nest') return g.damage;
  if (target === 'pinzatento') return g.damage; // ambos escalan: ≈5,5 % de la vida
  return g.damage;
}

/** Registra el lanzamiento de una granada (valida reutilización y stock). */
export function throwGrenade(state) {
  const p = state.player;
  const g = grenadeStats(p);
  if (p.grenades <= 0) return { ok: false, reason: 'Sin granadas' };
  if (state.time < (p.grenadeReadyAt || 0)) return { ok: false, reason: 'Reutilizando', remaining: p.grenadeReadyAt - state.time };
  p.grenades -= 1;
  p.grenadeReadyAt = state.time + g.reuse;
  p.stats.grenadesUsed += 1;
  state.stats.grenadesUsed += 1;
  return { ok: true, damage: g.damage, radius: g.radius, stun: g.stun, fuse: 1.5 };
}

/* -------------------------------------------------------------------------- */
/* Misiones, jefes y ascensor                                                  */
/* -------------------------------------------------------------------------- */

export function missionStatus(state) {
  const m = state.mission;
  return {
    main: m.main,
    optional: m.optional,
    fragments: state.player.fragments,
    fragmentsNeeded: 4,
    arenaOpen: state.arenaOpen,
  };
}

/**
 * Avanza una misión (`main` u opcional por índice). Al completar una obligatoria
 * se obtiene su Fragmento de Eje y se abre la arena; las opcionales dan su recompensa.
 */
export function progressMission(state, which = 'main', amount = 1) {
  const ms = state.mission;
  const obj = which === 'main' ? ms.main : ms.optional[which];
  if (!obj) return { ok: false, reason: 'Misión inexistente' };
  if (obj.done) return { ok: false, reason: 'Misión ya completada' };
  obj.progress = Math.min(obj.total, obj.progress + amount);
  if (obj.progress < obj.total) return { ok: true, done: false, mission: obj };
  obj.done = true;
  let reward = null;
  if (obj === ms.main) {
    if (obj.mandatory && obj.fragment) {
      const bit = 1 << (obj.fragment - 1);
      if (!(state.player.fragments & bit)) state.player.fragments |= bit;
      state.arenaOpen = true;
      pushLog(state, `Fragmento de Eje ${obj.fragment}/4 obtenido`, 'good');
    }
  } else {
    const r = MISSION_REWARDS[obj.id] || {};
    reward = { ...r };
    if (r.scrap) addScrap(state, r.scrap);
    if (r.ammo) addAmmo(state, r.ammo);
    if (r.medkits) addMedkits(state, r.medkits);
    pushLog(state, `Misión opcional ${obj.id} completada: ${obj.name}`, 'good');
  }
  return { ok: true, done: true, mission: obj, reward };
}

export function fragmentCount(state) {
  let n = 0;
  for (let i = 0; i < 4; i++) if (state.player.fragments & (1 << i)) n += 1;
  return n;
}

/** Registra la muerte de un enemigo común; devuelve la chatarra soltada. */
export function registerKill(state, type, { fromClock = false } = {}) {
  const floor = state.floor;
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
  let scrap = 0;
  if (type === 'spider') {
    state.player.stats.killsSpiders += 1;
    state.stats.killsSpiders += 1;
    if (runRand(state) < 0.2) {
      const base = Math.max(1, Math.ceil(floor / 2));
      scrap = fromClock ? Math.max(1, Math.round(base * 0.5)) : base;
    }
  } else if (type === 'pinzatento') {
    state.player.stats.killsPinzatentos += 1;
    state.stats.killsPinzatentos += 1;
    const base = 12 + 3 * (floor - 1);
    scrap = fromClock ? Math.max(1, Math.round(base * 0.5)) : base;
  }
  if (scrap > 0) scrap = addScrap(state, scrap);
  return scrap;
}

/** El jefe del piso cae: recompensas, núcleo y ascensor activo (GDD 4.5 y 9.8). */
export function defeatBoss(state) {
  const floor = state.floor;
  const boss = bossForFloor(floor);
  const scrap = Math.round(BOSS_REWARD_SCRAP[floor - 1] * (DIFFICULTIES[state.difficulty]?.loot ?? 1));
  const p = state.player;
  p.scrap += scrap;
  state.stats.scrapEarned += scrap;
  p.cores += 1;
  p.maxUpgradeLevel = Math.min(7, floor + 1);
  state.bossDefeated = true;
  state.elevatorActive = true;
  state.bossFight = false;
  state.player.stats.killsBosses += 1;
  state.stats.killsBosses += 1;
  pushLog(state, `${boss.name} derrotado · +${scrap} chatarra · +1 Núcleo Xeno`, 'good');
  return { ok: true, boss: boss.key, scrap, core: 1, elevatorActive: true, maxUpgradeLevel: p.maxUpgradeLevel };
}

/**
 * Desciende por el ascensor (solo hacia abajo). Cura un 25 % de PV, guarda la
 * munición y la misión del piso, y reinicia relojes de aparición.
 * @returns {{ok:boolean, floor?:number, victory?:boolean, reason?:string}}
 */
export function descendFloor(state) {
  if (!state.elevatorActive) return { ok: false, reason: 'El ascensor no está activo' };
  if (state.floor >= FLOORS.length) return { ok: false, reason: 'Ya estás en el núcleo' };
  const from = state.floor;
  state.floor += 1;
  const p = state.player;
  const heal = Math.round(p.maxHp * 0.25);
  p.hp = Math.min(p.maxHp, p.hp + heal);
  // El ascensor es zona segura: recarga el cargador de 30 sin gastar reserva
  p.weapon.blocked = false;
  p.weapon.reloading = false;
  p.weapon.shotsFired = 0;
  p.weapon.ammoMag = MAG_SIZE;
  p.weapon.emergency = false;
  p.weapon.nextShotAt = 0;
  state.mission = createMissionState(state.floor);
  state.arenaOpen = state.floor === 4 || state.floor === 6 || (state.floor === 7 && fragmentCount(state) >= 4);
  state.bossDefeated = false;
  state.elevatorActive = false;
  state.bossFight = false;
  state.safeRoom = false;
  state.deathsOnFloor = 0;
  state.spawner = createSpawner(state.floor, {
    difficulty: state.difficulty, demoFactor: state.demoFactor, seed: ((state.seed ^ (state.floor * 2654435761)) >>> 0),
  });
  pushLog(state, `Piso ${state.floor}: ${floorDef(state.floor).name}`, 'floor');
  return { ok: true, from, floor: state.floor, victory: state.floor >= FLOORS.length, healed: heal };
}

/** Reaparición tras morir (GDD 13.4): cuarto seguro, 2 botiquines, 3 cargadores, misión conservada. */
export function respawn(state) {
  const p = state.player;
  state.stats.deaths += 1;
  p.stats.deaths += 1;
  state.deathsOnFloor += 1;
  state.totalDeaths += 1;
  p.hp = p.maxHp;
  p.weapon.blocked = false;
  p.weapon.reloading = false;
  p.weapon.shotsFired = 0;
  p.weapon.ammoMag = MAG_SIZE;
  p.weapon.emergency = false;
  p.weapon.nextShotAt = 0;
  p.weapon.blockUntil = 0;
  if (p.weapon.reserve < 90) p.weapon.reserve = 90;
  if (p.medkits < 2) p.medkits = 2;
  if (p.grenades < 3) p.grenades = Math.min(grenadeStats(p).max, 3);
  p.shield.charge = p.shield.max;
  p.shield.brokenUntil = 0;
  p.shield.lastHitAt = -99;
  state.bossFight = false;
  if (state.spawner) {
    // No se reinician los relojes: el cuarto seguro solo los pausa (GDD 20.7)
    state.spawner.alive = { spiders: 0, pinzatentos: 0 };
  }
  return { ok: true, hp: p.hp, reserve: p.weapon.reserve, medkits: p.medkits };
}

/* -------------------------------------------------------------------------- */
/* Mejoras en el banco del cuarto seguro                                       */
/* -------------------------------------------------------------------------- */

export const UPGRADE_LINES = ['pistol', 'grenade', 'shield', 'armor'];
export const UPGRADE_LABELS = { pistol: 'Pistola láser', grenade: 'Granada de pulso', shield: 'Escudo', armor: 'Armadura' };

export function upgradeInfo(state, line) {
  const p = state.player;
  const current = p.upgrades[line];
  const next = current + 1;
  const unlockLevel = Math.min(7, p.maxUpgradeLevel);
  const cost = upgradeCost(next);
  if (current >= 7) return { line, current, next, cost: 0, can: false, maxed: true, reason: 'Nivel máximo' };
  if (next > unlockLevel) return { line, current, next, cost, can: false, locked: true, reason: `Derrota al jefe del piso ${Math.min(7, next - 1)} para desbloquear el nivel ${next}` };
  if (p.scrap < cost) return { line, current, next, cost, can: false, reason: `Faltan ${cost - p.scrap} de chatarra` };
  return { line, current, next, cost, can: true };
}

export function buyUpgrade(state, line) {
  const info = upgradeInfo(state, line);
  if (!info.can) return { ok: false, ...info };
  const p = state.player;
  p.scrap -= info.cost;
  p.upgrades[line] = info.next;
  p.stats.upgradesBought += 1;
  state.stats.upgradesBought += 1;
  // Ajustar derivados al nuevo nivel
  const oldMax = p.maxHp;
  if (line === 'armor') {
    const newArmor = armorStats(p);
    p.maxHp = newArmor.hp;
    p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - oldMax));
  }
  if (line === 'shield') {
    const sh = shieldStats(p);
    p.shield.max = sh.capacity;
    p.shield.charge = sh.capacity;
    p.shield.brokenUntil = 0;
  }
  if (line === 'grenade') {
    const g = grenadeStats(p);
    p.grenades = Math.min(g.max, p.grenades + 1);
  }
  if (line === 'pistol') {
    const cap = pistolStats(p).reserveMax;
    if (p.weapon.reserve > cap) p.weapon.reserve = cap;
  }
  pushLog(state, `${UPGRADE_LABELS[line]} mejorado a nivel ${info.next}`, 'good');
  return { ok: true, line, level: info.next, cost: info.cost };
}

/* -------------------------------------------------------------------------- */
/* Aparición de enemigos (GDD 20)                                              */
/* -------------------------------------------------------------------------- */

function scheduleEvent(sp, ev) {
  // Prioridad ya ordenada por quien llama; separa 45 s si cae a ≤20 s de otro evento
  // de Pinzatentos. Las oleadas de arañas (cada 78 s) no se desplazan.
  let at = ev.at;
  for (let guard = 0; guard < 8; guard++) {
    const conflicts = sp.queue.filter((q) => q.type !== 'spiders' && Math.abs(q.at - at) <= SPAWN_COLLISION_WINDOW);
    if (!conflicts.length) break;
    at = Math.max(...conflicts.map((q) => q.at)) + SPAWN_COLLISION_DELAY;
  }
  sp.queue.push({ ...ev, at, warned: false, delayed: 0 });
  sp.queue.sort((a, b) => a.at - b.at);
}

function spawnEventCount(sp, ev) {
  const def = sp.timers.find((t) => t.id === ev.type);
  if (ev.type === 'spiders') return SPIDER_WAVE_COUNT;
  if (ev.type === 'pair') return 2;
  if (ev.type === 'single') return 1;
  if (!def) return 1;
  let count = def.countMin;
  if (def.countMax > def.countMin) count = def.countMin + Math.floor(spawnerRand(sp) * (def.countMax - def.countMin + 1));
  return count;
}

/**
 * Avanza los relojes de aparición.
 * @param {object} sp spawner
 * @param {number} dt segundos reales
 * @param {{paused?:boolean, alive?:{spiders:number,pinzatentos:number}}} opts
 * @returns {{warnings:Array, spawns:Array}}
 */
export function tickSpawner(sp, dt, { paused = false, alive = sp.alive } = {}) {
  const out = { warnings: [], spawns: [] };
  if (paused) {
    sp.paused = true;
    return out;
  }
  sp.paused = false;
  sp.clock += dt * sp.rate;
  sp.alive = alive;

  // 1) Disparar temporizadores cuyo intervalo ha vencido
  const due = [];
  for (const t of sp.timers) {
    while (sp.clock >= t.next) {
      due.push({ type: t.id, at: t.next, priority: SPAWN_ORDER.indexOf(t.id) });
      t.next += t.interval;
      if (due.length > 200) break;
    }
  }
  if (due.length) {
    due.sort((a, b) => a.priority - b.priority || a.at - b.at);
    const pairDue = due.some((e) => e.type === 'pair');
    for (const ev of due) {
      if (ev.type === 'single' && pairDue && due.some((e) => e.type === 'pair' && e.at === ev.at)) {
        continue; // regla de reemplazo: la pareja sustituye al Pinzatento solo
      }
      const count = spawnEventCount(sp, ev);
      if (ev.type === 'spiders') {
        // Oleada de arañas exacta: 2 cada 78 s, sin desplazamiento por colisión
        sp.queue.push({ id: sp.idSeq++, type: ev.type, count, priority: ev.priority, at: ev.at, warned: false, delayed: 0 });
        sp.queue.sort((a, b) => a.at - b.at);
      } else {
        scheduleEvent(sp, { id: sp.idSeq++, type: ev.type, count, priority: ev.priority, at: ev.at });
      }
    }
  }

  // 2) Avisos (5 s antes) y apariciones
  for (const q of sp.queue) {
    if (!q.warned && sp.clock >= q.at - SPAWN_WARN_SEC) {
      q.warned = true;
      out.warnings.push({ ...q });
    }
  }
  for (let i = 0; i < sp.queue.length; ) {
    const q = sp.queue[i];
    if (sp.clock < q.at) { i++; continue; }
    // Límites de vivos: si se supera, esperar (máx. 30 s)
    const addS = q.type === 'spiders' ? q.count : 0;
    const addP = q.type === 'pair' ? 2 : q.type === 'single' ? 1 : 0;
    const overCap = alive.spiders + addS > SPAWN_CAPS.spiders || alive.pinzatentos + addP > SPAWN_CAPS.pinzatentos;
    if (overCap && q.delayed < SPAWN_DELAY_MAX) {
      q.at = sp.clock + 1;
      q.delayed += 1;
      out.warnings.push({ ...q, delayedByCap: true });
      i++;
      continue;
    }
    out.spawns.push({ ...q });
    sp.queue.splice(i, 1);
  }
  return out;
}

/** Simula solo los relojes (para pruebas y balance). Devuelve la lista de spawns. */
export function simulateSpawner(floor, seconds, opts = {}) {
  const sp = createSpawner(floor, opts);
  const spawns = [];
  const warnings = [];
  const step = 0.5;
  for (let t = 0; t < seconds; t += step) {
    const r = tickSpawner(sp, step, { paused: false });
    for (const w of r.warnings) warnings.push(w);
    for (const s of r.spawns) spawns.push(s);
  }
  return { spawns, warnings, spawner: sp };
}

/* -------------------------------------------------------------------------- */
/* Persistencia                                                                */
/* -------------------------------------------------------------------------- */

export function serializeRun(state) {
  return JSON.stringify(state);
}

export function deserializeRun(json) {
  let data;
  try { data = JSON.parse(json); } catch { return null; }
  if (!data || data.version !== SAVE_VERSION || !data.player || !data.player.upgrades) return null;
  // Completar campos nuevos sin romper guardados antiguos
  data.mission = data.mission || createMissionState(data.floor);
  data.spawner = data.spawner || createSpawner(data.floor, { difficulty: data.difficulty, demoFactor: data.demoFactor });
  if (!data.player.weapon) data.player.weapon = createWeapon();
  if (!data.player.shield) data.player.shield = createShield(data.player.upgrades.shield || 1);
  data.stats = data.stats || {};
  syncDerived(data);
  return data;
}

export function saveRun(storage, state) {
  try {
    storage.setItem('vortice7-save-v1', serializeRun(state));
    return true;
  } catch { return false; }
}

export function loadRun(storage) {
  try {
    const raw = storage.getItem('vortice7-save-v1');
    return raw ? deserializeRun(raw) : null;
  } catch { return null; }
}

export function clearRun(storage) {
  try { storage.removeItem('vortice7-save-v1'); } catch { /* sin almacenamiento */ }
}

/* -------------------------------------------------------------------------- */
/* Resumen para pruebas de balance / UI                                        */
/* -------------------------------------------------------------------------- */

/** Tabla maestra 10.2 calculada con las fórmulas del juego. */
export function balanceTable() {
  return FLOORS.map((f) => {
    const n = f.n;
    const es = enemyStats(n, 'spider', 'normal');
    const ep = enemyStats(n, 'pinzatento', 'normal');
    const pistol = PISTOL_LEVELS[n - 1];
    const grenade = GRENADE_LEVELS[n - 1];
    const armor = ARMOR_LEVELS[n - 1];
    const boss = BOSSES[f.boss];
    const avgDmg = (pistol.damage + (n > 1 ? PISTOL_LEVELS[n - 2].damage : 0)) / 2;
    return {
      floor: n,
      scale: enemyScale(n),
      spiderHp: es.hp,
      pinzatentoHp: ep.hp,
      pistolDamage: pistol.damage,
      shotsToKill: Math.ceil(ep.hp / pistol.damage),
      grenadeDamage: grenade.damage,
      grenadePct: +((grenade.damage / ep.hp) * 100).toFixed(1),
      playerHp: armor.hp,
      bossLight: boss.light,
      bossHeavy: boss.heavy,
      bossHeavyPct: Math.round((boss.heavy / armor.hp) * 100),
      shieldCapacity: SHIELD_LEVELS[n - 1].capacity,
      shieldEqualsBoss: SHIELD_LEVELS[n - 1].capacity === boss.light + boss.heavy,
      avgPistolDamage: avgDmg,
    };
  });
}
