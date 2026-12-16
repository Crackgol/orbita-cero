/**
 * Edificios del Corredor de emergencia: Compuertas Blindadas y
 * Generador de Escudos.
 */
import * as THREE from 'three';
import {
  MAT,
  box,
  cyl,
  sphere,
  torus,
  tubeBetween,
  pipePath,
  sign,
  glowMat,
  basicGlow,
  tintedGlass,
  panelMat,
  hazardMat,
} from './helpers.js';
import { orbitRing } from './props.js';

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
/* Compuertas Blindadas                                                */
/* ------------------------------------------------------------------ */

function buildGates(root) {
  const tiers = newTiers(root);
  const blinkMats = [];
  const blink = (color = 0xff3b2f, intensity = 2.6) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x140606, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
    blinkMats.push(m);
    return m;
  };
  const hazard = hazardMat('#f0b429', '#15181c', 4, 1);
  const hazardV = hazardMat('#f0b429', '#15181c', 1, 2);

  {
    const g = tiers[0];
    g.add(box(3.9, 0.14, 1.7, MAT.dark, 0, 0.07, 0, { r: 0.04 }));
    g.add(box(3.9, 0.08, 0.25, hazard, 0, 0.11, 0.86, { r: 0.02 }));
    for (const s of [-1, 1]) {
      g.add(box(0.56, 2.72, 0.9, panelMat('dark', 1, 2), s * 1.48, 1.52, 0, { r: 0.08 }));
      g.add(box(0.6, 0.26, 0.94, hazard, s * 1.48, 0.82, 0, { r: 0.02 }));
      g.add(box(0.1, 2.05, 0.06, glowMat('#ff6b3d', 1.7), s * 1.17, 1.5, 0.48, { cast: false }));
    }
    g.add(box(3.72, 0.64, 1.0, MAT.dark, 0, 2.84, 0, { r: 0.1 }));
    g.add(box(3.3, 0.16, 0.06, hazard, 0, 2.56, 0.52, { r: 0.02 }));
    // Hojas
    for (const s of [-1, 1]) {
      g.add(box(1.08, 2.25, 0.22, panelMat('red', 1, 2), s * 0.56, 1.36, 0.12, { r: 0.06 }));
      g.add(box(0.95, 0.22, 0.05, hazard, s * 0.56, 0.4, 0.24, { r: 0.02 }));
      g.add(box(0.12, 0.34, 0.05, MAT.metal, s * 0.98, 1.45, 0.24, { r: 0.02 }));
      // Pistones
      g.add(cyl(0.06, 0.06, 0.55, MAT.metal, s * 0.85, 2.28, 0.2, { seg: 8 }));
    }
    g.add(box(0.055, 2.15, 0.07, glowMat('#ff5a3a', 2.8), 0, 1.36, 0.245, { cast: false }));
    g.add(sign('COMPUERTAS', 2.1, 0.36, 0, 2.84, 0.51, { accent: '#ff6b3d', size: 54, width: 768, height: 128 }));
    for (const s of [-1, 1]) {
      g.add(sphere(0.1, blink(), s * 1.2, 3.2, 0.32, { ws: 10, hs: 8, cast: false }));
    }
  }

  {
    const g = tiers[1];
    for (const s of [-1, 1]) {
      g.add(box(0.5, 1.3, 0.14, MAT.metal, s * 1.48, 1.62, 0.52, { r: 0.05 }));
      for (const y of [1.1, 1.62, 2.14]) {
        g.add(cyl(0.07, 0.07, 0.1, MAT.dark, s * 1.48, y, 0.62, { rx: Math.PI / 2, seg: 10 }));
      }
      g.add(box(0.1, 0.5, 0.06, glowMat('#ff8a4d', 2.2), s * 0.56, 1.52, 0.25, { cast: false }));
    }
    g.add(box(4.05, 0.2, 1.08, MAT.light, 0, 3.24, 0, { r: 0.08 }));
    g.add(box(4.1, 0.1, 0.2, hazardV, 0, 3.36, 0, { r: 0.02, ry: Math.PI / 2 }));
    screenStrip(g, 0, 3.24, 0.55);
  }

  {
    const g = tiers[2];
    for (const s of [-1, 1]) {
      // Torretas / focos superiores
      g.add(box(0.55, 0.3, 0.5, MAT.dark, s * 1.2, 3.52, 0.1, { r: 0.08 }));
      g.add(cyl(0.09, 0.09, 0.62, MAT.metal, s * 1.2, 3.56, 0.56, { rx: Math.PI / 2, seg: 10 }));
      g.add(cyl(0.11, 0.11, 0.08, glowMat('#ffb347', 2.4), s * 1.2, 3.56, 0.86, { rx: Math.PI / 2, seg: 10, cast: false }));
      // Tanques hidráulicos laterales
      g.add(cyl(0.17, 0.2, 1.5, MAT.gold, s * 2.14, 0.85, -0.1, { seg: 14 }));
      g.add(cyl(0.21, 0.21, 0.12, MAT.dark, s * 2.14, 1.62, -0.1, { seg: 14 }));
      g.add(tubeBetween(new THREE.Vector3(s * 2.14, 1.62, -0.1), new THREE.Vector3(s * 1.8, 2.7, 0), 0.06, MAT.copper));
    }
    for (const s of [-1, 1]) {
      g.add(sphere(0.1, blink(0xff4d2e, 2.8), s * 0.55, 3.55, 0.1, { ws: 10, hs: 8, cast: false }));
    }
  }

  {
    const g = tiers[3];
    // Arcos de sostenimiento
    g.add(torus(2.5, 0.15, MAT.dark, 0, 0.2, -0.42, { arc: Math.PI, rx: 0, ry: 0, rz: 0 }));
    g.add(torus(2.5, 0.045, glowMat('#ff5a3a', 2), 0, 0.2, 0.28, { arc: Math.PI, rx: 0, ry: 0, rz: 0, cast: false }));
    for (const s of [-1, 1]) {
      g.add(box(0.22, 2.1, 0.22, MAT.dark, s * 2.45, 1.2, 0.25, { r: 0.05 }));
      g.add(box(0.05, 1.7, 0.05, glowMat('#ff6b3d', 2.2), s * 2.45, 1.2, 0.38, { cast: false }));
      g.add(sphere(0.09, blink(0xff3b2f, 2.6), s * 2.45, 2.32, 0.25, { ws: 8, hs: 6, cast: false }));
      g.add(box(0.3, 0.6, 0.12, hazard, s * 2.2, 0.36, 0.4, { r: 0.02 }));
    }
  }

  return {
    tiers,
    tick(t) {
      const pulse = 1.7 + Math.sin(t * 4.5) * 1.1;
      for (const m of blinkMats) m.emissiveIntensity = pulse;
    },
  };
}

