/** Persistencia local del prototipo (localStorage o storage inyectado). */
import { BUILDING_ORDER, SHIP_TYPES, MAP_NODES } from './data.js';
import { SAVE_VERSION, createNewGame, dayKey } from './engine.js';
import { cloneFleet } from './combat.js';

export const SAVE_KEY = 'orbita-cero-save-v1';

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function saveGame(state, storage = defaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearGame(storage = defaultStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* ignora */
  }
}

/** Completa campos nuevos si el guardado es de una versión anterior del prototipo. */
export function migrateState(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const base = createNewGame({ now: raw.createdAt || now });
  const state = { ...base, ...raw };
  state.version = SAVE_VERSION;
  state.meta = { ...base.meta, ...(raw.meta || {}) };
  state.resources = { ...base.resources, ...(raw.resources || {}) };
  state.protocols = { ...base.protocols, ...(raw.protocols || {}) };
  state.shield = { ...base.shield, ...(raw.shield || {}) };
  state.vacation = { ...base.vacation, ...(raw.vacation || {}) };
  state.research = { ...base.research, ...(raw.research || {}) };
  state.research.completed = Array.isArray(state.research.completed) ? state.research.completed : [];
  state.stats = { ...base.stats, ...(raw.stats || {}) };
  state.stats.totalProduced = state.stats.totalProduced || {};
  state.stats.totalLooted = state.stats.totalLooted || {};
  state.activity = state.activity || { produced: {}, events: [], battles: [], loot: {} };
  state.activity.produced = state.activity.produced || {};
  state.activity.events = state.activity.events || [];
  state.activity.battles = state.activity.battles || [];
  state.activity.loot = state.activity.loot || {};
  state.log = Array.isArray(state.log) ? state.log : [];
  state.events = Array.isArray(state.events) ? state.events : [];

  state.buildings = state.buildings || {};
  for (const id of BUILDING_ORDER) {
    if (!state.buildings[id] || typeof state.buildings[id].level !== 'number') {
      state.buildings[id] = { level: base.buildings[id]?.level || 0 };
    }
  }
  state.fleet = cloneFleet({ ...base.fleet, ...(raw.fleet || {}) });
  for (const type of SHIP_TYPES) {
    if (typeof state.fleet[type] !== 'number') state.fleet[type] = 0;
  }
  state.sectors = state.sectors || {};
  for (const node of MAP_NODES) {
    if (!state.sectors[node.id]) {
      state.sectors[node.id] = base.sectors[node.id];
    } else {
      state.sectors[node.id] = { ...base.sectors[node.id], ...state.sectors[node.id] };
    }
  }
  if (!state.speedups || state.speedups.day !== dayKey(now)) {
    state.speedups = { day: dayKey(now), purchases: 0, minutesAccelerated: 0 };
  }
  if (typeof state.lastTick !== 'number') state.lastTick = now;
  if (typeof state.lastSeen !== 'number') state.lastSeen = now;
  if (typeof state.nextEventId !== 'number') state.nextEventId = state.events.length + 1;
  return state;
}

export function loadGame(storage = defaultStorage(), now = Date.now()) {
  if (!storage) return null;
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return null;
    const parsed = JSON.parse(text);
    return migrateState(parsed, now);
  } catch {
    return null;
  }
}
