/**
 * Edificios del Hangar de carga: Almacén, Astillero y Muelle de Convoyes.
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
  screen,
  sign,
  crate,
  glowMat,
  basicGlow,
  tintedGlass,
  panelMat,
  hazardMat,
} from './helpers.js';
import { createShip } from './ships.js';
import { consoleUnit, orbitRing } from './props.js';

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

const COL = {
  teal: '#2f6f7a',
  rust: '#7a4b2f',
  blue: '#3d5a80',
  olive: '#5b7f4b',
  plum: '#5a3d6b',
  amber: '#f0b23a',
  cyan: '#53d7ff',
  gold: '#ffd166',
  orange: '#ff8f4d',
  mint: '#6fe3a8',
};

function crateAt(g, x, yBottom, z, w, h, d, base, accent, label, seed, ry = 0) {
  const c = crate(w, h, d, { base, accent, label, seed, ry });
  c.position.set(x, yBottom + h / 2, z);
  g.add(c);
  return yBottom + h;
}

/* ------------------------------------------------------------------ */
/* Almacén                                                             */
/* ------------------------------------------------------------------ */

function buildWarehouse(root) {
  const tiers = newTiers(root);
  const beacons = [];
  let drone = null;

  {
    const g = tiers[0];
    g.add(box(3.2, 0.12, 2.7, MAT.dark, 0, 0.06, 0, { r: 0.05 }));
    g.add(box(3.2, 0.07, 0.2, hazardMat('#f0b429', '#15181c', 4, 1), 0, 0.12, 1.28, { r: 0.02 }));
    let y = 0.12;
    y = crateAt(g, -1.15, y, -0.75, 0.86, 0.72, 0.86, COL.teal, COL.amber, 'M-01', 'w1', 0.06);
    crateAt(g, -1.12, y, -0.76, 0.76, 0.6, 0.78, COL.blue, COL.gold, 'OC-4', 'w2', -0.08);
    crateAt(g, 0.0, 0.12, -0.82, 0.82, 0.7, 0.8, COL.rust, COL.cyan, 'CR-7', 'w3', 0.05);
    crateAt(g, -0.95, 0.12, 0.6, 0.78, 0.66, 0.78, COL.blue, COL.gold, 'AL-3', 'w4', -0.04);
    crateAt(g, 0.08, 0.12, 0.66, 0.8, 0.64, 0.8, COL.teal, COL.amber, 'FU-9', 'w5', 0.18);
  }

  {
    const g = tiers[1];
    // Segunda altura del bloque central
    crateAt(g, 0.02, 0.82, -0.82, 0.72, 0.56, 0.72, COL.olive, COL.gold, 'BM-2', 'w6', -0.1);
    // Estantería metálica
    const rx = 1.02;
    const rz = -0.62;
    for (const [dx, dz] of [
      [-0.45, -0.5],
      [0.45, -0.5],
      [-0.45, 0.5],
      [0.45, 0.5],
    ]) {
      g.add(box(0.09, 1.95, 0.09, MAT.gold, rx + dx, 1.0, rz + dz, { r: 0.02 }));
    }
    for (const y of [0.2, 0.75, 1.3, 1.88]) {
      g.add(box(1.02, 0.07, 1.1, MAT.dark, rx, y, rz, { r: 0.02 }));
    }
    crateAt(g, rx, 0.8, rz - 0.05, 0.56, 0.44, 0.68, COL.plum, COL.cyan, 'MX-1', 'w7', 0.05);
    crateAt(g, rx + 0.02, 1.35, rz + 0.05, 0.58, 0.45, 0.64, COL.rust, COL.amber, 'MX-2', 'w8', -0.06);
    crateAt(g, rx - 0.02, 0.24, rz + 0.05, 0.6, 0.48, 0.7, COL.teal, COL.gold, 'OC-8', 'w9', 0.04);
    // Cajas junto al muelle de carga
    crateAt(g, 1.25, 0.12, 0.98, 0.62, 0.5, 0.62, COL.olive, COL.orange, 'AL-9', 'w10', 0.25);
  }

  {
    const g = tiers[2];
    crateAt(g, -1.15, 1.46, -0.76, 0.68, 0.52, 0.7, COL.rust, COL.gold, 'CR-2', 'w11', 0.1);
    crateAt(g, 0.05, 1.4, -0.82, 0.66, 0.5, 0.68, COL.blue, COL.cyan, 'FU-5', 'w12', 0.06);
    crateAt(g, 0.08, 0.78, 0.66, 0.64, 0.48, 0.66, COL.plum, COL.gold, 'BM-7', 'w13', -0.12);
    // Marquesina
    for (const [x, z] of [
      [-1.68, -1.38],
      [1.68, -1.38],
      [-1.68, 1.38],
      [1.68, 1.38],
    ]) {
      g.add(box(0.16, 2.65, 0.16, MAT.gold, x, 1.4, z, { r: 0.04 }));
      g.add(box(0.3, 0.14, 0.3, MAT.dark, x, 0.16, z, { r: 0.03 }));
    }
    g.add(box(3.75, 0.16, 3.12, MAT.dark, 0, 2.78, 0, { r: 0.08 }));
    g.add(box(3.4, 0.07, 0.16, glowMat('#ffd166', 2), 0, 2.68, -0.9, { cast: false }));
    g.add(box(3.4, 0.07, 0.16, glowMat('#ffd166', 2), 0, 2.68, 0.9, { cast: false }));
    g.add(sign('ALMACÉN', 1.9, 0.38, 0, 2.5, 1.48, { accent: '#ffd166', size: 54, width: 640, height: 128 }));
    const b = sphere(0.09, glowMat('#ffb347', 3), 1.5, 2.98, 1.2, { ws: 10, hs: 8, cast: false });
    g.add(b);
    beacons.push(b);
  }

  {
    const g = tiers[3];
    // Contenedor grande y dron de inventario
    const c = crate(1.25, 0.82, 0.95, { base: COL.blue, accent: COL.gold, label: 'OC-12', seed: 'big' });
    c.position.set(1.02, 0.53, 0.9);
    c.rotation.y = 0.12;
    g.add(c);
    crateAt(g, -1.12, 1.98, -0.76, 0.62, 0.46, 0.66, COL.olive, COL.cyan, 'MX-5', 'w14', -0.08);
    crateAt(g, 1.02, 0.94, 0.9, 0.66, 0.46, 0.66, COL.plum, COL.amber, 'MX-6', 'w15', 0.2);

    drone = new THREE.Group();
    drone.add(box(0.5, 0.16, 0.5, MAT.light, 0, 0, 0, { r: 0.08 }));
    for (const [dx, dz] of [
      [-0.31, -0.31],
      [0.31, -0.31],
      [-0.31, 0.31],
      [0.31, 0.31],
    ]) {
      drone.add(cyl(0.13, 0.13, 0.05, MAT.dark, dx, 0.08, dz, { seg: 10 }));
      drone.add(cyl(0.15, 0.15, 0.015, basicGlow('#9fefff', 0.55), dx, 0.13, dz, { seg: 12, cast: false }));
    }
    drone.add(sphere(0.07, basicGlow('#ffd166', 1), 0, -0.14, 0, { ws: 8, hs: 6, cast: false }));
    const parcel = crate(0.34, 0.28, 0.34, { base: COL.rust, accent: COL.amber, label: 'OC', seed: 'drone' });
    parcel.position.set(0, -0.38, 0);
    drone.add(parcel);
    g.add(drone);
  }

  return {
    tiers,
    tick(t, dt) {
      for (const b of beacons) b.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.4)) * 0.5);
      if (drone) {
        drone.position.set(Math.cos(t * 0.55) * 1.25, 3.2 + Math.sin(t * 1.8) * 0.12, Math.sin(t * 0.55) * 1.25);
        drone.rotation.y = -t * 0.55 + Math.PI / 2;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Astillero                                                           */
/* ------------------------------------------------------------------ */

function buildShipyard(root) {
  const tiers = newTiers(root);
  const holoShips = [];
  const sparks = [];
  const beacons = [];
  let hoist;
  let hoist2;
  const ring = { ref: null };

  {
    const g = tiers[0];
    g.add(box(4.2, 0.12, 4.2, MAT.dark, 0, 0.07, 0, { r: 0.05 }));
    g.add(box(4.2, 0.07, 0.2, hazardMat('#f0b429', '#15181c', 5, 1), 0, 0.13, 2.0, { r: 0.02 }));
    g.add(box(0.2, 0.07, 4.2, hazardMat('#f0b429', '#15181c', 1, 5), -2.0, 0.13, 0, { r: 0.02 }));
    g.add(torus(1.55, 0.045, glowMat('#ffd166', 2.1), 0, 0.15, 0.25, { cast: false }));
    g.add(box(2.6, 0.04, 0.12, glowMat('#53d7ff', 1.6), 0, 0.15, 0.25, { cast: false }));

    // Pórtico
    for (const s of [-1, 1]) {
      g.add(box(0.34, 3.0, 0.36, MAT.gold, s * 1.75, 1.62, -1.05, { r: 0.07 }));
      g.add(box(0.55, 0.28, 0.55, MAT.dark, s * 1.75, 0.26, -1.05, { r: 0.05 }));
      for (let k = 0; k < 4; k++) {
        g.add(box(0.37, 0.1, 0.4, MAT.dark, s * 1.75, 0.85 + k * 0.5, -1.05, { r: 0.02 }));
      }
    }
    g.add(box(4.1, 0.3, 0.4, MAT.gold, 0, 3.16, -1.05, { r: 0.08 }));
    g.add(box(3.6, 0.07, 0.1, glowMat('#ffd166', 2), 0, 2.98, -0.84, { cast: false }));
    hoist = new THREE.Group();
    hoist.position.set(0.3, 3.0, -1.05);
    hoist.add(cyl(0.03, 0.03, 0.6, MAT.metal, 0, -0.3, 0, { seg: 6 }));
    hoist.add(box(0.26, 0.2, 0.26, MAT.dark, 0, -0.62, 0, { r: 0.05 }));
    hoist.add(torus(0.1, 0.03, MAT.gold, 0, -0.8, 0, { rx: 0, cast: false }));
    g.add(hoist);

    // Cuna y nave en construcción (holograma)
    for (const s of [-1, 1]) {
      g.add(box(0.5, 0.26, 1.7, MAT.dark, s * 0.66, 0.32, 0.35, { r: 0.06 }));
      g.add(box(0.12, 0.1, 1.2, glowMat('#53d7ff', 1.6), s * 0.66, 0.47, 0.35, { cast: false }));
    }
    const ship = createShip('caza', { hologram: true, scale: 0.82 });
    ship.position.set(0, 1.22, 0.35);
    ship.rotation.y = 0.5;
    g.add(ship);
    holoShips.push(ship);
    const ringObj = orbitRing(1.35, '#53d7ff', 0.35, 0.3, 0.025, 2.2);
    ringObj.tilt.position.set(0, 1.22, 0.35);
    ringObj.spin.userData.speed = 0.4;
    g.add(ringObj.tilt);
    ring.ref = ringObj;
  }

  {
    const g = tiers[1];
    // Caseta de control
    g.add(box(1.0, 1.4, 0.95, panelMat('cool', 1, 1), -1.5, 0.78, 0.62, { r: 0.08 }));
    g.add(box(1.12, 0.14, 1.05, MAT.dark, -1.5, 1.54, 0.62, { r: 0.05 }));
    g.add(screen(0.66, 0.38, 'cargo', '#ffd166', -1.5, 1.02, 1.11));
    g.add(box(0.85, 0.1, 0.07, glowMat('#ffd166', 2), -1.5, 1.42, 1.13, { cast: false }));
    g.add(cyl(0.03, 0.03, 0.6, MAT.metal, -1.9, 1.9, 0.4, { seg: 6 }));
    const b = sphere(0.075, glowMat('#ffb347', 3), -1.9, 2.22, 0.4, { ws: 8, hs: 6, cast: false });
    g.add(b);
    beacons.push(b);

    // Brazo robótico con chispa de soldadura
    g.add(cyl(0.2, 0.26, 0.24, MAT.dark, 1.5, 0.24, 1.3, { seg: 14 }));
    g.add(tubeBetween(new THREE.Vector3(1.5, 0.36, 1.3), new THREE.Vector3(1.18, 1.55, 1.22), 0.075, MAT.gold));
    g.add(sphere(0.11, MAT.dark, 1.18, 1.55, 1.22, { ws: 10, hs: 8 }));
    g.add(tubeBetween(new THREE.Vector3(1.18, 1.55, 1.22), new THREE.Vector3(0.66, 1.22, 0.95), 0.065, MAT.gold));
    g.add(cyl(0.05, 0.07, 0.2, MAT.dark, 0.62, 1.16, 0.92, { rx: 0.6, rz: 0.6, seg: 8 }));
    const spark = sphere(0.07, basicGlow('#fff2a8', 1), 0.57, 1.05, 0.88, { ws: 8, hs: 6, cast: false });
    spark.userData.phase = 0;
    g.add(spark);
    sparks.push(spark);
  }

  {
    const g = tiers[2];
    // Segundo pórtico delantero
    for (const s of [-1, 1]) {
      g.add(box(0.26, 2.95, 0.28, MAT.gold, s * 1.92, 1.6, 1.15, { r: 0.06 }));
      g.add(box(0.4, 0.24, 0.42, MAT.dark, s * 1.92, 0.24, 1.15, { r: 0.04 }));
    }
    g.add(box(4.2, 0.24, 0.32, MAT.gold, 0, 3.1, 1.15, { r: 0.07 }));
    for (const s of [-1, 0, 1]) {
      g.add(box(0.26, 0.14, 0.34, glowMat('#fff1c2', 2.6), s * 0.9, 2.95, 1.15, { cast: false }));
    }
    hoist2 = new THREE.Group();
    hoist2.position.set(0.85, 3.0, 1.15);
    hoist2.add(cyl(0.028, 0.028, 1.1, MAT.metal, 0, -0.5, 0, { seg: 6 }));
    hoist2.add(box(0.42, 0.34, 0.42, MAT.dark, 0, -1.1, 0, { r: 0.06 }));
    g.add(hoist2);
    // Tanques de combustible
    for (const s of [-1, 1]) {
      g.add(cyl(0.24, 0.24, 1.05, MAT.gold, 1.15 + s * 0.3, 0.64, -1.72, { seg: 14 }));
      g.add(sphere(0.24, MAT.gold, 1.15 + s * 0.3, 1.17, -1.72, { ws: 12, hs: 8 }));
      g.add(torus(0.25, 0.025, glowMat('#53d7ff', 2), 1.15 + s * 0.3, 0.7, -1.72, { cast: false }));
    }
  }

  {
    const g = tiers[3];
    // Cerchas y segundo holograma
    for (const z of [-0.4, 0.4]) {
      g.add(tubeBetween(new THREE.Vector3(-1.75, 3.15, -1.05), new THREE.Vector3(-1.92, 3.1, 1.15), 0.07, MAT.gold));
      g.add(tubeBetween(new THREE.Vector3(1.75, 3.15, -1.05), new THREE.Vector3(1.92, 3.1, 1.15), 0.07, MAT.gold));
    }
    for (const [x, z] of [
      [-1.75, -0.1],
      [1.75, -0.1],
    ]) {
      g.add(sphere(0.085, glowMat('#ffb347', 3), x, 3.32, z, { ws: 8, hs: 6, cast: false }));
    }
    // Nave pequeña en la cuna delantera
    const s2 = createShip('bombardero', { hologram: true, scale: 0.42 });
    s2.position.set(0.85, 0.95, 1.15);
    s2.rotation.y = -0.3;
    g.add(s2);
    holoShips.push(s2);
    // Emisores
    for (const s of [-1, 1]) {
      g.add(box(0.16, 0.52, 0.16, MAT.dark, s * 1.25, 0.3, 0.35, { r: 0.04 }));
      g.add(sphere(0.07, basicGlow('#9fefff', 1), s * 1.25, 0.6, 0.35, { ws: 8, hs: 6, cast: false }));
    }
  }

  return {
    tiers,
    tick(t, dt) {
      for (let i = 0; i < holoShips.length; i++) {
        holoShips[i].rotation.y += dt * (0.35 - i * 0.1);
        holoShips[i].position.y += 0;
      }
      for (const s of sparks) {
        const v = Math.sin(t * 17) * Math.sin(t * 5.3);
        s.scale.setScalar(v > 0.45 ? 0.6 + v * 0.9 : 0.001);
      }
      if (hoist) hoist.position.y = 3.0 + Math.sin(t * 0.9) * 0.08;
      if (hoist2) hoist2.position.y = 3.0 + Math.sin(t * 0.9 + 1.4) * 0.1;
      for (const b of beacons) b.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.6)) * 0.5);
      if (ring.ref) ring.ref.spin.rotation.y += dt * 0.4;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Muelle de Convoyes                                                  */
/* ------------------------------------------------------------------ */

function buildDock(root) {
  const tiers = newTiers(root);
  const hovers = [];
  const beacons = [];
  const movers = [];
  const orbits = [];

  function addHover(g, ship, x, y, z, ry, phase, roll = 0.05) {
    ship.position.set(x, y, z);
    ship.rotation.y = ry;
    g.add(ship);
    hovers.push({ g: ship, baseY: y, phase, roll, baseRy: ry });
  }

  {
    const g = tiers[0];
    g.add(box(3.0, 0.14, 3.0, MAT.dark, 0, 0.08, 0, { r: 0.05 }));
    g.add(box(3.0, 0.07, 0.2, hazardMat('#f0b429', '#15181c', 4, 1), 0, 0.15, -1.42, { r: 0.02 }));
    g.add(torus(1.15, 0.045, glowMat('#ffd166', 2), 0, 0.17, 0.1, { cast: false }));
    // Mordazas de atraque
    for (const s of [-1, 1]) {
      g.add(box(0.16, 0.55, 0.95, MAT.gold, s * 0.86, 0.42, 0.28, { r: 0.05 }));
      g.add(box(0.38, 0.2, 0.34, MAT.dark, s * 0.86, 0.24, 0.2, { r: 0.04 }));
      g.add(box(0.07, 0.1, 0.8, glowMat('#53d7ff', 2), s * 0.86, 0.72, 0.3, { cast: false }));
    }
    // Baliza
    g.add(cyl(0.05, 0.08, 1.7, MAT.metal, -1.25, 0.98, -1.05, { seg: 8 }));
    const b = sphere(0.09, glowMat('#ffb347', 3), -1.25, 1.9, -1.05, { ws: 10, hs: 8, cast: false });
    g.add(b);
    beacons.push(b);
    // Manguera de combustible
    g.add(pipePath([[1.25, 0.22, -1.05], [1.0, 0.6, -0.7], [0.55, 0.55, -0.15]], 0.05, MAT.rubber));
    for (let i = 0; i < 2; i++) {
      g.add(pipePath([[1.25, 0.22, -1.05 - i * 0.14], [0.98, 0.5 - i * 0.08, -0.7], [0.55, 0.48 - i * 0.1, -0.15]], 0.035, MAT.copper));
    }
    addHover(g, createShip('transporte', { scale: 0.42 }), 0, 1.05, 0.3, -0.5, 0);
    crateAt(g, 1.1, 0.15, 0.95, 0.52, 0.42, 0.52, COL.teal, COL.amber, 'OC-3', 'd1', -0.1);
  }

  {
    const g = tiers[1];
    // Segunda baliza / puesto de control
    g.add(box(0.8, 1.1, 0.6, panelMat('cool', 1, 1), -1.25, 0.6, 0.55, { r: 0.07 }));
    g.add(screen(0.5, 0.3, 'cargo', '#ffd166', -1.25, 0.84, 0.86));
    g.add(box(0.7, 0.08, 0.06, glowMat('#ffd166', 2), -1.25, 1.12, 0.87, { cast: false }));
    crateAt(g, -1.22, 0.15, -0.5, 0.56, 0.46, 0.56, COL.rust, COL.cyan, 'CR-9', 'd2', 0.12);

    // Cinta transportadora
    const conv = new THREE.Group();
    conv.position.set(-0.1, 0.12, 1.15);
    conv.add(box(2.3, 0.24, 0.56, MAT.dark, 0, 0.12, 0, { r: 0.04 }));
    for (let i = 0; i < 9; i++) {
      conv.add(cyl(0.07, 0.07, 0.5, MAT.metal, -1.0 + i * 0.25, 0.26, 0, { rx: Math.PI / 2, seg: 8 }));
    }
    for (const sx of [-0.95, 0.95]) conv.add(box(0.1, 0.2, 0.6, MAT.gold, sx, 0.06, 0, { r: 0.02 }));
    g.add(conv);
    for (let i = 0; i < 2; i++) {
      const m = crate(0.34, 0.28, 0.34, { base: i ? COL.olive : COL.teal, accent: COL.amber, label: `C-${i + 1}`, seed: `conv${i}` });
      m.position.set(-0.8 + i * 0.9, 0.45, 1.15);
      g.add(m);
      movers.push({ g: m, phase: i * 0.5 });
    }
    addHover(g, createShip('transporte', { scale: 0.3 }), 1.05, 0.85, -0.82, -0.2, 1.8, 0.04);
  }

  {
    const g = tiers[2];
    // Grúa y carguero grande
    g.add(cyl(0.1, 0.14, 3.3, MAT.gold, 1.38, 1.75, 1.0, { seg: 10 }));
    g.add(box(0.5, 0.22, 0.5, MAT.dark, 1.38, 0.24, 1.0, { r: 0.05 }));
    g.add(box(2.2, 0.14, 0.2, MAT.gold, 0.55, 3.4, 1.0, { r: 0.05 }));
    g.add(cyl(0.025, 0.025, 1.1, MAT.metal, -0.25, 2.85, 1.0, { seg: 6 }));
    const hook = crate(0.42, 0.34, 0.42, { base: COL.rust, accent: COL.gold, label: 'OC-7', seed: 'hook' });
    hook.position.set(-0.25, 2.0, 1.0);
    g.add(hook);
    movers.push({ g: hook, phase: 2, vertical: true, baseY: 2.0 });
    g.add(box(0.07, 0.07, 2.0, glowMat('#ffd166', 1.8), 0, 3.3, 0.9, { cast: false }));

    addHover(g, createShip('transporte', { scale: 0.62 }), -0.2, 2.9, -1.35, -0.35, 3.2, 0.035);
    const ring = orbitRing(2.1, '#53d7ff', 0.4, 0.25, 0.03, 2);
    ring.tilt.position.set(-0.2, 2.9, -1.35);
    ring.spin.userData.speed = 0.3;
    g.add(ring.tilt);
    orbits.push(ring);
  }

  {
    const g = tiers[3];
    // Luces de pista y tercera mordaza
    for (const [x, z] of [
      [-1.3, 1.3],
      [1.3, 1.3],
      [-1.3, -1.3],
      [1.3, -1.3],
    ]) {
      g.add(cyl(0.07, 0.09, 0.16, MAT.dark, x, 0.2, z, { seg: 8 }));
      const l = sphere(0.06, basicGlow('#7fe9ff', 1), x, 0.32, z, { ws: 8, hs: 6, cast: false });
      g.add(l);
      beacons.push(l);
    }
    crateAt(g, 1.05, 0.15, -0.45, 0.5, 0.4, 0.5, COL.plum, COL.amber, 'MX-4', 'd3', -0.2);
    crateAt(g, 1.07, 0.55, -0.45, 0.44, 0.36, 0.44, COL.olive, COL.gold, 'MX-8', 'd4', 0.1);
    g.add(box(0.55, 0.08, 0.12, glowMat('#53d7ff', 2), 0, 0.17, 1.45, { cast: false }));
  }

  return {
    tiers,
    tick(t, dt) {
      for (const h of hovers) {
        h.g.position.y = h.baseY + Math.sin(t * 1.3 + h.phase) * 0.1;
        h.g.rotation.z = Math.sin(t * 0.9 + h.phase) * h.roll;
        h.g.rotation.y = h.baseRy + Math.sin(t * 0.4 + h.phase) * 0.06;
      }
      hovers.forEach((h) => h.g.userData.tick?.(t, dt));
      for (const b of beacons) {
        if (b.material.isMeshBasicMaterial) b.visible = Math.sin(t * 4 + 0.6) > -0.2;
        else b.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.8)) * 0.45);
      }
      for (const m of movers) {
        if (m.vertical) {
          m.g.position.y = m.baseY + Math.sin(t * 0.8) * 0.14;
        } else {
          const p = ((t * 0.16 + m.phase) % 1 + 1) % 1;
          m.g.position.x = -0.95 + p * 1.9;
        }
      }
      for (const o of orbits) o.spin.rotation.y += dt * (o.spin.userData.speed || 0.3);
    },
  };
}

export const hangarBuilders = {
  warehouse: buildWarehouse,
  shipyard: buildShipyard,
  dock: buildDock,
};
