/**
 * VÓRTICE-7 — HUD, radar, avisos y menús (capa DOM). No conoce Three.js:
 * recibe "vistas" con los datos ya calculados por main.js.
 */
import {
  ARMOR_LEVELS, DIFFICULTIES, GRENADE_LEVELS, PISTOL_LEVELS, SHIELD_LEVELS,
  UPGRADE_LABELS, UPGRADE_LINES, armorStats, grenadeStats, pistolStats, shieldStats, upgradeInfo,
} from './core.js';

const $ = (id) => document.getElementById(id);
const pct = (v, max) => `${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(1)}%`;

const DIFF_DESC = {
  explorador: '−25 % combate · +25 % chatarra · relojes ×1,25',
  normal: 'Experiencia prevista por el GDD',
  veterano: '+20 % PV · +25 % daño enemigo · −10 % chatarra',
  pesadilla: '+40 % PV · +50 % daño enemigo · −20 % chatarra',
};
const DIFF_ORDER = ['explorador', 'normal', 'veterano', 'pesadilla'];

function statsLine(line, lv) {
  if (line === 'pistol') return `Daño ${lv.damage} · cargador 30 · bloqueo ${lv.cooldown.toFixed(1)} s · reserva ${90 + lv.reserveBonus}`;
  if (line === 'grenade') return `Daño ${lv.damage} · radio ${lv.radius.toFixed(1)} m · aturde ${lv.stun.toFixed(1)} s · máx ${lv.max}`;
  if (line === 'shield') return `Capacidad ${lv.capacity} · regenera ${lv.regen}/s · rotura ${lv.breakCooldown.toFixed(1)} s`;
  return `PV ${lv.hp} · botiquín +${lv.medkitHeal} · máx ${lv.maxMedkits} botiquines`;
}
const TABLE = { pistol: PISTOL_LEVELS, grenade: GRENADE_LEVELS, shield: SHIELD_LEVELS, armor: ARMOR_LEVELS };

function upgradeCards(state, inSafe) {
  return UPGRADE_LINES.map((line) => {
    const info = upgradeInfo(state, line);
    const cur = TABLE[line][info.current - 1];
    const next = TABLE[line][Math.min(6, info.next - 1)];
    const can = inSafe && info.can;
    const stateCls = info.maxed ? 'maxed' : info.locked ? 'locked' : '';
    const costCls = !info.can && !info.maxed ? ' no' : '';
    const reason = info.maxed ? 'Nivel máximo' : info.locked ? info.reason : !inSafe ? 'Solo en el cuarto seguro' : info.can ? '' : info.reason;
    return `
      <div class="upgrade-card ${stateCls}">
        <div class="up-head"><b>${UPGRADE_LABELS[line]}</b><span class="up-level">NIVEL ${info.current}/7</span></div>
        <div class="up-effect">${statsLine(line, cur)}${info.maxed ? '' : `<br><span style="color:#7fd6ff">→ ${statsLine(line, next)}</span>`}</div>
        <div class="up-foot">
          <span class="up-cost${costCls}">${info.maxed ? '—' : `${info.cost} ⚙`}</span>
          <button class="v7-btn sm${can ? ' primary' : ''}" data-act="upgrade" data-line="${line}" ${can ? '' : 'disabled'}>Mejorar</button>
        </div>
        ${reason ? `<small class="v7-note">${reason}</small>` : ''}
      </div>`;
  }).join('');
}

