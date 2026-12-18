#!/usr/bin/env node
/**
 * Prueba e2e opcional de VÓRTICE-7 (vortice.html).
 *
 * Requiere Playwright (no está en las dependencias del proyecto):
 *   npm i -D playwright-core && npx playwright install chromium-headless-shell
 *   node scripts/e2e-vortice.mjs
 *
 * Variables opcionales:
 *   BASE_URL=http://localhost:4173   (por defecto levanta el servidor solo)
 *   CHROME_PATH=/ruta/al/chrome-headless-shell
 *   SHOTS_DIR=/ruta/para/capturas    (si se define, guarda capturas PNG)
 *   E2E_VIEWPORT=1280x800            (por defecto 960x600)
 *
 * Nota: en Chromium headless con SwiftShader (sin GPU) el juego avanza a pocos FPS,
 * por lo que la prueba espera por tiempo de juego (state.time) y puede tardar varios
 * minutos. En un navegador con GPU termina en menos de un minuto.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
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

const PORT = Number(process.env.PORT || 4173);
let server = null;
let baseUrl = process.env.BASE_URL;
if (!baseUrl) {
  baseUrl = `http://localhost:${PORT}`;
  server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));
}

const [vw, vh] = (process.env.E2E_VIEWPORT || '960x600').split('x').map(Number);
const shotsDir = process.env.SHOTS_DIR || null;
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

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
  const page = await browser.newPage({ viewport: { width: vw || 960, height: vh || 600 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('CONSOLE: ' + m.text());
  });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // En modo rápido se omite el render WebGL durante las esperas: la lógica del juego
  // sigue corriendo en requestAnimationFrame y la prueba no depende de la GPU.
  const setFast = (on) => page.evaluate((on) => {
    const c = window.__vortice?.stage?.composer;
    if (!c) return;
    if (on) c.render = () => {}; else delete c.render;
  }, on);
  const shot = async (name) => {
    if (!shotsDir) return;
    await setFast(false);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shotsDir, `${name}.png`) });
    await setFast(true);
  };
  // Con el render desactivado nadie actualiza las matrices del mundo: se fuerza antes de disparar.
  const updateWorld = () => page.evaluate(() => window.__vortice.stage.scene.updateMatrixWorld(true));
  const gt = () => page.evaluate(() => window.__vortice.state?.time ?? 0);
  async function gwait(sec, timeout = 240000) {
    const t0 = await gt();
    const start = Date.now();
    while (Date.now() - start < timeout) {
      await page.waitForTimeout(100);
      if ((await gt()) - t0 >= sec) return;
    }
    throw new Error(`Tiempo de juego agotado esperando ${sec}s`);
  }
  async function waitFor(fn, label, timeout = 240000, arg) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await ev(fn, arg)) return true;
      await page.waitForTimeout(120);
    }
    throw new Error(`Tiempo agotado esperando: ${label}`);
  }
  const fireFor = async (sec) => {
    await updateWorld();
    await ev(() => document.getElementById('scene').dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true })));
    await gwait(sec);
    await ev(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  };

  await page.goto(`${baseUrl}/vortice.html`, { waitUntil: 'load' });
  await page.waitForSelector('[data-act="start"]');
  check('carga la pantalla de título', true);

  // Ayuda
  await page.locator('[data-act="help"]').click();
  await page.waitForSelector('#overlay[data-kind="help"]');
  await page.locator('[data-act="back"]').click();
  await page.waitForSelector('#overlay[data-kind="start"]');

  // Empezar partida
  await page.locator('[data-act="start"]').click();
  await waitFor(() => window.__vortice.mode === 'play' && window.__vortice.state.time > 0.1, 'inicio de partida');
  await setFast(true);
  const start = await ev(() => ({ floor: window.__vortice.state.floor, hp: window.__vortice.state.player.hp, objs: window.__vortice.entities.objects.length }));
  check('empieza en el piso 1 con objetos de misión', start.floor === 1 && start.hp === 200 && start.objs >= 3, JSON.stringify(start));
  await gwait(1.2);
  await shot('01-play');

  // Movimiento con W
  const p0 = await ev(() => [window.__vortice.player.pos.x, window.__vortice.player.pos.z]);
  await page.keyboard.down('w');
  await gwait(0.9);
  await page.keyboard.up('w');
  const p1 = await ev(() => [window.__vortice.player.pos.x, window.__vortice.player.pos.z]);
  check('W mueve al jugador hacia delante', p1[1] < p0[1] - 2, `dz=${(p1[1] - p0[1]).toFixed(2)}`);

  // Disparo y recarga
  await fireFor(0.9);
  const fire = await ev(() => ({ shots: window.__vortice.state.stats.shots, mag: window.__vortice.state.player.weapon.ammoMag }));
  check('disparar consume munición', fire.shots >= 2 && fire.mag < 30 && fire.mag > 0, JSON.stringify(fire));
  await shot('02-shooting');

  await page.keyboard.press('r');
  await waitFor(() => window.__vortice.state.player.weapon.ammoMag === 30 && window.__vortice.state.stats.reloads >= 1, 'recarga');
  const rel = await ev(() => ({ reserve: window.__vortice.state.player.weapon.reserve, reloads: window.__vortice.state.stats.reloads }));
  check('R recarga la pistola (cargador de 30)', rel.reloads >= 1 && rel.reserve < 90, JSON.stringify(rel));

  // Colmena: al destruirla salen 10 arañas
  const hive = await ev(() => {
    const v = window.__vortice;
    const nest = v.entities.objects.find((o) => o.type === 'nest' && o.alive);
    if (!nest) return null;
    const px = nest.x, pz = nest.z + 7;
    v.player.pos.set(px, 0, pz);
    const dx = nest.x - px, dz = nest.z - pz;
    v.player.yaw = Math.atan2(-dx, -dz);
    v.player.pitch = Math.atan2(1.25 - 1.62, Math.hypot(dx, dz));
    nest.hp = 4;
    return { id: nest.id, before: v.entities.enemies.filter((e) => e.kind === 'spider').length };
  });
  if (hive) {
    await updateWorld();
    await fireFor(0.35);
    await waitFor((h) => {
      const v = window.__vortice;
      return !v.entities.objects.some((o) => o.id === h.id && o.alive) && v.entities.enemies.filter((e) => e.kind === 'spider').length >= h.before + 10;
    }, 'estallido de colmena con 10 arañas', 240000, hive);
    const burst = await ev(() => window.__vortice.entities.enemies.filter((e) => e.kind === 'spider' && !e.dead).length);
    check('destruir una colmena libera 10 arañas', burst >= 10, `arañas=${burst}`);
  } else {
    check('hay colmenas destructibles en el piso', false, 'no se encontró ninguna colmena');
  }

  // Objetivos principales: mantener E
  let objectives = 0;
  for (let k = 0; k < 4; k++) {
    const info = await ev(() => {
      const v = window.__vortice;
      if (v.state.mission.main.done) return null;
      const o = v.entities.objects.find((o) => o.kind === 'main' && !o.done);
      if (!o) return null;
      v.player.pos.set(o.x, 0, o.z + 2.0);
      v.player.yaw = 0; v.player.pitch = 0;
      return { id: o.id, prog: v.state.mission.main.progress };
    });
    if (!info) break;
    await gwait(0.15);
    await page.keyboard.down('e');
    const t0 = Date.now();
    while (Date.now() - t0 < 180000) {
      await page.waitForTimeout(150);
      if ((await ev(() => window.__vortice.state.mission.main.progress)) > info.prog) break;
    }
    await page.keyboard.up('e');
    await gwait(0.25);
    objectives += 1;
  }
  const mission = await ev(() => ({ main: window.__vortice.state.mission.main.done, arena: window.__vortice.state.arenaOpen, elevator: window.__vortice.state.elevatorActive }));
  check('completar la misión principal abre la arena', objectives >= 3 && mission.main && mission.arena, JSON.stringify(mission));
  await shot('03-mission-done');

  // Compuerta -> jefe
  await ev(() => { const v = window.__vortice; v.player.pos.set(0, 0, -v.world.radius * 0.62 + 2.0); v.player.yaw = 0; });
  await gwait(0.15);
  await page.keyboard.down('e');
  await waitFor(() => !!window.__vortice.entities.boss, 'aparición del jefe');
  await page.keyboard.up('e');
  await gwait(1.5);
  check('la compuerta inicia el combate contra el jefe', await ev(() => window.__vortice.state.bossFight && !!window.__vortice.entities.boss));
  await shot('04-boss');

  // Debilitar y disparar al jefe
  for (let i = 0; i < 16; i++) {
    const alive = await ev((i) => {
      const v = window.__vortice;
      const b = v.entities.boss;
      if (!b || b.dead) return false;
      b.hp = Math.min(b.hp, 20);
      const a = 0.7 + i * 1.1;
      const px = b.x + Math.cos(a) * 6, pz = b.z + Math.sin(a) * 6;
      v.player.pos.set(px, 0, pz);
      const dx = b.x - px, dz = b.z - pz;
      v.player.yaw = Math.atan2(-dx, -dz);
      v.player.pitch = Math.atan2(2.0 - 1.62, Math.hypot(dx, dz));
      return true;
    }, i);
    if (!alive) break;
    await gwait(0.1);
    await fireFor(0.5);
    await gwait(0.15);
    if (await ev(() => !window.__vortice.entities.boss || window.__vortice.state.bossDefeated)) break;
  }
  await gwait(0.8);
  const boss = await ev(() => ({ defeated: window.__vortice.state.bossDefeated, elevator: window.__vortice.state.elevatorActive, scraps: window.__vortice.state.player.scrap }));
  check('derrotar al jefe activa el ascensor', boss.defeated && boss.elevator, JSON.stringify(boss));
  await shot('05-boss-defeated');

  // Ascensor -> piso 2
  await ev(() => { const v = window.__vortice; v.player.pos.set(0, 0, v.world.radius - Math.min(4.2, v.world.radius * 0.12)); v.player.yaw = 0; });
  await gwait(0.15);
  await page.keyboard.down('e');
  await waitFor(() => window.__vortice.state && window.__vortice.state.floor === 2, 'descenso al piso 2');
  await page.keyboard.up('e');
  await waitFor(() => window.__vortice.mode === 'play', 'modo juego tras ascensor');
  await gwait(0.8);
  check('el ascensor baja al piso 2', await ev(() => window.__vortice.state.floor === 2));
  await shot('06-floor2');

  // Cámara en tercera persona
  await page.keyboard.press('c');
  await gwait(0.4);
  check('C cambia a tercera persona', await ev(() => window.__vortice.state.camera === '3p'));
  await shot('07-third-person');
  await page.keyboard.press('c');
  await gwait(0.2);

  // Pausa y mejora en el cuarto seguro
  await ev(() => { window.__vortice.state.player.scrap = 600; });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#overlay[data-kind="pause"]');
  const canUpgrade = await ev(() => {
    const b = document.querySelector('[data-act="upgrade"][data-line="pistol"]');
    return !!b && !b.disabled;
  });
  check('el banco de mejoras está disponible en el cuarto seguro', canUpgrade);
  await shot('08-pause');
  if (canUpgrade) {
    await page.locator('[data-act="upgrade"][data-line="pistol"]').click();
    await page.waitForTimeout(400);
  }
  const upg = await ev(() => ({ pistol: window.__vortice.state.player.upgrades.pistol, scrap: window.__vortice.state.player.scrap }));
  check('comprar una mejora gasta chatarra y sube el nivel', upg.pistol === 2 && upg.scrap < 600, JSON.stringify(upg));
  await page.keyboard.press('Escape');
  await waitFor(() => window.__vortice.mode === 'play', 'reanudar tras pausa');
  await gwait(0.3);

  // Muerte y reaparición
  await ev(() => window.__vortice.hitPlayer(9999, { x: 1, z: 0 }));
  await page.waitForSelector('#overlay[data-kind="death"]', { timeout: 15000 });
  check('la muerte muestra la pantalla de reaparición', await ev(() => window.__vortice.mode === 'dead'));
  await shot('09-death');
  await page.locator('[data-act="respawn"]').click();
  await waitFor(() => window.__vortice.mode === 'play', 'reaparición');
  await gwait(0.6);
  check('reaparecer restaura los PV en el cuarto seguro', await ev(() => window.__vortice.state.player.hp > 0));
  await shot('10-respawn');

  // Guardado y continuación tras recargar
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-act="start"]');
  const cont = page.locator('[data-act="continue"]');
  check('hay partida guardada para continuar', (await cont.count()) > 0);
  if (await cont.count()) {
    await cont.click();
    await waitFor(() => window.__vortice.mode === 'play' && window.__vortice.state.time > 0.1, 'continuar partida');
    await setFast(true);
    await gwait(0.5);
    const resumed = await ev(() => ({ floor: window.__vortice.state.floor, pistol: window.__vortice.state.player.upgrades.pistol }));
    check('continuar recupera piso y mejoras', resumed.floor === 2 && resumed.pistol === 2, JSON.stringify(resumed));
    await shot('11-continued');
  }

  // Victoria en el piso 7 (atajo de depuración)
  await ev(() => {
    const v = window.__vortice;
    v.state.floor = 7;
    v.state.mission = v.core.createMissionState(7);
    v.state.arenaOpen = true;
    v.state.bossDefeated = false;
    v.state.elevatorActive = false;
    v.loadFloor(7, { intro: true });
    v.startBossFight();
  });
  await gwait(0.9);
  // Ouroboros es un anillo vertical: se apunta al tubo inferior (el centro es hueco)
  await ev(() => {
    const v = window.__vortice;
    const b = v.entities.boss;
    if (!b) return;
    const a = 0.7;
    const px = b.x + Math.cos(a) * 7, pz = b.z + Math.sin(a) * 7;
    v.player.pos.set(px, 0, pz);
    const dx = b.x - px, dz = b.z - pz;
    v.player.yaw = Math.atan2(-dx, -dz);
    v.player.pitch = Math.atan2(0.45 * b.baseScale - 1.62, Math.hypot(dx, dz));
  });
  await gwait(0.12);
  if (await ev(() => window.__vortice.mode) !== 'victory') {
    await ev(() => {
      const v = window.__vortice;
      const b = v.entities.boss;
      if (b) b.hp = 10;
      v.stage.scene.updateMatrixWorld(true);
      document.getElementById('scene').dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true }));
    });
  }
  await waitFor(() => window.__vortice.mode === 'victory', 'victoria final');
  await ev(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await page.waitForTimeout(600);
  check('derrotar a Ouroboros muestra la victoria', await ev(() => window.__vortice.mode === 'victory' && document.getElementById('overlay').dataset.kind === 'victory'));
  await shot('12-victory');

  check('sin errores de página ni de consola', errors.length === 0, errors.join(' | '));
} catch (err) {
  console.error('ERROR:', err.message);
  fails.push('excepción');
} finally {
  await browser.close();
  if (server) server.kill();
}

console.log(`\n${fails.length ? `VÓRTICE-7 e2e: ${fails.length} fallo(s)` : 'VÓRTICE-7 e2e: todo correcto'}`);
process.exit(fails.length ? 1 : 0);
