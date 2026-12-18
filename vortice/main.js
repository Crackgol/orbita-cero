/**
 * VÓRTICE-7: Descenso al Cono — bucle jugable (Three.js + reglas de core.js).
 * El estado de partida es el de core.js; aquí solo se orquestan entrada, cámara,
 * escena, IA de enemigos/jefes, misiones, aparición y HUD.
 */
import * as THREE from 'three';
import * as core from './core.js';
import * as S from './scene.js';
import { createUI } from './ui.js';

const TAU = Math.PI * 2;
const canvas = document.getElementById('scene');
const stage = S.createStage(canvas);
const { scene, camera } = stage;

const raycaster = new THREE.Raycaster();
raycaster.far = 46;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/* -------------------------------------------------------------------------- */
/* Estado global                                                               */
/* -------------------------------------------------------------------------- */
let state = null;          // estado serializable de core.js
let world = null;          // mundo del piso (o escenario de título)
let titleWorld = null;
let mode = 'title';        // title | play | pause | dead | victory
let inBoss = false;
let inSafe = true;
let muted = false;
let hintUntil = 0;
let autosaveAt = 0;
let grab = null;           // { enemy, until, nextTick, presses }
let medkitHeal = null;     // canalización de botiquín (2 s)
let invulnUntil = 0;
let titleT = 0;

const G = {
  enemies: [], boss: null, projectiles: [], pools: [], pickups: [], objects: [],
  grenades: [], fx: [], beams: [], tentacles: [], spawnWarned: {},
};
const player = {
  pos: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  bob: 0,
  dodgeUntil: -1, dodgeReadyAt: 0, dodgeDir: new THREE.Vector3(),
  shake: 0,
};
let playerRig = null;      // { model, fpShield, modelShield }
const input = {
  keys: new Set(), fire: false, shield: false, touchFire: false, touchShield: false,
  joy: { x: 0, y: 0, active: false }, dragLook: false, dragging: false, wantLock: false,
};
const titleSel = { difficulty: 'normal', camera: '1p' };
let fxLight = null;
let shieldBlockT = 0;

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                  */
/* -------------------------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const fwdOf = (yaw, out = _v1) => out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
const rightOf = (yaw, out = _v2) => out.set(Math.cos(yaw), 0, -Math.sin(yaw));
const arenaRadius = (def) => Math.round(def.radius * 0.5);

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Audio sintetizado (WebAudio, sin archivos)                                  */
/* -------------------------------------------------------------------------- */
let audioCtx = null;
function audio() {
  if (muted) return null;
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function tone(freq, dur, type = 'sine', gain = 0.05, sweep = null, delay = 0) {
  const ctx = audio();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweep) osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweep), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain = 0.08, freq = 900, delay = 0) {
  const ctx = audio();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t0);
  f.frequency.exponentialRampToValueAtTime(120, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t0);
}
const sfx = {
  shot: () => tone(1250, 0.07, 'square', 0.035, 240),
  empty: () => tone(180, 0.05, 'square', 0.03),
  hit: () => tone(520, 0.045, 'triangle', 0.045, 260),
  weak: () => { tone(880, 0.06, 'triangle', 0.05, 1320); tone(1320, 0.08, 'sine', 0.04, 1760, 0.03); },
  kill: () => tone(320, 0.16, 'sawtooth', 0.045, 80),
  boom: () => { noise(0.5, 0.16, 1100); tone(90, 0.45, 'sine', 0.14, 32); },
  pickup: () => { tone(660, 0.07, 'sine', 0.045); tone(990, 0.1, 'sine', 0.045, null, 0.06); },
  shieldHit: () => { tone(240, 0.14, 'triangle', 0.07, 160); noise(0.08, 0.04, 1800); },
  parry: () => { tone(1400, 0.12, 'square', 0.045, 2100); tone(700, 0.18, 'triangle', 0.05, 420, 0.03); },
  shieldBreak: () => { noise(0.3, 0.12, 2200); tone(200, 0.35, 'sawtooth', 0.06, 60); },
  hurt: () => { tone(170, 0.18, 'sawtooth', 0.07, 70); noise(0.12, 0.05, 600); },
  death: () => { tone(220, 1.1, 'sawtooth', 0.09, 36); noise(0.8, 0.1, 500); },
  roar: () => { tone(95, 0.9, 'sawtooth', 0.11, 48); noise(0.8, 0.08, 380); tone(140, 0.6, 'square', 0.04, 70, 0.1); },
  growl: () => tone(130, 0.3, 'sawtooth', 0.05, 70),
  reload: () => { tone(500, 0.05, 'square', 0.03, 800); tone(760, 0.06, 'square', 0.03, 420, 0.16); },
  blocked: () => tone(240, 0.2, 'square', 0.03, 110),
  heal: () => { tone(520, 0.25, 'sine', 0.05, 880); },
  gate: () => { tone(330, 0.3, 'triangle', 0.06, 660); tone(660, 0.5, 'triangle', 0.05, 990, 0.25); },
  elevator: () => { tone(440, 0.25, 'sine', 0.06); tone(660, 0.25, 'sine', 0.06, null, 0.2); tone(880, 0.5, 'sine', 0.06, null, 0.4); },
  warn: () => { tone(760, 0.12, 'square', 0.035, 620); tone(760, 0.12, 'square', 0.035, 620, 0.18); },
  press: () => tone(420, 0.05, 'triangle', 0.04),
  gateDeny: () => tone(160, 0.18, 'square', 0.04, 120),
  dodge: () => noise(0.18, 0.06, 1500),
};

/* -------------------------------------------------------------------------- */
/* Fábrica de la UI (los manejadores se resuelven por funciones declaradas)    */
/* -------------------------------------------------------------------------- */
const ui = createUI({
  onOverlayAction(act, data, ctx) {
    if (act === 'pick') {
      if (data.group === 'difficulty') titleSel.difficulty = data.value;
      if (data.group === 'camera') titleSel.camera = data.value;
      ui.pick(data.group, data.value);
    } else if (act === 'start') startNewRun(titleSel.difficulty, titleSel.camera);
    else if (act === 'continue') continueRun();
    else if (act === 'help') {
      const from = ui.overlayKind === 'help' ? (ui._helpFrom || 'start') : ui.overlayKind === 'pause' ? 'pause' : 'start';
      ui._helpFrom = from;
      ui.showOverlay('help', { backLabel: from === 'pause' ? 'Volver al banco' : 'Volver' });
    } else if (act === 'back') {
      if (ui._helpFrom === 'pause') showPause();
      else showStartMenu();
    } else if (act === 'resume') resumeGame();
    else if (act === 'upgrade') doUpgrade(data.line);
    else if (act === 'toggle-camera') { toggleCamera(); showPause(); }
    else if (act === 'toggle-sound') { muted = !muted; showPause(); }
    else if (act === 'quit') quitToTitle();
    else if (act === 'confirm-reset') ui.showOverlay('confirm-reset');
    else if (act === 'confirm-reset-yes') startNewRun(state?.difficulty || 'normal', state?.camera || '1p');
    else if (act === 'confirm-reset-no') { if (mode === 'pause') showPause(); else ui.hideOverlay(); }
    else if (act === 'respawn') respawnPlayer(false);
    else if (act === 'respawn-assist') respawnPlayer(true);
    else if (act === 'new-run') startNewRun(state?.difficulty || 'normal', state?.camera || '1p');
  },
});

/* -------------------------------------------------------------------------- */
/* Flujo de partida                                                            */
/* -------------------------------------------------------------------------- */
function saveInfo() {
  const saved = core.loadRun(localStorage);
  return saved ? { floor: saved.floor, difficulty: saved.difficulty } : null;
}

function showStartMenu() {
  mode = 'title';
  if (!titleWorld) buildTitleWorld();
  input.fire = false; input.shield = false;
  document.body.classList.remove('playing');
  ui.showOverlay('start', { hasSave: !!saveInfo(), saveInfo: saveInfo(), difficulty: titleSel.difficulty, camera: titleSel.camera });
}

function buildTitleWorld() {
  if (world) { scene.remove(world.group); disposeTree(world.group); world = null; }
  if (titleWorld) { scene.remove(titleWorld.group); disposeTree(titleWorld.group); titleWorld = null; }
  titleWorld = S.buildWorld(core.floorDef(1), 70);
  scene.add(titleWorld.group);
  world = titleWorld;
  scene.fog = new THREE.FogExp2(core.floorDef(1).fog, 0.0125);
  scene.background = new THREE.Color(core.floorDef(1).fog);
}

function ensureRig() {
  if (playerRig) return;
  const model = S.makePlayer();
  scene.add(model.group);
  const spare = S.makePlayer();
  const fpShield = spare.shield;
  fpShield.visible = false;
  scene.add(fpShield);
  const fpGun = spare.gun;
  fpGun.visible = false;
  // La pistola en primera persona usa el mismo modelo, con brillo atenuado para no deslumbrar
  fpGun.traverse((o) => {
    if (o.isMesh && o.material && o.material.emissiveIntensity > 0.5) o.material.emissiveIntensity = 0.55;
  });
  fpGun.position.set(0.32, -0.33, -0.7);
  fpGun.scale.setScalar(0.82);
  camera.add(fpGun);
  playerRig = { model, fpShield, fpGun, fpKick: 0 };
  fxLight = new THREE.PointLight(0x9fe8ff, 0, 30, 1.6);
  scene.add(fxLight);
  // Pool de haces láser
  for (let i = 0; i < 14; i++) {
    const line = S.makeBeam(0x7df0ff);
    scene.add(line);
    G.beams.push({ line, ttl: 0 });
  }
  scene.add(model.group);
}

function startNewRun(difficulty, cam) {
  clearTransient();
  state = core.createRun({ difficulty, camera: cam });
  core.clearRun(localStorage);
  ensureRig();
  loadFloor(1, { intro: true });
  mode = 'play';
  ui.hideOverlay();
  ui._helpFrom = null;
  document.body.classList.add('playing');
  hintUntil = performance.now() + 9000;
  hintShown = true;
  ui.setHint(true);
  saveGame();
  requestLock();
  ui.toast('Piso 1 · Puerta de servicio. Sigue la baliza ámbar para reparar los paneles.', 'info', 4200);
}

function continueRun() {
  const saved = core.loadRun(localStorage);
  if (!saved) { ui.toast('No hay partida guardada válida', 'warn'); showStartMenu(); return; }
  clearTransient();
  state = saved;
  if (state.player.hp <= 0) core.respawn(state);
  state.bossFight = false;
  ensureRig();
  loadFloor(state.floor, { intro: true, resumed: true });
  mode = 'play';
  ui.hideOverlay();
  ui._helpFrom = null;
  document.body.classList.add('playing');
  hintUntil = performance.now() + 7000;
  hintShown = true;
  ui.setHint(true);
  requestLock();
  ui.toast(`Descenso reanudado · piso ${state.floor}`, 'good');
}

function quitToTitle() {
  if (state && mode === 'play') saveGame();
  clearTransient();
  exitLock();
  titleWorld = null;
  ensureRig();
  playerRig.model.group.visible = false;
  playerRig.fpShield.visible = false;
  if (playerRig.fpGun) playerRig.fpGun.visible = false;
  ui.setInteract(null);
  buildTitleWorld();
  showStartMenu();
}

function showPause() {
  if (!state) return;
  mode = 'pause';
  saveGame();
  input.fire = false; input.shield = false; input.touchFire = false; input.touchShield = false;
  input.keys.clear();
  if (state.player.shield.raised) core.raiseShield(state, false);
  exitLock();
  ui.showOverlay('pause', { state, inSafe, floorName: core.floorDef(state.floor).name, muted });
}

function resumeGame() {
  if (!state || mode !== 'pause') return;
  mode = 'play';
  ui.hideOverlay();
  ui._helpFrom = null;
  lastFrame = performance.now();
  requestLock();
}

function togglePause() {
  if (mode === 'play') showPause();
  else if (mode === 'pause' && ui.overlayKind === 'pause') resumeGame();
}

function requestLock() {
  if (matchMedia('(pointer: coarse)').matches) return;
  if (document.pointerLockElement === canvas) return;
  input.wantLock = true;
  try {
    const p = canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => { input.wantLock = false; });
  } catch { input.wantLock = false; }
}
function exitLock() {
  input.wantLock = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
}

function saveGame() {
  if (!state || mode === 'dead' || mode === 'title' || mode === 'victory') return;
  core.saveRun(localStorage, state);
}

function doUpgrade(line) {
  if (!state) return;
  if (!inSafe) { ui.toast('Vuelve al cuarto seguro (zona verde) para mejorar', 'warn'); return; }
  const r = core.buyUpgrade(state, line);
  if (!r.ok) { ui.toast(r.reason || 'No puedes mejorar ahora', 'warn'); sfx.gateDeny(); }
  else {
    sfx.heal();
    ui.toast(`${core.UPGRADE_LABELS[line]} → nivel ${r.level} (${r.cost} ⚙)`, 'good');
    saveGame();
  }
  if (mode === 'pause') showPause();
}

/* -------------------------------------------------------------------------- */
/* Carga de piso                                                               */
/* -------------------------------------------------------------------------- */
function clearTransient() {
  if (world && world !== titleWorld) {
    // objetos de juego añadidos directamente a la escena
  }
  for (const e of G.enemies) { scene.remove(e.group); disposeTree(e.group); }
  G.enemies.length = 0;
  if (G.boss) { scene.remove(G.boss.refs.group); disposeTree(G.boss.refs.group); G.boss = null; }
  for (const p of G.projectiles) { scene.remove(p.mesh); disposeTree(p.mesh); }
  G.projectiles.length = 0;
  for (const p of G.pools) { scene.remove(p.mesh); disposeTree(p.mesh); }
  G.pools.length = 0;
  for (const p of G.pickups) { scene.remove(p.group); disposeTree(p.group); }
  G.pickups.length = 0;
  for (const o of G.objects) { scene.remove(o.group); disposeTree(o.group); }
  G.objects.length = 0;
  for (const g of G.grenades) { scene.remove(g.mesh); disposeTree(g.mesh); }
  G.grenades.length = 0;
  for (const f of G.fx) { scene.remove(f.mesh); disposeTree(f.mesh); }
  G.fx.length = 0;
  for (const b of G.beams) { b.ttl = 0; b.line.visible = false; }
  for (const t of G.tentacles || []) { scene.remove(t.group); disposeTree(t.group); }
  G.tentacles = [];
  grab = null; inBoss = false; medkitHeal = null;
  holdTarget = null; holdT = 0;
  ui.setInteract(null);
  _v3.set(0, 0, 0);
}

