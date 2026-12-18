/**
 * VÓRTICE-7 — modelos de personajes y criaturas según el arte conceptual:
 * astronauta explorador, araña arácnida azul, Pinzatento crustáceo-rojo y los 7 jefes.
 * Convención: los modelos miran hacia −Z con rotación 0.
 */
import * as THREE from 'three';
import { TAU, mat, glowMat, basicGlow, add, rod } from './three-helpers.js';

/* -------------------------------------------------------------------------- */
/* Jugador: El Astronauta-Explorador                                           */
/* -------------------------------------------------------------------------- */
export function makePlayer() {
  const group = new THREE.Group();
  const white = mat(0xd9dee3, { roughness: 0.4, metalness: 0.35 });
  const gray = mat(0x8a95a1, { roughness: 0.5, metalness: 0.45 });
  const dark = mat(0x232b36, { roughness: 0.62, metalness: 0.4 });
  const strap = mat(0xb0763c, { roughness: 0.7, metalness: 0.2 });
  const cyan = glowMat(0x4fd8ff, 2.2);
  const visorMat = basicGlow(0x9df3ff);

  // Piernas con pivote en la cadera (main.js balancea legL/legR.rotation.x)
  const mkLeg = (x) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.86, 0);
    add(leg, new THREE.CapsuleGeometry(0.135, 0.26, 4, 8), white, 0, -0.2, 0);
    add(leg, new THREE.SphereGeometry(0.115, 8, 6), gray, 0, -0.4, -0.03);
    add(leg, new THREE.CapsuleGeometry(0.11, 0.28, 4, 8), dark, 0, -0.58, 0);
    add(leg, new THREE.BoxGeometry(0.2, 0.12, 0.32), gray, 0, -0.79, -0.05);
    add(leg, new THREE.BoxGeometry(0.215, 0.045, 0.33), white, 0, -0.73, -0.05);
    add(leg, new THREE.BoxGeometry(0.07, 0.2, 0.03), cyan, 0, -0.57, -0.115);
    add(leg, new THREE.BoxGeometry(0.2, 0.11, 0.06), strap, 0, -0.06, -0.1);
    group.add(leg);
    return leg;
  };
  const legL = mkLeg(-0.17);
  const legR = mkLeg(0.17);

  // Cadera y torso blindado blanco
  add(group, new THREE.BoxGeometry(0.46, 0.2, 0.3), dark, 0, 0.9, 0);
  add(group, new THREE.BoxGeometry(0.52, 0.24, 0.34), gray, 0, 1.02, 0);
  const chest = add(group, new THREE.BoxGeometry(0.6, 0.46, 0.38), white, 0, 1.3, 0);
  chest.scale.set(1, 1, 1.02);
  add(group, new THREE.BoxGeometry(0.34, 0.2, 0.06), gray, 0, 1.24, -0.2);
  // Arnés y correas marrones
  add(group, new THREE.BoxGeometry(0.64, 0.07, 0.4), strap, 0, 1.1, 0);
  for (const sx of [-1, 1]) {
    const belt = add(group, new THREE.BoxGeometry(0.06, 0.42, 0.4), strap, sx * 0.2, 1.34, 0);
    belt.rotation.z = sx * 0.18;
  }
  // Núcleo luminoso del pecho
  add(group, new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), cyan, 0, 1.36, -0.21).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(0.11, 0.025, 6, 16), gray, 0, 1.36, -0.2);
  // Hombreras
  for (const sx of [-1, 1]) {
    const pad = add(group, new THREE.SphereGeometry(0.17, 10, 8), white, sx * 0.4, 1.48, 0);
    pad.scale.set(1.05, 0.8, 1.0);
    add(group, new THREE.BoxGeometry(0.09, 0.06, 0.22), strap, sx * 0.42, 1.56, 0);
  }

  // Mochila con propulsor y tanque naranja
  add(group, new THREE.BoxGeometry(0.46, 0.54, 0.26), white, 0, 1.24, 0.3);
  add(group, new THREE.BoxGeometry(0.34, 0.36, 0.08), dark, 0, 1.2, 0.45);
  const packGlow = add(group, new THREE.BoxGeometry(0.26, 0.07, 0.05), cyan, 0, 1.36, 0.47);
  add(group, new THREE.BoxGeometry(0.2, 0.05, 0.05), cyan, 0, 1.08, 0.47);
  add(group, new THREE.CylinderGeometry(0.075, 0.075, 0.42, 8), mat(0xc9793a, { roughness: 0.5, metalness: 0.4 }), -0.27, 1.26, 0.3);
  add(group, new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), gray, -0.27, 1.5, 0.3);

  // Cuello y casco blanco con visor cian
  add(group, new THREE.CylinderGeometry(0.1, 0.12, 0.12, 8), dark, 0, 1.56, 0);
  const helmet = add(group, new THREE.SphereGeometry(0.27, 16, 12), white, 0, 1.72, 0);
  helmet.scale.set(0.98, 1.02, 1.04);
  add(group, new THREE.BoxGeometry(0.4, 0.22, 0.16), dark, 0, 1.71, -0.17);
  const visor = add(group, new THREE.BoxGeometry(0.34, 0.13, 0.08), visorMat, 0, 1.72, -0.235);
  visor.scale.set(1, 1, 0.8);
  add(group, new THREE.BoxGeometry(0.24, 0.06, 0.05), gray, 0, 1.92, -0.12);
  for (const sx of [-1, 1]) {
    add(group, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), gray, sx * 0.27, 1.72, 0.02).rotation.z = Math.PI / 2;
    add(group, new THREE.SphereGeometry(0.03, 6, 5), basicGlow(0x4fd8ff), sx * 0.31, 1.72, 0.02);
  }

  // Brazo izquierdo con emisor de escudo
  const armL = new THREE.Group();
  armL.position.set(-0.4, 1.4, 0);
  const upperL = add(armL, new THREE.CapsuleGeometry(0.1, 0.28, 4, 8), gray, -0.04, -0.2, -0.02);
  upperL.rotation.z = -0.18;
  const foreL = add(armL, new THREE.CapsuleGeometry(0.095, 0.3, 4, 8), white, -0.02, -0.48, -0.16);
  foreL.rotation.x = -1.05;
  add(armL, new THREE.TorusGeometry(0.12, 0.028, 6, 16), cyan, -0.02, -0.55, -0.32).rotation.x = 1.1;
  group.add(armL);

  // Brazo derecho y pistola láser cian
  const armR = new THREE.Group();
  armR.position.set(0.4, 1.4, 0);
  const upperR = add(armR, new THREE.CapsuleGeometry(0.1, 0.26, 4, 8), gray, 0.02, -0.16, -0.12);
  upperR.rotation.x = -0.9;
  const foreR = add(armR, new THREE.CapsuleGeometry(0.09, 0.28, 4, 8), white, 0.0, -0.22, -0.4);
  foreR.rotation.x = -1.35;
  group.add(armR);

  const gun = new THREE.Group();
  gun.position.set(0.34, 1.24, -0.5);
  add(gun, new THREE.BoxGeometry(0.11, 0.15, 0.44), white, 0, 0, -0.06);
  add(gun, new THREE.BoxGeometry(0.09, 0.06, 0.34), dark, 0, -0.09, -0.06);
  add(gun, new THREE.BoxGeometry(0.075, 0.075, 0.36), cyan, 0, 0.075, -0.16);
  add(gun, new THREE.SphereGeometry(0.055, 8, 6), cyan, 0, 0.01, 0.04);
  add(gun, new THREE.BoxGeometry(0.1, 0.11, 0.1), gray, 0, -0.13, 0.06).rotation.x = 0.25;
  add(gun, new THREE.CylinderGeometry(0.036, 0.042, 0.24, 8), dark, 0, 0.005, -0.42).rotation.x = Math.PI / 2;
  add(gun, new THREE.TorusGeometry(0.055, 0.018, 6, 12), cyan, 0, 0.005, -0.36);
  add(gun, new THREE.TorusGeometry(0.055, 0.018, 6, 12), cyan, 0, 0.005, -0.26);
  group.add(gun);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.005, -0.58);
  gun.add(muzzle);

  // Escudo frontal (burbuja translúcida de 120°)
  const shield = new THREE.Group();
  shield.position.set(0, 1.15, -1.2);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x59e0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  add(shield, new THREE.SphereGeometry(1.55, 22, 12, Math.PI / 2 - 1.05, 2.1, 0.35, Math.PI - 0.7), arcMat, 0, 0.15, 0);
  const arc = add(shield, new THREE.TorusGeometry(1.5, 0.045, 6, 32, 2.1), new THREE.MeshBasicMaterial({ color: 0xa8f4ff, toneMapped: false }), 0, 0.15, 0);
  arc.rotation.x = Math.PI / 2;
  arc.rotation.z = Math.PI / 2 - 1.05;
  const hex = add(shield, new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshBasicMaterial({ color: 0x59e0ff, wireframe: true, transparent: true, opacity: 0.25, toneMapped: false }), 0, 0.15, 0);
  hex.scale.set(1, 0.9, 0.35);
  arc.userData.shieldArc = true;
  shield.visible = false;
  group.add(shield);

  return {
    group, gun, muzzle, shield, packGlow, legL, legR, shieldMat: arcMat, shieldArc: arc,
    setShield(v) { shield.visible = v; },
    hurtFlash: 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Araña arácnida de enjambre (azul oscuro con marcas cian)                    */
/* -------------------------------------------------------------------------- */
export function makeSpider(accentColor = 0x59d6ff) {
  const group = new THREE.Group();
  const shell = mat(0x2b3f57, { metalness: 0.6, roughness: 0.38, emissive: accentColor, emissiveIntensity: 0.16 });
  const plate = mat(0x182533, { metalness: 0.62, roughness: 0.36 });
  const dark = mat(0x0d1520, { metalness: 0.5, roughness: 0.5 });
  const cyan = glowMat(accentColor, 2.2);
  const eyeMat = basicGlow(0x7df6ff);

  // Abdomen trasero grande con placas y marcas luminosas
  const abdomen = add(group, new THREE.SphereGeometry(0.54, 12, 9), shell, 0, 0.6, 0.44);
  abdomen.scale.set(1.0, 0.68, 1.24);
  for (let i = 0; i < 3; i++) {
    const band = add(group, new THREE.SphereGeometry(0.5 - i * 0.06, 10, 6), i % 2 ? plate : shell, 0, 0.62 + i * 0.045, 0.18 + i * 0.28);
    band.scale.set(1.0, 0.6, 0.42);
  }
  // Franja dorsal y manchas cian
  add(group, new THREE.BoxGeometry(0.11, 0.05, 0.7), cyan, 0, 0.9, 0.36).rotation.x = -0.1;
  const spots = [[0, 0.82, 0.2, 0.11], [-0.2, 0.76, 0.42, 0.08], [0.2, 0.76, 0.42, 0.08], [0, 0.78, 0.64, 0.09]];
  for (const [x, y, z, r] of spots) {
    const sp = add(group, new THREE.SphereGeometry(r, 8, 6), cyan, x, y, z);
    sp.scale.set(1, 0.5, 1.2);
  }
  // Hileras y pinchos del abdomen
  add(group, new THREE.ConeGeometry(0.14, 0.32, 5), dark, 0, 0.82, 0.7).rotation.x = -0.7;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    add(group, new THREE.ConeGeometry(0.07, 0.26, 4), plate, Math.cos(a) * 0.38, 0.55, 0.44 + Math.sin(a) * 0.5).rotation.x = -0.6;
  }

  // Cefalotórax angular con ojos y quelíceros
  const ceph = add(group, new THREE.SphereGeometry(0.36, 10, 8), plate, 0, 0.52, -0.38);
  ceph.scale.set(1.16, 0.72, 1.02);
  add(group, new THREE.BoxGeometry(0.5, 0.16, 0.42), shell, 0, 0.68, -0.34);
  for (const sx of [-1, 1]) {
    add(group, new THREE.SphereGeometry(0.075, 7, 5), eyeMat, sx * 0.13, 0.56, -0.7);
    add(group, new THREE.SphereGeometry(0.045, 6, 5), eyeMat, sx * 0.24, 0.5, -0.62);
    add(group, new THREE.ConeGeometry(0.055, 0.26, 5), dark, sx * 0.1, 0.33, -0.66).rotation.x = 2.45;
    add(group, new THREE.ConeGeometry(0.04, 0.2, 4), cyan, sx * 0.2, 0.38, -0.58).rotation.x = 2.6;
  }

  // 8 patas largas y articuladas (grupos con pivote en la cadera)
  const legs = [];
  const legMat = mat(0x1a2736, { metalness: 0.6, roughness: 0.4 });
  const jointMat = glowMat(accentColor, 1.35);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const k = i % 4;
    const leg = new THREE.Group();
    leg.position.set(side * 0.3, 0.6, -0.52 + k * 0.33);
    // Fémur (sale del cuerpo) y rodilla luminosa
    rod(leg, 0, 0, 0, side * 0.3, -0.34, 0, 0.055, legMat, 6, 0.062);
    add(leg, new THREE.SphereGeometry(0.075, 7, 6), jointMat, side * 0.3, -0.34, 0);
    // Tibia larga que termina en punta
    const shin = new THREE.Group();
    shin.position.set(side * 0.3, -0.34, 0);
    rod(shin, 0, 0, 0, side * 0.5, -0.72, 0, 0.014, legMat, 6, 0.048);
    add(shin, new THREE.SphereGeometry(0.05, 6, 5), cyan, side * 0.02, -0.03, 0);
    leg.add(shin);
    leg.rotation.z = side * (0.95 + (k % 2) * 0.1);
    leg.rotation.x = (k - 1.5) * 0.22;
    group.add(leg);
    legs.push(leg);
  }
  return { group, legs, eyes: eyeMat };
}

