/**
 * Naves procedurales de Órbita Cero.
 * Cada clase tiene una silueta reconocible construida con primitivas.
 * Orientación: morro hacia +Z, arriba +Y.
 */
import * as THREE from 'three';
import { MAT, box, cyl, sphere, cone, torus, octa, basicGlow, glowMat, crate, place, tintedGlass } from './helpers.js';

const ACCENTS = {
  caza: 0x53d7ff,
  bombardero: 0xffb347,
  crucero: 0x8fb6ff,
  escolta: 0x4be0c0,
  transporte: 0xffd166,
  ingeniero: 0xb6f36a,
};

function engine(g, x, y, z, r, color, len = 0.5) {
  // Carcasa + tobera + disco brillante + estela
  g.add(cyl(r * 1.15, r, len, MAT.dark, x, y, z, { rx: Math.PI / 2, seg: 12 }));
  g.add(cyl(r * 0.82, r * 0.82, 0.05, basicGlow(color, 1), x, y, z - len / 2 - 0.02, { rx: Math.PI / 2, seg: 12, cast: false, receive: false }));
  const flameMat = basicGlow(color, 0.55);
  const flame = cone(r * 0.75, len * 1.9, flameMat, x, y, z - len * 0.5 - len * 0.95, { rx: -Math.PI / 2, seg: 10, cast: false, receive: false });
  flame.userData.flame = true;
  g.add(flame);
  return flame;
}

function wing(w, d, thick, mat, x, z, { dy = 0, sweep = 0.32, dihedral = 0.05, ry = 0 } = {}) {
  const m = box(w, thick, d, mat, x, dy, z, { r: 0.04, rz: dihedral * Math.sign(x), ry });
  return m;
}

function cockpit(g, x, y, z, sx = 0.42, sy = 0.24, sz = 0.56) {
  const c = sphere(1, tintedGlass(0x8fe3ff, 0.45), x, y, z, { ws: 14, hs: 10 });
  c.scale.set(sx, sy, sz);
  g.add(c);
}

function buildCaza() {
  const g = new THREE.Group();
  const hull = MAT.white;
  const dark = MAT.dark;
  // Fuselaje
  g.add(box(0.72, 0.34, 1.9, hull, 0, 0, 0.1, { r: 0.12 }));
  const nose = cone(0.36, 1.25, hull, 0, 0, 1.65, { rx: Math.PI / 2, seg: 4, r: 0.04 });
  nose.rotation.z = Math.PI / 4;
  g.add(nose);
  g.add(cyl(0.17, 0.17, 0.28, basicGlow(ACCENTS.caza, 1.4), 0, 0, 2.26, { rx: Math.PI / 2, seg: 10, cast: false }));
  cockpit(g, 0, 0.23, 0.55);
  // Morro inferior y cañones
  g.add(box(0.4, 0.14, 0.9, dark, 0, -0.22, 0.5, { r: 0.04 }));
  for (const s of [-1, 1]) {
    g.add(cyl(0.045, 0.045, 0.9, MAT.metal, s * 0.42, -0.08, 1.15, { rx: Math.PI / 2, seg: 8 }));
    g.add(cyl(0.02, 0.02, 0.3, basicGlow(ACCENTS.caza, 1.2), s * 0.42, -0.08, 1.72, { rx: Math.PI / 2, seg: 6, cast: false }));
    // Alas en delta
    g.add(box(1.35, 0.07, 1.05, hull, s * 0.95, 0.0, -0.35, { r: 0.035, ry: s * 0.38, rz: s * 0.06 }));
    g.add(box(0.36, 0.045, 0.62, dark, s * 1.46, 0.06, -0.68, { r: 0.03, ry: s * 0.38, rz: s * 0.06 }));
    // Aletas verticales
    g.add(box(0.06, 0.52, 0.6, hull, s * 0.34, 0.28, -0.78, { r: 0.03, rx: -0.28, rz: s * 0.2 }));
    // Motores
    engine(g, s * 0.36, 0, -1.12, 0.2, ACCENTS.caza, 0.55);
    g.add(box(0.08, 0.3, 0.8, dark, s * 0.52, 0.02, -0.86, { r: 0.03 }));
  }
  return g;
}

