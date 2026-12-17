/**
 * VÓRTICE-7 — escena 3D: render,Constructores de mundo, criaturas y efectos.
 * Solo contiene presentación (Three.js). Las reglas viven en vortice/core.js.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TAU = Math.PI * 2;

/* -------------------------------------------------------------------------- */
/* Stage: renderer + cámara + bloom                                            */
/* -------------------------------------------------------------------------- */
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060a);
  const camera = new THREE.PerspectiveCamera(78, 1, 0.08, 420);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const pr = Math.min(window.devicePixelRatio || 1, 1.75);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.55, 0.74);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.setSize(w * pr, h * pr);
  }
  resize();
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, composer, bloomPass, resize };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */
const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.45, ...opts });
const glowMat = (color, intensity = 1.6, opts = {}) =>
  new THREE.MeshStandardMaterial({ color: 0x111118, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.2, ...opts });
const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

/* -------------------------------------------------------------------------- */
/* Mundo del piso: arena circular, muro, vortex, cuarto seguro, ascensor       */
/* -------------------------------------------------------------------------- */
export function buildWorld(floor, radius) {
  const group = new THREE.Group();
  const accent = new THREE.Color(floor.color);
  const accent2 = new THREE.Color(floor.accent);
  const fogColor = floor.fog;
  // Cuarto seguro: se calcula pronto para mantener las props y pilares fuera de la zona verde
  const safePos = new THREE.Vector3(0, 0, radius - Math.min(11, radius * 0.3));
  const safeR = Math.min(7.2, radius * 0.3);
  const inSafeZone = (x, z, margin = 2.6) => Math.hypot(x - safePos.x, z - safePos.z) < safeR + margin;

  const hemi = new THREE.HemisphereLight(0xbfd8ef, 0x0a0a14, 0.85);
  group.add(hemi);
  const key = new THREE.DirectionalLight(0xdfeaff, 1.35);
  key.position.set(12, 30, 14);
  group.add(key);
  const fill = new THREE.PointLight(floor.color, 180, radius * 2.4, 1.4);
  fill.position.set(0, 9, 0);
  group.add(fill);
  const rim = new THREE.PointLight(floor.accent, 90, radius * 1.8, 1.6);
  rim.position.set(0, 5, -radius * 0.45);
  group.add(rim);

  // Suelo
  const floorMat = mat(new THREE.Color(floor.fog).lerp(new THREE.Color(0x18202c), 0.65), { roughness: 0.68, metalness: 0.38 });
  add(group, new THREE.CircleGeometry(radius, 96), floorMat, 0, 0, 0).rotation.x = -Math.PI / 2;

  // Anillos de guía
  const ringMat = glowMat(floor.color, 0.85, { transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  for (const f of [0.22, 0.45, 0.68, 0.9]) {
    const ring = add(group, new THREE.RingGeometry(radius * f - 0.07, radius * f + 0.07, 110), ringMat, 0, 0.02, 0);
    ring.rotation.x = -Math.PI / 2;
  }

  // Muro exterior con costillas luminosas
  const wallMat = mat(new THREE.Color(0x0b0f18), { roughness: 0.85, metalness: 0.25, side: THREE.BackSide });
  add(group, new THREE.CylinderGeometry(radius, radius, 15, 96, 1, true), wallMat, 0, 7.5, 0);
  const ribMat = glowMat(floor.color, 1.1);
  const ribGeo = new THREE.BoxGeometry(0.22, 13.5, 0.3);
  const RIB_COUNT = 28;
  for (let i = 0; i < RIB_COUNT; i++) {
    const a = (i / RIB_COUNT) * TAU;
    const rib = add(group, ribGeo, ribMat, Math.cos(a) * (radius - 0.18), 7, Math.sin(a) * (radius - 0.18));
    rib.rotation.y = -a + Math.PI / 2;
  }
  const topRing = add(group, new THREE.TorusGeometry(radius - 0.15, 0.16, 8, 120), glowMat(floor.accent, 1.4), 0, 14.6, 0);
  topRing.rotation.x = Math.PI / 2;
  const midRail = add(group, new THREE.TorusGeometry(radius - 0.55, 0.09, 8, 120), glowMat(0x4a5c74, 0.5), 0, 1.25, 0);
  midRail.rotation.x = Math.PI / 2;

  // Embudo del cono invertido sobre la arena (identidad visual)
  const funnelMat = new THREE.MeshBasicMaterial({
    color: floor.accent, wireframe: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const funnel = add(group, new THREE.ConeGeometry(radius * 0.52, radius * 0.7, 14, 5, true), funnelMat, 0, radius * 0.36 + 13, 0);
  const funnelCore = add(group, new THREE.ConeGeometry(radius * 0.16, radius * 0.55, 10, 2, true), new THREE.MeshBasicMaterial({
    color: floor.color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }), 0, radius * 0.34 + 12.4, 0);

  // Partículas flotantes
  const PN = 240;
  const pPos = new Float32Array(PN * 3);
  const pSeed = [];
  for (let i = 0; i < PN; i++) {
    let a = 0, r = 0, x = 0, z = 0;
    for (let tries = 0; tries < 12; tries++) {
      a = Math.random() * TAU;
      r = Math.sqrt(Math.random()) * radius * 0.92;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      // Evitar partículas gigantes delante de la cámara en el cuarto seguro
      if (!inSafeZone(x, z, 5) || tries === 11) break;
    }
    pPos[i * 3] = x;
    pPos[i * 3 + 1] = 0.5 + Math.random() * 11;
    pPos[i * 3 + 2] = z;
    pSeed.push({ a, r, sp: 0.2 + Math.random() * 0.5, ph: Math.random() * TAU, y: pPos[i * 3 + 1] });
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: floor.accent, size: 0.17, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  group.add(particles);

  // Pilares (obstáculos; el Minotauro puede chocar con ellos)
  const obstacles = [];
  const pillarMat = mat(0x1c2534, { roughness: 0.6, metalness: 0.5 });
  if (floor.n >= 3) {
    const count = floor.n >= 5 ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + 0.42;
      const x = Math.cos(a) * radius * 0.6;
      const z = Math.sin(a) * radius * 0.6;
      if (inSafeZone(x, z, 3.2)) continue;
      add(group, new THREE.CylinderGeometry(1.25, 1.5, 9, 8), pillarMat, x, 4.5, z);
      add(group, new THREE.CylinderGeometry(1.32, 1.32, 0.35, 8), glowMat(floor.accent, 1.2), x, 8.9, z);
      add(group, new THREE.TorusGeometry(1.55, 0.1, 6, 24), glowMat(floor.color, 0.9), x, 0.1, z).rotation.x = Math.PI / 2;
      obstacles.push({ x, z, r: 1.65, pillar: true });
    }
  }
  // Decoración perimetral (tuberías, depósitos, cristales)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2;
    const rr = radius * (0.84 + (i % 3) * 0.035);
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (inSafeZone(x, z, 3.6) || Math.hypot(x, z + radius * 0.62) < 6.5) continue;
    if (i % 3 === 0) {
      const tank = add(group, new THREE.CylinderGeometry(1.5, 1.5, 4.2, 12), mat(0x232c3b, { metalness: 0.6, roughness: 0.4 }), x, 2.1, z);
      add(group, new THREE.TorusGeometry(1.53, 0.07, 6, 20), glowMat(floor.accent, 1), x, 3.2, z).rotation.x = Math.PI / 2;
      add(group, new THREE.TorusGeometry(1.53, 0.07, 6, 20), glowMat(floor.color, 1), x, 1.0, z).rotation.x = Math.PI / 2;
      tank.rotation.y = a;
    } else if (i % 3 === 1) {
      const pipe = add(group, new THREE.TorusGeometry(2.6, 0.16, 6, 16, Math.PI), glowMat(floor.color, 0.55), x, 0.6, z);
      pipe.rotation.y = -a + Math.PI / 2;
    } else {
      const crystal = add(group, new THREE.OctahedronGeometry(0.9 + (i % 4) * 0.25), glowMat(floor.accent, 0.9, { transparent: true, opacity: 0.85 }), x, 1.2, z);
      crystal.rotation.y = a;
      crystal.scale.y = 1.9;
    }
  }

  // Cuarto seguro + ascensor (safePos/safeR ya se calcularon al inicio)
  const safeMat = glowMat(0x2bd67b, 0.32, { transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const safeDisc = add(group, new THREE.CircleGeometry(safeR, 48), new THREE.MeshBasicMaterial({ color: 0x0f3a2a, transparent: true, opacity: 0.55, depthWrite: false }), safePos.x, 0.04, safePos.z);
  safeDisc.rotation.x = -Math.PI / 2;
  const safeRing = add(group, new THREE.TorusGeometry(safeR, 0.11, 6, 64), safeMat, safePos.x, 0.08, safePos.z);
  safeRing.rotation.x = Math.PI / 2;

  const elev = new THREE.Group();
  elev.position.set(0, 0, radius - Math.min(4.2, radius * 0.12));
  add(elev, new THREE.CylinderGeometry(2.3, 2.5, 0.35, 28), mat(0x243041, { metalness: 0.7, roughness: 0.3 }), 0, 0.18, 0);
  const elevPadMat = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.85, toneMapped: false });
  const elevPad = add(elev, new THREE.CylinderGeometry(1.85, 1.85, 0.06, 28), elevPadMat, 0, 0.39, 0);
  const elevBeamMat = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const elevBeam = add(elev, new THREE.CylinderGeometry(1.7, 1.9, 11, 24, 1, true), elevBeamMat, 0, 5.8, 0);
  group.add(elev);

  // Compuerta de la arena (aparece al completar la misión)
  const gate = new THREE.Group();
  gate.position.set(0, 0, -radius * 0.62);
  const gateMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, toneMapped: false });
  const gateArch = add(gate, new THREE.TorusGeometry(2.8, 0.22, 8, 40, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false }), 0, 0.1, 0);
  gateArch.rotation.z = 0;
  const gateFill = add(gate, new THREE.CircleGeometry(2.65, 32, 0, Math.PI), new THREE.MeshBasicMaterial({
    color: 0xffb347, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }), 0, 0.1, 0);
  gateFill.scale.y = -1;
  add(gate, new THREE.BoxGeometry(6.6, 0.22, 0.9), mat(0x3a2a14, { metalness: 0.6 }), 0, 0.11, 0);
  gate.visible = false;
  group.add(gate);

  // Piscina de luz del jefe (decorativa)
  const bossRing = add(group, new THREE.TorusGeometry(radius * 0.36, 0.12, 6, 80), glowMat(floor.color, 1.2), 0, 0.07, -radius * 0.18);
  bossRing.rotation.x = Math.PI / 2;
  bossRing.visible = false;

  function setElevator(active) {
    const c = active ? 0x35e08c : 0xff5a4d;
    elevPadMat.color.setHex(c);
    elevBeamMat.color.setHex(c);
    elevBeamMat.opacity = active ? 0.3 : 0.12;
  }
  function setGate(open) {
    gate.visible = open;
    bossRing.visible = open;
  }

  let time = 0;
  function update(dt) {
    time += dt;
    funnel.rotation.y += dt * 0.07;
    funnelCore.rotation.y -= dt * 0.12;
    const w = 1 + Math.sin(time * 1.8) * 0.04;
    funnelCore.scale.set(w, 1, w);
    fill.intensity = 150 + Math.sin(time * 2.2) * 40;
    ringMat.opacity = 0.42 + Math.sin(time * 1.6) * 0.16;
    particles.rotation.y += dt * 0.014;
    for (let i = 0; i < PN; i++) {
      const s = pSeed[i];
      const y = (pPos[i * 3 + 1] + dt * s.sp) % 12;
      pPos[i * 3 + 1] = 0.4 + y;
      pPos[i * 3] = Math.cos(s.a + time * 0.05 + Math.sin(time * 0.4 + s.ph) * 0.05) * s.r;
      pPos[i * 3 + 2] = Math.sin(s.a + time * 0.05 + Math.sin(time * 0.4 + s.ph) * 0.05) * s.r;
    }
    pGeo.attributes.position.needsUpdate = true;
    if (gate.visible) gateFill.material.opacity = 0.22 + Math.sin(time * 3.2) * 0.1;
  }

  return {
    group, floor, radius, accent, accent2, fogColor, safePos, safeR, elev, gate, obstacles,
    setElevator, setGate, update,
  };
}

