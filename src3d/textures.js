/**
 * Texturas procedurales (canvas) para la estación 3D de Órbita Cero.
 * Todo se genera en tiempo de carga, sin imágenes externas.
 */
import * as THREE from 'three';
import { mulberry32, hashString } from '../src/core/rng.js';

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(c, { repeat = [1, 1], srgb = true, filter = true } = {}) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (filter) {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function repeatTex(tex, rx, ry) {
  const t = tex.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

function rand(seed) {
  return mulberry32(hashString(seed));
}

/* ------------------------------------------------------------------ */
/* Paneles metálicos y suelos                                          */
/* ------------------------------------------------------------------ */

function drawPanel(c, { base, seam, accent, worn }, seed) {
  const x = c.getContext('2d');
  const r = rand(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);

  // Sub-paneles con ligeras variaciones de tono
  const cols = 4;
  const rows = 4;
  const pw = 512 / cols;
  const ph = 512 / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const v = (r() - 0.5) * 16;
      x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
      x.fillRect(i * pw, j * ph, pw, ph);
      // Bisel interior
      x.strokeStyle = 'rgba(255,255,255,0.09)';
      x.lineWidth = 2;
      x.strokeRect(i * pw + 4, j * ph + 4, pw - 8, ph - 8);
      x.strokeStyle = seam;
      x.lineWidth = 3;
      x.strokeRect(i * pw + 1, j * ph + 1, pw - 2, ph - 2);
      // Tornillos
      x.fillStyle = 'rgba(10,14,18,0.5)';
      for (const [dx, dy] of [
        [10, 10],
        [pw - 10, 10],
        [10, ph - 10],
        [pw - 10, ph - 10],
      ]) {
        x.beginPath();
        x.arc(i * pw + dx, j * ph + dy, 2.2, 0, Math.PI * 2);
        x.fill();
      }
    }
  }

  // Franjas de acento
  x.fillStyle = accent;
  x.globalAlpha = 0.85;
  x.fillRect(0, 2 * ph - 5, 512, 6);
  x.fillRect(pw * 1.5, 0, 5, ph * 2 - 5);
  x.globalAlpha = 1;

  // Rejilla de ventilación
  x.fillStyle = seam;
  x.fillRect(pw * 2 + 18, ph * 2 + 20, pw - 36, 8);
  for (let k = 1; k < 5; k++) x.fillRect(pw * 2 + 18, ph * 2 + 20 + k * 9, pw - 36, 4);

  // Desgaste sutil
  x.globalAlpha = 0.07;
  for (let k = 0; k < 70; k++) {
    x.fillStyle = worn;
    x.fillRect(r() * 512, r() * 512, 10 + r() * 60, 1 + r() * 2);
  }
  x.globalAlpha = 1;
}

export function panelTex(kind = 'light') {
  const key = `panel:${kind}`;
  if (cache.has(key)) return cache.get(key);
  const presets = {
    light: { base: '#c9d4d6', seam: '#6f7f86', accent: '#e7b23c', worn: '#24343a' },
    cool: { base: '#b9c9d6', seam: '#5e7280', accent: '#3fc1d4', worn: '#1c2c3a' },
    dark: { base: '#323b45', seam: '#151a20', accent: '#e8a53a', worn: '#0c1014' },
    red: { base: '#3b3034', seam: '#161216', accent: '#ff4b3a', worn: '#0c0a0c' },
    green: { base: '#b9c9bb', seam: '#5f7468', accent: '#4bbd8c', worn: '#1c2c24' },
    white: { base: '#d9e0dd', seam: '#7f8d8e', accent: '#f0b23a', worn: '#222c2f' },
  };
  const c = canvas(512, 512);
  drawPanel(c, presets[kind] || presets.light, `panel-${kind}`);
  const t = finish(c);
  cache.set(key, t);
  return t;
}

