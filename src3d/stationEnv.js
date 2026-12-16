/**
 * Entorno de la estación: salas recortadas (cutaway), núcleo central,
 * cúpula de escudo y detalles de casco.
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
  screen,
  glowMat,
  basicGlow,
  tintedGlass,
  panelMat,
  floorMat,
  hazardMat,
  grateMat,
  beam,
} from './helpers.js';

export const ROOMS = {
  puente: { id: 'puente', center: [-9.5, -8.5], w: 13, d: 11, floorY: 0.55, kind: 'bridge', accent: '#59d6e8', panel: 'cool' },
  invernadero: { id: 'invernadero', center: [9.5, -8.5], w: 13, d: 11, floorY: 0.45, kind: 'greenhouse', accent: '#6fe3a8', panel: 'green' },
  corredor: { id: 'corredor', center: [-9.5, 8.5], w: 13, d: 11, floorY: 0.45, kind: 'corridor', accent: '#ff6b3d', panel: 'red' },
  hangar: { id: 'hangar', center: [9.5, 8.5], w: 14, d: 12, floorY: 0.3, kind: 'hangar', accent: '#ffbf47', panel: 'dark' },
};

function underGreebles(g, w, d, floorY, seed) {
  // Tanques, conductos y antenas bajo la plataforma
  const y = floorY - 1.35;
  const tankMat = MAT.metal;
  g.add(cyl(0.55, 0.55, 3.2, tankMat, -w * 0.22, y - 0.35, d * 0.12, { rx: Math.PI / 2, seg: 14 }));
  for (const dz of [-1.1, 1.1]) {
    g.add(torus(0.58, 0.08, MAT.dark, -w * 0.22, y - 0.35, d * 0.12 + dz, { rs: 6, ts: 16, cast: false }));
  }
  g.add(pipePath(
    [
      [-w * 0.35, y - 0.2, -d * 0.25],
      [-w * 0.1, y - 0.55, -d * 0.2],
      [w * 0.12, y - 0.55, d * 0.05],
      [w * 0.3, y - 0.2, d * 0.2],
    ],
    0.11,
    MAT.copper,
  ));
  g.add(pipePath(
    [
      [-w * 0.3, y - 0.6, d * 0.2],
      [-w * 0.05, y - 0.85, d * 0.1],
      [w * 0.2, y - 0.85, -d * 0.18],
    ],
    0.08,
    MAT.dark,
  ));
  // Tobera auxiliar
  const tx = w * 0.28;
  const tz = -d * 0.18;
  g.add(cyl(0.42, 0.58, 0.8, MAT.hullDeep, tx, y - 0.4, tz, { seg: 16 }));
  g.add(torus(0.46, 0.07, glowMat('#53d7ff', 2), tx, y - 0.84, tz, { cast: false, rs: 6, ts: 20 }));
  // Antena
  g.add(cyl(0.04, 0.07, 1.6, MAT.metal, w * 0.05, y - 0.8, -d * 0.3, { rx: 0.35, rz: 0.2, seg: 6 }));
  g.add(sphere(0.07, basicGlow('#ffb347', 1), w * 0.05 + 0.3, y - 1.5, -d * 0.3, { ws: 8, hs: 6, cast: false }));
}

/** Construye la carcasa de una sala: suelo, muros bajos, pared trasera y detalles. */
export function createRoomShell(def) {
  const g = new THREE.Group();
  const [cx, cz] = def.center;
  const { w, d, floorY } = def;
  g.position.set(cx, 0, cz);

  // Suelo y casco
  const floor = box(w, 0.36, d, floorMat(def.kind, Math.round(w / 3.2), Math.round(d / 3.2)), 0, floorY - 0.18, 0, { r: 0.05, cast: false });
  g.add(floor);
  g.add(box(w + 0.5, 1.0, d + 0.5, MAT.hull, 0, floorY - 0.86, 0, { r: 0.22 }));
  g.add(box(w + 0.95, 0.4, d + 0.95, MAT.hullDeep, 0, floorY - 1.58, 0, { r: 0.16 }));
  underGreebles(g, w, d, floorY, def.id);

  // Zócalo perimetral bajo
  const wallMat = panelMat(def.panel, Math.round(w / 3), 1);
  for (const s of [-1, 1]) {
    g.add(box(w + 0.3, 0.42, 0.26, wallMat, 0, floorY + 0.21, s * (d / 2 - 0.02), { r: 0.05 }));
    g.add(box(0.26, 0.42, d + 0.3, wallMat, s * (w / 2 - 0.02), floorY + 0.21, 0, { r: 0.05 }));
    // Postes de esquina
    for (const t of [-1, 1]) {
      g.add(box(0.36, 2.5, 0.36, MAT.dark, s * (w / 2 - 0.1), floorY + 1.25, t * (d / 2 - 0.1), { r: 0.06 }));
      g.add(box(0.42, 0.1, 0.42, glowMat(def.accent, 1.9), s * (w / 2 - 0.1), floorY + 2.54, t * (d / 2 - 0.1), { cast: false }));
    }
  }
  // Líneas de luz en el borde del suelo
  const trim = glowMat(def.accent, 1.8);
  const ty = floorY + 0.025;
  for (const s of [-1, 1]) {
    g.add(box(w - 1.1, 0.035, 0.06, trim, 0, ty, s * (d / 2 - 0.42), { cast: false }));
    g.add(box(0.06, 0.035, d - 1.1, trim, s * (w / 2 - 0.42), ty, 0, { cast: false }));
  }

  if (def.kind === 'bridge') {
    // Ventanal panorámico en la pared trasera
    const z = -d / 2 + 0.18;
    const glass = box(w - 1.1, 1.75, 0.08, tintedGlass(0x74dff5, 0.3), 0, floorY + 1.42, z, { r: 0.02, cast: false, receive: false });
    g.add(glass);
    g.add(box(w + 0.1, 0.55, 0.34, panelMat('cool', 3, 1), 0, floorY + 0.27, z, { r: 0.06 }));
    g.add(box(w + 0.1, 0.3, 0.38, MAT.dark, 0, floorY + 2.42, z, { r: 0.06 }));
    for (let i = -2; i <= 2; i++) {
      g.add(box(0.16, 1.9, 0.34, MAT.dark, i * (w / 5.35), floorY + 1.44, z, { r: 0.04 }));
    }
    g.add(box(w - 1.0, 0.05, 0.08, glowMat(def.accent, 2.4), 0, floorY + 2.56, z + 0.2, { cast: false }));
    // Barandilla
    g.add(box(w - 1.4, 0.05, 0.05, MAT.metal, 0, floorY + 0.9, z + 0.45, { r: 0.02 }));
    for (let i = -3; i <= 3; i++) {
      g.add(cyl(0.025, 0.025, 0.9, MAT.metal, i * 1.65, floorY + 0.45, z + 0.45, { seg: 6 }));
    }
    // Vigas superiores
    for (const bz of [z, -d / 4]) {
      g.add(box(w + 0.2, 0.24, 0.3, MAT.dark, 0, floorY + 2.78, bz, { r: 0.06 }));
    }
    for (const s of [-1, 1]) {
      g.add(tubeBetween(new THREE.Vector3(s * (w / 2 - 0.1), floorY + 2.5, -d / 2 + 0.1), new THREE.Vector3(s * (w / 2 - 0.1), floorY + 2.78, -d / 4), 0.07, MAT.metal));
    }
    // Piloto de estado en el zócalo
    for (let i = 0; i < 6; i++) {
      g.add(box(0.35, 0.08, 0.05, glowMat(i % 3 === 0 ? '#ffd166' : def.accent, 2), -2.5 + i * 1.0, floorY + 0.34, z + 0.2, { cast: false }));
    }
  } else if (def.kind === 'greenhouse') {
    // Cúpula de vidrio con nervaduras
    const domeGroup = new THREE.Group();
    domeGroup.position.y = floorY + 0.02;
    domeGroup.scale.set(1.13, 0.62, 0.94);
    const glassDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.45, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xa9ecd2,
        roughness: 0.05,
        metalness: 0.15,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    domeGroup.add(glassDome);
    const ribMat = MAT.metal;
    for (let k = 0; k < 6; k++) {
      const rib = torus(5.49, 0.085, ribMat, 0, 0, 0, { arc: Math.PI, rx: 0, ry: (k / 6) * Math.PI, rz: 0, cast: false });
      domeGroup.add(rib);
    }
    for (const y of [1.6, 3.2, 4.35]) {
      const r = Math.sqrt(Math.max(0.01, 5.45 * 5.45 - y * y));
      domeGroup.add(torus(r, 0.06, ribMat, 0, y, 0, { cast: false, rx: Math.PI / 2 }));
    }
    g.add(domeGroup);
    // Anillo luminoso en la base de la cúpula
    g.add(torus(w * 0.4, 0.05, glowMat(def.accent, 1.9), 0, floorY + 0.06, 0, { cast: false }));
    // Topes/banquillos traseros
    g.add(box(w - 1.6, 0.35, 0.5, panelMat('green', 3, 1), 0, floorY + 0.26, -d / 2 + 0.38, { r: 0.06 }));
    for (let i = 0; i < 5; i++) {
      g.add(box(0.3, 0.32, 0.22, MAT.leafDark, -4.6 + i * 2.3, floorY + 0.56, -d / 2 + 0.38, { r: 0.08 }));
    }
  } else if (def.kind === 'corridor') {
    // Pared trasera técnica con tuberías y luces de emergencia
    const z = -d / 2 + 0.2;
    g.add(box(w, 2.35, 0.3, panelMat('dark', 4, 1), 0, floorY + 1.18, z, { r: 0.05 }));
    g.add(box(w, 0.26, 0.34, hazardMat('#f0b429', '#15181c', 6, 1), 0, floorY + 0.62, z + 0.03, { r: 0.03 }));
    g.add(box(w - 0.4, 0.06, 0.08, glowMat('#ff5a3a', 2.2), 0, floorY + 2.3, z + 0.18, { cast: false }));
    // Conductos horizontales
    for (const [py, r, mat] of [
      [1.1, 0.11, MAT.copper],
      [1.42, 0.08, MAT.metal],
      [1.7, 0.13, MAT.dark],
    ]) {
      g.add(cyl(r, r, w - 0.8, mat, 0, floorY + py, z + 0.28, { rz: Math.PI / 2, seg: 10 }));
    }
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      g.add(box(0.2, 1.6, 0.14, MAT.metal, x, floorY + 1.35, z + 0.2, { r: 0.03 }));
    }
    // Balizas rojas en las esquinas
    for (const s of [-1, 1]) {
      const b = sphere(0.11, glowMat('#ff4a2e', 2.8), s * (w / 2 - 0.75), floorY + 2.25, -d / 2 + 0.55, { ws: 10, hs: 8, cast: false });
      g.add(b);
      g.add(sign('SECTOR C', 1.5, 0.34, s * 3.4, floorY + 2.0, z + 0.19, { accent: '#ff6b3d', size: 46, width: 512 }));
    }
    // Cajas y bidones en la esquina delantera
    g.add(box(1.0, 0.75, 0.8, MAT.gold, -4.9, floorY + 0.38, 3.9, { r: 0.08, ry: 0.25 }));
    g.add(box(0.7, 0.55, 0.7, panelMat('red', 1, 1), -4.2, floorY + 0.28, 4.2, { r: 0.08, ry: -0.2 }));
    for (const [x, z] of [
      [4.6, 4.2],
      [5.05, 3.9],
    ]) {
      g.add(cyl(0.26, 0.26, 0.85, MAT.copper, x, floorY + 0.43, z, { seg: 14 }));
      g.add(torus(0.27, 0.035, glowMat('#ffb347', 1.8), x, floorY + 0.6, z, { cast: false }));
    }
    // Rejilla central de suelo
    g.add(box(3.6, 0.03, 1.1, grateMat(4, 1), 0, floorY + 0.02, 2.4, { r: 0, cast: false }));
    g.add(box(3.8, 0.05, 0.12, hazardMat('#f0b429', '#15181c', 5, 1), 0, floorY + 0.03, 1.78, { cast: false, r: 0 }));
    g.add(box(3.8, 0.05, 0.12, hazardMat('#f0b429', '#15181c', 5, 1), 0, floorY + 0.03, 3.02, { cast: false, r: 0 }));
  } else if (def.kind === 'hangar') {
    // Pared trasera corrugada con rótulo
    const z = -d / 2 + 0.2;
    g.add(box(w, 2.9, 0.34, panelMat('dark', 5, 2), 0, floorY + 1.46, z, { r: 0.06 }));
    for (let i = -5; i <= 5; i++) {
      g.add(box(0.18, 2.7, 0.12, MAT.metal, i * (w / 11.5), floorY + 1.46, z + 0.2, { r: 0.03 }));
    }
    g.add(box(w + 0.1, 0.34, 0.44, MAT.dark, 0, floorY + 3.02, z, { r: 0.08 }));
    g.add(box(w - 0.4, 0.08, 0.08, glowMat('#ffbf47', 2.2), 0, floorY + 2.86, z + 0.25, { cast: false }));
    g.add(sign('HANGAR', 3.0, 0.62, 0, floorY + 2.18, z + 0.28, { accent: '#ffbf47', size: 58, width: 768, height: 128 }));
    for (const s of [-1, 1]) {
      g.add(box(0.16, 0.5, 0.16, MAT.dark, s * 5.2, floorY + 2.2, z + 0.32, { r: 0.04 }));
      g.add(box(0.24, 0.3, 0.12, glowMat('#fff1c2', 2.6), s * 5.2, floorY + 2.2, z + 0.42, { cast: false }));
    }
    // Pista de aterrizaje H-01
    const px = -1.7;
    const pz = 2.5;
    const padMat = new THREE.MeshStandardMaterial({ map: cratePad(), metalness: 0.4, roughness: 0.6 });
    const pad = new THREE.Mesh(new THREE.CircleGeometry(1.75, 36), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, floorY + 0.025, pz);
    pad.receiveShadow = true;
    g.add(pad);
    g.add(torus(1.72, 0.05, glowMat('#ffbf47', 2.1), px, floorY + 0.04, pz, { cast: false, rs: 6, ts: 48 }));
    g.add(torus(1.35, 0.025, MAT.metal, px, floorY + 0.04, pz, { cast: false, rs: 6, ts: 48 }));
    for (const [dx, dz] of [
      [-1.2, -1.2],
      [1.2, -1.2],
      [-1.2, 1.2],
      [1.2, 1.2],
    ]) {
      g.add(cyl(0.07, 0.09, 0.12, MAT.dark, px + dx, floorY + 0.06, pz + dz, { seg: 8 }));
      g.add(sphere(0.055, basicGlow('#ffd166', 1), px + dx, floorY + 0.14, pz + dz, { ws: 8, hs: 6, cast: false }));
    }
    // Líneas guía amarillas en el suelo
    for (const x of [-5.9, 0.25, 6.2]) {
      g.add(box(0.12, 0.03, d - 1.4, hazardMat('#f0b429', '#15181c', 1, 6), x, floorY + 0.02, 0, { cast: false, r: 0 }));
    }
    // Cinta de borde delantero
    g.add(box(w - 0.6, 0.05, 0.16, hazardMat('#f0b429', '#15181c', 6, 1), 0, floorY + 0.03, d / 2 - 0.35, { cast: false, r: 0 }));
  }

  return g;
}