/* -------------------------------------------------------------------------- */
/* Jugador                                                                     */
/* -------------------------------------------------------------------------- */
export function makePlayer() {
  const group = new THREE.Group();
  const suit = mat(0x1a3a52, { metalness: 0.6, roughness: 0.35, emissive: 0x0a2236, emissiveIntensity: 0.6 });
  const dark = mat(0x0d1520, { metalness: 0.5, roughness: 0.5 });

  const legL = add(group, new THREE.CapsuleGeometry(0.14, 0.5, 4, 8), dark, -0.17, 0.45, 0);
  const legR = add(group, new THREE.CapsuleGeometry(0.14, 0.5, 4, 8), dark, 0.17, 0.45, 0);
  add(group, new THREE.CapsuleGeometry(0.3, 0.55, 5, 12), suit, 0, 1.08, 0);
  add(group, new THREE.SphereGeometry(0.3, 6, 4), mat(0x233a52, { metalness: 0.7, roughness: 0.3 }), 0, 1.45, -0.06).scale.set(1, 0.55, 1);
  const helmet = add(group, new THREE.SphereGeometry(0.27, 14, 10), mat(0x20384d, { metalness: 0.65, roughness: 0.3 }), 0, 1.68, 0);
  helmet.scale.set(0.95, 1.02, 1.02);
  add(group, new THREE.BoxGeometry(0.34, 0.11, 0.08), new THREE.MeshBasicMaterial({ color: 0x7df0ff, toneMapped: false }), 0, 1.70, -0.25);
  // Mochila criogénica / propulsor
  add(group, new THREE.BoxGeometry(0.46, 0.56, 0.26), dark, 0, 1.19, 0.32);
  const packGlow = add(group, new THREE.BoxGeometry(0.3, 0.08, 0.05), glowMat(0x59e6ff, 2.2), 0, 1.32, 0.47);
  // Brazo y pistola
  const arm = add(group, new THREE.CapsuleGeometry(0.1, 0.42, 4, 8), suit, 0.36, 1.2, -0.2);
  arm.rotation.x = -1.15;
  const gun = new THREE.Group();
  gun.position.set(0.34, 1.24, -0.5);
  add(gun, new THREE.BoxGeometry(0.1, 0.14, 0.62), mat(0x141c28, { metalness: 0.75, roughness: 0.3 }), 0, 0, -0.1);
  add(gun, new THREE.BoxGeometry(0.07, 0.07, 0.3), glowMat(0x59e6ff, 2.0), 0, 0.09, -0.1);
  add(gun, new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), dark, 0, 0.0, -0.5).rotation.x = Math.PI / 2;
  group.add(gun);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.0, -0.64);
  gun.add(muzzle);

  // Escudo frontal (burbuja translúcida de 120°)
  const shield = new THREE.Group();
  shield.position.set(0, 1.15, -1.2);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x59e0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  add(shield, new THREE.SphereGeometry(1.55, 22, 12, Math.PI / 2 - 1.05, 2.1, 0.35, Math.PI - 0.7), arcMat, 0, 0.15, 0);
  const arc = add(shield, new THREE.TorusGeometry(1.5, 0.045, 6, 32, 2.1), new THREE.MeshBasicMaterial({ color: 0xa8f4ff, toneMapped: false }), 0, 0.15, 0);
  arc.rotation.x = Math.PI / 2;
  arc.rotation.z = Math.PI / 2 - 1.05;
  const hex = add(shield, new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshBasicMaterial({ color: 0x59e0ff, wireframe: true, transparent: true, opacity: 0.25, toneMapped: false }), 0, 0.15, 0);
  hex.scale.set(1, 0.9, 0.35);
  arc.userData.shieldArc = true;
  shield.visible = false;
  group.add(shield);

  return {
    group, gun, muzzle, shield, packGlow, legL, legR, shieldMat: arcMat, shieldArc: arc,
    setShield(v) { shield.visible = v; },
    hurtFlash: 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Enemigos comunes                                                            */
/* -------------------------------------------------------------------------- */
export function makeSpider(accentColor = 0xff5a4d) {
  const group = new THREE.Group();
  const shell = mat(0x241832, { metalness: 0.45, roughness: 0.55, emissive: accentColor, emissiveIntensity: 0.08 });
  const body = add(group, new THREE.SphereGeometry(0.42, 10, 8), shell, 0, 0.5, 0.05);
  body.scale.set(0.9, 0.62, 1.15);
  add(group, new THREE.SphereGeometry(0.24, 8, 6), mat(0x120c1c, { metalness: 0.4, roughness: 0.5 }), 0, 0.46, -0.4);
  const eyeMat = new THREE.MeshBasicMaterial({ color: accentColor, toneMapped: false });
  add(group, new THREE.SphereGeometry(0.06, 6, 5), eyeMat, -0.1, 0.5, -0.61);
  add(group, new THREE.SphereGeometry(0.06, 6, 5), eyeMat, 0.1, 0.5, -0.61);
  add(group, new THREE.SphereGeometry(0.2, 8, 6), glowMat(accentColor, 1.5), 0, 0.64, 0.28).scale.set(1, 0.6, 0.8);
  const legs = [];
  const legMat = mat(0x1a1226, { metalness: 0.5, roughness: 0.5 });
  const legGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.95, 5);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const k = i % 4;
    const leg = add(group, legGeo, legMat, side * 0.42, 0.44, -0.3 + k * 0.22);
    leg.rotation.z = side * (1.0 + (k % 2) * 0.1);
    leg.rotation.x = (k - 1.5) * 0.22;
    legs.push(leg);
  }
  return { group, legs, eyes: eyeMat };
}

