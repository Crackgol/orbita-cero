/**
 * VÓRTICE-7 — mundos de los 7 pisos según el arte conceptual:
 * 1 estación orbital · 2 invernadero contaminado · 3 caverna de cristal ·
 * 4 observatorio espacial · 5 fundición de lava · 6 cámaras inundadas · 7 el núcleo.
 */
import * as THREE from 'three';
import { TAU, mat, glowMat, basicGlow, add, rod, hash } from './three-helpers.js';
import {
  crate, consoleProp, tank, crystalCluster, dish, furnace, pump, hazardRing,
  makeSpaceTexture, spaceWindow,
} from './world-props.js';

const THEMES = {
  1: { tint: 0x4a6480, wall: 0x162536, hemiSky: 0xd9eeff, hemiGround: 0x16202c, hemiI: 1.22, keyI: 1.6, coreCol: 0x9ff2ff, coreEm: 0x3fa8e0, ringCol: 0xffb347, particle: 0x8fe6ff, pSize: 0.15, pOp: 0.72, pRise: 0.45, pSwirl: 0.05, strip: 0x59d6ff },
  2: { tint: 0x2f4a36, wall: 0x0f1e15, hemiSky: 0xc8f5d0, hemiGround: 0x07120a, hemiI: 0.85, keyI: 1.15, coreCol: 0x9ff2ff, coreEm: 0x3fa8e0, ringCol: 0xff5a5a, particle: 0x9dff7a, pSize: 0.2, pOp: 0.8, pRise: 0.25, pSwirl: 0.06, strip: 0x7ee06b },
  3: { tint: 0x263c58, wall: 0x0b1422, hemiSky: 0xc2e8ff, hemiGround: 0x081018, hemiI: 0.9, keyI: 1.25, coreCol: 0x9ff2ff, coreEm: 0x3fa8e0, ringCol: 0xff5a5a, particle: 0x8fe0ff, pSize: 0.17, pOp: 0.8, pRise: 0.2, pSwirl: 0.07, strip: 0x6fd8ff },
  4: { tint: 0x283048, wall: 0x0a0f1e, hemiSky: 0xbcc8ff, hemiGround: 0x080a16, hemiI: 0.8, keyI: 1.1, coreCol: 0xa8f0ff, coreEm: 0x3f9fe0, ringCol: 0xff5a5a, particle: 0xffe2b0, pSize: 0.14, pOp: 0.65, pRise: 0.12, pSwirl: 0.035, strip: 0x7d8cff },
  5: { tint: 0x3a2c24, wall: 0x1a1210, hemiSky: 0xffd2a8, hemiGround: 0x160806, hemiI: 0.8, keyI: 1.1, coreCol: 0xffb45a, coreEm: 0xff6a1a, ringCol: 0xffc04a, particle: 0xffa447, pSize: 0.16, pOp: 0.85, pRise: 1.6, pSwirl: 0.04, strip: 0xff8a3d },
  6: { tint: 0x1d3f48, wall: 0x0a1b22, hemiSky: 0xb8f0f2, hemiGround: 0x041216, hemiI: 0.85, keyI: 1.1, coreCol: 0x9ff2ff, coreEm: 0x3fb8d0, ringCol: 0xff5a5a, particle: 0x8fffe6, pSize: 0.15, pOp: 0.8, pRise: 0.7, pSwirl: 0.06, strip: 0x3ddc97 },
  7: { tint: 0x35222a, wall: 0x190b12, hemiSky: 0xffc2c2, hemiGround: 0x140408, hemiI: 0.72, keyI: 0.95, coreCol: 0xa8f0ff, coreEm: 0x3f9fe0, ringCol: 0xff3b4e, particle: 0xff8070, pSize: 0.15, pOp: 0.8, pRise: 0.8, pSwirl: 0.08, strip: 0xff3b4e },
};

