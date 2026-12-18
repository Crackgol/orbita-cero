/**
 * VÓRTICE-7 — escena 3D: render, constructores de mundo, criaturas y efectos.
 * Solo contiene presentación (Three.js). Las reglas viven en vortice/core.js.
 * Los modelos y mundos se reparten en models.js, world.js y world-props.js.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TAU, mat, glowMat, basicGlow, add, rod } from './three-helpers.js';

export { buildWorld } from './world.js';
export { makePlayer, makeSpider, makePinzatento, makeBoss } from './models.js';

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
/* Objetivos, nidos, recogibles y efectos                                     */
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
  const egg = mat(0x3b2a22, { roughness: 0.78, metalness: 0.08, emissive: 0x4a1208, emissiveIntensity: 0.4 });
  const eggDark = mat(0x241a16, { roughness: 0.85, metalness: 0.05 });
  const web = new THREE.MeshBasicMaterial({ color: 0x7a6a58, transparent: true, opacity: 0.55, depthWrite: false });
  // Telaraña de base
  const base = add(group, new THREE.CircleGeometry(1.5, 22), new THREE.MeshBasicMaterial({ color: 0x2a211a, transparent: true, opacity: 0.75, depthWrite: false }), 0, 0.015, 0);
  base.rotation.x = -Math.PI / 2;
  // Saco central grande con brillo interno
  const main = add(group, new THREE.SphereGeometry(0.78, 14, 11), egg, 0, 1.02, 0);
  main.scale.set(0.95, 1.28, 0.92);
  add(group, new THREE.SphereGeometry(0.55, 10, 8), eggDark, 0, 1.0, 0.18).scale.set(1, 1.25, 0.85);
  // Huevos menores alrededor
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.5;
    const rr = 0.72 + (i % 2) * 0.16;
    const e = add(group, new THREE.SphereGeometry(0.3 + (i % 2) * 0.07, 9, 7), i % 2 ? eggDark : egg, Math.cos(a) * rr, 0.34 + (i % 2) * 0.1, Math.sin(a) * rr);
    e.scale.set(0.9, 1.25, 0.9);
    e.rotation.z = Math.cos(a) * 0.2;
  }
  // Grietas incandescentes del saco (sobre la superficie frontal, -Z)
  const glowMatN = glowMat(0xff5a2e, 2.2);
  const coreGlow = add(group, new THREE.SphereGeometry(0.26, 10, 8), glowMatN, 0, 1.0, -0.6);
  coreGlow.scale.set(1, 1.35, 0.5);
  for (let i = 0; i < 6; i++) {
    const x = -0.46 + i * 0.184;
    const y = 1.02 + ((i % 3) - 1) * 0.17;
    const nx = x / 0.74, ny = (y - 1.02) / 1.0;
    const z = -0.72 * Math.sqrt(Math.max(0.06, 1 - nx * nx - ny * ny)) - 0.015;
    const crack = add(group, new THREE.BoxGeometry(0.045, 0.34 + (i % 2) * 0.16, 0.06), glowMatN, x, y, z);
    crack.rotation.z = (i - 2.5) * 0.16;
    crack.rotation.y = x * 1.0;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.9;
    const ex = Math.cos(a) * 0.8, ez = Math.sin(a) * 0.8;
    const small = add(group, new THREE.BoxGeometry(0.035, 0.22, 0.04), glowMatN, ex, 0.38, ez);
    small.rotation.z = Math.cos(a) * 0.3; small.rotation.y = -a;
  }
  // Raíces y pinchos
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    const root = add(group, new THREE.ConeGeometry(0.1, 0.62, 4), eggDark, Math.cos(a) * 1.02, 0.28, Math.sin(a) * 1.02);
    root.rotation.z = Math.cos(a) * 0.75; root.rotation.x = Math.sin(a) * 0.75;
  }
  // Hilos de telaraña
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.9;
    rod(group, Math.cos(a) * 1.42, 0.02, Math.sin(a) * 1.42, Math.cos(a) * 0.5, 0.55 + (i % 2) * 0.2, Math.sin(a) * 0.5, 0.014, web, 4);
  }
  return { group, glow: coreGlow, hp: 120, maxHp: 120, focus: new THREE.Vector3(0, 1.35, 0) };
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