function buildBombardero() {
  const g = new THREE.Group();
  const hull = MAT.light;
  const dark = MAT.dark;
  // Módulo central
  g.add(box(1.0, 0.62, 2.0, hull, 0, 0.06, 0.1, { r: 0.16 }));
  g.add(box(0.72, 0.36, 0.6, hull, 0, 0.1, 1.25, { r: 0.14 }));
  cockpit(g, 0, 0.3, 1.12, 0.34, 0.22, 0.42);
  // Cabinas gemelas
  for (const s of [-1, 1]) {
    g.add(box(0.52, 0.46, 2.9, dark, s * 0.66, 0.02, 0.06, { r: 0.14 }));
    g.add(cone(0.26, 0.8, hull, s * 0.66, 0.02, 1.85, { rx: Math.PI / 2, seg: 12 }));
    // Torpedos
    g.add(cyl(0.2, 0.2, 1.5, MAT.metal, s * 0.66, -0.42, 0.45, { rx: Math.PI / 2, seg: 12 }));
    g.add(cone(0.2, 0.55, MAT.gold, s * 0.66, -0.42, 1.48, { rx: Math.PI / 2, seg: 12 }));
    g.add(cyl(0.21, 0.21, 0.12, glowMat(0xffb347, 1.6), s * 0.66, -0.42, 0.95, { rx: Math.PI / 2, seg: 12 }));
    // Alas
    g.add(box(1.9, 0.09, 1.35, hull, s * 1.62, 0.06, -0.28, { r: 0.05, ry: s * 0.22 }));
    g.add(box(0.5, 0.06, 0.8, MAT.gold, s * 2.45, 0.1, -0.5, { r: 0.04, ry: s * 0.22 }));
    engine(g, s * 0.66, 0.02, -1.52, 0.28, ACCENTS.bombardero, 0.62);
    engine(g, s * 0.28, 0.02, -1.22, 0.2, ACCENTS.bombardero, 0.48);
    g.add(box(0.07, 0.56, 0.7, dark, s * 0.66, 0.42, -1.1, { r: 0.04, rx: -0.3 }));
  }
  g.add(box(0.9, 0.1, 0.8, hull, 0, 0.2, -1.1, { r: 0.05 }));
  return g;
}

function buildCrucero() {
  const g = new THREE.Group();
  const hull = MAT.light;
  const dark = MAT.dark;
  // Casco alargado
  g.add(box(1.15, 0.72, 4.0, hull, 0, 0, 0.1, { r: 0.2 }));
  g.add(box(0.8, 0.5, 1.0, hull, 0, -0.05, 2.25, { r: 0.18 }));
  g.add(cone(0.4, 1.1, hull, 0, -0.05, 3.25, { rx: Math.PI / 2, seg: 4 }));
  g.add(box(1.2, 0.16, 3.0, dark, 0, -0.42, 0.2, { r: 0.08 }));
  // Puente torre
  g.add(box(0.7, 0.42, 1.25, hull, 0, 0.55, -0.85, { r: 0.12 }));
  g.add(box(0.5, 0.26, 0.6, hull, 0, 0.86, -0.95, { r: 0.08 }));
  g.add(box(0.52, 0.07, 0.1, basicGlow(0x8fe3ff, 1.6), 0, 0.9, -0.62, { cast: false }));
  g.add(box(0.72, 0.05, 0.1, basicGlow(0x8fe3ff, 1.3), 0, 0.6, -0.22, { cast: false }));
  g.add(cyl(0.03, 0.03, 0.75, MAT.metal, 0.18, 1.32, -1.05, { seg: 6 }));
  g.add(sphere(0.07, basicGlow(ACCENTS.crucero, 1.8), 0.18, 1.72, -1.05, { ws: 8, hs: 6, cast: false }));
  // Torretas
  for (const [z, x] of [
    [1.45, 0],
    [0.2, 0],
    [-0.2, 0.58],
    [-0.2, -0.58],
    [0.9, 0.58],
    [0.9, -0.58],
  ]) {
    g.add(cyl(0.2, 0.24, 0.16, dark, x, 0.45, z, { seg: 12 }));
    g.add(cyl(0.035, 0.035, 0.6, MAT.metal, x, 0.47, z + 0.36, { rx: Math.PI / 2, seg: 8 }));
  }
  // Espónones y aletas
  for (const s of [-1, 1]) {
    g.add(box(0.95, 0.34, 1.7, dark, s * 1.0, -0.02, -0.35, { r: 0.1 }));
    g.add(box(0.14, 0.1, 1.1, matGlowLine(), s * 1.38, 0.14, -0.35, { r: 0.03, cast: false }));
    g.add(box(0.6, 0.08, 0.9, hull, s * 1.45, -0.05, 0.85, { r: 0.04, ry: s * 0.25 }));
    engine(g, s * 0.48, 0, -2.02, 0.32, ACCENTS.crucero, 0.7);
    engine(g, s * 0.86, -0.05, -1.72, 0.26, ACCENTS.crucero, 0.6);
  }
  g.add(box(0.9, 0.36, 0.9, dark, 0, 0.1, -2.25, { r: 0.12 }));
  // Antena inferior
  g.add(cyl(0.06, 0.06, 0.5, MAT.metal, 0, -0.72, 0.3, { seg: 8 }));
  g.add(cyl(0.32, 0.32, 0.08, dark, 0, -0.98, 0.3, { seg: 14 }));
  return g;
}