let padTexture = null;
function cratePad() {
  if (padTexture) return padTexture;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#222a33';
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(255,191,71,0.55)';
  x.lineWidth = 10;
  x.beginPath();
  x.arc(256, 256, 222, 0, Math.PI * 2);
  x.stroke();
  x.setLineDash([34, 22]);
  x.strokeStyle = 'rgba(255,255,255,0.22)';
  x.lineWidth = 6;
  x.beginPath();
  x.arc(256, 256, 186, 0, Math.PI * 2);
  x.stroke();
  x.setLineDash([]);
  x.fillStyle = 'rgba(255,255,255,0.82)';
  x.font = '800 150px "Orbitron", Arial Black, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('H-01', 256, 250);
  x.font = '700 34px "Rajdhani", Arial, sans-serif';
  x.fillStyle = 'rgba(255,191,71,0.9)';
  x.fillText('ÓRBITA CERO · HANGAR', 256, 356);
  // desgaste
  x.globalAlpha = 0.08;
  for (let i = 0; i < 60; i++) {
    x.fillStyle = i % 2 ? '#000' : '#fff';
    x.fillRect((i * 97) % 512, (i * 53) % 512, 40 + (i % 5) * 12, 3);
  }
  padTexture = new THREE.CanvasTexture(c);
  padTexture.colorSpace = THREE.SRGBColorSpace;
  return padTexture;
}