export function makePinzatento(scale = 1) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const shell = mat(0x0f4f5c, { metalness: 0.55, roughness: 0.4, emissive: 0x0a3a44, emissiveIntensity: 0.5 });
  const shell2 = mat(0x2a1f4e, { metalness: 0.5, roughness: 0.45 });
  const body = add(group, new THREE.SphereGeometry(0.95, 14, 10), shell, 0, 0.95, 0);
  body.scale.set(1.05, 0.62, 0.92);
  add(group, new THREE.SphereGeometry(0.6, 12, 8), shell2, 0, 0.62, 0.1).scale.set(1, 0.55, 1);
  // Caparazón dorsal
  add(group, new THREE.ConeGeometry(0.62, 0.55, 8), shell2, 0, 1.45, 0.12);
  // Ojos y orbe débil en el dorso
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
  add(group, new THREE.SphereGeometry(0.08, 6, 5), eyeMat, -0.2, 0.92, -0.84);
  add(group, new THREE.SphereGeometry(0.08, 6, 5), eyeMat, 0.2, 0.92, -0.84);
  const core = add(group, new THREE.SphereGeometry(0.18, 8, 6), glowMat(0x9d7bff, 2.0), 0, 1.32, 0.52);
  core.userData.weakspot = true;
  // Pinzas
  const claws = [];
  for (const side of [-1, 1]) {
    const claw = new THREE.Group();
    claw.position.set(side * 0.95, 0.85, -0.55);
    const armMesh = add(claw, new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), shell, side * 0.25, 0.2, -0.35);
    armMesh.rotation.x = -1.2;
    armMesh.rotation.z = side * 0.4;
    add(claw, new THREE.ConeGeometry(0.24, 0.62, 8), shell2, side * 0.42, 0.42, -0.95).rotation.x = -Math.PI / 2 - 0.3;
    add(claw, new THREE.ConeGeometry(0.19, 0.5, 8), glowMat(0xffb347, 1.3), side * 0.42, 0.22, -0.92).rotation.x = -Math.PI / 2 + 0.35;
    group.add(claw);
    claws.push(claw);
  }
  // Tentáculos
  const tentacles = [];
  const tMat = mat(0x3a2a66, { metalness: 0.3, roughness: 0.6, emissive: 0x1a0f44, emissiveIntensity: 0.5 });
  for (let i = 0; i < 4; i++) {
    const t = add(group, new THREE.CylinderGeometry(0.06, 0.12, 0.8, 6), tMat, -0.45 + i * 0.3, 0.42, -0.55);
    t.rotation.x = -0.9 + (i % 2) * 0.3;
    t.rotation.z = (i - 1.5) * 0.35;
    tentacles.push(t);
  }
  return { group, claws, tentacles, core, eyeMat };
}

