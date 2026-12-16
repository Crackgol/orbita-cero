#!/usr/bin/env node
/**
 * Prueba e2e opcional de la interfaz 3D (index.html).
 *
 * Requiere Playwright (no está en las dependencias del proyecto):
 *   npm i -D playwright-core && npx playwright install chromium-headless-shell
 *   node scripts/e2e-3d.mjs
 *
 * Variables opcionales:
 *   BASE_URL=http://localhost:4173   (por defecto levanta el servidor solo)
 *   CHROME_PATH=/ruta/al/chrome-headless-shell
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.error('Falta playwright-core. Instálalo solo para esta prueba: npm i -D playwright-core && npx playwright install chromium-headless-shell');
  process.exit(2);
}

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = path.join(process.env.HOME || '', '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    for (const dir of readdirSync(cache)) {
      if (!dir.startsWith('chromium')) continue;
      for (const rel of [
        'chrome-headless-shell-linux64/chrome-headless-shell',
        'chrome-linux/chrome',
        'chrome-linux64/chrome',
      ]) {
        const p = path.join(cache, dir, rel);
        if (existsSync(p)) return p;
      }
    }
  }
  return undefined;
}

const PORT = 4173;
let server = null;
let baseUrl = process.env.BASE_URL;
if (!baseUrl) {
  baseUrl = `http://localhost:${PORT}`;
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));
}

const fails = [];
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) fails.push(name);
};

const browser = await chromium.launch({
  executablePath: findChrome(),
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
  await page.waitForSelector('.modal [data-action="onboard-faction"]', { timeout: 30000 });
  check('carga y muestra bienvenida', true);

  await page.click('[data-action="onboard-faction"][data-faction="cartografos"]');
  await page.click('[data-action="onboard-start"]');
  await page.waitForFunction(() => !document.querySelector('.modal'), null, { timeout: 30000 });
  const boot = await page.evaluate(() => ({ faction: window.__orbita.state.faction, tab: window.__orbita.ui.tab }));
  check('onboarding crea la partida', boot.faction === 'cartografos' && boot.tab === 'estacion');

  // Estación: mejorar Consola de Mando desde la ficha del módulo
  await page.click('#nav [data-action="nav"][data-tab="estacion"]');
  await page.click('#ui [data-action="area"][data-area="puente"]');
  await page.waitForTimeout(300);
  await page.click('#sheet [data-building="command"], #right [data-building="command"], [data-action="select-building"][data-building="command"]');
  await page.waitForSelector('[data-action="upgrade"][data-building="command"]:not([disabled])');
  await page.click('[data-action="upgrade"][data-building="command"]');
  const queued = await page.evaluate(() => {
    const s = window.__orbita.state;
    return s.events.some((e) => e.type === 'building' && e.payload.buildingId === 'command');
  });
  check('mejora de edificio encolada', queued);

  // Forzar fin del evento para no esperar la cuenta atrás real
  await page.evaluate(() => {
    for (const e of window.__orbita.state.events) e.finishAt = Date.now() - 10;
  });
  await page.waitForFunction(() => window.__orbita.state.buildings.command.level === 2, null, { timeout: 15000 });
  check('evento de construcción se resuelve', true);

  // Mapa: reclamar un sector vecino descubierto
  await page.click('#nav [data-action="nav"][data-tab="mapa"]');
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => {
    const s = window.__orbita.state;
    const label = [...document.querySelectorAll('.m-label')].find((el) => {
      const node = s.sectors[el.dataset.node];
      return node && node.discovered && node.owner === 'neutral';
    });
    return label?.dataset.node || null;
  });
  check('hay sector neutral descubierto', !!target, target || '');
  if (target) {
    await page.click(`.m-label[data-node="${target}"]`);
    await page.waitForSelector('[data-action="claim-sector"]:not([disabled])', { timeout: 5000 });
    await page.click('[data-action="claim-sector"]');
    await page.waitForTimeout(300);
    const claimed = await page.evaluate((id) => {
      const sec = window.__orbita.state.sectors[id];
      return { owner: sec.owner, route: sec.route };
    }, target);
    check('sector reclamado', claimed.owner === 'player', JSON.stringify(claimed));
  }

  // Hangar: construir el Astillero (nivel 1) para poder fabricar naves
  await page.click('#nav [data-action="nav"][data-tab="estacion"]');
  await page.click('#ui [data-action="area"][data-area="hangar"]');
  await page.waitForTimeout(300);
  await page.click('.mod-row[data-action="select-building"][data-building="shipyard"]');
  await page.waitForSelector('[data-action="upgrade"][data-building="shipyard"]:not([disabled])', { timeout: 5000 });
  await page.click('[data-action="upgrade"][data-building="shipyard"]');
  await page.evaluate(() => {
    for (const e of window.__orbita.state.events) e.finishAt = Date.now() - 10;
  });
  await page.waitForFunction(() => window.__orbita.state.buildings.shipyard.level >= 1, null, { timeout: 15000 });
  check('astillero construido', true);

  // Flota: construir un caza en el Astillero
  await page.click('#nav [data-action="nav"][data-tab="flota"]');
  await page.click('[data-action="fleet-subtab"][data-subtab="astillero"]');
  await page.waitForSelector('[data-action="build-ship"][data-ship="caza"]:not([disabled])', { timeout: 5000 });
  const before = await page.evaluate(() => window.__orbita.state.fleet.caza || 0);
  await page.click('[data-action="build-ship"][data-ship="caza"]');
  await page.waitForTimeout(300);
  const built = await page.evaluate(() => window.__orbita.state.events.some((e) => e.type === 'ship'));
  check('nave encolada en astillero', built);

  // Más: viaje temporal para resolver la cola
  await page.click('#nav [data-action="nav"][data-tab="mas"]');
  await page.waitForSelector('[data-action="time-warp"][data-hours="1"]');
  await page.click('[data-action="time-warp"][data-hours="1"]');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ caza: window.__orbita.state.fleet.caza || 0, tab: window.__orbita.ui.tab }));
  check('viaje temporal completa la nave', after.caza > before, `antes ${before} → después ${after.caza}`);

  // Vista general y ciclos de pestañas sin errores
  await page.click('#nav [data-action="nav"][data-tab="estacion"]');
  await page.waitForTimeout(300);
  for (const tab of ['mapa', 'flota', 'registro', 'mas', 'estacion']) {
    await page.click(`#nav [data-action="nav"][data-tab="${tab}"]`);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(600);
  const mode = await page.evaluate(() => document.body.dataset.tab);
  check('navegación por pestañas', mode === 'estacion');
  check('sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  if (server) server.kill();
}

if (fails.length) {
  console.error(`\n${fails.length} comprobación(es) fallidas: ${fails.join(', ')}`);
  process.exit(1);
}
console.log('\nE2E 3D correcto.');
