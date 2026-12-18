/**
 * VÓRTICE-7 — props reutilizables para los 7 pisos (cajas, consolas, cristales,
 * tanques, hornos, surtidores, cascadas, ventanales espaciales, etc.).
 */
import * as THREE from 'three';
import { TAU, mat, glowMat, basicGlow, add, rod } from './three-helpers.js';

export function crate(parent, x, z, size = 1, tone = 0x8a7442, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const body = mat(tone, { roughness: 0.68, metalness: 0.35 });
  const trim = mat(0x2b2f36, { roughness: 0.6, metalness: 0.5 });
  add(g, new THREE.BoxGeometry(size, size * 0.82, size), body, 0, size * 0.41, 0);
  add(g, new THREE.BoxGeometry(size * 0.16, size * 0.86, size * 1.02), trim, -size * 0.3, size * 0.41, 0);
  add(g, new THREE.BoxGeometry(size * 0.16, size * 0.86, size * 1.02), trim, size * 0.3, size * 0.41, 0);
  add(g, new THREE.BoxGeometry(size * 1.02, size * 0.08, size * 0.2), glowMat(0xffb347, 0.8), 0, size * 0.84, 0);
  parent.add(g);
  return g;
}

export function consoleProp(parent, x, z, angle, screenColor = 0x5fe6ff) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = angle;
  const base = mat(0x1c2634, { roughness: 0.5, metalness: 0.6 });
  add(g, new THREE.BoxGeometry(2.1, 1.05, 0.8), base, 0, 0.53, 0);
  const panel = add(g, new THREE.BoxGeometry(1.8, 0.86, 0.14), base, 0, 1.45, 0.12);
  panel.rotation.x = -0.42;
  const screen = add(g, new THREE.BoxGeometry(1.5, 0.62, 0.05), glowMat(screenColor, 1.9), 0, 1.5, -0.01);
  screen.rotation.x = -0.42;
  add(g, new THREE.BoxGeometry(1.8, 0.12, 0.6), base, 0, 1.1, -0.28);
  add(g, new THREE.BoxGeometry(0.5, 0.08, 0.09), glowMat(screenColor, 1.4), -0.5, 1.15, -0.58);
  add(g, new THREE.BoxGeometry(0.22, 0.08, 0.09), glowMat(0xffb347, 1.4), 0.42, 1.15, -0.58);
  parent.add(g);
  return g;
}

export function tank(parent, x, z, h = 4.2, r = 1.2, glowColor = 0x66e6ff, liquid = 0x2bd67b) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const metal = mat(0x232d3a, { roughness: 0.42, metalness: 0.65 });
  add(g, new THREE.CylinderGeometry(r, r, h, 14), metal, 0, h / 2, 0);
  add(g, new THREE.CylinderGeometry(r * 0.86, r * 0.86, h * 0.72, 12), glowMat(liquid, 1.15, { transparent: true, opacity: 0.75 }), 0, h / 2, 0);
  for (const y of [h * 0.18, h * 0.55, h * 0.9]) {
    add(g, new THREE.TorusGeometry(r * 1.02, 0.08, 6, 20), glowMat(glowColor, 1.1), 0, y, 0).rotation.x = Math.PI / 2;
  }
  add(g, new THREE.SphereGeometry(r * 0.95, 12, 7), metal, 0, h, 0).scale.set(1, 0.5, 1);
  add(g, new THREE.CylinderGeometry(r * 0.2, r * 0.24, r * 0.8, 8), metal, 0, h + r * 0.45, 0);
  parent.add(g);
  return g;
}

const CRYSTAL_COLORS = [0x62d8ff, 0x8fa8ff, 0xb99cff, 0x7df0ff];
export function crystalCluster(parent, x, z, scale = 1, seed = 0, baseMat = null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const base = baseMat || mat(0x1b2430, { roughness: 0.7, metalness: 0.3 });
  add(g, new THREE.DodecahedronGeometry(0.95 * scale, 0), base, 0, 0.28 * scale, 0).scale.set(1.15, 0.55, 1.1);
  const count = 5 + (seed % 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + seed * 1.7;
    const rr = (0.25 + (i % 3) * 0.24) * scale;
    const h = (1.4 + ((i * 7 + seed) % 5) * 0.42) * scale;
    const col = CRYSTAL_COLORS[(i + seed) % CRYSTAL_COLORS.length];
    const cm = new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.85, metalness: 0.15, roughness: 0.18, transparent: true, opacity: 0.9,
    });
    const c = add(g, new THREE.ConeGeometry(0.3 * scale, h, 5), cm, Math.cos(a) * rr, h * 0.46, Math.sin(a) * rr);
    c.rotation.z = Math.cos(a) * 0.34; c.rotation.x = Math.sin(a) * 0.34;
  }
  parent.add(g);
  return g;
}