/* -------------------------------------------------------------------------- */
/* Jefes procedurales                                                          */
/* -------------------------------------------------------------------------- */
function makeHead(parent, x, y, z, size, headMat, accentColor, opts = {}) {
  const head = new THREE.Group();
  head.position.set(x, y, z);
  const skull = add(head, new THREE.SphereGeometry(size, 12, 9), headMat, 0, 0, 0);
  skull.scale.set(0.95, 0.85, 1.15);
  add(head, new THREE.BoxGeometry(size * 1.1, size * 0.45, size * 1.25), mat(0x10151f, { metalness: 0.6, roughness: 0.4 }), 0, -size * 0.42, -size * 0.35);
  const eyeColor = opts.eyeColor ?? accentColor;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor, toneMapped: false });
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(size * 0.16, 8, 6), eyeMat, sx * size * 0.42, size * 0.15, -size * 0.92);
    eye.userData.weakspot = true;
  }
  skull.userData.weakspot = true;
  for (const sx of [-1, 1]) {
    const horn = add(head, new THREE.ConeGeometry(size * 0.17, size * 0.9, 6), glowMat(accentColor, 1.2), sx * size * 0.5, size * 0.6, 0.05);
    horn.rotation.z = -sx * 0.5;
    horn.rotation.x = 0.35;
  }
  parent.add(head);
  return head;
}