function startHTML(data) {
  const save = data.saveInfo;
  const diffBtns = DIFF_ORDER.map((k) => `
    <button class="option-btn${data.difficulty === k ? ' active' : ''}" data-act="pick" data-group="difficulty" data-value="${k}">
      <b>${DIFFICULTIES[k].label}</b><small>${DIFF_DESC[k]}</small>
    </button>`).join('');
  const camBtns = [['1p', 'Primera persona', '80° · máxima precisión'], ['3p', 'Tercera persona', '70° · ves al personaje y el agarre']]
    .map(([k, t, d]) => `<button class="option-btn${data.camera === k ? ' active' : ''}" data-act="pick" data-group="camera" data-value="${k}"><b>${t}</b><small>${d}</small></button>`).join('');
  return `
    <div class="start-layout single">
      <div>
        <div class="v7-kicker">PROTOTIPO JUGABLE · GDD v1.0 + AMPLIACIÓN v1.1 · 7 PISOS</div>
        <h1 class="v7-title">VÓRTICE-7<br><em>DESCENSO AL CONO</em></h1>
        <p class="v7-sub">Shooter en primera o tercera persona dentro de una estación-embudo de siete pisos. Repara la misión de cada piso, abre la arena, derrota al jefe mitológico, reclama su Núcleo Xeno, mejora en el cuarto seguro y baja por el ascensor. El ascensor solo va hacia abajo.</p>
        <div class="v7-section-title">Dificultad</div>
        <div class="option-grid" id="pick-difficulty">${diffBtns}</div>
        <div class="v7-section-title">Cámara</div>
        <div class="option-grid two" id="pick-camera">${camBtns}</div>
        <div class="btn-row">
          <button class="v7-btn primary" data-act="start">Comenzar descenso</button>
          ${save ? `<button class="v7-btn" data-act="continue">Continuar · piso ${save.floor} (${save.difficulty})</button>` : ''}
          <button class="v7-btn ghost" data-act="help">Cómo jugar</button>
        </div>
        <p class="v7-note" style="margin-top:14px">Prototipo complementario de <a href="./index.html" style="color:#9fe8ff">Órbita Cero: Dominio Orbital</a> · <a href="./classic.html" style="color:#9fe8ff">vista 2D</a>. Guardado automático en este navegador.</p>
      </div>
    </div>`;
}

function helpHTML(backLabel = 'Volver') {
  return `
    <div class="v7-kicker">MANUAL DE CAMPO</div>
    <h2 class="v7-title">CÓMO SOBREVIVIR AL CONO</h2>
    <div class="help-grid">
      <div class="help-card"><b>MOVERSE</b><span class="kbd">W A S D</span> o joystick táctil. <span class="kbd">Shift</span> correr (6 m/s). <span class="kbd">Espacio</span> voltereta esquivando (se desbloquea en el piso 3).</div>
      <div class="help-card"><b>APUNTAR Y CÁMARA</b>Ratón (<span class="kbd">Clic</span> captura el puntero) o arrastrar en pantalla. <span class="kbd">C</span> alterna 1P / 3P sin pausar.</div>
      <div class="help-card"><b>PISTOLA LÁSER</b><span class="kbd">Clic izq.</span> Cargador de 30 cartuchos: disparos 1–18 fríos (0,4 s); 19–29 recalentados (0,67 s); el 30.º bloquea 3 s y recarga 30. <span class="kbd">R</span> recarga anticipada (1,8 s). Sin reserva: modo emergencia (60 % de daño).</div>
      <div class="help-card"><b>GRANADA DE PULSO</b><span class="kbd">G</span> Lanza una granada: mata enjambres de arañas, aturde Pinzatentos, rompe agarres y hace la mitad de daño a jefes.</div>
      <div class="help-card"><b>ESCUDO</b><span class="kbd">Clic der.</span> Mantén para cubrir los 120° frontales. Si lo levantas en los 0,25 s previos al golpe (parry) cuesta la mitad y el atacante queda vulnerable. Se rompe al agotarse y regenera tras 3 s sin golpes.</div>
      <div class="help-card"><b>INTERACCIÓN Y CURAS</b><span class="kbd">E</span> interactuar, forcejear si te agarran. <span class="kbd">H</span> botiquín (2 s). Los objetos del piso se marcan con balizas de luz.</div>
      <div class="help-card"><b>RELÉS DE APARICIÓN</b>Arañas: 2 cada 1:18 (1,3 min) · Pinzatento solo 5:00 · Pareja de Pinzatentos 15:00. Las colmenas del piso son destructibles: al romperlas salen 10 arañas de golpe. Los avisos aparecen 5 s antes; los relojes se pausan en el cuarto seguro (zona verde) y en el jefe.</div>
      <div class="help-card"><b>BUCLE DE PISO</b>Completa la misión (balizas) → compuerta ámbar al fondo → jefe → ascensor verde junto al cuarto seguro → piso siguiente. El banco de mejoras (Esc) solo funciona en la zona verde.</div>
    </div>
    <div class="btn-row"><button class="v7-btn primary" data-act="back">${backLabel}</button></div>`;
}