/* -------------------------------------------------------------------------- */
/* Pinzatento: crustáceo-cefalópodo rojizo con pinzas y tentáculos             */
/* -------------------------------------------------------------------------- */
export function makePinzatento(scale = 1) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const shell = mat(0x9c3f2c, { metalness: 0.35, roughness: 0.42, emissive: 0x3a130c, emissiveIntensity: 0.35 });
  const shellDark = mat(0x5e241b, { metalness: 0.35, roughness: 0.5 });
  const clawMat = mat(0xc2563a, { metalness: 0.3, roughness: 0.38, emissive: 0x42150c, emissiveIntensity: 0.3 });
  const clawTip = mat(0x2c1612, { metalness: 0.4, roughness: 0.45 });
  const legMat = mat(0x7a2e22, { metalness: 0.35, roughness: 0.5 });
  const wet = mat(0x8a5a48, { metalness: 0.2, roughness: 0.55 });
  const eyeMat = basicGlow(0x66d9ff);

  // Caparazón ancho y rostro
  const body = add(group, new THREE.SphereGeometry(0.95, 16, 11), shell, 0, 1.0, 0.02);
  body.scale.set(1.18, 0.6, 0.96);
  const mantle = add(group, new THREE.SphereGeometry(0.6, 12, 9), shellDark, 0, 0.82, -0.42);
  mantle.scale.set(1.15, 0.68, 0.85);
  add(group, new THREE.SphereGeometry(0.5, 10, 8), wet, 0, 0.6, -0.22).scale.set(1.0, 0.42, 0.8);
  // Bultos y pinchos del caparazón
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.4;
    const r = 0.6 + (i % 2) * 0.16;
    add(group, new THREE.ConeGeometry(0.11, 0.34, 5), shellDark, Math.cos(a) * r, 1.42 - (i % 2) * 0.06, Math.sin(a) * r * 0.75)
      .rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
  }
  // Ojos saltones azules sobre pedúnculos
  const eyes = [];
  for (const sx of [-1, 1]) {
    rod(group, sx * 0.22, 0.98, -0.62, sx * 0.26, 1.14, -0.86, 0.05, shellDark, 6, 0.06);
    const eye = add(group, new THREE.SphereGeometry(0.1, 8, 6), eyeMat, sx * 0.26, 1.16, -0.9);
    eyes.push(eye);
  }
  // Tentáculos bucales rizados
  const tentacles = [];
  const tMat = mat(0x6e2a20, { metalness: 0.25, roughness: 0.55 });
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Group();
    t.position.set(-0.42 + i * 0.17, 0.66, -0.62);
    const a = (i - 2.5) * 0.18;
    rod(t, 0, 0, 0, Math.sin(a) * 0.3, -0.34, -0.24, 0.07, tMat, 6, 0.035);
    rod(t, Math.sin(a) * 0.3, -0.34, -0.24, Math.sin(a) * 0.52, -0.62, -0.14, 0.04, tMat, 6, 0.02);
    group.add(t);
    tentacles.push(t);
  }
  // Core débil en el dorso
  const core = add(group, new THREE.SphereGeometry(0.19, 10, 8), glowMat(0x9d7bff, 2.0), 0, 1.42, 0.42);
  core.scale.set(1, 0.72, 1);
  core.userData.weakspot = true;
  add(group, new THREE.TorusGeometry(0.24, 0.035, 6, 16), shellDark, 0, 1.42, 0.42).rotation.x = Math.PI / 2;

  // Patas caminadoras (3 por lado)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const hipX = side * 0.86, hipZ = -0.28 + k * 0.36;
      rod(group, hipX, 0.82, hipZ, side * 1.5, 0.7, hipZ - 0.12, 0.075, legMat, 6, 0.06);
      rod(group, side * 1.5, 0.7, hipZ - 0.12, side * 1.68, 0.05, hipZ - 0.2, 0.06, legMat, 6, 0.025);
    }
  }

  // Pinzas enormes (grupos con pivote en el hombro; main.js anima rotation.x)
  const claws = [];
  for (const side of [-1, 1]) {
    const claw = new THREE.Group();
    claw.position.set(side * 0.86, 0.95, -0.4);
    rod(claw, 0, 0, 0, side * 0.34, 0.18, -0.52, 0.14, shellDark, 7, 0.16);
    add(claw, new THREE.SphereGeometry(0.27, 10, 8), clawMat, side * 0.38, 0.2, -0.68).scale.set(0.95, 0.85, 1.25);
    // Pinza superior grande
    const upper = add(claw, new THREE.ConeGeometry(0.2, 0.8, 8), clawMat, side * 0.36, 0.44, -1.0);
    upper.rotation.x = -1.22; upper.rotation.z = side * 0.12;
    const upperTip = add(claw, new THREE.ConeGeometry(0.12, 0.42, 7), clawTip, side * 0.33, 0.42, -1.32);
    upperTip.rotation.x = -1.42; upperTip.rotation.z = side * 0.18;
    // Pinza inferior
    const lower = add(claw, new THREE.ConeGeometry(0.15, 0.62, 8), clawMat, side * 0.36, 0.04, -1.02);
    lower.rotation.x = -1.78; lower.rotation.z = side * 0.08;
    const lowerTip = add(claw, new THREE.ConeGeometry(0.1, 0.32, 7), clawTip, side * 0.34, 0.0, -1.26);
    lowerTip.rotation.x = -1.65;
    group.add(claw);
    claws.push(claw);
  }
  return { group, claws, tentacles, core, eyeMat, eyes };
}