function screenStrip(g, x, y, z) {
  g.add(box(2.4, 0.05, 0.07, MAT.dark, x, y - 0.2, z, { r: 0.02 }));
  return g;
}

/* ------------------------------------------------------------------ */
/* Generador de Escudos                                                */
/* ------------------------------------------------------------------ */

function buildShieldGen(root) {
  const tiers = newTiers(root);
  const accent = '#59d6e8';
  const orbits = [];
  const blinkMats = [];
  let orb;
  let glass;

  {
    const g = tiers[0];
    g.add(cyl(1.15, 1.32, 0.34, MAT.dark, 0, 0.17, 0, { seg: 28 }));
    g.add(cyl(0.98, 0.98, 0.05, MAT.metal, 0, 0.36, 0, { seg: 28 }));
    g.add(torus(1.1, 0.04, glowMat(accent, 2.4), 0, 0.4, 0, { cast: false }));
    g.add(cyl(0.5, 0.68, 1.15, MAT.metal, 0, 0.95, 0, { seg: 22 }));
    for (const y of [0.62, 0.95, 1.28]) {
      g.add(torus(0.63 - (y - 0.62) * 0.14, 0.065, glowMat(accent, 2), 0, y, 0, { cast: false }));
      g.add(torus(0.69 - (y - 0.62) * 0.14, 0.05, MAT.dark, 0, y + 0.08, 0, { cast: false }));
    }
    g.add(cyl(0.5, 0.38, 0.2, MAT.dark, 0, 1.63, 0, { seg: 22 }));
    // Soporte del orbe
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      g.add(
        tubeBetween(
          new THREE.Vector3(Math.cos(a) * 0.36, 1.6, Math.sin(a) * 0.36),
          new THREE.Vector3(Math.cos(a) * 0.42, 1.98, Math.sin(a) * 0.42),
          0.045,
          MAT.metal,
        ),
      );
    }
    g.add(torus(0.4, 0.04, MAT.dark, 0, 1.94, 0, { cast: false }));

    orb = new THREE.Group();
    orb.position.y = 2.2;
    glass = sphere(0.42, tintedGlass(accent, 0.42), 0, 0, 0, { ws: 22, hs: 16 });
    orb.add(glass);
    orb.add(sphere(0.24, basicGlow('#c8f6ff', 1), 0, 0, 0, { ws: 16, hs: 12, cast: false }));
    orb.add(torus(0.6, 0.022, glowMat(accent, 2.6), 0, 0, 0, { cast: false }));
    g.add(orb);
    g.add(pipePath([[0.95, 0.2, 0.55], [0.6, 0.12, 0.9], [0.15, 0.12, 0.95]], 0.055, MAT.rubber));
  }

  {
    const g = tiers[1];
    for (const s of [-1, 1]) {
      g.add(cyl(0.27, 0.31, 1.2, MAT.metal, s * 1.05, 0.62, 0.25, { seg: 18 }));
      g.add(cyl(0.33, 0.33, 0.12, MAT.dark, s * 1.05, 1.28, 0.25, { seg: 18 }));
      g.add(cyl(0.33, 0.33, 0.14, MAT.dark, s * 1.05, 0.1, 0.25, { seg: 18 }));
      for (const y of [0.42, 0.72, 1.02]) {
        g.add(torus(0.3, 0.04, glowMat(accent, 2.2), s * 1.05, y, 0.25, { cast: false }));
      }
      g.add(tubeBetween(new THREE.Vector3(s * 1.05, 1.3, 0.25), new THREE.Vector3(s * 0.55, 1.6, 0.1), 0.045, MAT.copper));
    }
    g.add(torus(1.42, 0.05, MAT.metal, 0, 0.1, 0, { cast: false }));
    const ring = orbitRing(0.68, '#bfefff', 0.95, 0.3, 0.02, 2.2);
    ring.tilt.position.y = 2.2;
    ring.spin.userData.speed = 0.9;
    g.add(ring.tilt);
    orbits.push(ring);
  }

  {
    const g = tiers[2];
    for (const [x, z] of [
      [-1.5, 0.95],
      [1.5, 0.95],
      [-1.5, -0.75],
      [1.5, -0.75],
    ]) {
      g.add(box(0.2, 1.55, 0.2, MAT.dark, x, 0.78, z, { r: 0.04 }));
      g.add(box(0.06, 1.1, 0.06, glowMat(accent, 1.9), x, 0.82, z + 0.06, { cast: false }));
      const tip = new THREE.MeshStandardMaterial({ color: 0x0a1014, emissive: 0x8fe9ff, emissiveIntensity: 2.4, roughness: 0.4 });
      blinkMats.push(tip);
      g.add(sphere(0.085, tip, x, 1.62, z, { ws: 8, hs: 6, cast: false }));
    }
    const ring = orbitRing(1.05, accent, 0.3, 0.55, 0.03, 2.4);
    ring.tilt.position.y = 2.2;
    ring.spin.userData.speed = -0.55;
    g.add(ring.tilt);
    orbits.push(ring);
    g.add(torus(1.62, 0.04, glowMat(accent, 1.8), 0, 0.06, 0, { cast: false }));
  }

  {
    const g = tiers[3];
    const shell = sphere(0.58, tintedGlass(accent, 0.13), 0, 2.2, 0, { ws: 24, hs: 16, cast: false });
    g.add(shell);
    const ringA = orbitRing(1.32, '#ffd166', 1.0, 0.25, 0.03, 2.4);
    ringA.tilt.position.y = 2.2;
    ringA.spin.userData.speed = 0.4;
    g.add(ringA.tilt);
    orbits.push(ringA);
    const ringB = orbitRing(1.55, '#8fe9ff', -0.75, 0.55, 0.025, 2.2);
    ringB.tilt.position.y = 2.2;
    ringB.spin.userData.speed = -0.32;
    g.add(ringB.tilt);
    orbits.push(ringB);
    for (const s of [-1, 1]) {
      g.add(box(0.18, 1.9, 0.7, panelMat('cool', 1, 1), s * 1.68, 0.98, -0.3, { r: 0.05 }));
      g.add(box(0.05, 1.5, 0.08, glowMat(accent, 2), s * 1.57, 0.98, -0.3, { cast: false }));
    }
    // Bobina superior
    g.add(cyl(0.14, 0.2, 0.5, MAT.metal, 0, 2.95, 0, { seg: 12 }));
    g.add(torus(0.22, 0.04, glowMat(accent, 2.4), 0, 3.18, 0, { cast: false }));
    g.add(sphere(0.1, basicGlow('#c8f6ff', 1), 0, 3.28, 0, { ws: 8, hs: 6, cast: false }));
  }

  return {
    tiers,
    tick(t, dt) {
      orb.position.y = 2.2 + Math.sin(t * 1.9) * 0.06;
      const s = 1 + Math.sin(t * 2.8) * 0.05;
      orb.scale.setScalar(s);
      for (const o of orbits) o.spin.rotation.y += dt * (o.spin.userData.speed || 0.6);
      const pulse = 2.2 + Math.sin(t * 3.2) * 0.7;
      for (const m of blinkMats) m.emissiveIntensity = pulse;
    },
  };
}

export const corridorBuilders = {
  gates: buildGates,
  shieldGen: buildShieldGen,
};