function pauseHTML(data) {
  const { state, inSafe } = data;
  const s = state.stats;
  const m = state.mission;
  const opt = m.optional[0];
  return `
    <div class="v7-kicker">PISO ${state.floor} · ${data.floorName} · ${DIFFICULTIES[state.difficulty].label}</div>
    <h2 class="v7-title">BANCO DE MEJORAS</h2>
    <p class="v7-sub">${inSafe
      ? `Estás en el cuarto seguro: los relojes de aparición están en pausa. Chatarra disponible: <b style="color:#ffd88a">${state.player.scrap} ⚙</b>.`
      : 'Estás fuera del cuarto seguro. Vuelve a la zona verde para comprar mejoras; aquí puedes seguir disparando cuando cierres este panel.'}</p>
    <div class="upgrade-grid">${upgradeCards(state, inSafe)}</div>
    <div class="v7-section-title">Progreso del descenso</div>
    <div class="stat-grid">
      <div class="stat"><small>Piso</small><b>${state.floor}/7</b></div>
      <div class="stat"><small>Misión principal</small><b>${m.main ? `${m.main.progress}/${m.main.total}` : '—'}</b></div>
      <div class="stat"><small>Opcional</small><b>${opt ? `${opt.progress}/${opt.total}` : '—'}</b></div>
      <div class="stat"><small>Fragmentos de Eje</small><b>${[0, 1, 2, 3].filter((i) => state.player.fragments & (1 << i)).length}/4</b></div>
      <div class="stat"><small>Bajas</small><b>${s.killsSpiders + s.killsPinzatentos + s.killsBosses}</b></div>
      <div class="stat"><small>Jefes</small><b>${s.killsBosses}</b></div>
      <div class="stat"><small>Muertes</small><b>${s.deaths}</b></div>
      <div class="stat"><small>Núcleos Xeno</small><b>${state.player.cores}</b></div>
    </div>
    <div class="btn-row">
      <button class="v7-btn primary" data-act="resume">Continuar (Esc)</button>
      <button class="v7-btn" data-act="help">Cómo jugar</button>
      <button class="v7-btn" data-act="toggle-camera">Cámara: ${state.camera === '1p' ? '1P' : '3P'}</button>
      <button class="v7-btn" data-act="toggle-sound">Sonido: ${data.muted ? 'OFF' : 'ON'}</button>
      <button class="v7-btn ghost" data-act="quit">Volver al título</button>
      <button class="v7-btn danger" data-act="confirm-reset">Reiniciar descenso</button>
    </div>`;
}

function deathHTML(data) {
  const { state } = data;
  const boss = data.bossName;
  return `
    <div class="start-layout single">
      <div>
        <div class="v7-kicker">SEÑAL BIOMÉTRICA PERDIDA</div>
        <h2 class="v7-title">HAS <em>CAÍDO</em></h2>
        <p class="v7-sub">${boss ? `El ${boss} sigue en pie y recuperará toda su vida. Reaparecerás en el cuarto seguro con la misión intacta y la compuerta de la arena abierta.` : 'Reaparecerás en el cuarto seguro con 2 botiquines, 3 cargadores y la misión tal como estaba. Los relojes no se reinician.'}</p>
        <div class="stat-grid">
          <div class="stat warn"><small>Piso</small><b>${state.floor}</b></div>
          <div class="stat"><small>Bajas totales</small><b>${state.stats.killsSpiders + state.stats.killsPinzatentos}</b></div>
          <div class="stat"><small>Jefes derrotados</small><b>${state.stats.killsBosses}</b></div>
          <div class="stat warn"><small>Muertes en el piso</small><b>${state.deathsOnFloor}</b></div>
        </div>
        <div class="btn-row">
          <button class="v7-btn primary" data-act="respawn">Reaparecer en el cuarto seguro</button>
          ${data.assist ? '<button class="v7-btn" data-act="respawn-assist">Reaparecer en modo Explorador (asistencia)</button>' : ''}
          <button class="v7-btn ghost" data-act="quit">Volver al título</button>
        </div>
        <p class="v7-note" style="margin-top:12px">El progreso de la misión, la chatarra y los Núcleos Xeno se conservan (GDD 13.4).</p>
      </div>
    </div>`;
}