/* -------------------------------------------------------------------------- */
/* Jefes procedurales                                                          */
/* -------------------------------------------------------------------------- */
function wolfHead(parent, x, y, z, s, hm, glow, eyeColor, opts = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (opts.yaw) g.rotation.y = opts.yaw;
  if (opts.pitch) g.rotation.x = opts.pitch;
  const skull = add(g, new THREE.SphereGeometry(0.62 * s, 10, 8), hm, 0, 0, 0);
  skull.scale.set(0.95, 0.85, 1.2);
  skull.userData.weakspot = true;
  const snout = add(g, new THREE.BoxGeometry(0.56 * s, 0.32 * s, 0.72 * s), hm, 0, -0.2 * s, -0.58 * s);
  snout.userData.weakspot = true;
  const nose = add(g, new THREE.SphereGeometry(0.11 * s, 7, 5), mat(0x0c1018), 0, -0.12 * s, -0.96 * s);
  nose.scale.set(1.2, 0.8, 0.8);
  add(g, new THREE.BoxGeometry(0.42 * s, 0.09 * s, 0.56 * s), glow, 0, -0.4 * s, -0.6 * s);
  // Fauces luminosas
  add(g, new THREE.BoxGeometry(0.36 * s, 0.06 * s, 0.42 * s), glow, 0, -0.34 * s, -0.62 * s);
  for (const sx of [-1, 1]) {
    add(g, new THREE.ConeGeometry(0.055 * s, 0.2 * s, 5), mat(0xe8eef5), sx * 0.16 * s, -0.37 * s, -0.82 * s).rotation.x = Math.PI;
    const ear = add(g, new THREE.ConeGeometry(0.16 * s, 0.5 * s, 5), hm, sx * 0.36 * s, 0.42 * s, 0.08 * s);
    ear.rotation.z = -sx * 0.35;
    const eye = add(g, new THREE.SphereGeometry(0.095 * s, 7, 5), basicGlow(eyeColor), sx * 0.25 * s, 0.12 * s, -0.58 * s);
    eye.userData.weakspot = true;
  }
  if (opts.crest) {
    const crest = add(g, new THREE.ConeGeometry(0.14 * s, 0.62 * s, 5), glow, 0, 0.38 * s, 0.12 * s);
    crest.rotation.x = 0.5;
  }
  parent.add(g);
  return g;
}