export function buildWorld(floor, radius) {
  const n = floor.n;
  const th = THEMES[n] || THEMES[1];
  const group = new THREE.Group();
  const accent = new THREE.Color(floor.color);
  const accent2 = new THREE.Color(floor.accent);
  const fogColor = floor.fog;
  const safePos = new THREE.Vector3(0, 0, radius - Math.min(11, radius * 0.3));
  const safeR = Math.min(7.2, radius * 0.3);
  const elevPos = new THREE.Vector3(0, 0, radius - Math.min(4.2, radius * 0.12));
  const gatePos = new THREE.Vector3(0, 0, -radius * 0.62);
  const inSafeZone = (x, z, margin = 2.6) => Math.hypot(x - safePos.x, z - safePos.z) < safeR + margin;
  const obstacles = [];
  const soft = [];
  const animators = [];
  const pulses = [];
  const coreBaseR = Math.min(3.4, Math.max(2.0, radius * 0.11));
  const coreR = coreBaseR * 0.54;
  const coreH = Math.min(11, 6.5 + radius * 0.09);

  /* ------------------------------ luces base ------------------------------ */
  group.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiI));
  const key = new THREE.DirectionalLight(0xdfeaff, th.keyI);
  key.position.set(12, 30, 14);
  group.add(key);
  const fill = new THREE.PointLight(floor.color, n === 7 ? 120 : 165, radius * 2.5, 1.4);
  fill.position.set(0, 9, 0);
  group.add(fill);
  const rim = new THREE.PointLight(floor.accent, 90, radius * 1.8, 1.6);
  rim.position.set(0, 5, -radius * 0.45);
  group.add(rim);
  const safeLight = new THREE.PointLight(0x3dffa0, 26, safeR * 2.6, 1.6);
  safeLight.position.set(safePos.x, 4.2, safePos.z);
  group.add(safeLight);

  /* ------------------------------- suelo ------------------------------- */
  const floorMat = mat(new THREE.Color(floor.fog).lerp(new THREE.Color(th.tint), 0.58), { roughness: 0.62, metalness: 0.42 });
  add(group, new THREE.CircleGeometry(radius, 96), floorMat, 0, 0, 0).rotation.x = -Math.PI / 2;

  // Losas radiales y anillos de guía
  const seamMat = basicGlow(0x0a1018, { transparent: true, opacity: 0.55 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1;
    const len = radius * 0.66;
    const seam = add(group, new THREE.BoxGeometry(0.08, 0.012, len), seamMat, Math.cos(a) * radius * 0.55, 0.012, Math.sin(a) * radius * 0.55);
    seam.rotation.y = -a + Math.PI / 2;
  }
  const ringMat = glowMat(floor.color, 0.85, { transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const ringFracs = n === 7 ? [0.36, 0.6, 0.82] : [0.2, 0.38, 0.56, 0.74, 0.88];
  for (const f of ringFracs) {
    const ring = add(group, new THREE.RingGeometry(radius * f - 0.06, radius * f + 0.06, 110), ringMat, 0, 0.02, 0);
    ring.rotation.x = -Math.PI / 2;
  }

  /* -------------------------------- muro -------------------------------- */
  const wallMat = mat(th.wall, { roughness: 0.82, metalness: 0.28, side: THREE.BackSide });
  add(group, new THREE.CylinderGeometry(radius, radius, 15, 96, 1, true), wallMat, 0, 7.5, 0);
  const steel = mat(0x1b2634, { roughness: 0.55, metalness: 0.6 });
  const ribMat = glowMat(th.strip, 1.05);
  const RIB_COUNT = n === 7 ? 20 : 24;
  for (let i = 0; i < RIB_COUNT; i++) {
    const a = (i / RIB_COUNT) * TAU + 0.08;
    const x = Math.cos(a) * (radius - 0.22), z = Math.sin(a) * (radius - 0.22);
    const rib = add(group, new THREE.BoxGeometry(0.3, 13.2, 0.42), steel, x, 6.8, z);
    rib.rotation.y = -a + Math.PI / 2;
    const strip = add(group, new THREE.BoxGeometry(0.09, 9.6, 0.1), ribMat, Math.cos(a) * (radius - 0.45), 7.0, Math.sin(a) * (radius - 0.45));
    strip.rotation.y = -a + Math.PI / 2;
  }
  for (const y of [3.35, 7.1]) {
    const band = add(group, new THREE.TorusGeometry(radius - 0.26, 0.14, 6, 110), steel, 0, y, 0);
    band.rotation.x = Math.PI / 2;
  }
  const baseRim = add(group, new THREE.TorusGeometry(radius - 0.3, 0.24, 6, 110), steel, 0, 0.35, 0);
  baseRim.rotation.x = Math.PI / 2;
  const topRing = add(group, new THREE.TorusGeometry(radius - 0.15, 0.16, 8, 120), glowMat(floor.accent, 1.4), 0, 14.6, 0);
  topRing.rotation.x = Math.PI / 2;
  const midRail = add(group, new THREE.TorusGeometry(radius - 0.55, 0.09, 8, 120), glowMat(0x4a5c74, 0.5), 0, 1.25, 0);
  midRail.rotation.x = Math.PI / 2;
  hazardRing(group, radius * 0.955, 0.028, 24, 0.3);

  // Embudo del cono invertido sobre la arena
  const funnelMat = new THREE.MeshBasicMaterial({
    color: floor.accent, wireframe: true, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const funnel = add(group, new THREE.ConeGeometry(radius * 0.52, radius * 0.7, 14, 5, true), funnelMat, 0, radius * 0.36 + 13, 0);
  const funnelCore = add(group, new THREE.ConeGeometry(radius * 0.16, radius * 0.55, 10, 2, true), new THREE.MeshBasicMaterial({
    color: floor.color, transparent: true, opacity: 0.36, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }), 0, radius * 0.34 + 12.4, 0);

  /* ----------------------------- colocadores ----------------------------- */
  function isSpotFree(x, z, r, o = {}) {
    if (inSafeZone(x, z, o.safeMargin ?? 3.2)) return false;
    if (Math.hypot(x - elevPos.x, z - elevPos.z) < (o.elevMargin ?? 5.0) + r) return false;
    if (Math.hypot(x - gatePos.x, z - gatePos.z) < (o.gateMargin ?? 5.2) + r) return false;
    if (Math.hypot(x, z) < coreBaseR + r + (o.coreMargin ?? 2.2)) return false;
    const gap = o.gap ?? 1.2;
    for (const it of obstacles) if (Math.hypot(x - it.x, z - it.z) < it.r + r + gap) return false;
    for (const it of soft) if (Math.hypot(x - it.x, z - it.z) < it.r + r + (o.softGap ?? 0.6)) return false;
    return true;
  }
  function ringSpots(o) {
    const out = [];
    const tries = (o.count || 1) * 7;
    for (let i = 0; i < tries && out.length < (o.count || 1); i++) {
      const a = (o.offset ?? 0) + i * 2.39996 + (hash(i * 3.7 + n * 11) - 0.5) * 0.55;
      const f = (o.frac ?? 0.6) + (hash(i * 5.1 + n * 7) - 0.5) * 2 * (o.fracJitter ?? 0.04);
      const x = Math.cos(a) * radius * f, z = Math.sin(a) * radius * f;
      if (Math.hypot(x, z) > radius * 0.86) continue;
      if (!isSpotFree(x, z, o.r ?? 1.5, o)) continue;
      out.push({ x, z, a });
      const entry = { x, z, r: o.r ?? 1.5 };
      if (o.soft) soft.push(entry); else if (o.obstacle !== false) obstacles.push(entry);
    }
    return out;
  }
  function perimeterSpots(count, frac, r, o = {}) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + (o.offset ?? 0.3);
      const f = frac + (hash(i * 4.3 + n * 5) - 0.5) * 0.03;
      const x = Math.cos(a) * radius * f, z = Math.sin(a) * radius * f;
      if (inSafeZone(x, z, o.safeMargin ?? 3.4)) continue;
      if (Math.hypot(x - gatePos.x, z - gatePos.z) < (o.gateMargin ?? 3.8)) continue;
      if (Math.hypot(x - elevPos.x, z - elevPos.z) < (o.elevMargin ?? 3.6)) continue;
      if (obstacles.some((it) => Math.hypot(x - it.x, z - it.z) < it.r + r + 0.6)) continue;
      if (soft.some((it) => Math.hypot(x - it.x, z - it.z) < it.r + r + 0.4)) continue;
      out.push({ x, z, a });
    }
    return out;
  }
  const faceCenter = (x, z) => Math.atan2(x, z);

  /* --------------------------- núcleo central --------------------------- */
  let coreCol;
  {
    coreCol = add(group, new THREE.CylinderGeometry(coreBaseR, coreBaseR * 1.08, 0.42, 28), mat(0x1d2735, { metalness: 0.65, roughness: 0.35 }), 0, 0.21, 0);
    const ringGlow = glowMat(th.ringCol, 1.6);
    add(group, new THREE.TorusGeometry(coreBaseR * 0.9, 0.1, 6, 48), ringGlow, 0, 0.45, 0).rotation.x = Math.PI / 2;
    pulses.push({ m: ringGlow, base: 1.6, amp: 0.5, sp: 2.2, ph: 0 });
    add(group, new THREE.TorusGeometry(coreBaseR * 0.62, 0.07, 6, 40), glowMat(th.coreEm, 1.3), 0, 0.5, 0).rotation.x = Math.PI / 2;
    // Columna de cristal
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8fe6ff, emissive: th.coreEm, emissiveIntensity: 0.55, transparent: true, opacity: 0.24, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false,
    });
    add(coreCol, new THREE.CylinderGeometry(coreR, coreR, coreH, 24, 1, true), glassMat, 0, 0.42 + coreH / 2, 0);
    const column = add(coreCol, new THREE.CylinderGeometry(coreR * 0.42, coreR * 0.42, coreH * 0.9, 14), basicGlow(th.coreCol, { transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.42 + coreH / 2, 0);
    // Cristal del corazón en el piso 7
    let crystal = null;
    if (n === 7) {
      crystal = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        const c = add(crystal, new THREE.OctahedronGeometry(0.34, 0), glowMat(0x9ff2ff, 2.0, { transparent: true, opacity: 0.9 }), Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24);
        c.scale.set(1, 2.4, 1); c.rotation.z = Math.cos(a) * 0.3; c.rotation.x = Math.sin(a) * 0.3;
      }
      crystal.position.set(0, 0.42 + coreH * 0.5, 0);
      coreCol.add(crystal);
    }
    for (const y of [0.8, coreH * 0.42, coreH * 0.78, coreH + 0.32]) {
      add(coreCol, new THREE.TorusGeometry(coreR * 1.08, 0.09, 6, 32), mat(0x263447, { metalness: 0.7, roughness: 0.3 }), 0, y, 0).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      add(coreCol, new THREE.BoxGeometry(0.16, coreH, 0.2), mat(0x1a2432, { metalness: 0.7, roughness: 0.35 }), Math.cos(a) * coreR * 1.02, 0.42 + coreH / 2, Math.sin(a) * coreR * 1.02).rotation.y = -a + Math.PI / 2;
    }
    add(coreCol, new THREE.CylinderGeometry(coreR * 1.15, coreR * 1.2, 0.5, 20), mat(0x202c3c, { metalness: 0.7, roughness: 0.32 }), 0, 0.42 + coreH + 0.2, 0);
    add(coreCol, new THREE.TorusGeometry(coreR * 0.82, 0.08, 6, 26), glowMat(th.coreCol, 1.5), 0, 0.42 + coreH + 0.46, 0).rotation.x = Math.PI / 2;
    const coreLight = new THREE.PointLight(th.coreCol, 60, radius * 1.3, 1.5);
    coreLight.position.set(0, 0.42 + coreH * 0.55, 0);
    coreCol.add(coreLight);
    obstacles.push({ x: 0, z: 0, r: coreBaseR * 0.82, core: true, pillar: true });
    animators.push((t) => {
      column.scale.x = column.scale.z = 1 + Math.sin(t * 2.6) * 0.12;
      coreLight.intensity = 55 + Math.sin(t * 2.6) * 18;
      if (crystal) crystal.rotation.y += 0.012;
    });
  }

  /* ------------------- cuarto seguro y ascensor ------------------- */
  const safeMat = glowMat(0x2bd67b, 0.32, { transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const safeDisc = add(group, new THREE.CircleGeometry(safeR, 48), new THREE.MeshBasicMaterial({ color: 0x0f3a2a, transparent: true, opacity: 0.55, depthWrite: false }), safePos.x, 0.04, safePos.z);
  safeDisc.rotation.x = -Math.PI / 2;
  const safeRing = add(group, new THREE.TorusGeometry(safeR, 0.11, 6, 64), safeMat, safePos.x, 0.09, safePos.z);
  safeRing.rotation.x = Math.PI / 2;
  const safeRing2 = add(group, new THREE.TorusGeometry(safeR * 0.82, 0.05, 5, 48), glowMat(0x6dffb0, 1.2), safePos.x, 0.075, safePos.z);
  safeRing2.rotation.x = Math.PI / 2;
  // Puesto seguro: dos consolas verdes a los lados del círculo (fuera de la zona de paso)
  for (const sx of [-1, 1]) {
    const cx = safePos.x + sx * (safeR + 1.7), cz = safePos.z + 0.4;
    if (Math.hypot(cx, cz) < radius - 1.2) {
      const c = consoleProp(group, cx, cz, faceCenter(cx, cz), 0x3dffa0);
      c.scale.setScalar(0.86);
    }
  }

  const elev = new THREE.Group();
  elev.position.copy(elevPos);
  add(elev, new THREE.CylinderGeometry(2.3, 2.5, 0.35, 28), mat(0x243041, { metalness: 0.7, roughness: 0.3 }), 0, 0.18, 0);
  add(elev, new THREE.TorusGeometry(2.5, 0.08, 6, 32), glowMat(floor.accent, 1.2), 0, 0.36, 0).rotation.x = Math.PI / 2;
  const elevPadMat = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.85, toneMapped: false });
  add(elev, new THREE.CylinderGeometry(1.85, 1.85, 0.06, 28), elevPadMat, 0, 0.39, 0);
  const elevBeamMat = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  add(elev, new THREE.CylinderGeometry(1.7, 1.9, 11, 24, 1, true), elevBeamMat, 0, 5.8, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    add(elev, new THREE.CylinderGeometry(0.16, 0.2, 1.1, 6), steel, Math.cos(a) * 2.45, 0.55, Math.sin(a) * 2.45);
    add(elev, new THREE.SphereGeometry(0.12, 6, 5), glowMat(floor.accent, 1.4), Math.cos(a) * 2.45, 1.16, Math.sin(a) * 2.45);
  }
  group.add(elev);

  // Compuerta de la arena
  const gate = new THREE.Group();
  gate.position.copy(gatePos);
  add(gate, new THREE.TorusGeometry(2.8, 0.22, 8, 40, Math.PI), basicGlow(0xffb347), 0, 0.1, 0);
  const gateFill = add(gate, new THREE.CircleGeometry(2.65, 32, 0, Math.PI), new THREE.MeshBasicMaterial({
    color: 0xffb347, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }), 0, 0.1, 0);
  gateFill.scale.y = -1;
  add(gate, new THREE.BoxGeometry(6.6, 0.22, 0.9), mat(0x3a2a14, { metalness: 0.6 }), 0, 0.11, 0);
  gate.visible = false;
  group.add(gate);

  const bossRing = add(group, new THREE.TorusGeometry(radius * 0.36, 0.12, 6, 80), glowMat(floor.color, 1.2), 0, 0.07, -radius * 0.18);
  bossRing.rotation.x = Math.PI / 2;
  bossRing.visible = false;

  /* --------------------------- temas por piso --------------------------- */
  if (n === 1) buildF1();
  else if (n === 2) buildF2();
  else if (n === 3) buildF3();
  else if (n === 4) buildF4();
  else if (n === 5) buildF5();
  else if (n === 6) buildF6();
  else buildF7();

  /* --------------------------- partículas --------------------------- */
  const PN = n === 7 ? 140 : 220;
  const pPos = new Float32Array(PN * 3);
  const pSeed = [];
  for (let i = 0; i < PN; i++) {
    let a = 0, r = 0, x = 0, z = 0;
    for (let tries = 0; tries < 12; tries++) {
      a = Math.random() * TAU;
      r = Math.sqrt(Math.random()) * radius * 0.92;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (!inSafeZone(x, z, 5) || tries === 11) break;
    }
    const y = 0.5 + Math.random() * 11;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pSeed.push({ a, r, sp: 0.2 + Math.random() * 0.6, ph: Math.random() * TAU, y });
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: th.particle, size: th.pSize, transparent: true, opacity: th.pOp, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  group.add(particles);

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
    fill.intensity = (n === 7 ? 112 : 155) + Math.sin(time * 2.2) * 36;
    ringMat.opacity = 0.42 + Math.sin(time * 1.6) * 0.14;
    particles.rotation.y += dt * 0.012;
    for (let i = 0; i < PN; i++) {
      const s = pSeed[i];
      const y = (pPos[i * 3 + 1] + dt * s.sp * th.pRise) % 12;
      pPos[i * 3 + 1] = 0.4 + y;
      const ang = s.a + time * th.pSwirl + Math.sin(time * 0.4 + s.ph) * 0.05;
      pPos[i * 3] = Math.cos(ang) * s.r;
      pPos[i * 3 + 2] = Math.sin(ang) * s.r;
    }
    pGeo.attributes.position.needsUpdate = true;
    for (const p of pulses) p.m.emissiveIntensity = p.base + Math.sin(time * p.sp + p.ph) * p.amp;
    for (const fn of animators) fn(time, dt);
    if (gate.visible) gateFill.material.opacity = 0.22 + Math.sin(time * 3.2) * 0.1;
  }

  /* ====================================================================== */
  /* Constructores temáticos                                                 */
  /* ====================================================================== */

  // PISO 1 — Estación orbital: acero azulado, cian, cajas, consolas y monitores
  function buildF1() {
    const crates = ringSpots({ count: 6, frac: 0.58, r: 1.55, offset: 0.45, gap: 1.9, fracJitter: 0.06 });
    crates.forEach((s, i) => {
      const sz = 1.55 + (i % 2) * 0.35;
      crate(group, s.x, s.z, sz, i % 3 === 0 ? 0x6f7a55 : 0x8a7442, hash(i + 3) * 1.2);
      if (i % 2 === 0) crate(group, s.x + 0.85, s.z + 0.35, sz * 0.72, 0x9a7c48, hash(i + 9) * 2);
    });
    const cons = ringSpots({ count: 4, frac: 0.7, r: 1.15, offset: 1.2, gap: 1.8, fracJitter: 0.03 });
    cons.forEach((s) => consoleProp(group, s.x, s.z, faceCenter(s.x, s.z), 0x5fe6ff));
    // Estaciones y tanques perimetrales
    perimeterSpots(12, 0.86, 0.9, { offset: 0.2 }).forEach((s, i) => {
      if (i % 4 === 0) tank(group, s.x, s.z, 3.4, 0.75, 0xffb347, 0x2b5d78);
      else if (i % 4 === 1) { crate(group, s.x, s.z, 1.3, 0x7d6a3e, s.a); crate(group, s.x + 0.9, s.z - 0.3, 0.95, 0x8a7442, s.a + 0.6); }
      else if (i % 4 === 2) consoleProp(group, s.x * 0.9, s.z * 0.9, faceCenter(s.x, s.z), i % 8 ? 0x5fe6ff : 0xffb347);
      else crate(group, s.x, s.z, 1.15, 0x6f7a55, s.a);
    });
    // Monitores de pared
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.25;
      const x = Math.cos(a) * (radius - 0.5), z = Math.sin(a) * (radius - 0.5);
      const g = new THREE.Group();
      g.position.set(x, 4.4 + (i % 3) * 0.8, z);
      g.rotation.y = -a - Math.PI / 2;
      add(g, new THREE.BoxGeometry(2.2, 1.25, 0.18), mat(0x18222f, { metalness: 0.6 }), 0, 0, 0);
      add(g, new THREE.BoxGeometry(1.8, 0.9, 0.06), glowMat(i % 4 === 3 ? 0xffb347 : 0x5fe6ff, 1.6), 0, 0, -0.12);
      add(g, new THREE.BoxGeometry(0.7, 0.12, 0.06), glowMat(0x8fe6ff, 1.2), -0.45, -0.25, -0.16);
      group.add(g);
    }
  }

  // PISO 2 — Invernadero contaminado: domo geodésico, enredaderas, charcos ácidos
  function buildF2() {
    const domeR = Math.min(10, Math.max(5.5, radius * 0.17));
    let spot = ringSpots({ count: 1, frac: 0.6, r: domeR * 0.72, offset: 3.35, gap: 1.4, coreMargin: 2.6, gateMargin: 6.5, softGap: 1.0 })[0];
    if (!spot) spot = ringSpots({ count: 1, frac: 0.52, r: domeR * 0.72, offset: 4.1, gap: 1.2, coreMargin: 2.2, gateMargin: 6.0, softGap: 1.0 })[0];
    if (spot) {
      const dome = new THREE.Group();
      dome.position.set(spot.x, 0, spot.z);
      add(dome, new THREE.CylinderGeometry(domeR * 1.02, domeR * 1.08, 0.6, 20), mat(0x24322a, { metalness: 0.4, roughness: 0.6 }), 0, 0.3, 0);
      const shell = add(dome, new THREE.SphereGeometry(domeR, 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({
        color: 0x4f9a6a, emissive: 0x1a4a2c, emissiveIntensity: 0.7, transparent: true, opacity: 0.22, roughness: 0.2, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false,
      }), 0, 0.6, 0);
      add(dome, new THREE.SphereGeometry(domeR, 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fe6b0, wireframe: true, transparent: true, opacity: 0.5, toneMapped: false }), 0, 0.6, 0);
      add(dome, new THREE.TorusGeometry(domeR, 0.13, 6, 32), glowMat(0x7ee06b, 1.4), 0, 0.62, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.4;
        add(dome, new THREE.SphereGeometry(0.55 + (i % 2) * 0.2, 8, 6), glowMat(0x9dff7a, 1.7), Math.cos(a) * domeR * 0.45, 1.1, Math.sin(a) * domeR * 0.45);
        const tr = add(dome, new THREE.CylinderGeometry(0.1, 0.16, 1.5, 6), mat(0x356a3a, { roughness: 0.7 }), Math.cos(a) * domeR * 0.45, 1.4, Math.sin(a) * domeR * 0.45);
        tr.rotation.z = Math.cos(a) * 0.3; tr.rotation.x = Math.sin(a) * 0.3;
      }
      const dl = new THREE.PointLight(0x7ee06b, 22, domeR * 3.2, 1.5);
      dl.position.set(0, domeR * 0.55, 0);
      dome.add(dl);
      group.add(dome);
    }
    // Troncos cubiertos de enredaderas
    ringSpots({ count: 4, frac: 0.56, r: 1.65, offset: 0.85, gap: 2.2, fracJitter: 0.05 }).forEach((s, i) => {
      const t = new THREE.Group();
      t.position.set(s.x, 0, s.z);
      const trunk = add(t, new THREE.CylinderGeometry(0.85, 1.25, 5.6 + (i % 2), 9), mat(0x3a2e22, { roughness: 0.8, metalness: 0.15 }), 0, 2.8 + (i % 2) * 0.5, 0);
      trunk.rotation.y = i;
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + i;
        rod(t, Math.cos(a) * 0.5, 0.8 + k * 1.1, Math.sin(a) * 0.5, Math.cos(a + 0.8) * 1.5, 1.9 + k * 1.25, Math.sin(a + 0.8) * 1.5, 0.15, mat(0x3e7a2e, { roughness: 0.7 }), 5, 0.08);
      }
      add(t, new THREE.SphereGeometry(1.5, 9, 7), mat(0x2f6a2c, { roughness: 0.75, emissive: 0x123a10, emissiveIntensity: 0.4 }), 0.2, 6.3 + (i % 2) * 0.5, 0).scale.set(1.25, 0.7, 1.15);
      add(t, new THREE.SphereGeometry(0.3, 7, 5), glowMat(0x9dff7a, 1.6), 0.9, 6.6, -0.5);
      group.add(t);
    });
    // Charcos ácidos
    ringSpots({ count: 4, frac: 0.66, r: 1.8, offset: 2.0, soft: true, gap: 1.6, softGap: 1.2 }).forEach((s, i) => {
      const pm = glowMat(0x86f05a, 1.15, { transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
      const pool = add(group, new THREE.CircleGeometry(1.6 + (i % 2) * 0.4, 22), pm, s.x, 0.03, s.z);
      pool.rotation.x = -Math.PI / 2;
      add(group, new THREE.TorusGeometry(1.7 + (i % 2) * 0.4, 0.07, 5, 22), glowMat(0xc8ff7a, 1.3), s.x, 0.045, s.z).rotation.x = Math.PI / 2;
      pulses.push({ m: pm, base: 1.15, amp: 0.35, sp: 1.7 + i * 0.4, ph: i });
    });
    // Enredaderas trepadoras por el muro
    for (let v = 0; v < 9; v++) {
      const a = (v / 9) * TAU + 0.22;
      const rr = radius - 0.75;
      const x0 = Math.cos(a) * rr, z0 = Math.sin(a) * rr;
      if (inSafeZone(x0, z0, 2.8)) continue;
      const vg = new THREE.Group();
      const vm = mat(0x3e6b2c, { roughness: 0.75 });
      const H = 6.5 + (v % 3) * 1.2;
      let px = x0, py = 0.1, pz = z0;
      for (let k = 1; k <= 6; k++) {
        const ny = 0.1 + (H * k) / 6;
        const sway = Math.sin(k * 1.4 + v) * 0.55;
        const nx = Math.cos(a) * (rr - 0.15 * k) - Math.sin(a) * sway;
        const nz = Math.sin(a) * (rr - 0.15 * k) + Math.cos(a) * sway;
        rod(vg, px, py, pz, nx, ny, nz, 0.13 - k * 0.01, vm, 6, 0.1 - k * 0.01);
        if (k % 2 === 0) {
          const leaf = add(vg, new THREE.SphereGeometry(0.34, 7, 5), mat(k % 4 ? 0x4a8a34 : 0x2f6a2c, { roughness: 0.7 }), nx, ny, nz);
          leaf.scale.set(1.3, 0.35, 0.85); leaf.rotation.y = a + k;
        }
        px = nx; py = ny; pz = nz;
      }
      const bud = add(vg, new THREE.SphereGeometry(0.24, 7, 5), glowMat(0x9dff7a, 1.5), px, py, pz);
      pulses.push({ m: bud.material, base: 1.5, amp: 0.4, sp: 1.4 + v * 0.2, ph: v });
      group.add(vg);
    }
    // Depósitos de esporas verdes
    perimeterSpots(8, 0.87, 0.9, { offset: 0.55 }).forEach((s, i) => {
      if (i % 2 === 0) tank(group, s.x, s.z, 3.2 + (i % 3) * 0.5, 0.8, 0x7ee06b, 0x9dff5a);
      else { crate(group, s.x, s.z, 1.2, 0x4a5a3a, s.a); add(group, new THREE.SphereGeometry(0.9, 8, 6), mat(0x356a2c, { roughness: 0.8 }), s.x, 1.55, s.z).scale.set(1.2, 0.4, 1.1); }
    });
    // Manchas de musgo en el suelo
    const mossMat = new THREE.MeshBasicMaterial({ color: 0x234a24, transparent: true, opacity: 0.5, depthWrite: false });
    for (let i = 0; i < 16; i++) {
      const a = hash(i * 3 + 1) * TAU, rr = radius * (0.34 + hash(i * 7 + 2) * 0.5);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (inSafeZone(x, z, 2.2) || Math.hypot(x, z) < coreBaseR + 2) continue;
      const p = add(group, new THREE.CircleGeometry(0.7 + hash(i + 5) * 1.3, 10), mossMat, x, 0.018, z);
      p.rotation.x = -Math.PI / 2;
    }
  }

  // PISO 3 — Caverna de cristal: racimos de cristales, láseres y dron Lumen
  function buildF3() {
    const clusters = ringSpots({ count: 6, frac: 0.6, r: 1.55, offset: 0.35, gap: 2.0, fracJitter: 0.07 });
    clusters.forEach((s, i) => crystalCluster(group, s.x, s.z, 1.15 + (i % 3) * 0.22, i + 1));
    perimeterSpots(10, 0.86, 1.0, { offset: 0.15 }).forEach((s, i) => {
      if (i % 3 === 0) crystalCluster(group, s.x, s.z, 0.85 + (i % 2) * 0.25, i + 11);
      else if (i % 3 === 1) crystallSmall(s.x, s.z, i);
      else { const c = crystalCluster(group, s.x, s.z, 0.7, i + 21); c.scale.setScalar(1); }
    });
    function crystallSmall(x, z, i) {
      const cm = new THREE.MeshStandardMaterial({ color: 0x7fe2ff, emissive: 0x4aa8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.88, roughness: 0.2, metalness: 0.2 });
      for (let k = 0; k < 3; k++) {
        const c = add(group, new THREE.ConeGeometry(0.22 + k * 0.05, 1.2 + k * 0.35, 5), cm, x + (k - 1) * 0.35, 0.7 + k * 0.16, z + (k % 2) * 0.3);
        c.rotation.z = (k - 1) * 0.28; c.rotation.x = ((i + k) % 2 ? 0.2 : -0.2);
      }
      add(group, new THREE.DodecahedronGeometry(0.55, 0), mat(0x1b2430, { roughness: 0.75 }), x, 0.2, z).scale.set(1.2, 0.5, 1.1);
    }
    // Red de láseres entre emisores
    const emitters = [];
    const pairs = [[-2.75, -1.05], [-0.55, 2.35], [2.95, 0.55]];
    let emIdx = 0;
    for (const [a0, a1] of pairs) {
      const pts = [];
      for (const a of [a0, a1]) {
        const x = Math.cos(a) * radius * 0.8, z = Math.sin(a) * radius * 0.8;
        const eh = 2.4 + (emIdx % 2) * 0.8;
        add(group, new THREE.CylinderGeometry(0.2, 0.34, eh, 7), mat(0x1e2a38, { metalness: 0.65, roughness: 0.4 }), x, eh / 2, z);
        add(group, new THREE.SphereGeometry(0.24, 8, 6), glowMat(0x7df0ff, 1.9), x, eh + 0.05, z);
        add(group, new THREE.TorusGeometry(0.34, 0.05, 5, 14), glowMat(0xa6c8ff, 1.3), x, 0.12, z).rotation.x = Math.PI / 2;
        pts.push(new THREE.Vector3(x, eh + 0.15, z));
        emIdx += 1;
      }
      const beam = rod(group, pts[0].x, pts[0].y, pts[0].z, pts[1].x, pts[1].y, pts[1].z, 0.035, glowMat(emIdx % 4 === 0 ? 0xff6b6b : 0x7df0ff, 2.6, { transparent: true, opacity: 0.75 }), 5);
      soft.push({ x: (pts[0].x + pts[1].x) / 2, z: (pts[0].z + pts[1].z) / 2, r: 0.4 });
    }
    // Dron Lumen flotante
    const drone = new THREE.Group();
    const dm = mat(0xd9e4ec, { metalness: 0.5, roughness: 0.3 });
    add(drone, new THREE.SphereGeometry(0.45, 12, 9), dm, 0, 0, 0).scale.set(1.05, 0.72, 1.2);
    add(drone, new THREE.CylinderGeometry(0.2, 0.26, 0.22, 10), mat(0x2b3a4a, { metalness: 0.6 }), 0, -0.3, 0);
    add(drone, new THREE.SphereGeometry(0.16, 8, 6), basicGlow(0x7df0ff), 0, -0.02, -0.46);
    add(drone, new THREE.TorusGeometry(0.62, 0.07, 6, 20), glowMat(0x7df0ff, 1.8), 0, 0.1, 0).rotation.x = Math.PI / 2;
    const cLight = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x7df0ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    cLight.position.set(0, -1.8, 0);
    drone.add(cLight);
    group.add(drone);
    animators.push((t) => {
      const a = t * 0.35;
      drone.position.set(Math.cos(a) * radius * 0.2, 2.7 + Math.sin(t * 1.7) * 0.3, Math.sin(a) * radius * 0.16);
      drone.rotation.y = -a + Math.PI / 2;
      cLight.material.opacity = 0.1 + Math.sin(t * 4) * 0.04;
    });
    // Placas de hielo/reflectores en el suelo
    const iceMat = new THREE.MeshBasicMaterial({ color: 0x2c5a7a, transparent: true, opacity: 0.32, depthWrite: false });
    for (let i = 0; i < 10; i++) {
      const a = hash(i * 5 + 1) * TAU, rr = radius * (0.36 + hash(i * 3 + 2) * 0.45);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (inSafeZone(x, z, 2.2) || Math.hypot(x, z) < coreBaseR + 2) continue;
      const p = add(group, new THREE.CircleGeometry(0.8 + hash(i) * 1.1, 6), iceMat, x, 0.017, z);
      p.rotation.x = -Math.PI / 2;
    }
  }

  // PISO 4 — Observatorio en ruinas: ventanales al espacio, antenas, burbuja de 5 m y escombros
  function buildF4() {
    const texA = makeSpaceTexture(false);
    const texB = makeSpaceTexture(true);
    const winW = Math.min(radius * 0.24, 10.5), winH = Math.min(3.6, 52 / Math.max(1, radius / 6));
    let wi = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.25;
      if (Math.abs(a - Math.PI / 2) < 0.5) continue;
      const broken = wi % 2 === 1;
      const win = spaceWindow(group, radius, a, 6.1 + (wi % 2) * 0.25, winW, winH + 0.5, broken ? texB : texA);
      if (broken) {
        // Vidrios rotos flotando frente al ventanal
        for (let k = 0; k < 3; k++) {
          const sh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.22 + k * 0.05, 0), new THREE.MeshBasicMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.55, toneMapped: false }));
          sh.position.set((k - 1) * 0.7, (k % 2 ? 0.4 : -0.5), 0.25 + k * 0.08);
          win.add(sh);
        }
      }
      wi += 1;
    }
    // Antenas parabólicas
    const dishes = ringSpots({ count: 3, frac: 0.6, r: 1.45, offset: 1.25, gap: 2.2, fracJitter: 0.06 });
    dishes.forEach((s, i) => dish(group, s.x, s.z, faceCenter(s.x, s.z), 1.05 + (i % 2) * 0.22));
    perimeterSpots(8, 0.86, 1.1, { offset: 0.4 }).forEach((s, i) => {
      if (i % 3 === 0) dish(group, s.x, s.z, faceCenter(s.x, s.z) + 0.4, 0.85);
      else if (i % 3 === 1) { crate(group, s.x, s.z, 1.3, 0x6a6f78, s.a); crate(group, s.x + 0.8, s.z + 0.3, 0.9, 0x7a6a52, s.a + 0.5); }
      else rubbleCluster(s.x, s.z, i + 4);
    });
    function rubbleCluster(x, z, seed) {
      const rm = mat(0x4a505c, { roughness: 0.85, metalness: 0.15 });
      for (let k = 0; k < 4; k++) {
        const r = 0.3 + hash(seed + k) * 0.45;
        const rock = add(group, new THREE.DodecahedronGeometry(r, 0), rm, x + (hash(seed + k * 3) - 0.5) * 2.4, r * 0.55, z + (hash(seed + k * 7) - 0.5) * 2.4);
        rock.rotation.set(hash(seed + k) * 3, hash(seed + k + 1) * 3, 0);
        rock.scale.y = 0.7;
      }
    }
    // Escombros dispersos
    for (let i = 0; i < 14; i++) {
      const a = hash(i * 3.1 + 2) * TAU, rr = radius * (0.32 + hash(i * 7.3 + 1) * 0.52);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (inSafeZone(x, z, 2.4) || Math.hypot(x, z) < coreBaseR + 2.2) continue;
      if (obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.8)) continue;
      rubbleCluster(x, z, 30 + i);
    }
    // Burbuja de escudo de 5 m (holograma verde-cian)
    const bs = ringSpots({ count: 1, frac: 0.52, r: 2.6, offset: 1.95, soft: true, gap: 2.4, softGap: 1.4, coreMargin: 2.4 })[0];
    if (bs) {
      const bubble = new THREE.Group();
      bubble.position.set(bs.x, 0, bs.z);
      const bm = new THREE.MeshBasicMaterial({ color: 0x6dffb0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const wire = new THREE.MeshBasicMaterial({ color: 0x8fffe0, wireframe: true, transparent: true, opacity: 0.32, toneMapped: false });
      add(bubble, new THREE.SphereGeometry(2.6, 18, 12), bm, 0, 0.05, 0);
      add(bubble, new THREE.IcosahedronGeometry(2.56, 1), wire, 0, 0.05, 0);
      add(bubble, new THREE.TorusGeometry(2.6, 0.06, 6, 40), glowMat(0x6dffb0, 1.5), 0, 0.1, 0).rotation.x = Math.PI / 2;
      add(bubble, new THREE.CylinderGeometry(0.12, 0.2, 1.3, 7), mat(0x2a3a44, { metalness: 0.6 }), 0, 0.65, 0);
      add(bubble, new THREE.SphereGeometry(0.14, 7, 5), basicGlow(0x8fffe0), 0, 1.35, 0);
      group.add(bubble);
      pulses.push({ m: bm, base: 0.12, amp: 0.05, sp: 2.0, ph: 1.2 });
    }
    // Esferas de polvo estelar en el ambiente
    const neb = new THREE.PointLight(0x8a6cff, 30, radius * 1.1, 1.6);
    neb.position.set(radius * 0.25, 7, -radius * 0.3);
    group.add(neb);
  }

  // PISO 5 — Fundición de lava: canales y charcos incandescentes, hornos con humo
  function buildF5() {
    const lavaMats = [];
    const lavaGeo = new THREE.BoxGeometry(0.72, 0.06, radius * 0.44);
    for (const a of [0.32, 2.5, 3.76, -0.84]) {
      const lm = glowMat(0xff6a1a, 2.1, { transparent: true, opacity: 0.95 });
      const ch = new THREE.Group();
      ch.position.set(Math.cos(a) * radius * 0.55, 0.035, Math.sin(a) * radius * 0.55);
      ch.rotation.y = -a + Math.PI / 2;
      add(ch, lavaGeo, lm, 0, 0, 0);
      add(ch, new THREE.BoxGeometry(1.15, 0.1, radius * 0.44), mat(0x2a211c, { metalness: 0.6, roughness: 0.5 }), 0, -0.03, 0);
      for (const sx of [-1, 1]) add(ch, new THREE.BoxGeometry(0.14, 0.22, radius * 0.44), glowMat(0xffc04a, 1.25), sx * 0.62, 0.08, 0);
      group.add(ch);
      lavaMats.push(lm);
    }
    // Charcos de lava
    ringSpots({ count: 3, frac: 0.68, r: 1.9, offset: 0.7, soft: true, gap: 1.8, softGap: 1.0 }).forEach((s, i) => {
      const pm = glowMat(0xff6a1a, 1.5, { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      const pool = add(group, new THREE.CircleGeometry(1.75 + (i % 2) * 0.35, 22), pm, s.x, 0.04, s.z);
      pool.rotation.x = -Math.PI / 2;
      add(group, new THREE.TorusGeometry(1.85 + (i % 2) * 0.35, 0.16, 6, 22), mat(0x2c231e, { metalness: 0.55, roughness: 0.55 }), s.x, 0.06, s.z).rotation.x = Math.PI / 2;
      pulses.push({ m: pm, base: 1.5, amp: 0.45, sp: 2.0 + i * 0.5, ph: i });
    });
    // Hornos con chimenea y humo
    const puffs = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x8a8a90, transparent: true, opacity: 0.3, depthWrite: false });
    const furn = ringSpots({ count: 3, frac: 0.63, r: 2.0, offset: 2.6, gap: 2.6, fracJitter: 0.05 });
    furn.forEach((s, i) => {
      const f = furnace(group, s.x, s.z, 1.08 + (i % 2) * 0.2, faceCenter(s.x, s.z));
      for (let k = 0; k < 3; k++) {
        const puff = add(group, new THREE.SphereGeometry(0.45 + k * 0.14, 7, 5), smokeMat.clone(), s.x + Math.cos(faceCenter(s.x, s.z)) * 0.35, 6.6, s.z + Math.sin(faceCenter(s.x, s.z)) * 0.35);
        puff.scale.set(1, 0.75, 1);
        puffs.push({ mesh: puff, ph: (k / 3) * 2.2 + i, x: puff.position.x, z: puff.position.z });
      }
    });
    animators.push((t) => {
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const u = ((t * 0.22 + p.ph) % 1 + 1) % 1;
        p.mesh.position.set(p.x + Math.sin(t * 0.8 + i) * 0.5 * u, 6.6 + u * 4.6, p.z + Math.cos(t * 0.7 + i) * 0.5 * u);
        const sc = 0.7 + u * 1.5; p.mesh.scale.set(sc, sc * 0.7, sc);
        p.mesh.material.opacity = 0.32 * (1 - u) * Math.min(1, u * 7);
      }
      for (let i = 0; i < lavaMats.length; i++) lavaMats[i].emissiveIntensity = 2.0 + Math.sin(t * 2.4 + i * 1.3) * 0.45;
    });
    // Caídas de lava en el muro y tuberías
    for (const a of [-2.55, -0.45, 2.4]) {
      const x = Math.cos(a) * radius * 0.92, z = Math.sin(a) * radius * 0.92;
      const fg = new THREE.Group();
      fg.position.set(x, 0, z);
      fg.rotation.y = -a - Math.PI / 2;
      add(fg, new THREE.PlaneGeometry(1.6, 7.2), glowMat(0xff6a1a, 2.0, { transparent: true, opacity: 0.9, side: THREE.DoubleSide }), 0, 3.7, 0);
      add(fg, new THREE.PlaneGeometry(0.6, 7.2), glowMat(0xffd27a, 2.2, { transparent: true, opacity: 0.8, side: THREE.DoubleSide }), 0, 3.7, 0.06);
      add(fg, new THREE.BoxGeometry(2.0, 0.4, 0.6), mat(0x2a211c, { metalness: 0.6, roughness: 0.5 }), 0, 7.45, 0.15);
      group.add(fg);
    }
    // Yunque/crisol y cajas de fundición perimetrales
    perimeterSpots(8, 0.86, 1.0, { offset: 0.4 }).forEach((s, i) => {
      if (i % 3 === 0) {
        add(group, new THREE.CylinderGeometry(0.9, 0.7, 0.85, 10), mat(0x2a221e, { metalness: 0.6, roughness: 0.5 }), s.x, 0.43, s.z);
        const lm = glowMat(0xffb038, 1.8, { transparent: true, opacity: 0.92 });
        add(group, new THREE.CylinderGeometry(0.72, 0.72, 0.08, 10), lm, s.x, 0.88, s.z);
        pulses.push({ m: lm, base: 1.8, amp: 0.4, sp: 2.5 + i, ph: i });
      } else if (i % 3 === 1) crate(group, s.x, s.z, 1.25, 0x5a4636, s.a);
      else tank(group, s.x, s.z, 2.7, 0.7, 0xffb347, 0xff6a1a);
    });
  }

  // PISO 6 — Cámaras inundadas: agua, cascadas, bombas, pasarelas y coral bioluminiscente
  function buildF6() {
    const coralCols = [0x66e6ff, 0x9d7bff, 0x4dffc3, 0x59d6ff, 0xff8ad0];
    // Lámina de agua
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0e5a66, emissive: 0x0a2c36, emissiveIntensity: 0.5, transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.5, depthWrite: false,
    });
    add(group, new THREE.CircleGeometry(radius * 0.985, 72), waterMat, 0, 0.052, 0).rotation.x = -Math.PI / 2;
    // Ondas
    const ripples = [];
    const ripMat = new THREE.MeshBasicMaterial({ color: 0x7df0ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let i = 0; i < 5; i++) {
      const a = hash(i * 3 + 1) * TAU, rr = radius * (0.3 + hash(i * 5 + 2) * 0.45);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (inSafeZone(x, z, 2.4) || Math.hypot(x, z) < coreBaseR + 1.8) continue;
      const m = add(group, new THREE.RingGeometry(0.85, 1.0, 28), ripMat.clone(), x, 0.07, z);
      m.rotation.x = -Math.PI / 2;
      ripples.push({ m, ph: i * 1.3 });
    }
    animators.push((t) => {
      for (const r of ripples) {
        const u = ((t * 0.22 + r.ph) % 1 + 1) % 1;
        const s = 0.4 + u * 3.2;
        r.m.scale.set(s, s, s);
        r.m.material.opacity = 0.35 * (1 - u);
      }
    });
    // Cascadas en el muro
    const falls = [];
    for (const a of [-2.5, -0.55, 2.55]) {
      const x = Math.cos(a) * radius * 0.9, z = Math.sin(a) * radius * 0.9;
      if (inSafeZone(x, z, 2.0)) continue;
      const fg = new THREE.Group();
      fg.position.set(x, 0, z);
      fg.rotation.y = -a - Math.PI / 2;
      const wm = new THREE.MeshBasicMaterial({ color: 0x9fefff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const fall = add(fg, new THREE.PlaneGeometry(2.3, 8.4), wm, 0, 4.6, 0);
      add(fg, new THREE.PlaneGeometry(0.8, 8.4), new THREE.MeshBasicMaterial({ color: 0xe8ffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 4.6, 0.05);
      add(fg, new THREE.BoxGeometry(2.8, 0.45, 0.75), mat(0x26343e, { metalness: 0.6, roughness: 0.45 }), 0, 8.75, 0.15);
      for (const sx of [-1, 1]) add(fg, new THREE.CylinderGeometry(0.1, 0.1, 8.4, 6), mat(0x2a3a42, { metalness: 0.5 }), sx * 1.22, 4.5, 0.08);
      const splash = add(fg, new THREE.TorusGeometry(1.5, 0.12, 6, 22), glowMat(0xaef6ff, 1.5), 0, 0.12, 0);
      splash.rotation.x = Math.PI / 2;
      const foam = add(fg, new THREE.CircleGeometry(1.5, 18), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }), 0, 0.075, 0);
      foam.rotation.x = -Math.PI / 2;
      group.add(fg);
      falls.push({ m: wm, splash, foam, ph: a });
      const fl = new THREE.PointLight(0x66e6ff, 18, radius * 0.8, 1.6);
      fl.position.set(Math.cos(a) * radius * 0.78, 3.5, Math.sin(a) * radius * 0.78);
      group.add(fl);
    }
    animators.push((t) => {
      for (const f of falls) {
        f.m.opacity = 0.38 + Math.sin(t * 7 + f.ph) * 0.08;
        const s = 1 + Math.sin(t * 5 + f.ph) * 0.12;
        f.splash.scale.set(s, s, 1);
        f.foam.material.opacity = 0.22 + Math.sin(t * 4 + f.ph) * 0.07;
      }
    });
    // Bombas
    const pumps = ringSpots({ count: 3, frac: 0.6, r: 1.85, offset: 0.9, gap: 2.4, fracJitter: 0.05 });
    pumps.forEach((s, i) => pump(group, s.x, s.z, 1.18 + (i % 2) * 0.2, faceCenter(s.x, s.z)));
    perimeterSpots(8, 0.86, 0.95, { offset: 0.35 }).forEach((s, i) => {
      if (i % 2 === 0) pump(group, s.x, s.z, 0.82, faceCenter(s.x, s.z));
      else coral(s.x, s.z, 1.2, i + 3);
    });
    // Pasarelas metálicas elevadas (decorativas)
    ringSpots({ count: 3, frac: 0.72, r: 2.4, offset: 2.0, soft: true, gap: 1.4, softGap: 1.2, obstacle: false }).forEach((s, i) => {
      const wk = new THREE.Group();
      wk.position.set(s.x, 0.14, s.z);
      wk.rotation.y = -s.a + Math.PI / 2;
      add(wk, new THREE.BoxGeometry(5.2, 0.16, 1.5), mat(0x2b3742, { metalness: 0.65, roughness: 0.45 }), 0, 0, 0);
      for (const sz of [-0.72, 0.72]) {
        add(wk, new THREE.BoxGeometry(5.2, 0.07, 0.08), glowMat(0x66e6ff, 1.2), 0, 0.95, sz);
        for (let k = -1; k <= 1; k++) add(wk, new THREE.BoxGeometry(0.08, 0.95, 0.08), mat(0x2b3742, { metalness: 0.6 }), k * 2.2, 0.5, sz);
      }
      group.add(wk);
    });
    // Coral bioluminiscente
    function coral(x, z, scale, seed) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const col = coralCols[seed % coralCols.length];
      const cm = glowMat(col, 1.5);
      const rm = glowMat(coralCols[(seed + 2) % coralCols.length], 1.2);
      add(g, new THREE.DodecahedronGeometry(0.5 * scale, 0), mat(0x18343c, { roughness: 0.7 }), 0, 0.22 * scale, 0).scale.set(1.2, 0.5, 1.1);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + seed;
        const h = (1.0 + (i % 3) * 0.45) * scale;
        const c = add(g, new THREE.ConeGeometry(0.16 * scale, h, 5), i % 2 ? cm : rm, Math.cos(a) * 0.34 * scale, h * 0.48, Math.sin(a) * 0.34 * scale);
        c.rotation.z = Math.cos(a) * 0.38; c.rotation.x = Math.sin(a) * 0.38;
        add(g, new THREE.SphereGeometry(0.08 * scale, 6, 5), glowMat(col, 2.0), c.position.x * 1.5, h, c.position.z * 1.5);
      }
      group.add(g);
    }
    ringSpots({ count: 6, frac: 0.78, r: 0.9, offset: 0.15, soft: true, gap: 0.8, softGap: 0.6, obstacle: false }).forEach((s, i) => coral(s.x, s.z, 0.95 + (i % 2) * 0.3, i + 9));
    // Algas cerca del núcleo
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.5;
      coral(Math.cos(a) * (coreBaseR + 1.9), Math.sin(a) * (coreBaseR + 1.9), 0.6, i + 21);
    }
  }

  // PISO 7 — El núcleo: compacto, luz roja intensa, consolas amarillas, cables y balizas
  function buildF7() {
    // Anillos de alerta roja en el suelo
    const redFloor = glowMat(0xff3b4e, 0.75, { transparent: true, opacity: 0.5, side: THREE.DoubleSide });
    for (const f of [0.44, 0.76]) {
      add(group, new THREE.RingGeometry(radius * f - 0.08, radius * f + 0.08, 80), redFloor, 0, 0.024, 0).rotation.x = -Math.PI / 2;
    }
    pulses.push({ m: redFloor, base: 0.75, amp: 0.35, sp: 2.8, ph: 0 });
    // Pilares de energía (obstáculos)
    const pyl = ringSpots({ count: 3, frac: 0.56, r: 1.15, offset: 0.45, gap: 1.2, coreMargin: 1.5, safeMargin: 2.4, elevMargin: 3.2, gateMargin: 3.0, fracJitter: 0.03 });
    pyl.forEach((s, i) => {
      const p = new THREE.Group();
      p.position.set(s.x, 0, s.z);
      add(p, new THREE.CylinderGeometry(0.62, 0.8, 0.5, 10), mat(0x1c222c, { metalness: 0.7, roughness: 0.35 }), 0, 0.25, 0);
      add(p, new THREE.CylinderGeometry(0.36, 0.46, 3.9, 8), mat(0x232a36, { metalness: 0.7, roughness: 0.35 }), 0, 2.3, 0);
      const rm = glowMat(0xff3b4e, 1.8);
      add(p, new THREE.TorusGeometry(0.42, 0.07, 6, 18), rm, 0, 1.4, 0).rotation.x = Math.PI / 2;
      add(p, new THREE.TorusGeometry(0.38, 0.07, 6, 18), rm, 0, 3.0, 0).rotation.x = Math.PI / 2;
      add(p, new THREE.SphereGeometry(0.28, 10, 8), glowMat(0x7fe8ff, 2.0), 0, 4.45, 0);
      add(p, new THREE.TorusGeometry(0.5, 0.07, 6, 18), glowMat(0x7fe8ff, 1.5), 0, 4.45, 0);
      pulses.push({ m: rm, base: 1.8, amp: 0.6, sp: 3.2 + i, ph: i });
      group.add(p);
    });
    // Consolas de pantalla amarilla (misión M10)
    ringSpots({ count: 2, frac: 0.66, r: 1.2, offset: 2.35, soft: true, gap: 1.0, softGap: 0.8, coreMargin: 1.2, safeMargin: 2.2, elevMargin: 2.8, gateMargin: 2.8, obstacle: false, fracJitter: 0.02 })
      .forEach((s) => { const c = consoleProp(group, s.x, s.z, faceCenter(s.x, s.z), 0xffc857); c.scale.setScalar(0.95); });
    // Balizas rojas en el muro
    const beaconMats = [];
    const beacons = 12;
    for (let i = 0; i < beacons; i++) {
      const a = (i / beacons) * TAU + 0.12;
      if (Math.abs(a - Math.PI / 2) < 0.45) continue;
      const x = Math.cos(a) * (radius - 0.5), z = Math.sin(a) * (radius - 0.5);
      const bm = new THREE.MeshBasicMaterial({ color: 0xff3b4e, transparent: true, opacity: 0.9, toneMapped: false });
      const b = add(group, new THREE.BoxGeometry(0.75, 0.24, 0.12), bm, x, 4.6 + (i % 2) * 0.5, z);
      b.rotation.y = -a + Math.PI / 2;
      const b2 = add(group, new THREE.BoxGeometry(0.16, 1.5, 0.12), bm, Math.cos(a + 0.04) * (radius - 0.55), 1.9, Math.sin(a + 0.04) * (radius - 0.55));
      b2.rotation.y = -a + 0.04 + Math.PI / 2;
      beaconMats.push(bm);
    }
    animators.push((t) => {
      const v = 0.55 + Math.sin(t * 5.2) * 0.45;
      for (let i = 0; i < beaconMats.length; i++) beaconMats[i].opacity = clamp01(0.45 + v * (0.5 + (i % 3) * 0.15));
    });
    // Cables gruesos alrededor del núcleo
    const cableMat = mat(0x151a22, { roughness: 0.6, metalness: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.2;
      const r0 = coreBaseR + 0.9, r1 = coreBaseR + 2.6 + (i % 2) * 0.6;
      const x0 = Math.cos(a) * r0, z0 = Math.sin(a) * r0;
      const x1 = Math.cos(a + 0.5) * r1, z1 = Math.sin(a + 0.5) * r1;
      const midx = Math.cos(a + 0.22) * (r0 + r1) * 0.52, midz = Math.sin(a + 0.22) * (r0 + r1) * 0.52;
      rod(group, x0, 0.12, z0, midx, 0.08, midz, 0.11, cableMat, 6);
      rod(group, midx, 0.08, midz, x1, 0.12, z1, 0.11, cableMat, 6);
      add(group, new THREE.SphereGeometry(0.16, 6, 5), glowMat(i % 2 ? 0x7fe8ff : 0xff3b4e, 1.6), x1, 0.16, z1);
    }
  }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  return {
    group, floor, radius, accent, accent2, fogColor, safePos, safeR, elev, gate, obstacles,
    setElevator, setGate, update,
  };
}