let glowLineMat = null;
function matGlowLine() {
  if (!glowLineMat) glowLineMat = glowMat(0x9fc6ff, 1.8);
  return glowLineMat;
}

function buildEscolta() {
  const g = new THREE.Group();
  const hull = MAT.white;
  const dark = MAT.dark;
  // Casco compacto
  g.add(box(0.95, 0.56, 2.3, hull, 0, 0, 0.05, { r: 0.18 }));
  g.add(box(0.62, 0.36, 0.7, hull, 0, 0.02, 1.42, { r: 0.16 }));
  g.add(cone(0.28, 0.75, hull, 0, 0.02, 2.02, { rx: Math.PI / 2, seg: 12 }));
  cockpit(g, 0, 0.3, 0.72, 0.32, 0.2, 0.42);
  // Cúpula de escudo / radar
  g.add(cyl(0.36, 0.42, 0.18, dark, 0, 0.4, -0.15, { seg: 16 }));
  g.add(sphere(0.3, tintedGlass(ACCENTS.escolta, 0.5), 0, 0.62, -0.15, { ws: 14, hs: 8 }));
  g.add(sphere(0.08, basicGlow(ACCENTS.escolta, 1.8), 0, 0.68, -0.15, { ws: 8, hs: 6, cast: false }));
  g.add(torus(0.44, 0.035, glowMat(ACCENTS.escolta, 1.8), 0, 0.46, -0.15, { rx: 0, ry: 0, rz: 0 }));
  // Pods laterales generadores de escudo
  for (const s of [-1, 1]) {
    g.add(cyl(0.26, 0.26, 1.25, dark, s * 0.92, 0, -0.1, { rx: Math.PI / 2, seg: 14 }));
    g.add(torus(0.3, 0.05, glowMat(ACCENTS.escolta, 2), s * 0.92, 0, 0.35, { rx: 0, ry: 0, rz: 0 }));
    g.add(torus(0.3, 0.05, glowMat(ACCENTS.escolta, 2), s * 0.92, 0, -0.35, { rx: 0, ry: 0, rz: 0 }));
    g.add(box(0.4, 0.1, 0.9, hull, s * 0.62, 0.02, -0.1, { r: 0.04 }));
    g.add(box(0.5, 0.07, 0.55, hull, s * 1.22, 0.02, -0.65, { r: 0.03, ry: s * 0.3 }));
    engine(g, s * 0.34, 0, -1.22, 0.22, ACCENTS.escolta, 0.5);
    g.add(cyl(0.03, 0.03, 0.6, MAT.metal, s * 0.34, 0.34, -1.05, { seg: 6 }));
  }
  return g;
}

function buildTransporte() {
  const g = new THREE.Group();
  const hull = MAT.light;
  const dark = MAT.dark;
  // Espina dorsal
  g.add(box(0.6, 0.46, 3.6, dark, 0, 0.05, 0, { r: 0.14 }));
  g.add(box(0.86, 0.62, 0.9, hull, 0, 0.12, 1.55, { r: 0.16 }));
  cockpit(g, 0, 0.22, 2.02, 0.36, 0.22, 0.3);
  g.add(cone(0.24, 0.4, hull, 0, 0.12, 2.2, { rx: Math.PI / 2, seg: 12 }));
  // Contenedores a los lados
  const labels = ['M-12', 'CR-4', 'AL-9', 'FU-2'];
  let k = 0;
  for (const s of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const c = crate(0.66, 0.52, 0.86, {
          base: row === 0 ? '#356b78' : '#7a5a33',
          accent: col === 0 ? '#f0b23a' : '#53d7ff',
          label: labels[k++ % labels.length],
          seed: `tr-${s}-${row}-${col}`,
        });
        // 2 filas a lo largo de Z y 2 alturas
        c.rotation.y = Math.PI / 2;
        c.position.set(s * 0.78, 0.02 + col * 0.56, -0.9 + row * 0.98);
        g.add(c);
      }
    }
    // Patines de carga
    g.add(box(0.12, 0.14, 2.7, MAT.metal, s * 1.12, -0.42, -0.4, { r: 0.04 }));
    g.add(box(0.34, 0.12, 0.7, hull, s * 1.52, 0.05, -1.35, { r: 0.04, ry: s * 0.2 }));
    g.add(box(0.1, 0.5, 0.6, hull, s * 0.4, 0.48, -1.5, { r: 0.04, rx: -0.25 }));
    // Nacelas
    g.add(cyl(0.24, 0.24, 1.5, MAT.metal, s * 1.05, 0.1, -0.35, { rx: Math.PI / 2, seg: 14 }));
    g.add(cyl(0.26, 0.26, 0.2, dark, s * 1.05, 0.1, 0.42, { rx: Math.PI / 2, seg: 14 }));
    engine(g, s * 1.05, 0.1, -1.2, 0.22, ACCENTS.transporte, 0.55);
  }
  // Grúa superior
  g.add(box(0.16, 0.9, 0.16, MAT.gold, 0, 0.55, 0.95, { r: 0.04 }));
  g.add(box(0.12, 0.12, 0.9, MAT.gold, 0.3, 0.92, 1.25, { r: 0.03, ry: -0.5 }));
  return g;
}