function makeCerbero(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x1a2838, { metalness: 0.72, roughness: 0.35, emissive: 0x0b1c2c, emissiveIntensity: 0.5 });
  const plate = mat(0x2b3f56, { metalness: 0.78, roughness: 0.3 });
  const dark = mat(0x0e1622, { metalness: 0.65, roughness: 0.4 });
  const glow = glowMat(color, 1.9);
  const cyan = basicGlow(0x7df6ff);
  refs.bodyMat = bodyMat;

  // Cuerpo alargado de sabueso xeno con lomo blindado
  const torso = add(group, new THREE.SphereGeometry(1.34, 16, 12), bodyMat, 0, 2.12, 0.38);
  torso.scale.set(1.02, 0.8, 1.46);
  add(group, new THREE.BoxGeometry(1.5, 0.34, 2.7), plate, 0, 2.66, 0.42);
  add(group, new THREE.SphereGeometry(0.82, 12, 9), plate, 0, 2.52, 0.42).scale.set(1.25, 0.72, 1.05);
  // Placas y púas del lomo
  for (let i = 0; i < 5; i++) {
    add(group, new THREE.ConeGeometry(0.2, 0.7, 5), i % 2 ? plate : glow, (i - 2) * 0.32, 3.0 - Math.abs(i - 2) * 0.04, -0.4 + (i % 2) * 0.5).rotation.x = -0.35;
  }
  // Costillas luminosas y núcleo pectoral
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      add(group, new THREE.TorusGeometry(0.52 + i * 0.07, 0.045, 5, 14, Math.PI), glow, sx * 0.42, 2.16 - i * 0.1, -0.72 + i * 0.3).rotation.set(0.5, 0, Math.PI / 2);
    }
  }
  add(group, new THREE.SphereGeometry(0.38, 10, 8), glow, 0, 1.98, -1.3).scale.set(1, 1.1, 0.5);
  add(group, new THREE.TorusGeometry(0.48, 0.08, 6, 18), plate, 0, 1.98, -1.24);

  // Cuatro patas musculosas con garras metálicas
  for (let i = 0; i < 4; i++) {
    const sx = i < 2 ? -1 : 1;
    const z = i % 2 ? -0.8 : 1.05;
    const hipX = sx * 0.98;
    rod(group, hipX, 2.15, z, sx * 1.32, 1.15, z - 0.16, 0.3, dark, 7, 0.24);
    add(group, new THREE.SphereGeometry(0.3, 8, 6), plate, hipX, 2.12, z);
    rod(group, sx * 1.32, 1.15, z - 0.16, sx * 1.3, 0.26, z - 0.34, 0.19, dark, 7, 0.13);
    add(group, new THREE.BoxGeometry(0.58, 0.24, 0.78), plate, sx * 1.3, 0.2, z - 0.36);
    for (let c = 0; c < 3; c++) {
      add(group, new THREE.ConeGeometry(0.07, 0.26, 5), mat(0xb9c6d4, { metalness: 0.65 }), sx * 1.3 + (c - 1) * 0.18, 0.1, z - 0.72).rotation.x = Math.PI / 2;
    }
  }

  // Tres cuellos separados y cabezas (izquierda, centro, derecha)
  const hx = [-1.02, 0, 1.02];
  const hy = [3.72, 4.08, 3.72];
  for (let i = 0; i < 3; i++) {
    rod(group, hx[i] * 0.5, 2.62, -0.62, hx[i] * 0.92, hy[i] - 0.32, -1.82, 0.3, bodyMat, 8, 0.23);
    for (let k = 0; k < 3; k++) {
      add(group, new THREE.TorusGeometry(0.3, 0.065, 5, 12), k === 1 ? glow : plate, hx[i] * (0.58 + k * 0.11), 2.82 + k * 0.36, -0.98 - k * 0.28).rotation.x = 0.9;
    }
    const head = wolfHead(group, hx[i], hy[i], -2.18, i === 1 ? 1.08 : 0.98, plate, glow, 0x7df4ff, { yaw: (i - 1) * 0.3, crest: i === 1 });
    heads.push(head);
  }
  // Cola de cables y púas
  rod(group, 0, 2.35, 1.85, 0.45, 2.7, 2.85, 0.13, dark, 6, 0.06);
  rod(group, 0.45, 2.7, 2.85, 0.1, 2.25, 3.6, 0.06, glow, 5, 0.03);
  for (let i = 0; i < 3; i++) add(group, new THREE.ConeGeometry(0.14, 0.62, 5), glow, (i - 1) * 0.3, 2.55, 2.2 + i * 0.12).rotation.x = 1.0;
}

function makeHidra(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x2f5a32, { metalness: 0.25, roughness: 0.6, emissive: 0x123a1c, emissiveIntensity: 0.5 });
  const vine = mat(0x3e6b2c, { metalness: 0.2, roughness: 0.7 });
  const darkGreen = mat(0x1c3a22, { metalness: 0.25, roughness: 0.6 });
  const glow = glowMat(accent, 1.8);
  const yellow = basicGlow(0xd6ff6b);
  refs.bodyMat = bodyMat;

  // Base enredada y sacos de esporas
  add(group, new THREE.SphereGeometry(2.1, 14, 10), bodyMat, 0, 1.25, 0.5).scale.set(1.25, 0.75, 1.05);
  add(group, new THREE.SphereGeometry(1.5, 12, 9), darkGreen, 0, 1.5, 1.3).scale.set(1.1, 0.8, 0.9);
  for (const [x, z] of [[-2.5, -0.6], [2.5, -0.5], [-1.8, 1.8], [1.9, 1.8]]) {
    add(group, new THREE.SphereGeometry(0.55, 10, 8), glow, x, 0.55, z).scale.set(1, 1.15, 1);
    add(group, new THREE.TorusGeometry(0.6, 0.1, 6, 16), vine, x, 0.14, z).rotation.x = Math.PI / 2;
  }
  // Raíces y hojas
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    const r0 = 1.5, r1 = 3.2 + (i % 2) * 0.6;
    rod(group, Math.cos(a) * r0, 0.75, Math.sin(a) * r0 + 0.5, Math.cos(a) * r1, 0.12, Math.sin(a) * r1 + 0.5, 0.16, vine, 6, 0.05);
    const leaf = add(group, new THREE.ConeGeometry(0.3, 1.0, 5), darkGreen, Math.cos(a + 0.4) * 2.3, 0.75, Math.sin(a + 0.4) * 2.3 + 0.5);
    leaf.rotation.z = Math.cos(a + 0.4) * 0.9; leaf.rotation.x = Math.sin(a + 0.4) * 0.9;
  }

  // Cinco cuellos con cabezas de serpiente vegetal
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const spread = (t - 0.5) * 4.8;
    const topX = spread, topZ = -1.2 - Math.cos((t - 0.5) * 2.4) * 1.1;
    const topY = 4.6 + (1 - Math.abs(t - 0.5) * 2) * 0.9;
    const midX = spread * 0.45, midZ = 0.9 - Math.abs(t - 0.5) * 1.2, midY = 2.6 + (1 - Math.abs(t - 0.5) * 2) * 0.5;
    rod(group, spread * 0.12, 1.5, 0.1, midX, midY, midZ, 0.36, bodyMat, 8, 0.3);
    rod(group, midX, midY, midZ, topX, topY - 0.3, topZ, 0.3, bodyMat, 8, 0.22);
    // Cabeza
    const head = new THREE.Group();
    head.position.set(topX, topY, topZ - 0.2);
    head.rotation.y = (t - 0.5) * 0.7;
    const skull = add(head, new THREE.SphereGeometry(0.52, 10, 8), bodyMat, 0, 0, 0);
    skull.scale.set(0.88, 0.72, 1.25);
    skull.userData.weakspot = true;
    const snout = add(head, new THREE.BoxGeometry(0.46, 0.28, 0.72), darkGreen, 0, -0.12, -0.52);
    snout.userData.weakspot = true;
    add(head, new THREE.BoxGeometry(0.36, 0.08, 0.6), glow, 0, -0.29, -0.5);
    for (const sx of [-1, 1]) {
      const eye = add(head, new THREE.SphereGeometry(0.075, 6, 5), yellow, sx * 0.25, 0.14, -0.48);
      eye.userData.weakspot = true;
      add(head, new THREE.ConeGeometry(0.05, 0.2, 5), mat(0xe9f5d0), sx * 0.15, -0.27, -0.76).rotation.x = Math.PI;
    }
    // Cresta de hoja amarilla-verde
    const crest = add(head, new THREE.ConeGeometry(0.22, 0.8, 5), glow, 0, 0.5, 0.12);
    crest.rotation.x = 0.55;
    add(head, new THREE.ConeGeometry(0.14, 0.5, 5), darkGreen, 0.3, 0.3, 0.2).rotation.z = -0.5;
    group.add(head);
    heads.push(head);
    // Aletas/hojas en el cuello
    for (let k = 0; k < 2; k++) {
      const f = add(group, new THREE.ConeGeometry(0.2, 0.7, 5), darkGreen, midX + (k ? 0.25 : -0.25) * (t < 0.5 ? -1 : 1), midY + 0.4 + k * 0.5, midZ + 0.15);
      f.rotation.z = (t < 0.5 ? 1 : -1) * 0.8;
    }
  }
}

