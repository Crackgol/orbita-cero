/**
 * Escena 3D del mapa estelar: sistema con 16 nodos, niebla de guerra,
 * enlaces, rutas activas animadas y objetos procedurales por tipo de sector.
 */
import * as THREE from 'three';
import {
  MAT,
  box,
  cyl,
  sphere,
  torus,
  cone,
  octa,
  dodeca,
  ico,
  glowMat,
  basicGlow,
  tintedGlass,
  createStarfield,
  createEarth,
  addSpaceLights,
  hitMesh,
} from './helpers.js';
import { nebulaTex, dotSprite, repeatTex, mapFloorTex } from './textures.js';
import { MAP_NODES, MAP_NODE_BY_ID, NODE_TYPES } from '../src/core/data.js';

const SCALE = 0.165;
const OX = 180;
const OY = 235;
export const MAP_CENTER = [0, 0, 1];

/** Convierte coordenadas del GDD (viewBox 360×460) a coordenadas de mundo. */
export function mapPos(node) {
  return new THREE.Vector3((node.x - OX) * SCALE, 0, (node.y - OY) * SCALE);
}

export const MAP_CAMERA_PRESET = { target: [0, 0, 1.5], position: [0, 61, 45] };

const OWNER_COLORS = { player: 0x4be0c0, pirate: 0xff4d5e, neutral: 0x7c9bc9 };

function addHover(outline, y = 0.35) {
  const g = new THREE.Group();
  g.position.y = y;
  outline.add(g);
  return g;
}

function buildAsteroid() {
  const g = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 0.92, metalness: 0.12, flatShading: true });
  const rockDark = new THREE.MeshStandardMaterial({ color: 0x5d564d, roughness: 0.95, metalness: 0.08, flatShading: true });
  const specks = new THREE.MeshStandardMaterial({ color: 0x2b2f38, emissive: 0x53d7ff, emissiveIntensity: 1.4, roughness: 0.5 });
  const a = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rock);
  a.position.set(0, 0.2, 0);
  a.rotation.set(0.4, 0.7, 0.2);
  g.add(a);
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), rockDark);
  b.position.set(0.95, -0.1, 0.35);
  b.rotation.set(0.2, 1.1, 0.5);
  g.add(b);
  const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), rock);
  c.position.set(-0.8, -0.2, 0.55);
  c.rotation.set(0.9, 0.2, 0.4);
  g.add(c);
  for (const [x, y, z, r] of [
    [0.3, 0.85, 0.5, 0.1],
    [-0.35, 0.55, 0.82, 0.08],
    [0.72, 0.1, 0.72, 0.07],
  ]) {
    g.add(sphere(r, specks, x, y, z, { ws: 6, hs: 5, cast: false }));
  }
  const ring = torus(1.35, 0.025, glowMat('#9fb3c8', 1.6), 0, -0.55, 0, { cast: false });
  g.add(ring);
  return g;
}

