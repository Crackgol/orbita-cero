/**
 * VÓRTICE-7 — utilidades compartidas de Three.js para modelos y mundos.
 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);

export const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.45, ...opts });

export const glowMat = (color, intensity = 1.6, opts = {}) =>
  new THREE.MeshStandardMaterial({ color: 0x111118, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.2, ...opts });

export const basicGlow = (color, opts = {}) =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });

export const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();

/** Cilindro/cono orientado entre dos puntos (cuellos, tentáculos, patas, cables). */
export function rod(parent, ax, ay, az, bx, by, bz, radius, material, radial = 7, radiusEnd = null) {
  _a.set(ax, ay, az); _b.set(bx, by, bz);
  _d.subVectors(_b, _a);
  const len = _d.length() || 0.001;
  const geo = radiusEnd === null
    ? new THREE.CylinderGeometry(radius, radius, len, radial)
    : new THREE.CylinderGeometry(radiusEnd, radius, len, radial);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(_a).addScaledVector(_d, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, _d.normalize());
  parent.add(mesh);
  return mesh;
}

/** Ondulación determinista y barata a partir de un índice. */
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
