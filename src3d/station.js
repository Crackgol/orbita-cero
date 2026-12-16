/**
 * Escena 3D de la estación: salas recortadas, núcleo, edificios por nivel,
 * escudo, flota en formación y tráfico ambiental.
 */
import * as THREE from 'three';
import {
  MAT,
  box,
  cyl,
  sphere,
  torus,
  beam,
  hitMesh,
  glowMat,
  basicGlow,
  createEarth,
  createStarfield,
  createNebulaBackdrop,
} from './helpers.js';
import { ROOMS, createRoomShell, createHub, createShieldDome } from './stationEnv.js';
import { emptySite, scaffold } from './props.js';
import { bridgeBuilders } from './buildingsBridge.js';
import { corridorBuilders } from './buildingsCorridor.js';
import { greenBuilders } from './buildingsGreen.js';
import { hangarBuilders } from './buildingsHangar.js';
import { createShip } from './ships.js';
import { BUILDINGS, SHIP_TYPES } from '../src/core/data.js';

const BUILDERS = { ...bridgeBuilders, ...corridorBuilders, ...greenBuilders, ...hangarBuilders };

/** Posición local (relativa al centro de la sala) y radio de cada edificio. */
export const BUILDING_SLOTS = {
  command: { area: 'puente', x: -3.05, z: -0.85, radius: 2.15, labelY: 4.25, accent: '#59d6e8' },
  comms: { area: 'puente', x: 0.55, z: -3.45, radius: 1.85, labelY: 4.7, accent: '#53d7ff' },
  lab: { area: 'puente', x: 3.35, z: 0.8, radius: 1.85, labelY: 4.0, accent: '#4fd8ff' },
  gates: { area: 'corredor', x: -2.1, z: -1.65, radius: 2.55, labelY: 4.65, accent: '#ff6b3d' },
  shieldGen: { area: 'corredor', x: 2.75, z: -0.7, radius: 1.8, labelY: 4.5, accent: '#59d6e8' },
  hydro: { area: 'invernadero', x: -2.2, z: 1.0, radius: 2.05, labelY: 3.9, accent: '#6fe3a8' },
  genetics: { area: 'invernadero', x: 2.45, z: -0.55, radius: 1.9, labelY: 4.3, accent: '#5cff9d' },
  warehouse: { area: 'hangar', x: -3.5, z: -3.0, radius: 2.25, labelY: 4.55, accent: '#ffd166' },
  shipyard: { area: 'hangar', x: 2.0, z: -2.75, radius: 2.85, labelY: 4.95, accent: '#ffd166' },
  dock: { area: 'hangar', x: 3.75, z: 3.1, radius: 2.25, labelY: 5.35, accent: '#53d7ff' },
};

/** Presets de cámara de la escena de la estación. */
export const CAMERA_PRESETS = {
  overview: { target: [0, 0.4, 1.0], position: [0, 29.5, 53.5] },
  puente: { target: [-9.5, 1.9, -8.3], position: [-10.6, 10.6, 8.6] },
  invernadero: { target: [9.5, 1.8, -8.0], position: [11.4, 10.6, 8.2] },
  corredor: { target: [-9.5, 1.5, 8.1], position: [-11.4, 11.4, 24.8] },
  hangar: { target: [9.0, 1.9, 8.2], position: [11.4, 15.6, 31.6] },
  flota: { target: [20.8, 7.2, 8.2], position: [34.2, 14.2, 31.0] },
};

export function tierOf(level) {
  if (level <= 0) return 0;
  if (level <= 2) return 1;
  if (level <= 4) return 2;
  if (level <= 7) return 3;
  return 4;
}

/** Nivel mínimo para el que se muestra cada malla aditiva. */
const TIER_MIN_LEVEL = [1, 3, 5, 8];