function loadFloor(n, { intro = false, resumed = false } = {}) {
  const def = core.floorDef(n);
  const R = arenaRadius(def);
  if (world) { scene.remove(world.group); disposeTree(world.group); world = null; }
  if (titleWorld) { scene.remove(titleWorld.group); disposeTree(titleWorld.group); titleWorld = null; }
  world = S.buildWorld(def, R);
  scene.add(world.group);
  scene.fog = new THREE.FogExp2(def.fog, Math.min(0.03, 0.9 / R));
  scene.background = new THREE.Color(def.fog);
  stage.bloomPass.strength = 0.52;

  // Jugador en el cuarto seguro, mirando al centro
  player.pos.set(0, 0, R - Math.min(9.5, R * 0.27));
  player.yaw = 0; player.pitch = 0;
  player.dodgeUntil = -1; player.dodgeReadyAt = 0;
  playerRig.model.group.visible = true;
  state.bossFight = false;
  state.bossDefeated = !!state.bossDefeated;
  state.arenaOpen = !!state.arenaOpen;
  state.elevatorActive = !!state.elevatorActive;
  G.spawnWarned = {};

  buildFloorObjects(def, R);
  world.setElevator(state.elevatorActive);
  world.setGate(state.arenaOpen && !state.bossDefeated);

  if (state.spawner) { state.spawner.alive = { spiders: 0, pinzatentos: 0 }; state.spawner.paused = true; }
  invulnUntil = state.time + 1.2;
  core.pushLog(state, `Entras al piso ${n}: ${def.name}${resumed ? ' (partida recuperada)' : ''}`, 'floor');
  if (!resumed) saveGame();
  if (intro) {
    ui.toast(`PISO ${n} · ${def.name} — ${def.env}`, 'info', 3600);
  }
  autosaveAt = state.time + 5;
  lastFrame = performance.now();
}

/* -------------------------------------------------------------------------- */
/* Entrada                                                                     */
/* -------------------------------------------------------------------------- */
function isCoarse() { return matchMedia('(pointer: coarse)').matches; }

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
  if (ui.overlayKind) {
    if (code === 'Escape') {
      const k = ui.overlayKind;
      if (k === 'pause') resumeGame();
      else if (k === 'help') { if (ui._helpFrom === 'pause') showPause(); else showStartMenu(); }
      else if (k === 'confirm-reset') showPause();
    }
    return;
  }
  if (mode !== 'play') return;
  if (e.repeat) { input.keys.add(code); return; }
  input.keys.add(code);
  if (code === 'KeyE') onInteractPress();
  else if (code === 'KeyG') throwGrenadeAction();
  else if (code === 'KeyR') reloadAction();
  else if (code === 'KeyH' || code === 'KeyQ') medkitAction();
  else if (code === 'KeyC') toggleCamera();
  else if (code === 'Space') dodgeAction();
  else if (code === 'Escape') showPause();
});
window.addEventListener('keyup', (e) => input.keys.delete(e.code));
window.addEventListener('blur', () => { input.keys.clear(); input.fire = false; input.shield = false; input.dragLook = false; });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (mode !== 'play' || ui.overlayKind) return;
  audio();
  if (e.button === 0) {
    input.fire = true;
    input.dragging = true;
    if (document.pointerLockElement !== canvas && !isCoarse() && !input.lockFailed) {
      requestLock();
      input.dragLook = true;
    }
  } else if (e.button === 2) {
    input.shield = true;
  } else if (e.button === 1) {
    dodgeAction();
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) { input.fire = false; input.dragging = false; }
  if (e.button === 2) input.shield = false;
});
window.addEventListener('mousemove', (e) => {
  if (mode !== 'play' || ui.overlayKind) return;
  const locked = document.pointerLockElement === canvas;
  const dx = e.movementX ?? 0, dy = e.movementY ?? 0;
  if (locked || (input.dragging && !input.lockFailed) || (input.dragLook && input.dragging)) {
    look(dx * (locked ? 1 : 1.6), dy * (locked ? 1 : 1.6));
  }
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) { input.wantLock = true; input.dragLook = false; return; }
  if (mode === 'play' && !ui.overlayKind && input.wantLock) showPause();
});
canvas.addEventListener('pointerlockerror', () => { input.wantLock = false; input.lockFailed = true; input.dragLook = true; });

function look(dx, dy) {
  const sens = 0.0022;
  player.yaw -= dx * sens;
  player.pitch = clamp(player.pitch - dy * sens, -1.15, 1.15);
}

/* Táctil: joystick + arrastre para mirar + botones */
function addTouch(el, down, up) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* ok */ } down(e); });
  const end = (e) => { up(e); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
function setupTouch() {
  const joy = document.getElementById('joystick');
  const knob = document.getElementById('joystick-knob');
  const touchId = { joy: null, look: null, lx: 0, ly: 0 };
  const updateJoy = (e) => {
    const rect = joy.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (e.clientX - cx) / (rect.width / 2);
    let dy = (e.clientY - cy) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    input.joy.x = dx; input.joy.y = dy; input.joy.active = true;
    knob.style.transform = `translate(${dx * rect.width * 0.3}px, ${dy * rect.height * 0.3}px)`;
  };
  if (joy) {
    joy.addEventListener('pointerdown', (e) => {
      if (mode !== 'play') return;
      e.preventDefault(); touchId.joy = e.pointerId;
      try { joy.setPointerCapture(e.pointerId); } catch { /* ok */ }
      updateJoy(e);
    });
    joy.addEventListener('pointermove', (e) => { if (touchId.joy === e.pointerId) updateJoy(e); });
    const endJoy = (e) => {
      if (touchId.joy !== e.pointerId) return;
      touchId.joy = null; input.joy.x = 0; input.joy.y = 0; input.joy.active = false;
      knob.style.transform = '';
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);
  }
  // Arrastrar para mirar (cualquier punto libre del canvas)
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && mode === 'play' && !ui.overlayKind) {
      document.body.classList.add('touch');
      touchId.look = e.pointerId; touchId.lx = e.clientX; touchId.ly = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ok */ }
      return;
    }
    if (e.pointerType === 'mouse' && mode === 'play' && !ui.overlayKind && e.button === 0) audio();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touchId.look === e.pointerId) {
      look((e.clientX - touchId.lx) * 1.5, (e.clientY - touchId.ly) * 1.5);
      touchId.lx = e.clientX; touchId.ly = e.clientY;
    }
  });
  const endLook = (e) => { if (touchId.look === e.pointerId) touchId.look = null; };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);
  canvas.addEventListener('touchstart', () => document.body.classList.add('touch'), { passive: true });

  const btn = (name) => document.querySelector(`[data-touch="${name}"]`);
  addTouch(btn('fire'), () => { input.touchFire = true; audio(); }, () => { input.touchFire = false; });
  addTouch(btn('shield'), () => { input.touchShield = true; audio(); }, () => { input.touchShield = false; });
  addTouch(btn('grenade'), () => { if (mode === 'play' && !ui.overlayKind) throwGrenadeAction(); }, () => {});
  addTouch(btn('reload'), () => { if (mode === 'play' && !ui.overlayKind) reloadAction(); }, () => {});
  addTouch(btn('camera'), () => { if (mode === 'play' && !ui.overlayKind) toggleCamera(); }, () => {});
  addTouch(btn('interact'), () => { if (mode === 'play' && !ui.overlayKind) { input.touchInteract = true; onInteractPress(); } }, () => { input.touchInteract = false; });
  addTouch(btn('medkit'), () => { if (mode === 'play' && !ui.overlayKind) medkitAction(); }, () => {});
  addTouch(btn('dodge'), () => { if (mode === 'play' && !ui.overlayKind) dodgeAction(); }, () => {});
}
if (isCoarse()) document.body.classList.add('touch');

function toggleCamera() {
  if (!state) return;
  state.camera = state.camera === '1p' ? '3p' : '1p';
  ui.toast(state.camera === '1p' ? 'Cámara: primera persona' : 'Cámara: tercera persona', 'info', 1400);
}

/* -------------------------------------------------------------------------- */
/* Efectos                                                                     */
/* -------------------------------------------------------------------------- */
function ringFx(x, z, color, radius, ttl = 0.35, y = 0.09) {
  const mesh = S.makeRing(color, Math.max(0.5, radius), Math.max(0.06, radius * 0.12));
  mesh.position.set(x, y, z);
  mesh.visible = true;
  mesh.scale.setScalar(0.35);
  addFx(mesh, ttl, 1 / 0.35);
}
function addFx(mesh, ttl, grow = 1) {
  scene.add(mesh);
  G.fx.push({ mesh, ttl, max: ttl, grow });
}
function flash(pos, color, intensity = 8) {
  if (!fxLight) return;
  fxLight.position.copy(pos);
  fxLight.color.setHex(color);
  fxLight.intensity = intensity;
}
function spawnBeam(a, b, color = 0x7df0ff, ttl = 0.075) {
  let slot = G.beams.find((x) => x.ttl <= 0) || G.beams.reduce((m, x) => (x.ttl < m.ttl ? x : m), G.beams[0]);
  if (!slot) return;
  const pos = slot.line.geometry.attributes.position;
  pos.setXYZ(0, a.x, a.y, a.z);
  pos.setXYZ(1, b.x, b.y, b.z);
  pos.needsUpdate = true;
  slot.line.material.color.setHex(color);
  slot.line.visible = true;
  slot.ttl = ttl; slot.max = ttl;
}
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.ttl -= dt;
    f.mesh.scale.setScalar(Math.min(1, 0.35 + (1 - f.ttl / f.max) * f.grow));
    f.mesh.material.opacity = Math.max(0, (f.ttl / f.max) * 0.85);
    if (f.ttl <= 0) { scene.remove(f.mesh); disposeTree(f.mesh); G.fx.splice(i, 1); }
  }
  for (const b of G.beams) {
    if (b.ttl > 0) { b.ttl -= dt; if (b.ttl <= 0) b.line.visible = false; }
  }
  if (fxLight && fxLight.intensity > 0) {
    fxLight.intensity = Math.max(0, fxLight.intensity - dt * 90);
  }
}

/* -------------------------------------------------------------------------- */
/* Acciones del jugador                                                        */
/* -------------------------------------------------------------------------- */
function reloadAction() {
  if (mode !== 'play' || ui.overlayKind) return;
  const r = core.reloadPistol(state);
  if (r.ok) { sfx.reload(); ui.toast('Recargando cargador…', 'info', 900); }
  else if (r.reason === 'cargador lleno') ui.toast('El cargador ya está lleno', 'info', 1000);
  else if (r.reason === 'reserva insuficiente') { sfx.empty(); ui.toast('Reserva insuficiente', 'warn', 1600); }
  else if (r.reason && !/recargando|bloqueada/.test(r.reason)) ui.toast(`No puedes recargar: ${r.reason}`, 'warn', 1400);
}
function medkitAction() {
  if (mode !== 'play' || ui.overlayKind) return;
  if (medkitHeal) { ui.toast('Ya estás aplicando un botiquín…', 'info', 1100); return; }
  const p = state.player;
  if (p.medkits <= 0) { ui.toast('Sin botiquines', 'warn', 1200); return; }
  if (p.hp >= p.maxHp) { ui.toast('Vida al máximo', 'warn', 1200); return; }
  const arm = core.armorStats(p);
  const amount = Math.min(arm.medkitHeal, p.maxHp - p.hp);
  p.medkits -= 1;
  medkitHeal = { left: amount, total: amount, until: state.time + 2, nextAt: state.time + 0.25, tick: 0 };
  sfx.heal();
  ui.toast('Aplicando botiquín… 2 s', 'info', 1300);
  flash(_v1.set(player.pos.x, 1.4, player.pos.z), 0x4dffa0, 4);
}
function updateMedkit(dt) {
  if (!medkitHeal) return;
  const p = state.player;
  if (p.hp <= 0) { medkitHeal = null; return; }
  if (state.time >= medkitHeal.nextAt) {
    medkitHeal.nextAt += 0.25;
    const step = Math.min(medkitHeal.left, Math.ceil(medkitHeal.total / 8));
    p.hp = Math.min(p.maxHp, p.hp + step);
    medkitHeal.left -= step;
    medkitHeal.tick += 1;
    if (medkitHeal.tick % 2 === 1) flash(_v1.set(player.pos.x, 1.4, player.pos.z), 0x4dffa0, 3.5);
  }
  if (medkitHeal.left <= 0 || state.time >= medkitHeal.until) {
    const healed = medkitHeal.total - Math.max(0, medkitHeal.left);
    medkitHeal = null;
    if (healed > 0) { ui.toast(`Botiquín aplicado: +${healed} PV`, 'good', 1500); sfx.heal(); }
  }
}
function dodgeAction() {
  if (mode !== 'play' || ui.overlayKind || grab) return;
  if (state.floor < 3) { ui.toast('La voltereta se desbloquea tras el jefe del piso 3', 'info', 1600); return; }
  if (state.time < player.dodgeReadyAt) return;
  const md = moveDir(_v3);
  if (md.lengthSq() < 0.01) fwdOf(player.yaw, player.dodgeDir); else player.dodgeDir.copy(md).normalize();
  player.dodgeUntil = state.time + 0.26;
  player.dodgeReadyAt = state.time + 1.2;
  invulnUntil = Math.max(invulnUntil, state.time + 0.34);
  player.shake = 0.1;
  sfx.dodge();
}
function throwGrenadeAction() {
  if (mode !== 'play' || ui.overlayKind) return;
  const r = core.throwGrenade(state);
  if (!r.ok) {
    if (r.reason === 'Sin granadas') ui.toast('Sin granadas', 'warn', 1100);
    return;
  }
  const mesh = S.makePickup('grenade').group;
  camera.getWorldDirection(_fwd);
  _v1.copy(camera.position).addScaledVector(_fwd, 1.0);
  _v1.y = Math.max(_v1.y, 1.4);
  mesh.position.copy(_v1);
  scene.add(mesh);
  G.grenades.push({
    mesh, vx: _fwd.x * 13, vy: _fwd.y * 13 + 3.4, vz: _fwd.z * 13,
    fuse: r.fuse, radius: r.radius, damage: r.damage, stun: r.stun, bounced: false,
  });
  tone(300, 0.08, 'triangle', 0.035, 520);
}