function victoryHTML(data) {
  const { state } = data;
  const s = state.stats;
  const mins = Math.floor(state.time / 60);
  return `
    <div class="start-layout single">
      <div>
        <div class="v7-kicker">OUROBOROS DERROTADO · NÚCLEO PURGADO</div>
        <h1 class="v7-title">DESCENSO<br><em>COMPLETADO</em></h1>
        <p class="v7-sub">Has atravesado los siete pisos del cono, reunido los Fragmentos de Eje y roto el ciclo de Ouroboros. La estación Vórtice-7 vuelve a estar bajo control.</p>
        <div class="stat-grid">
          <div class="stat good"><small>Jefes derrotados</small><b>${s.killsBosses}/7</b></div>
          <div class="stat"><small>Tiempo de juego</small><b>${mins} min</b></div>
          <div class="stat"><small>Arañas</small><b>${s.killsSpiders}</b></div>
          <div class="stat"><small>Pinzatentos</small><b>${s.killsPinzatentos}</b></div>
          <div class="stat"><small>Muertes</small><b>${s.deaths}</b></div>
          <div class="stat"><small>Chatarra ganada</small><b>${s.scrapEarned}</b></div>
          <div class="stat"><small>Mejoras compradas</small><b>${s.upgradesBought}</b></div>
          <div class="stat good"><small>Núcleos Xeno</small><b>${state.player.cores}</b></div>
        </div>
        <div class="btn-row">
          <button class="v7-btn primary" data-act="new-run">Nuevo descenso</button>
          <button class="v7-btn ghost" data-act="quit">Volver al título</button>
        </div>
      </div>
    </div>`;
}

function confirmHTML() {
  return `
    <div class="v7-kicker">REINICIAR DESCENSO</div>
    <h2 class="v7-title">¿EMPEZAR <em>DE CERO</em>?</h2>
    <p class="v7-sub">Se borrarán el piso actual, las mejoras, la chatarra y los Núcleos Xeno de este guardado. No se puede deshacer.</p>
    <div class="btn-row">
      <button class="v7-btn danger" data-act="confirm-reset-yes">Sí, reiniciar desde el piso 1</button>
      <button class="v7-btn ghost" data-act="confirm-reset-no">Cancelar</button>
    </div>`;
}