const FLEET_LAYOUT = [
  { type: 'caza', pos: [-3.4, 0.0, 1.8], scale: 1.35 },
  { type: 'bombardero', pos: [0.5, 0.35, 2.6], scale: 1.3 },
  { type: 'crucero', pos: [4.8, 0.7, 3.2], scale: 1.25 },
  { type: 'escolta', pos: [-2.9, 2.0, -1.5], scale: 1.3 },
  { type: 'transporte', pos: [1.9, 2.35, -1.2], scale: 1.15 },
  { type: 'ingeniero', pos: [6.9, 2.1, 0.5], scale: 1.2 },
];
const FLEET_CENTER = new THREE.Vector3(19, 7.6, 9);
const FLEET_FACING = 0.5;

export function createStation() {
  const group = new THREE.Group();
  group.name = 'station';

  // Entorno espacial
  const earth = createEarth({ radius: 32, position: [9, -58, -98], tint: 0x52688f, glow: 0.55, clouds: false });
  group.add(earth);
  const stars = createStarfield({ count: 2400, radius: 240, seed: 'orbita-estacion', size: 1.05 });
  group.add(stars);
  const stars2 = createStarfield({ count: 1200, radius: 150, seed: 'orbita-cerca', size: 0.62 });
  group.add(stars2);
  const nebula = createNebulaBackdrop();
  group.add(nebula);
  stars.material.fog = false;
  stars2.material.fog = false;
  nebula.children.forEach((c) => {
    if (c.material) c.material.fog = false;
  });

  // Salas
  const rooms = {};
  for (const def of Object.values(ROOMS)) {
    const shell = createRoomShell(def);
    group.add(shell);
    rooms[def.id] = shell;
  }

  // Núcleo
  const hub = createHub();
  group.add(hub.group);

  // Edificios
  const buildings = {};
  const hits = [];
  for (const [id, slot] of Object.entries(BUILDING_SLOTS)) {
    const def = BUILDINGS[id];
    const room = ROOMS[slot.area];
    const holder = new THREE.Group();
    holder.position.set(room.center[0] + slot.x, room.floorY, room.center[1] + slot.z);
    group.add(holder);

    const root = new THREE.Group();
    holder.add(root);
    const built = BUILDERS[id](root);

    const empty = emptySite(slot.radius * 0.92, def.accent || slot.accent);
    holder.add(empty);

    const scaf = scaffold(slot.radius * 0.94);
    holder.add(scaf);

    const ringMat = new THREE.MeshBasicMaterial({
      color: slot.accent,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(slot.radius + 0.38, 0.065, 8, 72), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.09;
    ring.visible = false;
    holder.add(ring);

    const glowBeam = beam(slot.radius * 0.86, 7.2, slot.accent, 0.2, 0, 0.06, 0);
    glowBeam.visible = false;
    holder.add(glowBeam);

    const hit = hitMesh(new THREE.CylinderGeometry(slot.radius * 1.04, slot.radius * 1.04, 4.8, 12), {
      pickType: 'building',
      buildingId: id,
    });
    hit.position.y = 2.4;
    holder.add(hit);
    hits.push(hit);

    const anchor = new THREE.Vector3(holder.position.x, holder.position.y + slot.labelY, holder.position.z);

    buildings[id] = {
      id,
      def,
      slot,
      holder,
      root,
      built,
      empty,
      scaffold: scaf,
      ring,
      beam: glowBeam,
      hit,
      anchor,
      level: -1,
      busy: null,
      selected: false,
      hovered: false,
    };
  }

  // Cúpula de escudo
  const shield = createShieldDome();
  group.add(shield.mesh);
  let shieldActive = false;

  // Flota en formación
  const fleet = new THREE.Group();
  group.add(fleet);
  const fleetShips = {};
  for (const item of FLEET_LAYOUT) {
    const shipDef = SHIP_TYPES.includes(item.type) ? item.type : 'caza';
    const holder = new THREE.Group();
    holder.position.set(
      FLEET_CENTER.x + item.pos[0],
      FLEET_CENTER.y + item.pos[1],
      FLEET_CENTER.z + item.pos[2],
    );
    holder.rotation.y = FLEET_FACING;
    const solid = createShip(shipDef, { scale: item.scale });
    const holo = createShip(shipDef, { scale: item.scale * 1.04, hologram: true });
    holder.add(solid, holo);
    const hit = hitMesh(new THREE.SphereGeometry(1.35 * item.scale, 10, 8), { pickType: 'ship', shipType: shipDef });
    holder.add(hit);
    hits.push(hit);
    fleet.add(holder);
    const anchor = holder.position.clone().add(new THREE.Vector3(0, 1.5 + item.scale * 0.55, 0));
    fleetShips[shipDef] = {
      type: shipDef,
      holder,
      solid,
      holo,
      hit,
      baseY: holder.position.y,
      baseRy: FLEET_FACING,
      phase: Object.keys(fleetShips).length * 1.13,
      anchor,
      item,
    };
  }
  for (const type of SHIP_TYPES) {
    if (!fleetShips[type]) {
      // Por si el layout no cubre algún tipo
      const holder = new THREE.Group();
      holder.position.copy(FLEET_CENTER);
      holder.rotation.y = FLEET_FACING;
      const solid = createShip(type, { scale: 1.1 });
      const holo = createShip(type, { scale: 1.14, hologram: true });
      holder.add(solid, holo);
      const hit = hitMesh(new THREE.SphereGeometry(1.3, 10, 8), { pickType: 'ship', shipType: type });
      holder.add(hit);
      hits.push(hit);
      fleet.add(holder);
      fleetShips[type] = { type, holder, solid, holo, hit, baseY: holder.position.y, baseRy: FLEET_FACING, phase: 0.4, anchor: holder.position.clone().add(new THREE.Vector3(0, 2, 0)) };
    }
  }

  // Tráfico ambiental: lanzaderas que orbitan la estación
  const ambients = [];
  const ambientDefs = [
    { type: 'transporte', rx: 22, rz: 15, y: 6.5, speed: 0.11, phase: 0.4, scale: 0.34, tilt: 0.16 },
    { type: 'caza', rx: 18, rz: 20, y: 3.2, speed: -0.17, phase: 2.3, scale: 0.3, tilt: -0.1 },
    { type: 'escolta', rx: 25, rz: 19, y: 9.6, speed: 0.08, phase: 4.4, scale: 0.32, tilt: 0.22 },
  ];
  for (const d of ambientDefs) {
    const ship = createShip(d.type, { scale: d.scale });
    ship.add(basicGlowAnchor());
    group.add(ship);
    ambients.push({ ...d, ship });
  }
  function basicGlowAnchor() {
    const b = sphere(0.16, basicGlow('#ffb347', 0.9), 0, 0.35, -0.4, { ws: 6, hs: 5, cast: false, receive: false });
    return b;
  }

  /* ------------------------- sincronización ------------------------- */

  function setSelected(id) {
    for (const b of Object.values(buildings)) {
      b.selected = b.id === id;
      b.ring.visible = b.selected;
      b.beam.visible = b.selected;
    }
  }

  function setHovered(id) {
    for (const b of Object.values(buildings)) {
      b.hovered = b.id === id;
      if (!b.selected) {
        b.ring.visible = b.hovered;
        b.beam.visible = false;
      }
      if (b.selected) {
        b.ring.visible = true;
        b.beam.visible = true;
      }
    }
  }

  function syncLevels(state) {
    for (const b of Object.values(buildings)) {
      const level = state.buildings[b.id]?.level || 0;
      if (b.level === level) continue;
      b.level = level;
      const tier = tierOf(level);
      b.built.tiers.forEach((t, i) => {
        t.visible = level >= TIER_MIN_LEVEL[i];
      });
      b.empty.visible = tier === 0;
    }
  }

  function syncBusy(state) {
    for (const b of Object.values(buildings)) {
      const evt = state.events.find((e) => e.type === 'building' && e.payload?.buildingId === b.id) || null;
      b.busy = evt ? evt.id : null;
      b.scaffold.visible = !!evt;
    }
  }

  function setShield(active, type) {
    // El escudo de novato es permanente durante los primeros días: no dibujamos
    // la cúpula para no teñir la escena; los escudos tácticos sí se muestran.
    shieldActive = !!active && type !== 'novato';
    shield.mesh.visible = shieldActive;
    if (shieldActive) {
      const col = type === 'tactico' ? 0xffd166 : type === 'post_derrota' ? 0x8fb6ff : 0x59d6e8;
      shield.mat.uniforms.uColor.value.set(col);
    }
  }

  function syncFleet(state) {
    for (const type of SHIP_TYPES) {
      const fs = fleetShips[type];
      if (!fs) continue;
      const count = state.fleet?.[type] || 0;
      fs.count = count;
      fs.solid.visible = count > 0;
      fs.holo.visible = count === 0;
    }
  }

  function sync(state) {
    syncLevels(state);
    syncBusy(state);
    syncFleet(state);
  }

  /* ------------------------------ animación ------------------------------ */

  function tick(t, dt) {
    earth.userData.update(t, dt);
    stars.rotation.y += dt * 0.004;
    stars2.rotation.y -= dt * 0.007;
    hub.tick(t, dt);
    for (const b of Object.values(buildings)) {
      b.built.tick(t, dt);
      if (b.empty.visible) b.empty.userData.tick?.(t, dt);
      if (b.scaffold.visible) {
        b.scaffold.rotation.y = 0;
      }
      if (b.ring.visible) {
        const s = 1 + Math.sin(t * 3.2) * 0.035;
        b.ring.scale.set(s, s, 1);
        b.ring.rotation.z += dt * 0.25;
        b.ring.material.opacity = (b.selected ? 0.85 : 0.55) + Math.sin(t * 4) * 0.1;
      }
      b.beam.material.opacity = 0.16 + Math.sin(t * 2.2) * 0.05;
    }
    shield.tick(t);
    if (shieldActive) shield.mat.uniforms.uTime.value = t * 1.2;

    for (const fs of Object.values(fleetShips)) {
      const ph = fs.phase || 0;
      fs.holder.position.y = fs.baseY + Math.sin(t * 1.15 + ph) * 0.16;
      fs.holder.rotation.z = Math.sin(t * 0.8 + ph) * 0.045;
      fs.holder.rotation.y = fs.baseRy + Math.sin(t * 0.4 + ph) * 0.05;
      fs.solid.userData.tick?.(t, dt);
      fs.holo.userData.tick?.(t, dt);
    }

    for (const a of ambients) {
      const ang = t * a.speed + a.phase;
      const x = Math.cos(ang) * a.rx;
      const z = Math.sin(ang) * a.rz;
      const y = a.y + Math.sin(ang * 2.2) * 1.1 + Math.sin(ang * 1.1 + a.tilt * 6) * 0.4;
      const nx = -Math.sin(ang) * a.rx * Math.sign(a.speed);
      const nz = Math.cos(ang) * a.rz * Math.sign(a.speed);
      a.ship.position.set(x, y, z);
      a.ship.rotation.y = Math.atan2(nx, nz);
      a.ship.rotation.z = Math.sin(ang * 1.6 + a.phase) * 0.18;
      a.ship.rotation.x = a.tilt * Math.sin(ang * 1.3);
      a.ship.userData.tick?.(t, dt);
    }
  }

  return {
    group,
    buildings,
    fleet,
    fleetShips,
    hits,
    hubs: hub,
    roomAnchors: Object.fromEntries(
      Object.values(ROOMS).map((r) => [r.id, new THREE.Vector3(r.center[0], r.floorY + 6.3, r.center[1])]),
    ),
    hubAnchor: new THREE.Vector3(0, 4.4, 0),
    sync,
    syncLevels,
    syncBusy,
    syncFleet,
    setSelected,
    setHovered,
    setShield,
    tick,
  };
}