function updateGrenades(dt) {
  for (let i = G.grenades.length - 1; i >= 0; i--) {
    const g = G.grenades[i];
    g.vy -= 21 * dt;
    g.mesh.position.x += g.vx * dt; g.mesh.position.y += g.vy * dt; g.mesh.position.z += g.vz * dt;
    g.mesh.rotation.x += dt * 9; g.mesh.rotation.z += dt * 7;
    if (g.mesh.position.y < 0.3) {
      g.mesh.position.y = 0.3;
      if (g.vy < -1.5) tone(220, 0.05, 'triangle', 0.025, 160);
      g.vy = Math.abs(g.vy) * 0.34; g.vx *= 0.62; g.vz *= 0.62;
    }
    const rr = Math.hypot(g.mesh.position.x, g.mesh.position.z);
    if (rr > world.radius - 0.8) {
      const nx = g.mesh.position.x / rr, nz = g.mesh.position.z / rr;
      const vn = g.vx * nx + g.vz * nz;
      g.vx -= 1.6 * vn * nx; g.vz -= 1.6 * vn * nz;
      g.mesh.position.x = nx * (world.radius - 0.9); g.mesh.position.z = nz * (world.radius - 0.9);
    }
    g.fuse -= dt;
    if (g.fuse <= 0) {
      explodeGrenade(g);
      scene.remove(g.mesh); disposeTree(g.mesh);
      G.grenades.splice(i, 1);
    }
  }
}
function explodeGrenade(g) {
  const ex = g.mesh.position.x, ez = g.mesh.position.z;
  sfx.boom();
  ringFx(ex, ez, 0xffb347, g.radius * 1.15, 0.42);
  ringFx(ex, ez, 0xffffff, g.radius * 0.55, 0.28);
  flash(_v1.set(ex, 1.4, ez), 0xffb347, 16);
  player.shake = Math.max(player.shake, 0.28);
  for (const ent of [...G.enemies]) {
    if (ent.dead) continue;
    const d = dist2(ent.x, ent.z, ex, ez);
    if (d <= g.radius + ent.radius) {
      if (ent.kind === 'pinzatento') ent.stunUntil = Math.max(ent.stunUntil || 0, state.time + g.stun * 1.5);
      else ent.stunUntil = Math.max(ent.stunUntil || 0, state.time + g.stun);
      if (grab && grab.enemy === ent) releaseGrab(true);
      damageEntity(ent, core.grenadeDamage(state.player, { target: ent.kind === 'pinzatento' ? 'pinzatento' : 'enemy', floor: state.floor }), { x: ent.x, z: ent.z }, false, { grenade: true });
    }
  }
  for (const o of [...G.objects]) {
    if (o.type === 'nest' && o.alive && dist2(o.x, o.z, ex, ez) <= g.radius + 1.6) damageEntity(o, g.damage, { x: o.x, z: o.z }, false, { grenade: true });
  }
  if (G.boss && !G.boss.dead && dist2(G.boss.x, G.boss.z, ex, ez) <= g.radius + 3.4) {
    hurtBoss(core.grenadeDamage(state.player, { target: 'boss' }), false, { grenade: true });
    if (G.boss && G.boss.attack && G.boss.attack.type === 'charge' && G.boss.attack.stage === 'windup') {
      G.boss.attack = null; G.boss.stunUntil = state.time + 1.2; G.boss.nextActAt = state.time + 2.0;
      ui.toast('¡Granada! La carga del jefe se interrumpe', 'good', 1400);
    }
  }
  if (grab && dist2(grab.enemy.x, grab.enemy.z, ex, ez) <= g.radius + 2.2) releaseGrab(true);
}

/* -------------------------------------------------------------------------- */
/* Interacción con el entorno                                                  */
/* -------------------------------------------------------------------------- */
function onInteractPress() {
  if (mode !== 'play' || ui.overlayKind) return;
  if (grab) {
    grab.presses += 1;
    sfx.press();
    if (grab.presses >= 3) releaseGrab(true);
  }
}
function startGrab(enemy) {
  if (grab || mode !== 'play') return;
  grab = { enemy, until: state.time + 6, nextTick: state.time + 0.5, nextAt: state.time + 0.1, presses: 0 };
  enemy.state = 'grabbing';
  if (state.player.shield.raised) core.raiseShield(state, false);
  ui.toast('¡Te ha agarrado un Pinzatento! Pulsa USAR/E ×3, lanza una granada o dispara al tentáculo', 'danger', 3200);
  sfx.growl();
}
function releaseGrab(fromPlayer) {
  if (!grab) return;
  const e = grab.enemy;
  if (e && e.state === 'grabbing') { e.state = 'recover'; e.cd = 1.4; e.timer = 0; }
  grab = null;
  invulnUntil = Math.max(invulnUntil, state.time + (fromPlayer ? 1.0 : 0.6));
  ui.setInteract(null);
  if (fromPlayer) { ui.toast('¡Libre!', 'good', 900); sfx.press(); }
}
function updateGrab(dt) {
  if (!grab) return;
  const e = grab.enemy;
  if (!e || e.dead) { grab = null; return; }
  // El Pinzatento arrastra al jugador y lo retiene delante de él
  const fg = fwdOf(player.yaw, _fwd);
  e.x = player.pos.x + fg.x * 1.9;
  e.z = player.pos.z + fg.z * 1.9;
  e.yaw = player.yaw + Math.PI;
  if (state.time >= grab.until) {
    ui.toast('El tentáculo te suelta…', 'warn', 1200);
    releaseGrab(false);
    return;
  }
  if (state.time >= grab.nextAt) {
    grab.nextAt += 0.45;
    spawnTentacleFx(e, 0.42);
  }
  if (state.time >= grab.nextTick) {
    grab.nextTick += 0.5;
    const dmg = Math.round(4 * (e.stats.grabDps || 8) / 8 * (e.stats.scale || 1));
    const died = core.hurtPlayer(state, dmg);
    ui.damageFlash(); player.shake = Math.max(player.shake, 0.18); sfx.hurt();
    if (died) onPlayerDeath();
  }
}

function nearestInteractable() {
  if (!world || !state) return null;
  const px = player.pos.x, pz = player.pos.z;
  const R = world.radius;
  if (state.elevatorActive && state.floor < 7) {
    if (dist2(px, pz, 0, R - Math.min(4.2, R * 0.12)) < 3.9) {
      return { key: 'elevator', kind: 'elevator', text: `Descender al piso ${state.floor + 1} · ${core.floorDef(state.floor + 1).name}`, need: 0.85 };
    }
  }
  if (state.arenaOpen && !state.bossDefeated && !inBoss) {
    if (dist2(px, pz, 0, -R * 0.62) < 4.8) {
      return { key: 'gate', kind: 'gate', text: `Entrar en la arena · ${core.bossForFloor(state.floor).name}`, need: 0.65 };
    }
  }
  let best = null, bd = 3.2;
  for (const o of G.objects) {
    if (o.done || o.type === 'nest') continue;
    const d = dist2(px, pz, o.x, o.z);
    if (d < bd) { bd = d; best = o; }
  }
  if (best) {
    const text = best.type === 'main'
      ? `${best.verb} (${state.mission.main.progress}/${state.mission.main.total})`
      : `${best.verb} · ${best.optName}`;
    return { key: `obj-${best.id}`, kind: best.type, obj: best, text, need: best.type === 'main' ? 1.15 : 1.5 };
  }
  return null;
}

let holdTarget = null;
let holdT = 0;
function updateInteract(dt) {
  // Prompt de agarre tiene prioridad
  if (grab) {
    ui.setInteract({ key: 'E', text: `¡Forcejea! USAR/E ×3 (${grab.presses}/3)`, progress: grab.presses / 3, holding: true });
    holdTarget = null; holdT = 0;
    return;
  }
  const target = nearestInteractable();
  const held = input.keys.has('KeyE') || input.touchInteract;
  if (!target) { holdTarget = null; holdT = 0; ui.setInteract(null); return; }
  if (holdTarget !== target.key) { holdTarget = target.key; holdT = 0; }
  if (held) {
    holdT += dt;
    if (holdT >= target.need) {
      holdT = 0; holdTarget = null;
      activateInteract(target);
      ui.setInteract(null);
      return;
    }
  } else if (holdT > 0) {
    holdT = Math.max(0, holdT - dt * 2);
  }
  ui.setInteract({ key: 'E', text: target.text, progress: clamp(holdT / target.need, 0, 1), holding: held });
}

function activateInteract(target) {
  if (target.kind === 'elevator') doDescend();
  else if (target.kind === 'gate') startBossFight();
  else if (target.kind === 'main') completeMainObject(target.obj);
  else if (target.kind === 'beacon') completeOptionalBeacon(target.obj);
}

function completeMainObject(o) {
  if (o.done) return;
  o.done = true;
  o.mo.setDone(true);
  sfx.gate();
  const res = core.progressMission(state, 'main', 1);
  if (res.ok) {
    const m = state.mission.main;
    if (res.done) {
      if (state.floor === 7) state.arenaOpen = true; // M10 es la llave del núcleo aunque no dé fragmento
      world.setGate(true);
      ui.toast(`¡${m.name} completada! La compuerta ámbar de la arena se ha abierto`, 'good', 3600);
      sfx.gate();
      flash(_v1.set(o.x, 2, o.z), o.mo.color, 10);
    } else {
      ui.toast(`${o.verb}: ${m.progress}/${m.total}`, 'good', 1800);
      flash(_v1.set(o.x, 2, o.z), o.mo.color, 7);
    }
  }
  saveGame();
}

function completeOptionalBeacon(o) {
  if (o.done) return;
  o.done = true;
  o.mo.setDone(true);
  const res = core.progressMission(state, o.missionIndex, 1);
  if (res.ok) {
    const m = state.mission.optional[o.missionIndex];
    if (res.done) {
      ui.toast(`Misión opcional ${m.id} completada: ${m.name}`, 'good', 3200);
      sfx.gate();
    } else ui.toast(`${o.verb} (${m.progress}/${m.total})`, 'good', 1800);
  }
  saveGame();
}

function destroyNest(nest) {
  if (!nest.alive) return;
  nest.alive = false; nest.done = true;
  scene.remove(nest.group); disposeTree(nest.group);
  ringFx(nest.x, nest.z, 0xff4d6d, 2.6, 0.4);
  flash(_v1.set(nest.x, 1.4, nest.z), 0xff6b6b, 9);
  sfx.boom();
  // La colmena estalla y libera exactamente 10 arañas alrededor
  const burst = core.HIVE_BURST_COUNT;
  const R = world.radius;
  for (let k = 0; k < burst; k++) {
    const a = (k / burst) * TAU + Math.random() * 0.28;
    const rr = 1.7 + (k % 4) * 0.7 + Math.random() * 0.45;
    let x = nest.x + Math.cos(a) * rr, z = nest.z + Math.sin(a) * rr;
    const d = Math.hypot(x, z), lim = R - 2;
    if (d > lim) { x *= lim / d; z *= lim / d; }
    spawnSpider(x, z, k * 0.035);
  }
  ui.toast(`¡Colmena destruida! Salen ${burst} arañas`, 'danger', 2300);
  sfx.growl();
  if (nest.missionIndex !== null && nest.missionIndex !== undefined) {
    const res = core.progressMission(state, nest.missionIndex, 1);
    if (res.ok) {
      const m = state.mission.optional[nest.missionIndex];
      if (res.done) {
        ui.toast(`Misión opcional ${m.id} completada: ${m.name}`, 'good', 3400);
        sfx.gate();
      } else ui.toast(`Colmena purgada (${m.progress}/${m.total})`, 'good', 1800);
    }
  }
  saveGame();
}

/* -------------------------------------------------------------------------- */
/* Daño al jugador y a entidades                                               */
/* -------------------------------------------------------------------------- */
function addDamageArrow(dx, dz) {
  const f = fwdOf(player.yaw, _fwd);
  const dot = dx * f.x + dz * f.z;
  const cross = f.x * dz - f.z * dx;
  ui.damageArrow(Math.atan2(cross, dot));
}

function hitPlayer(rawDamage, sourcePos, opts = {}) {
  if (mode !== 'play' || !state) return { hit: false };
  const p = state.player;
  if (p.hp <= 0) return { hit: false };
  if (state.time < invulnUntil) return { hit: false, invuln: true };
  const dmg = Math.max(1, Math.round(rawDamage));
  const dx = sourcePos.x - player.pos.x, dz = sourcePos.z - player.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const f = fwdOf(player.yaw, _fwd);
  const dot = (dx * f.x + dz * f.z) / len;
  const frontal = dot >= 0.42 || len < 1.5;
  if (p.shield.raised && frontal && !opts.ignoreShield) {
    const ss = core.shieldStats(p);
    const since = state.time - p.shield.raiseStartAt;
    const parry = since >= 0 && since <= ss.parry;
    const r = core.applyShieldHit(state, dmg, { frontal: true, parry });
    if (!r.reason) {
      shieldBlockT = 0.16;
      if (r.parry) {
        state.stats.parries += 1;
        state.player.stats.parries += 1;
        sfx.parry();
        ui.toast('¡Parry! El atacante queda vulnerable', 'good', 1100);
        flash(_v1.set(player.pos.x, 1.6, player.pos.z), 0x7df0ff, 5);
      } else sfx.shieldHit();
      if (r.broken) {
        sfx.shieldBreak();
        ui.toast('¡Escudo roto! Enfriamiento en curso', 'danger', 1500);
        ui.damageFlash(); player.shake = Math.max(player.shake, 0.35);
      }
      addDamageArrow(dx, dz);
      if (r.overflow > 0) {
        const died = core.hurtPlayer(state, r.overflow);
        ui.damageFlash();
        if (died) onPlayerDeath();
      }
      return { hit: true, blocked: true, parry: r.parry, broken: r.broken };
    }
    // Escudo agotado o roto: el golpe pasa
  }
  const died = core.hurtPlayer(state, dmg);
  sfx.hurt();
  ui.damageFlash();
  player.shake = Math.max(player.shake, opts.heavy ? 0.42 : 0.22);
  addDamageArrow(dx, dz);
  if (died) onPlayerDeath();
  return { hit: true, blocked: false, died };
}

function onPlayerDeath() {
  if (mode !== 'play') return;
  mode = 'dead';
  input.fire = false; input.shield = false; input.touchFire = false; input.touchShield = false; input.keys.clear();
  if (state.player.shield.raised) core.raiseShield(state, false);
  exitLock();
  grab = null;
  ui.setInteract(null);
  sfx.death();
  ui.showOverlay('death', {
    state,
    bossName: G.boss ? G.boss.def.name : null,
    assist: state.deathsOnFloor + 1 >= 3 && state.difficulty !== 'explorador',
  });
}

function teleportPlayerToSafe() {
  const R = world.radius;
  player.pos.set(0, 0, R - Math.min(9.5, R * 0.27));
  player.yaw = 0; player.pitch = 0;
  player.dodgeUntil = -1; player.shake = 0;
}

function respawnPlayer(assist) {
  if (!state) return;
  if (assist) {
    state.difficulty = 'explorador';
    ui.toast('Asistencia activada: dificultad Explorador', 'warn', 2600);
  }
  clearTransient();
  core.respawn(state);
  state.bossFight = false;
  teleportPlayerToSafe();
  if (world) {
    buildFloorObjects(world.floor, world.radius);
    world.setGate(state.arenaOpen && !state.bossDefeated);
    world.setElevator(state.elevatorActive);
  }
  invulnUntil = state.time + 2.5;
  mode = 'play';
  ui.hideOverlay();
  ui._helpFrom = null;
  lastFrame = performance.now();
  saveGame();
  requestLock();
  if (state.arenaOpen && !state.bossDefeated) ui.toast('Reapareces en el cuarto seguro. La arena del jefe sigue abierta.', 'info', 3000);
}

function hurtBoss(d, weakspotHit = false, opts = {}) {
  const b = G.boss;
  if (!b || b.dead) return;
  let mult = 1;
  if (weakspotHit && !opts.grenade) mult *= core.pistolStats(state.player).weakspot;
  if (state.time < (b.vulnUntil || 0)) mult *= 1.25;
  const dmg = Math.max(1, Math.round(d * mult));
  b.hp -= dmg;
  b.lastHitAt = state.time;
  b.flashT = 0.12;
  if (state.time < (b.vulnUntil || 0) && (weakspotHit || opts.grenade)) sfx.weak();
  if (b.hp <= 0) { b.hp = 0; defeatBossNow(); }
  else updateBossPhase();
}