function buildNebula() {
  const g = new THREE.Group();
  const defs = [
    { color: '#ff9f1c', seed: 'n1', x: 0, y: 0.3, z: 0, s: 3.6, o: 0.8 },
    { color: '#ff6b3d', seed: 'n2', x: 0.7, y: 0.9, z: 0.2, s: 2.6, o: 0.55 },
    { color: '#ffd166', seed: 'n3', x: -0.8, y: 0.6, z: -0.3, s: 2.4, o: 0.45 },
  ];
  for (const d of defs) {
    const mat = new THREE.SpriteMaterial({
      map: nebulaTex(d.color, d.seed),
      transparent: true,
      opacity: d.o,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(d.x, d.y, d.z);
    sp.scale.set(d.s, d.s, 1);
    g.add(sp);
  }
  for (let i = 0; i < 3; i++) {
    const core = sphere(0.16 - i * 0.03, basicGlow(i % 2 ? '#ffd9a0' : '#ffb347', 0.8), Math.cos(i * 2.1) * 0.5, 0.4 + i * 0.2, Math.sin(i * 2.1) * 0.4, { ws: 8, hs: 6, cast: false });
    g.add(core);
  }
  return g;
}

function buildCrystal() {
  const g = new THREE.Group();
  const mats = [glowMat('#4cc9f0', 1.9), glowMat('#7fe3ff', 1.5), glowMat('#2f8fd8', 2.2)];
  const shards = [
    [-0.45, 0.15, 0.1, 0.34, 1.7, 0.1, 0.2],
    [0.25, 0.0, -0.2, 0.42, 2.5, -0.15, 0.1],
    [0.7, -0.1, 0.4, 0.26, 1.25, 0.25, -0.3],
    [-0.05, -0.15, 0.7, 0.3, 1.35, -0.3, 0.35],
    [-0.85, -0.2, -0.45, 0.22, 0.95, 0.35, 0.3],
  ];
  shards.forEach(([x, y, z, r, h, rx, rz], i) => {
    const geo = new THREE.ConeGeometry(r, h, 6);
    const m = new THREE.Mesh(geo, mats[i % 3]);
    m.position.set(x, y + h * 0.35, z);
    m.rotation.set(rx, i * 0.7, rz);
    g.add(m);
  });
  const base = dodeca(0.85, new THREE.MeshStandardMaterial({ color: 0x36485c, roughness: 0.85, metalness: 0.2, flatShading: true }), 0, -0.55, 0);
  base.scale.y = 0.45;
  g.add(base);
  g.add(torus(1.2, 0.03, glowMat('#4cc9f0', 1.8), 0, -0.5, 0, { cast: false }));
  return g;
}

function buildAnomaly() {
  const g = new THREE.Group();
  const core = sphere(0.5, new THREE.MeshBasicMaterial({ color: 0x160a2e }), 0, 0.3, 0, { ws: 18, hs: 12, cast: false });
  g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTex('#c77dff', 'swirl'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.y = 0.3;
  halo.scale.set(2.6, 2.6, 1);
  g.add(halo);
  const rings = [];
  for (const [r, col, rx, rz] of [
    [0.95, '#c77dff', 1.1, 0.3],
    [1.25, '#e0aaff', 0.5, 1.2],
    [0.75, '#8f6bff', 1.45, -0.4],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.y = 0.35;
    pivot.rotation.set(rx, 0, rz);
    pivot.add(torus(r, 0.035, glowMat(col, 2), 0, 0, 0, { cast: false }));
    g.add(pivot);
    rings.push(pivot);
  }
  g.userData.rings = rings;
  g.add(torus(1.45, 0.03, glowMat('#c77dff', 1.6), 0, -0.55, 0, { cast: false }));
  return g;
}

function buildOutpost() {
  const g = new THREE.Group();
  g.add(cyl(1.05, 1.25, 0.4, MAT.dark, 0, -0.45, 0, { seg: 8 }));
  g.add(cyl(0.7, 0.8, 0.9, MAT.light, 0, 0.15, 0, { seg: 8 }));
  g.add(torus(0.95, 0.04, glowMat('#80ed99', 2), 0, -0.22, 0, { cast: false }));
  g.add(cyl(0.08, 0.12, 1.5, MAT.metal, 0.25, 1.3, -0.1, { seg: 8 }));
  // Antena parabólica
  const dish = sphere(0.62, MAT.white, 0.25, 2.15, -0.1, { phi: Math.PI / 2.2, ws: 18, hs: 9, cast: true });
  dish.rotation.x = -0.9;
  g.add(dish);
  g.add(sphere(0.09, basicGlow('#b8ffd0', 1), 0.25, 2.0, 0.42, { ws: 8, hs: 6, cast: false }));
  // Paneles solares
  for (const s of [-1, 1]) {
    g.add(box(0.95, 0.05, 0.55, new THREE.MeshStandardMaterial({ color: 0x1d4d6b, emissive: 0x0f3a5a, emissiveIntensity: 0.7, metalness: 0.5, roughness: 0.3 }), -0.75 + s * 0.35, 0.72, 0.35, { r: 0.02, ry: s * 0.4 }));
    g.add(cyl(0.035, 0.035, 0.6, MAT.metal, -0.75 + s * 0.3, 0.42, 0.3, { seg: 6 }));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(box(0.2, 0.06, 0.08, glowMat('#80ed99', 2), Math.cos(a) * 0.82, 0.1, Math.sin(a) * 0.82, { ry: -a, cast: false }));
  }
  return g;
}

function buildMarket() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0x6b5418, emissive: 0xffb703, emissiveIntensity: 0.55, metalness: 0.7, roughness: 0.35 });
  g.add(cyl(1.2, 1.35, 0.35, MAT.dark, 0, -0.5, 0, { seg: 6 }));
  g.add(torus(1.15, 0.05, glowMat('#ffd166', 2.2), 0, -0.3, 0, { cast: false }));
  // Torre de subasta
  g.add(cyl(0.14, 0.2, 2.0, MAT.metal, 0, 0.6, 0, { seg: 8 }));
  const coin = octa(0.5, gold, 0, 1.95, 0, { detail: 0 });
  coin.scale.set(1, 1.35, 0.32);
  g.add(coin);
  g.add(torus(0.8, 0.035, glowMat('#ffd166', 2.4), 0, 1.95, 0, { cast: false, rx: 0.5 }));
  g.userData.coin = coin;
  for (const [x, z, c] of [
    [-0.62, 0.5, 0x2f6f7a],
    [0.62, 0.48, 0x7a4b2f],
    [0.0, -0.62, 0x5b7f4b],
  ]) {
    const box2 = box(0.5, 0.42, 0.5, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 }), x, 0.0, z, { r: 0.06, ry: x * 1.2 });
    g.add(box2);
    g.add(box(0.54, 0.07, 0.54, gold, x, 0.2, z, { r: 0.02, ry: x * 1.2, cast: false }));
  }
  return g;
}