function drawFloor(c, { base, seam, alt, accent, moss }, seed) {
  const x = c.getContext('2d');
  const r = rand(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  const n = 4;
  const s = 512 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if ((i + j) % 2 === 0) {
        x.fillStyle = alt;
        x.fillRect(i * s, j * s, s, s);
      }
      x.strokeStyle = seam;
      x.lineWidth = 5;
      x.strokeRect(i * s + 2, j * s + 2, s - 4, s - 4);
      x.strokeStyle = 'rgba(255,255,255,0.06)';
      x.lineWidth = 1.5;
      x.strokeRect(i * s + 8, j * s + 8, s - 16, s - 16);
      // remaches esquinas
      x.fillStyle = 'rgba(0,0,0,0.35)';
      for (const [dx, dy] of [
        [16, 16],
        [s - 16, 16],
        [16, s - 16],
        [s - 16, s - 16],
      ]) {
        x.beginPath();
        x.arc(i * s + dx, j * s + dy, 3, 0, Math.PI * 2);
        x.fill();
      }
    }
  }
  if (accent) {
    x.fillStyle = accent;
    x.globalAlpha = 0.55;
    x.fillRect(0, 0, 512, 4);
    x.globalAlpha = 1;
  }
  if (moss) {
    x.globalAlpha = 0.28;
    for (let k = 0; k < 46; k++) {
      x.fillStyle = k % 2 ? '#3f7c45' : '#2d5c3a';
      x.beginPath();
      x.ellipse(r() * 512, r() * 512, 8 + r() * 28, 5 + r() * 14, r() * 3, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  // manchas y arañazos
  x.globalAlpha = 0.08;
  for (let k = 0; k < 80; k++) {
    x.fillStyle = r() > 0.5 ? '#000' : '#fff';
    x.fillRect(r() * 512, r() * 512, 8 + r() * 46, 1 + r() * 2);
  }
  x.globalAlpha = 1;
}

export function floorTex(kind = 'bridge') {
  const key = `floor:${kind}`;
  if (cache.has(key)) return cache.get(key);
  const presets = {
    bridge: { base: '#1d2d3e', seam: '#0a121c', alt: '#263b50', accent: '#59d6e8' },
    corridor: { base: '#22262b', seam: '#0b0d10', alt: '#2a3037', accent: '#ff5a3c' },
    hangar: { base: '#2b323a', seam: '#0f1317', alt: '#353e47', accent: '#e8a53a' },
    greenhouse: { base: '#4d564c', seam: '#262d26', alt: '#5c6757', moss: true, accent: '#4bbd8c' },
  };
  const c = canvas(512, 512);
  drawFloor(c, presets[kind] || presets.bridge, `floor-${kind}`);
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function hazardTex(a = '#f0b429', b = '#15181c') {
  const key = `hazard:${a}:${b}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  x.fillStyle = b;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = a;
  for (let i = -128; i < 256; i += 44) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 22, 0);
    x.lineTo(i + 22 + 128, 128);
    x.lineTo(i + 128, 128);
    x.closePath();
    x.fill();
  }
  x.globalAlpha = 0.12;
  x.fillStyle = '#000';
  const r = rand(`${a}-${b}`);
  for (let i = 0; i < 40; i++) x.fillRect(r() * 128, r() * 128, 6, 2);
  const t = finish(c);
  cache.set(key, t);
  return t;
}

export function grateTex() {
  const key = 'grate';
  if (cache.has(key)) return cache.get(key);
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  x.fillStyle = '#171d23';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      x.fillStyle = '#0a0d11';
      x.fillRect(i * 32 + 6, j * 32 + 6, 20, 20);
      x.strokeStyle = 'rgba(150,170,190,0.25)';
      x.lineWidth = 2;
      x.strokeRect(i * 32 + 6, j * 32 + 6, 20, 20);
    }
  }
  const t = finish(c);
  cache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ */
/* Pantallas                                                           */
/* ------------------------------------------------------------------ */

function grid(x, w, h, color) {
  x.strokeStyle = color;
  x.lineWidth = 1;
  x.globalAlpha = 0.25;
  for (let i = 0; i < w; i += 16) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, h);
    x.stroke();
  }
  for (let j = 0; j < h; j += 16) {
    x.beginPath();
    x.moveTo(0, j);
    x.lineTo(w, j);
    x.stroke();
  }
  x.globalAlpha = 1;
}

export function screenTex(kind = 'graph', color = '#4fd8ff') {
  const key = `screen:${kind}:${color}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 160);
  const x = c.getContext('2d');
  const r = rand(`screen-${kind}-${color}`);
  x.fillStyle = '#03101a';
  x.fillRect(0, 0, 256, 160);
  grid(x, 256, 160, color);
  x.fillStyle = color;
  x.strokeStyle = color;
  x.lineWidth = 2;
  x.font = 'bold 13px monospace';
  x.shadowColor = color;
  x.shadowBlur = 8;

  if (kind === 'graph') {
    x.fillText('TELEMETRÍA', 12, 20);
    for (let i = 0; i < 5; i++) {
      x.fillStyle = color;
      x.globalAlpha = 0.75;
      x.fillRect(16 + i * 26, 130 - (18 + r() * 78), 16, 18 + r() * 78);
      x.globalAlpha = 1;
    }
    x.beginPath();
    x.moveTo(160, 120);
    for (let i = 1; i <= 8; i++) x.lineTo(160 + i * 11, 60 + Math.sin(i * 1.3) * 28 + (r() - 0.5) * 14);
    x.stroke();
  } else if (kind === 'radar') {
    x.fillText('ESCANEO ORBITAL', 12, 20);
    x.beginPath();
    x.arc(128, 92, 54, 0, Math.PI * 2);
    x.globalAlpha = 0.7;
    x.stroke();
    x.beginPath();
    x.arc(128, 92, 30, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.moveTo(128, 92);
    x.lineTo(128 + Math.cos(-0.6) * 54, 92 + Math.sin(-0.6) * 54);
    x.stroke();
    x.globalAlpha = 1;
    for (const [dx, dy] of [
      [-22, -12],
      [18, -28],
      [30, 20],
      [-32, 26],
    ]) {
      x.fillStyle = '#ffd166';
      x.beginPath();
      x.arc(128 + dx, 92 + dy, 3, 0, Math.PI * 2);
      x.fill();
    }
  } else if (kind === 'wave') {
    x.fillText('COMUNICACIONES', 12, 20);
    x.beginPath();
    for (let i = 0; i <= 232; i += 4) {
      const y = 92 + Math.sin(i * 0.09) * 22 * Math.sin(i * 0.021) + (r() - 0.5) * 5;
      if (i === 0) x.moveTo(12 + i, y);
      else x.lineTo(12 + i, y);
    }
    x.stroke();
    x.fillStyle = color;
    x.globalAlpha = 0.6;
    x.fillRect(12, 132, 90, 6);
    x.fillRect(12, 144, 150, 6);
  } else if (kind === 'dna') {
    x.fillText('SECUENCIA GENÓMICA', 12, 20);
    for (let i = 0; i < 2; i++) {
      x.beginPath();
      for (let k = 0; k <= 40; k++) {
        const px = 16 + k * 5.5;
        const py = 88 + Math.sin(k * 0.5 + i * Math.PI) * 32;
        if (k === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.stroke();
    }
    x.globalAlpha = 0.7;
    for (let k = 0; k < 18; k++) {
      const px = 20 + k * 12;
      const a = Math.sin(k * 0.55) * 32;
      x.beginPath();
      x.moveTo(px, 88 + a);
      x.lineTo(px, 88 - a);
      x.stroke();
    }
  } else if (kind === 'map') {
    x.fillText('CARTA ESTELAR', 12, 20);
    for (let k = 0; k < 16; k++) {
      const px = 30 + r() * 200;
      const py = 40 + r() * 100;
      x.beginPath();
      x.arc(px, py, 2 + r() * 2, 0, Math.PI * 2);
      x.fill();
      if (k > 0 && k < 8) {
        x.globalAlpha = 0.35;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(30 + r() * 200, 40 + r() * 100);
        x.stroke();
        x.globalAlpha = 1;
      }
    }
  } else if (kind === 'alert') {
    x.fillStyle = '#ff5a4a';
    x.fillText('ALERTA DE SISTEMA', 12, 20);
    x.strokeStyle = '#ff5a4a';
    x.globalAlpha = 0.9;
    for (let k = 0; k < 4; k++) {
      x.strokeRect(20 + k * 54, 50, 42, 42);
    }
    x.beginPath();
    x.moveTo(128, 118);
    x.lineTo(150, 146);
    x.lineTo(106, 146);
    x.closePath();
    x.stroke();
    x.fillStyle = '#ffb199';
    x.fillRect(20, 120, 70, 6);
  } else if (kind === 'cargo') {
    x.fillStyle = '#ffb347';
    x.fillText('CONTROL DE CARGA', 12, 20);
    for (let k = 0; k < 3; k++) {
      x.strokeStyle = '#ffb347';
      x.strokeRect(16, 36 + k * 34, 224, 24);
      x.fillStyle = '#ffb347';
      x.globalAlpha = 0.55;
      x.fillRect(20, 40 + k * 34, 60 + r() * 110, 16);
      x.globalAlpha = 1;
    }
  } else {
    x.fillText('ÓRBITA CERO · SISTEMA', 12, 20);
    for (let k = 0; k < 6; k++) {
      x.globalAlpha = 0.55;
      x.fillRect(14, 36 + k * 18, 60 + r() * 160, 8);
    }
    x.globalAlpha = 1;
  }
  x.shadowBlur = 0;
  x.strokeStyle = color;
  x.globalAlpha = 0.35;
  for (let j = 0; j < 160; j += 4) {
    x.beginPath();
    x.moveTo(0, j);
    x.lineTo(256, j);
    x.stroke();
  }
  x.globalAlpha = 1;
  const t = finish(c, { repeat: [1, 1] });
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ */
/* Tierra, estrellas, cajas y rótulos                                  */
/* ------------------------------------------------------------------ */

export function earthTex() {
  const key = 'earth';
  if (cache.has(key)) return cache.get(key);
  const c = canvas(1024, 512);
  const x = c.getContext('2d');
  const r = rand('earth-v1');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#bfe4ff');
  g.addColorStop(0.12, '#2f7ad6');
  g.addColorStop(0.5, '#1550a8');
  g.addColorStop(0.88, '#0d3c86');
  g.addColorStop(1, '#dfefff');
  x.fillStyle = g;
  x.fillRect(0, 0, 1024, 512);

  // Continentes estilizados
  const land = ['#3f8f5a', '#6faa5a', '#b39a64', '#2f7a52', '#95a86a'];
  for (let k = 0; k < 90; k++) {
    const cx = r() * 1024;
    const cy = 70 + r() * 360;
    const size = 16 + r() * 64;
    x.fillStyle = land[Math.floor(r() * land.length)];
    x.globalAlpha = 0.82;
    for (let p = 0; p < 5; p++) {
      x.beginPath();
      x.ellipse(
        cx + (r() - 0.5) * size * 2.2,
        cy + (r() - 0.5) * size * 1.3,
        size * (0.3 + r() * 0.7),
        size * (0.2 + r() * 0.5),
        r() * Math.PI,
        0,
        Math.PI * 2,
      );
      x.fill();
    }
  }
  x.globalAlpha = 1;

  // Nubes
  x.globalAlpha = 0.5;
  x.fillStyle = '#ffffff';
  for (let k = 0; k < 130; k++) {
    const cx = r() * 1024;
    const cy = 30 + r() * 452;
    const s = 10 + r() * 46;
    x.beginPath();
    x.ellipse(cx, cy, s * 1.8, s * 0.42, (r() - 0.5) * 0.8, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 0.25;
  for (let k = 0; k < 40; k++) {
    x.strokeStyle = '#ffffff';
    x.lineWidth = 3 + r() * 7;
    x.beginPath();
    const cx = r() * 1024;
    const cy = 100 + r() * 300;
    x.moveTo(cx, cy);
    x.bezierCurveTo(cx + 70, cy - 30, cx + 130, cy + 30, cx + 200, cy);
    x.stroke();
  }
  x.globalAlpha = 1;
  const t = finish(c);
  t.wrapS = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

export function crateTex(base = '#2f6f7a', accent = '#f0b23a', label = 'OC-07', seed = 'crate') {
  const key = `crate:${base}:${accent}:${label}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rand(seed + label);
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  // marco
  x.strokeStyle = 'rgba(0,0,0,0.4)';
  x.lineWidth = 10;
  x.strokeRect(5, 5, 246, 246);
  x.strokeStyle = 'rgba(255,255,255,0.16)';
  x.lineWidth = 3;
  x.strokeRect(18, 18, 220, 220);
  // costillas verticales
  x.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 5; i++) x.fillRect(i * 51 - 4, 22, 8, 212);
  // franja de acento
  x.fillStyle = accent;
  x.fillRect(24, 150, 208, 16);
  // etiqueta
  x.fillStyle = 'rgba(6,12,18,0.82)';
  x.fillRect(34, 60, 120, 58);
  x.fillStyle = '#f4f8fb';
  x.font = 'bold 30px monospace';
  x.fillText(label, 44, 98);
  x.font = 'bold 11px monospace';
  x.fillStyle = accent;
  x.fillText('ÓRBITA CERO', 122, 134);
  // códigos de barras
  x.fillStyle = 'rgba(255,255,255,0.7)';
  for (let k = 0; k < 26; k++) {
    x.globalAlpha = 0.5 + r() * 0.5;
    x.fillRect(40 + k * 6, 184, 2 + Math.floor(r() * 3), 32);
  }
  x.globalAlpha = 1;
  // esquinas metálicas
  x.fillStyle = '#1a2026';
  for (const [px, py] of [
    [0, 0],
    [224, 0],
    [0, 224],
    [224, 224],
  ]) {
    x.fillRect(px, py, 32, 32);
    x.fillStyle = '#f0b23a';
    x.fillRect(px + 10, py + 10, 12, 12);
    x.fillStyle = '#1a2026';
  }
  const t = finish(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}

export function signTex(text, { color = '#eaf4ff', bg = 'rgba(6,12,22,0.85)', accent = '#f0b23a', size = 54, width = 640, height = 128 } = {}) {
  const key = `sign:${text}:${color}:${accent}:${width}x${height}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(width, height);
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, width, height);
  x.strokeStyle = accent;
  x.lineWidth = 5;
  x.strokeRect(8, 8, width - 16, height - 16);
  x.fillStyle = accent;
  x.fillRect(8, 8, 18, height - 16);
  x.fillStyle = color;
  x.font = `800 ${size}px "Orbitron", "Arial Black", sans-serif`;
  x.textBaseline = 'middle';
  x.fillText(text, 44, height / 2 + 2);
  const t = finish(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}

/** Panel de rejilla luminosa/escudo de energía (shader animado). */
export function forceFieldMaterial(color = 0x56d6ff) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float line = smoothstep(0.42, 0.5, abs(fract(vUv.y * 26.0 - uTime * 0.55) - 0.5));
        float sweep = smoothstep(0.07, 0.0, abs(fract(vUv.y - uTime * 0.12) - 0.5));
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        float glow = (0.12 + line * 0.55 + sweep * 1.4) * edge;
        gl_FragColor = vec4(uColor * glow, glow * 0.85);
      }
    `,
  });
}

/** Capa de nubes con transparencia para el planeta. */
export function cloudTex() {
  const key = 'clouds';
  if (cache.has(key)) return cache.get(key);
  const c = canvas(1024, 512);
  const x = c.getContext('2d');
  const r = rand('clouds-v1');
  x.clearRect(0, 0, 1024, 512);
  for (let k = 0; k < 190; k++) {
    const cx = r() * 1024;
    const cy = 20 + r() * 472;
    const s = 18 + r() * 60;
    x.globalAlpha = 0.16 + r() * 0.36;
    x.fillStyle = '#ffffff';
    for (let p = 0; p < 4; p++) {
      x.beginPath();
      x.ellipse(cx + (r() - 0.5) * s * 2.6, cy + (r() - 0.5) * s * 0.9, s * (0.4 + r() * 0.7), s * (0.14 + r() * 0.26), (r() - 0.5) * 0.7, 0, Math.PI * 2);
      x.fill();
    }
  }
  // Remolinos
  x.globalAlpha = 0.22;
  x.lineWidth = 5;
  for (let k = 0; k < 22; k++) {
    x.strokeStyle = '#ffffff';
    const cx = r() * 1024;
    const cy = 80 + r() * 350;
    x.beginPath();
    x.moveTo(cx, cy);
    x.bezierCurveTo(cx + 80, cy - 34, cx + 150, cy + 26, cx + 230, cy - 8);
    x.stroke();
  }
  x.globalAlpha = 1;
  const t = finish(c);
  cache.set(key, t);
  return t;
}

/** Degradado vertical para haces de luz holográficos. */
export function beamTex(color = '#59d6e8') {
  const key = `beam:${color}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(32, 128);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.65, color);
  g.addColorStop(1, color);
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** Mancha de nebulosa suave para fondos espaciales. */
export function nebulaTex(color = '#7b5cff', seed = 'a') {
  const key = `nebula:${color}:${seed}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rand(`nebula-${seed}`);
  x.clearRect(0, 0, 256, 256);
  for (let k = 0; k < 26; k++) {
    const cx = 128 + (r() - 0.5) * 120;
    const cy = 128 + (r() - 0.5) * 120;
    const rad = 26 + r() * 70;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.05 + r() * 0.08;
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

export function dotSprite(color = '#ffffff', size = 64) {
  const key = `dot:${color}:${size}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(size, size);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** Mesa táctica del mapa estelar: retícula, círculos radar y marcas cardinales. */
export function mapFloorTex() {
  const key = 'mapFloor';
  if (cache.has(key)) return cache.get(key);
  const c = canvas(1536, 1536);
  const x = c.getContext('2d');
  const S = 1536;
  const cx = S / 2;
  const cy = S / 2;
  x.clearRect(0, 0, S, S);
  // halo central
  const halo = x.createRadialGradient(cx, cy, 0, cx, cy, S * 0.5);
  halo.addColorStop(0, 'rgba(60,140,220,0.16)');
  halo.addColorStop(0.5, 'rgba(30,80,150,0.07)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = halo;
  x.fillRect(0, 0, S, S);
  // retícula
  x.strokeStyle = 'rgba(110,180,255,0.09)';
  x.lineWidth = 2;
  const step = S / 24;
  for (let i = 0; i <= 24; i++) {
    x.beginPath();
    x.moveTo(i * step, 0);
    x.lineTo(i * step, S);
    x.stroke();
    x.beginPath();
    x.moveTo(0, i * step);
    x.lineTo(S, i * step);
    x.stroke();
  }
  // círculos concéntricos
  for (let k = 1; k <= 5; k++) {
    const r = (S * 0.5 * k) / 5.4;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.strokeStyle = k === 2 ? 'rgba(120,220,255,0.26)' : 'rgba(110,180,255,0.16)';
    x.lineWidth = k === 2 ? 4 : 2.5;
    if (k % 2 === 1) x.setLineDash([18, 16]);
    else x.setLineDash([]);
    x.stroke();
  }
  x.setLineDash([]);
  // marcas de graduación en el círculo exterior
  x.strokeStyle = 'rgba(140,210,255,0.3)';
  x.lineWidth = 3;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r1 = S * 0.455;
    const r2 = S * 0.455 + (i % 6 === 0 ? 26 : 12);
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    x.stroke();
  }
  // línea de barrido
  const sweep = x.createLinearGradient(cx, cy, cx + S * 0.46, cy - S * 0.1);
  sweep.addColorStop(0, 'rgba(90,230,255,0.16)');
  sweep.addColorStop(1, 'rgba(90,230,255,0)');
  x.strokeStyle = sweep;
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(cx, cy);
  x.lineTo(cx + S * 0.46, cy - S * 0.1);
  x.stroke();
  // marcas cardinales
  x.fillStyle = 'rgba(150,215,255,0.5)';
  x.font = '700 34px "Orbitron", Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('N', cx, 44);
  x.fillText('S', cx, S - 44);
  x.fillText('E', S - 44, cy);
  x.fillText('O', 44, cy);
  x.font = '600 20px "Rajdhani", Arial, sans-serif';
  x.fillStyle = 'rgba(140,200,250,0.38)';
  x.fillText('FRANJA CERO · SECTOR 07', cx, S - 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