function damageEntity(ent, dmg, point, weakspot = false, opts = {}) {
  if (!ent || ent.dead || (ent.type === 'nest' && !ent.alive)) return;
  if (ent.kind === 'boss') { hurtBoss(dmg, weakspot, opts); return; }
  if (ent.kind === 'nest' || ent.type === 'nest') {
    ent.hp -= Math.round(dmg * 1.5);
    ent.flashT = 0.12;
    ui.hitmarker(false); sfx.hit();
    if (ent.hp <= 0) destroyNest(ent);
    return;
  }
  let d = dmg;
  if (weakspot && ent.kind === 'pinzatento') d *= ent.stats.weakspotMult || 1.5;
  d = Math.max(1, Math.round(d));
  ent.hp -= d;
  ent.flashT = 0.1;
  ent.aggro = true;
  ui.hitmarker(false);
  if (weakspot) sfx.weak(); else sfx.hit();
  if (ent.state === 'stun') ent.state = 'chase';
  if (ent.hp <= 0) killEnemy(ent);
}

function killEnemy(ent) {
  if (ent.dead) return;
  ent.dead = true;
  if (grab && grab.enemy === ent) { releaseGrab(false); grab = null; invulnUntil = Math.max(invulnUntil, state.time + 0.8); }
  const x = ent.x, z = ent.z;
  ringFx(x, z, ent.kind === 'pinzatento' ? 0xffb347 : 0xff6b6b, ent.kind === 'pinzatento' ? 2.4 : 1.2, 0.32);
  sfx.kill();
  scene.remove(ent.group); disposeTree(ent.group);
  const scrap = core.registerKill(state, ent.kind === 'spider' ? 'spider' : 'pinzatento');
  if (scrap > 0) spawnPickup('scrap', x, z, scrap);
  if (ent.kind === 'pinzatento') {
    if (Math.random() < 0.75) spawnPickup('ammo', x + (Math.random() - 0.5) * 1.3, z + (Math.random() - 0.5) * 1.3);
    if (Math.random() < 0.2) spawnPickup('medkit', x + (Math.random() - 0.5) * 1.6, z + (Math.random() - 0.5) * 1.6);
    if (Math.random() < 0.14) spawnPickup('grenade', x + (Math.random() - 0.5) * 1.6, z + (Math.random() - 0.5) * 1.6);
  } else if (Math.random() < 0.05) spawnPickup('ammo', x, z);
}

/* -------------------------------------------------------------------------- */
/* Recogidas                                                                   */
/* -------------------------------------------------------------------------- */
function spawnPickup(kind, x, z, value = 0) {
  const mesh = S.makePickup(kind);
  mesh.group.position.set(x, 0.6, z);
  scene.add(mesh.group);
  G.pickups.push({ kind, value, group: mesh.group, x, z, age: 0 });
}
function collectPickup(p) {
  if (p.kind === 'scrap') {
    state.player.scrap += p.value;
    state.stats.scrapEarned += p.value;
    sfx.pickup();
    return;
  }
  if (p.kind === 'ammo') {
    const got = core.addAmmo(state, 10);
    if (got > 0) { sfx.pickup(); ui.toast(`+${got} cartuchos de reserva`, 'good', 1100); }
    else ui.toast('Reserva de munición llena', 'info', 1000);
  } else if (p.kind === 'medkit') {
    const got = core.addMedkits(state, 1);
    if (got > 0) { sfx.pickup(); ui.toast('+1 botiquín', 'good', 1200); }
    else ui.toast('Botiquines al máximo', 'info', 1000);
  } else if (p.kind === 'grenade') {
    const got = core.addGrenades(state, 1);
    if (got > 0) { sfx.pickup(); ui.toast('+1 granada de pulso', 'good', 1200); }
    else ui.toast('Granadas al máximo', 'info', 1000);
  }
}
function updatePickups(dt) {
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i];
    p.age += dt;
    const dx = player.pos.x - p.x, dz = player.pos.z - p.z;
    const d = Math.hypot(dx, dz) || 0.001;
    if (p.age > 0.3 && d < 5.4) {
      const sp = 4 + (5.4 - d) * 3.2;
      p.x += (dx / d) * sp * dt; p.z += (dz / d) * sp * dt;
    }
    p.group.rotation.y += dt * 2.6;
    p.group.position.set(p.x, 0.55 + Math.sin(p.age * 4 + i) * 0.15, p.z);
    const nd = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
    if (p.age > 0.3 && nd < 1.3) {
      collectPickup(p);
      scene.remove(p.group); disposeTree(p.group);
      G.pickups.splice(i, 1);
    } else if (p.age > 120) {
      scene.remove(p.group); disposeTree(p.group);
      G.pickups.splice(i, 1);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Jugador: movimiento, cámara y disparo                                       */
/* -------------------------------------------------------------------------- */
function moveDir(out) {
  let f = 0, r = 0;
  const k = input.keys;
  if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
  if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) r += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) r -= 1;
  if (input.joy.active) { r += input.joy.x; f -= input.joy.y; }
  const fw = fwdOf(player.yaw, _v1);
  const rt = rightOf(player.yaw, _v2);
  out.set(fw.x * f + rt.x * r, 0, fw.z * f + rt.z * r);
  const len = out.length();
  if (len > 1) out.multiplyScalar(1 / len);
  return out;
}

function resolveObstacles(pos, pr) {
  if (!world || !world.obstacles) return;
  for (const o of world.obstacles) {
    const dx = pos.x - o.x, dz = pos.z - o.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const min = o.r + pr;
    if (d < min) { pos.x = o.x + (dx / d) * min; pos.z = o.z + (dz / d) * min; }
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const R = world.radius;
  inSafe = dist2(player.pos.x, player.pos.z, world.safePos.x, world.safePos.z) <= world.safeR;
  const wantShield = (input.shield || input.touchShield) && !grab && mode === 'play';
  if (wantShield !== p.shield.raised) core.raiseShield(state, wantShield);

  const dir = moveDir(_v3);
  const moving = dir.lengthSq() > 0.001;
  if (grab) {
    // inmovilizado por el tentáculo
  } else if (state.time < player.dodgeUntil) {
    /* ... */
    player.pos.x += player.dodgeDir.x * 11.5 * dt;
    player.pos.z += player.dodgeDir.z * 11.5 * dt;
  } else if (moving) {
    const running = !p.shield.raised && (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || Math.hypot(input.joy.x, input.joy.y) > 0.85);
    const speed = p.shield.raised ? core.shieldStats(p).speed : running ? 6.0 : 4.0;
    player.pos.x += dir.x * speed * dt;
    player.pos.z += dir.z * speed * dt;
    player.bob += dt * speed * 2.1;
  }
  resolveObstacles(player.pos, 0.55);
  const lim = R - 1.1;
  const rr = Math.hypot(player.pos.x, player.pos.z);
  if (rr > lim) { player.pos.x *= lim / rr; player.pos.z *= lim / rr; }
  inSafe = dist2(player.pos.x, player.pos.z, world.safePos.x, world.safePos.z) <= world.safeR;

  // Modelo del jugador
  const model = playerRig.model;
  model.group.position.copy(player.pos);
  model.group.rotation.y = player.yaw;
  const threeP = state.camera === '3p';
  model.group.visible = threeP;
  const raised = p.shield.raised;
  const broken = p.shield.charge <= 0;
  model.setShield(raised && threeP);
  if (raised) {
    model.shield.position.set(0, 1.15 - (state.time < player.dodgeUntil ? 0.2 : 0), -1.2);
    model.shieldMat.opacity = broken ? 0.06 : 0.22 + Math.max(0, shieldBlockT) * 1.6;
    model.shieldArc.visible = !broken;
  }
  // Escudo en primera persona
  const fp = playerRig.fpShield;
  fp.visible = raised && !threeP;
  if (fp.visible) {
    fp.position.copy(camera.position);
    fp.rotation.y = player.yaw;
    fp.scale.setScalar(0.95);
    fp.children.forEach((c) => { if (c.material) c.material.opacity = broken ? 0.05 : 0.2 + Math.max(0, shieldBlockT) * 1.5; });
  }
  // Balanceo de piernas
  if (moving) {
    model.legL.rotation.x = Math.sin(player.bob) * 0.5;
    model.legR.rotation.x = -Math.sin(player.bob) * 0.5;
  } else {
    model.legL.rotation.x *= 0.8; model.legR.rotation.x *= 0.8;
  }
  model.gun.rotation.x = clamp(-player.pitch * 0.75, -0.7, 0.7);
}

function updateCamera(dt) {
  if (!state || mode === 'title') return;
  const targetFov = state.camera === '3p' ? 70 : 80;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 10));
    camera.updateProjectionMatrix();
  }
  if (player.shake > 0) player.shake = Math.max(0, player.shake - dt * 2.4);
  const sh = player.shake * 0.055;
  const sy = (mode === 'play' && !grab) ? Math.sin(player.bob) * 0.03 : 0;
  const rx = (Math.random() - 0.5) * sh, ry = (Math.random() - 0.5) * sh;
  const threeP = state.camera === '3p';
  if (!threeP) {
    camera.position.set(player.pos.x, player.pos.y + 1.62 + sy, player.pos.z);
    camera.rotation.set(player.pitch + rx, player.yaw + ry, (Math.random() - 0.5) * sh * 0.5);
  } else {
    const cp = Math.cos(player.pitch);
    const lookX = -Math.sin(player.yaw) * cp, lookY = Math.sin(player.pitch), lookZ = -Math.cos(player.yaw) * cp;
    const rtx = Math.cos(player.yaw), rtz = -Math.sin(player.yaw);
    const px = player.pos.x + rtx * 0.44, py = player.pos.y + 1.55 + sy, pz = player.pos.z + rtz * 0.44;
    let cx = px - lookX * 2.75, cy = py - lookY * 2.75 + 0.25, cz = pz - lookZ * 2.75;
    cy = Math.max(0.35, cy);
    const cr = Math.hypot(cx, cz), lim = (world ? world.radius : 50) - 0.7;
    if (cr > lim) { cx *= lim / cr; cz *= lim / cr; }
    camera.position.set(cx + rx, cy + ry, cz + rx);
    camera.rotation.set(player.pitch, player.yaw, (Math.random() - 0.5) * sh * 0.4);
  }
  // Pistola en primera persona (hija de la cámara): retroceso y balanceo
  const fg = playerRig && playerRig.fpGun;
  if (fg) {
    fg.visible = !threeP && mode === 'play';
    if (fg.visible) {
      const k = playerRig.fpKick;
      const moving = Math.hypot(input.joy.x, input.joy.y) > 0.1 || input.keys.has('KeyW') || input.keys.has('KeyS') || input.keys.has('KeyA') || input.keys.has('KeyD');
      fg.position.set(0.32 + Math.sin(player.bob) * 0.008, -0.33 + (moving ? Math.abs(Math.cos(player.bob)) * 0.008 : 0) - k * 0.012, -0.7 + k * 0.1);
      fg.rotation.set(k * 0.2, 0.06, k * 0.035);
    }
  }
}

const _origin = new THREE.Vector3();
const _end = new THREE.Vector3();
const _muzzle = new THREE.Vector3();

function tryShoot() {
  const p = state.player;
  if (p.shield.raised) return;
  const res = core.firePistol(state);
  if (!res.ok) {
    if (res.reason === 'bloqueada' || res.reason === 'emergencia') {
      tryShoot.deny = (tryShoot.deny || 0) + 1;
      if (tryShoot.deny === 1 || tryShoot.deny % 45 === 0) sfx.empty();
    }
    return;
  }
  tryShoot.deny = 0;
  if (playerRig) playerRig.fpKick = 1;
  camera.updateMatrixWorld();
  camera.getWorldDirection(_fwd);
  _origin.copy(camera.position);
  raycaster.set(_origin, _fwd);
  const targets = [];
  for (const e of G.enemies) if (!e.dead) targets.push(e.group);
  for (const o of G.objects) if (o.type === 'nest' && o.alive) targets.push(o.group);
  if (G.boss && !G.boss.dead) targets.push(G.boss.refs.group);
  const hits = raycaster.intersectObjects(targets, true);
  _end.copy(_origin).addScaledVector(_fwd, 42);
  if (state.camera === '3p') {
    playerRig.model.group.updateMatrixWorld(true);
    playerRig.model.muzzle.getWorldPosition(_muzzle);
  } else {
    _muzzle.set(
      camera.position.x - Math.sin(player.yaw) * 0.9 + Math.cos(player.yaw) * 0.18,
      camera.position.y - 0.14,
      camera.position.z - Math.cos(player.yaw) * 0.9 - Math.sin(player.yaw) * 0.18,
    );
  }
  if (hits.length) {
    const hit = hits[0];
    _end.copy(hit.point);
    let o = hit.object, ent = null;
    while (o) { if (o.userData && o.userData.entity) { ent = o.userData.entity; break; } o = o.parent; }
    const weak = !!hit.object.userData.weakspot;
    if (ent) {
      const base = Math.round(res.damage);
      const col = weak ? 0xffe08a : 0x7df0ff;
      if (ent.kind === 'boss') {
        damageEntity(ent, base, hit.point, weak);
        ringFx(hit.point.x, hit.point.z, col, weak ? 0.9 : 0.55, 0.2, hit.point.y);
      } else if (ent.type === 'nest') {
        damageEntity(ent, base, hit.point, false);
        ringFx(hit.point.x, hit.point.z, 0xff6b6b, 0.6, 0.2, hit.point.y);
      } else {
        damageEntity(ent, base, hit.point, weak);
        ringFx(hit.point.x, hit.point.z, col, weak ? 0.9 : 0.5, 0.18, hit.point.y);
      }
    }
  }
  spawnBeam(_muzzle, _end, res.heat === 'hot' ? 0xffc46b : res.heat === 'blocked' ? 0xff8a7a : res.heat === 'emergency' ? 0xc6a6ff : 0x7df0ff, 0.075);
  flash(_muzzle, 0x7df0ff, 4);
  sfx.shot();
  player.shake = Math.max(player.shake, 0.045);
  const ch = document.getElementById('crosshair');
  if (ch) { ch.classList.add('kick'); setTimeout(() => ch.classList.remove('kick'), 65); }
  if (res.heat === 'blocked') { sfx.blocked(); ui.toast(`Pistola bloqueada: enfriando ${res.cooldown.toFixed(1)} s…`, 'warn', 1400); }
}

/* -------------------------------------------------------------------------- */
/* Aparición de enemigos                                                       */
/* -------------------------------------------------------------------------- */
const SPAWN_LABEL = { pair: 'pareja de Pinzatentos', spiders: '2 arañas', single: 'Pinzatento solitario' };

function findSpawnPos(minDist = 18, rMin = 0.28, rMax = 0.86) {
  const R = world.radius;
  const need = Math.min(minDist, R * 0.55);
  for (let i = 0; i < 50; i++) {
    const a = Math.random() * TAU, rr = (rMin + Math.random() * (rMax - rMin)) * R;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (dist2(x, z, player.pos.x, player.pos.z) < need) continue;
    if (dist2(x, z, world.safePos.x, world.safePos.z) < world.safeR + 2.5) continue;
    if (world.obstacles.some((o) => dist2(x, z, o.x, o.z) < o.r + 1.4)) continue;
    return { x, z };
  }
  const a = Math.random() * TAU;
  return { x: Math.cos(a) * R * 0.4, z: Math.sin(a) * R * 0.4 };
}