export function createUI(handlers) {
  const overlay = $('overlay');
  const card = $('overlay-card');
  const toasts = $('toasts');
  const cache = {};
  const el = {};
  for (const id of [
    'hp-fill', 'hp-text', 'shield-fill', 'shield-text', 'floor-num', 'floor-name', 'floor-env',
    'mission-tag', 'mission-name', 'mission-progress', 'compass-arrow', 'compass-text', 'scrap', 'cores',
    'radar', 'boss-bar', 'boss-name', 'boss-phase', 'boss-fill', 'crosshair', 'hitmarker', 'heat-ring', 'heat-fill',
    'damage-vignette', 'damage-arrows', 'interact', 'interact-key', 'interact-text', 'interact-fill', 'weapon-state',
    'ammo-mag', 'ammo-reserve', 'ammo-warn', 'ammo-box', 'grenade-count', 'medkit-count', 'camera-hint', 'fragments',
  ]) el[id] = $(id);
  const vitalHp = el['hp-fill'].closest('.vital');
  const vitalShield = el['shield-fill'].closest('.vital');
  const ammoBox = el['ammo-mag'].closest('.ammo-box');
  const radarCtx = el.radar.getContext('2d');
  let current = null;
  let previous = null;
  let overlayData = null;

  overlay.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    handlers.onOverlayAction(btn.dataset.act, btn.dataset, overlayData);
  });

  function set(key, node, value, prop = 'textContent') {
    if (cache[key] === value) return;
    cache[key] = value;
    node[prop] = value;
  }

  return {
    startMenuData: null,
    showOverlay(kind, data = {}) {
      if (current && current !== kind) previous = current;
      if (kind === 'help' && current && current !== 'help') previous = current;
      current = kind;
      overlayData = data;
      let html = '';
      if (kind === 'start') html = startHTML(data);
      else if (kind === 'help') html = helpHTML(data.backLabel || 'Volver');
      else if (kind === 'pause') html = pauseHTML(data);
      else if (kind === 'death') html = deathHTML(data);
      else if (kind === 'victory') html = victoryHTML(data);
      else if (kind === 'confirm-reset') html = confirmHTML();
      card.className = `overlay-card${kind === 'pause' ? ' wide' : kind === 'confirm-reset' || kind === 'help' ? ' narrow' : ''}`;
      card.innerHTML = html;
      overlay.dataset.kind = kind;
      overlay.classList.remove('hidden');
      card.scrollTop = 0;
    },
    hideOverlay() {
      overlay.classList.add('hidden');
      delete overlay.dataset.kind;
      current = null;
      overlayData = null;
    },
    get overlayKind() { return current; },
    get overlayData() { return overlayData; },
    get previousOverlay() { return previous; },
    setPrevious(kind) { previous = kind; },
    pick(group, value) {
      const wrap = $(`pick-${group}`);
      if (!wrap) return;
      for (const b of wrap.querySelectorAll('.option-btn')) b.classList.toggle('active', b.dataset.value === value);
    },

    toast(text, kind = 'info', ms = 2600) {
      const div = document.createElement('div');
      div.className = `toast ${kind}`;
      div.textContent = text;
      toasts.appendChild(div);
      while (toasts.children.length > 4) toasts.firstChild.remove();
      setTimeout(() => {
        div.classList.add('out');
        setTimeout(() => div.remove(), 320);
      }, ms);
    },

    hitmarker(boss = false) {
      const h = el.hitmarker;
      h.classList.remove('show', 'boss');
      void h.offsetWidth;
      h.classList.add('show');
      if (boss) h.classList.add('boss');
    },
    damageFlash() {
      const v = el['damage-vignette'];
      v.classList.add('hit');
      setTimeout(() => v.classList.remove('hit'), 90);
    },
    damageArrow(relAngle) {
      const wrap = el['damage-arrows'];
      const a = document.createElement('div');
      a.className = 'damage-arrow';
      const deg = (relAngle * 180) / Math.PI;
      a.style.transform = `rotate(${deg}deg) translateY(-120px)`;
      a.textContent = '▲';
      wrap.appendChild(a);
      setTimeout(() => a.remove(), 950);
    },
    setHint(visible) {
      el['camera-hint'].classList.toggle('off', !visible);
    },

    setInteract(p) {
      const box = el.interact;
      if (!p) {
        if (!box.classList.contains('hidden')) box.classList.add('hidden');
        cache.interact = null;
        return;
      }
      const key = `${p.key}|${p.text}`;
      if (cache.interact !== key) {
        cache.interact = key;
        el['interact-key'].textContent = p.key;
        el['interact-text'].textContent = p.text;
        box.classList.remove('hidden');
      }
      const pr = Math.round((p.progress || 0) * 100);
      if (cache.interactPr !== pr) {
        cache.interactPr = pr;
        el['interact-fill'].style.width = `${pr}%`;
      }
      box.classList.toggle('holding', !!p.holding);
    },

    updateHud(v) {
      // Vitales
      const p = v.hp;
      set('hpText', el['hp-text'], `${Math.ceil(p.hp)} / ${p.max}`);
      set('hpW', el['hp-fill'].style, pct(p.hp, p.max), 'width');
      const low = p.hp / p.max <= 0.3;
      if (cache.low !== low) { cache.low = low; vitalHp.classList.toggle('low', low); }
      const lowV = el['damage-vignette'];
      lowV.classList.toggle('low', low && !lowV.classList.contains('hit'));
      set('shText', el['shield-text'], `${Math.round(p.shield.charge)} / ${p.shield.max}`);
      set('shW', el['shield-fill'].style, pct(p.shield.charge, p.shield.max), 'width');
      const broken = p.shield.charge <= 0 || v.shieldBroken;
      if (cache.broken !== broken) { cache.broken = broken; vitalShield.classList.toggle('broken', broken); }

      // Piso
      set('floorNum', el['floor-num'], `PISO ${v.floor.n}`);
      set('floorName', el['floor-name'], v.floor.name);
      set('floorEnv', el['floor-env'], v.floor.env);

      // Misión
      set('mTag', el['mission-tag'], v.mission.tag);
      set('mName', el['mission-name'], v.mission.name);
      set('mProg', el['mission-progress'], v.mission.progress);
      const tagCls = `mission-tag${v.mission.cls ? ` ${v.mission.cls}` : ''}`;
      if (cache.mTagCls !== tagCls) { cache.mTagCls = tagCls; el['mission-tag'].className = tagCls; }

      // Fragmentos
      const fragKey = v.fragments;
      if (cache.frags !== fragKey) {
        cache.frags = fragKey;
        [...el.fragments.children].forEach((i, idx) => i.classList.toggle('on', !!(fragKey & (1 << idx))));
      }

      // Recursos
      set('scrap', el.scrap, v.scrap);
      set('cores', el.cores, v.cores);
      set('grena', el['grenade-count'].querySelector('b'), v.grenades);
      set('medk', el['medkit-count'].querySelector('b'), v.medkits);

      // Arma
      set('wState', el['weapon-state'], v.weapon.label);
      const wsCls = `weapon-state${v.weapon.cls ? ` ${v.weapon.cls}` : ''}`;
      if (cache.wsCls !== wsCls) { cache.wsCls = wsCls; el['weapon-state'].className = wsCls; }
      set('mag', el['ammo-mag'], v.weapon.mag);
      set('res', el['ammo-reserve'], v.weapon.reserve);
      set('wWarn', el['ammo-warn'], v.weapon.warn);
      const empty = v.weapon.mag === 0;
      if (cache.empty !== empty) { cache.empty = empty; ammoBox.classList.toggle('empty', empty); }
      const heatCls = `heat-ring${v.weapon.heatCls ? ` ${v.weapon.heatCls}` : ''}`;
      if (cache.heatCls !== heatCls) { cache.heatCls = heatCls; el['heat-ring'].setAttribute('class', heatCls); }
      set('heatOff', el['heat-fill'].style, `stroke-dashoffset: ${(276.46 * (1 - v.weapon.heat)).toFixed(1)}`, 'cssText');
      const chCls = `crosshair${v.shieldUp ? ' shield-raised' : ''}`;
      if (cache.chCls !== chCls) { cache.chCls = chCls; el.crosshair.className = chCls; }

      // Brújula
      set('compTxt', el['compass-text'], v.compass.text);
      set('compRot', el['compass-arrow'].style, `rotate(${v.compass.deg.toFixed(0)}deg)`, 'transform');

      // Jefe
      if (v.boss) {
        if (el['boss-bar'].classList.contains('hidden')) el['boss-bar'].classList.remove('hidden');
        set('bossName', el['boss-name'], v.boss.name);
        set('bossPhase', el['boss-phase'], v.boss.phaseText);
        set('bossW', el['boss-fill'].style, pct(v.boss.hp, v.boss.max), 'width');
        if (cache.bossName !== v.boss.name) { cache.bossName = v.boss.name; }
      } else if (!el['boss-bar'].classList.contains('hidden')) {
        el['boss-bar'].classList.add('hidden');
        cache.bossName = null;
      }
      this._lastHud = v;
    },

    drawRadar(v) {
      const ctx = radarCtx;
      const W = el.radar.width;
      const c = W / 2;
      const view = v.radar;
      const range = view.range;
      const scale = (c - 6) / range;
      ctx.clearRect(0, 0, W, W);
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, c - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(6,14,24,0.55)';
      ctx.fillRect(0, 0, W, W);
      // Rejilla
      ctx.strokeStyle = 'rgba(120,190,225,0.16)';
      ctx.lineWidth = 1;
      for (const f of [0.33, 0.66, 1]) {
        ctx.beginPath();
        ctx.arc(c, c, (c - 6) * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(c, 4); ctx.lineTo(c, W - 4); ctx.moveTo(4, c); ctx.lineTo(W - 4, c); ctx.stroke();
      // Barrido
      const sweep = (performance.now() / 1000) * 1.2;
      const grd = ctx.createConicGradient ? ctx.createConicGradient(sweep, c, c) : null;
      if (grd) {
        grd.addColorStop(0, 'rgba(90,230,255,0.20)');
        grd.addColorStop(0.12, 'rgba(90,230,255,0)');
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, c - 3, 0, Math.PI * 2); ctx.fill();
      }
      const toXY = (x, z) => {
        // Cámara arriba: rotar el mundo según la orientación del jugador
        const dx = x - view.px;
        const dz = z - view.pz;
        const cos = Math.cos(view.yaw), sin = Math.sin(view.yaw);
        // forward = (-sin, -cos); right = (cos, -sin)
        const rx = dx * cos - dz * sin;
        const fz = -dx * sin - dz * cos;
        return [c + rx * scale, c - fz * scale];
      };
      const dot = (x, z, color, r, glow = 0) => {
        const [px, py] = toXY(x, z);
        if (glow) {
          ctx.fillStyle = color.replace('1)', '0.25)');
          ctx.beginPath(); ctx.arc(px, py, r + glow, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      };
      // Cuarto seguro
      {
        const [px, py] = toXY(view.safeX, view.safeZ);
        ctx.fillStyle = 'rgba(53,224,140,0.12)';
        ctx.beginPath(); ctx.arc(px, py, view.safeR * scale, 0, Math.PI * 2); ctx.fill();
      }
      // Objetivos
      for (const o of view.objectives) {
        if (o.done) continue;
        dot(o.x, o.z, o.optional ? 'rgba(109,255,176,0.95)' : 'rgba(255,200,87,0.95)', o.optional ? 2.4 : 3, 4);
      }
      if (view.gate) dot(view.gate.x, view.gate.z, 'rgba(255,179,71,1)', 3.5, 5);
      if (view.elevator) dot(view.elevator.x, view.elevator.z, 'rgba(53,224,140,1)', 3.5, 5);
      // Enemigos
      for (const e of view.enemies) {
        if (e.kind === 'boss') dot(e.x, e.z, 'rgba(255,77,77,1)', 5.5, 7);
        else if (e.kind === 'pinzatento') dot(e.x, e.z, 'rgba(255,150,70,0.98)', 3.2, 3);
        else dot(e.x, e.z, 'rgba(255,90,90,0.95)', 2, 0);
      }
      ctx.restore();
      // Jugador (flecha)
      ctx.save();
      ctx.translate(c, c);
      ctx.fillStyle = '#e9fbff';
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Borde
      ctx.strokeStyle = 'rgba(130,205,235,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c, c, c - 2, 0, Math.PI * 2); ctx.stroke();
    },
  };
}

export { DIFF_ORDER };
export const _internals = { armorStats, grenadeStats, pistolStats, shieldStats };