function makeMinotauro(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x2b4358, { metalness: 0.6, roughness: 0.38, emissive: 0x0c2436, emissiveIntensity: 0.5 });
  const armor = mat(0x1b2a3a, { metalness: 0.7, roughness: 0.32 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x8fe0ff, emissive: 0x379dff, emissiveIntensity: 1.1, metalness: 0.15, roughness: 0.18, transparent: true, opacity: 0.9,
  });
  const glow = glowMat(accent, 1.8);
  const basic = basicGlow(0xbff4ff);
  refs.bodyMat = bodyMat;

  // Piernas y faldón
  for (const sx of [-1, 1]) {
    add(group, new THREE.CapsuleGeometry(0.42, 1.1, 4, 8), armor, sx * 0.62, 1.35, 0);
    add(group, new THREE.SphereGeometry(0.38, 8, 6), bodyMat, sx * 0.62, 2.05, 0);
    add(group, new THREE.BoxGeometry(0.7, 0.3, 0.95), armor, sx * 0.62, 0.2, -0.12);
  }
  add(group, new THREE.BoxGeometry(1.5, 0.85, 1.1), armor, 0, 2.35, 0);
  add(group, new THREE.BoxGeometry(0.7, 1.0, 0.14), mat(0x3a2a22), 0, 2.1, -0.6);

  // Torso colosal y coraza
  add(group, new THREE.BoxGeometry(2.3, 2.0, 1.4), bodyMat, 0, 3.35, 0);
  add(group, new THREE.BoxGeometry(2.7, 0.55, 1.6), armor, 0, 4.25, 0);
  add(group, new THREE.BoxGeometry(1.2, 1.2, 0.16), armor, 0, 3.35, -0.74);
  add(group, new THREE.OctahedronGeometry(0.34, 0), glow, 0, 3.45, -0.86).scale.set(1, 1.35, 0.5);
  // Hombreras de cristal
  for (const sx of [-1, 1]) {
    add(group, new THREE.SphereGeometry(0.68, 10, 8), armor, sx * 1.5, 4.15, 0).scale.set(1.1, 0.8, 1.0);
    for (let k = 0; k < 3; k++) {
      const shard = add(group, new THREE.OctahedronGeometry(0.26, 0), crystalMat, sx * (1.35 + k * 0.22), 4.75 + (k % 2) * 0.25, 0.15 - k * 0.3);
      shard.scale.y = 1.9; shard.rotation.z = sx * (0.3 + k * 0.15);
    }
  }
  // Brazos
  for (const sx of [-1, 1]) {
    rod(group, sx * 1.55, 3.85, -0.15, sx * 1.95, 2.75, -0.45, 0.34, armor, 8, 0.28);
    add(group, new THREE.SphereGeometry(0.38, 8, 6), bodyMat, sx * 1.9, 2.55, -0.55);
  }
  // Hacha de cristal en la mano derecha
  const axe = new THREE.Group();
  axe.position.set(1.95, 2.5, -0.6);
  axe.rotation.z = 0.35;
  add(axe, new THREE.CylinderGeometry(0.09, 0.11, 4.2, 7), mat(0x2a2018, { roughness: 0.7 }), 0, 0.6, 0);
  const bladeMat = crystalMat;
  const blade1 = add(axe, new THREE.ConeGeometry(0.85, 1.7, 4), bladeMat, 0.82, 2.2, 0);
  blade1.rotation.z = -1.25; blade1.scale.set(0.32, 1, 1);
  const blade2 = add(axe, new THREE.ConeGeometry(0.85, 1.7, 4), bladeMat, -0.82, 2.2, 0);
  blade2.rotation.z = 1.25; blade2.scale.set(0.32, 1, 1);
  add(axe, new THREE.OctahedronGeometry(0.3, 0), glow, 0, 2.3, 0).scale.set(1, 1.3, 0.7);
  group.add(axe);

  // Cabeza de toro con cuernos de cristal (punto débil)
  const head = new THREE.Group();
  head.position.set(0, 5.15, -0.1);
  const skull = add(head, new THREE.SphereGeometry(0.62, 12, 9), armor, 0, 0, 0);
  skull.scale.set(1.0, 0.95, 1.15);
  skull.userData.weakspot = true;
  add(head, new THREE.BoxGeometry(0.78, 0.5, 0.6), bodyMat, 0, -0.25, -0.62);
  add(head, new THREE.BoxGeometry(0.5, 0.24, 0.14), mat(0x4a5562, { metalness: 0.8 }), 0, -0.42, -0.92);
  add(head, new THREE.TorusGeometry(0.16, 0.035, 6, 14), glow, 0, -0.46, -0.98).rotation.x = 0.2;
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(0.085, 6, 5), basic, sx * 0.32, 0.1, -0.56);
    eye.userData.weakspot = true;
    const horn = add(head, new THREE.ConeGeometry(0.24, 1.75, 7), crystalMat, sx * 0.78, 0.62, -0.02);
    horn.rotation.z = -sx * 0.95; horn.rotation.x = -0.25;
    horn.userData.weakspot = true;
    add(head, new THREE.ConeGeometry(0.12, 0.6, 5), crystalMat, sx * 0.38, 0.72, 0.24).rotation.z = -sx * 0.4;
  }
  // Melena de cristales
  for (let i = 0; i < 5; i++) {
    const c = add(head, new THREE.ConeGeometry(0.15, 0.85, 5), crystalMat, (i - 2) * 0.24, 0.05 + (i % 2) * 0.12, 0.58);
    c.rotation.x = 0.75;
  }
  group.add(head);
  heads.push(head);
}