/** Núcleo central: plataforma octogonal, reactor de energía y propulsores. */
export function createHub() {
  const g = new THREE.Group();
  const topY = 0.52;
  const plat = cyl(5.0, 5.3, 0.56, grateMat(3, 3), 0, 0.24, 0, { seg: 8, r: 0, cast: false });
  plat.rotation.y = Math.PI / 8;
  g.add(plat);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.02, 5.02, 0.1, 8, 1, true), MAT.metal);
  rim.position.y = 0.36;
  rim.rotation.y = Math.PI / 8;
  g.add(rim);
  g.add(torus(4.72, 0.055, glowMat('#59d6e8', 2.1), 0, topY - 0.02, 0, { cast: false }));

  // Casco y propulsor principal
  const hull = cyl(4.7, 4.3, 2.0, MAT.hull, 0, -1.0, 0, { seg: 8, r: 0.2 });
  hull.rotation.y = Math.PI / 8;
  g.add(hull);
  g.add(cyl(3.4, 3.9, 1.0, MAT.hullDeep, 0, -2.35, 0, { seg: 20 }));
  g.add(torus(2.75, 0.14, MAT.dark, 0, -2.85, 0, { cast: false }));
  g.add(torus(2.45, 0.12, glowMat('#59d6e8', 2.6), 0, -2.9, 0, { cast: false }));
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.85, 0.9, 24, 1, true), MAT.hullDeep);
  nozzle.material.side = THREE.DoubleSide;
  nozzle.position.y = -3.3;
  g.add(nozzle);
  // Llama del propulsor (cono invertido aditivo)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x59d6e8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(2.05, 6.5, 24, 1, true), flameMat);
  flame.rotation.x = Math.PI;
  flame.position.y = -3.7 - 3.25;
  g.add(flame);
  const flameInner = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xc8f6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  flameInner.rotation.x = Math.PI;
  flameInner.position.y = -3.7 - 2.1;
  g.add(flameInner);

  // Reactor central
  g.add(cyl(0.95, 1.3, 0.5, MAT.dark, 0, topY + 0.25, 0, { seg: 20 }));
  g.add(cyl(0.8, 0.8, 0.06, MAT.metal, 0, topY + 0.52, 0, { seg: 20 }));
  const tube = cyl(0.64, 0.64, 2.3, tintedGlass(0x59d6e8, 0.18), 0, topY + 1.7, 0, { seg: 20, open: true, cast: false, receive: false });
  g.add(tube);
  const coreMat = glowMat('#59d6e8', 2.8);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), coreMat);
  core.position.y = topY + 1.85;
  g.add(core);
  g.add(sphere(0.2, basicGlow('#e6fbff', 1), 0, topY + 1.85, 0, { ws: 12, hs: 10, cast: false }));
  const rings = [];
  for (const [r, tiltX, tiltZ, col] of [
    [0.98, Math.PI / 2 + 0.35, 0.2, '#8fe9ff'],
    [1.12, Math.PI / 2 - 0.4, 0.6, '#ffd166'],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.y = topY + 1.85;
    pivot.rotation.set(tiltX, 0, tiltZ);
    const ring = torus(r, 0.035, glowMat(col, 2.2), 0, 0, 0, { cast: false, rs: 6, ts: 40 });
    pivot.add(ring);
    g.add(pivot);
    rings.push(pivot);
  }
  g.add(cyl(0.55, 0.8, 0.34, MAT.metal, 0, topY + 3.0, 0, { seg: 18 }));
  g.add(torus(0.6, 0.045, glowMat('#59d6e8', 2.4), 0, topY + 3.18, 0, { cast: false }));
  g.add(cyl(0.1, 0.16, 0.6, MAT.dark, 0, topY + 3.45, 0, { seg: 10 }));
  g.add(sphere(0.11, basicGlow('#d8f8ff', 1), 0, topY + 3.82, 0, { ws: 10, hs: 8, cast: false }));
  const topBeam = beam(0.42, 8.5, '#59d6e8', 0.3, 0, topY + 3.8, 0);
  g.add(topBeam);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      // Pequeños pilones en los accesos diagonales
      const a = Math.PI / 4 + (s > 0 ? 0 : Math.PI / 2) + (t > 0 ? 0 : -Math.PI / 2);
      const x = Math.cos(a) * 3.75;
      const z = Math.sin(a) * 3.75;
      g.add(box(0.24, 0.3, 0.24, MAT.dark, x, topY + 0.15, z, { r: 0.04, ry: a }));
      g.add(box(0.3, 0.05, 0.3, glowMat('#59d6e8', 1.8), x, topY + 0.32, z, { ry: a, cast: false }));
    }
  }

  return {
    group: g,
    tick(t, dt) {
      core.rotation.y += dt * 0.5;
      core.rotation.x += dt * 0.22;
      const s = 1 + Math.sin(t * 2.2) * 0.06;
      core.scale.setScalar(s);
      for (let i = 0; i < rings.length; i++) rings[i].rotation.z += dt * (i ? -0.32 : 0.45);
      const fl = 0.9 + Math.sin(t * 11) * 0.06 + Math.sin(t * 3.1) * 0.05;
      flame.scale.set(fl, 1 + Math.sin(t * 7.3) * 0.06, fl);
      flame.material.opacity = 0.24 + Math.sin(t * 5.2) * 0.05;
      topBeam.material.opacity = 0.22 + Math.sin(t * 1.8) * 0.07;
      topBeam.rotation.y += dt * 0.4;
    },
  };
}

/** Cúpula de energía del escudo activo. */
export function createShieldDome() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x59d6e8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.1);
        float fx = fract(vUv.x * 56.0);
        float fy = fract(vUv.y * 30.0 + floor(vUv.x * 56.0) * 0.5);
        float lx = smoothstep(0.09, 0.0, abs(fx - 0.5));
        float ly = smoothstep(0.12, 0.0, abs(fy - 0.5));
        float cells = max(lx * 0.55, ly * 0.55);
        float pulse = 0.5 + 0.5 * sin(uTime * 1.7 - vUv.y * 22.0);
        float scan = smoothstep(0.08, 0.0, abs(fract(vUv.y * 1.4 - uTime * 0.09) - 0.5));
        float a = (fres * 0.46 + cells * (0.025 + fres * 0.3) + scan * 0.045) * (0.8 + pulse * 0.2);
        gl_FragColor = vec4(uColor * (0.5 + fres * 0.9), a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(21, 56, 32), mat);
  mesh.position.y = 0.8;
  mesh.scale.set(1.12, 0.7, 1.04);
  mesh.visible = false;
  mesh.renderOrder = 5;
  return {
    mesh,
    mat,
    tick(t) {
      mat.uniforms.uTime.value = t;
    },
  };
}