export function dish(parent, x, z, rot = 0, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const metal = mat(0x27303e, { roughness: 0.45, metalness: 0.65 });
  add(g, new THREE.CylinderGeometry(0.18 * scale, 0.3 * scale, 2.0 * scale, 8), metal, 0, 1.0 * scale, 0);
  add(g, new THREE.CylinderGeometry(0.55 * scale, 0.7 * scale, 0.22 * scale, 10), metal, 0, 0.12 * scale, 0);
  const bowl = add(g, new THREE.SphereGeometry(1.05 * scale, 14, 8, 0, TAU, 0, Math.PI * 0.42), mat(0x8b98a8, { metalness: 0.55, roughness: 0.4, side: THREE.DoubleSide }), 0, 2.0 * scale, 0);
  bowl.rotation.x = -1.05;
  add(g, new THREE.TorusGeometry(1.0 * scale, 0.05 * scale, 5, 20), glowMat(0x5fe6ff, 1.3), 0, 2.1 * scale, -0.62 * scale).rotation.x = 1.05;
  rod(g, 0, 2.0 * scale, 0, 0, 2.55 * scale, -0.55 * scale, 0.045 * scale, metal, 5);
  add(g, new THREE.SphereGeometry(0.1 * scale, 7, 6), basicGlow(0x7df0ff), 0, 2.56 * scale, -0.56 * scale);
  parent.add(g);
  return g;
}

export function furnace(parent, x, z, scale = 1, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const metal = mat(0x2a221e, { roughness: 0.55, metalness: 0.55 });
  const hot = glowMat(0xff6a1a, 1.8);
  add(g, new THREE.CylinderGeometry(1.55 * scale, 1.85 * scale, 3.6 * scale, 12), metal, 0, 1.8 * scale, 0);
  add(g, new THREE.SphereGeometry(1.5 * scale, 12, 7, 0, TAU, 0, Math.PI / 2), metal, 0, 3.6 * scale, 0);
  add(g, new THREE.CylinderGeometry(0.55 * scale, 0.7 * scale, 2.6 * scale, 10), metal, 0.3 * scale, 5.4 * scale, 0);
  add(g, new THREE.TorusGeometry(0.7 * scale, 0.1 * scale, 6, 18), hot, 0.3 * scale, 6.55 * scale, 0).rotation.x = Math.PI / 2;
  // Boca ardiente y grietas
  add(g, new THREE.BoxGeometry(1.2 * scale, 0.8 * scale, 0.16 * scale), hot, 0, 1.5 * scale, -1.72 * scale);
  add(g, new THREE.BoxGeometry(1.55 * scale, 0.14 * scale, 0.24 * scale), metal, 0, 1.98 * scale, -1.72 * scale);
  add(g, new THREE.TorusGeometry(1.62 * scale, 0.08 * scale, 6, 20), mat(0x4a3a30), 0, 2.9 * scale, 0).rotation.x = Math.PI / 2;
  parent.add(g);
  return g;
}

export function pump(parent, x, z, scale = 1, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const metal = mat(0x2d3a42, { roughness: 0.48, metalness: 0.65 });
  const cyan = glowMat(0x66e6ff, 1.4);
  add(g, new THREE.CylinderGeometry(1.25 * scale, 1.4 * scale, 2.2 * scale, 12), metal, 0, 1.1 * scale, 0);
  add(g, new THREE.CylinderGeometry(0.9 * scale, 1.0 * scale, 1.2 * scale, 10), mat(0x3c5560, { metalness: 0.6, roughness: 0.4 }), 0, 2.75 * scale, 0);
  const wheel = add(g, new THREE.TorusGeometry(0.62 * scale, 0.1 * scale, 6, 18), cyan, 0, 3.5 * scale, 0);
  wheel.rotation.x = Math.PI / 2;
  add(g, new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 1.5 * scale, 8), metal, 1.25 * scale, 1.6 * scale, 0).rotation.z = 0.55;
  add(g, new THREE.TorusGeometry(1.32 * scale, 0.06 * scale, 5, 18), cyan, 0, 2.0 * scale, 0).rotation.x = Math.PI / 2;
  parent.add(g);
  return g;
}