function buildRelic() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x4b3f58, roughness: 0.85, metalness: 0.15, flatShading: true });
  g.add(cyl(1.25, 1.45, 0.3, stone, 0, -0.52, 0, { seg: 8 }));
  g.add(cyl(0.85, 1.0, 0.26, stone, 0, -0.25, 0, { seg: 8 }));
  g.add(torus(1.05, 0.04, glowMat('#f72585', 2), 0, -0.36, 0, { cast: false }));
  // Obeliscos
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(box(0.2, 0.9 + (i % 2) * 0.25, 0.2, stone, Math.cos(a) * 1.0, 0.0, Math.sin(a) * 1.0, { r: 0.03, ry: a }));
    g.add(sphere(0.06, basicGlow('#ff8ad8', 1), Math.cos(a) * 1.0, 0.55 + (i % 2) * 0.12, Math.sin(a) * 1.0, { ws: 6, hs: 5, cast: false }));
  }
  const art = new THREE.Group();
  art.position.y = 1.25;
  art.add(octa(0.5, glowMat('#f72585', 2), 0, 0, 0, { detail: 0 }));
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 1), new THREE.MeshBasicMaterial({ color: 0xffb3e0, wireframe: true, transparent: true, opacity: 0.5, toneMapped: false }));
  art.add(wire);
  const r1 = torus(0.95, 0.028, glowMat('#ffd166', 2.2), 0, 0, 0, { cast: false });
  r1.rotation.x = 1.1;
  const r2 = torus(1.15, 0.024, glowMat('#e0aaff', 2), 0, 0, 0, { cast: false });
  r2.rotation.x = 0.4;
  r2.rotation.z = 0.8;
  art.add(r1, r2);
  g.add(art);
  g.userData.art = art;
  g.userData.wire = wire;
  return g;
}