function buildIngeniero() {
  const g = new THREE.Group();
  const hull = MAT.light;
  const dark = MAT.dark;
  // Cápsula central
  g.add(box(1.05, 0.75, 1.55, hull, 0, 0.05, 0, { r: 0.22 }));
  g.add(box(0.82, 0.42, 0.8, dark, 0, 0.3, 0.75, { r: 0.16 }));
  cockpit(g, 0, 0.36, 0.95, 0.34, 0.2, 0.34);
  // Depósitos
  for (const s of [-1, 1]) {
    g.add(cyl(0.22, 0.22, 1.0, MAT.gold, s * 0.62, -0.08, -0.15, { rx: Math.PI / 2, seg: 14 }));
    g.add(sphere(0.22, MAT.gold, s * 0.62, -0.08, 0.35, { ws: 12, hs: 8 }));
    g.add(sphere(0.22, MAT.gold, s * 0.62, -0.08, -0.65, { ws: 12, hs: 8 }));
    // Brazos robóticos
    const armMat = MAT.gold;
    g.add(cyl(0.07, 0.07, 1.15, armMat, s * 0.86, 0.02, 1.05, { rx: Math.PI / 2 - s * 0.22, rz: -s * 0.28, seg: 8 }));
    g.add(cyl(0.07, 0.07, 0.8, armMat, s * 1.02, 0.02, 1.75, { rx: Math.PI / 2 + s * 0.5, seg: 8 }));
    g.add(box(0.3, 0.16, 0.3, dark, s * 1.14, -0.16, 2.1, { r: 0.06, ry: s * 0.3 }));
    g.add(sphere(0.06, basicGlow(0xf7ff8a, 2.2), s * 1.14, -0.24, 2.24, { ws: 8, hs: 6, cast: false }));
    engine(g, s * 0.42, 0.02, -1.05, 0.22, ACCENTS.ingeniero, 0.5);
    g.add(box(0.16, 0.2, 0.8, dark, s * 0.7, 0.35, -0.65, { r: 0.05 }));
  }
  // Antena / plato de comunicaciones
  g.add(cyl(0.06, 0.06, 0.55, MAT.metal, 0, 0.6, -0.35, { seg: 8 }));
  const dish = sphere(0.34, MAT.white, 0, 0.92, -0.35, { ws: 16, hs: 8, phi: Math.PI / 2.6 });
  dish.rotation.x = -0.9;
  g.add(dish);
  g.add(sphere(0.06, basicGlow(ACCENTS.ingeniero, 2), 0, 1.02, -0.12, { ws: 8, hs: 6, cast: false }));
  return g;
}

const BUILDERS = {
  caza: buildCaza,
  bombardero: buildBombardero,
  crucero: buildCrucero,
  escolta: buildEscolta,
  transporte: buildTransporte,
  ingeniero: buildIngeniero,
};

/** Crea una nave de la clase indicada. `owned=false` la deja como holograma. */
export function createShip(type, { scale = 1, hologram = false } = {}) {
  const g = BUILDERS[type] ? BUILDERS[type]() : buildCaza();
  g.scale.setScalar(scale);

  const flames = [];
  g.traverse((o) => {
    if (o.userData.flame) flames.push(o);
  });

  let holoMats = null;
  if (hologram) {
    holoMats = [];
    g.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.flame) {
        o.visible = false;
        return;
      }
      const m = new THREE.MeshBasicMaterial({
        color: 0x4fd8ff,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
        toneMapped: false,
      });
      o.material = m;
      holoMats.push(m);
    });
  }

  g.userData.shipType = type;
  g.userData.flames = flames;
  g.userData.accent = ACCENTS[type];
  g.userData.tick = (t, dt) => {
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      const base = 0.85 + Math.sin(t * 9 + i * 1.7) * 0.12 + Math.sin(t * 23 + i) * 0.05;
      f.scale.set(1, base, 1);
    }
  };
  return g;
}

export { ACCENTS };