function makeGorgona(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x2a2350, { metalness: 0.5, roughness: 0.45, emissive: 0x18103c, emissiveIntensity: 0.7 });
  const dark = mat(0x16122c, { metalness: 0.45, roughness: 0.5 });
  const tMat = mat(0x3a2d6e, { metalness: 0.4, roughness: 0.5 });
  const glow = glowMat(accent, 1.8);
  const eyeMat = basicGlow(0x8ff3ff);
  refs.bodyMat = bodyMat;

  // Cuerpo flotante con cola de serpiente enroscada
  add(group, new THREE.SphereGeometry(1.9, 14, 10), bodyMat, 0, 3.1, 0.5).scale.set(1.05, 0.8, 0.95);
  let px = 0.2, py = 2.4, pz = 0.9;
  for (let i = 0; i < 6; i++) {
    const nx = Math.sin(i * 1.15 + 0.4) * (1.4 - i * 0.16);
    const ny = py - 0.55;
    const nz = 0.9 + Math.cos(i * 1.15) * 0.9 - i * 0.1;
    rod(group, px, py, pz, nx, ny, nz, 0.52 - i * 0.06, i % 2 ? bodyMat : dark, 8, 0.44 - i * 0.055);
    px = nx; py = ny; pz = nz;
  }
  add(group, new THREE.SphereGeometry(1.5, 12, 9), bodyMat, 0, 2.5, 0.2).scale.set(1.0, 0.55, 0.9);
  for (let i = 0; i < 5; i++) {
    const a = -1.2 + i * 0.6;
    add(group, new THREE.CapsuleGeometry(0.26, 1.3, 4, 7), bodyMat, Math.sin(a) * 1.75, 3.3, -0.25 + Math.abs(a) * 0.15).rotation.z = -a * 0.5;
  }

  // Cabeza con capucha de tentáculos y un ojo cósmico gigante
  const head = new THREE.Group();
  head.position.set(0, 4.7, -0.1);
  const hood = add(head, new THREE.SphereGeometry(1.15, 14, 10), bodyMat, 0, 0, 0.15);
  hood.scale.set(1.12, 1.05, 0.95);
  // Corona de tentáculos
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r0 = 0.72, r1 = 1.7 + (i % 3) * 0.3;
    const sx = Math.cos(a), sy = Math.sin(a);
    const midX = sx * r1, midY = sy * r1, midZ = -0.2 + (i % 2) * 0.4;
    rod(head, sx * r0, sy * r0, -0.05, midX, midY, midZ, 0.15, tMat, 6, 0.1);
    const tipX = midX + Math.cos(a + 0.6) * 0.65, tipY = midY + Math.sin(a + 0.6) * 0.65 - 0.15;
    rod(head, midX, midY, midZ, tipX, tipY, midZ - 0.35, 0.09, tMat, 6, 0.03);
    add(head, new THREE.SphereGeometry(0.07, 6, 5), glow, tipX, tipY, midZ - 0.35);
  }
  // Ojo central (punto débil)
  add(head, new THREE.SphereGeometry(0.74, 14, 10), dark, 0, 0, -0.72).scale.set(1.15, 1.0, 0.55);
  const eye = add(head, new THREE.SphereGeometry(0.56, 16, 12), eyeMat, 0, 0, -0.98);
  eye.userData.weakspot = true;
  eye.scale.set(1.08, 1.0, 0.55);
  add(head, new THREE.SphereGeometry(0.2, 10, 8), basicGlow(0x0c1026), 0, 0, -1.24).scale.set(0.7, 1.25, 0.4);
  add(head, new THREE.TorusGeometry(0.68, 0.075, 6, 22), glow, 0, 0, -0.8);
  group.add(head);
  heads.push(head);

  // Manos flotantes con garras
  for (const sx of [-1, 1]) {
    add(group, new THREE.SphereGeometry(0.44, 8, 6), bodyMat, sx * 2.1, 2.9, -0.4);
    for (let k = 0; k < 3; k++) {
      add(group, new THREE.ConeGeometry(0.12, 0.65, 5), dark, sx * (1.9 + k * 0.16), 2.55, -0.72 + k * 0.12).rotation.x = 2.2;
    }
  }
}

function makeQuimera(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x2b2c36, { metalness: 0.7, roughness: 0.36, emissive: 0x1a1410, emissiveIntensity: 0.5 });
  const armor = mat(0x4a3a2a, { metalness: 0.74, roughness: 0.3 });
  const gold = mat(0x8a6a34, { metalness: 0.8, roughness: 0.28 });
  const flameMat = basicGlow(0x4fc8ff);
  const glow = glowMat(accent, 1.8);
  const orangeMat = glowMat(0xff7a2a, 2.0);
  refs.bodyMat = bodyMat;

  // Cuerpo leonino esbelto
  const torso = add(group, new THREE.SphereGeometry(1.34, 14, 10), bodyMat, 0, 2.0, 0.4);
  torso.scale.set(1.05, 0.82, 1.5);
  add(group, new THREE.BoxGeometry(1.2, 0.3, 2.5), armor, 0, 2.62, 0.35);
  add(group, new THREE.SphereGeometry(0.62, 10, 8), armor, 0, 2.4, 0.8).scale.set(1.1, 0.7, 1.0);
  // Costillar dorado
  for (let i = 0; i < 4; i++) {
    add(group, new THREE.TorusGeometry(0.62 + i * 0.02, 0.045, 5, 16, Math.PI), gold, 0, 2.12 - i * 0.06, -0.3 + i * 0.34).rotation.set(0.35, 0, Math.PI / 2);
  }
  add(group, new THREE.SphereGeometry(0.36, 10, 8), glow, 0, 2.2, -1.25).scale.set(1, 1, 0.5);

  // Cuatro patas de león con zarpas
  for (let i = 0; i < 4; i++) {
    const sx = i < 2 ? -1 : 1, z = i % 2 ? -0.9 : 1.25;
    rod(group, sx * 0.78, 1.95, z, sx * 1.08, 1.05, z - 0.18, 0.25, armor, 7, 0.2);
    rod(group, sx * 1.08, 1.05, z - 0.18, sx * 1.06, 0.24, z - 0.34, 0.16, bodyMat, 7, 0.12);
    add(group, new THREE.BoxGeometry(0.52, 0.22, 0.72), armor, sx * 1.06, 0.19, z - 0.36);
    for (let c = 0; c < 3; c++) add(group, new THREE.ConeGeometry(0.07, 0.26, 5), gold, sx * 1.06 + (c - 1) * 0.17, 0.1, z - 0.68).rotation.x = Math.PI / 2;
  }

  // Cuello y cabeza de león
  rod(group, 0, 2.35, -0.72, 0, 3.02, -1.55, 0.42, bodyMat, 8, 0.34);
  const lion = new THREE.Group();
  lion.position.set(0, 3.2, -1.75);
  const skull = add(lion, new THREE.SphereGeometry(0.66, 12, 9), armor, 0, 0, 0);
  skull.scale.set(1.0, 0.95, 1.06); skull.userData.weakspot = true;
  const snout = add(lion, new THREE.BoxGeometry(0.62, 0.4, 0.52), bodyMat, 0, -0.22, -0.52);
  snout.userData.weakspot = true;
  add(lion, new THREE.BoxGeometry(0.36, 0.12, 0.18), mat(0xd8dde4), 0, -0.3, -0.82);
  for (const sx of [-1, 1]) {
    add(lion, new THREE.SphereGeometry(0.085, 6, 5), basicGlow(0x8feaff), sx * 0.28, 0.12, -0.56).userData.weakspot = true;
    add(lion, new THREE.ConeGeometry(0.16, 0.4, 5), armor, sx * 0.34, 0.52, 0.05).rotation.z = -sx * 0.35;
    add(lion, new THREE.ConeGeometry(0.05, 0.22, 5), mat(0xe8eef5), sx * 0.18, -0.4, -0.78).rotation.x = Math.PI;
  }
  // Melena de llamas azules (halo visible de frente)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const r = 0.68 + (i % 2) * 0.14;
    const fl = add(lion, new THREE.ConeGeometry(0.22, 1.25 + (i % 3) * 0.3, 5), flameMat, Math.cos(a) * r, Math.sin(a) * r, 0.34);
    fl.rotation.z = -a + Math.PI / 2;
    fl.rotation.x = 0.35;
  }
  add(lion, new THREE.TorusGeometry(0.72, 0.06, 5, 20), glow, 0, 0, 0.4).rotation.x = 0.2;
  group.add(lion);
  heads.push(lion);

  // Cabeza de cabra en el lomo
  const goat = new THREE.Group();
  goat.position.set(0.12, 3.8, -0.05);
  const gskull = add(goat, new THREE.SphereGeometry(0.4, 10, 8), bodyMat, 0, 0, 0);
  gskull.scale.set(0.85, 1.0, 1.2); gskull.userData.weakspot = true;
  add(goat, new THREE.BoxGeometry(0.3, 0.34, 0.46), armor, 0, -0.22, -0.36).userData.weakspot = true;
  for (const sx of [-1, 1]) {
    const horn = add(goat, new THREE.ConeGeometry(0.13, 1.3, 6), mat(0x9a865e, { metalness: 0.55 }), sx * 0.26, 0.44, 0.28);
    horn.rotation.x = 1.05; horn.rotation.z = -sx * 0.32;
    add(goat, new THREE.SphereGeometry(0.06, 6, 5), glow, sx * 0.2, 0.05, -0.4);
  }
  group.add(goat);
  heads.push(goat);

  // Cola de serpiente con punta de fuego
  let tx = 0, ty = 2.2, tz = 1.85;
  for (let i = 0; i < 6; i++) {
    const nx = Math.sin(i * 0.9 + 0.6) * 0.85, ny = ty + 0.3 + i * 0.03, nz = tz + 0.46;
    rod(group, tx, ty, tz, nx, ny, nz, 0.22 - i * 0.03, i % 2 ? bodyMat : armor, 7, 0.17 - i * 0.025);
    tx = nx; ty = ny; tz = nz;
  }
  const snake = new THREE.Group();
  snake.position.set(tx, ty + 0.15, tz + 0.15);
  snake.rotation.y = Math.PI * 0.9;
  const sskull = add(snake, new THREE.SphereGeometry(0.32, 9, 7), bodyMat, 0, 0, 0);
  sskull.scale.set(0.85, 0.7, 1.35); sskull.userData.weakspot = true;
  add(snake, new THREE.BoxGeometry(0.28, 0.18, 0.58), armor, 0, 0.02, -0.4).userData.weakspot = true;
  add(snake, new THREE.BoxGeometry(0.2, 0.07, 0.5), orangeMat, 0, -0.06, -0.42);
  add(snake, new THREE.ConeGeometry(0.16, 0.8, 5), orangeMat, 0, 0.26, 0.1).rotation.x = 0.6;
  for (const sx of [-1, 1]) add(snake, new THREE.SphereGeometry(0.055, 6, 5), orangeMat, sx * 0.16, 0.08, -0.3);
  group.add(snake);
  heads.push(snake);
}