function buildStationNode() {
  const g = new THREE.Group();
  g.add(cyl(1.55, 1.85, 0.42, MAT.hull, 0, -0.55, 0, { seg: 8 }));
  g.add(cyl(1.2, 1.35, 0.3, MAT.dark, 0, -0.2, 0, { seg: 8 }));
  g.add(torus(1.5, 0.06, glowMat('#ffd166', 2.2), 0, -0.32, 0, { cast: false }));
  g.add(cyl(0.42, 0.62, 1.1, MAT.light, 0, 0.45, 0, { seg: 12 }));
  g.add(torus(0.62, 0.05, glowMat('#59d6e8', 2.4), 0, 1.0, 0, { cast: false }));
  const orb = sphere(0.3, basicGlow('#c8f6ff', 1), 0, 1.45, 0, { ws: 14, hs: 10, cast: false });
  g.add(orb);
  const ring = new THREE.Group();
  ring.add(torus(1.25, 0.035, glowMat('#8fe9ff', 2.2), 0, 0, 0, { cast: false, rs: 6, ts: 40 }));
  ring.add(sphere(0.09, basicGlow('#ffffff', 1), 1.25, 0, 0, { ws: 8, hs: 6, cast: false }));
  ring.position.y = 0.45;
  ring.rotation.x = 0.6;
  g.add(ring);
  g.userData.ring = ring;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.6, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x59d6e8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  );
  beam.position.y = 2.2;
  g.add(beam);
  return g;
}

function buildNodeVisual(node) {
  switch (node.type) {
    case 'station':
      return buildStationNode();
    case 'asteroid':
      return buildAsteroid();
    case 'nebula':
      return buildNebula();
    case 'crystal':
      return buildCrystal();
    case 'anomaly':
      return buildAnomaly();
    case 'outpost':
      return buildOutpost();
    case 'market':
      return buildMarket();
    case 'relic':
      return buildRelic();
    default:
      return buildAsteroid();
  }
}