function clampToArena(e, R) {
  const rr = Math.hypot(e.x, e.z);
  if (rr > R) { e.x *= R / rr; e.z *= R / rr; }
}

function spawnSpider(x, z, delay = 0) {
  const def = core.floorDef(state.floor);
  const stats = core.enemyStats(state.floor, 'spider', state.difficulty);
  const mesh = S.makeSpider(def.color);
  const scale = 0.92 + (state.floor - 1) * 0.06;
  const ent = {
    kind: 'spider', group: mesh.group, mesh, stats,
    hp: stats.hp, maxHp: stats.hp, x, z, yaw: Math.random() * TAU, scale, radius: 0.8,
    state: 'spawn', timer: 0.45 + delay, spawnTime: 0.45 + delay, cd: 0.5 + Math.random() * 0.7,
    dead: false, flashT: 0, stunUntil: 0, seed: Math.random() * 10, aggro: false, timerAtk: 0,
  };
  mesh.group.position.set(x, 0, z);
  mesh.group.scale.setScalar(0.01);
  mesh.group.userData.entity = ent;
  scene.add(mesh.group);
  G.enemies.push(ent);
  return ent;
}

function spawnPinzatento(role = 'decoy', pairId = 0, xz = null) {
  const stats = core.enemyStats(state.floor, 'pinzatento', state.difficulty);
  stats.scale = core.enemyScale(state.floor);
  const pos = xz || findSpawnPos(20, 0.3, 0.82);
  const mesh = S.makePinzatento(1);
  const scale = (1.06 + (state.floor - 1) * 0.045) * (role === 'flanker' ? 0.94 : 1.02);
  const ent = {
    kind: 'pinzatento', group: mesh.group, mesh, stats,
    hp: stats.hp, maxHp: stats.hp, x: pos.x, z: pos.z, yaw: Math.random() * TAU, scale, radius: 1.3,
    state: 'spawn', timer: 0.55, spawnTime: 0.55, cd: 1.0 + Math.random() * 0.8, attack: null,
    role, pairId, orbit: Math.random() < 0.5 ? 1 : -1, dead: false, flashT: 0, stunUntil: 0,
    seed: Math.random() * 10, aggro: false, charge: null, attackT: 0, enraged: false,
  };
  mesh.group.position.set(pos.x, 0, pos.z);
  mesh.group.scale.setScalar(0.01);
  mesh.group.userData.entity = ent;
  scene.add(mesh.group);
  G.enemies.push(ent);
  return ent;
}

function spawnSpiders(count, origin = null) {
  const base = origin || findSpawnPos(Math.min(18, world.radius * 0.5));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, r = i === 0 ? 0 : 0.9 + Math.random() * 2.6;
    let x = base.x + Math.cos(a) * r, z = base.z + Math.sin(a) * r;
    const rr = Math.hypot(x, z), lim = world.radius - 2;
    if (rr > lim) { x *= lim / rr; z *= lim / rr; }
    spawnSpider(x, z, i * 0.045);
  }
}

function aliveCounts() {
  let spiders = 0, pinzatentos = 0;
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.kind === 'spider') spiders++; else pinzatentos++;
  }
  return { spiders, pinzatentos };
}

function updateSpawner(dt) {
  const sp = state.spawner;
  if (!sp) return;
  const paused = inSafe || inBoss;
  const out = core.tickSpawner(sp, dt, { paused, alive: aliveCounts() });
  for (const w of out.warnings) {
    if (w.delayedByCap) continue;
    ui.toast(`Aviso: ${SPAWN_LABEL[w.type] || w.type} en 5 s`, 'warn', 2100);
    sfx.warn();
  }
  for (const s of out.spawns) {
    if (s.type === 'spiders') {
      spawnSpiders(s.count);
      ui.toast('¡Aviso: 2 arañas emergen en la arena!', 'warn', 1700);
      sfx.growl();
    }
    else if (s.type === 'single') spawnPinzatento('decoy', 0);
    else if (s.type === 'pair') {
      const base = findSpawnPos(Math.min(20, world.radius * 0.55), 0.3, 0.82);
      spawnPinzatento('decoy', s.id * 2, base);
      spawnPinzatento('flanker', s.id * 2, { x: base.x + 1.8, z: base.z + 1.2 });
      ui.toast('¡Pareja de Pinzatentos!', 'danger', 1900); sfx.warn();
    }
    core.pushLog(state, `Aparición: ${SPAWN_LABEL[s.type]}`, 'spawn');
  }
}

/* -------------------------------------------------------------------------- */
/* IA de enemigos comunes                                                      */
/* -------------------------------------------------------------------------- */
function yawTo(dx, dz) { return Math.atan2(-dx, -dz); }
function turnTo(cur, target, rate, dt) {
  let d = target - cur;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return cur + Math.sign(d) * Math.min(Math.abs(d), rate * dt);
}

function spawnTentacleFx(e, ttl = 0.45) {
  const g = S.makeTentacle();
  const ax = e.x, ay = 1.15, az = e.z;
  const bx = player.pos.x, by = 1.25, bz = player.pos.z;
  const len = Math.hypot(bx - ax, by - ay, bz - az) || 1;
  g.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  g.scale.set(1, len, 1);
  _v1.set(bx - ax, by - ay, bz - az).normalize();
  g.quaternion.setFromUnitVectors(_up, _v1);
  scene.add(g);
  G.tentacles.push({ group: g, ttl, max: ttl });
}
function updateTentacles(dt) {
  for (let i = G.tentacles.length - 1; i >= 0; i--) {
    const t = G.tentacles[i];
    t.ttl -= dt;
    t.group.children[0].material.opacity = 0.85 * clamp(t.ttl / t.max, 0, 1);
    if (t.ttl <= 0) { scene.remove(t.group); disposeTree(t.group); G.tentacles.splice(i, 1); }
  }
}

function frontDotTo(e) {
  const dx = e.x - player.pos.x, dz = e.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
  const f = fwdOf(player.yaw, _fwd);
  return (dx * f.x + dz * f.z) / d;
}

function animateEnemy(e, dt) {
  e.flashT = Math.max(0, e.flashT - dt);
  const pop = e.flashT > 0 ? 1.14 : 1;
  if (e.state !== 'spawn') e.group.scale.setScalar(e.scale * pop);
  e.group.position.set(e.x, 0, e.z);
  e.group.rotation.y = e.yaw;
  const t = state.time * 8 + (e.seed || 0);
  const stunned = state.time < (e.stunUntil || 0);
  if (e.kind === 'spider') {
    e.group.position.y = Math.abs(Math.sin(t)) * 0.07;
    for (let i = 0; i < e.mesh.legs.length; i++) {
      const leg = e.mesh.legs[i];
      const k = i % 4;
      leg.rotation.x = (k - 1.5) * 0.22 + Math.sin(t + i * 1.3) * (e.state === 'windup' ? 0.1 : 0.26);
      leg.rotation.z = (i < 4 ? -1 : 1) * (0.95 + (k % 2) * 0.1) + (e.state === 'windup' ? (i < 4 ? -0.25 : 0.25) : 0);
    }
    e.mesh.eyes.color.setHex(stunned ? 0x4b5566 : 0x6ff2ff);
    e.mesh.eyes.color.multiplyScalar(e.state === 'windup' ? 1.8 : 1);
  } else if (e.kind === 'pinzatento') {
    e.group.position.y = stunned ? 0.15 + Math.sin(t * 0.5) * 0.05 : Math.sin(t * 0.42) * 0.05;
    if (e.state === 'grabbing') {
      for (const c of e.mesh.claws) c.rotation.x = -0.4;
    } else if (e.attack === 'pinch' || e.attack === 'double') {
      for (const c of e.mesh.claws) c.rotation.x = -0.25 + Math.sin(t * 2.4) * 0.5;
    } else {
      for (let i = 0; i < e.mesh.claws.length; i++) e.mesh.claws[i].rotation.x = Math.sin(t * 0.4 + i) * 0.1;
    }
    e.mesh.eyeMat.color.setHex(stunned ? 0x5c6b7a : e.state === 'windup' ? 0xff5a4d : 0x66d9ff);
    e.mesh.core.material.emissiveIntensity = 1.8 + Math.sin(t * 1.3) * 0.4;
  }
}

function updateSpider(e, dt, stunned, R) {
  const dx = player.pos.x - e.x, dz = player.pos.z - e.z, d = Math.hypot(dx, dz) || 0.001;
  e.cd -= dt;
  if (stunned) { e.state = 'chase'; e.timer = 0; return; }
  e.yaw = turnTo(e.yaw, yawTo(dx, dz), 9, dt);
  if (e.state === 'windup') {
    e.timer -= dt;
    if (e.timer <= 0) {
      if (d < 2.6 && !grab) hitPlayer(e.stats.damage, { x: e.x, z: e.z });
      e.state = 'chase';
      e.cd = e.stats.attackCd + Math.random() * 0.4;
    }
    return;
  }
  // persecución con ligera órbita
  const want = 1.55;
  const sp = e.stats.speed;
  if (d > want) { e.x += (dx / d) * sp * dt; e.z += (dz / d) * sp * dt; }
  if (d < 4.2) {
    const dir = Math.sin(state.time * 1.8 + e.seed) > 0 ? 1 : -1;
    e.x += (-dz / d) * dir * 0.8 * dt;
    e.z += (dx / d) * dir * 0.8 * dt;
  }
  clampToArena(e, R);
  if (d < 2.15 && e.cd <= 0 && !grab) { e.state = 'windup'; e.timer = 0.34; }
}

function updatePinzatento(e, dt, stunned, R) {
  if (e.state === 'grabbing') return;
  e.attackT = Math.max(0, (e.attackT || 0) - dt);
  if (e.attackT > 0 && e.attackT <= dt) {
    // segundo golpe del doble pinza
    const d0 = dist2(e.x, e.z, player.pos.x, player.pos.z);
    if (d0 < 3.6 && !grab) {
      const r = hitPlayer(e.stats.damage * 0.8, { x: e.x, z: e.z });
      if (r.parry) { e.stunUntil = state.time + 0.8; e.vulnUntil = state.time + 0.8; }
    }
  }
  if (stunned) {
    if (e.state === 'windup' || e.state === 'charge') { e.state = 'chase'; e.attack = null; e.charge = null; }
    return;
  }
  const dx = player.pos.x - e.x, dz = player.pos.z - e.z, d = Math.hypot(dx, dz) || 0.001;
  e.cd -= dt;
  if (!e.enraged && e.pairId) {
    const partnerAlive = G.enemies.some((o) => !o.dead && o !== e && o.pairId === e.pairId);
    if (!partnerAlive) { e.enraged = true; e.speedMult = 1.15; }
  }
  const tele = e.enraged ? 0.9 : 1;
  const shieldFacing = state.player.shield.raised && frontDotTo(e) > 0.35;

  if (e.state === 'windup') {
    e.timer -= dt;
    if (e.attack !== 'charge') e.yaw = turnTo(e.yaw, yawTo(dx, dz), 5, dt);
    if (e.timer > 0) return;
    if (e.attack === 'pinch' || e.attack === 'double') {
      if (d < 3.6 && !grab) {
        const r = hitPlayer(e.stats.damage, { x: e.x, z: e.z });
        if (r.parry) { e.stunUntil = state.time + 0.8; e.vulnUntil = state.time + 0.8; }
        else if (e.attack === 'double') { e.attackT = 0.3; }
      }
      e.state = 'chase'; e.cd = 1.5 + Math.random() * 0.7;
      if (e.attack === 'double') e.attack = 'double'; else e.attack = null;
    } else if (e.attack === 'grab') {
      if (d < 5.6 && !grab) {
        if (state.time < invulnUntil) { /* esquivado */ }
        else if (state.player.shield.raised && frontDotTo(e) > 0.35) {
          const r = hitPlayer(e.stats.damage, { x: e.x, z: e.z });
          if (r.blocked) ui.toast('El escudo detiene el tentáculo', 'info', 1000);
          if (r.parry) { e.stunUntil = state.time + 0.8; e.vulnUntil = state.time + 0.8; }
        } else {
          spawnTentacleFx(e, 0.6);
          startGrab(e);
          return;
        }
      }
      e.state = 'chase'; e.cd = 2.0 + Math.random() * 0.6; e.attack = null;
    } else if (e.attack === 'charge') {
      e.charge = { x: dx / d, z: dz / d };
      e.yaw = yawTo(dx, dz);
      e.state = 'charge'; e.timer = 0.8; e.hitDone = false;
    }
    return;
  }

  if (e.state === 'charge') {
    e.timer -= dt;
    const sp = e.stats.chargeSpeed * 1.7 * (e.enraged ? 1.15 : 1);
    e.x += e.charge.x * sp * dt; e.z += e.charge.z * sp * dt;
    if (!e.hitDone && d < 2.6) {
      e.hitDone = true;
      const r = hitPlayer(e.stats.damage, { x: e.x, z: e.z }, { heavy: true });
      if (r.parry) { e.stunUntil = state.time + 0.8; e.vulnUntil = state.time + 0.8; }
      e.state = 'chase'; e.charge = null; e.attack = null; e.cd = 1.6 + Math.random() * 0.5;
    } else if (e.timer <= 0) {
      e.state = 'chase'; e.charge = null; e.attack = null; e.cd = 1.1 + Math.random() * 0.5;
    } else if (Math.hypot(e.x, e.z) >= R - 0.8) {
      e.state = 'chase'; e.charge = null; e.attack = null; e.stunUntil = state.time + 0.6; e.cd = 1.4;
    }
    clampToArena(e, R);
    return;
  }

  // chase: el señuelo encara; el flanqueador rodea buscando la espalda
  let tx = dx, tz = dz, stopAt = 2.5;
  if (e.role === 'flanker' && !shieldFacing) {
    const f = fwdOf(player.yaw, _fwd);
    const bx = player.pos.x - f.x * 3.4, bz = player.pos.z - f.z * 3.4;
    const tdx = bx - e.x, tdz = bz - e.z, td = Math.hypot(tdx, tdz) || 0.001;
    tx = tdx / td + (-f.z * e.orbit) * (d > 6 ? 0.85 : 0.3);
    tz = tdz / td + (f.x * e.orbit) * (d > 6 ? 0.85 : 0.3);
    stopAt = 2.2;
  }
  const tl = Math.hypot(tx, tz) || 1;
  e.yaw = turnTo(e.yaw, yawTo(tx, tz), 6, dt);
  const speed = e.stats.speed * (e.speedMult || 1);
  const approach = d > stopAt && !(e.role !== 'flanker' && d < 2.0);
  if (approach) {
    e.x += (tx / tl) * speed * dt; e.z += (tz / tl) * speed * dt;
  } else if (d < 6 && !shieldFacing) {
    e.x += (-dz / d) * e.orbit * 0.9 * dt; e.z += (dx / d) * e.orbit * 0.9 * dt;
  }
  clampToArena(e, R - 1.2);
  if (e.cd <= 0 && !grab && state.time >= invulnUntil) {
    if (!shieldFacing && d < 3.3) {
      const r = Math.random();
      e.attack = r < 0.55 ? 'pinch' : r < 0.8 ? 'double' : 'grab';
      e.timer = (e.attack === 'pinch' ? 0.5 : e.attack === 'double' ? 0.55 : 0.8) * tele;
      e.state = 'windup';
    } else if (!shieldFacing && d < 5.4 && Math.random() < dt * 1.1) {
      e.attack = 'grab'; e.timer = 0.8 * tele; e.state = 'windup';
    } else if (d > 5.0 && d < 15 && Math.random() < dt * 0.5) {
      e.attack = 'charge'; e.timer = 0.6 * tele; e.state = 'windup';
    }
  }
}

