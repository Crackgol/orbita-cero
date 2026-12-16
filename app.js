/**
 * Interfaz del prototipo de Órbita Cero: Dominio Orbital.
 * Vanilla JS + módulos ES, sin dependencias. La lógica vive en src/core/engine.js.
 */
import * as E from './src/core/engine.js';
import { saveGame, loadGame, clearGame } from './src/core/persistence.js';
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
  CLAIM_COST,
  CONTROL_HOLD_MS,
  TACTICAL_SHIELD_HOURS,
  TACTICAL_SHIELD_CRYSTAL_COST,
  MARKET_BASE_PRICES,
  HOUR_MS,
} from './src/core/data.js';
import { fleetSummary, fleetValue, fleetAttack, cloneFleet } from './src/core/combat.js';
import * as F from './src/core/formulas.js';

const REFS = {
  hud: document.getElementById('hud'),
  view: document.getElementById('view'),
  nav: document.getElementById('nav'),
  modal: document.getElementById('modal-root'),
  toast: document.getElementById('toast-root'),
};

let state;
const ui = {
  tab: 'estacion',
  area: 'puente',
  selectedSector: null,
  selectedTarget: null,
  modal: null,
  pendingFaction: 'cartografos',
  pendingStationName: '',
};

/* ------------------------------------------------------------------ */
/* Helpers de formato                                                  */
/* ------------------------------------------------------------------ */

const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtInt = (v) => Math.floor(Number(v) || 0).toLocaleString('es-ES');
const num = (v, digits = 1) => {
  const n = Number(v) || 0;
  return n.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: digits });
};
const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

function icon(res) {
  return RESOURCES[res]?.icon || '•';
}
function resName(res) {
  return RESOURCES[res]?.name || res;
}
function canAfford(cost) {
  return Object.entries(cost).every(([res, amount]) => (state.resources[res] || 0) + 1e-9 >= amount);
}
function missingText(cost) {
  const parts = [];
  for (const [res, amount] of Object.entries(cost)) {
    const diff = amount - (state.resources[res] || 0);
    if (diff > 1e-9) parts.push(`${Math.ceil(diff)} ${RESOURCES[res]?.name || res}`);
  }
  return parts.join(', ');
}

function costChips(cost) {
  return Object.entries(cost)
    .filter(([, amount]) => amount > 0)
    .map(([res, amount]) => {
      const lack = (state.resources[res] || 0) + 1e-9 < amount;
      return `<span class="cost-chip ${lack ? 'lack' : ''}" title="${esc(resName(res))}">${icon(res)} ${fmtInt(Math.ceil(amount))}</span>`;
    })
    .join('');
}

function rewardChips(obj, digits = 0) {
  const entries = Object.entries(obj || {}).filter(([, v]) => v > 0);
  if (!entries.length) return '<span class="muted small">Nada</span>';
  return entries
    .map(
      ([res, v]) =>
        `<span class="cost-chip" title="${esc(resName(res))}">${icon(res)} ${digits ? num(v, digits) : fmtInt(Math.ceil(v))}</span>`,
    )
    .join('');
}

function shieldLabel(type) {
  return { novato: 'Escudo novato', tactico: 'Escudo táctico', post_derrota: 'Escudo post-derrota' }[type] || 'Escudo';
}

