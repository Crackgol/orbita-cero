/**
 * Prueba de humo de la interfaz sin navegador.
 * Usa stubs mínimos de DOM/localStorage y ejecuta app.js de verdad: renderiza
 * todas las vistas y simula clics en los flujos principales (onboarding, mejoras,
 * mercado, mapa, ataque, astillero, investigación, vacaciones, viaje temporal y reinicio).
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const storage = new Map();
const elements = {};
let clickHandler = null;
let intervalCb = null;

function makeEl(id = '') {
  const el = {
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    className: '',
    dataset: {},
    style: {},
    children: [],
    parent: null,
    classList: {
      _set: new Set(),
      add(...c) {
        c.forEach((x) => this._set.add(x));
      },
      remove() {},
      contains(c) {
        return this._set.has(c);
      },
    },
    appendChild(child) {
      child.parent = this;
      this.children.push(child);
      return child;
    },
    remove() {
      if (!this.parent) return;
      const i = this.parent.children.indexOf(this);
      if (i >= 0) this.parent.children.splice(i, 1);
    },
  };
  Object.defineProperty(el, 'firstChild', { get: () => el.children[0] });
  return el;
}

for (const id of ['hud', 'view', 'nav', 'modal-root', 'toast-root']) elements[id] = makeEl(id);

globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};
globalThis.document = {
  visibilityState: 'visible',
  getElementById(id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll() {
    return [];
  },
  querySelector() {
    return null;
  },
  createElement() {
    return makeEl();
  },
  addEventListener(type, fn) {
    if (type === 'click') clickHandler = fn;
  },
};
globalThis.window = {
  scrollY: 0,
  scrollTo() {},
  addEventListener() {},
};

test('la UI renderiza todas las vistas y completa los flujos principales', async () => {
  const realSetInterval = globalThis.setInterval;
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setInterval = (cb) => {
    intervalCb = cb;
    return 1;
  };
  // Los toasts y el scroll diferido usan setTimeout; en la prueba son un no-op.
  globalThis.setTimeout = () => 0;

  const html = () =>
    elements.hud.innerHTML + elements.view.innerHTML + elements.nav.innerHTML + elements['modal-root'].innerHTML;

  const click = (action, extra = {}) => {
    const el = { dataset: { action, ...extra }, disabled: false };
    clickHandler({ target: { closest: () => el } });
  };

  const findButton = (action, predicate = () => true) => {
    const s = html();
    const re = /<[^>]*data-action="([^"]+)"[^>]*>/g;
    let m;
    while ((m = re.exec(s))) {
      const tag = m[0];
      const get = (name) => (tag.match(new RegExp(`data-${name}="([^"]*)"`)) || [])[1];
      const entry = { action: m[1], tag, data: {} };
      for (const name of ['area', 'node', 'building', 'tech', 'recipe', 'target', 'protocol', 'hours', 'res', 'qty', 'ship', 'tab', 'faction', 'event']) {
        const v = get(name);
        if (v !== undefined) entry.data[name] = v;
      }
      if (m[1] === action && predicate(entry)) return entry;
    }
    return null;
  };

  try {
    await import(new URL('../app.js', import.meta.url).href);

    // 1) Onboarding visible al arrancar y tras completarlo se ve la estación.
    assert.match(elements['modal-root'].innerHTML, /Bienvenido a la Franja Cero/);
    assert.ok(findButton('onboard-start'));
    click('onboard-start');
    assert.equal(elements['modal-root'].innerHTML, '');
    assert.match(elements.hud.innerHTML, /ÓRBITA CERO/);
    assert.match(elements.view.innerHTML, /Puente de mando/);
    assert.match(elements.view.innerHTML, /Primeros pasos/);

    // 2) Todas las pestañas y áreas renderizan.
    for (const tab of ['mapa', 'flota', 'registro', 'mas', 'estacion']) {
      click('nav', { tab });
      assert.ok(elements.view.innerHTML.length > 200, `vista ${tab} vacía`);
    }
    for (const area of ['puente', 'corredor', 'invernadero', 'hangar']) {
      click('area', { area });
      assert.ok(elements.view.innerHTML.length > 300, `área ${area} vacía`);
    }

    // 3) Hidroponía: primer nivel instantáneo, segundo en cola y aceleración.
    click('area', { area: 'invernadero' });
    assert.ok(findButton('upgrade', (b) => b.data.building === 'hydro'));
    click('upgrade', { building: 'hydro' });
    assert.match(elements.view.innerHTML, /Hidroponía/);
    click('upgrade', { building: 'hydro' });
    assert.match(elements.view.innerHTML, /Cola de trabajo/);
    const speed = findButton('speedup-event');
    assert.ok(speed, 'no hay botón de aceleración');
    click('speedup-event', { event: speed.data.event });

    // 4) Mercado: vender 1 Metal.
    click('nav', { tab: 'mas' });
    assert.ok(findButton('sell', (b) => b.data.res === 'metal' && b.data.qty === '1'));
    click('sell', { res: 'metal', qty: '1' });

    // 5) Mapa: reclamar n1 activa su ruta.
    click('nav', { tab: 'mapa' });
    click('select-node', { node: 'n1' });
    assert.match(elements.view.innerHTML, /Reclamar sector/);
    assert.ok(findButton('claim-sector', (b) => b.data.node === 'n1'));
    click('claim-sector', { node: 'n1' });
    assert.match(elements.view.innerHTML, /Tu territorio/);

    // 6) Flota: protocolo, ataque entrante bloqueado por escudo de novato.
    click('nav', { tab: 'flota' });
    click('toggle-protocol', { protocol: 'evacuate' });
    click('simulate-raid');
    assert.match(elements['modal-root'].innerHTML, /Ataque bloqueado por el escudo/);
    click('close-modal');

    // 7) Viaje temporal demo: +24 h con la ruta de n1 activa consolida su control.
    click('nav', { tab: 'mas' });
    const beforeState = JSON.parse(storage.get('orbita-cero-save-v1'));
    click('time-warp', { hours: '24' });
    const after = JSON.parse(storage.get('orbita-cero-save-v1'));
    assert.equal(beforeState.sectors.n1.controlled, false);
    assert.equal(after.sectors.n1.controlled, true);
    // Los timestamps se reajustan al reloj real para que las cuentas atrás sigan siendo válidas.
    assert.ok(Math.abs(after.lastTick - beforeState.lastTick) < 5000);
    assert.equal(typeof intervalCb, 'function');
    intervalCb();

    // 8) Hangar: fabricar componentes, construir Astillero y una nave.
    click('nav', { tab: 'estacion' });
    click('area', { area: 'hangar' });
    const craftBtn = findButton('craft', (b) => b.data.recipe === 'components');
    if (craftBtn) click('craft', { recipe: 'components' });
    click('upgrade', { building: 'shipyard' });
    click('nav', { tab: 'mas' });
    click('time-warp', { hours: '6' });
    click('nav', { tab: 'estacion' });
    click('area', { area: 'hangar' });
    click('upgrade', { building: 'shipyard' });
    click('nav', { tab: 'mas' });
    click('time-warp', { hours: '24' });
    click('nav', { tab: 'flota' });
    assert.ok(findButton('build-ship', (b) => b.data.ship === 'caza'), 'no aparece el botón de construir caza');
    click('build-ship', { ship: 'caza' });
    assert.match(elements.view.innerHTML, /Astillero/);

    // 9) Investigación: construir Laboratorio, investigar Cartografía.
    click('nav', { tab: 'estacion' });
    click('area', { area: 'puente' });
    click('upgrade', { building: 'lab' });
    click('nav', { tab: 'mas' });
    click('time-warp', { hours: '1' });
    click('nav', { tab: 'estacion' });
    click('area', { area: 'puente' });
    assert.ok(findButton('research', (b) => b.data.tech === 'cartografia'));
    click('research', { tech: 'cartografia' });
    assert.match(elements.view.innerHTML, /Investigación/);

    // 10) Reclamar n2 revela Roca Muerta (n6): atacar desde el mapa y ver el modal de batalla.
    click('nav', { tab: 'mapa' });
    click('select-node', { node: 'n2' });
    assert.ok(findButton('claim-sector', (b) => b.data.node === 'n2'), 'n2 no se puede reclamar');
    click('claim-sector', { node: 'n2' });
    click('select-node', { node: 'n6' });
    assert.ok(findButton('goto-attack', (b) => b.data.target === 'n6'), 'n6 no es atacable desde el mapa');
    click('goto-attack', { target: 'n6' });
    assert.ok(findButton('attack-sector', (b) => b.data.target === 'n6'), 'no aparece el botón de atacar n6');
    click('attack-sector', { target: 'n6' });
    assert.match(elements['modal-root'].innerHTML, /Rondas de combate/);
    assert.match(elements.hud.innerHTML, /ÓRBITA CERO/);
    click('close-modal');

    // 11) Vacaciones: programar y cancelar.
    click('nav', { tab: 'mas' });
    click('schedule-vacation');
    assert.match(elements.view.innerHTML, /Cancelar programación/);
    click('cancel-vacation');

    // 12) Reiniciar partida vuelve al onboarding.
    click('reset-game');
    assert.match(elements['modal-root'].innerHTML, /Reiniciar la partida/);
    click('confirm-reset');
    assert.match(elements['modal-root'].innerHTML, /Bienvenido a la Franja Cero/);
  } finally {
    globalThis.setInterval = realSetInterval;
    globalThis.setTimeout = realSetTimeout;
  }
});