function updateEnemies(dt) {
  const R = world.radius - 1.0;
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.state === 'spawn') {
      e.timer -= dt;
      const k = clamp(1 - e.timer / e.spawnTime, 0.05, 1);
      e.group.scale.setScalar(e.scale * k);
      e.group.position.set(e.x, 0, e.z);
      if (e.timer <= 0) { e.state = 'chase'; e.group.scale.setScalar(e.scale); }
      continue;
    }
    const stunned = state.time < (e.stunUntil || 0);
    if (e.kind === 'spider') updateSpider(e, dt, stunned, R);
    else updatePinzatento(e, dt, stunned, R);
    animateEnemy(e, dt);
  }
  // separación entre enemigos
  for (let i = 0; i < G.enemies.length; i++) {
    const a = G.enemies[i];
    if (a.dead) continue;
    for (let j = i + 1; j < G.enemies.length; j++) {
      const b = G.enemies[j];
      if (b.dead) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const min = (a.radius + b.radius) * 0.8;
      if (d < min) {
        const push = (min - d) * 0.5;
        a.x -= (dx / d) * push; a.z -= (dz / d) * push;
        b.x += (dx / d) * push; b.z += (dz / d) * push;
      }
    }
  }
  if (G.enemies.some((e) => e.dead)) G.enemies = G.enemies.filter((e) => !e.dead);
}

/* -------------------------------------------------------------------------- */
/* Proyectiles y charcos                                                       */
/* -------------------------------------------------------------------------- */
function spawnProjectile(x, y, z, dir, speed, damage, opts = {}) {
  const color = opts.color ?? 0xa6ff5a;
  const mesh = S.makeProjectile(color);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  G.projectiles.push({
    mesh, x, y, z, vx: dir.x * speed, vy: (dir.y || 0) * speed, vz: dir.z * speed,
    damage, life: opts.life ?? 5.5, radius: opts.radius ?? 0.45, color,
    sourceX: opts.sourceX ?? x, sourceZ: opts.sourceZ ?? z,
  });
}
function updateProjectiles(dt) {
  const R = world.radius;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.y += dt * 6;
    p.mesh.scale.setScalar(1 + Math.sin(state.time * 18 + i) * 0.12);
    let dead = p.life <= 0 || p.y < 0.06 || Math.hypot(p.x, p.z) > R - 0.5;
    let onPlayer = false;
    if (!dead && world.obstacles.some((o) => dist2(p.x, p.z, o.x, o.z) < o.r + 0.3)) dead = true;
    if (!dead) {
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      if (d < 0.95 + p.radius && p.y > 0.2 && p.y < 2.7) {
        hitPlayer(p.damage, { x: p.sourceX, z: p.sourceZ });
        onPlayer = true;
        dead = true;
      }
    }
    if (dead) {
      ringFx(p.x, p.z, p.color, onPlayer ? 1.4 : 0.8, 0.22, clamp(p.y, 0.15, 2.2));
      scene.remove(p.mesh); disposeTree(p.mesh);
      G.projectiles.splice(i, 1);
    }
  }
}