function clockTime(t) {
  try {
    return new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

function toast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : type === 'success' ? 'success' : ''}`;
  el.textContent = message;
  REFS.toast.appendChild(el);
  while (REFS.toast.children.length > 3) REFS.toast.firstChild.remove();
  setTimeout(() => {
    el.classList.add('fadeout');
    setTimeout(() => el.remove(), 280);
  }, 3200);
}

/* ------------------------------------------------------------------ */
/* Persistencia y bucle temporal                                       */
/* ------------------------------------------------------------------ */

function persist() {
  E.markSeen(state, Date.now());
  saveGame(state, localStorage);
}

function shiftTimestamps(delta) {
  state.createdAt += delta;
  state.lastTick += delta;
  state.lastSeen += delta;
  for (const evt of state.events) {
    evt.finishAt += delta;
    if (typeof evt.createdAt === 'number') evt.createdAt += delta;
  }
  if (state.shield) {
    state.shield.until = (state.shield.until || 0) + delta;
    state.shield.cooldownUntil = (state.shield.cooldownUntil || 0) + delta;
  }
  if (state.vacation) {
    if (state.vacation.activateAt) state.vacation.activateAt += delta;
    if (state.vacation.until) state.vacation.until += delta;
  }
  for (const entry of state.log) entry.t += delta;
  for (const entry of state.activity.events) entry.t += delta;
  for (const entry of state.activity.battles) entry.t += delta;
  if (state.lastReport) {
    state.lastReport.from += delta;
    state.lastReport.to += delta;
  }
}

function warpTime(hours) {
  const delta = hours * HOUR_MS;
  const target = Date.now() + delta;
  const resolved = E.advanceTime(state, target);
  shiftTimestamps(-delta);
  persist();
  render();
  if (resolved.length) {
    toast(`Tiempo avanzado +${hours} h · ${resolved.length} tarea(s) completada(s)`, 'success');
  } else {
    toast(`Tiempo avanzado +${hours} h (modo demo)`, 'success');
  }
}

function eventToast(evt) {
  if (evt.type === 'building') {
    const def = BUILDINGS[evt.payload.buildingId];
    return `${def.icon} ${def.name} nivel ${evt.payload.toLevel} listo`;
  }
  if (evt.type === 'research') {
    const def = TECHS[evt.payload.techId];
    return `${def.icon} Investigación completada: ${def.name}`;
  }
  if (evt.type === 'ship') {
    const ship = SHIPS[evt.payload.shipType];
    return `${ship.icon} ${evt.payload.qty} ${ship.name}${evt.payload.qty > 1 ? 's' : ''} listo${evt.payload.qty > 1 ? 's' : ''}`;
  }
  if (evt.type === 'craft') return '⚙️ Fabricación completada';
  if (evt.type === 'vacation_start') return '🏖️ Modo vacaciones activado';
  return null;
}

let saveCounter = 0;
function liveTick() {
  const now = Date.now();
  const resolved = E.advanceTime(state, now);
  renderHud();
  if (resolved.length > 0) {
    for (const evt of resolved) {
      const msg = eventToast(evt);
      if (msg) toast(msg, 'success');
    }
    render();
  } else {
    updateLive(now);
  }
  saveCounter += 1;
  if (saveCounter >= 10) {
    saveCounter = 0;
    persist();
  }
}

function updateLive(now) {
  document.querySelectorAll('[data-finish]').forEach((el) => {
    const finish = Number(el.dataset.finish);
    const remaining = finish - now;
    el.textContent = remaining > 0 ? E.formatDuration(remaining) : 'Listo';
  });
  document.querySelectorAll('[data-progress]').forEach((el) => {
    const start = Number(el.dataset.start);
    const end = Number(el.dataset.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
    el.style.width = `${pct}%`;
  });
  document.querySelectorAll('[data-control-bar]').forEach((el) => {
    const id = el.dataset.controlBar;
    const sector = state.sectors[id];
    if (!sector) return;
    const pct = Math.min(100, ((sector.controlMs || 0) / CONTROL_HOLD_MS) * 100);
    el.style.width = `${pct}%`;
  });
  document.querySelectorAll('[data-control-text]').forEach((el) => {
    const id = el.dataset.controlText;
    const sector = state.sectors[id];
    if (!sector) return;
    if (sector.controlled) el.textContent = 'Consolidado';
    else if (!sector.route) el.textContent = 'Ruta inactiva';
    else el.textContent = E.formatDuration(Math.max(0, CONTROL_HOLD_MS - (sector.controlMs || 0)));
  });
  document.querySelectorAll('[data-market-reset]').forEach((el) => {
    el.textContent = E.formatDuration(Math.max(0, HOUR_MS - (now % HOUR_MS)));
  });
}

/* ------------------------------------------------------------------ */
/* Acciones                                                            */
/* ------------------------------------------------------------------ */

function runAction(fn, success, { rerender = true } = {}) {
  const now = Date.now();
  try {
    E.advanceTime(state, now);
    const result = fn(now);
    persist();
    if (rerender) render();
    if (success) {
      const msg = typeof success === 'function' ? success(result) : success;
      if (msg) toast(msg, 'success');
    }
    return result;
  } catch (err) {
    toast(err?.message || 'Acción no disponible', 'error');
    return undefined;
  }
}

function switchTab(tab) {
  if (ui.tab === tab) return;
  ui.tab = tab;
  render({ scrollTop: true });
}

function handleClick(action, el) {
  const data = el.dataset;
  switch (action) {
    case 'nav':
      switchTab(data.tab);
      break;
    case 'area':
      ui.area = data.area;
      render();
      break;
    case 'upgrade':
      runAction(
        (now) => E.startUpgrade(state, data.building, now),
        (res) => (res?.instant ? '⚡ Construcción instantánea completada' : '🏗️ Mejora iniciada'),
      );
      break;
    case 'cancel-upgrade':
      runAction((now) => E.cancelUpgrade(state, data.building, now), '↩️ Mejora cancelada · devolución del 80%');
      break;
    case 'speedup-event':
      runAction(
        (now) => E.applySpeedup(state, data.event, now),
        (res) => `⏳ ${Math.ceil(res.minutes)} min acelerados por ${res.cost} Cristal(es) de Tiempo`,
      );
      break;
    case 'research':
      runAction((now) => E.startResearch(state, data.tech, now), '🔬 Investigación iniciada');
      break;
    case 'craft':
      runAction((now) => E.craft(state, data.recipe, 1, now), '⚙️ Fabricación iniciada');
      break;
    case 'select-node':
      ui.selectedSector = data.node;
      render();
      break;
    case 'claim-sector':
      runAction(
        (now) => E.claimSector(state, data.node, now),
        (res) => (res?.routeActivated ? '🚩 Sector reclamado y ruta activada' : '🚩 Sector reclamado · sin muelle libre para ruta'),
      );
      break;
    case 'toggle-route':
      runAction((now) => E.toggleRoute(state, data.node, now), (res) => (res?.active ? '🚚 Ruta activada' : 'Ruta desactivada'));
      break;
    case 'goto-attack':
      ui.tab = 'flota';
      ui.selectedTarget = data.target;
      render({ scrollTop: true });
      setTimeout(() => document.querySelector('.target-card.selected')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      break;
    case 'attack-sector': {
      const now = Date.now();
      try {
        const result = E.attackSector(state, data.target, now);
        persist();
        ui.modal = { type: 'battle-sector', result };
        render();
      } catch (err) {
        toast(err?.message || 'No se pudo atacar', 'error');
      }
      break;
    }
    case 'simulate-raid': {
      const now = Date.now();
      try {
        const result = E.simulateIncomingRaid(state, now);
        persist();
        ui.modal = { type: 'raid', result };
        render();
      } catch (err) {
        toast(err?.message || 'No se pudo simular el ataque', 'error');
      }
      break;
    }
    case 'toggle-protocol':
      runAction(() => E.setProtocol(state, data.protocol, !state.protocols[data.protocol]));
      break;
    case 'activate-shield':
      runAction(
        (now) => E.activateTacticalShield(state, Number(data.hours), now),
        (res) => `🔆 Escudo táctico de ${res.hours} h activado (${res.cost} Cristal)`,
      );
      break;
    case 'schedule-vacation':
      runAction((now) => E.scheduleVacation(state, now, 7), '🏖️ Modo vacaciones programado con 12 h de aviso');
      break;
    case 'cancel-vacation':
      runAction((now) => E.cancelVacationSchedule(state, now), 'Modo vacaciones programado cancelado');
      break;
    case 'sell':
      runAction(
        (now) => E.sellResource(state, data.res, Number(data.qty), now),
        (res) => `🪙 Vendidos ${data.qty} ${resName(data.res)} por ${res.revenue} créditos`,
      );
      break;
    case 'buy':
      runAction(
        (now) => E.buyResource(state, data.res, Number(data.qty), now),
        (res) => `🪙 Comprados ${data.qty} ${resName(data.res)} por ${res.cost} créditos`,
      );
      break;
    case 'build-ship':
      runAction((now) => E.buildShips(state, data.ship, 1, now), '🚀 Nave en construcción en el Astillero');
      break;
    case 'onboard-faction':
      ui.pendingFaction = data.faction;
      renderModal();
      break;
    case 'onboard-start': {
      const input = document.getElementById('onboard-name');
      const name = input ? input.value : ui.pendingStationName;
      E.completeOnboarding(state, { faction: ui.pendingFaction, stationName: name });
      persist();
      ui.modal = null;
      render({ scrollTop: true });
      toast('🚀 ¡Bienvenido a la Franja Cero, comandante!', 'success');
      break;
    }
    case 'close-modal':
      ui.modal = null;
      renderModal();
      break;
    case 'show-last-report':
      if (state.lastReport) {
        ui.modal = { type: 'report', report: state.lastReport };
        renderModal();
      } else {
        toast('Todavía no hay ningún informe de ausencia', 'error');
      }
      break;
    case 'time-warp':
      warpTime(Number(data.hours));
      break;
    case 'save-now':
      persist();
      toast('💾 Partida guardada en este dispositivo', 'success');
      break;
    case 'reset-game':
      ui.modal = { type: 'confirm-reset' };
      renderModal();
      break;
    case 'confirm-reset': {
      clearGame(localStorage);
      state = E.createNewGame({ now: Date.now() });
      ui.tab = 'estacion';
      ui.area = 'puente';
      ui.selectedSector = null;
      ui.selectedTarget = null;
      ui.pendingFaction = state.faction;
      ui.pendingStationName = '';
      ui.modal = { type: 'onboarding' };
      saveGame(state, localStorage);
      render({ scrollTop: true });
      break;
    }
    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  const el = event.target.closest?.('[data-action]');
  if (!el) return;
  if (el.disabled) return;
  handleClick(el.dataset.action, el);
});

document.addEventListener('input', (event) => {
  if (event.target?.id === 'onboard-name') ui.pendingStationName = event.target.value;
});

/* ------------------------------------------------------------------ */
/* Render: HUD y navegación                                            */
/* ------------------------------------------------------------------ */

function renderHud() {
  const now = Date.now();
  const cap = E.getCapacity(state);
  const shield = E.getShieldStatus(state, now);
  const faction = FACTIONS[state.faction];
  const vacation = E.isVacationActive(state, now);

  const chips = BASIC_RESOURCES.map((res) => {
    const value = state.resources[res] || 0;
    const pct = Math.min(100, (value / cap) * 100);
    const full = value >= cap - 1e-6;
    return `<div class="res-chip ${full ? 'full' : ''}" title="${esc(resName(res))}: ${num(value)} / ${fmtInt(cap)}">
      <div class="res-chip-top"><span class="ico">${icon(res)}</span><span class="val">${fmtInt(value)}</span></div>
      <div class="res-chip-label">${esc(RESOURCES[res].short)}</div>
      <div class="res-bar"><i style="width:${pct}%;--bar-color:${RESOURCES[res].color}"></i></div>
    </div>`;
  }).join('');

  const status = [];
  if (shield.active) {
    status.push(
      `<span class="status-pill shield">🛡️ ${shieldLabel(shield.type)} <b data-finish="${shield.until}">${E.formatDuration(shield.remainingMs)}</b></span>`,
    );
  }
  if (vacation) {
    status.push(
      `<span class="status-pill warn">🏖️ Vacaciones <b data-finish="${state.vacation.until}">${E.formatDuration(state.vacation.until - now)}</b></span>`,
    );
  }
  status.push(`<span class="status-pill">🚚 ${E.getActiveRoutesCount(state)}/${E.getRouteLimit(state)}</span>`);

  REFS.hud.innerHTML = `
    <div class="hud-top">
      <div class="brand">
        <div class="brand-orb"></div>
        <div style="min-width:0">
          <div class="brand-name">ÓRBITA CERO</div>
          <div class="brand-sub">${esc(state.meta.stationName)} · ${faction.icon} ${esc(faction.name)}</div>
        </div>
      </div>
      <div class="hud-status">${status.join('')}</div>
    </div>
    <div class="res-grid">${chips}</div>
    <div class="hud-extra">
      <span>⏳ <strong>${fmtInt(state.resources.timeCrystals)}</strong> C. Tiempo · 🪙 <strong>${num(state.resources.credits, 1)}</strong> créditos · ✦ <strong>${fmtInt(state.resources.influence)}</strong> influencia</span>
      <span>🏆 <strong>${num(state.stats.victoryPoints, 1)}</strong></span>
    </div>`;
}

const NAV_TABS = [
  { id: 'estacion', label: 'Estación', icon: '🛰️' },
  { id: 'mapa', label: 'Mapa', icon: '🪐' },
  { id: 'flota', label: 'Flota', icon: '🚀' },
  { id: 'registro', label: 'Registro', icon: '📜' },
  { id: 'mas', label: 'Más', icon: '⚙️' },
];

function renderNav() {
  const queueCount = state.events.length;
  REFS.nav.innerHTML = NAV_TABS.map((tab) => {
    const active = ui.tab === tab.id;
    const badge = tab.id === 'estacion' && queueCount > 0 ? `<span class="nav-badge">${queueCount}</span>` : '';
    return `<button class="nav-btn ${active ? 'active' : ''}" data-action="nav" data-tab="${tab.id}" aria-current="${active ? 'page' : 'false'}">
      <span class="nav-ico">${tab.icon}</span>
      <span>${tab.label}</span>
      ${badge}
    </button>`;
  }).join('');
}

function render(options = {}) {
  const previousScroll = window.scrollY;
  renderHud();
  REFS.view.innerHTML = renderView();
  renderNav();
  renderModal();
  if (options.scrollTop) window.scrollTo(0, 0);
  else window.scrollTo(0, previousScroll);
}

function renderView() {
  switch (ui.tab) {
    case 'estacion':
      return renderStation();
    case 'mapa':
      return renderMap();
    case 'flota':
      return renderFleet();
    case 'registro':
      return renderLog();
    case 'mas':
      return renderMore();
    default:
      return '';
  }
}

/* ------------------------------------------------------------------ */
/* Vista: Estación                                                     */
/* ------------------------------------------------------------------ */

function renderQueue(now) {
  const events = [...state.events].sort((a, b) => a.finishAt - b.finishAt);
  if (!events.length) {
    return `<div class="panel">
      <div class="panel-title"><h2>🛠️ Cola de trabajo</h2><span class="tag">Inactiva</span></div>
      <p class="small muted">No hay tareas en curso. Las mejoras, investigaciones, naves y fabricación aparecen aquí con su cuenta atrás.</p>
    </div>`;
  }
  const items = events
    .map((evt) => {
      let ico = '🛠️';
      let title = '';
      let type = '';
      let canSpeedup = true;
      let canCancel = false;
      if (evt.type === 'building') {
        const def = BUILDINGS[evt.payload.buildingId];
        ico = def.icon;
        title = `${def.name} → nivel ${evt.payload.toLevel}`;
        type = 'Mejora';
        canCancel = true;
      } else if (evt.type === 'research') {
        const def = TECHS[evt.payload.techId];
        ico = def.icon;
        title = `Investigación: ${def.name}`;
        type = 'Investigación';
      } else if (evt.type === 'ship') {
        const ship = SHIPS[evt.payload.shipType];
        ico = ship.icon;
        title = `Astillero: ${evt.payload.qty} × ${ship.name}`;
        type = 'Nave';
      } else if (evt.type === 'craft') {
        const recipe = RECIPES[evt.payload.recipeId];
        ico = recipe.icon;
        title = `Fabricar ${evt.payload.qty} × ${recipe.name}`;
        type = 'Fabricación';
      } else if (evt.type === 'vacation_start') {
        ico = '🏖️';
        title = 'Inicio de modo vacaciones (12 h de aviso)';
        type = 'Vacaciones';
        canSpeedup = false;
      }
      const start = evt.createdAt || now;
      const finish = evt.finishAt;
      const pct = Math.min(100, Math.max(0, ((now - start) / (finish - start)) * 100));
      const remMin = Math.max(0, (finish - now) / 60000);
      let speedupBtn = '';
      if (canSpeedup) {
        const cost = F.speedupCost(remMin, state.speedups.purchases);
        speedupBtn = `<button class="btn xs amber" data-action="speedup-event" data-event="${evt.id}" title="Acelerar con Cristales de Tiempo">⏳ ${cost}</button>`;
      }
      let cancelBtn = '';
      if (canCancel) {
        cancelBtn = `<button class="btn xs ghost" data-action="cancel-upgrade" data-building="${evt.payload.buildingId}" title="Cancelar mejora y recuperar el 80%">↩</button>`;
      }
      return `<div class="queue-item">
        <div class="queue-icon">${ico}</div>
        <div class="queue-main">
          <div class="queue-title">${esc(title)}</div>
          <div class="queue-sub"><span>${type}</span><span>·</span><span class="timer" data-finish="${finish}">${E.formatDuration(finish - now)}</span></div>
          <div class="progress"><i data-progress data-start="${start}" data-end="${finish}" style="width:${pct}%"></i></div>
        </div>
        <div class="queue-actions">${speedupBtn}${cancelBtn}</div>
      </div>`;
    })
    .join('');
  return `<div class="panel">
    <div class="panel-title"><h2>🛠️ Cola de trabajo</h2><span class="tag">${events.length} activa${events.length > 1 ? 's' : ''}</span></div>
    <div class="queue-list">${items}</div>
  </div>`;
}

function renderStation() {
  const now = Date.now();
  const area = AREAS[ui.area];
  const planet = { puente: '🪐', corredor: '🚨', invernadero: '🌍', hangar: '🛸' }[ui.area];
  const buildings = BUILDING_ORDER.filter((id) => BUILDINGS[id].area === ui.area);

  const areaTabs = AREA_ORDER.map((id) => {
    const a = AREAS[id];
    return `<button class="area-tab ${ui.area === id ? 'active' : ''}" data-action="area" data-area="${id}">
      <span class="ico">${a.icon}</span><span>${esc(a.name.split(' ')[0])}</span>
    </button>`;
  }).join('');

  const ownedCount = Object.values(state.sectors).filter((s) => s.owner === 'player').length;
  const objectives = [
    { done: (state.buildings.hydro?.level || 0) >= 1, text: 'Construye Hidroponía' },
    { done: ownedCount > 1, text: 'Reclama un sector' },
    { done: state.research.completed.length > 0, text: 'Investiga una tecnología' },
    { done: state.stats.piratesDefeated > 0, text: 'Vence a un objetivo pirata' },
  ];
  const allDone = objectives.every((o) => o.done);
  const ftue = `<div class="panel">
    <div class="panel-title"><h2>${allDone ? '✅ Primeros pasos completados' : '🎯 Primeros pasos'}</h2><span class="tag">${objectives.filter((o) => o.done).length}/${objectives.length}</span></div>
    <div class="ftue-list">
      ${objectives
        .map(
          (o) =>
            `<div class="ftue-item ${o.done ? 'done' : ''}"><span class="ftue-check">${o.done ? '✓' : '·'}</span><span>${esc(o.text)}</span></div>`,
        )
        .join('')}
    </div>
  </div>`;

  const buildingCards = buildings
    .map((id) => {
      const info = E.getUpgradeInfo(state, id);
      const def = info.def;
      const level = info.currentLevel;
      const busy = info.busyEvent;
      const instant = info.timeSec === 0;
      const costLabel = `${instant ? '⚡ Instantáneo' : `⏱ ${E.formatDuration(info.timeSec * 1000)}`}`;
      let actionLabel;
      if (info.maxed) actionLabel = 'Nivel máximo';
      else if (level === 0) actionLabel = instant ? 'Construir (instantáneo)' : 'Construir';
      else actionLabel = `Mejorar a nivel ${info.targetLevel}`;
      let busyHtml = '';
      if (busy) {
        const start = busy.createdAt || now;
        const pct = Math.min(100, Math.max(0, ((now - start) / (busy.finishAt - start)) * 100));
        busyHtml = `<div class="progress" style="margin-top:8px"><i data-progress data-start="${start}" data-end="${busy.finishAt}" style="width:${pct}%"></i></div>
          <div class="progress-row"><span>En mejora → nivel ${busy.payload.toLevel}</span><span class="timer" data-finish="${busy.finishAt}">${E.formatDuration(busy.finishAt - now)}</span></div>`;
      }
      const reasonHtml =
        !info.can && !info.maxed && !busy
          ? `<div class="block-reason">⚠ ${esc(info.reason)}</div>`
          : info.maxed
            ? `<div class="block-reason" style="color:var(--muted)">Nivel máximo del prototipo alcanzado</div>`
            : '';
      return `<div class="building-card ${busy ? 'busy' : ''}">
        <div class="building-head">
          <div class="icon-badge">${def.icon}</div>
          <div class="building-head-main">
            <h3>${esc(def.name)}</h3>
            <div class="small muted">${esc(AREA_LABEL[id]) || ''}</div>
          </div>
          <div class="level-pill">Nv ${level} / ${def.maxLevel}</div>
        </div>
        <p class="building-desc">${esc(def.desc)}</p>
        <div class="building-effect">${esc(def.effect(level))}</div>
        <div class="building-foot">
          <div class="cost-line">${info.maxed ? '' : costChips(info.cost)}<span class="time-chip">${info.maxed ? '' : costLabel}</span></div>
          <button class="btn sm primary" data-action="upgrade" data-building="${id}" ${info.can ? '' : 'disabled'}>${esc(actionLabel)}</button>
        </div>
        ${busyHtml}
        ${reasonHtml}
      </div>`;
    })
    .join('');

  let extraSection = '';
  if (ui.area === 'puente') {
    const rows = TECH_ORDER.map((techId) => {
      const info = E.getResearchInfo(state, techId);
      const def = info.def;
      const activeEvt = state.events.find((e) => e.type === 'research');
      let statusHtml = '';
      if (info.completed) statusHtml = '<span class="tag good">Investigada</span>';
      else if (activeEvt && activeEvt.payload.techId === techId)
        statusHtml = `<span class="tag cyan">En curso · <span class="timer" data-finish="${activeEvt.finishAt}">${E.formatDuration(activeEvt.finishAt - now)}</span></span>`;
      else statusHtml = `<button class="btn xs primary" data-action="research" data-tech="${techId}" ${info.can ? '' : 'disabled'}>Investigar</button>`;
      return `<div class="tech-row ${info.completed ? 'done' : ''}">
        <div class="icon-badge" style="width:32px;height:32px;font-size:17px">${def.icon}</div>
        <div class="tech-main">
          <div class="tech-name">${esc(def.name)} <span class="tech-branch">${esc(def.branch)}</span></div>
          <div class="tech-desc">${esc(def.desc)}</div>
          <div class="cost-line" style="margin-top:4px">${costChips(info.cost)}<span class="time-chip">⏱ ${E.formatDuration(info.timeSec * 1000)}</span></div>
          ${!info.can && !info.completed ? `<div class="block-reason">${esc(info.reason)}</div>` : ''}
        </div>
        <div class="tech-action">${statusHtml}</div>
      </div>`;
    }).join('');
    extraSection = `<div class="panel">
      <div class="panel-title"><h2>🔬 Investigación</h2><span class="tag">1 a la vez · ${state.research.completed.length}/${TECH_ORDER.length}</span></div>
      <div class="tech-list">${rows}</div>
      <p class="tiny muted" style="margin-top:8px">Prototipo: 4 nodos representativos de las ramas Comando, Biología, Defensa y Logística del GDD (12.2).</p>
    </div>`;
  } else if (ui.area === 'hangar') {
    const recipe = RECIPES.components;
    const cost = E.getRecipeCost(recipe.id, 1);
    const affordable = canAfford(cost);
    extraSection = `<div class="panel">
      <div class="panel-title"><h2>⚙️ Cadena de producción</h2><span class="tag">Componentes</span></div>
      <div class="recipe-box">
        <div class="recipe-formula">
          <span>${icon('metal')} 2 Metal</span><span>+</span><span>${icon('crystal')} 1 Cristal</span><span>→</span>
          <span>${recipe.icon} 1 Componente</span>
        </div>
        <p class="small muted" style="margin-bottom:7px">Tiempo: ${E.formatDuration(recipe.timeSec * 1000)} por lote. Los componentes se usan para naves avanzadas e investigación.</p>
        <div class="building-foot">
          <div class="cost-line">${costChips(cost)}</div>
          <button class="btn sm primary" data-action="craft" data-recipe="${recipe.id}" ${affordable ? '' : 'disabled'}>Fabricar 1</button>
        </div>
        ${affordable ? '' : `<div class="block-reason">Faltan recursos: ${esc(missingText(cost))}</div>`}
      </div>
      <p class="tiny muted" style="margin-top:8px">Las naves se construyen en el Astillero; abre la pestaña <strong>Flota</strong> para fabricarlas.</p>
    </div>`;
  }

  return `
    <section class="hero" style="--hero-palette:${area.palette};--hero-accent:${area.accent}" data-planet="${planet}">
      <div class="hero-content">
        <div class="hero-kicker">${area.icon} ${esc(area.subtitle)}</div>
        <h1>${esc(area.name)}</h1>
        <p>${esc(area.blurb)}</p>
      </div>
    </section>
    <div class="area-tabs">${areaTabs}</div>
    ${renderQueue(now)}
    ${ftue}
    <div class="panel">
      <div class="panel-title"><h2>${area.icon} ${esc(area.name)}</h2><span class="tag">${buildings.length} módulos</span></div>
      <div class="building-list">${buildingCards}</div>
    </div>
    ${extraSection}`;
}

const AREA_LABEL = {
  command: 'Comando · genera Energía',
  comms: 'Diplomacia',
  lab: 'Investigación',
  gates: 'Defensa base',
  shieldGen: 'Escudos',
  hydro: 'Producción biológica',
  genetics: 'Producción biológica',
  warehouse: 'Capacidad y protección',
  shipyard: 'Flota',
  dock: 'Rutas comerciales',
};

/* ------------------------------------------------------------------ */
/* Vista: Mapa                                                        */
/* ------------------------------------------------------------------ */

function getRoutePathEdges() {
  const owned = new Set(Object.keys(state.sectors).filter((id) => state.sectors[id].owner === 'player'));
  const adjacency = {};
  for (const node of MAP_NODES) {
    adjacency[node.id] = node.links.filter((l) => owned.has(l));
  }
  const edges = new Set();
  for (const [id, sector] of Object.entries(state.sectors)) {
    if (id === 'home' || sector.owner !== 'player' || !sector.route) continue;
    const parent = { home: null };
    const queue = ['home'];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === id) break;
      for (const nb of adjacency[cur] || []) {
        if (!(nb in parent)) {
          parent[nb] = cur;
          queue.push(nb);
        }
      }
    }
    if (id in parent) {
      let cur = id;
      while (parent[cur]) {
        const p = parent[cur];
        edges.add([cur, p].sort().join('|'));
        cur = p;
      }
    } else {
      edges.add([id, 'home'].sort().join('|'));
    }
  }
  return edges;
}

function renderMap() {
  const now = Date.now();
  const routeEdges = getRoutePathEdges();
  const pairs = new Set();
  for (const node of MAP_NODES) {
    for (const link of node.links) {
      pairs.add([node.id, link].sort().join('|'));
    }
  }

  const linkLines = [];
  for (const key of pairs) {
    const [a, b] = key.split('|');
    const na = MAP_NODE_BY_ID[a];
    const nb = MAP_NODE_BY_ID[b];
    if (!state.sectors[a]?.discovered || !state.sectors[b]?.discovered) continue;
    const active = routeEdges.has(key);
    linkLines.push(
      `<line class="map-link ${active ? 'route-line' : ''}" x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" />`,
    );
  }

  const nodeEls = MAP_NODES.map((node) => {
    const sector = state.sectors[node.id];
    if (!sector.discovered) {
      return `<g class="map-node ghost" transform="translate(${node.x} ${node.y})">
        <circle class="node-bg" r="9" stroke-dasharray="2 2"></circle>
        <text class="node-icon" style="font-size:10px;opacity:.6">?</text>
      </g>`;
    }
    const type = NODE_TYPES[node.type];
    const isHome = node.id === 'home';
    const r = isHome ? 15 : 12.5;
    const selected = ui.selectedSector === node.id;
    const classes = [
      'map-node',
      'discovered',
      `owner-${sector.owner}`,
      isHome ? 'home' : '',
      selected ? 'selected' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const iconChar = node.type === 'station' ? '🏠' : type.icon;
    return `<g class="${classes}" data-action="select-node" data-node="${node.id}" transform="translate(${node.x} ${node.y})">
      <title>${esc(node.name)} · ${esc(type.label)}</title>
      <circle class="sel-ring" r="${r + 5}"></circle>
      <circle class="node-bg" r="${r}" style="--node-color:${type.color}"></circle>
      <text class="node-icon" y="0.5">${iconChar}</text>
      ${sector.owner === 'pirate' ? '<text x="9" y="-9" style="font-size:8px;pointer-events:none">☠️</text>' : ''}
      ${sector.route ? '<text x="10" y="8" style="font-size:8px;pointer-events:none">🚚</text>' : ''}
      <text class="node-label" y="${r + 10}">${esc(node.name)}</text>
      ${
        sector.controlled
          ? `<text class="node-sublabel" y="${r + 18}" style="fill:#8ff0c0">control +5%</text>`
          : sector.owner === 'player' && !isHome
            ? `<text class="node-sublabel" y="${r + 18}">${sector.route ? 'ruta activa' : 'sin ruta'}</text>`
            : ''
      }
    </g>`;
  }).join('');

  const legend = Object.entries(NODE_TYPES)
    .filter(([key]) => key !== 'station')
    .map(
      ([key, type]) =>
        `<span class="legend-chip"><span style="color:${type.color}">${type.icon}</span> ${esc(type.label)}</span>`,
    )
    .join('');

  const ownedCount = Object.values(state.sectors).filter((s) => s.owner === 'player').length;
  const controlledCount = E.getControlledSectorIds(state).length;

  return `
    <div class="panel">
      <div class="panel-title"><h2>🪐 Franja Cero · 1 región</h2><span class="tag">${ownedCount} sectores tuyos</span></div>
      <div class="map-controls">
        <span class="map-badge cyan">🚚 Rutas ${E.getActiveRoutesCount(state)}/${E.getRouteLimit(state)}</span>
        <span class="map-badge green">✅ Controlados ${controlledCount}</span>
        <span class="map-badge">✦ Influencia ${fmtInt(state.resources.influence)}</span>
      </div>
      <div class="map-wrap">
        <svg class="map-svg" viewBox="0 0 360 460" role="img" aria-label="Mapa de la Franja Cero">
          ${linkLines.join('')}
          ${nodeEls}
        </svg>
      </div>
      <div class="map-legend">${legend}</div>
    </div>
    <div class="panel sector-panel" id="sector-panel">${renderSectorPanel()}</div>`;
}