function makeLeviatan(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x256b7a, { metalness: 0.45, roughness: 0.42, emissive: 0x0b3540, emissiveIntensity: 0.6 });
  const belly = mat(0x8fb9b4, { metalness: 0.35, roughness: 0.5 });
  const finMat = mat(0x6a3a8a, { metalness: 0.35, roughness: 0.45, emissive: 0x3a1650, emissiveIntensity: 0.6 });
  const dark = mat(0x12303a, { metalness: 0.45, roughness: 0.5 });
  const glow = glowMat(accent, 1.8);
  const cyan = basicGlow(0x9ff5ff);
  refs.bodyMat = bodyMat;

  // Anillos del cuerpo enroscado emergiendo del agua
  add(group, new THREE.TorusGeometry(2.3, 0.62, 10, 28, Math.PI * 1.45), bodyMat, 0, 0.95, 0.5).rotation.x = Math.PI / 2;
  add(group, new THREE.TorusGeometry(1.7, 0.55, 10, 24, Math.PI * 1.4), bodyMat, 0.3, 1.7, 0.6).rotation.x = Math.PI / 2 + 0.12;
  add(group, new THREE.SphereGeometry(2.05, 14, 10), bodyMat, 0, 1.5, 0.6).scale.set(1.18, 0.8, 1.05);
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    add(group, new THREE.SphereGeometry(0.34, 8, 6), belly, Math.sin(a) * 1.9, 1.05, -0.45 + Math.cos(a) * 0.62).scale.set(1.1, 0.8, 0.55);
  }
  // Cuello erguido
  rod(group, 0.1, 1.8, -0.2, 0.0, 3.4, -0.75, 0.72, bodyMat, 10, 0.56);
  for (let i = 0; i < 4; i++) {
    add(group, new THREE.SphereGeometry(0.42, 8, 6), belly, 0.02, 2.05 + i * 0.34, -0.38 - i * 0.12).scale.set(1.05, 0.6, 0.5);
  }

  // Cabeza con fauces abiertas (núcleo luminoso = punto débil)
  const head = new THREE.Group();
  head.position.set(0, 4.55, -1.05);
  const skull = add(head, new THREE.SphereGeometry(0.98, 14, 10), bodyMat, 0, 0.1, 0);
  skull.scale.set(1.0, 0.85, 1.25); skull.userData.weakspot = true;
  // Mandíbula superior
  const upper = add(head, new THREE.BoxGeometry(1.0, 0.42, 1.15), bodyMat, 0, 0.22, -1.15);
  upper.userData.weakspot = true;
  // Mandíbula inferior abierta
  const jaw = add(head, new THREE.BoxGeometry(0.9, 0.3, 1.05), belly, 0, -0.8, -0.95);
  jaw.rotation.x = 0.45; jaw.userData.weakspot = true;
  // Interior y núcleo
  add(head, new THREE.SphereGeometry(0.74, 10, 8), mat(0x401820, { roughness: 0.6 }), 0, -0.25, -0.95);
  const core = add(head, new THREE.SphereGeometry(0.46, 12, 9), glow, 0, -0.25, -1.05);
  core.userData.weakspot = true;
  add(head, new THREE.TorusGeometry(0.52, 0.08, 6, 18), glow, 0, 0.08, -1.58);
  // Colmillos
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      add(head, new THREE.ConeGeometry(0.09, 0.42, 5), mat(0xf0f5f2), sx * (0.28 + k * 0.12), -0.02, -1.5 + k * 0.22).rotation.x = Math.PI;
      add(head, new THREE.ConeGeometry(0.08, 0.34, 5), mat(0xf0f5f2), sx * (0.24 + k * 0.1), -0.62 + k * 0.02, -1.36 + k * 0.2);
    }
    const eye = add(head, new THREE.SphereGeometry(0.14, 7, 5), basicGlow(0xff7a9a), sx * 0.66, 0.42, -0.68);
    eye.userData.weakspot = true;
    // Aletas laterales moradas
    const fin = add(head, new THREE.ConeGeometry(0.55, 1.7, 4), finMat, sx * 1.15, 0.15, 0.15);
    fin.rotation.z = -sx * 1.15; fin.scale.set(0.25, 1, 1.25);
  }
  // Cresta de espinas y aleta dorsal
  for (let i = 0; i < 5; i++) {
    const sp = add(head, new THREE.ConeGeometry(0.16, 0.7, 5), finMat, 0, 0.85 + (i === 2 ? 0.18 : 0), 0.55 - i * 0.3);
    sp.rotation.x = 0.65;
  }
  group.add(head);
  heads.push(head);

  // Tentáculos acuáticos alrededor
  const tMat = mat(0x2c5b6a, { metalness: 0.35, roughness: 0.5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    const r0 = 2.4, r1 = 3.6 + (i % 2) * 0.6;
    const x0 = Math.cos(a) * r0, z0 = Math.sin(a) * r0 + 0.4;
    const x1 = Math.cos(a + 0.5) * r1, z1 = Math.sin(a + 0.5) * r1 + 0.4;
    rod(group, x0, 0.95, z0, x1, 1.55 + (i % 3) * 0.35, z1, 0.22, tMat, 6, 0.15);
    rod(group, x1, 1.55 + (i % 3) * 0.35, z1, x1 + Math.cos(a + 0.9) * 0.6, 0.75, z1 + Math.sin(a + 0.9) * 0.6, 0.14, tMat, 6, 0.04);
  }
  // Aleta dorsal sobre el lomo
  for (let i = 0; i < 4; i++) {
    const f = add(group, new THREE.ConeGeometry(0.42, 1.5, 4), finMat, 0, 2.55 + i * 0.22, 0.15 + i * 0.42);
    f.rotation.x = -0.35 + i * 0.08; f.scale.set(0.28, 1, 1.3);
  }
}