export function makeBoss(key, color, accent) {
  const group = new THREE.Group();
  const bodyMat = mat(new THREE.Color(color).multiplyScalar(0.42).getHex(), { metalness: 0.55, roughness: 0.42, emissive: new THREE.Color(color).multiplyScalar(0.18).getHex(), emissiveIntensity: 0.8 });
  const armorMat = mat(0x161d2a, { metalness: 0.7, roughness: 0.32 });
  const glowM = glowMat(new THREE.Color(color).getHex(), 1.8);
  const refs = { group, heads: [], weakspots: [], glowM, bodyMat };

  if (key === 'cerbero') {
    const body = add(group, new THREE.SphereGeometry(1.9, 16, 12), bodyMat, 0, 2.1, 0.3);
    body.scale.set(1.25, 0.82, 1.0);
    for (let i = 0; i < 6; i++) {
      const leg = add(group, new THREE.CapsuleGeometry(0.28, 1.4, 4, 8), armorMat, i < 3 ? -1.25 : 1.25, 1.0, -1.1 + (i % 3) * 1.15);
      leg.rotation.z = (i < 3 ? -1 : 1) * 0.2;
      leg.rotation.x = (i % 3 - 1) * 0.25;
    }
    for (let i = 0; i < 3; i++) {
      const hx = (i - 1) * 1.25;
      const neck = add(group, new THREE.CylinderGeometry(0.3, 0.42, 1.8, 8), bodyMat, hx * 0.85, 3.0, -1.0);
      neck.rotation.x = -0.75;
      neck.rotation.z = hx * 0.16;
      const head = makeHead(group, hx * 1.2, 3.75, -2.05, 0.62, armorMat, color, { eyeColor: 0x6fd8ff });
      add(head, new THREE.ConeGeometry(0.2, 0.8, 6), armorMat, 0, 0.55, 0.15);
      refs.heads.push(head);
    }
    // Cola de cables
    for (let i = 0; i < 5; i++) {
      const seg = add(group, new THREE.CylinderGeometry(0.09, 0.06, 1.0, 6), glowM, (i - 2) * 0.25, 2.7 + i * 0.12, 2.3 + i * 0.35);
      seg.rotation.x = 0.9 - i * 0.15;
    }
  } else if (key === 'hidra') {
    add(group, new THREE.SphereGeometry(2.2, 14, 10), bodyMat, 0, 1.6, 0.4).scale.set(1.2, 0.9, 1.0);
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.6;
      const hx = Math.sin(a) * 2.6;
      const hz = -Math.cos(a) * 2.4;
      const neck = add(group, new THREE.CylinderGeometry(0.2, 0.42, 3.6, 7), bodyMat, hx * 0.6, 3.7, hz * 0.62);
      neck.rotation.z = -a * 0.55;
      neck.rotation.x = -0.55;
      const head = makeHead(group, hx, 5.45, hz - 0.3, 0.55, mat(0x1b3a24, { metalness: 0.35, roughness: 0.55, emissive: 0x14522c, emissiveIntensity: 0.7 }), color, { eyeColor: 0xd6ff6b });
      head.rotation.y = a * 0.9;
      refs.heads.push(head);
    }
    for (let i = 0; i < 4; i++) {
      const root = add(group, new THREE.CylinderGeometry(0.35, 0.1, 2.0, 6), armorMat, Math.cos(i * 1.57) * 1.6, 0.9, Math.sin(i * 1.57) * 1.4);
      root.rotation.z = Math.cos(i * 1.57) * 0.9;
      root.rotation.x = Math.sin(i * 1.57) * 0.9;
    }
  } else if (key === 'minotauro') {
    for (const sx of [-1, 1]) add(group, new THREE.CapsuleGeometry(0.42, 1.5, 4, 8), armorMat, sx * 0.62, 1.25, 0);
    add(group, new THREE.BoxGeometry(2.2, 2.1, 1.35), bodyMat, 0, 3.2, 0);
    add(group, new THREE.BoxGeometry(2.8, 0.6, 1.5), armorMat, 0, 4.05, 0);
    add(group, new THREE.OctahedronGeometry(0.42, 0), glowM, 0, 3.35, -0.72);
    for (const sx of [-1, 1]) {
      const arm = add(group, new THREE.CapsuleGeometry(0.3, 1.7, 4, 8), armorMat, sx * 1.75, 3.1, -0.15);
      arm.rotation.z = sx * 0.22;
      arm.rotation.x = -0.35;
    }
    const head = makeHead(group, 0, 5.0, -0.15, 0.62, armorMat, accent, { eyeColor: 0xc9a7ff });
    const horns = [];
    for (const sx of [-1, 1]) {
      const horn = add(head, new THREE.ConeGeometry(0.24, 1.7, 6), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x6fa8ff, emissiveIntensity: 1.0, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.92 }), sx * 0.75, 0.62, -0.05);
      horn.rotation.z = -sx * 0.95;
      horn.rotation.x = -0.25;
      horn.userData.weakspot = true;
      horns.push(horn);
    }
    refs.heads.push(head);
    add(group, new THREE.ConeGeometry(0.3, 0.6, 5), armorMat, 0, 4.72, -0.7).rotation.x = Math.PI / 2;
  } else if (key === 'gorgona') {
    add(group, new THREE.SphereGeometry(2.1, 14, 10), bodyMat, 0, 1.4, 0.6).scale.set(1.1, 0.75, 1.0);
    for (let i = 0; i < 3; i++) {
      add(group, new THREE.SphereGeometry(1.5 - i * 0.32, 12, 8), bodyMat, 0, 1.9 + i * 0.9, 0.2 + i * 0.25);
    }
    add(group, new THREE.SphereGeometry(0.95, 12, 9), armorMat, 0, 4.35, -0.1).scale.set(1.05, 0.9, 1);
    const eye = add(group, new THREE.SphereGeometry(0.36, 10, 8), new THREE.MeshBasicMaterial({ color: color, toneMapped: false }), 0, 4.4, -0.96);
    eye.userData.weakspot = true;
    refs.weakspots.push(eye);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const sn = add(group, new THREE.ConeGeometry(0.16, 1.25, 5), glowM, Math.cos(a) * 0.95, 4.5 + Math.sin(a) * 0.75, 0.25 + Math.cos(a) * 0.35);
      sn.rotation.z = -a;
    }
    for (const sx of [-1, 1]) {
      const arm = add(group, new THREE.CapsuleGeometry(0.26, 1.5, 4, 8), armorMat, sx * 1.65, 3.5, -0.2);
      arm.rotation.z = sx * 0.5;
      arm.rotation.x = -0.5;
    }
    refs.heads.push({ position: new THREE.Vector3(0, 4.4, 0) });
  } else if (key === 'quimera') {
    add(group, new THREE.SphereGeometry(1.9, 14, 10), bodyMat, 0, 2.2, 0.4).scale.set(1.3, 0.85, 1.05);
    for (let i = 0; i < 4; i++) {
      add(group, new THREE.CapsuleGeometry(0.25, 1.5, 4, 8), armorMat, i < 2 ? -1.05 : 1.05, 1.2, i % 2 ? -0.7 : 1.2);
    }
    const lion = makeHead(group, 0, 3.2, -1.7, 0.62, armorMat, color, { eyeColor: 0xffb347 });
    const goat = makeHead(group, 0.1, 4.0, -0.1, 0.48, bodyMat, color, { eyeColor: 0xffe066 });
    goat.rotation.y = 0.5;
    const snake = makeHead(group, 0, 3.1, 2.5, 0.42, glowM, color, { eyeColor: 0xff6b5a });
    snake.rotation.y = Math.PI;
    refs.heads.push(lion, goat, snake);
    const t1 = add(group, new THREE.CylinderGeometry(0.18, 0.08, 2.6, 6), glowM, 0.5, 2.9, 2.0);
    t1.rotation.x = 0.9;
  } else if (key === 'leviatan') {
    add(group, new THREE.SphereGeometry(2.3, 16, 10), bodyMat, 0, 2.0, 0.3).scale.set(1.25, 0.86, 1.05);
    const mouth = add(group, new THREE.SphereGeometry(1.0, 12, 9), new THREE.MeshBasicMaterial({ color: color, toneMapped: false }), 0, 2.05, -1.85);
    mouth.scale.set(1, 0.85, 0.5);
    mouth.userData.weakspot = true;
    refs.weakspots.push(mouth);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const t1 = add(group, new THREE.CylinderGeometry(0.22, 0.42, 2.2, 7), bodyMat, Math.cos(a) * 2.2, 1.3, Math.sin(a) * 2.0 + 0.3);
      t1.rotation.z = Math.cos(a) * 1.0;
      t1.rotation.x = Math.sin(a) * 1.0;
      add(group, new THREE.ConeGeometry(0.2, 1.4, 6), glowM, Math.cos(a) * 3.7, 0.5, Math.sin(a) * 3.4 + 0.3).rotation.z = Math.cos(a) * 1.9;
    }
    for (let i = 0; i < 7; i++) {
      add(group, new THREE.ConeGeometry(0.13, 0.8, 5), glowM, -0.75 + i * 0.25, 2.6, -1.95).rotation.x = 0.5;
    }
    refs.heads.push({ position: new THREE.Vector3(0, 2.2, -1) });
  } else {
    // Ouroboros: anillo vertical con cabeza y cola
    const ring = add(group, new THREE.TorusGeometry(3.1, 0.62, 12, 40), bodyMat, 0, 3.4, 0);
    refs.ring = ring;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const scalePlate = add(group, new THREE.OctahedronGeometry(0.42, 0), i % 2 ? glowM : armorMat, Math.cos(a) * 3.1, 3.4 + Math.sin(a) * 3.1, 0);
      refs.weakspots.push(scalePlate);
    }
    const head = makeHead(group, 0, 6.55, 0, 0.78, armorMat, color, { eyeColor: 0xff8a65 });
    refs.heads.push(head);
    const tail = add(group, new THREE.ConeGeometry(0.5, 2.4, 7), glowM, 0, 0.35, 0);
    tail.rotation.x = Math.PI;
    refs.tail = tail;
  }

  // Recolectar mallas con weakspot para el raycast
  group.traverse((o) => {
    if (o.isMesh && o.userData.weakspot) refs.weakspots.push(o);
  });
  return refs;
}

