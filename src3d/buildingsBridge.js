/**
 * Edificios del Puente de mando: Consola de Mando, Sala de Comunicaciones
 * y Laboratorio de Investigación.
 */
import * as THREE from 'three';
import {
  MAT,
  box,
  cyl,
  sphere,
  dome,
  torus,
  ico,
  tubeBetween,
  pipePath,
  screen,
  sign,
  glowMat,
  basicGlow,
  tintedGlass,
  panelMat,
} from './helpers.js';
import { consoleUnit, helix, tree, orbitRing } from './props.js';

function newTiers(root) {
  const tiers = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    g.name = `tier-${i}`;
    tiers.push(g);
    root.add(g);
  }
  return tiers;
}

function dish(radius) {
  const pivot = new THREE.Group();
  const d = sphere(radius, MAT.white, 0, 0, 0, { phi: Math.PI / 2.5, ws: 18, hs: 9 });
  d.rotation.x = -0.85;
  pivot.add(d);
  pivot.add(cyl(0.026, 0.026, radius * 0.85, MAT.metal, 0, radius * 0.26, radius * 0.28, { rx: -0.72, seg: 6 }));
  pivot.add(sphere(0.05, basicGlow('#9fefff', 1), 0, radius * 0.22, radius * 0.55, { ws: 8, hs: 6, cast: false }));
  return pivot;
}

/* ------------------------------------------------------------------ */
/* Consola de Mando                                                    */
/* ------------------------------------------------------------------ */

