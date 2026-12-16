/**
 * Utilidades de construcción 3D: materiales, primitivas y entorno espacial.
 * Todo usa geometrías y texturas procedurales; no hay modelos externos.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  panelTex,
  floorTex,
  hazardTex,
  grateTex,
  screenTex,
  crateTex,
  signTex,
  dotSprite,
  earthTex,
  cloudTex,
  nebulaTex,
  repeatTex,
} from './textures.js';

/* ------------------------------------------------------------------ */
/* Materiales                                                          */
/* ------------------------------------------------------------------ */

export const MAT = {
  light: new THREE.MeshStandardMaterial({ color: 0xcbd5da, metalness: 0.55, roughness: 0.42 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x8d9ba8, metalness: 0.75, roughness: 0.34 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x323c47, metalness: 0.7, roughness: 0.42 }),
  hull: new THREE.MeshStandardMaterial({ color: 0x3d4855, metalness: 0.62, roughness: 0.52 }),
  hullDeep: new THREE.MeshStandardMaterial({ color: 0x1b222c, metalness: 0.55, roughness: 0.6 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x15191e, metalness: 0.2, roughness: 0.85 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe3e9e6, metalness: 0.25, roughness: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.8, roughness: 0.3 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xb46b3c, metalness: 0.85, roughness: 0.35 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x3c2f25, roughness: 0.95, metalness: 0 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3fae63, roughness: 0.7, metalness: 0.05 }),
  leafDark: new THREE.MeshStandardMaterial({ color: 0x26784a, roughness: 0.75 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x8ed36a, roughness: 0.65 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x9fdcf2,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  rock: new THREE.MeshStandardMaterial({ color: 0x6f7782, roughness: 0.92, metalness: 0.08, flatShading: true }),
  rockDark: new THREE.MeshStandardMaterial({ color: 0x464d58, roughness: 0.95, metalness: 0.06, flatShading: true }),
};

const matCache = new Map();

/** Material emisivo (brilla con el bloom). */
export function glowMat(color, intensity = 2.4) {
  const key = `glow:${color}:${intensity}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: 0x0a0c10,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.4,
    metalness: 0.1,
  });
  matCache.set(key, m);
  return m;
}

/** Material básico sin tone mapping para luces, pantallas y haces. */
export function basicGlow(color, opacity = 1) {
  const key = `basic:${color}:${opacity}`;
  if (matCache.has(key)) return matCache.get(key);
  const transparent = opacity < 1;
  const m = new THREE.MeshBasicMaterial({
    color,
    toneMapped: false,
    transparent,
    opacity,
    depthWrite: !transparent,
    blending: transparent ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: transparent ? THREE.DoubleSide : THREE.FrontSide,
  });
  matCache.set(key, m);
  return m;
}

export function tintedGlass(color, opacity = 0.22) {
  const key = `glass:${color}:${opacity}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    metalness: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  matCache.set(key, m);
  return m;
}

export function panelMat(kind = 'light', rx = 1, ry = 1) {
  const key = `panel:${kind}:${rx}:${ry}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    map: repeatTex(panelTex(kind), rx, ry),
    metalness: 0.5,
    roughness: 0.48,
  });
  matCache.set(key, m);
  return m;
}

export function floorMat(kind = 'bridge', rx = 4, ry = 3.5) {
  const key = `floor:${kind}:${rx}:${ry}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    map: repeatTex(floorTex(kind), rx, ry),
    metalness: 0.42,
    roughness: 0.58,
  });
  matCache.set(key, m);
  return m;
}

export function hazardMat(a = '#f0b429', b = '#15181c', rx = 4, ry = 1) {
  const key = `hazard:${a}:${b}:${rx}:${ry}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    map: repeatTex(hazardTex(a, b), rx, ry),
    metalness: 0.35,
    roughness: 0.6,
  });
  matCache.set(key, m);
  return m;
}

export function grateMat(rx = 3, ry = 3) {
  const key = `grate:${rx}:${ry}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    map: repeatTex(grateTex(), rx, ry),
    metalness: 0.55,
    roughness: 0.55,
  });
  matCache.set(key, m);
  return m;
}