function renderSectorPanel() {
  const id = ui.selectedSector;
  if (!id || !MAP_NODE_BY_ID[id]) {
    return `<div class="panel-title"><h2>🔎 Inspeccionar sector</h2><span class="tag">Toca un nodo</span></div>
      <p class="small muted">Toca un sector descubierto del mapa para ver su producción, distancia, influencia y acciones disponibles. Arrastrar para trazar rutas se simplifica aquí en un toque: reclamar un sector activa su ruta si tienes un muelle libre.</p>`;
  }
  const node = MAP_NODE_BY_ID[id];
  const sector = state.sectors[id];
  const type = NODE_TYPES[node.type];
  if (!sector.discovered) {
    return `<div class="panel-title"><h2>🔎 Sector no explorado</h2></div><p class="small muted">Reclama sectores cercanos para revelar nuevos nodos.</p>`;
  }
  const home = MAP_NODE_BY_ID.home;
  const distance = Math.hypot(node.x - home.x, node.y - home.y);
  const travelMs = F.travelTimeHours(distance, 100, 1) * HOUR_MS;
  const ownerBadge =
    id === 'home'
      ? '<span class="status-pill warn">🏠 Base principal</span>'
      : sector.owner === 'player'
        ? '<span class="status-pill">🚩 Tu territorio</span>'
        : sector.owner === 'pirate'
          ? '<span class="status-pill danger">☠️ Hostil</span>'
          : '<span class="status-pill" style="background:rgba(120,150,220,.12);border-color:var(--border);color:#c6d6f5">⚪ Neutral</span>';

  let actionHtml = '';
  if (id === 'home') {
    actionHtml = `<p class="small muted">Tu estación no se captura ni se saquea: solo puede ser asediada. Desde aquí parten todas tus rutas comerciales.</p>`;
  } else if (sector.owner === 'neutral') {
    const adjacent = node.links.some((link) => state.sectors[link]?.owner === 'player');
    const affordable = canAfford(CLAIM_COST);
    if (!adjacent) {
      actionHtml = `<p class="block-reason">⚠ Necesitas un sector adyacente bajo tu control para reclamarlo.</p>`;
    } else {
      actionHtml = `<button class="btn primary block" data-action="claim-sector" data-node="${id}" ${affordable ? '' : 'disabled'}>🚩 Reclamar sector</button>
        <div class="cost-line" style="margin-top:6px"><span class="muted small">Coste:</span>${costChips(CLAIM_COST)}</div>
        ${affordable ? '' : `<div class="block-reason">Faltan recursos: ${esc(missingText(CLAIM_COST))}</div>`}`;
      if (E.getActiveRoutesCount(state) >= E.getRouteLimit(state)) {
        actionHtml += `<div class="block-reason">Muelle lleno (${E.getRouteLimit(state)} rutas): podrás reclamar, pero la ruta quedará inactiva hasta ampliar el Muelle de Convoyes.</div>`;
      }
    }
  } else if (sector.owner === 'player') {
    const routeLimit = E.getRouteLimit(state);
    const activeRoutes = E.getActiveRoutesCount(state);
    if (sector.route) {
      const pct = Math.min(100, ((sector.controlMs || 0) / CONTROL_HOLD_MS) * 100);
      actionHtml = `<div class="progress-row" style="margin-bottom:3px">
          <span>Control del sector (24 h consecutivas)</span>
          <span data-control-text="${id}">${sector.controlled ? 'Consolidado' : E.formatDuration(Math.max(0, CONTROL_HOLD_MS - (sector.controlMs || 0)))}</span>
        </div>
        <div class="progress green"><i data-control-bar="${id}" style="width:${pct}%"></i></div>
        <div class="btn-row" style="margin-top:9px">
          <button class="btn ghost sm" data-action="toggle-route" data-node="${id}">Desactivar ruta</button>
        </div>
        ${sector.controlled ? '<div class="block-reason" style="color:#8ff0c0">✅ Control consolidado: +5% de producción global mientras se mantenga la ruta.</div>' : ''}`;
    } else {
      const full = activeRoutes >= routeLimit;
      actionHtml = `<button class="btn teal block" data-action="toggle-route" data-node="${id}" ${full ? 'disabled' : ''}>🚚 Activar ruta comercial</button>
        ${full ? `<div class="block-reason">⚠ Límite de rutas alcanzado (${routeLimit}). Mejora el Muelle de Convoyes o investiga Rutas múltiples.</div>` : `<p class="tiny muted" style="margin-top:6px">La ruta añadirá su producción al almacén de forma continua y acumulará control durante 24 h.</p>`}`;
    }
  } else if (sector.owner === 'pirate') {
    const garrison = sector.garrison || {};
    actionHtml = `<p class="small muted" style="margin-bottom:7px">Guarnición hostil: ${esc(fleetSummary(garrison).join(' · ') || 'sin fuerzas')} (valor ${fmtInt(fleetValue(garrison))}). Derrota a la guarnición para capturar el sector y obtener su botín.</p>
      <button class="btn danger block" data-action="goto-attack" data-target="${id}">⚔️ Atacar desde Flota</button>`;
  }

  let statsHtml = `<div class="sector-grid">
    <div class="stat-box"><div class="stat-label">Producción base</div><div class="stat-value">${esc(type.yieldText || 'Base principal')}</div></div>
    <div class="stat-box"><div class="stat-label">Distancia / viaje</div><div class="stat-value">${Math.round(distance)} u · ${E.formatDuration(travelMs)}</div></div>
    <div class="stat-box"><div class="stat-label">Influencia (A.9)</div><div class="stat-value">✦ ${E.getSectorInfluence(state, id)}</div></div>
    <div class="stat-box"><div class="stat-label">Tipo de nodo</div><div class="stat-value">${esc(type.label)}</div></div>
  </div>`;

  return `<div class="sector-head">
      <div class="icon-badge" style="border-color:${type.color}66;background:${type.color}20">${node.type === 'station' ? '🏠' : type.icon}</div>
      <div style="flex:1;min-width:0">
        <h3>${esc(node.name)}</h3>
        <div class="small muted">${esc(type.label)} · id ${esc(id)}</div>
      </div>
      ${ownerBadge}
    </div>
    ${statsHtml}
    ${actionHtml}`;
}