function buildGhost() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 28),
    new THREE.MeshBasicMaterial({ color: 0x1a2740, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  g.add(disc);
  const ring = torus(1.1, 0.035, basicGlow('#5e7ca8', 0.55), 0, 0, 0, { cast: false });
  g.add(ring);
  const q = sphere(0.24, basicGlow('#6f8fbd', 0.6), 0, 0.35, 0, { ws: 10, hs: 8, cast: false });
  g.add(q);
  return g;
}

export function createMap() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030616);
  scene.fog = new THREE.FogExp2(0x030616, 0.0075);

  const stars = createStarfield({ count: 2600, radius: 230, seed: 'orbita-mapa', size: 0.95 });
  scene.add(stars);
  const stars2 = createStarfield({ count: 1100, radius: 160, seed: 'orbita-mapa-2', size: 0.6 });
  scene.add(stars2);
  stars.material.fog = false;
  stars2.material.fog = false;

  // Planeta lejano y sol
  const giant = createEarth({ radius: 26, position: [-74, -34, -112], segments: 36 });
  giant.traverse((o) => {
    if (o.isMesh && o.material?.map) {
      // Tinte lila para distinguirlo de la Tierra de la estación
      o.material = o.material.clone();
      o.material.color = new THREE.Color(0xb7a4ff);
    }
  });
  scene.add(giant);
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotSprite('#fff0c8', 128), color: 0xffe6b0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sunSprite.position.set(64, 26, -120);
  sunSprite.scale.set(46, 46, 1);
  scene.add(sunSprite);
  const neb1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTex('#5b4bff', 'map-a'), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  neb1.position.set(-40, 14, -130);
  neb1.scale.set(150, 150, 1);
  scene.add(neb1);
  const neb2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTex('#2fb8ff', 'map-b'), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  neb2.position.set(70, -10, -140);
  neb2.scale.set(120, 120, 1);
  scene.add(neb2);

  addSpaceLights(scene, { sunPosition: [-30, 40, 26], sunIntensity: 2.1 });
  const centerLight = new THREE.PointLight(0x5fb6ff, 160, 90, 1.6);
  centerLight.position.set(0, 16, 0);
  scene.add(centerLight);

  // Mesa estelar
  const floorMat2 = new THREE.MeshBasicMaterial({
    map: mapFloorTex(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(86, 96), floorMat2);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1.6, 0);
  scene.add(floor);

  const world = new THREE.Group();
  scene.add(world);

  const hits = [];
  const nodes = {};
  for (const node of MAP_NODES) {
    const basePos = mapPos(node);
    const holder = new THREE.Group();
    holder.position.copy(basePos);
    world.add(holder);

    const body = new THREE.Group();
    body.position.y = 0.35;
    holder.add(body);
    const visual = buildNodeVisual(node);
    body.add(visual);
    const ghost = buildGhost();
    ghost.visible = false;
    body.add(ghost);

    const ownerRing = torus(2.0, 0.06, new THREE.MeshBasicMaterial({ color: OWNER_COLORS.neutral, transparent: true, opacity: 0.75, toneMapped: false }), 0, -0.95, 0, { cast: false, rs: 6, ts: 48, receive: false });
    holder.add(ownerRing);

    const selRingMat = new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const selRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.075, 8, 64), selRingMat);
    selRing.rotation.x = Math.PI / 2;
    selRing.position.y = -0.9;
    selRing.visible = false;
    holder.add(selRing);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.1, 9, 24, 1, true),
      new THREE.MeshBasicMaterial({ map: repeatTex(beamGrad(), 1, 1), color: 0x7fe9ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    beam.position.y = 3.6;
    beam.visible = false;
    holder.add(beam);

    const hit = hitMesh(new THREE.SphereGeometry(2.15, 12, 10), { pickType: 'node', nodeId: node.id });
    hit.position.y = 0.55;
    holder.add(hit);
    hits.push(hit);

    const anchor = basePos.clone().add(new THREE.Vector3(0, node.type === 'station' ? 3.3 : 2.85, 0));
    nodes[node.id] = {
      id: node.id,
      node,
      holder,
      body,
      visual,
      ghost,
      ownerRing,
      selRing,
      beam,
      hit,
      anchor,
      discovered: false,
      owner: 'neutral',
      selected: false,
      phase: (node.x * 0.13 + node.y * 0.07) % 6.28,
    };
  }

  // Enlaces base y rutas activas
  const linksGroup = new THREE.Group();
  world.add(linksGroup);
  const routesGroup = new THREE.Group();
  world.add(routesGroup);
  let linkSig = '';
  let routeData = [];
  let routeSig = '';

  function basePairs() {
    const pairs = new Map();
    for (const node of MAP_NODES) {
      for (const link of node.links) {
        const key = [node.id, link].sort().join('|');
        if (!pairs.has(key)) pairs.set(key, [node.id, link]);
      }
    }
    return pairs;
  }
  const PAIRS = basePairs();

  function edgeKey(a, b) {
    return [a, b].sort().join('|');
  }

  function rebuildLinks(state, routeEdges) {
    const sig = MAP_NODES.map((n) => {
      const s = state.sectors[n.id];
      return `${n.id}:${s.discovered ? 1 : 0}${s.owner}:${s.route ? 1 : 0}`;
    }).join(',') + '|' + [...routeEdges].sort().join(',');
    if (sig === linkSig) return;
    linkSig = sig;

    // Enlaces base
    linksGroup.clear();
    const positions = [];
    for (const [key, [a, b]] of PAIRS) {
      if (!state.sectors[a]?.discovered || !state.sectors[b]?.discovered) continue;
      const pa = nodes[a].holder.position;
      const pb = nodes[b].holder.position;
      positions.push(pa.x, -0.5, pa.z, pb.x, -0.5, pb.z);
      // pequeña marca en el punto medio
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x6fa8dc, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }));
    linksGroup.add(lines);

    // Rutas activas
    const rsig = [...routeEdges].sort().join(',');
    if (rsig === routeSig) return;
    routeSig = rsig;
    routesGroup.clear();
    routeData = [];
    for (const key of routeEdges) {
      const [a, b] = key.split('|');
      if (!PAIRS.has(key) || !state.sectors[a]?.discovered || !state.sectors[b]?.discovered) continue;
      const pa = nodes[a].holder.position.clone();
      const pb = nodes[b].holder.position.clone();
      pa.y = -0.3;
      pb.y = -0.3;
      const dist = pa.distanceTo(pb);
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      mid.y = 1.1 + dist * 0.1;
      const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 28, 0.075, 6, false),
        new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      );
      routesGroup.add(tube);
      const beads = [];
      for (let i = 0; i < 3; i++) {
        const bm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffd166 : 0xc8f8ff, toneMapped: false }));
        routesGroup.add(bm);
        beads.push(bm);
      }
      routeData.push({ curve, beads, speed: 0.12 + 0.02 * (dist / 10) });
    }
  }

  function sync(state, selectedId, routeEdges) {
    for (const node of MAP_NODES) {
      const obj = nodes[node.id];
      const sector = state.sectors[node.id];
      obj.discovered = !!sector.discovered;
      obj.owner = sector.owner;
      obj.selected = selectedId === node.id;
      obj.visual.visible = obj.discovered;
      obj.ghost.visible = !obj.discovered;
      obj.ownerRing.visible = obj.discovered;
      obj.ownerRing.material.color.set(OWNER_COLORS[sector.owner] || OWNER_COLORS.neutral);
      obj.ownerRing.material.opacity = sector.route ? 0.95 : 0.55;
      obj.selRing.visible = obj.selected;
      obj.beam.visible = obj.selected && obj.discovered;
    }
    rebuildLinks(state, routeEdges || new Set());
  }

  function tick(t, dt) {
    stars.rotation.y += dt * 0.003;
    stars2.rotation.y -= dt * 0.005;
    giant.userData.update(t, dt);
    floor.rotation.z = Math.sin(t * 0.05) * 0.02;
    for (const obj of Object.values(nodes)) {
      const ph = obj.phase;
      obj.body.position.y = 0.35 + Math.sin(t * 1.1 + ph) * 0.16;
      obj.body.rotation.y += dt * (obj.node.type === 'anomaly' ? 0.12 : 0.18);
      const v = obj.visual;
      if (obj.node.type === 'anomaly' && v.userData.rings) {
        v.userData.rings.forEach((r, i) => {
          r.rotation.z += dt * (0.4 + i * 0.16) * (i % 2 ? -1 : 1);
          r.rotation.y += dt * 0.22;
        });
      }
      if (obj.node.type === 'relic' && v.userData.art) {
        v.userData.art.rotation.y += dt * 0.5;
        v.userData.art.position.y = 1.25 + Math.sin(t * 1.7 + ph) * 0.1;
        v.userData.wire.rotation.x -= dt * 0.3;
      }
      if (obj.node.type === 'station' && v.userData.ring) v.userData.ring.rotation.z += dt * 0.5;
      if (obj.node.type === 'market' && v.userData.coin) {
        v.userData.coin.rotation.y += dt * 0.9;
        v.userData.coin.position.y = 1.95 + Math.sin(t * 1.8 + ph) * 0.08;
      }
      if (obj.node.type === 'nebula') {
        v.children.forEach((c, i) => {
          if (c.isSprite) c.material.opacity = (i === 0 ? 0.72 : i === 1 ? 0.48 : 0.4) + Math.sin(t * 0.9 + i + ph) * 0.12;
        });
      }
      if (obj.selected) {
        const s = 1 + Math.sin(t * 3.4) * 0.05;
        obj.selRing.scale.set(s, s, 1);
        obj.selRing.rotation.z += dt * 0.4;
        obj.beam.material.opacity = 0.16 + Math.sin(t * 2.4) * 0.05;
        obj.beam.rotation.y += dt * 0.3;
      }
      const ringS = obj.selected ? 1.08 : 0.92;
      // el anillo de propietario respira suavemente
      obj.ownerRing.scale.setScalar(ringS + Math.sin(t * 1.6 + ph) * 0.02);
    }
    for (const rd of routeData) {
      for (let i = 0; i < rd.beads.length; i++) {
        const p = ((t * rd.speed + i / rd.beads.length) % 1 + 1) % 1;
        const pos = rd.curve.getPointAt(p);
        rd.beads[i].position.copy(pos);
      }
    }
  }

  return { scene, world, nodes, hits, sync, tick };
}

let beamGradient = null;
function beamGrad() {
  if (beamGradient) return beamGradient;
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.65, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 128);
  beamGradient = new THREE.CanvasTexture(c);
  return beamGradient;
}