/** Anillo de franjas de peligro amarillo/negro (solo visual). */
export function hazardRing(parent, r, y = 0.024, segs = 18, width = 0.28) {
  const g = new THREE.Group();
  const yellow = basicGlow(0xe8b53a, { transparent: true, opacity: 0.85 });
  const dark = basicGlow(0x14161a, { transparent: true, opacity: 0.85 });
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU;
    const geo = new THREE.RingGeometry(r - width, r, 4, 1, a0, TAU / segs * 0.92);
    const m = new THREE.Mesh(geo, i % 2 ? yellow : dark);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    g.add(m);
  }
  parent.add(g);
  return g;
}

/** Textura procedural de ventanal espacial con estrellas, nebulosa y grietas. */
export function makeSpaceTexture(broken = false) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 192;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 384, 192);
  grad.addColorStop(0, '#050818');
  grad.addColorStop(0.5, '#0d0f2e');
  grad.addColorStop(1, '#150b2e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 384, 192);
  // Nebulosas
  const neb = [['rgba(90,60,180,0.35)', 110, 70, 90], ['rgba(40,120,200,0.28)', 290, 120, 100], ['rgba(160,70,160,0.2)', 210, 40, 70]];
  for (const [col, x, y, r] of neb) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 384, 192);
  }
  for (let i = 0; i < 170; i++) {
    const x = Math.random() * 384, y = Math.random() * 192;
    const r = Math.random() * 1.4 + 0.3;
    ctx.fillStyle = `rgba(${200 + Math.random() * 55},${210 + Math.random() * 45},255,${0.45 + Math.random() * 0.55})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  if (broken) {
    ctx.strokeStyle = 'rgba(5,8,16,0.95)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let x = 190 + (Math.random() - 0.5) * 30, y = 96 + (Math.random() - 0.5) * 30;
      ctx.moveTo(x, y);
      const a = (i / 7) * TAU + 0.3;
      for (let k = 1; k <= 4; k++) {
        x += Math.cos(a + (Math.random() - 0.5) * 0.7) * 28;
        y += Math.sin(a + (Math.random() - 0.5) * 0.7) * 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(2,4,10,0.75)';
    ctx.beginPath(); ctx.arc(190, 96, 26, 0, TAU); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ventanal espacial en el muro (grupo orientado hacia el interior). */
export function spaceWindow(parent, R, angle, y, w, h, tex) {
  const g = new THREE.Group();
  g.position.set(Math.cos(angle) * (R - 0.42), y, Math.sin(angle) * (R - 0.42));
  g.rotation.y = -angle - Math.PI / 2;
  const frame = mat(0x1a2433, { metalness: 0.7, roughness: 0.35 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  g.add(glass);
  add(g, new THREE.BoxGeometry(w + 0.5, 0.26, 0.32), frame, 0, h / 2 + 0.1, 0.12);
  add(g, new THREE.BoxGeometry(w + 0.5, 0.26, 0.32), frame, 0, -h / 2 - 0.1, 0.12);
  add(g, new THREE.BoxGeometry(0.28, h + 0.5, 0.32), frame, -w / 2 - 0.1, 0, 0.12);
  add(g, new THREE.BoxGeometry(0.28, h + 0.5, 0.32), frame, w / 2 + 0.1, 0, 0.12);
  add(g, new THREE.BoxGeometry(0.14, h, 0.28), frame, 0, 0, 0.14);
  add(g, new THREE.BoxGeometry(w, 0.12, 0.28), frame, 0, 0, 0.14);
  add(g, new THREE.BoxGeometry(w, 0.08, 0.08), glowMat(0x6fb6ff, 1.3), 0, -h / 2 - 0.04, -0.02);
  parent.add(g);
  return g;
}