function buildCommand(root) {
  const tiers = newTiers(root);
  const accent = '#59d6e8';
  const orbits = [];
  let holo;
  let orb;
  let wire;

  {
    const g = tiers[0];
    g.add(cyl(1.65, 1.84, 0.2, MAT.dark, 0, 0.1, 0, { seg: 32 }));
    g.add(cyl(1.4, 1.4, 0.05, MAT.metal, 0, 0.225, 0, { seg: 32 }));
    g.add(torus(1.52, 0.04, glowMat(accent, 2.4), 0, 0.26, 0, { cast: false }));
    g.add(cyl(0.62, 0.86, 0.85, MAT.light, 0, 0.67, 0, { seg: 24 }));
    g.add(torus(0.93, 0.05, glowMat(accent, 2.6), 0, 1.11, 0, { cast: false }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(box(0.14, 0.28, 0.06, glowMat(i % 2 ? '#ffd166' : accent, 1.8), Math.sin(a) * 0.76, 0.72, Math.cos(a) * 0.76, {
        ry: a,
        cast: false,
      }));
    }
    g.add(screen(0.56, 0.3, 'graph', accent, 0, 0.74, 0.87, { rx: 0.14 }));

    holo = new THREE.Group();
    holo.position.y = 2.05;
    orb = sphere(0.4, tintedGlass(accent, 0.5), 0, 0, 0, { ws: 22, hs: 16 });
    holo.add(orb);
    wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.43, 1),
      new THREE.MeshBasicMaterial({ color: 0x9fefff, wireframe: true, transparent: true, opacity: 0.4, toneMapped: false }),
    );
    holo.add(wire);
    for (const [r, c, tx, tz, sp] of [
      [0.8, accent, 0.55, 0.3, 0.8],
      [0.98, '#ffd166', -0.5, 0.45, -0.55],
    ]) {
      const ring = orbitRing(r, c, tx, tz);
      ring.spin.userData.speed = sp;
      holo.add(ring.tilt);
      orbits.push(ring);
    }
    // Haz inferior del proyector
    holo.add(cyl(0.26, 0.66, 0.55, basicGlow(accent, 0.16), 0, -0.45, 0, { seg: 20, cast: false, receive: false }));
    g.add(holo);
  }

  {
    const g = tiers[1];
    g.add(torus(1.98, 0.06, MAT.metal, 0, 0.09, 0));
    g.add(torus(1.98, 0.028, glowMat(accent, 2.2), 0, 0.13, 0, { cast: false }));
    for (const s of [-1, 1]) {
      const c = consoleUnit(s < 0 ? accent : '#ffd166', s < 0 ? 'graph' : 'radar', 0.82);
      c.position.set(s * 1.34, 0.04, 0.5);
      c.rotation.y = -s * 0.62;
      c.scale.setScalar(0.86);
      g.add(c);
    }
    const ring = orbitRing(1.12, '#ff6bd6', 0.9, -0.35, 0.022, 2.2);
    ring.spin.userData.speed = 0.45;
    holo.add(ring.tilt);
    orbits.push(ring);
  }

  {
    const g = tiers[2];
    // Torre de comunicaciones trasera
    g.add(cyl(0.3, 0.38, 0.4, MAT.dark, 0, 0.2, -1.35, { seg: 14 }));
    g.add(cyl(0.11, 0.16, 2.5, MAT.metal, 0, 1.65, -1.35, { seg: 10 }));
    g.add(torus(0.32, 0.04, glowMat(accent, 2), 0, 2.3, -1.35, { cast: false }));
    g.add(sphere(0.14, basicGlow('#9fefff', 1), 0, 3.02, -1.35, { ws: 10, hs: 8, cast: false }));
    g.add(cyl(0.02, 0.02, 0.55, MAT.metal, 0, 3.35, -1.35, { seg: 5 }));
    // Paneles de suelo
    for (const s of [-1, 1]) {
      g.add(box(0.55, 0.03, 0.12, glowMat(accent, 1.8), s * 1.1, 0.24, 1.05, { ry: -s * 0.5, cast: false }));
    }
    const ring = orbitRing(1.25, '#ffb347', 0.2, 0.7, 0.03, 2.4);
    ring.spin.userData.speed = -0.4;
    holo.add(ring.tilt);
    orbits.push(ring);
  }

  {
    const g = tiers[3];
    for (const [x, z] of [
      [-1.9, 1.1],
      [1.9, 1.1],
      [-1.9, -1.05],
      [1.9, -1.05],
    ]) {
      g.add(box(0.2, 0.9, 0.2, MAT.dark, x, 0.45, z, { r: 0.04 }));
      g.add(sphere(0.075, basicGlow(accent, 1), x, 0.98, z, { ws: 8, hs: 6, cast: false }));
      g.add(box(0.26, 0.07, 0.26, glowMat(accent, 1.6), x, 0.06, z, { ry: Math.PI / 4, cast: false }));
    }
    g.add(torus(2.12, 0.045, glowMat('#ffd166', 2), 0, 0.34, 0, { cast: false }));
  }

  return {
    tiers,
    tick(t, dt) {
      holo.position.y = 2.05 + Math.sin(t * 1.5) * 0.08;
      holo.rotation.y = Math.sin(t * 0.35) * 0.25;
      orb.rotation.y += dt * 0.3;
      wire.rotation.y -= dt * 0.22;
      orb.scale.setScalar(1 + Math.sin(t * 2.4) * 0.035);
      for (const o of orbits) o.spin.rotation.y += dt * (o.spin.userData.speed || 0.6);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Sala de Comunicaciones                                              */
/* ------------------------------------------------------------------ */

function buildComms(root) {
  const tiers = newTiers(root);
  const accent = '#53d7ff';
  const dishes = [];
  const beacons = [];
  let globe = null;

  {
    const g = tiers[0];
    g.add(box(2.5, 0.14, 1.9, MAT.dark, 0, 0.07, 0, { r: 0.06 }));
    g.add(box(2.1, 0.55, 0.82, panelMat('cool', 1, 1), 0, 0.42, 0.32, { r: 0.08 }));
    g.add(box(2.2, 0.06, 0.9, MAT.metal, 0, 0.72, 0.32, { r: 0.03 }));
    const screens = [
      [-0.66, 0.24, 'wave', -0.25],
      [0, 0, 'radar', 0],
      [0.66, -0.24, 'graph', 0.25],
    ];
    for (const [x, ry, kind] of screens) {
      const fp = new THREE.Group();
      fp.position.set(-x, 1.02, 0.4);
      fp.rotation.y = ry;
      fp.add(box(0.68, 0.5, 0.07, MAT.dark, 0, 0, 0, { r: 0.03 }));
      fp.add(screen(0.6, 0.4, kind, accent, 0, 0, 0.04));
      fp.rotation.x = -0.12;
      g.add(fp);
    }
    // Armario de servidores
    g.add(box(1.55, 1.55, 0.42, panelMat('dark', 1, 1), 0, 0.92, -0.5, { r: 0.06 }));
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        g.add(box(0.1, 0.045, 0.03, glowMat(c === 1 ? '#ffd166' : accent, 1.8), -0.5 + c * 0.42 + (r % 2) * 0.08, 0.5 + r * 0.23, -0.28, { cast: false }));
      }
    }
    g.add(sign('COMMS', 1.15, 0.3, 0, 1.86, -0.28, { accent, size: 56 }));
    // Mástil con antena
    g.add(cyl(0.07, 0.11, 2.9, MAT.metal, 0.68, 1.45, -0.55, { seg: 10 }));
    g.add(box(0.8, 0.06, 0.06, MAT.metal, 0.68, 2.45, -0.55, { r: 0.02 }));
    const d = dish(0.34);
    d.position.set(0.95, 2.72, -0.42);
    d.rotation.set(-0.15, 0.5, -0.35);
    g.add(d);
    dishes.push(d);
    const beacon = sphere(0.085, glowMat(0xff4d4d, 3), 0.68, 3.02, -0.55, { ws: 10, hs: 8, cast: false });
    g.add(beacon);
    beacons.push(beacon);
  }

  {
    const g = tiers[1];
    // Antena parabólica grande
    g.add(cyl(0.07, 0.12, 3.1, MAT.metal, -0.78, 1.55, -1.02, { seg: 10 }));
    g.add(torus(0.28, 0.035, glowMat(accent, 1.8), -0.78, 2.35, -1.02, { cast: false }));
    const d = dish(0.56);
    d.position.set(-0.78, 3.16, -0.86);
    d.rotation.set(-0.12, -0.45, 0.28);
    g.add(d);
    dishes.push(d);
    const extra = consoleUnit('#ffd166', 'map', 0.7);
    extra.position.set(1.22, 0.04, 0.62);
    extra.rotation.y = -0.62;
    g.add(extra);
    for (let c = 0; c < 3; c++) {
      g.add(box(0.1, 0.045, 0.03, glowMat('#ffd166', 1.8), -0.5 + c * 0.42, 1.58, -0.28, { cast: false }));
    }
  }

  {
    const g = tiers[2];
    // Torre de celosía con globo holográfico
    const base = new THREE.Vector3(1.42, 0.14, -0.98);
    const top = new THREE.Vector3(1.3, 3.5, -0.98);
    for (const [ox, oz] of [
      [-0.22, 0],
      [0.2, 0.14],
      [0.05, -0.24],
    ]) {
      g.add(tubeBetween(base.clone().add(new THREE.Vector3(ox, 0, oz)), top.clone().add(new THREE.Vector3(ox * 0.35, 0, oz * 0.35)), 0.035, MAT.gold));
    }
    for (const y of [1.1, 1.9, 2.7]) {
      g.add(torus(0.21, 0.025, MAT.gold, 1.34, y, -0.96, { cast: false }));
    }
    globe = new THREE.Group();
    globe.position.set(1.3, 3.82, -0.98);
    globe.add(sphere(0.3, tintedGlass('#59d6e8', 0.35), 0, 0, 0, { ws: 16, hs: 12 }));
    const gw = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshBasicMaterial({ color: 0x8fe9ff, wireframe: true, transparent: true, opacity: 0.5, toneMapped: false }));
    globe.add(gw);
    globe.add(torus(0.45, 0.02, glowMat(accent, 2), 0, 0, 0, { cast: false }));
    g.add(globe);
    g.add(box(1.1, 0.04, 0.1, glowMat(accent, 1.8), -0.3, 0.8, 0.9, { cast: false }));
  }

  {
    const g = tiers[3];
    // Parabólica gigante
    const mast = new THREE.Group();
    mast.position.set(1.32, 3.48, -0.98);
    mast.add(cyl(0.06, 0.09, 1.0, MAT.metal, 0, 0.5, 0, { seg: 8 }));
    const d = dish(0.8);
    d.position.set(0, 1.45, 0.05);
    d.rotation.set(-0.2, 0, 0);
    mast.add(d);
    dishes.push(mast);
    g.add(mast);
    // Panel holográfico de escaneo
    g.add(box(1.5, 0.06, 0.08, MAT.dark, -0.5, 2.6, -0.3, { r: 0.02 }));
    g.add(screen(1.36, 0.62, 'radar', accent, -0.5, 2.92, -0.3, { opacity: 0.9 }));
    for (const s of [-1, 1]) {
      g.add(cyl(0.03, 0.03, 0.7, MAT.metal, -0.5 + s * 0.62, 2.5, -0.3, { seg: 6 }));
    }
    g.add(sphere(0.07, basicGlow('#9fefff', 1), 0.3, 2.62, -0.28, { ws: 8, hs: 6, cast: false }));
  }

  return {
    tiers,
    tick(t, dt) {
      for (const b of beacons) b.scale.setScalar(1 + Math.max(0, Math.sin(t * 4.2)) * 0.55);
      for (let i = 0; i < dishes.length; i++) dishes[i].rotation.y += dt * (0.18 + i * 0.07) * (i % 2 ? -1 : 1);
      if (globe) {
        globe.rotation.y += dt * 0.45;
        globe.position.y = 3.82 + Math.sin(t * 1.8) * 0.06;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Laboratorio de Investigación                                        */
/* ------------------------------------------------------------------ */

function labTank(x, z, color, r = 0.5, h = 1.45) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(cyl(r * 1.28, r * 1.38, 0.18, MAT.dark, 0, 0.09, 0, { seg: 22 }));
  g.add(cyl(r, r, h, tintedGlass(0x9fe8d8, 0.16), 0, 0.18 + h / 2, 0, { seg: 22, open: true, cast: false, receive: false }));
  const liquid = cyl(r * 0.68, r * 0.68, h * 0.7, glowMat(color, 1.3), 0, 0.24 + h * 0.35, 0, { seg: 16, cast: false });
  g.add(liquid);
  g.add(cyl(r * 1.1, r * 1.1, 0.14, MAT.metal, 0, 0.25 + h, 0, { seg: 22 }));
  g.add(cyl(r * 0.5, r * 0.6, 0.12, MAT.dark, 0, 0.31 + h, 0, { seg: 14 }));
  g.add(torus(r * 0.58, 0.03, glowMat(color, 1.9), 0, 0.33 + h, 0, { cast: false }));
  // Burbujas
  const bubbles = [];
  for (let i = 0; i < 3; i++) {
    const b = sphere(0.045 + i * 0.012, basicGlow('#eafff8', 0.95), (i - 1) * r * 0.22, 0.4, (i % 2 ? 1 : -1) * r * 0.15, { ws: 6, hs: 5, cast: false });
    g.add(b);
    bubbles.push(b);
  }
  const baseH = h;
  return {
    g,
    liquid,
    tick(t, i) {
      liquid.scale.y = 1 + Math.sin(t * 1.6 + i) * 0.04;
      for (let k = 0; k < bubbles.length; k++) {
        const p = ((t * 0.22 + k * 0.37 + i * 0.21) % 1 + 1) % 1;
        bubbles[k].position.y = 0.3 + p * baseH * 0.72;
      }
    },
  };
}

function buildLab(root) {
  const tiers = newTiers(root);
  const accent = '#4fd8ff';
  const tanks = [];
  const helices = [];

  {
    const g = tiers[0];
    g.add(box(2.9, 0.12, 2.2, MAT.dark, 0, 0.06, 0, { r: 0.05 }));
    g.add(box(2.4, 0.04, 0.1, glowMat(accent, 1.8), 0, 0.13, 1.06, { cast: false }));
    tanks.push(labTank(-0.7, 0.3, 0x3fe0b0));
    const c = consoleUnit(accent, 'dna', 0.92);
    c.position.set(0.62, 0.1, 0.86);
    c.rotation.y = -0.28;
    g.add(c);
    g.add(pipePath([[-0.9, 0.2, 0.85], [-0.4, 0.2, 0.95], [0.0, 0.2, 0.95]], 0.05, MAT.metal));
  }

  {
    const g = tiers[1];
    tanks.push(labTank(0.3, -0.95, 0x55c8ff, 0.46));
    const h = helix('#4fd8ff', '#ff6bd6', 1.15, 0.26);
    h.position.set(0.42, 2.1, 0.2);
    h.scale.setScalar(0.9);
    g.add(h);
    h.userData.spin = 0.9;
    helices.push(h);
    g.add(torus(0.5, 0.025, glowMat(accent, 2), 0.42, 1.86, 0.2, { cast: false }));
  }

  {
    const g = tiers[2];
    // Armario de análisis
    g.add(box(0.44, 1.7, 0.78, panelMat('cool', 1, 1), -1.32, 0.85, -0.42, { r: 0.05 }));
    for (let r = 0; r < 6; r++) {
      g.add(box(0.03, 0.05, 0.34, glowMat(r % 2 ? '#ffd166' : accent, 1.8), -1.09, 0.42 + r * 0.21, -0.42, { cast: false }));
    }
    g.add(screen(0.34, 0.24, 'dna', accent, -1.085, 1.45, -0.74, { ry: Math.PI / 2 }));
    tanks.push(labTank(-0.72, -1.15, 0x9a7bff, 0.4, 1.25));
    g.add(pipePath([[-0.7, 0.3, 0.3], [-0.72, 0.45, -0.2], [-0.6, 0.45, -0.95]], 0.045, MAT.copper));
  }

  {
    const g = tiers[3];
    // Cúpula con espécimen arbóreo
    const dom = new THREE.Group();
    dom.position.set(1.4, 0, -0.3);
    dom.add(cyl(0.62, 0.68, 0.3, MAT.dark, 0, 0.15, 0, { seg: 24 }));
    dom.add(torus(0.56, 0.03, glowMat('#7dffb0', 2), 0, 0.32, 0, { cast: false }));
    const t = tree(0.5);
    t.position.y = 0.3;
    dom.add(t);
    const glassDome = dome(0.58, tintedGlass(0x9fe8d8, 0.2), 0, 0.32, 0, { ws: 22, hs: 10, cast: false });
    glassDome.scale.y = 1.25;
    dom.add(glassDome);
    dom.add(torus(0.59, 0.03, MAT.gold, 0, 0.34, 0, { cast: false }));
    g.add(dom);
    const h2 = helix('#ffd166', '#4fd8ff', 0.9, 0.2);
    h2.position.set(-0.7, 2.42, 0.3);
    h2.scale.setScalar(0.75);
    h2.userData.spin = -0.7;
    g.add(h2);
    helices.push(h2);
    g.add(box(0.14, 0.05, 2.0, glowMat(accent, 1.9), 1.44, 0.14, 0.8, { ry: 0.2, cast: false }));
  }

  return {
    tiers,
    tick(t, dt) {
      tanks.forEach((tk, i) => tk.tick(t, i));
      for (const h of helices) h.rotation.y += dt * (h.userData.spin || 0.6);
      for (const h of helices) h.position.y += 0; // posición fija; el giro da la vida
    },
  };
}

export const bridgeBuilders = {
  command: buildCommand,
  comms: buildComms,
  lab: buildLab,
};