function spawnPool(x, z, radius, dps, ttl, color = 0x7ee06b) {
  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 36),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
  );
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06;
  group.add(disc);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.16, radius, 44),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  group.add(ring);
  group.position.set(x, 0, z);
  scene.add(group);
  G.pools.push({ mesh: group, x, z, r: radius, dps, until: state.time + ttl, nextTick: state.time + 0.3 });
}
function updatePools(dt) {
  for (let i = G.pools.length - 1; i >= 0; i--) {
    const p = G.pools[i];
    const left = p.until - state.time;
    if (left <= 0) { scene.remove(p.mesh); disposeTree(p.mesh); G.pools.splice(i, 1); continue; }
    const pulse = 1 + Math.sin(state.time * 5 + i) * 0.035;
    p.mesh.scale.set(pulse, 1, pulse);
    p.mesh.visible = left > 1.2 || Math.sin(state.time * 20) > 0;
    if (state.time >= p.nextTick) {
      p.nextTick += 0.5;
      if (dist2(player.pos.x, player.pos.z, p.x, p.z) <= p.r && state.time >= invulnUntil) {
        const died = core.hurtPlayer(state, p.dps * 0.5);
        ui.damageFlash();
        player.shake = Math.max(player.shake, 0.14);
        addDamageArrow(p.x - player.pos.x, p.z - player.pos.z);
        if (died) onPlayerDeath();
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Jefes finales                                                               */
/* -------------------------------------------------------------------------- */
const BOSS_AI = {
  cerbero:   { speed: 4.4, close: ['melee', 'melee', 'heavy'], mid: ['charge', 'melee'], far: ['charge'], phase2: ['fan', 'charge', 'melee'], summon: { kind: 'spider', count: 10, at: 0.75 }, meleeRange: 6.4, proj: 'plasma' },
  hidra:     { speed: 3.2, close: ['heavy', 'melee'], mid: ['ranged', 'heavy'], far: ['ranged'], phase2: ['pools', 'fan', 'ranged'], meleeRange: 7.6, proj: 'acid' },
  minotauro: { speed: 4.8, close: ['melee', 'melee', 'heavy'], mid: ['charge', 'heavy'], far: ['charge', 'fan'], phase2: ['fan', 'charge', 'melee'], meleeRange: 6.8, proj: 'shard' },
  gorgona:   { speed: 3.6, close: ['heavy', 'melee'], mid: ['ranged', 'charge'], far: ['ranged', 'fan'], phase2: ['fan', 'ranged', 'pools'], summon: { kind: 'spider', count: 4, at: 0.5 }, meleeRange: 7.0, proj: 'shard' },
  quimera:   { speed: 5.6, close: ['melee', 'melee', 'heavy'], mid: ['charge', 'ranged'], far: ['ranged', 'fan'], phase2: ['pools', 'charge', 'fan', 'ranged'], meleeRange: 6.8, proj: 'plasma' },
  leviatan:  { speed: 3.0, close: ['heavy', 'melee'], mid: ['pools', 'ranged'], far: ['fan', 'ranged'], phase2: ['fan', 'pools', 'ranged'], summon: { kind: 'pinzatento', count: 2, at: 0.5 }, meleeRange: 7.6, proj: 'acid' },
  ouroboros: { speed: 5.2, close: ['melee', 'heavy'], mid: ['charge', 'fan'], far: ['ranged', 'fan', 'pools'], phase2: ['fan', 'pools', 'charge', 'ranged'], meleeRange: 7.2, proj: 'plasma', healPct: 0.03 },
};
const PROJ_COLORS = { acid: 0xa6ff5a, shard: 0xc9a7ff, plasma: 0xff8a3d, spore: 0x7ee06b };

function startBossFight() {
  if (inBoss || !state || state.bossDefeated) return;
  inBoss = true;
  state.bossFight = true;
  world.setGate(false);
  const def = core.floorDef(state.floor);
  const stats = core.bossStats(state.floor, state.difficulty);
  const refs = S.makeBoss(def.boss, def.color, def.accent);
  // Aparece al otro lado del centro respecto al jugador
  let bx = -player.pos.x * 0.7, bz = -player.pos.z * 0.7;
  const dl = Math.hypot(player.pos.x, player.pos.z);
  if (dl < 4) { bx = 0; bz = -world.radius * 0.35; }
  else { const k = Math.min(1, (world.radius * 0.42) / (Math.hypot(bx, bz) || 1)); bx *= k; bz *= k; }
  for (let tries = 0; tries < 12 && world.obstacles.some((o) => dist2(bx, bz, o.x, o.z) < o.r + 3.2); tries++) {
    const a = Math.random() * TAU;
    bx = Math.cos(a) * world.radius * 0.4; bz = Math.sin(a) * world.radius * 0.4;
  }
  const b = {
    kind: 'boss', key: def.boss, def: stats, stats, refs, group: refs.group, x: bx, z: bz,
    yaw: yawTo(player.pos.x - bx, player.pos.z - bz), hp: stats.hp, maxHp: stats.hp, radius: 3.2,
    dead: false, phase: 1, state: 'intro', phaseT: state.time + 1.3, nextActAt: 0, attack: null,
    orbit: Math.random() < 0.5 ? 1 : -1, lastAtk: '', repeats: 0, summonDone: false,
    lastHitAt: -99, flashT: 0, vulnUntil: 0, stunUntil: 0, baseScale: 0.94 + (state.floor - 1) * 0.025,
  };
  refs.group.position.set(bx, 0, bz);
  refs.group.rotation.y = b.yaw;
  refs.group.scale.setScalar(b.baseScale);
  refs.group.userData.entity = b;
  refs.weakspots.forEach((m) => { m.userData.weakspot = true; });
  scene.add(refs.group);
  G.boss = b;
  flash(_v1.set(bx, 4, bz), def.accent, 34);
  sfx.roar();
  player.shake = Math.max(player.shake, 0.5);
  ringFx(bx, bz, def.color, 7, 0.85);
  ui.toast(`¡${stats.name}! ${stats.phases} fases · puntos débiles ×${core.pistolStats(state.player).weakspot}`, 'danger', 3600);
  core.pushLog(state, `Comienza el combate contra ${stats.name}`, 'boss');
  saveGame();
}

function bossMove(b, dx, dz, dash = false) {
  const R = world.radius;
  let nx = b.x + dx, nz = b.z + dz;
  for (const o of world.obstacles) {
    if (dist2(nx, nz, o.x, o.z) < o.r + 2.3) {
      if (dash) return true;
      const ddx = nx - o.x, ddz = nz - o.z, dl = Math.hypot(ddx, ddz) || 0.001;
      nx = o.x + (ddx / dl) * (o.r + 2.3);
      nz = o.z + (ddz / dl) * (o.r + 2.3);
    }
  }
  const rr = Math.hypot(nx, nz);
  if (rr > R - 3.2) {
    if (dash) return true;
    nx *= (R - 3.2) / rr; nz *= (R - 3.2) / rr;
  }
  b.x = nx; b.z = nz;
  return false;
}

function bossMuzzle(b) {
  return { x: b.x - Math.sin(b.yaw) * 2.5, y: 2.9, z: b.z - Math.cos(b.yaw) * 2.5 };
}

function updateBossPhase() {
  const b = G.boss;
  if (!b || b.dead) return;
  const frac = b.hp / b.maxHp;
  const phases = b.stats.phases;
  let ph = 1;
  if (phases >= 3) ph = frac <= (1 / 3) ? 3 : frac <= (2 / 3) ? 2 : 1;
  else ph = frac <= 0.5 ? 2 : 1;
  if (ph > b.phase) {
    b.phase = ph;
    ringFx(b.x, b.z, b.stats.color, 8.5, 0.75, 0.3);
    flash(_v1.set(b.x, 4, b.z), b.stats.color, 26);
    sfx.roar();
    player.shake = Math.max(player.shake, 0.4);
    ui.toast(`¡${b.def.name} entra en FASE ${ph}/${phases}!`, 'danger', 2400);
    if (b.key === 'cerbero' && ph >= 2 && b.refs.heads[1]) {
      b.refs.heads[1].visible = false;
      ui.toast('¡La cabeza central de Cerbero ha caído!', 'good', 1900);
    }
    b.attack = null;
    b.nextActAt = Math.min(b.nextActAt || Infinity, state.time + 0.7);
    core.pushLog(state, `${b.def.name} · fase ${ph}/${phases}`, 'boss');
  }
}

function summonBossAdds(b, s) {
  ui.toast(`¡${b.def.name} invoca refuerzos!`, 'danger', 1900);
  sfx.roar();
  flash(_v1.set(b.x, 3, b.z), 0xff6b6b, 16);
  if (s.kind === 'spider') {
    for (let i = 0; i < s.count; i++) {
      const a = (i / s.count) * TAU + Math.random() * 0.3;
      const r = 4.5 + Math.random() * 2.5;
      let x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
      const rr = Math.hypot(x, z), lim = world.radius - 2.5;
      if (rr > lim) { x *= lim / rr; z *= lim / rr; }
      spawnSpider(x, z, i * 0.03);
    }
  } else {
    for (let i = 0; i < s.count; i++) {
      const a = (i / s.count) * TAU + 0.7;
      let x = b.x + Math.cos(a) * 5, z = b.z + Math.sin(a) * 5;
      const rr = Math.hypot(x, z), lim = world.radius - 3;
      if (rr > lim) { x *= lim / rr; z *= lim / rr; }
      spawnPinzatento(i === 0 ? 'decoy' : 'flanker', 900 + i, { x, z });
    }
  }
}

function bossParried(b) {
  b.vulnUntil = state.time + 0.8;
  b.stunUntil = state.time + 0.8;
  b.attack = null;
  b.nextActAt = state.time + 1.1;
}

function chooseBossAttack(b) {
  const ai = BOSS_AI[b.key];
  const dx = player.pos.x - b.x, dz = player.pos.z - b.z, d = Math.hypot(dx, dz) || 0.001;
  let pool;
  if (d < ai.meleeRange) pool = ai.close;
  else if (d < 20) pool = ai.mid;
  else pool = ai.far;
  const opts = [...pool];
  if (b.phase >= 2) opts.push(...ai.phase2);
  if (b.phase >= 3) opts.push(...ai.phase2);
  let type = opts[Math.floor(Math.random() * opts.length)];
  for (let t = 0; t < 8 && b.repeats >= 2 && type === b.lastAtk; t++) type = opts[Math.floor(Math.random() * opts.length)];
  if (type === 'charge' && d < 5.0) type = d < ai.meleeRange ? 'heavy' : 'ranged';
  if ((type === 'ranged' || type === 'pools' || type === 'fan') && d < 4.2) type = 'heavy';
  if (type === 'heavy' && d > ai.meleeRange + 1.5) type = 'charge';
  b.repeats = type === b.lastAtk ? b.repeats + 1 : 0;
  b.lastAtk = type;
  const spd = b.phase >= 3 ? 0.72 : b.phase === 2 ? 0.86 : 1;
  sfx.growl();
  if (type === 'charge') {
    b.yaw = yawTo(dx, dz);
    b.attack = { type, stage: 'windup', until: state.time + (b.phase >= 2 ? 0.8 : 1.0), dirX: dx / d, dirZ: dz / d };
    ringFx(b.x, b.z, 0xff5a4d, 4.5, 0.85, 0.12);
    ui.toast('¡Embestida! Apártate de su línea o bloquéala', 'warn', 1300);
  } else if (type === 'melee') {
    b.attack = { type, stage: 'windup', until: state.time + 0.55 * spd };
  } else if (type === 'heavy') {
    b.attack = { type, stage: 'windup', until: state.time + 0.95 * spd };
    ringFx(b.x, b.z, 0xff5a4d, 5.0, 0.9 * spd, 0.14);
    ui.toast('¡Golpe pesado! Escudo, parry o voltereta', 'warn', 1300);
  } else if (type === 'ranged') {
    b.attack = { type, stage: 'windup', until: state.time + 0.55 * spd };
  } else if (type === 'fan') {
    b.attack = { type, stage: 'windup', until: state.time + 0.62 * spd };
    ringFx(b.x, b.z, PROJ_COLORS[ai.proj] || 0xc9a7ff, 5.5, 0.6, 0.4);
  } else if (type === 'pools') {
    b.attack = { type, stage: 'windup', until: state.time + 0.72 * spd };
    ui.toast(b.key === 'hidra' ? '¡Nube de esporas! Aléjate del círculo' : '¡Ataque de área! Aléjate del círculo', 'warn', 1600);
  }
}

function updateBoss(dt) {
  const b = G.boss;
  if (!b || b.dead) return;
  const ai = BOSS_AI[b.key];
  b.flashT = Math.max(0, b.flashT - dt);
  // Regeneración de Ouroboros (3 %/s si no recibe daño)
  if (ai.healPct && state.time - b.lastHitAt > 1.0 && b.hp < b.maxHp) {
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * ai.healPct * dt);
    updateBossPhase();
  }
  if (ai.summon && !b.summonDone && b.hp / b.maxHp <= ai.summon.at && b.hp > 0) {
    b.summonDone = true;
    summonBossAdds(b, ai.summon);
  }
  const dx = player.pos.x - b.x, dz = player.pos.z - b.z, d = Math.hypot(dx, dz) || 0.001;
  const stunned = state.time < b.stunUntil;
  if (stunned) {
    b.attack = null;
  } else if (b.state === 'intro') {
    b.yaw = turnTo(b.yaw, yawTo(dx, dz), 2.4, dt);
    if (state.time >= b.phaseT) { b.state = 'idle'; b.nextActAt = state.time + 0.5; }
  } else if (!b.attack) {
    b.yaw = turnTo(b.yaw, yawTo(dx, dz), 3.4, dt);
    const prefer = ai.meleeRange + 1.6;
    let mvx = 0, mvz = 0;
    if (d > prefer + 1.2) { mvx = dx / d; mvz = dz / d; }
    else if (d < prefer - 3.5) { mvx = -dx / d; mvz = -dz / d; }
    if (d < 18 && d > 5) { mvx += (-dz / d) * b.orbit * 0.32; mvz += (dx / d) * b.orbit * 0.32; }
    const sp = ai.speed * (b.phase >= 2 ? 1.15 : 1);
    if (mvx || mvz) bossMove(b, mvx * sp * dt, mvz * sp * dt);
    if (state.time >= b.nextActAt) chooseBossAttack(b);
  } else {
    const a = b.attack;
    if (a.type === 'charge' && a.stage === 'dash') {
      const sp = 21 + (b.phase >= 2 ? 3 : 0);
      const hitWall = bossMove(b, a.dirX * sp * dt, a.dirZ * sp * dt, true);
      if (!a.hit && d < 3.6) {
        a.hit = true;
        const r = hitPlayer(b.stats.heavy, { x: b.x, z: b.z }, { heavy: true });
        if (r.blocked && r.parry) bossParried(b);
        a.until = Math.min(a.until, state.time + 0.22);
      }
      if (hitWall) { a.until = Math.min(a.until, state.time + 0.08); a.crashed = true; }
      if (state.time >= a.until) {
        b.attack = null;
        if (a.crashed) {
          b.stunUntil = state.time + 2.0;
          b.vulnUntil = state.time + 2.0;
          b.nextActAt = state.time + 2.4;
          ui.toast(`¡${b.def.name} choca y queda aturdido 2 s! Dispara a su punto débil`, 'good', 2200);
          ringFx(b.x, b.z, 0xffe08a, 4.5, 0.5, 0.2); sfx.boom(); player.shake = Math.max(player.shake, 0.3);
        } else b.nextActAt = state.time + 1.0 * (b.phase >= 2 ? 0.8 : 1);
      }
    } else {
      // aviso: el jefe encara al jugador (la embestida mantiene su línea)
      if (a.type !== 'charge') b.yaw = turnTo(b.yaw, yawTo(dx, dz), a.type === 'melee' || a.type === 'heavy' ? 1.7 : 2.4, dt);
      if (state.time >= a.until) {
        const spd = b.phase >= 3 ? 0.72 : b.phase === 2 ? 0.85 : 1;
        if (a.type === 'melee' || a.type === 'heavy') {
          const isHeavy = a.type === 'heavy';
          const range = isHeavy ? ai.meleeRange + 1.2 : ai.meleeRange;
          const face = -Math.sin(b.yaw), faceZ = -Math.cos(b.yaw);
          bossMove(b, face * 1.1, faceZ * 1.1);
          ringFx(b.x + face * 3.2, b.z + faceZ * 3.2, isHeavy ? 0xff5a4d : 0xffb347, isHeavy ? 4.4 : 3.0, 0.32, 0.45);
          sfx.growl();
          if (d < range) {
            const r = hitPlayer(isHeavy ? b.stats.heavy : b.stats.light, { x: b.x, z: b.z }, { heavy: isHeavy });
            if (r.blocked) {
              if (r.parry) bossParried(b);
              ui.toast(isHeavy ? '¡Golpe pesado bloqueado!' : 'Golpe bloqueado', 'good', 1000);
            }
          }
          if (b.attack) { b.attack = null; b.nextActAt = state.time + (isHeavy ? 1.5 : 1.05) * spd; }
        } else if (a.type === 'charge') {
          b.attack = { type: 'charge', stage: 'dash', until: state.time + 0.95, dirX: a.dirX, dirZ: a.dirZ, hit: false, crashed: false };
          sfx.roar();
        } else if (a.type === 'ranged') {
          const color = PROJ_COLORS[ai.proj] || 0xa6ff5a;
          const n = b.phase >= 3 ? 3 : b.phase === 2 ? 2 : 1;
          const mz = bossMuzzle(b);
          for (let k = 0; k < n; k++) {
            const lx = player.pos.x - mz.x, lz = player.pos.z - mz.z, ll = Math.hypot(lx, lz) || 1;
            const ang = Math.atan2(lx, lz) + (k - (n - 1) / 2) * 0.14;
            spawnProjectile(mz.x, mz.y, mz.z, _v1.set(Math.sin(ang), 0, Math.cos(ang)), 15, b.stats.light, { color, sourceX: b.x, sourceZ: b.z });
          }
          sfx.shot();
          b.attack = null;
          b.nextActAt = state.time + 1.2 * spd;
        } else if (a.type === 'fan') {
          const color = PROJ_COLORS[ai.proj] || 0xc9a7ff;
          const mz = bossMuzzle(b);
          const base = Math.atan2(-Math.sin(b.yaw), -Math.cos(b.yaw));
          const count = 5 + (b.phase >= 3 ? 2 : 0);
          for (let k = 0; k < count; k++) {
            const ang = base + (k - (count - 1) / 2) * 0.19;
            spawnProjectile(mz.x, mz.y, mz.z, _v1.set(Math.sin(ang), 0, Math.cos(ang)), 13, b.stats.light * 0.5, { color, sourceX: b.x, sourceZ: b.z });
          }
          sfx.shot();
          ringFx(b.x, b.z, color, 5.2, 0.35, 0.5);
          b.attack = null;
          b.nextActAt = state.time + 1.35 * spd;
        } else if (a.type === 'pools') {
          const n = b.phase >= 3 ? 3 : 2;
          const color = ai.proj === 'acid' ? 0x7ee06b : 0xff8a3d;
          const diffDmg = core.DIFFICULTIES[state.difficulty]?.enemyDmg ?? 1;
          for (let k = 0; k < n; k++) {
            const off = k === 0 ? 0 : 4.4;
            const ang = Math.random() * TAU;
            let px = player.pos.x + Math.cos(ang) * off, pz = player.pos.z + Math.sin(ang) * off;
            const rr = Math.hypot(px, pz), lim = world.radius - 3.2;
            if (rr > lim) { px *= lim / rr; pz *= lim / rr; }
            spawnPool(px, pz, 3.3, 8 * diffDmg, 5.0, color);
          }
          sfx.boom();
          b.attack = null;
          b.nextActAt = state.time + 1.7 * spd;
        }
      }
    }
  }
  // Postura y animación
  const windup = b.attack && b.attack.stage === 'windup';
  const vuln = state.time < b.vulnUntil;
  const pop = b.flashT > 0 ? 1.05 : 1 + Math.sin(state.time * 2.4) * 0.015;
  b.group.position.set(b.x, 0, b.z);
  b.group.rotation.y = b.yaw;
  b.group.scale.setScalar(b.baseScale * pop);
  if (b.refs.glowM) b.refs.glowM.emissiveIntensity = vuln ? 4.6 : windup ? 3.6 + Math.sin(state.time * 32) * 0.8 : 1.7 + Math.sin(state.time * 3) * 0.3;
  if (b.refs.ring) b.refs.ring.rotation.z += dt * (b.phase >= 2 ? 1.5 : 0.6);
  if (b.refs.heads && b.refs.heads[0] && b.refs.heads[0].rotation && windup) b.refs.heads[0].rotation.x = Math.sin(state.time * 20) * 0.06;
}

function defeatBossNow() {
  const b = G.boss;
  if (!b || b.dead) return;
  b.dead = true;
  b.hp = 0;
  const floor = state.floor;
  const def = core.floorDef(floor);
  ringFx(b.x, b.z, def.color, 11, 0.9, 0.3);
  ringFx(b.x, b.z, 0xffffff, 6.5, 0.6, 0.3);
  ringFx(b.x, b.z, def.accent, 15, 1.2, 0.3);
  flash(_v1.set(b.x, 4, b.z), def.accent, 42);
  sfx.boom(); sfx.roar();
  player.shake = Math.max(player.shake, 0.7);
  scene.remove(b.refs.group); disposeTree(b.refs.group);
  G.boss = null;
  inBoss = false;
  grab = null;
  for (const p of G.projectiles) { scene.remove(p.mesh); disposeTree(p.mesh); }
  G.projectiles.length = 0;
  for (const p of G.pools) { scene.remove(p.mesh); disposeTree(p.mesh); }
  G.pools.length = 0;
  for (const e of G.enemies) { if (!e.dead) { ringFx(e.x, e.z, 0xdddddd, 1.2, 0.3); scene.remove(e.group); disposeTree(e.group); } }
  G.enemies = [];
  const res = core.defeatBoss(state);
  core.pushLog(state, `${b.def.name} derrotado`, 'good');
  if (floor >= 7) {
    mode = 'victory';
    input.fire = false; input.shield = false; input.touchFire = false; input.touchShield = false; input.keys.clear();
    exitLock();
    ui.setInteract(null);
    core.saveRun(localStorage, state);
    sfx.gate();
    ui.showOverlay('victory', { state });
    return;
  }
  world.setElevator(true);
  world.setGate(false);
  sfx.elevator();
  ui.toast(`¡${b.def.name} derrotado! +${res.scrap} chatarra · +1 Núcleo Xeno · Mejoras hasta nivel ${res.maxUpgradeLevel}`, 'good', 4800);
  ui.toast('Ascensor verde activo en el cuarto seguro: vuelve y desciende al siguiente piso', 'info', 4400);
  saveGame();
}

function doDescend() {
  if (!state || !state.elevatorActive || inBoss) return;
  if (state.floor >= 7) return;
  const res = core.descendFloor(state);
  if (!res.ok) { ui.toast(res.reason || 'El ascensor no responde', 'warn'); return; }
  clearTransient();
  sfx.elevator();
  loadFloor(state.floor, { resumed: false });
  saveGame();
  if (res.healed) ui.toast(`Piso ${state.floor}: ${core.floorDef(state.floor).name} · ascensor curó +${res.healed} PV`, 'good', 2800);
  ui.toast(`PISO ${state.floor} · ${core.floorDef(state.floor).name} — ${core.floorDef(state.floor).env}`, 'info', 3400);
}

/* -------------------------------------------------------------------------- */
/* Objetos de misión del piso                                                  */
/* -------------------------------------------------------------------------- */
const MISSION_SHAPE = { M1: 'panel', M3: 'vial', M4: 'dish', M5: 'prism', M6: 'dish', M7: 'forge', M8: 'console', M9: 'pump', M10: 'console' };

function buildFloorObjects(def, R) {
  const mx = state.mission;
  const placed = [];
  const isFree = (x, z, gap) => {
    if (dist2(x, z, world.safePos.x, world.safePos.z) < world.safeR + 3) return false;
    if (dist2(x, z, 0, -R * 0.62) < 6.4) return false;
    if (dist2(x, z, 0, R - Math.min(4.2, R * 0.12)) < 4.2) return false;
    if (world.obstacles.some((o) => dist2(x, z, o.x, o.z) < o.r + 2.4)) return false;
    if (placed.some((p) => dist2(x, z, p.x, p.z) < gap)) return false;
    if (dist2(x, z, 0, 0) < 3.2) return false;
    return true;
  };
  const pickPos = (k, gap) => {
    for (let tries = 0; tries < 80; tries++) {
      const a = k * 2.39996 + tries * 0.77 + 0.55;
      const frac = 0.34 + (((k * 0.37 + tries * 0.23) % 1) + 1) % 1 * 0.42;
      const x = Math.cos(a) * R * frac, z = Math.sin(a) * R * frac;
      if (isFree(x, z, gap)) return { x, z };
    }
    const a = 2.2 + k * 1.15;
    return { x: Math.cos(a) * R * 0.46, z: Math.sin(a) * R * 0.46 };
  };
  let seq = 0;

  const makeObjectiveObj = (m, missionIndex, oi, type) => {
    const shape = MISSION_SHAPE[m.id] || 'panel';
    const mo = S.makeObjective(shape);
    const kind = type === 'nest' ? 'nest' : (type === 'main' ? 'main' : 'optional');
    const o = {
      id: `${kind}-${m.id}-${seq}`, type: kind, kind, missionIndex, obj: m, index: oi,
      verb: m.verb, optName: type === 'optional' ? m.name : null,
      mo, group: mo.group, phase: seq * 1.37, done: false, alive: true,
    };
    seq += 1;
    return o;
  };

  // Misión principal
  const main = mx.main;
  if (main && !main.done) {
    for (let i = main.progress; i < main.total; i++) {
      const o = makeObjectiveObj(main, null, i, 'main');
      const pos = pickPos(seq + 1, Math.max(5.4, R * 0.085));
      o.x = pos.x; o.z = pos.z;
      o.group.position.set(o.x, 0.05, o.z);
      o.group.rotation.y = Math.atan2(-(world.safePos.x - o.x), -(world.safePos.z - o.z));
      o.mo.setDone(false);
      scene.add(o.group);
      G.objects.push(o);
      placed.push({ x: o.x, z: o.z });
    }
  }
  // Misiones opcionales
  for (let oi = 0; oi < mx.optional.length; oi++) {
    const m = mx.optional[oi];
    if (m.done) continue;
    for (let i = m.progress; i < m.total; i++) {
      const type = m.id === 'M2' ? 'nest' : 'optional';
      let o;
      if (type === 'nest') {
        const nest = S.makeNest();
        o = {
          id: `nest-${m.id}-${seq}`, type: 'nest', kind: 'nest', missionIndex: oi, obj: m, index: i,
          verb: m.verb, optName: m.name, mo: nest, group: nest.group, color: 0xff4d6d, phase: seq * 1.37,
          hp: core.HIVE_HP, maxHp: core.HIVE_HP, alive: true, done: false, spawnAt: 0,
        };
        o.group.userData.entity = o;
        o.group.traverse((c) => { if (c.isMesh) c.userData.owner = o.id; });
      } else {
        o = makeObjectiveObj(m, oi, i, 'optional');
        o.x = 0; o.z = 0;
      }
      seq += 1;
      const pos = pickPos(seq + 2, Math.max(5.0, R * 0.08));
      o.x = pos.x; o.z = pos.z;
      o.group.position.set(o.x, o.kind === 'nest' ? 0.04 : 0.05, o.z);
      o.group.rotation.y = Math.atan2(-(world.safePos.x - o.x), -(world.safePos.z - o.z));
      if (o.mo.setDone) o.mo.setDone(false);
      if (o.kind === 'nest') o.group.userData.entity = o;
      scene.add(o.group);
      G.objects.push(o);
      placed.push({ x: o.x, z: o.z });
    }
  }

  // Colmenas del piso: destruirlas libera 10 arañas (core.HIVE_BURST_COUNT).
  // En el piso 1 las 3 colmenas de la misión opcional M2 ya cumplen ese papel.
  const m2 = state.floor === 1 ? mx.optional.find((o) => o.id === 'M2') : null;
  const missionHives = m2 && !m2.done;
  if (!missionHives) {
    for (let i = 0; i < core.HIVE_COUNT; i++) {
      const nest = S.makeNest();
      const o = {
        id: `hive-${state.floor}-${seq}`, type: 'nest', kind: 'nest', missionIndex: null, obj: null, index: i,
        verb: 'Destruir colmena', optName: null, mo: nest, group: nest.group, color: 0xff4d6d, phase: seq * 1.37,
        hp: core.HIVE_HP, maxHp: core.HIVE_HP, alive: true, done: false, spawnAt: 0,
      };
      o.group.userData.entity = o;
      o.group.traverse((c) => { if (c.isMesh) c.userData.owner = o.id; });
      seq += 1;
      const pos = pickPos(seq + 2, Math.max(5.0, R * 0.08));
      o.x = pos.x; o.z = pos.z;
      o.group.position.set(o.x, 0.04, o.z);
      o.group.rotation.y = Math.atan2(-(world.safePos.x - o.x), -(world.safePos.z - o.z));
      scene.add(o.group);
      G.objects.push(o);
      placed.push({ x: o.x, z: o.z });
    }
  }
}

function updateObjects(dt) {
  const t = state.time;
  const R = world.radius;
  for (const o of G.objects) {
    if (o.kind === 'nest') {
      if (!o.alive) continue;
      o.group.position.y = 0.04 + Math.sin(t * 2.1 + o.phase) * 0.03;
      o.group.scale.setScalar(1 + Math.sin(t * 3.2 + o.phase) * 0.025);
      if (o.mo.glow) o.mo.glow.material.emissiveIntensity = 1.6 + Math.sin(t * 6 + o.phase) * 0.5;
      // Las colmenas no paren arañas periódicamente: solo liberan 10 al ser destruidas.
      continue;
    }
    if (o.done) continue;
    o.mo.group.position.y = 0.05 + Math.sin(t * 1.7 + o.phase) * 0.045;
    o.mo.group.rotation.y += dt * 0.25;
    o.mo.glowMat.emissiveIntensity = 1.7 + Math.sin(t * 3.2 + o.phase) * 0.45;
    o.mo.beacon.material.opacity = 0.28 + Math.sin(t * 4 + o.phase) * 0.12;
    if (o.mo.group.userData.spin) o.mo.group.userData.spin.rotation.y += dt * 1.4;
  }
}

/* -------------------------------------------------------------------------- */
/* Eventos del arma y vistas del HUD                                           */
/* -------------------------------------------------------------------------- */
function onWeaponEvent(ev) {
  if (!ev) return;
  if (ev.event === 'reloaded') { ui.toast('Cargador recargado', 'good', 1100); sfx.reload(); }
  else if (ev.event === 'blockEnded') { ui.toast('Pistola enfriada y recargada', 'good', 1400); sfx.reload(); }
  else if (ev.event === 'emergency') { ui.toast('Sin reserva: modo emergencia (60 % de daño, 1 disparo/1,2 s)', 'warn', 2400); sfx.empty(); }
}

function weaponView(p) {
  const w = p.weapon;
  const MAG = core.MAG_SIZE;
  const COLD = core.HEAT_COLD_SHOTS;
  let label = 'FRÍA', cls = '', heat = w.shotsFired / MAG;
  if (w.blocked) { label = 'BLOQUEADA'; cls = 'blocked'; heat = 1; }
  else if (w.reloading) { label = 'RECARGANDO'; cls = 'hot'; heat = clamp(1 - (w.reloadUntil - state.time) / 1.8, 0, 1); }
  else if (w.emergency) { label = 'EMERGENCIA'; cls = 'emergency'; heat = 1; }
  else if (w.shotsFired >= MAG - 1) { label = 'AL LÍMITE'; cls = 'hot'; heat = 0.97; }
  else if (w.shotsFired >= COLD) { label = 'RECALENTADA'; cls = 'hot'; heat = w.shotsFired / MAG; }
  const mag = w.emergency ? '∞' : w.ammoMag;
  const reserve = w.emergency ? '0' : w.reserve;
  let warn = `RACHA ${Math.min(MAG, w.shotsFired)}/${MAG} · R RECARGA`;
  if (w.blocked) warn = 'ENFRIANDO · RECARGA AUTOMÁTICA';
  else if (w.reloading) warn = 'RECARGANDO 1,8 s';
  else if (w.emergency) warn = 'SIN RESERVA · 60 % DAÑO';
  else if (w.ammoMag <= 5) warn = 'POCA MUNICIÓN · R RECARGA';
  return { label, cls, mag, reserve, warn, heat: clamp(heat, 0, 1), heatCls: cls };
}

function missionView() {
  const ms = state.mission;
  let m = null, optional = false;
  if (ms.main && !ms.main.done) { m = ms.main; optional = false; }
  else {
    const opt = ms.optional.find((o) => !o.done);
    if (opt) { m = opt; optional = true; }
    else if (ms.main) { m = ms.main; optional = false; }
    else if (ms.optional.length) { m = ms.optional[0]; optional = true; }
  }
  if (!m) {
    return { tag: 'SIN MISIÓN', name: 'Arena abierta · busca la compuerta ámbar', progress: '', cls: state.arenaOpen ? 'done' : '' };
  }
  const done = m.done;
  const kind = optional ? 'OPCIONAL' : (m.id === 'M10' ? 'PRINCIPAL' : 'OBLIGATORIA');
  const tag = done ? `${m.id} · COMPLETADA` : `${m.id} · ${kind}`;
  return { tag, name: m.name, progress: `${m.progress}/${m.total}`, cls: done ? 'done' : optional ? 'optional' : '' };
}

function compassView() {
  const R = world.radius;
  let target = null, text = '';
  if (G.boss && !G.boss.dead) {
    target = { x: G.boss.x, z: G.boss.z };
    text = G.boss.def.name;
  } else if (state.elevatorActive && state.floor < 7) {
    target = { x: 0, z: R - Math.min(4.2, R * 0.12) };
    text = 'Ascensor verde';
  } else if (state.arenaOpen && !state.bossDefeated) {
    target = { x: 0, z: -R * 0.62 };
    text = 'Compuerta ámbar';
  } else {
    const mainObj = G.objects.find((o) => !o.done && o.kind !== 'optional' && o.kind !== 'nest');
    const anyObj = G.objects.find((o) => !o.done);
    const o = mainObj || anyObj;
    if (o) {
      target = { x: o.x, z: o.z };
      const ms = state.mission;
      if (o.kind === 'nest') text = o.obj ? `Colmena ${o.obj.id} ${o.obj.progress}/${o.obj.total}` : 'Colmena';
      else if (o.kind === 'main' && ms.main) text = `${ms.main.verb} ${ms.main.progress}/${ms.main.total}`;
      else text = `${o.obj.id} · ${o.obj.name}`;
    }
  }
  if (!target) return { deg: 0, text: 'Cuarto seguro' };
  const dx = target.x - player.pos.x, dz = target.z - player.pos.z;
  const d = Math.hypot(dx, dz);
  const f = fwdOf(player.yaw, _fwd);
  const rel = Math.atan2(f.x * dz - f.z * dx, dx * f.x + dz * f.z);
  const short = text.length > 24 ? `${text.slice(0, 23)}…` : text;
  return { deg: (rel * 180) / Math.PI, text: `${short} · ${Math.round(d)} m` };
}

let radarSkip = 0;
function updateHud() {
  if (!state) return;
  const p = state.player;
  const R = world.radius;
  const m = missionView();
  const c = compassView();
  const ms = state.mission;
  const boss = G.boss && !G.boss.dead ? {
    name: G.boss.def.name,
    phaseText: `FASE ${G.boss.phase} / ${G.boss.def.phases}${state.time < (G.boss.vulnUntil || 0) ? ' · VULNERABLE' : ''}`,
    hp: G.boss.hp, max: G.boss.maxHp,
  } : null;

  ui.updateHud({
    hp: { hp: p.hp, max: p.maxHp, shield: { charge: p.shield.charge, max: p.shield.max } },
    shieldBroken: p.shield.charge <= 0 || state.time < p.shield.brokenUntil,
    floor: { n: state.floor, name: core.floorDef(state.floor).name, env: core.floorDef(state.floor).env },
    mission: { tag: m.tag, name: m.name, progress: m.progress, cls: m.cls },
    fragments: p.fragments,
    scrap: p.scrap,
    cores: p.cores,
    grenades: p.grenades,
    medkits: p.medkits,
    weapon: weaponView(p),
    shieldUp: p.shield.raised,
    compass: { text: c.text, deg: c.deg },
    boss,
  });

  if (state.time >= radarSkip) {
    radarSkip = state.time + 0.05;
    const enemies = [];
    for (const e of G.enemies) if (!e.dead) enemies.push({ kind: e.kind, x: e.x, z: e.z });
    if (G.boss && !G.boss.dead) enemies.push({ kind: 'boss', x: G.boss.x, z: G.boss.z });
    ui.drawRadar({
      radar: {
        px: player.pos.x, pz: player.pos.z, yaw: player.yaw,
        range: Math.max(26, R * 0.92),
        safeX: world.safePos.x, safeZ: world.safePos.z, safeR: world.safeR,
        objectives: G.objects.filter((o) => !o.done).map((o) => ({ x: o.x, z: o.z, done: false, optional: o.kind !== 'main' })),
        gate: state.arenaOpen && !state.bossDefeated && !inBoss ? { x: 0, z: -R * 0.62 } : null,
        elevator: state.elevatorActive ? { x: 0, z: R - Math.min(4.2, R * 0.12) } : null,
        enemies,
      },
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Bucle principal                                                             */
/* -------------------------------------------------------------------------- */
let lastFrame = performance.now();
let hintShown = false;

function updateTitleCamera(dt) {
  titleT += dt;
  if (titleWorld) titleWorld.update(dt);
  const R = titleWorld ? titleWorld.radius : 70;
  const a = titleT * 0.07 + 0.7;
  const dist = R * 0.9;
  if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); }
  camera.position.set(Math.cos(a) * dist, 25 + Math.sin(titleT * 0.17) * 4.5, Math.sin(a) * dist);
  camera.lookAt(0, 4.2, -R * 0.16);
  camera.rotation.order = 'YXZ';
}

function tickPlay(dt) {
  const events = core.tickState(state, dt);
  for (const ev of events) onWeaponEvent(ev);

  updatePlayer(dt);
  if (input.fire || input.touchFire) tryShoot();
  if (mode !== 'play') return;
  updateGrab(dt);
  if (mode !== 'play') return;
  updateMedkit(dt);

  updateEnemies(dt);
  updateBoss(dt);
  updateProjectiles(dt);
  updatePools(dt);
  updateGrenades(dt);
  if (mode !== 'play') return;

  updatePickups(dt);
  updateObjects(dt);
  updateSpawner(dt);
  updateInteract(dt);
  updateTentacles(dt);
  updateFx(dt);
  world.update(dt);
  if (playerRig) playerRig.fpKick = Math.max(0, playerRig.fpKick - dt * 7);
  updateCamera(dt);
  updateHud();

  const now = performance.now();
  if (hintShown && now > hintUntil) { hintShown = false; ui.setHint(false); }
  if (state.time >= autosaveAt) { autosaveAt = state.time + 5; saveGame(); }
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - lastFrame) / 1000;
  lastFrame = now;
  const dt = clamp(Number.isFinite(raw) ? raw : 0.016, 0, 0.05);

  if (mode === 'title') {
    updateTitleCamera(dt);
    updateFx(dt);
    stage.composer.render();
    return;
  }
  if (!state || !world) return;

  if (mode === 'play') {
    tickPlay(dt);
    if (mode === 'play') { stage.composer.render(); return; }
    // Si el tick cambió de modo (muerte/victoria), dejar el fondo animado
    world.update(dt); updateFx(dt); updateTentacles(dt); updateCamera(0);
    stage.composer.render();
    return;
  }
  if (mode === 'pause') {
    stage.composer.render();
    return;
  }
  // dead / victory: fondo vivo pero sin simulación de juego
  world.update(dt);
  updateFx(dt);
  updateTentacles(dt);
  updateCamera(0);
  stage.composer.render();
}

/* -------------------------------------------------------------------------- */
/* Arranque                                                                    */
/* -------------------------------------------------------------------------- */
setupTouch();
{
  const pauseBtn = document.getElementById('pause-btn');
  if (pauseBtn) pauseBtn.addEventListener('click', () => { if (mode === 'play') showPause(); });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state && mode === 'play') { saveGame(); showPause(); }
});
window.addEventListener('beforeunload', () => { if (state && (mode === 'play' || mode === 'pause')) saveGame(); });
window.addEventListener('resize', () => { stage.resize(); });

// API de depuración / pruebas automatizadas (no altera el juego)
window.__vortice = {
  get state() { return state; },
  get mode() { return mode; },
  get world() { return world; },
  get entities() { return G; },
  get player() { return player; },
  core, S, stage,
  startNewRun, continueRun, showPause, resumeGame, saveGame,
  hitPlayer, startBossFight, defeatBossNow, loadFloor, buildFloorObjects,
  refreshHud: updateHud,
};

buildTitleWorld();
ensureRig();
playerRig.model.group.visible = false;
hintShown = false;
showStartMenu();
requestAnimationFrame((t) => { lastFrame = t; frame(t); });
