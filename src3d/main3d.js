/**
 * Motor de render 3D: WebGL, postprocesado (bloom), cámara orbital con
 * transiciones suaves, selección por raycast y etiquetas HTML proyectadas.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addSpaceLights } from './helpers.js';
import { createStation, CAMERA_PRESETS } from './station.js';
import { createMap, MAP_CAMERA_PRESET } from './map3d.js';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createEngine3D({ canvas, labelLayer, onPick, onHover }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  /* ----------------------------- escenas ----------------------------- */
  const stationScene = new THREE.Scene();
  stationScene.background = new THREE.Color(0x02040d);
  stationScene.fog = new THREE.FogExp2(0x030714, 0.0034);
  addSpaceLights(stationScene, { sunPosition: [-26, 40, 24], sunIntensity: 2.7 });
  const station = createStation();
  stationScene.add(station.group);

  const map = createMap();

  /* ----------------------------- cámara ----------------------------- */
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 700);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.72;

  const STATION_LIMITS = { minDistance: 7, maxDistance: 92, minPolarAngle: 0.22, maxPolarAngle: 1.44 };
  const MAP_LIMITS = { minDistance: 20, maxDistance: 150, minPolarAngle: 0.2, maxPolarAngle: 1.34 };
  function applyLimits(l) {
    controls.minDistance = l.minDistance;
    controls.maxDistance = l.maxDistance;
    controls.minPolarAngle = l.minPolarAngle;
    controls.maxPolarAngle = l.maxPolarAngle;
  }

  function size() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    return { w, h, aspect: w / h };
  }

  function scaledPreset(base, isMap) {
    const { aspect } = size();
    let f = 1;
    if (isMap) {
      // El mapa es más ancho que alto: en vertical hay que alejarse para verlo entero
      if (aspect < 1) f = Math.min(2.1, 0.78 / aspect);
      else if (aspect < 1.35) f = 1.12;
      else if (aspect > 2.1) f = Math.max(0.9, 2.1 / aspect + 0.06);
    } else {
      // En vertical la estación debe ocupar el ancho disponible entre paneles
      if (aspect < 1) f = Math.min(2.2, 0.97 / aspect);
      else if (aspect < 1.25) f = 1.08;
      else if (aspect > 2.1) f = 0.95;
    }
    const target = new THREE.Vector3(...base.target);
    const pos = new THREE.Vector3(...base.position);
    const offset = pos.clone().sub(target).multiplyScalar(f);
    return { target, pos: target.clone().add(offset) };
  }

  /* --------------------------- postprocesado --------------------------- */
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  const renderPass = new RenderPass(stationScene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.5, 0.82);
  composer.addPass(bloomPass);
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  function resize() {
    const { w, h, aspect } = size();
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.setSize(w * pr, h * pr);
  }
  window.addEventListener('resize', resize);

  /* ------------------------------ estado ------------------------------ */
  let mode = 'station';
  let tween = null;
  let time = 0;

  function applyMode(next) {
    mode = next;
    if (mode === 'map') {
      renderPass.scene = map.scene;
      applyLimits(MAP_LIMITS);
      bloomPass.strength = 0.58;
    } else {
      renderPass.scene = stationScene;
      applyLimits(STATION_LIMITS);
      bloomPass.strength = 0.44;
    }
  }

  function startTween(preset, ms = 1100) {
    tween = {
      t: 0,
      ms,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: preset.pos.clone(),
      toTarget: preset.target.clone(),
    };
    controls.enabled = false;
  }

  function focusStation(name = 'overview', { instant = false } = {}) {
    applyMode('station');
    const preset = scaledPreset(CAMERA_PRESETS[name] || CAMERA_PRESETS.overview, false);
    if (instant) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      tween = null;
      controls.enabled = true;
    } else {
      startTween(preset, 1150);
    }
  }

  function showMap({ instant = false } = {}) {
    applyMode('map');
    const preset = scaledPreset(MAP_CAMERA_PRESET, true);
    if (instant) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      tween = null;
      controls.enabled = true;
    } else {
      startTween(preset, 1250);
    }
  }

  /* ---------------------------- interacción ---------------------------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const list = mode === 'map' ? map.hits : station.hits;
    const hits = raycaster.intersectObjects(list, false);
    if (!hits.length) return null;
    const d = hits[0].object.userData;
    if (d.pickType === 'building') return { type: 'building', id: d.buildingId };
    if (d.pickType === 'ship') return { type: 'ship', id: d.shipType };
    if (d.pickType === 'node') return { type: 'node', id: d.nodeId };
    return null;
  }

  let hoverRaf = 0;
  let lastMove = null;
  function runHover() {
    hoverRaf = 0;
    if (!lastMove) return;
    const hit = pick(lastMove.x, lastMove.y);
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    if (mode === 'station') station.setHovered(hit && hit.type === 'building' ? hit.id : null);
    if (hoveredKey !== keyOf(hit)) {
      hoveredKey = keyOf(hit);
      onHover?.(hit);
    }
  }
  const keyOf = (h) => (h ? `${h.type}:${h.id}` : '');
  let hoveredKey = '';

  canvas.addEventListener('pointermove', (e) => {
    lastMove = { x: e.clientX, y: e.clientY };
    if (!hoverRaf) hoverRaf = requestAnimationFrame(runHover);
  });
  canvas.addEventListener('pointerleave', () => {
    lastMove = null;
    canvas.style.cursor = '';
    if (mode === 'station') station.setHovered(null);
    hoveredKey = '';
    onHover?.(null);
  });

  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (tween) {
      // Permite interrumpir la transición tocando la escena
      tween = null;
      controls.enabled = true;
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    const dt = performance.now() - down.t;
    down = null;
    if (Math.hypot(dx, dy) > 7 || dt > 650) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) onPick?.(hit);
  });
  canvas.addEventListener('pointercancel', () => {
    down = null;
  });

  /* ----------------------------- etiquetas ----------------------------- */
  let labels = [];
  let safeArea = null;
  function setLabels(list) {
    labels = list || [];
  }
  function setLabelSafeArea(rect) {
    safeArea = rect || null;
  }
  const tmp = new THREE.Vector3();
  function updateLabels() {
    const { w, h } = size();
    const entries = [];
    for (const item of labels) {
      const el = item.el;
      if (!el) continue;
      if (!item.pos || el.classList.contains('label-hidden')) {
        if (!el.classList.contains('offscreen')) el.classList.add('offscreen');
        continue;
      }
      tmp.copy(item.pos).project(camera);
      const visible = tmp.z < 1 && tmp.z > -1 && tmp.x > -1.06 && tmp.x < 1.06 && tmp.y > -1.08 && tmp.y < 1.08;
      if (!visible) {
        el.classList.add('offscreen');
        continue;
      }
      el.classList.remove('offscreen');
      if (el._dirty || el._w == null) {
        const ww = el.offsetWidth;
        const hh = el.offsetHeight;
        if (ww > 0 && hh > 0) {
          el._w = ww;
          el._h = hh;
          el._ty = parseFloat(getComputedStyle(el).getPropertyValue('--ty')) || 1.22;
          el._dirty = false;
        }
      }
      const ww = el._w || 0;
      const hh = el._h || 0;
      const ty = el._ty || 1.22;
      const x = (tmp.x * 0.5 + 0.5) * w;
      const y = (-tmp.y * 0.5 + 0.5) * h;
      let L = x - ww / 2;
      let T = y - hh * ty;
      if (safeArea && ww > 0) {
        // Mantén la etiqueta dentro del área libre entre paneles y HUD
        const maxL = Math.max(safeArea.left, safeArea.right - ww);
        const maxT = Math.max(safeArea.top, safeArea.bottom - hh);
        L = Math.min(Math.max(L, safeArea.left), maxL);
        T = Math.min(Math.max(T, safeArea.top), maxT);
      }
      entries.push({ el, x, y, w: ww, h: hh, ty, L, T });
    }

    // Evita solapamientos apilando las etiquetas hacia arriba (y luego abajo)
    const pad = 4;
    entries.sort((a, b) => a.T - b.T);
    const placed = [];
    for (const e of entries) {
      const step = e.h + pad + 2;
      let chosen = null;
      for (let i = 0; i <= 6 && !chosen; i++) {
        const tries = i === 0 ? [0] : [-i * step, i * step];
        for (const dy of tries) {
          let T = e.T + dy;
          if (safeArea) {
            const maxT = Math.max(safeArea.top, safeArea.bottom - e.h);
            T = Math.min(Math.max(T, safeArea.top), maxT);
          }
          const rect = { l: e.L, r: e.L + e.w, t: T, b: T + e.h };
          const hit = placed.some((p) => rect.l < p.r + pad && rect.r > p.l - pad && rect.t < p.b + pad && rect.b > p.t - pad);
          if (!hit) {
            chosen = { T, rect };
            break;
          }
        }
      }
      if (!chosen) {
        const maxT = safeArea ? Math.max(safeArea.top, safeArea.bottom - e.h) : e.T;
        const T = safeArea ? Math.min(Math.max(e.T, safeArea.top), maxT) : e.T;
        chosen = { T, rect: { l: e.L, r: e.L + e.w, t: T, b: T + e.h } };
      }
      placed.push(chosen.rect);
      const line = Math.max(8, Math.min(150, e.y - (chosen.T + e.h)));
      e.el.style.setProperty('--line', `${Math.round(line)}px`);
      e.el.style.transform = `translate3d(${Math.round(e.L + e.w / 2)}px, ${Math.round(chosen.T + e.h * e.ty)}px, 0)`;
    }
  }

  /* ------------------------------- bucle ------------------------------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (document.hidden) return;
    time += dt;

    if (tween) {
      tween.t += dt * 1000;
      const k = Math.min(1, tween.t / tween.ms);
      const e = easeInOut(k);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (k >= 1) {
        tween = null;
        controls.enabled = true;
      }
    }
    controls.update();

    if (mode === 'map') map.tick(time, dt);
    else station.tick(time, dt);

    composer.render();
    updateLabels();
  }

  // Arranque
  applyMode('station');
  resize();
  focusStation('overview', { instant: true });
  requestAnimationFrame(frame);

  return {
    renderer,
    camera,
    controls,
    station,
    map,
    get mode() {
      return mode;
    },
    focusStation,
    showMap,
    setLabels,
    setLabelSafeArea,
    pick,
    get tweening() {
      return !!tween;
    },
  };
}