/* -------------------------------------------------------------------------- */
/* Objetos de misión, recogidas y proyectiles                                  */
/* -------------------------------------------------------------------------- */
const OBJECTIVE_COLORS = { panel: 0xffb347, vial: 0x7ee06b, prism: 0x8fb8ff, dish: 0x5aa9ff, forge: 0xff8a3d, pump: 0x3ddc97, console: 0xff3b4e, cache: 0xffd166 };

export function makeObjective(shape, colorHex) {
  const color = colorHex ?? OBJECTIVE_COLORS[shape] ?? 0xffb347;
  const group = new THREE.Group();
  const base = mat(0x1b2433, { metalness: 0.6, roughness: 0.4 });
  const glow = glowMat(color, 1.8);
  add(group, new THREE.CylinderGeometry(1.15, 1.4, 0.3, 10), base, 0, 0.15, 0);
  if (shape === 'panel' || shape === 'console') {
    add(group, new THREE.BoxGeometry(1.3, 1.5, 0.35), base, 0, 1.05, 0).rotation.x = shape === 'console' ? -0.35 : 0;
    add(group, new THREE.BoxGeometry(1.0, 0.9, 0.08), glow, 0, 1.15, -0.22).rotation.x = shape === 'console' ? -0.35 : 0;
    for (let i = 0; i < 3; i++) add(group, new THREE.BoxGeometry(1.1, 0.08, 0.08), mat(0x0b0f16), 0, 0.55 + i * 0.22, 0.22);
  } else if (shape === 'vial') {
    add(group, new THREE.CylinderGeometry(0.45, 0.45, 1.6, 12), glow, 0, 1.25, 0);
    add(group, new THREE.CylinderGeometry(0.52, 0.52, 0.18, 12), base, 0, 2.14, 0);
    add(group, new THREE.TorusGeometry(0.62, 0.06, 6, 20), glow, 0, 0.7, 0).rotation.x = Math.PI / 2;
  } else if (shape === 'prism') {
    add(group, new THREE.CylinderGeometry(0.5, 0.75, 1.3, 6), base, 0, 0.95, 0);
    const prism = add(group, new THREE.OctahedronGeometry(0.75, 0), glow, 0, 2.25, 0);
    prism.scale.y = 1.55;
    group.userData.spin = prism;
  } else if (shape === 'dish') {
    add(group, new THREE.CylinderGeometry(0.18, 0.24, 2.1, 8), base, 0, 1.35, 0);
    const dish = add(group, new THREE.SphereGeometry(1.05, 14, 8, 0, TAU, 0, Math.PI * 0.42), glow, 0, 2.55, 0);
    dish.rotation.x = -1.0;
    dish.material.side = THREE.DoubleSide;
    group.userData.spin = dish;
  } else if (shape === 'forge') {
    add(group, new THREE.BoxGeometry(1.8, 1.9, 1.6), base, 0, 1.25, 0);
    add(group, new THREE.BoxGeometry(1.0, 0.9, 0.1), glow, 0, 1.15, -0.83);
    add(group, new THREE.CylinderGeometry(0.3, 0.36, 1.5, 8), base, 0.6, 2.7, 0.2);
  } else if (shape === 'pump') {
    add(group, new THREE.CylinderGeometry(0.9, 0.95, 2.0, 12), base, 0, 1.3, 0);
    const wheel = add(group, new THREE.TorusGeometry(0.55, 0.09, 6, 18), glow, 0, 2.55, 0);
    wheel.rotation.x = Math.PI / 2;
    group.userData.spin = wheel;
    add(group, new THREE.CylinderGeometry(0.18, 0.18, 1.2, 8), glow, 0.95, 1.2, 0).rotation.z = 0.4;
  } else {
    add(group, new THREE.BoxGeometry(1.4, 1.1, 1.1), base, 0, 0.85, 0);
    add(group, new THREE.OctahedronGeometry(0.55, 0), glow, 0, 2.1, 0);
  }
  const beacon = add(group, new THREE.CylinderGeometry(0.06, 0.06, 7, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 3.8, 0);
  beacon.userData.beacon = true;
  return { group, color, glowMat: glow, beacon, shape, done: false, setDone(v) {
    this.done = v;
    beacon.visible = !v;
    glow.emissive.setHex(v ? 0x2bd67b : color);
    glow.emissiveIntensity = v ? 1.2 : 1.8;
  } };
}

export function makeNest() {
  const group = new THREE.Group();
  const egg = mat(0x4a2a4e, { roughness: 0.7, metalness: 0.15, emissive: 0x3a1840, emissiveIntensity: 0.6 });
  const s = add(group, new THREE.SphereGeometry(1.25, 12, 10), egg, 0, 1.2, 0);
  s.scale.set(1, 1.15, 1);
  const glow = add(group, new THREE.SphereGeometry(0.6, 10, 8), glowMat(0xff4d6d, 1.8), 0, 1.5, -0.7);
  glow.scale.set(1, 0.8, 0.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    add(group, new THREE.ConeGeometry(0.2, 0.9, 5), egg, Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9).rotation.z = Math.cos(a) * 0.6;
  }
  return { group, glow, hp: 120, maxHp: 120, focus: new THREE.Vector3(0, 1.4, 0) };
}

export function makePickup(kind) {
  const group = new THREE.Group();
  let mesh;
  if (kind === 'scrap') {
    mesh = add(group, new THREE.OctahedronGeometry(0.2, 0), glowMat(0xffc857, 2.4), 0, 0, 0);
    mesh.scale.y = 1.35;
  } else if (kind === 'ammo') {
    mesh = add(group, new THREE.BoxGeometry(0.42, 0.3, 0.3), glowMat(0x59e6ff, 1.9), 0, 0, 0);
  } else if (kind === 'medkit') {
    mesh = add(group, new THREE.BoxGeometry(0.42, 0.42, 0.42), glowMat(0x4dffa0, 1.9), 0, 0, 0);
    add(group, new THREE.BoxGeometry(0.24, 0.07, 0.45), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 0, 0, 0);
    add(group, new THREE.BoxGeometry(0.07, 0.24, 0.45), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 0, 0, 0);
  } else {
    mesh = add(group, new THREE.IcosahedronGeometry(0.24, 1), glowMat(0xffb347, 2.0), 0, 0, 0);
  }
  group.position.y = 0.7;
  return { group, mesh, kind };
}

export function makeProjectile(color) {
  const group = new THREE.Group();
  add(group, new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }), 0, 0, 0);
  add(group, new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0, 0);
  return group;
}

export function makeTentacle() {
  const group = new THREE.Group();
  const m = glowMat(0x9d7bff, 1.2, { transparent: true, opacity: 0.85 });
  add(group, new THREE.CylinderGeometry(0.11, 0.26, 1, 7), m, 0, 0, 0);
  return group;
}

/* -------------------------------------------------------------------------- */
/* Efectos ligeros: fogonazos, anillos de telegrafiado, líneas de disparo      */
/* -------------------------------------------------------------------------- */
export function makeRing(color, radius = 1, thickness = 0.07) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius - thickness, radius, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  return mesh;
}

export function makeBeam(color = 0x7df0ff) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

export const FX_COLORS = { laser: 0x7df0ff, acid: 0xa6ff5a, shard: 0xc9a7ff, plasma: 0xff8a3d, spore: 0x7ee06b, shield: 0x59e0ff, heal: 0x4dffa0 };

export { THREE };
