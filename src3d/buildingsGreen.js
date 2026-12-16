/**
 * Edificios del Invernadero y biolaboratorio: Cultivos Hidropónicos y
 * Laboratorio Genético.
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
  pipePath,
  screen,
  glowMat,
  basicGlow,
  tintedGlass,
  panelMat,
} from './helpers.js';
import { plant, tree, growLight, helix, orbitRing, consoleUnit } from './props.js';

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

/* ------------------------------------------------------------------ */
/* Cultivos Hidropónicos                                               */
/* ------------------------------------------------------------------ */

function hydroTray(z, seedBase) {
  const g = new THREE.Group();
  g.position.set(0, 0, z);
  g.add(box(2.95, 0.34, 0.82, MAT.white, 0, 0.34, 0, { r: 0.08 }));
  g.add(box(2.76, 0.08, 0.66, MAT.soil, 0, 0.53, 0, { r: 0.03 }));
  g.add(box(3.0, 0.07, 0.12, glowMat('#6fe3a8', 1.6), 0, 0.2, 0.42, { cast: false }));
  for (const s of [-1, 1]) {
    g.add(box(0.16, 0.18, 0.6, MAT.dark, s * 1.15, 0.09, 0, { r: 0.03 }));
  }
  for (let i = 0; i < 5; i++) {
    const p = plant(seedBase + i, 0.92 + (i % 2) * 0.1);
    p.position.set(-1.08 + i * 0.54, 0.54, (i % 2 ? 1 : -1) * 0.07);
    g.add(p);
  }
  return g;
}

function hydroTower(x, z, seedBase) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(cyl(0.3, 0.36, 0.26, MAT.dark, 0, 0.13, 0, { seg: 18 }));
  g.add(cyl(0.24, 0.27, 2.45, MAT.white, 0, 1.45, 0, { seg: 18 }));
  const leafMats = [MAT.leaf, MAT.leafDark, MAT.leafLight];
  const levels = [0.75, 1.25, 1.75, 2.25];
  for (let l = 0; l < levels.length; l++) {
    const y = levels[l];
    g.add(torus(0.3, 0.07, MAT.soil, 0, y - 0.05, 0, { cast: false }));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + l * 0.6;
      const leaf = ico(0.2, leafMats[(l + k + seedBase) % 3], Math.cos(a) * 0.36, y + 0.08, Math.sin(a) * 0.36, { detail: 1 });
      leaf.scale.set(1, 0.8, 1.15);
      g.add(leaf);
    }
  }
  g.add(cyl(0.28, 0.24, 0.14, MAT.metal, 0, 2.74, 0, { seg: 18 }));
  g.add(torus(0.2, 0.035, glowMat('#ff5fd2', 2.4), 0, 2.84, 0, { cast: false }));
  g.add(sphere(0.07, basicGlow('#ffd0f2', 1), 0, 2.92, 0, { ws: 8, hs: 6, cast: false }));
  return g;
}