/* ------------------------------------------------------------------ */
/* Geometrías y primitivas                                             */
/* ------------------------------------------------------------------ */

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export function boxGeo(w, h, d, r = 0.06) {
  if (r <= 0) return cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  return cached(`rbox:${w}:${h}:${d}:${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
}

export function place(m, x = 0, y = 0, z = 0, { cast = true, receive = true, rx = 0, ry = 0, rz = 0, name = '' } = {}) {
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0, opts = {}) {
  return place(new THREE.Mesh(boxGeo(w, h, d, opts.r ?? 0.06), mat), x, y, z, opts);
}

export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, opts = {}) {
  const seg = opts.seg || 18;
  const open = !!opts.open;
  const geo = cached(`cyl:${rt}:${rb}:${h}:${seg}:${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function sphere(r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const ws = opts.ws || 16;
  const hs = opts.hs || 12;
  const geo = cached(`sph:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function dome(r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const ws = opts.ws || 20;
  const hs = opts.hs || 10;
  const phi = opts.phi ?? Math.PI / 2;
  const geo = cached(`dome:${r}:${ws}:${hs}:${phi}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, phi));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function torus(r, tube, mat, x = 0, y = 0, z = 0, opts = {}) {
  const arc = opts.arc ?? Math.PI * 2;
  const rs = opts.rs || 10;
  const ts = opts.ts || 16;
  const geo = cached(`tor:${r}:${tube}:${arc}:${rs}:${ts}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
  const rx = opts.rx ?? Math.PI / 2;
  const ry = opts.ry ?? 0;
  const rz = opts.rz ?? 0;
  return place(new THREE.Mesh(geo, mat), x, y, z, { ...opts, rx, ry, rz });
}

export function cone(r, h, mat, x = 0, y = 0, z = 0, opts = {}) {
  const seg = opts.seg || 14;
  const geo = cached(`cone:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function octa(r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = cached(`octa:${r}`, () => new THREE.OctahedronGeometry(r, 0));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function ico(r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const det = opts.detail ?? 0;
  const geo = cached(`ico:${r}:${det}`, () => new THREE.IcosahedronGeometry(r, det));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

export function dodeca(r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = cached(`dodeca:${r}`, () => new THREE.DodecahedronGeometry(r, 0));
  return place(new THREE.Mesh(geo, mat), x, y, z, opts);
}

/** Segmento recto (tubería, barandilla, cable) entre dos puntos. */
export function tubeBetween(a, b, radius, mat, opts = {}) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = cached(`tube:${radius}:${len.toFixed(3)}:${opts.seg || 8}`, () => new THREE.CylinderGeometry(radius, radius, len, opts.seg || 8));
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = true;
  return m;
}

/** Polígono plano (tubería, barandilla, cable) quebrado. */
export function pipePath(points, radius, mat, opts = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    g.add(tubeBetween(new THREE.Vector3(...points[i]), new THREE.Vector3(...points[i + 1]), radius, mat, opts));
  }
  // Coyunturas esféricas
  for (const p of points.slice(1, -1)) {
    const s = sphere(radius * 1.15, mat, p[0], p[1], p[2], { ws: 8, hs: 6 });
    g.add(s);
  }
  return g;
}

/** Pantalla holográfica con textura procedural. */
export function screen(w, h, kind = 'graph', color = '#4fd8ff', x = 0, y = 0, z = 0, opts = {}) {
  if (opts.ry) return screenWith(w, h, kind, color, x, y, z, opts);
  return screenWith(w, h, kind, color, x, y, z, opts);
}

function screenWith(w, h, kind, color, x, y, z, opts = {}) {
  const key = `screen:${w}:${h}:${kind}:${color}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(w, h);
    geoCache.set(key, geo);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: screenTex(kind, color),
    toneMapped: false,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: opts.opacity ?? 1,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  return m;
}

export function sign(text, w, h, x, y, z, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    map: signTex(text, opts),
    toneMapped: false,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const geo = cached(`sign:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  return m;
}

/** Caja de carga con textura de contenedor. */
export function crate(w, h, d, opts = {}) {
  const base = opts.base || '#2f6f7a';
  const accent = opts.accent || '#f0b23a';
  const label = opts.label || 'OC-07';
  const key = `crateMat:${base}:${accent}:${label}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      map: crateTex(base, accent, label, opts.seed || 'crate'),
      metalness: 0.35,
      roughness: 0.55,
    });
    matCache.set(key, mat);
  }
  return box(w, h, d, mat, opts.x || 0, opts.y ?? h / 2, opts.z || 0, { r: 0.07, ry: opts.ry || 0 });
}

/** Haz vertical suave usado para selección, balizas y marcadores. */
export function beam(radius, height, color, opacity = 0.35, x = 0, y = 0, z = 0) {
  const mat = new THREE.MeshBasicMaterial({
    map: repeatTex(beamCached(color), 1, 1),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const geo = cached(`beam:${radius}:${height}`, () => new THREE.CylinderGeometry(radius, radius, height, 24, 1, true));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y + height / 2, z);
  return m;
}

let beamTexture = null;
function beamCached() {
  if (!beamTexture) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.7, 'rgba(255,255,255,0.65)');
    grd.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 128);
    beamTexture = new THREE.CanvasTexture(c);
  }
  return beamTexture;
}

/* ------------------------------------------------------------------ */
/* Entorno espacial                                                    */
/* ------------------------------------------------------------------ */

/** Campo de estrellas en esfera (dos capas para dar profundidad). */
export function createStarfield({ count = 2200, radius = 220, seed = 'stars', size = 1.1 } = {}) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const u = next() * 2 - 1;
    const theta = next() * Math.PI * 2;
    const r = radius * (0.82 + next() * 0.3);
    const sq = Math.sqrt(1 - u * u);
    positions[i * 3] = r * sq * Math.cos(theta);
    positions[i * 3 + 1] = r * u;
    positions[i * 3 + 2] = r * sq * Math.sin(theta);
    const tint = next();
    const c = new THREE.Color();
    if (tint < 0.55) c.setRGB(0.85, 0.92, 1);
    else if (tint < 0.78) c.setRGB(1, 0.93, 0.78);
    else if (tint < 0.92) c.setRGB(0.65, 0.82, 1);
    else c.setRGB(1, 0.78, 0.72);
    const b = 0.55 + next() * 0.45;
    colors[i * 3] = c.r * b;
    colors[i * 3 + 1] = c.g * b;
    colors[i * 3 + 2] = c.b * b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size,
    map: dotSprite('#ffffff', 64),
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  return new THREE.Points(geo, mat);
}

/** Planeta con nubes y atmósfera. Devuelve un grupo con update(t, dt). */
export function createEarth({
  radius = 34,
  position = [26, -48, -66],
  segments = 48,
  tint = 0xffffff,
  glow = 1,
  cloudOpacity = 0.62,
  clouds: withClouds = true,
} = {}) {
  const g = new THREE.Group();
  g.position.set(...position);

  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(radius, segments, segments / 2),
    new THREE.MeshLambertMaterial({
      map: earthTex(),
      color: new THREE.Color(tint),
      emissive: new THREE.Color(0x0a1b33),
      emissiveIntensity: 0.55 * glow,
    }),
  );
  surface.rotation.z = 0.3;
  g.add(surface);

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.012, segments, segments / 2),
    new THREE.MeshLambertMaterial({
      map: cloudTex(),
      color: new THREE.Color(tint),
      transparent: true,
      opacity: cloudOpacity,
      depthWrite: false,
      emissive: new THREE.Color(0x22364d),
      emissiveIntensity: 0.5 * glow,
    }),
  );
  clouds.rotation.z = 0.3;
  if (withClouds) g.add(clouds);

  // Halo interior cálido para que el limbo se lea mejor
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.03, 32, 16),
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(0x6fd3ff).multiplyScalar(glow) } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float rim = pow(1.0 - abs(dot(vNormal, vView)), 3.4);
          gl_FragColor = vec4(uColor * rim * 0.55, rim * 0.35);
        }
      `,
    }),
  );
  g.add(halo);

  g.userData.update = (t, dt) => {
    surface.rotation.y += dt * 0.018;
    clouds.rotation.y += dt * 0.027;
  };
  return g;
}

/** Manchas de nebulosa de gran formato para el fondo. */
export function createNebulaBackdrop() {
  const g = new THREE.Group();
  const defs = [
    { color: '#5b4bff', seed: 'a', pos: [-110, 46, -170], size: 200, opacity: 0.5 },
    { color: '#ff5d8f', seed: 'b', pos: [130, 10, -180], size: 150, opacity: 0.2 },
    { color: '#2fb8ff', seed: 'c', pos: [-84, -70, -160], size: 150, opacity: 0.2 },
  ];
  for (const d of defs) {
    const mat = new THREE.SpriteMaterial({
      map: nebulaTex(d.color, d.seed),
      transparent: true,
      opacity: d.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(...d.pos);
    sp.scale.set(d.size, d.size, 1);
    g.add(sp);
  }
  return g;
}

/** Luces base de una escena espacial. */
export function addSpaceLights(scene, { sunPosition = [-24, 38, 22], sunIntensity = 2.6 } = {}) {
  const hemi = new THREE.HemisphereLight(0x9cc9ff, 0x1b2438, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0dd, sunIntensity);
  sun.position.set(...sunPosition);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26;
  sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x6fb7ff, 0.9);
  rim.position.set(20, 10, -26);
  scene.add(rim);

  return { hemi, sun, rim };
}

/** Raycaster sobre mallas invisibles (colorWrite=false) para clics fiables. */
export function hitMesh(geo, userData = {}) {
  const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const m = new THREE.Mesh(geo, mat);
  Object.assign(m.userData, userData);
  return m;
}

export { THREE };
