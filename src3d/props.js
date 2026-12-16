/**
 * Piezas reutilizables para los modelos de edificios.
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
  screen,
  glowMat,
  basicGlow,
  tintedGlass,
} from './helpers.js';

export const bark = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.9, metalness: 0 });

/** Consola con pantalla inclinada. */
export function consoleUnit(color = '#59d6e8', kind = 'graph', w = 1.05) {
  const g = new THREE.Group();
  g.add(box(w, 0.52, 0.55, MAT.dark, 0, 0.26, 0, { r: 0.08 }));
  g.add(box(w + 0.06, 0.06, 0.62, MAT.metal, 0, 0.55, 0, { r: 0.03 }));
  g.add(box(0.14, 0.1, 0.04, glowMat(color, 1.8), 0, 0.36, 0.29, { cast: false }));
  g.add(screen(w * 0.8, 0.42, kind, color, 0, 0.78, -0.02, { rx: -0.32 }));
  g.add(box(w * 0.86, 0.08, 0.08, MAT.metal, 0, 0.82, -0.25, { r: 0.02 }));
  return g;
}

/** Planta hidropónica de follaje procedural. */
export function plant(seed = 0, scale = 1) {
  const g = new THREE.Group();
  const stemH = 0.26 + (seed % 3) * 0.07;
  g.add(cyl(0.03, 0.05, stemH, MAT.leafDark, 0, stemH / 2, 0, { seg: 6, cast: false }));
  const mats = [MAT.leaf, MAT.leafDark, MAT.leafLight];
  const a = ico(0.2, mats[seed % 3], 0, stemH + 0.12, 0, { detail: 1 });
  a.scale.set(1, 0.88, 1);
  g.add(a);
  const d = seed % 2 ? 1 : -1;
  g.add(ico(0.14, mats[(seed + 1) % 3], 0.13 * d, stemH + 0.04, 0.1, { detail: 1 }));
  g.add(ico(0.12, mats[(seed + 2) % 3], -0.1 * d, stemH + 0.02, -0.09, { detail: 1 }));
  g.add(ico(0.11, mats[(seed + 1) % 3], 0.02, stemH + 0.2, -0.08 * d, { detail: 1 }));
  g.scale.setScalar(scale);
  return g;
}

/** Árbol pequeño para invernadero y laboratorio genético. */
export function tree(scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.07, 0.12, 0.8, bark, 0, 0.4, 0, { seg: 8 }));
  g.add(cyl(0.04, 0.06, 0.45, bark, 0.16, 0.85, 0.05, { seg: 6, rz: -0.6 }));
  g.add(cyl(0.04, 0.06, 0.4, bark, -0.14, 0.8, -0.04, { seg: 6, rz: 0.55 }));
  const leaves = [
    [0, 1.2, 0, 0.42, MAT.leaf],
    [0.3, 1.0, 0.12, 0.3, MAT.leafDark],
    [-0.28, 1.02, -0.1, 0.3, MAT.leafLight],
    [0.12, 1.45, -0.1, 0.28, MAT.leafLight],
    [-0.18, 1.32, 0.22, 0.25, MAT.leaf],
  ];
  for (const [x, y, z, r, m] of leaves) {
    const s = sphere(r, m, x, y, z, { ws: 10, hs: 8 });
    s.scale.y = 0.86;
    g.add(s);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Hélice de ADN holográfica (dos hebras + pares). */
export function helix(colorA = '#4fd8ff', colorB = '#ff6bd6', height = 1.1, radius = 0.26) {
  const g = new THREE.Group();
  const n = 14;
  const mats = [basicGlow(colorA, 1), basicGlow(colorB, 1)];
  const beadMat = basicGlow('#eafcff', 0.7);
  for (let i = 0; i < n; i++) {
    const y = (i / (n - 1)) * height;
    const a = (i / (n - 1)) * Math.PI * 3.2;
    for (let s = 0; s < 2; s++) {
      const ang = a + s * Math.PI;
      const m = sphere(0.045, mats[s], Math.cos(ang) * radius, y, Math.sin(ang) * radius, { ws: 6, hs: 5, cast: false });
      g.add(m);
    }
    if (i % 2 === 0) {
      const m = cyl(0.014, 0.014, radius * 2, beadMat, 0, y, 0, { seg: 5, cast: false, ry: -a });
      g.add(m);
    }
  }
  return g;
}

/** Solar vacío con holograma de obra para edificios sin construir (nivel 0). */
export function emptySite(radius, accent = '#59d6e8') {
  const g = new THREE.Group();
  g.add(cyl(radius * 0.82, radius * 0.88, 0.12, MAT.dark, 0, 0.06, 0, { seg: 24 }));
  g.add(torus(radius * 0.84, 0.045, glowMat(accent, 1.5), 0, 0.13, 0, { cast: false }));
  // Contorno holográfico
  const w = radius * 1.05;
  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 1.4, w)),
    new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.55, toneMapped: false }),
  );
  wire.position.y = 0.9;
  g.add(wire);
  const marker = new THREE.Group();
  marker.position.y = 2.0;
  marker.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), basicGlow(accent, 1)));
  const ring = torus(0.36, 0.025, basicGlow(accent, 0.9), 0, 0, 0, { cast: false });
  marker.add(ring);
  g.add(marker);
  g.userData.tick = (t) => {
    marker.position.y = 2.0 + Math.sin(t * 2.2) * 0.12;
    marker.rotation.y = t * 1.2;
    wire.material.opacity = 0.42 + Math.sin(t * 2.6) * 0.14;
  };
  return g;
}