function buildHydro(root) {
  const tiers = newTiers(root);
  const flies = [];

  {
    const g = tiers[0];
    g.add(hydroTray(-0.74, 1));
    g.add(hydroTray(0.74, 8));
    const l1 = growLight(2.7, 0xff5fd2, 1.55);
    l1.position.z = -0.74;
    g.add(l1);
    const l2 = growLight(2.7, 0xff5fd2, 1.55);
    l2.position.z = 0.74;
    g.add(l2);
    g.add(box(3.0, 0.05, 0.12, MAT.metal, 0, 0.14, -0.74, { r: 0.02 }));
    g.add(box(3.0, 0.05, 0.12, MAT.metal, 0, 0.14, 0.74, { r: 0.02 }));
    // Luces flotantes (polinizadores)
    for (let i = 0; i < 5; i++) {
      const f = sphere(0.045, basicGlow(i % 2 ? '#ffe27a' : '#b8ffd9', 1), 0, 1.2, 0, { ws: 6, hs: 5, cast: false });
      f.userData.phase = i * 1.7;
      f.userData.radius = 1.1 + (i % 3) * 0.25;
      f.userData.speed = 0.5 + (i % 2) * 0.25;
      f.userData.h = 1.1 + (i % 3) * 0.28;
      g.add(f);
      flies.push(f);
    }
  }

  {
    const g = tiers[1];
    g.add(hydroTray(0, 15));
    const l = growLight(2.7, 0xff74d9, 1.58);
    l.position.z = 0;
    g.add(l);
    // Depósito de agua
    g.add(cyl(0.36, 0.4, 1.3, MAT.light, 1.72, 0.65, -1.02, { seg: 16 }));
    g.add(cyl(0.4, 0.4, 0.1, MAT.dark, 1.72, 1.33, -1.02, { seg: 16 }));
    g.add(cyl(0.08, 0.08, 0.09, glowMat('#59d6e8', 2), 1.72, 1.3, -0.66, { seg: 10, cast: false }));
    g.add(pipePath([[1.72, 0.78, -1.02], [1.72, 0.78, -0.4], [1.45, 0.78, -0.3], [1.35, 0.52, 0.1]], 0.045, MAT.copper));
  }

  {
    const g = tiers[2];
    g.add(hydroTower(-1.72, 0.15, 2));
    const t = tree(0.55);
    t.position.set(1.76, 0.2, 0.95);
    g.add(t);
    g.add(cyl(0.4, 0.46, 0.24, MAT.white, 1.76, 0.12, 0.95, { seg: 18 }));
    g.add(torus(0.4, 0.03, glowMat('#6fe3a8', 2), 1.76, 0.24, 0.95, { cast: false }));
    g.add(pipePath([[-1.5, 0.16, -0.9], [-1.72, 0.16, -0.6], [-1.72, 0.16, 0.05]], 0.04, MAT.metal));
  }

  {
    const g = tiers[3];
    g.add(hydroTower(1.72, -0.28, 7));
    // Guirnaldas de luz y macetas extra
    for (const [x, z, seed] of [
      [-1.55, 1.2, 21],
      [0, 1.32, 22],
      [1.55, 1.2, 23],
    ]) {
      g.add(cyl(0.2, 0.24, 0.3, MAT.white, x, 0.15, z, { seg: 12 }));
      const p = plant(seed, 1.05);
      p.position.set(x, 0.28, z);
      g.add(p);
    }
    for (const z of [-0.74, 0, 0.74]) {
      g.add(box(2.4, 0.04, 0.1, glowMat('#ff8fe6', 2.1), 0, 2.28, z, { cast: false }));
    }
    g.add(box(0.07, 2.25, 0.07, MAT.metal, -1.28, 1.15, -1.0, { seg: 6 }));
    g.add(box(0.07, 2.25, 0.07, MAT.metal, 1.28, 1.15, -1.0, { seg: 6 }));
    g.add(box(2.64, 0.07, 0.07, MAT.metal, 0, 2.28, -1.0, { r: 0.02 }));
  }

  return {
    tiers,
    tick(t, dt) {
      for (const f of flies) {
        const a = t * f.userData.speed + f.userData.phase;
        f.position.set(Math.cos(a) * f.userData.radius, f.userData.h + Math.sin(t * 2 + f.userData.phase) * 0.18, Math.sin(a) * f.userData.radius * 0.85 + 0.15);
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Laboratorio Genético                                                */
/* ------------------------------------------------------------------ */

function geneTank(x, z, color, r = 0.33, h = 1.2, yBase = 0) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.add(cyl(r * 1.3, r * 1.4, 0.16, MAT.dark, 0, 0.08, 0, { seg: 18 }));
  g.add(cyl(r, r, h, tintedGlass(0x9fe8d8, 0.18), 0, 0.16 + h / 2, 0, { seg: 18, open: true, cast: false, receive: false }));
  const liquid = cyl(r * 0.68, r * 0.68, h * 0.72, glowMat(color, 1.35), 0, 0.24 + h * 0.36, 0, { seg: 14, cast: false });
  g.add(liquid);
  g.add(cyl(r * 1.1, r * 1.1, 0.12, MAT.metal, 0, 0.22 + h, 0, { seg: 18 }));
  g.add(torus(r * 0.56, 0.025, glowMat(color, 2), 0, 0.29 + h, 0, { cast: false }));
  const bubbles = [];
  for (let i = 0; i < 3; i++) {
    const b = sphere(0.035 + i * 0.01, basicGlow('#eafff8', 0.95), (i - 1) * r * 0.22, 0.3, (i % 2 ? 1 : -1) * r * 0.14, { ws: 6, hs: 5, cast: false });
    g.add(b);
    bubbles.push(b);
  }
  return {
    g,
    tick(t, i) {
      liquid.scale.y = 1 + Math.sin(t * 1.7 + i) * 0.05;
      for (let k = 0; k < bubbles.length; k++) {
        const p = ((t * 0.25 + k * 0.4 + i * 0.23) % 1 + 1) % 1;
        bubbles[k].position.y = 0.28 + p * h * 0.72;
      }
    },
  };
}

function buildGenetics(root) {
  const tiers = newTiers(root);
  const tanks = [];
  const helices = [];
  const rings = [];

  {
    const g = tiers[0];
    g.add(box(2.7, 0.3, 2.0, MAT.dark, 0, 0.15, 0, { r: 0.06 }));
    g.add(box(1.7, 0.6, 1.0, panelMat('cool', 1, 1), -0.1, 0.6, -0.15, { r: 0.08 }));
    g.add(box(1.78, 0.06, 1.08, MAT.metal, -0.1, 0.92, -0.15, { r: 0.03 }));
    tanks.push(geneTank(-0.52, 0.2, 0x5cff9d, 0.3, 1.15, 0.3));
    tanks.push(geneTank(0.32, 0.2, 0x5cff9d, 0.3, 1.15, 0.3));
    // Conexión entre tubos
    g.add(cyl(0.055, 0.055, 0.34, MAT.copper, -0.1, 1.08, 0.2, { rz: Math.PI / 2, seg: 8 }));
    const c = consoleUnit('#7dffb0', 'dna', 0.72);
    c.position.set(1.08, 0.08, 0.62);
    c.rotation.y = -0.45;
    c.scale.setScalar(0.82);
    g.add(c);
    for (const tk of tanks) g.add(tk.g);
  }

  {
    const g = tiers[1];
    // Cúpula con espécimen arbóreo
    const dom = new THREE.Group();
    dom.position.set(0.98, 0, -0.62);
    dom.add(cyl(0.52, 0.58, 0.28, MAT.dark, 0, 0.14, 0, { seg: 22 }));
    dom.add(torus(0.47, 0.03, glowMat('#7dffb0', 2.1), 0, 0.3, 0, { cast: false }));
    const t = tree(0.44);
    t.position.y = 0.27;
    dom.add(t);
    const gd = dome(0.5, tintedGlass(0x9fe8d8, 0.2), 0, 0.3, 0, { ws: 22, hs: 10, cast: false });
    gd.scale.y = 1.25;
    dom.add(gd);
    dom.add(torus(0.51, 0.028, MAT.gold, 0, 0.32, 0, { cast: false }));
    g.add(dom);
    g.add(box(0.08, 0.05, 1.0, glowMat('#6fe3a8', 1.8), 0.2, 0.32, 1.05, { cast: false }));
  }

  {
    const g = tiers[2];
    const t3 = geneTank(-1.05, -0.45, 0x9a7bff, 0.31, 1.25, 0.04);
    tanks.push(t3);
    g.add(t3.g);
    // Armario de secuenciación
    g.add(box(1.5, 0.62, 0.34, panelMat('dark', 1, 1), 0.25, 0.5, -1.14, { r: 0.05 }));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        g.add(box(0.09, 0.045, 0.03, glowMat(c % 2 ? '#ffd166' : '#6fe3a8', 1.8), -0.25 + c * 0.32, 0.32 + r * 0.17, -0.96, { cast: false }));
      }
    }
    const h = helix('#5cff9d', '#4fd8ff', 1.2, 0.27);
    h.position.set(0.15, 2.05, -0.05);
    h.userData.spin = 0.8;
    g.add(h);
    helices.push(h);
    g.add(torus(0.46, 0.025, glowMat('#5cff9d', 2), 0.15, 1.86, -0.05, { cast: false }));
  }

  {
    const g = tiers[3];
    // Púlpito holográfico y anillos
    const h2 = helix('#ffd166', '#7dffb0', 0.85, 0.19);
    h2.position.set(-1.05, 1.9, -0.45);
    h2.scale.setScalar(0.8);
    h2.userData.spin = -0.65;
    g.add(h2);
    helices.push(h2);
    const r1 = orbitRing(0.46, '#5cff9d', 0.7, 0.25, 0.022, 2.2);
    r1.tilt.position.set(0.15, 2.3, -0.05);
    r1.spin.userData.speed = 0.7;
    g.add(r1.tilt);
    rings.push(r1);
    for (const [x, z] of [
      [-0.95, 0.82],
      [0.95, 0.82],
    ]) {
      g.add(box(0.35, 0.07, 0.35, MAT.metal, x, 0.2, z, { r: 0.03 }));
      g.add(sphere(0.075, basicGlow('#7dffb0', 1), x, 0.38 + 0.08, z, { ws: 8, hs: 6, cast: false }));
      g.add(cyl(0.035, 0.035, 0.26, MAT.metal, x, 0.3, z, { seg: 6 }));
    }
    g.add(box(2.5, 0.045, 0.08, glowMat('#6fe3a8', 2), 0, 0.34, 0.96, { cast: false }));
    g.add(screen(1.2, 0.5, 'dna', '#7dffb0', -0.1, 2.75, -0.9, { opacity: 0.88 }));
    g.add(box(1.3, 0.05, 0.06, MAT.dark, -0.1, 2.47, -0.9, { r: 0.02 }));
  }

  return {
    tiers,
    tick(t, dt) {
      tanks.forEach((tk, i) => tk.tick(t, i));
      for (const h of helices) h.rotation.y += dt * (h.userData.spin || 0.6);
      for (const r of rings) r.spin.rotation.y += dt * (r.spin.userData.speed || 0.6);
    },
  };
}

export const greenBuilders = {
  hydro: buildHydro,
  genetics: buildGenetics,
};
