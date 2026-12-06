/* ============ Menu: play/settings/lobby + settings + touch controls + lobby ============ */
'use strict';

const VcMenu = (() => {

  /* ---------- persistent settings ---------- */
  const LS = 'vcSettings';
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const S = Object.assign({
    name: 'Игрок',
    sound: 0.8,
    device: isTouch ? 'phone' : 'computer',
    touchLayout: {},
    difficulty: 'medium',
    biome: 'normal',
    mountains: true,
    caves: true
  }, JSON.parse(localStorage.getItem(LS) || '{}'));
  function save() { localStorage.setItem(LS, JSON.stringify(S)); }

  const hooks = {};
  let screen = 'main';
  let editing = false;
  let lobby = null;         // {code, bc, players: [{name, last}]}
  let pingT = null;

  const $ = id => document.getElementById(id);

  /* ---------- screens ---------- */
  const SCREENS = ['mm-main', 'mm-play-scr', 'mm-settings-scr', 'mm-lobby-scr', 'mm-loading', 'mm-resume'];
  function showScreen(name) {
    screen = name;
    if (name === 'play-scr' && hooks.getSavedWorlds) renderSavedList();
    let target = 'mm-' + name;
    if (name && !$(target) && $('mm-' + name + '-scr')) target = 'mm-' + name + '-scr';
    for (const s of SCREENS) {
      const el = $(s);
      if (el) el.classList.toggle('hidden', s !== target);
    }
    document.getElementById('overlay').style.display = 'flex';
  }
  function hideOverlay() { document.getElementById('overlay').style.display = 'none'; }

  /* ---------- touch controls ---------- */
  const touch = { move: { x: 0, y: 0 }, jump: false, mine: false };
  let joyTouchId = null, lookTouchId = null, lookLast = null;
  const DEF_LAYOUT = {
    jump: { x: 82, y: 78 }, break: { x: 62, y: 78 },
    place: { x: 82, y: 58 }, inv: { x: 40, y: 78 },
    menu: { x: 8, y: 88 }, fly: { x: 8, y: 64 }
  };
  function layoutOf(id) { return S.touchLayout[id] || DEF_LAYOUT[id]; }

  function applyTouchVisibility() {
    const on = (S.device === 'phone' || S.device === 'tablet');
    document.body.classList.toggle('mobile', on);
    $('touch-ui').style.display = on ? 'block' : 'none';
    $('touch-look').style.display = on ? 'block' : 'none';
  }

  function applyLayout() {
    for (const id of ['jump', 'break', 'place', 'inv', 'fly', 'menu']) {
      const l = layoutOf(id);
      const el = $('tc-' + id);
      el.style.right = l.x + '%';
      el.style.bottom = l.y + '%';
    }
  }

  function bindTouchControls() {
    const joyZone = $('joy-zone');
    const knob = $('joy-knob');
    joyZone.addEventListener('touchstart', (e) => {
      if (editing) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const r = joyZone.getBoundingClientRect();
      $('joy-base').style.left = (t.clientX - r.left) + 'px';
      $('joy-base').style.top = (t.clientY - r.top) + 'px';
      $('joy-base').style.display = 'block';
      knob.style.display = 'block';
      knob.style.left = (t.clientX - r.left) + 'px';
      knob.style.top = (t.clientY - r.top) + 'px';
      e.preventDefault();
    }, { passive: false });
    joyZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== joyTouchId) continue;
        const r = joyZone.getBoundingClientRect();
        const cx = parseFloat($('joy-base').style.left) || 0;
        const cy = parseFloat($('joy-base').style.top) || 0;
        let dx = t.clientX - r.left - cx, dy = t.clientY - r.top - cy;
        const len = Math.hypot(dx, dy), max = 42;
        if (len > max) { dx *= max / len; dy *= max / len; }
        knob.style.left = (cx + dx) + 'px';
        knob.style.top = (cy + dy) + 'px';
        touch.move.x = dx / max; touch.move.y = -dy / max;
      }
      e.preventDefault();
    }, { passive: false });
    const joyEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== joyTouchId) continue;
        joyTouchId = null;
        touch.move.x = 0; touch.move.y = 0;
        $('joy-base').style.display = 'none';
        knob.style.display = 'none';
      }
    };
    joyZone.addEventListener('touchend', joyEnd);
    joyZone.addEventListener('touchcancel', joyEnd);

    /* look drag on the rest of the screen */
    document.getElementById('touch-look').addEventListener('touchstart', (e) => {
      if (editing) return;
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lookLast = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    document.getElementById('touch-look').addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== lookTouchId || !lookLast) continue;
        if (hooks.onLook) hooks.onLook((t.clientX - lookLast.x) * 1.5, (t.clientY - lookLast.y) * 1.5);
        lookLast = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    const lookEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === lookTouchId) lookTouchId = null; };
    document.getElementById('touch-look').addEventListener('touchend', lookEnd);
    document.getElementById('touch-look').addEventListener('touchcancel', lookEnd);

    /* buttons */
    $('tc-jump').addEventListener('touchstart', (e) => { if (!editing) { touch.jump = true; e.preventDefault(); } }, { passive: false });
    $('tc-jump').addEventListener('touchend', () => { touch.jump = false; });
    $('tc-break').addEventListener('touchstart', (e) => { if (!editing) { touch.mine = true; e.preventDefault(); } }, { passive: false });
    $('tc-break').addEventListener('touchend', () => { touch.mine = false; });
    $('tc-place').addEventListener('touchstart', (e) => { if (!editing && hooks.onPlace) { hooks.onPlace(); e.preventDefault(); } }, { passive: false });
    $('tc-inv').addEventListener('touchstart', (e) => { if (!editing && hooks.onInv) { hooks.onInv(); e.preventDefault(); } }, { passive: false });
    $('tc-menu').addEventListener('touchstart', (e) => { if (!editing && hooks.onPause) { hooks.onPause(); e.preventDefault(); } }, { passive: false });
    $('tc-fly').addEventListener('touchstart', (e) => { if (!editing && hooks.onFly) { hooks.onFly(); e.preventDefault(); } }, { passive: false });

    /* layout editor drag */
    for (const id of ['jump', 'break', 'place', 'inv', 'fly', 'menu']) {
      const el = $('tc-' + id);
      el.addEventListener('pointerdown', (e) => {
        if (!editing) return;
        el.setPointerCapture(e.pointerId);
        const move = (ev) => {
          el.style.right = Math.max(2, Math.min(60, (window.innerWidth - ev.clientX) / window.innerWidth * 100)) + '%';
          el.style.bottom = Math.max(6, Math.min(80, (window.innerHeight - ev.clientY) / window.innerHeight * 100)) + '%';
        };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          S.touchLayout[id] = { x: parseFloat(el.style.right), y: parseFloat(el.style.bottom) };
          save();
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        e.preventDefault();
      });
    }
  }

  function setEditing(on) {
    editing = on;
    document.body.classList.toggle('touch-edit', on);
    if (on) {
      showScreen(null);
      hideOverlay();
      $('touch-ui').style.display = 'block';
      $('touch-banner').style.display = 'flex';
    } else {
      $('touch-banner').style.display = 'none';
      applyTouchVisibility();
      showScreen('settings-scr');
    }
  }

  function renderSavedList() {
    const list = $('saved-list');
    if (!list) return;
    const worlds = hooks.getSavedWorlds ? hooks.getSavedWorlds() : [];
    list.innerHTML = worlds.length ? '' : '<div class="saved-empty">Пока нет сохранённых миров — начни игру и нажми «Сохранить мир» в паузе</div>';
    for (const w of worlds) {
      const row = document.createElement('div');
      row.className = 'saved-row';
      row.innerHTML = `<span class="saved-name">${w.name} <small>(${w.mode === 'survival' ? '⚔ выживание' : '🎮 креатив'}${w.biome && w.biome !== 'normal' ? ' · ' + (w.biome === 'sakura' ? 'сакура' : 'пустыня') : ''})</small></span>` +
        `<button class="saved-load">▶</button><button class="saved-del">🗑</button>`;
      row.querySelector('.saved-load').onclick = () => hooks.onLoadWorld(w.id);
      row.querySelector('.saved-del').onclick = () => { hooks.onDeleteWorld(w.id); renderSavedList(); };
      list.appendChild(row);
    }
  }

  /* ---------- lobby (BroadcastChannel between browser tabs) ---------- */
  function randomCode() {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let s = ''; for (let i = 0; i < 4; i++) s += A[(Math.random() * A.length) | 0];
    return s;
  }
  function openLobby(code, isHost) {
    closeLobby();
    lobby = { code, players: [], lastSeen: {}, bc: new BroadcastChannel('vclobby-' + code), host: isHost };
    lobby.bc.onmessage = (ev) => {
      const m = ev.data;
      if (!m || !m.name) return;
      if (m.type === 'join' || m.type === 'ping') {
        if (!lobby.players.includes(m.name)) lobby.players.push(m.name);
        lobby.lastSeen[m.name] = Date.now();
        if (isHost) lobby.bc.postMessage({ type: 'roster', names: lobby.players, opts: hooks.getOpts ? hooks.getOpts() : null });
        renderLobby();
      } else if (m.type === 'roster' && !isHost) {
        lobby.players = m.names;
        if (m.opts) lobby.opts = m.opts;
        renderLobby();
      } else if (m.type === 'start') {
        closeLobby();
        hooks.onStart(m.opts || hooks.getOpts(), true);
      }
    };
    lobby.bc.postMessage({ type: 'join', name: S.name });
    pingT = setInterval(() => {
      lobby.bc.postMessage({ type: 'ping', name: S.name });
      if (isHost) {
        lobby.players = lobby.players.filter(n => n === S.name || Date.now() - (lobby.lastSeen[n] || 0) < 6000);
        renderLobby();
      }
    }, 2000);
    renderLobby();
  }
  function closeLobby() {
    if (pingT) { clearInterval(pingT); pingT = null; }
    if (lobby && lobby.bc) { try { lobby.bc.close(); } catch (e) { } }
    lobby = null;
  }
  function renderLobby() {
    const el = $('lobby-players');
    if (el && lobby) el.textContent = lobby.players.join(', ');
  }

  /* ---------- init ---------- */
  function init(h) {
    Object.assign(hooks, h);
    /* build menu DOM */
    document.getElementById('overlay').innerHTML = `
      <div class="menu-card hidden" id="mm-main">
        <h1 class="title">VOXEL<span>CRAFT</span></h1>
        <p class="subtitle">Minecraft-style 3D sandbox</p>
        <div class="mm-buttons">
          <button id="mm-play">▶&nbsp; ИГРАТЬ</button>
          <button id="mm-settings">⚙&nbsp; НАСТРОЙКИ</button>
          <button id="mm-lobby">🌐&nbsp; LAN ИГРА</button>
        </div>
        <p class="footer">Built with Three.js &bull; v1.2</p>
      </div>
      <div class="menu-card hidden" id="mm-play-scr">
        <h2 class="h2">Создание мира</h2>
        <div class="opt-group"><span class="opt-label">Режим</span>
          <div class="seg" id="seg-mode">
            <button data-v="creative" class="on">🎮 Креатив</button><button data-v="survival">⚔ Выживание</button>
          </div></div>
        <div class="opt-group"><span class="opt-label">Сложность</span>
          <div class="seg" id="seg-diff">
            <button data-v="easy">Легко</button><button data-v="medium" class="on">Средне</button><button data-v="hardcore">Хардкор</button>
          </div></div>
        <div class="opt-group"><span class="opt-label">Биом</span>
          <div class="seg" id="seg-biome">
            <button data-v="normal" class="on">Обычный</button><button data-v="sakura">🌸 Сакура</button><button data-v="sandy">🏜 Пустыня</button>
          </div></div>
        <div class="opt-group"><span class="opt-label">Декорации</span>
          <div class="seg" id="seg-deco">
            <button data-v="mountains" class="on">⛰ Горы</button><button data-v="caves" class="on">🕳 Пещеры</button>
          </div></div>
        <div class="opt-group"><span class="opt-label">Мои миры</span></div>
        <div id="saved-list"></div>
        <button id="play-start" class="big-btn">▶&nbsp; НАЧАТЬ ИГРУ</button>
        <button class="back-btn" data-back="main">← Назад</button>
      </div>
      <div class="menu-card hidden" id="mm-settings-scr">
        <h2 class="h2">Настройки</h2>
        <div class="set-row"><span>Ник</span><input id="set-name" maxlength="14"></div>
        <div class="set-row"><span>Звук</span><input type="range" id="set-sound" min="0" max="100"></div>
        <div class="set-row"><span>Устройство</span>
          <div class="seg" id="seg-device">
            <button data-v="phone">📱 Телефон</button><button data-v="computer">💻 ПК</button>
            <button data-v="macbook">💻 Ноутбук</button><button data-v="tablet">📲 Планшет</button>
          </div></div>
        <button id="set-touch" class="big-btn small">✋ Настроить кнопки на экране</button>
        <button class="back-btn" data-back="main">← Назад</button>
      </div>
      <div class="menu-card hidden" id="mm-lobby-scr">
        <h2 class="h2">Лобби</h2>
        <p class="lobby-hint">Отправь код другу — пусть откроет игру в соседней вкладке и введёт его. Вы получите одинаковые миры!</p>
        <div class="lobby-code">Код: <b id="lobby-code">----</b></div>
        <div class="set-row"><span>Присоединиться:</span><input id="join-code" maxlength="4" placeholder="код"></div>
        <button id="join-btn" class="big-btn small">Подключиться</button>
        <div class="set-row"><span>Игроки:</span><span id="lobby-players">—</span></div>
        <button id="lobby-start" class="big-btn">▶&nbsp; НАЧАТЬ ИГРУ</button>
        <button class="back-btn" data-back="main">← Назад</button>
      </div>
      <div class="menu-card hidden" id="mm-loading">
        <h2 class="h2">Генерация мира…</h2>
        <div id="progress-wrap"><div id="progress"></div></div>
      </div>
      <div class="menu-card hidden" id="mm-resume">
        <h2 class="h2" id="resume-title">Готово!</h2>
        <button id="resume-btn" class="big-btn">▶&nbsp; ПРОДОЛЖИТЬ</button>
        <button id="resume-settings" class="big-btn small">⚙&nbsp; НАСТРОЙКИ</button>
        <button class="back-btn" id="resume-menu">← В главное меню</button>
      </div>
    `;

    /* bind */
    $('mm-play').onclick = () => showScreen('play-scr');
    $('mm-settings').onclick = () => showScreen('settings-scr');
    $('mm-lobby').onclick = () => {
      showScreen('lobby-scr');
      const code = randomCode();
      $('lobby-code').textContent = code;
      openLobby(code, true);
    };
    document.querySelectorAll('.back-btn').forEach(b => b.onclick = () => {
      closeLobby(); showScreen(b.dataset.back || 'main');
    });
    /* resume screen: ИГРАТЬ re-enters the game, В главное меню returns to menu */
    $('resume-btn').onclick = () => {
      if (S.device === 'phone' || S.device === 'tablet') { hideOverlay(); return; }
      hooks.requestLock();
    };
    $('resume-settings').onclick = () => showScreen('settings-scr');
    $('resume-menu').onclick = () => {
      closeLobby();
      if (hooks.onExitToMenu) hooks.onExitToMenu();
      showScreen('main');
    };

    /* play screen options */
    const segBind = (id, key, isToggle) => {
      $(id).addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (isToggle) {
          b.classList.toggle('on');
          S[key] = $(id).querySelectorAll('button.on').length > 0 &&
                   [...$(id).querySelectorAll('button')].some(x => x.dataset.v === b.dataset.v && x.classList.contains('on'));
          /* store per-key toggle state */
          S[key] = [...$(id).querySelectorAll('button.on')].map(x => x.dataset.v).includes(b.dataset.v) ? S[key] : S[key];
          save();
          return;
        }
        $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        S[key] = b.dataset.v;
        save();
      });
    };
    segBind('seg-mode', 'mode');
    segBind('seg-diff', 'difficulty');
    segBind('seg-biome', 'biome');
    $('seg-mode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.mode));
    $('seg-device').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      $('seg-device').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      S.device = b.dataset.v;
      save();
      applyTouchVisibility();
    });
    /* deco toggles */
    $('seg-deco').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.classList.toggle('on', !b.classList.contains('on'));
      S[b.dataset.v] = b.classList.contains('on');
      save();
    });
    /* restore states */
    $('seg-diff').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.difficulty));
    $('seg-biome').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.biome));
    $('seg-device').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.device));
    $('seg-deco').querySelectorAll('button').forEach(b => b.classList.toggle('on', !!S[b.dataset.v]));

    $('play-start').onclick = () => {
      hooks.onStart({
        mode: S.mode,
        difficulty: S.difficulty, biome: S.biome,
        mountains: S.mountains, caves: S.caves,
        seed: (Math.random() * 1e9) | 0
      }, false);
    };
    $('set-name').value = S.name;
    $('set-name').addEventListener('input', (e) => { S.name = e.target.value || 'Игрок'; save(); });
    $('set-sound').value = S.sound * 100;
    $('set-sound').addEventListener('input', (e) => { S.sound = e.target.value / 100; save(); });
    $('set-touch').onclick = () => setEditing(true);
    $('touch-done').onclick = () => setEditing(false);
    $('touch-reset').onclick = () => { S.touchLayout = {}; save(); applyLayout(); };

    $('join-btn').onclick = () => {
      const code = $('join-code').value.trim().toUpperCase();
      if (code.length >= 3) openLobby(code, false);
    };
    $('lobby-start').onclick = () => {
      const opts = lobby && lobby.opts ? lobby.opts : {
        difficulty: S.difficulty, biome: S.biome, mountains: S.mountains, caves: S.caves,
        seed: (Math.random() * 1e9) | 0
      };
      if (lobby && lobby.host) lobby.bc.postMessage({ type: 'start', opts });
      closeLobby();
      hooks.onStart(opts, true);
    };

    bindTouchControls();
    applyLayout();
    applyTouchVisibility();
    showScreen('main');
  }

  return {
    init, showScreen, hideOverlay, setProgress: (p) => { const el = $('progress'); if (el) el.style.width = (p * 100).toFixed(0) + '%'; },
    showResume: () => showScreen('resume'),
    showPause: () => showScreen('resume'),
    showMain: () => { closeLobby(); showScreen('main'); },
    setResumeTitle: (t) => { const el = $('resume-title'); if (el) el.textContent = t; },
    touch, settings: S, isTouchDevice: () => isTouch,
    refreshDevice: applyTouchVisibility
  };
})();
;try{console.log('VCMARK:menu');}catch(e){}