/* ------------------------------------------------------------------ */
/* Vista: Flota                                                       */
/* ------------------------------------------------------------------ */

function renderFleet() {
  const now = Date.now();
  const shield = E.getShieldStatus(state, now);
  const shieldGen = state.buildings.shieldGen?.level || 0;
  const discount = Math.min(0.3, shieldGen * 0.02);
  const totalValue = fleetValue(state.fleet);
  const totalAttack = fleetAttack(state.fleet);

  const fleetGrid = SHIP_TYPES.map((type) => {
    const ship = SHIPS[type];
    const count = state.fleet[type] || 0;
    return `<div class="ship-card">
      <div class="ship-ico">${ship.icon}</div>
      <div class="ship-count">${count}</div>
      <div class="ship-name">${esc(ship.name)}</div>
      <div class="ship-role">${esc(ship.role)}</div>
    </div>`;
  }).join('');

  const shieldButtons = TACTICAL_SHIELD_HOURS.map((hours) => {
    const base = TACTICAL_SHIELD_CRYSTAL_COST[hours];
    const cost = Math.max(1, Math.round(base * (1 - discount)));
    const disabled = shield.active || shield.cooldownMs > 0 || (state.resources.crystal || 0) < cost;
    return `<button class="btn sm ghost" data-action="activate-shield" data-hours="${hours}" ${disabled ? 'disabled' : ''}>🔆 ${hours} h · ${cost} 💎</button>`;
  }).join('');

  const shieldInfo = shield.active
    ? `<div class="shield-title">🛡️ ${shieldLabel(shield.type)} activo <span class="timer" data-finish="${shield.until}">${E.formatDuration(shield.remainingMs)}</span></div>
       <div class="shield-sub">${shield.type === 'novato' ? 'Protege tus primeros 7 días. Se pierde si atacas a otro jugador o sector.' : shield.type === 'tactico' ? 'Bloquea por completo cualquier ataque entrante mientras esté activo. Recarga de 48 h tras activarlo.' : 'Evita ataques en cadena tras un saqueo.'}</div>`
    : shield.cooldownMs > 0
      ? `<div class="shield-title">🔆 Escudo táctico en recarga</div>
         <div class="shield-sub">Podrás volver a activarlo dentro de <span class="timer" data-finish="${now + shield.cooldownMs}">${E.formatDuration(shield.cooldownMs)}</span>.</div>`
      : `<div class="shield-title">🔆 Sin escudo activo</div>
         <div class="shield-sub">Un escudo táctico bloquea cualquier ataque entrante mientras esté activo. Coste en Cristal; descuento del Generador de Escudos: ${Math.round(discount * 100)}%.</div>`;

  const protocols = [
    { key: 'shield', icon: '🛡️', name: 'Protocolo Escudo', desc: 'Si llega un ataque sin escudo activo, intenta activar automáticamente un escudo táctico de 8 h (40 Cristal).' },
    { key: 'reinforce', icon: '🤝', name: 'Protocolo Refuerzo', desc: 'Añade 4 Cazas y 2 Cruceros aliados a la defensa cuando te atacan.' },
    { key: 'evacuate', icon: '📦', name: 'Protocolo Evacuación', desc: 'Guarda recursos en bóveda protegida: +15% de recursos protegidos frente a saqueos.' },
  ]
    .map(
      (p) => `<div class="protocol-row">
        <div class="icon-badge" style="width:32px;height:32px;font-size:16px">${p.icon}</div>
        <div class="protocol-info"><div class="protocol-name">${p.name}</div><div class="protocol-desc">${p.desc}</div></div>
        <button class="switch ${state.protocols[p.key] ? 'on' : ''}" data-action="toggle-protocol" data-protocol="${p.key}" aria-label="${p.name}" aria-pressed="${state.protocols[p.key] ? 'true' : 'false'}"></button>
      </div>`,
    )
    .join('');

  const shipyardLevel = state.buildings.shipyard?.level || 0;
  const shipBuildRows = SHIP_TYPES.map((type) => {
    const info = E.getShipBuildInfo(state, type, 1);
    const ship = info.ship;
    return `<div class="ship-build-row">
      <div class="icon-badge" style="width:34px;height:34px;font-size:18px">${ship.icon}</div>
      <div class="ship-build-main">
        <div class="ship-build-name">${esc(ship.name)} <span class="tiny muted">· ${esc(ship.role)}</span></div>
        <div class="ship-stats">⚔️ ${ship.attack} · 🛡️ ${ship.shield} · ❤️ ${ship.hull} · valor ${ship.value}${ship.strongVs ? ` · fuerte vs ${SHIPS[ship.strongVs].name}` : ''}</div>
        <div class="cost-line" style="margin-top:4px">${costChips(info.cost)}<span class="time-chip">⏱ ${E.formatDuration(info.timeSec * 1000)}</span></div>
      </div>
      <button class="btn xs primary" data-action="build-ship" data-ship="${type}" ${info.can ? '' : 'disabled'} title="${esc(info.can ? 'Construir 1' : info.reason)}">Construir</button>
    </div>`;
  }).join('');

  const targets = E.getPirateTargets(state);
  const targetCards = targets.length
    ? targets
        .map((target) => {
          const preview = E.predictSectorAttack(state, target.nodeId);
          const pred = preview.prediction;
          const sample = pred.sample;
          const selected = ui.selectedTarget === target.nodeId;
          return `<div class="target-card ${selected ? 'selected' : ''}">
            <div class="target-head">
              <div class="icon-badge" style="width:32px;height:32px;font-size:16px;border-color:rgba(255,93,115,.4);background:rgba(255,93,115,.12)">${NODE_TYPES[target.type].icon}</div>
              <div style="flex:1;min-width:0"><h4>${esc(target.name)}</h4><div class="tiny muted">${esc(NODE_TYPES[target.type].label)} · reducción de defensa ${Math.round(target.defenseReduction * 100)}%</div></div>
              <span class="prediction-badge ${pred.tone}">${pred.tone === 'good' ? '🟢' : pred.tone === 'warn' ? '🟡' : '🔴'} ${esc(pred.label)}</span>
            </div>
            <div class="target-meta">
              Tu flota: <strong>${fmtInt(preview.attackerValue)}</strong> valor · Guarnición: <strong>${fmtInt(preview.garrisonValue)}</strong> valor · ${pred.wins}/${pred.total} simulaciones favorables<br />
              Guarnición: ${esc(fleetSummary(target.garrison).join(' · ') || 'sin fuerzas')}<br />
              Botín estimado: ${rewardChips(target.loot)}
            </div>
            <div class="btn-row">
              <button class="btn sm danger" data-action="attack-sector" data-target="${target.nodeId}">⚔️ Atacar ${esc(target.name)}</button>
            </div>
            <p class="tiny muted" style="margin-top:5px">Simulación previa: en la muestra se perderían ${esc(fleetSummary(sample.attackerLosses).join(' · ') || 'ninguna nave')} y al enemigo le quedarían ${fmtInt(fleetValue(sample.defenderRemaining))} de valor.</p>
          </div>`;
        })
        .join('')
    : `<p class="small muted">No hay sectores hostiles descubiertos. Reclama sectores neutros en el Mapa para revelar nuevos objetivos.</p>`;

  return `
    <div class="panel">
      <div class="panel-title"><h2>🚀 Tu flota</h2><span class="tag">Valor ${fmtInt(totalValue)} · Ataque ${fmtInt(totalAttack)}</span></div>
      <div class="ship-grid">${fleetGrid}</div>
    </div>

    <div class="shield-card">
      ${shieldInfo}
      <div class="btn-row" style="margin-top:4px">${shieldButtons}</div>
      <div class="tiny muted" style="margin-top:6px">Cristal disponible: ${fmtInt(state.resources.crystal)} · Recarga de escudos tácticos: 48 h · Coste según duración.</div>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>🧭 Protocolos preprogramados</h2><span class="tag">${Object.values(state.protocols).filter(Boolean).length}/3 activos</span></div>
      <div class="protocol-list">${protocols}</div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn danger block" data-action="simulate-raid">🚨 Simular ataque pirata entrante</button>
      </div>
      <p class="tiny muted" style="margin-top:6px">Simula un ataque PvE contra tu estación usando escudos, protocolos, flota y reducción de daño actuales (GDD 10.4–10.6).</p>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>🏴 Objetivos hostiles</h2><span class="tag">${targets.length} descubierto${targets.length === 1 ? '' : 's'}</span></div>
      <div class="target-list">${targetCards}</div>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>🏗️ Astillero</h2><span class="tag">${shipyardLevel > 0 ? `Nivel ${shipyardLevel}` : 'Sin construir'}</span></div>
      ${shipyardLevel < 1 ? `<p class="block-reason" style="margin-bottom:8px">⚠ Construye el Astillero en el Hangar para fabricar naves.</p>` : ''}
      <div class="ship-build-list">${shipBuildRows}</div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Vista: Registro                                                     */
/* ------------------------------------------------------------------ */

function renderLog() {
  const owned = Object.values(state.sectors).filter((s) => s.owner === 'player').length;
  const stats = [
    { label: 'Victorias', value: state.stats.battlesWon, color: 'var(--green)' },
    { label: 'Derrotas', value: state.stats.battlesLost, color: 'var(--red)' },
    { label: 'Piratas vencidos', value: state.stats.piratesDefeated, color: 'var(--amber)' },
    { label: 'Puntos de victoria', value: num(state.stats.victoryPoints, 1), color: 'var(--amber)' },
    { label: 'Sectores propios', value: owned, color: 'var(--teal)' },
    { label: 'Rutas activas', value: `${E.getActiveRoutesCount(state)}/${E.getRouteLimit(state)}`, color: 'var(--cyan)' },
  ]
    .map(
      (s) =>
        `<div class="stat-box"><div class="stat-label">${s.label}</div><div class="stat-value" style="color:${s.color}">${s.value}</div></div>`,
    )
    .join('');

  const producedChips = CAPPED_RESOURCES.map(
    (res) =>
      `<span class="cost-chip" title="${esc(resName(res))}">${icon(res)} ${fmtInt(state.stats.totalProduced[res] || 0)}</span>`,
  ).join('');

  const logs = [...state.log].reverse();
  const logHtml = logs.length
    ? logs
        .slice(0, 70)
        .map(
          (entry) =>
            `<div class="log-item ${esc(entry.type)}"><span class="log-time">${clockTime(entry.t)}</span><span>${esc(entry.text)}</span></div>`,
        )
        .join('')
    : '<p class="small muted">Sin actividad registrada.</p>';

  return `
    <div class="panel">
      <div class="panel-title"><h2>📊 Resumen de la estación</h2><span class="tag">${esc(state.meta.stationName)}</span></div>
      <div class="stats-grid">${stats}</div>
    </div>
    <div class="panel">
      <div class="panel-title"><h2>📦 Producción histórica</h2><span class="tag">Total acumulado</span></div>
      <div class="cost-line" style="gap:5px">${producedChips}</div>
      <p class="tiny muted" style="margin-top:7px">Incluye producción de edificios y rutas. La producción se detiene cuando el almacén de un recurso llega a su capacidad.</p>
    </div>
    <div class="panel">
      <div class="panel-title"><h2>📋 Informe de ausencia</h2><span class="tag">GDD 16.6</span></div>
      <p class="small muted" style="margin-bottom:8px">El informe se muestra automáticamente al volver tras más de 60 s fuera. También puedes consultar el último aquí.</p>
      <button class="btn sm primary" data-action="show-last-report" ${state.lastReport ? '' : 'disabled'}>Ver último informe de ausencia</button>
    </div>
    <div class="panel">
      <div class="panel-title"><h2>📜 Registro de eventos</h2><span class="tag">${logs.length} entradas</span></div>
      <div class="log-list">${logHtml}</div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Vista: Más                                                          */
/* ------------------------------------------------------------------ */

function renderMore() {
  const now = Date.now();
  const prices = E.getMarketPrices(state, now);
  const cap = E.getCapacity(state);
  const vacation = state.vacation;
  const activeVacation = E.isVacationActive(state, now);
  const scheduled = !activeVacation && vacation.activateAt > 0;
  const faction = FACTIONS[state.faction];

  const marketRows = Object.keys(MARKET_BASE_PRICES)
    .map((res) => {
      const p = prices[res];
      const delta = Math.round((p.factor - 1) * 100);
      const have = state.resources[res] || 0;
      const canSell1 = have >= 1;
      const canSell10 = have >= 10;
      const canBuy1 = (state.resources.credits || 0) + 1e-9 >= p.buy && have + 1 <= cap + 1e-9;
      const canBuy10 = (state.resources.credits || 0) + 1e-9 >= p.buy * 10 && have + 10 <= cap + 1e-9;
      return `<div class="market-row">
        <div class="market-info">
          <div class="market-name">${icon(res)} ${esc(resName(res))} <span class="tiny muted">· tienes ${fmtInt(have)}</span></div>
          <div class="market-prices">
            <span>Compra <strong>${p.buy.toFixed(2)}</strong> 🪙</span>
            <span>Venta <strong>${p.sell.toFixed(2)}</strong> 🪙</span>
            <span class="${delta >= 0 ? 'good' : 'danger'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs base</span>
          </div>
        </div>
        <div class="market-actions">
          <button class="btn xs ghost" data-action="sell" data-res="${res}" data-qty="1" ${canSell1 ? '' : 'disabled'}>Vender 1</button>
          <button class="btn xs ghost" data-action="sell" data-res="${res}" data-qty="10" ${canSell10 ? '' : 'disabled'}>Vender 10</button>
          <button class="btn xs primary" data-action="buy" data-res="${res}" data-qty="1" ${canBuy1 ? '' : 'disabled'}>Comprar 1</button>
          <button class="btn xs primary" data-action="buy" data-res="${res}" data-qty="10" ${canBuy10 ? '' : 'disabled'}>Comprar 10</button>
        </div>
      </div>`;
    })
    .join('');

  let vacationHtml = '';
  if (activeVacation) {
    vacationHtml = `<p class="small">🏖️ <strong>Modo vacaciones activo</strong> · producción al 50% · termina en <span class="timer" data-finish="${vacation.until}">${E.formatDuration(vacation.until - now)}</span></p>`;
  } else if (scheduled) {
    vacationHtml = `<p class="small">⏳ <strong>Modo vacaciones programado</strong> (7 días) · se activa en <span class="timer" data-finish="${vacation.activateAt}">${E.formatDuration(vacation.activateAt - now)}</span> (aviso de 12 h).</p>
      <button class="btn sm ghost" style="margin-top:8px" data-action="cancel-vacation">Cancelar programación</button>`;
  } else {
    vacationHtml = `<p class="small muted" style="margin-bottom:8px">Activa hasta 14 días de ausencia protegida: 12 h de aviso y producción reducida al 50% mientras esté activo. No sustituye al escudo, pero evita perder ritmo.</p>
      <button class="btn sm primary" data-action="schedule-vacation">🏖️ Programar 7 días de vacaciones</button>`;
  }

  return `
    <div class="panel">
      <div class="panel-title"><h2>⚖️ Mercado regional</h2><span class="tag">🪙 ${num(state.resources.credits, 2)} créditos</span></div>
      <p class="small muted" style="margin-bottom:8px">Precios dinámicos ±30 % según oferta y demanda (hash determinista por hora UTC), comisión del 5 %. Próxima actualización en <span class="timer" data-market-reset>${E.formatDuration(HOUR_MS - (now % HOUR_MS))}</span>. Capacidad por recurso: ${fmtInt(cap)}.</p>
      <div class="market-list">${marketRows}</div>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>🏖️ Modo vacaciones</h2><span class="tag">${activeVacation ? 'Activo' : scheduled ? 'Programado' : 'Inactivo'}</span></div>
      ${vacationHtml}
    </div>

    <div class="panel">
      <div class="panel-title"><h2>⏳ Cristales de Tiempo y aceleración</h2><span class="tag">Tope diario ${fmtInt(F.DAILY_SPEEDUP_CAP_MINUTES)} min</span></div>
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr)">
        <div class="stat-box"><div class="stat-label">Cristales</div><div class="stat-value" style="color:var(--pink)">${fmtInt(state.resources.timeCrystals)}</div></div>
        <div class="stat-box"><div class="stat-label">Aceleraciones hoy</div><div class="stat-value">${state.speedups.purchases}</div></div>
        <div class="stat-box"><div class="stat-label">Minutos acelerados</div><div class="stat-value">${Math.round(state.speedups.minutesAccelerated)} / ${F.DAILY_SPEEDUP_CAP_MINUTES}</div></div>
      </div>
      <p class="tiny muted" style="margin-top:7px">Coste = ⌈min restantes / 6⌉ × (1 + 0,15 × compras de hoy), en Cristales de Tiempo (A.11). Acelera mejoras, investigación, naves, fabricación y el aviso de vacaciones.</p>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>${faction.icon} Facción</h2><span class="tag">${esc(faction.style)}</span></div>
      <p class="small"><strong>${esc(faction.name)}</strong> · ${esc(faction.bonusText)}.</p>
      <p class="tiny muted" style="margin-top:4px">La facción se elige al comenzar y otorga una bonificación pasiva ligera (máximo 5 %, GDD 5.3).</p>
    </div>

    <div class="panel">
      <div class="panel-title"><h2>🧪 Herramientas de prototipo</h2><span class="tag">Modo demo</span></div>
      <p class="small muted" style="margin-bottom:8px">La partida se guarda en este navegador (localStorage) y el tiempo offline se resuelve al volver. Para probar la mecánica asíncrona sin esperar, avanza el reloj simulado:</p>
      <div class="time-warp-grid">
        <button class="btn sm ghost" data-action="time-warp" data-hours="1">+1 hora</button>
        <button class="btn sm ghost" data-action="time-warp" data-hours="6">+6 horas</button>
        <button class="btn sm ghost" data-action="time-warp" data-hours="24">+24 horas</button>
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn sm primary" data-action="save-now">💾 Guardar ahora</button>
      </div>
      <div class="info-list" style="margin-top:10px">
        <p><strong>Incluido:</strong> 4 áreas y 10 edificios, economía y producción acumulada, cola de eventos con aceleración, mapa de 15 sectores con niebla, rutas, control por 24 h, influencia, investigación (4 nodos), fabricación, astillero con 6 naves, combate asíncrono en 3 rondas con simulador previo, saqueos, escudo de novato/táctico/post-derrota, protocolos, modo vacaciones, mercado dinámico e informe de ausencia.</p>
        <p><strong>Simplificado en el prototipo:</strong> alianzas, tratados, Senado, guerra de alianzas, chat, misiones diarias, pase de temporada y backend real (la lógica es determinista y está separada en <code>src/core/</code> para portarla a un servidor autoritativo).</p>
      </div>
    </div>

    <div class="panel danger-zone">
      <div class="panel-title"><h2>♻️ Reiniciar</h2></div>
      <p class="small muted" style="margin-bottom:8px">Borra la partida guardada en este dispositivo y vuelve al selector de facción.</p>
      <button class="btn sm danger" data-action="reset-game">Reiniciar partida</button>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Modales                                                             */
/* ------------------------------------------------------------------ */

function renderModal() {
  if (!ui.modal) {
    REFS.modal.innerHTML = '';
    return;
  }
  let html = '';
  if (ui.modal.type === 'onboarding') {
    const cards = Object.values(FACTIONS)
      .map(
        (f) => `<button class="faction-card ${ui.pendingFaction === f.id ? 'selected' : ''}" style="--faction-color:${f.color}" data-action="onboard-faction" data-faction="${f.id}">
          <div class="faction-ico">${f.icon}</div>
          <div class="faction-name">${esc(f.name)}</div>
          <div class="faction-bonus">${esc(f.bonusText)}</div>
        </button>`,
      )
      .join('');
    html = `<div class="modal-backdrop">
      <div class="modal cyan" role="dialog" aria-modal="true" aria-label="Bienvenida">
        <h2>🚀 Bienvenido a la Franja Cero</h2>
        <p class="modal-sub">Tras el Colapso del Cinturón heredas una estación semiabandonada. Elige el nombre de tu estación y tu facción: cada una otorga una bonificación pasiva ligera (5 %).</p>
        <label class="small muted" for="onboard-name" style="display:block;margin-bottom:4px">Nombre de la estación</label>
        <input class="onboard-name" id="onboard-name" maxlength="28" placeholder="Estación Génesis" value="${esc(ui.pendingStationName)}" autocomplete="off" />
        <div class="small muted" style="margin-bottom:6px">Facción</div>
        <div class="faction-grid">${cards}</div>
        <div class="modal-actions">
          <button class="btn primary block" data-action="onboard-start">Comenzar partida</button>
        </div>
        <p class="tiny muted" style="margin-top:9px">Prototipo basado en el GDD v1.0 · sesión de 3–5 minutos · progreso asíncrono persistente.</p>
      </div>
    </div>`;
  } else if (ui.modal.type === 'report') {
    const report = ui.modal.report;
    const producedEntries = Object.entries(report.produced || {}).filter(([, v]) => v > 0.0001);
    const events = report.events || [];
    const battles = report.battles || [];
    const lootEntries = Object.entries(report.loot || {}).filter(([, v]) => v > 0);
    const producedHtml = producedEntries.length
      ? producedEntries.map(([res, v]) => `<span class="cost-chip">${icon(res)} +${res === 'victory' ? num(v, 1) : fmtInt(v)} ${res === 'victory' ? 'PV' : esc(RESOURCES[res]?.short || res)}</span>`).join('')
      : '<span class="small muted">Sin producción acumulada.</span>';
    const eventsHtml = events.length
      ? events.slice(-8).map((e) => `<div class="round-row"><span>${esc(e.text)}</span></div>`).join('')
      : '<span class="small muted">Sin tareas completadas.</span>';
    const battlesHtml = battles.length
      ? battles
          .slice(-4)
          .map((b) => {
            if (b.blockedByShield) return `<div class="round-row"><span>🛡️ Ataque pirata bloqueado por escudo</span></div>`;
            if (b.kind === 'sector') return `<div class="round-row"><span>${b.winner === 'attacker' ? '💥' : '☠️'} ${esc(b.name || 'Sector')}: ${b.winner === 'attacker' ? 'victoria' : 'derrota'}</span></div>`;
            return `<div class="round-row"><span>${b.winner === 'defender' ? '🛡️ Ataque pirata repelido' : '☠️ Estación saqueada por piratas'}</span></div>`;
          })
          .join('')
      : '<span class="small muted">Sin combates.</span>';
    const lootHtml = lootEntries.length ? `<div class="modal-section"><h3>Botín / saqueo</h3><div class="loot-list">${lootEntries.map(([res, v]) => `<span class="cost-chip">${icon(res)} ${fmtInt(v)}</span>`).join('')}</div></div>` : '';
    html = `<div class="modal-backdrop">
      <div class="modal cyan" role="dialog" aria-modal="true" aria-label="Informe de ausencia">
        <h2>📋 Informe de ausencia</h2>
        <p class="modal-sub">Mientras no estabas (${E.formatDuration(report.elapsedMs)}), en ${esc(state.meta.stationName)} ha ocurrido esto:</p>
        <div class="modal-section"><h3>📦 Recursos producidos</h3><div class="loot-list">${producedHtml}</div></div>
        <div class="modal-section"><h3>🛠️ Tareas completadas</h3>${eventsHtml}</div>
        <div class="modal-section"><h3>⚔️ Combates</h3>${battlesHtml}</div>
        ${lootHtml}
        <div class="modal-actions"><button class="btn primary" data-action="close-modal">Continuar</button></div>
      </div>
    </div>`;
  } else if (ui.modal.type === 'battle-sector') {
    const { result } = ui.modal;
    const r = result.result;
    const won = result.captured;
    const node = MAP_NODE_BY_ID[result.nodeId];
    const roundsHtml = r.rounds
      .map(
        (round) =>
          `<div class="round-row"><span>Ronda ${round.round}</span><span>💥 Infligido ${fmtInt(round.damageToDefender)} · 🛡️ Recibido ${fmtInt(round.damageToAttacker)}</span></div>`,
      )
      .join('');
    html = `<div class="modal-backdrop">
      <div class="modal ${won ? 'good' : 'danger'}" role="dialog" aria-modal="true" aria-label="Resultado de batalla">
        <h2>${won ? '💥 ¡Victoria! Sector capturado' : '☠️ Derrota'}</h2>
        <p class="modal-sub">${esc(node?.name || result.nodeId)} · ${won ? (result.routeActivated ? 'El sector pasa a tu territorio y su ruta comercial queda activa.' : 'El sector pasa a tu territorio, pero no tienes muelle libre para su ruta.') : 'La guarnición enemiga resiste; sus bajas son permanentes.'}</p>
        <div class="modal-section">
          <h3>Flotas</h3>
          <div class="round-row"><span>Tu flota</span><span>${fmtInt(r.attackerValueStart)} → <strong>${fmtInt(r.attackerValueRemaining)}</strong> valor</span></div>
          <div class="round-row"><span>Guarnición</span><span>${fmtInt(r.defenderValueStart)} → <strong>${fmtInt(r.defenderValueRemaining)}</strong> valor</span></div>
          <div class="round-row"><span>Bajas propias</span><span>${esc(fleetSummary(r.attackerLosses).join(' · ') || 'ninguna')}</span></div>
          <div class="round-row"><span>Bajas enemigas</span><span>${esc(fleetSummary(r.defenderLosses).join(' · ') || 'ninguna')}</span></div>
        </div>
        <div class="modal-section"><h3>Rondas de combate</h3>${roundsHtml}</div>
        ${
          won
            ? `<div class="modal-section"><h3>🎁 Botín obtenido</h3><div class="loot-list">${rewardChips(result.loot)}</div></div>`
            : ''
        }
        <div class="modal-actions"><button class="btn primary" data-action="close-modal">Continuar</button></div>
      </div>
    </div>`;
  } else if (ui.modal.type === 'raid') {
    const { result } = ui.modal;
    let title = '🛡️ Ataque pirata repelido';
    let tone = 'good';
    let sub = 'Tu flota y tus defensas han resistido el ataque.';
    if (result.blockedByShield) {
      title = '🛡️ Ataque bloqueado por el escudo';
      tone = 'cyan';
      sub = result.protocolActivated
        ? 'El Protocolo Escudo activó automáticamente un escudo táctico de 8 h y bloqueó el ataque.'
        : `El ${shieldLabel(result.shieldType)} bloqueó el ataque sin pérdidas.`;
    } else if (result.defeated) {
      title = '🚨 ¡Alerta roja! Estación saqueada';
      tone = 'danger';
      sub = 'Los piratas superaron tu defensa y saquearon parte de tus recursos no protegidos. Se ha activado el escudo post-derrota de 6 h.';
    }
    const battle = result.result;
    const content = battle
      ? `<div class="modal-section">
          <h3>Flotas</h3>
          <div class="round-row"><span>Piratas</span><span>${esc(fleetSummary(result.raidFleet).join(' · '))}</span></div>
          <div class="round-row"><span>Tu defensa</span><span>${esc(fleetSummary(result.defenseFleet).join(' · '))}</span></div>
          <div class="round-row"><span>Valor restante</span><span>Piratas ${fmtInt(battle.attackerValueRemaining)} · Tú ${fmtInt(battle.defenderValueRemaining)}</span></div>
          <div class="round-row"><span>Bajas propias</span><span>${esc(fleetSummary(battle.defenderLosses).join(' · ') || 'ninguna')}</span></div>
          <div class="round-row"><span>Reducción de daño</span><span>${Math.round((result.defenseReduction || 0) * 100)}%${result.protection != null ? ` · protección de recursos ${Math.round(result.protection * 100)}%` : ''}</span></div>
        </div>
        <div class="modal-section"><h3>Rondas</h3>${battle.rounds
          .map(
            (round) =>
              `<div class="round-row"><span>Ronda ${round.round}</span><span>💥 Infligido ${fmtInt(round.damageToAttacker)} · 🛡️ Recibido ${fmtInt(round.damageToDefender)}</span></div>`,
          )
          .join('')}</div>`
      : '';
    const lootHtml = Object.keys(result.loot || {}).length
      ? `<div class="modal-section"><h3>Recursos saqueados</h3><div class="loot-list">${rewardChips(result.loot)}</div></div>`
      : '';
    html = `<div class="modal-backdrop">
      <div class="modal ${tone}" role="dialog" aria-modal="true" aria-label="Ataque pirata">
        <h2>${title}</h2>
        <p class="modal-sub">${esc(sub)}</p>
        ${content}
        ${lootHtml}
        <div class="modal-actions"><button class="btn primary" data-action="close-modal">Cerrar</button></div>
      </div>
    </div>`;
  } else if (ui.modal.type === 'confirm-reset') {
    html = `<div class="modal-backdrop">
      <div class="modal danger" role="dialog" aria-modal="true" aria-label="Confirmar reinicio">
        <h2>♻️ ¿Reiniciar la partida?</h2>
        <p class="modal-sub">Se borrará todo el progreso guardado en este dispositivo: estación, recursos, flota, mapa, investigación y registro. Esta acción no se puede deshacer.</p>
        <div class="modal-actions">
          <button class="btn ghost" data-action="close-modal">Cancelar</button>
          <button class="btn danger" data-action="confirm-reset">Reiniciar</button>
        </div>
      </div>
    </div>`;
  }
  REFS.modal.innerHTML = html;
}

/* ------------------------------------------------------------------ */
/* Arranque                                                           */
/* ------------------------------------------------------------------ */

function init() {
  const now = Date.now();
  const saved = loadGame(localStorage, now);
  if (saved) {
    state = saved;
    const awayMs = Math.max(0, now - state.lastSeen);
    E.advanceTime(state, now);
    const report = E.consumeReport(state, now);
    if (awayMs > 60000) ui.modal = { type: 'report', report };
  } else {
    state = E.createNewGame({ now });
    ui.pendingFaction = state.faction;
    ui.modal = { type: 'onboarding' };
  }
  if (!state.meta.onboarded && !ui.modal) {
    ui.pendingFaction = state.faction;
    ui.modal = { type: 'onboarding' };
  }
  saveGame(state, localStorage);
  render();
  setInterval(liveTick, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });
  window.addEventListener('beforeunload', persist);
}

init();