function makeOuroboros(refs, color, accent) {
  const { group, heads } = refs;
  const bodyMat = mat(0x23506e, { metalness: 0.72, roughness: 0.3, emissive: 0x0a2238, emissiveIntensity: 0.7 });
  const belly = mat(0xb7a26a, { metalness: 0.55, roughness: 0.38 });
  const armor = mat(0x162838, { metalness: 0.75, roughness: 0.3 });
  const glow = glowMat(color, 1.9);
  const cyan = basicGlow(0x9ff2ff);
  refs.bodyMat = bodyMat;

  // Anillo enroscado (gira sobre su eje Z con la animación del jefe)
  const ring = new THREE.Group();
  ring.position.set(0, 3.45, 0);
  add(ring, new THREE.TorusGeometry(3.1, 0.56, 12, 48), bodyMat, 0, 0, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const plate = add(ring, new THREE.OctahedronGeometry(0.4, 0), i % 3 === 0 ? glow : (i % 2 ? armor : belly), Math.cos(a) * 3.62, Math.sin(a) * 3.62, 0);
    plate.scale.set(0.7, 1.25, 1.15); plate.rotation.z = a;
    if (i % 4 === 1) plate.userData.weakspot = true;
  }
  // Escamas ventrales
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    add(ring, new THREE.BoxGeometry(0.5, 0.22, 0.5), belly, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0).rotation.z = a + Math.PI / 2;
  }
  group.add(ring);
  refs.ring = ring;

  // Cabeza de dragón en la parte superior frontal
  const head = new THREE.Group();
  head.position.set(0, 6.55, -0.35);
  head.rotation.x = 0.28;
  const skull = add(head, new THREE.SphereGeometry(0.82, 12, 9), armor, 0, 0, 0);
  skull.scale.set(0.95, 0.85, 1.25); skull.userData.weakspot = true;
  add(head, new THREE.BoxGeometry(0.76, 0.42, 1.15), bodyMat, 0, -0.12, -1.1).userData.weakspot = true;
  add(head, new THREE.BoxGeometry(1.0, 0.26, 0.9), armor, 0, 0.28, -0.95);
  // Mandíbula inferior abierta
  const jaw = add(head, new THREE.BoxGeometry(0.68, 0.22, 1.0), armor, 0, -0.56, -1.05);
  jaw.rotation.x = 0.36; jaw.userData.weakspot = true;
  add(head, new THREE.BoxGeometry(0.5, 0.1, 0.8), glow, 0, -0.36, -1.0);
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(0.12, 7, 5), basicGlow(0xffd27a), sx * 0.36, 0.2, -0.72);
    eye.userData.weakspot = true;
    // Cuernos y aletas cian
    const horn = add(head, new THREE.ConeGeometry(0.16, 1.35, 6), armor, sx * 0.45, 0.72, 0.38);
    horn.rotation.x = 0.9; horn.rotation.z = -sx * 0.28;
    const fin = add(head, new THREE.ConeGeometry(0.5, 1.5, 4), glow, sx * 0.95, 0.3, 0.55);
    fin.rotation.z = -sx * 1.15; fin.scale.set(0.22, 1, 1.2);
    for (let k = 0; k < 3; k++) {
      add(head, new THREE.ConeGeometry(0.07, 0.34, 5), mat(0xe8f2f4), sx * (0.22 + k * 0.09), -0.26, -1.54 + k * 0.16).rotation.x = Math.PI;
      add(head, new THREE.ConeGeometry(0.06, 0.28, 5), mat(0xe8f2f4), sx * (0.18 + k * 0.08), -0.5, -1.46 + k * 0.16);
    }
  }
  // Cresta dorsal de espinas
  for (let i = 0; i < 5; i++) {
    const sp = add(head, new THREE.ConeGeometry(0.15, 0.85, 5), i % 2 ? glow : armor, 0, 0.78 + (i === 1 ? 0.15 : 0), 0.55 - i * 0.26);
    sp.rotation.x = 0.72;
  }
  group.add(head);
  heads.push(head);

  // Cola con punta de lanza (punto débil)
  const tail = new THREE.Group();
  tail.position.set(0, 0.35, -0.4);
  rod(tail, 0, 0.5, 0.2, 0, 0.0, -0.3, 0.34, bodyMat, 8, 0.12);
  const tip = add(tail, new THREE.ConeGeometry(0.32, 1.25, 6), belly, -0.5, -0.25, -1.1);
  tip.rotation.x = -1.9; tip.rotation.z = 0.9; tip.userData.weakspot = true;
  add(tail, new THREE.ConeGeometry(0.2, 0.8, 4), glow, -0.95, -0.35, -1.45).rotation.z = 0.9;
  group.add(tail);
  refs.tail = tail;
}

export function makeBoss(key, color, accent) {
  const group = new THREE.Group();
  const glowM = glowMat(color, 1.8);
  const refs = { group, heads: [], weakspots: [], glowM, bodyMat: null };
  if (key === 'cerbero') makeCerbero(refs, color, accent);
  else if (key === 'hidra') makeHidra(refs, color, accent);
  else if (key === 'minotauro') makeMinotauro(refs, color, accent);
  else if (key === 'gorgona') makeGorgona(refs, color, accent);
  else if (key === 'quimera') makeQuimera(refs, color, accent);
  else if (key === 'leviatan') makeLeviatan(refs, color, accent);
  else makeOuroboros(refs, color, accent);

  // Recolectar mallas con weakspot para el raycast
  group.traverse((o) => {
    if (o.isMesh && o.userData.weakspot) refs.weakspots.push(o);
  });
  return refs;
}