/** Anillo orbital con satélite: devuelve { tilt, spin } para animar spin.rotation.y. */
export function orbitRing(radius, color = '#59d6e8', tiltX = 0.5, tiltZ = 0.28, tube = 0.026, intensity = 2.6) {
  const tilt = new THREE.Group();
  tilt.rotation.set(tiltX, 0, tiltZ);
  const spin = new THREE.Group();
  tilt.add(spin);
  spin.add(torus(radius, tube, glowMat(color, intensity), 0, 0, 0, { cast: false, rs: 6, ts: 48 }));
  const sat = sphere(0.075, basicGlow('#ffffff', 1), radius, 0, 0, { ws: 8, hs: 6, cast: false });
  spin.add(sat);
  return { tilt, spin };
}

/** Barra de luz de cultivo con soportes. */
export function growLight(width, color = 0xff5fd2, y = 1.5) {
  const g = new THREE.Group();
  const bar = box(width, 0.06, 0.16, glowMat(color, 2.4), 0, y, 0, { r: 0.02, cast: false, receive: false });
  g.add(bar);
  g.add(box(width + 0.12, 0.09, 0.24, MAT.dark, 0, y + 0.07, 0, { r: 0.02 }));
  for (const s of [-1, 1]) {
    g.add(cyl(0.035, 0.035, y - 0.05, MAT.metal, (s * width) / 2, (y - 0.05) / 2, 0, { seg: 6 }));
  }
  g.userData.bar = bar;
  return g;
}

/** Andamio de obra que aparece mientras el edificio se mejora. */
export function scaffold(radius) {
  const g = new THREE.Group();
  const pts = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    pts.push([x, z]);
    g.add(cyl(0.05, 0.05, 2.6, MAT.gold, x, 1.3, z, { seg: 6 }));
    g.add(box(0.14, 0.1, 0.14, MAT.dark, x, 2.62, z, { r: 0.02 }));
  }
  for (const y of [0.85, 1.7, 2.45]) {
    for (let i = 0; i < n; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % n];
      const a = new THREE.Vector3(x1, y, z1);
      const b = new THREE.Vector3(x2, y, z2);
      const len = a.distanceTo(b);
      const ang = Math.atan2(z2 - z1, x2 - x1);
      g.add(box(len, 0.06, 0.06, MAT.gold, (x1 + x2) / 2, y, (z1 + z2) / 2, { r: 0.02, ry: -ang }));
    }
  }
  g.visible = false;
  return g;
}
