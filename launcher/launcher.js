// ============================================================
//  kotgames🐱🎮 Launcher — REAL accounts via kotgames_server.py
//  (falls back to offline demo mode when the server isn't running)
// ============================================================
const PLAY_KEY = (n) => 'beach101_playing_' + n;

let currentUser = null;

// Offline fallback storage (only used when the server is unreachable)
const AUTH_KEY = 'beach101_accounts';
function fakePass(p) { return btoa(unescape(encodeURIComponent(' beach101-demo::' + p))); }
function loadAccounts() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY)) || {}; }
  catch (e) { return {}; }
}
function getFriends(name) {
  try { return JSON.parse(localStorage.getItem('beach101_friends_' + name)) || []; }
  catch (e) { return []; }
}
function setFriends(name, list) {
  localStorage.setItem('beach101_friends_' + name, JSON.stringify(list));
}

// Real friends cache from the server: [{name, online, game}]
let friendCache = [];
function isPlayingNow(name) {
  // 🔒 HONEST: only the server's presence data counts — no guessing
  const f = friendCache.find(x => x.name === name);
  if (KOT.online) return !!(f && f.online);
  // offline demo mode: only your own session counts
  return localStorage.getItem(PLAY_KEY(name)) === '1';
}
function friendGame(name) {
  const f = friendCache.find(x => x.name === name);
  return (f && f.game) || null;
}

// ---- DOM ----
const auth = {
  screen: document.getElementById('auth-screen'),
  home: document.getElementById('home-screen'),
  tabs: { create: document.getElementById('tab-create'), signin: document.getElementById('tab-signin') },
  form: document.getElementById('auth-form'),
  name: document.getElementById('auth-name'),
  pass: document.getElementById('auth-pass'),
  err: document.getElementById('auth-error'),
  submit: document.getElementById('auth-submit'),
  avatar: document.getElementById('home-avatar'),
  username: document.getElementById('home-username'),
  friendInput: document.getElementById('friend-input'),
  friendsList: document.getElementById('friends-list'),
};
let authMode = 'create';

function showAuth() {
  auth.home.classList.add('hidden');
  auth.screen.classList.remove('hidden');
}
function showHome() {
  auth.screen.classList.add('hidden');
  auth.home.classList.remove('hidden');
  auth.avatar.textContent = currentUser[0].toUpperCase();
  auth.username.textContent = currentUser;
  renderFriends();
  renderCommunity();
  refreshAdminBtn();
}
function setAuthMode(mode) {
  authMode = mode;
  auth.tabs.create.classList.toggle('active', mode === 'create');
  auth.tabs.signin.classList.toggle('active', mode === 'signin');
  auth.submit.textContent = mode === 'create' ? '✔ Create Account' : '🔑 Sign In';
  auth.err.textContent = '';
}
function authFail(msg) { auth.err.textContent = msg; }

function doAuth(e) {
  e.preventDefault();
  const name = auth.name.value.trim();
  const pass = auth.pass.value;
  if (name.length < 2 || name.length > 16) { authFail('Name must be 2–16 characters'); return; }
  if (!/^[A-Za-z0-9_]+$/.test(name)) { authFail('Only letters, numbers and _'); return; }
  if (pass.length < 3) { authFail('Password must be at least 3 characters'); return; }

  auth.submit.disabled = true;
  auth.submit.textContent = '⏳ Please wait…';

  const done = (err) => {
    auth.submit.disabled = false;
    auth.submit.textContent = authMode === 'create' ? '✔ Create Account' : '🔑 Sign In';
    if (err) authFail(err);
  };

  if (KOT.online) {
    // ---------- REAL server accounts ----------
    const path = authMode === 'create' ? '/api/register' : '/api/login';
    api(path, { body: { name, pass } })
      .then(data => {
        saveSession(data);
        currentUser = data.name;
        KOT.admin ? adminModeOn() : adminModeOff();
        authFail('');
        auth.pass.value = '';
        done();
        startHeartbeat();
        showHome();
      })
      .catch(err => {
        done(err.status === 401 ? 'Wrong name or password'
          : err.status === 409 ? 'That name is taken — try another'
          : err.message || 'Server error');
      });
    return;
  }

  // ---------- offline demo fallback ----------
  const accounts = loadAccounts();
  if (authMode === 'create') {
    if (accounts[name]) { done('That name is taken — try another'); return; }
    accounts[name] = fakePass(pass);
    localStorage.setItem(AUTH_KEY, JSON.stringify(accounts));
    setFriends(name, []);
  } else {
    if (!accounts[name]) { done('No account with that name'); return; }
    if (accounts[name] !== fakePass(pass)) { done('Wrong password'); return; }
  }
  currentUser = name;
  localStorage.setItem('beach101_current', name);
  authFail('');
  auth.pass.value = '';
  done();
  showHome();
}

function renderFriends() {
  const friends = KOT.online ? friendCache : getFriends(currentUser).map(n => ({ name: n, online: isPlayingNow(n) }));
  auth.friendsList.innerHTML = '';
  if (friends.length === 0) {
    auth.friendsList.innerHTML = '<div class="rbx-empty">No friends yet — add someone by player name! 🏄</div>';
    return;
  }
  for (const f of friends) {
    const row = document.createElement('div');
    row.className = 'rbx-friend';
    const playing = !!f.online;
    const gameName = f.game || friendGame(f.name);
    row.innerHTML = `
      <div class="rbx-avatar">${escapeHtml(f.name[0].toUpperCase())}</div>
      <div class="rbx-friend-info">
        <b>${escapeHtml(f.name)}</b>
        <small class="${playing ? 'online' : ''}">${playing
          ? (gameName ? '▶ Playing ' + gameName : '🟢 Online — in the launcher')
          : '⚫ Offline'}</small>
      </div>
      ${playing ? '<button class="rbx-join">Join</button>' : ''}`;
    if (playing) {
      row.querySelector('.rbx-join').addEventListener('click', () => {
        location.href = '../standoff/index.html';
      });
    }
    auth.friendsList.appendChild(row);
  }
}

async function refreshFriends() {
  if (!KOT.online || !KOT.token) {
    renderFriends();
    return;
  }
  try {
    const data = await api('/api/friends?token=' + encodeURIComponent(KOT.token));
    friendCache = data.friends || [];
    renderFriends();
  } catch (e) { /* offline */ }
}

async function addFriend() {
  const friendName = auth.friendInput.value.trim();
  if (!friendName) return;
  if (friendName === currentUser) { toastYou('You can\u2019t add yourself 😅'); return; }

  if (KOT.online) {
    try {
      await api('/api/addfriend', { body: { token: KOT.token, friend: friendName } });
      auth.friendInput.value = '';
      toastYou(`${friendName} added as friend! 🎉 (real account)`, true);
      refreshFriends();
    } catch (err) {
      toastYou(err.message || 'Could not add friend');
    }
    return;
  }

  // offline demo
  if (!loadAccounts()[friendName]) { toastYou('No player named "' + friendName + '" found'); return; }
  const list = getFriends(currentUser);
  if (list.includes(friendName)) { toastYou('Already friends!'); return; }
  list.push(friendName);
  setFriends(currentUser, list);
  auth.friendInput.value = '';
  toastYou(`${friendName} added as friend! 🎉`, true);
  renderFriends();
}

let toastYouTimer = null;
function toastYou(msg, good = false) {
  const box = document.createElement('div');
  box.textContent = msg;
  box.style.cssText = `position:fixed;top:70px;left:50%;transform:translateX(-50%);
    background:${good ? 'rgba(0,176,111,0.9)' : 'rgba(180,40,40,0.9)'};
    color:#fff;padding:9px 20px;border-radius:10px;font-size:14px;z-index:300;`;
  document.body.appendChild(box);
  clearTimeout(toastYouTimer);
  setTimeout(() => box.remove(), 2200);
}

async function logout() {
  if (KOT.online && KOT.token) {
    try { await api('/api/logout', { body: { token: KOT.token } }); } catch (e) {}
  }
  clearSession();
  localStorage.removeItem('beach101_current');
  if (currentUser) localStorage.removeItem(PLAY_KEY(currentUser));
  currentUser = null;
  friendCache = [];
  adminModeOff();
  showAuth();
}

// ---- session persistence + demo seed (browser sometimes wipes storage) ----
function seedDemoAccounts() {
  if (Object.keys(loadAccounts()).length === 0) {
    const fakePass = (p) => btoa(unescape(encodeURIComponent(' beach101-demo::' + p)));
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      Alex: fakePass('fun123'),
      Dimash: fakePass('pass1'),
    }));
    localStorage.setItem('beach101_friends_Alex', JSON.stringify(['Dimash']));
  }
}
function restoreSession() {
  const last = localStorage.getItem('beach101_current');
  if (last && loadAccounts()[last]) {
    currentUser = last;
    showHome();
    return true;
  }
  return false;
}

// wire up
auth.tabs.create.addEventListener('click', () => setAuthMode('create'));
auth.tabs.signin.addEventListener('click', () => setAuthMode('signin'));
auth.form.addEventListener('submit', doAuth);
document.getElementById('add-friend-btn').addEventListener('click', addFriend);
auth.friendInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addFriend(); } });
document.getElementById('play-standoff-btn').addEventListener('click', () => {
  if (currentUser) localStorage.setItem(PLAY_KEY(currentUser), '1');
  location.href = '../standoff/index.html';
});
document.getElementById('play-voxelcraft-btn').addEventListener('click', () => {
  if (currentUser) localStorage.setItem(PLAY_KEY(currentUser), '1');
  location.href = '../game.html';
});
document.getElementById('play-blockblast-btn').addEventListener('click', () => {
  if (currentUser) localStorage.setItem(PLAY_KEY(currentUser), '1');
  location.href = '../blockblast-web/index.html';
});
document.getElementById('blockblast-apk-btn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = '../blockblast-android/build/BlockBlast.apk';
  a.download = 'BlockBlast.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
document.getElementById('play-sherifbtn').addEventListener('click', () => {
  if (currentUser) localStorage.setItem(PLAY_KEY(currentUser), '1');
  location.href = '../web/index.html';
});
document.getElementById('sherif-apk-btn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = '../android/build/SHERIFGUN1.apk';
  a.download = 'SHERIFGUN1.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
document.getElementById('voxelcraft-apk-btn').addEventListener('click', () => {
  // install the real Android APK (com.voxelcraft.app)
  const a = document.createElement('a');
  a.href = '../android/build/VoxelCraft.apk';
  a.download = 'VoxelCraft.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
document.getElementById('apk-btn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = '../standoff2-app.apk';
  a.download = 'standoff2-app.apk';
  document.body.appendChild(a);
  a.click();
  a.remove();
});
document.getElementById('logout-btn').addEventListener('click', logout);
document.getElementById('guest-btn').addEventListener('click', () => {
  currentUser = currentUser || 'Guest';
  showHome();
});

// ---- community game view (hash-based: #game=ID) ----
const gameView = {
  root: document.getElementById('game-view'),
  frame: document.getElementById('game-view-frame'),
  name: document.getElementById('game-view-name'),
};

function showGameView(g) {
  auth.screen.classList.add('hidden');
  auth.home.classList.add('hidden');
  studio.screen.classList.add('hidden');
  studio.intro.classList.add('hidden');
  gameView.name.textContent = `🎮 ${g.name} — by ${g.author}`;
  gameView.frame.srcdoc = injectCSP(g.code, g.allowNet);
  gameView.root.classList.remove('hidden');
}
function hideGameView() {
  gameView.root.classList.add('hidden');
  gameView.frame.srcdoc = '';
  if (currentUser) showHome(); else showAuth();
}
function checkHashGame() {
  const m = location.hash.match(/game=(\d+)/);
  if (!m) return false;
  const g = getPublished().find(x => String(x.id) === m[1]);
  if (!g) { location.hash = ''; return false; }   // 🔒 unapproved games can't be opened by link
  showGameView(g);
  return true;
}
window.addEventListener('hashchange', () => {
  if (!checkHashGame() && !location.hash) hideGameView();
});
document.getElementById('game-view-back').addEventListener('click', () => {
  location.hash = '';
});

// ============================================================
//  ADMIN PANEL — review player games before they go live
// ============================================================
const adminEl = {
  btn: document.getElementById('admin-btn'),
  screen: document.getElementById('admin-screen'),
  list: document.getElementById('admin-list'),
  count: document.getElementById('admin-pending-count'),
  close: document.getElementById('admin-close'),
};

function refreshAdminBtn() {
  if (isAdmin()) {
    adminEl.btn.classList.remove('hidden');
    const waiting = getPending().length;
    adminEl.btn.textContent = waiting > 0 ? `🛡️ Checking games (${waiting})` : '🛡️ Checking games';
    adminEl.btn.classList.toggle('has-pending', waiting > 0);
  } else {
    adminEl.btn.classList.add('hidden');
    adminEl.btn.classList.remove('has-pending');
  }
}

// keep the admin badge live: another tab / new submission updates it
function refreshLive() {
  if (KOT.online) {
    // real server: poll presence + admin queue
    if (KOT.token) refreshFriends();
    if (isAdmin()) {
      loadPendingFromServer();
    }
    if (!document.getElementById('home-screen').classList.contains('hidden')) {
      loadCommunityFromServer();
    }
    return;
  }
  // offline demo mode
  refreshAdminBtn();
  if (isAdmin() && !adminEl.screen.classList.contains('hidden')) renderAdminList();
  if (!document.getElementById('home-screen').classList.contains('hidden')) renderCommunity();
}
window.addEventListener('storage', refreshLive);
setInterval(refreshLive, KOT.online ? 5000 : 2000);

// ---------- server-backed community games ----------
let serverGames = [];
async function loadCommunityFromServer() {
  if (!KOT.online) return;
  try {
    const data = await api('/api/games');
    serverGames = data.games || [];
    renderCommunity();
  } catch (e) { /* ignore */ }
}
function openServerGame(g) {
  gameView.name.textContent = `🎮 ${g.name} — by ${g.author}`;
  gameView.frame.srcdoc = injectCSP(g.code, g.allowNet);
  auth.home.classList.add('hidden');
  auth.screen.classList.add('hidden');
  gameView.root.classList.remove('hidden');
}

// ---------- server-backed admin queue ----------
let serverPending = [];
async function loadPendingFromServer() {
  if (!KOT.online || !KOT.token) return;
  try {
    const data = await api('/api/pending?token=' + encodeURIComponent(KOT.token));
    serverPending = data.pending || [];
    adminEl.count.textContent = `${serverPending.length} waiting`;
    adminEl.btn.textContent = serverPending.length
      ? `🛡️ Checking games (${serverPending.length})`
      : '🛡️ Checking games';
    adminEl.btn.classList.toggle('has-pending', serverPending.length > 0);
    renderAdminList();
  } catch (e) {
    adminEl.list.innerHTML = '<div class="admin-empty">⚠️ ' + (e.message || 'could not load queue') + '</div>';
  }
}
async function adminDecide(id, allow) {
  try {
    await api(allow ? '/api/approve' : '/api/deny', { body: { token: KOT.token, id } });
    toastYou(allow ? '✅ Approved — now live!' : '❌ Rejected', allow);
    await loadPendingFromServer();
    await loadCommunityFromServer();
  } catch (e) {
    toastYou(e.message || 'Action failed');
  }
}

function renderAdminList() {
  const pending = KOT.online ? serverPending : getPending();
  adminEl.count.textContent = `${pending.length} waiting`;
  adminEl.list.innerHTML = '';
  if (pending.length === 0) {
    adminEl.list.innerHTML = '<div class="admin-empty">✅ Nothing waiting — no player games to review right now.</div>';
    return;
  }
  // newest first
  for (let i = pending.length - 1; i >= 0; i--) {
    const g = pending[i];
    const created = typeof g.created === 'number'
      ? new Date(g.created * 1000).toLocaleString()
      : new Date(g.created).toLocaleString();
    const card = document.createElement('div');
    card.className = 'admin-card';
    card.innerHTML = `
      <div class="admin-card-top">
        <div>
          <b>${escapeHtml(g.name)}</b>
          <small>by <span class="admin-author">${escapeHtml(g.author)}</span> · ${created}
            ${g.allowNet ? ' · 🌐 wants internet' : ' · 🔒 no internet'}</small>
        </div>
      </div>
      <div class="admin-actions">
        <button class="adm-allow">✅ 1. Allow</button>
        <button class="adm-deny">❌ 2. Don't allow</button>
        <button class="adm-view">👁️ 3. Look at his HTML</button>
      </div>
      <pre class="admin-code hidden"></pre>`;
    const codeEl = card.querySelector('.admin-code');

    card.querySelector('.adm-allow').addEventListener('click', () => {
      if (KOT.online) { adminDecide(g.id, true); return; }
      const list = getPublished();
      g.approved = true;
      list.push(g);
      setPublished(list);
      setPending(getPending().filter(x => x.id !== g.id));
      renderAdminList();
      refreshAdminBtn();
      renderCommunity();
      toastYou(`✅ "${g.name}" by ${g.author} — APPROVED & live!`, true);
    });

    card.querySelector('.adm-deny').addEventListener('click', () => {
      if (KOT.online) { adminDecide(g.id, false); return; }
      setPending(getPending().filter(x => x.id !== g.id));
      renderAdminList();
      refreshAdminBtn();
      renderCommunity();
      toastYou(`❌ "${g.name}" by ${g.author} — rejected`);
    });

    card.querySelector('.adm-view').addEventListener('click', () => {
      const hidden = codeEl.classList.toggle('hidden');
      if (!hidden) {
        if (KOT.online && g.code === undefined) {
          // fetch full code from the server
          api('/api/pending?token=' + encodeURIComponent(KOT.token))
            .then(d => {
              const full = (d.pending || []).find(x => x.id === g.id);
              codeEl.textContent = full ? full.code.slice(0, 20000) : 'could not load';
            })
            .catch(() => { codeEl.textContent = 'could not load'; });
        } else {
          codeEl.textContent = (g.code || '').slice(0, 20000)
            + ((g.code || '').length > 20000 ? '\n\n… (truncated)' : '');
        }
      }
    });

    adminEl.list.appendChild(card);
  }
}

function openAdmin() {
  if (KOT.online) {
    adminEl.screen.classList.remove('hidden');
    adminEl.list.innerHTML = '<div class="admin-empty">⏳ Loading queue…</div>';
    loadPendingFromServer();
  } else {
    renderAdminList();
    adminEl.screen.classList.remove('hidden');
  }
}
adminEl.btn.addEventListener('click', openAdmin);
adminEl.close.addEventListener('click', () => adminEl.screen.classList.add('hidden'));

// ============================================================
//  🐱🎮 corners overlay — Leave back to launcher
// ============================================================
const kbg = {
  corner: document.getElementById('kbg-corner'),
  overlay: document.getElementById('kbg-overlay'),
  leave: document.getElementById('kbg-leave'),
};
kbg.corner.addEventListener('click', () => kbg.overlay.classList.remove('hidden'));
kbg.leave.addEventListener('click', () => {
  kbg.overlay.classList.add('hidden');
  // if a community game is open, reset it
  location.hash = '';
  gameView.root.classList.add('hidden');
  gameView.frame.srcdoc = '';
  if (currentUser) showHome(); else showAuth();
});

// ============================================================
//  ADMIN — server decides (admin flag on the account)
// ============================================================
const ADMIN_NAME = 'helloo';
const ADMIN_PASS = '12dimash3456789';

function isAdmin() {
  return KOT.online ? KOT.admin : currentUser === ADMIN_NAME;
}
function adminModeOn() {
  document.getElementById('admin-btn').classList.remove('hidden');
}
function adminModeOff() {
  document.getElementById('admin-btn').classList.add('hidden');
}

function seedAdmin() {
  // offline demo only — the real server seeds the admin itself
  if (KOT.online) return;
  const accounts = loadAccounts();
  const encoded = fakePass(ADMIN_PASS);
  if (accounts[ADMIN_NAME] !== encoded) {
    accounts[ADMIN_NAME] = encoded;
    localStorage.setItem(AUTH_KEY, JSON.stringify(accounts));
  }
}

// games pending review (created by players, not admin)
function getPending() {
  try { return JSON.parse(localStorage.getItem('kotgames_pending')) || []; }
  catch (e) { return []; }
}
function setPending(list) {
  localStorage.setItem('kotgames_pending', JSON.stringify(list));
}

// published games list = approved only
function getPublished() {
  try {
    const list = JSON.parse(localStorage.getItem(KOT_GAMES)) || [];
    // 🔒 HARD GATE: only approved games are ever public.
    // Old records without the flag are treated as approved only if authored by admin.
    return list.filter(g => g.approved === true || (g.approved === undefined && g.author === ADMIN_NAME));
  }
  catch (e) { return []; }
}
function setPublished(list) {
  localStorage.setItem(KOT_GAMES, JSON.stringify(list));
}
function getReported() {
  try { return JSON.parse(localStorage.getItem('kotgames_reported')) || []; }
  catch (e) { return []; }
}
function setReported(ids) {
  localStorage.setItem('kotgames_reported', JSON.stringify(ids));
}

// boot lives at the very bottom of this file (after all functions exist)

// ============================================================
//  kotgames STUDIO — write HTML → Run → publish to kotgames
// ============================================================
const KOT_GAMES = 'kotgames_published';
const KOT_DRAFT = 'kotgames_draft';

const STARTER_CODE = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>My Game</title>
<style>
  body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
         background: linear-gradient(135deg,#1b1b2f,#2d1b4e); color:#fff;
         font-family: 'Segoe UI', sans-serif; text-align:center; }
  h1 { font-size: 42px; }
  button { font-size: 20px; padding: 14px 34px; border-radius: 14px; border: none;
           background: #ffb347; color: #222; cursor: pointer; margin: 6px; }
  button:hover { transform: scale(1.06); }
</style>
</head>
<body>
  <div>
    <h1>🎮 My First Game</h1>
    <p>Edit this HTML on the left, then press <b>▶ Run</b> to see it live!</p>
    <button onclick="alert('It works! 🎉')">Click me</button>
    <button onclick="document.body.style.background='linear-gradient(135deg,#0d47a1,#b71c1c)'">Change color</button>
  </div>
</body>
</html>`;

const studio = {
  intro: document.getElementById('studio-intro'),
  screen: document.getElementById('studio-screen'),
  editor: document.getElementById('code-editor'),
  frame: document.getElementById('preview-frame'),
  nameInput: document.getElementById('game-name-input'),
};

// ============================================================
//  SECURITY: sandbox user games
//  1) iframes use sandbox="allow-scripts..." (opaque origin)
//     -> games CANNOT read the launcher's localStorage/DOM
//  2) CSP injected into the game code blocks all network
//     requests (no data theft, no CDN scripts, no miners)
//     unless the author enables "Allow internet in game"
// ============================================================
function injectCSP(code, allowNet) {
  // A08: unless the game was explicitly approved WITH network access
  // (admin ticked it during moderation), everything stays locked down.
  const approvedNet = allowNet === true;
  if (approvedNet) {
    // still prevent the game from framing the launcher or escaping
    const weak = `<meta http-equiv="Content-Security-Policy" content="frame-ancestors 'none'; base-uri 'none'; form-action 'none';">`;
    if (/<head[^>]*>/i.test(code)) {
      return code.replace(/<head[^>]*>/i, `<head>${weak}`);
    }
    return weak + code;
  }
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none';">`;
  if (/<head[^>]*>/i.test(code)) {
    return code.replace(/<head[^>]*>/i, `<head>${csp}`);
  }
  // no <head> — prepend (browsers auto-wrap fragments in head anyway)
  return csp + code;
}

function openStudio() {
  studio.intro.classList.remove('hidden');
}
function startCreating() {
  studio.intro.classList.add('hidden');
  studio.screen.classList.remove('hidden');
  studio.screen.classList.add('open');
  if (!studio.editor.value) {
    studio.editor.value = localStorage.getItem(KOT_DRAFT) || STARTER_CODE;
  }
  runCode();
}
function exitStudio(toHome) {
  studio.screen.classList.add('hidden');
  studio.screen.classList.remove('open');
  studio.intro.classList.add('hidden');
  if (toHome) showHome();
}
function runCode() {
  const allowNet = document.getElementById('allow-net-chk').checked;
  studio.frame.srcdoc = injectCSP(studio.editor.value, allowNet);
}
function openGameLink() {
  const blob = new Blob([studio.editor.value], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) location.href = url;   // popup blocked fallback
}
function saveDraft() {
  localStorage.setItem(KOT_DRAFT, studio.editor.value);
  toastYou('💾 Draft saved!', true);
}
async function publishGame() {
  const check = validateGameName(studio.nameInput.value);
  if (!check.ok) { toastYou(check.error); return; }
  const name = check.name;
  if (!studio.editor.value.includes('<')) { toastYou('Write some HTML code first!'); return; }
  saveDraft();

  if (KOT.online) {
    try {
      const res = await api('/api/publish', {
        body: {
          token: KOT.token,
          gameName: name,
          code: studio.editor.value,
          allowNet: document.getElementById('allow-net-chk').checked,
        },
      });
      toastYou(res.approved
        ? `📢 "${name}" published as ADMIN (live now)`
        : `📨 "${name}" sent for ADMIN review — live after approval 🛡️`, true);
      exitStudio(true);
      await loadCommunityFromServer();
    } catch (err) {
      toastYou(err.message || 'Could not publish');
    }
    return;
  }

  // ---------- offline fallback ----------
  const game = {
    id: Date.now(),
    name,
    author: currentUser,
    code: studio.editor.value,
    allowNet: document.getElementById('allow-net-chk').checked,
    created: new Date().toISOString(),
  };
  if (isAdmin()) {
    const list = getPublished();
    game.approved = true;
    list.push(game);
    setPublished(list);
    toastYou(`📢 "${name}" published as ADMIN (live now)`, true);
  } else {
    const pending = getPending();
    game.approved = false;
    pending.push(game);
    setPending(pending);
    toastYou(`📨 "${name}" sent for ADMIN review 🛡️`, true);
  }
  exitStudio(true);
}

function renderCommunity() {
  const communityList = document.getElementById('community-list');
  if (!communityList) return;

  // server mode: list comes from the server (approved only)
  if (KOT.online) {
    const list = serverGames;
    communityList.innerHTML = '';
    if (list.length === 0) {
      communityList.innerHTML = '<div class="rbx-empty">No community games yet — press 🛠️ <b>Create game</b> to build one!</div>';
      return;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const g = list[i];
      const row = document.createElement('div');
      row.className = 'community-row';
      row.innerHTML = `
        <div class="rbx-avatar">🎮</div>
        <div class="rbx-friend-info">
          <b>${escapeHtml(g.name)}</b>
          <small>by ${escapeHtml(g.author)} · 🔒 sandboxed</small>
        </div>
        <button class="community-play">▶ PLAY</button>
        ${g.author === currentUser ? '' : '<button class="community-report" title="Report">🚩</button>'}`;
      row.querySelector('.community-play').addEventListener('click', () => {
        openServerGame(g);
      });
      const rep = row.querySelector('.community-report');
      if (rep) rep.addEventListener('click', async () => {
        try { await api('/api/report', { body: { token: KOT.token, id: g.id } }); } catch (e) {}
        toastYou('🚩 Reported to admin', true);
        loadCommunityFromServer();
      });
      communityList.appendChild(row);
    }
    return;
  }

  // offline demo mode
  const list = getPublished();
  const reported = getReported();
  const pending = getPending();
  communityList.innerHTML = '';

  // Only APPROVED games are visible to everyone.
  // Your own unapproved submissions show as "waiting for review".
  const myPending = pending.filter(g => g.author === currentUser);
  const visible = list.filter(g => !reported.includes(g.id));

  if (visible.length === 0 && myPending.length === 0) {
    communityList.innerHTML = '<div class="rbx-empty">No community games yet — press 🛠️ <b>Create game</b> to build one!</div>';
    return;
  }

  // waiting-for-review rows first (only you see yours)
  for (const g of myPending) {
    const row = document.createElement('div');
    row.className = 'community-row community-row-pending';
    row.innerHTML = `
      <div class="rbx-avatar">⏳</div>
      <div class="rbx-friend-info">
        <b>${escapeHtml(g.name)}</b>
        <small>by ${escapeHtml(g.author)} · ⏳ WAITING for admin approval</small>
      </div>`;
    communityList.appendChild(row);
  }

  // newest first
  for (let i = visible.length - 1; i >= 0; i--) {
    const g = visible[i];
    const row = document.createElement('div');
    row.className = 'community-row';
    row.innerHTML = `
      <div class="rbx-avatar">🎮</div>
      <div class="rbx-friend-info">
        <b>${escapeHtml(g.name)}</b>
        <small>by ${escapeHtml(g.author)} · ${new Date(g.created).toLocaleDateString()} · 🔒 sandboxed</small>
      </div>
      <button class="community-play">▶ PLAY</button>
      ${g.author === currentUser
        ? '<button class="community-del" title="Delete">🗑️</button>'
        : '<button class="community-report" title="Report this game">🚩</button>'}`;
    row.querySelector('.community-play').addEventListener('click', () => {
      location.hash = 'game=' + g.id;   // opens the game view (survives reloads)
    });
    const del = row.querySelector('.community-del');
    if (del) del.addEventListener('click', () => {
      const updated = getPublished().filter(x => x.id !== g.id);
      setPublished(updated);
      renderCommunity();
      toastYou('Game deleted');
    });
    const rep = row.querySelector('.community-report');
    if (rep) rep.addEventListener('click', () => {
      const ids = getReported();
      if (!ids.includes(g.id)) ids.push(g.id);
      setReported(ids);
      renderCommunity();
      toastYou('🚩 Reported — hidden until a moderator reviews it', true);
    });
    communityList.appendChild(row);
  }
}

// wire up studio
document.getElementById('create-game-btn').addEventListener('click', openStudio);
document.getElementById('start-creating-btn').addEventListener('click', startCreating);
document.getElementById('studio-intro-close').addEventListener('click', () => studio.intro.classList.add('hidden'));
document.getElementById('studio-back-btn').addEventListener('click', () => exitStudio(true));
document.getElementById('run-btn').addEventListener('click', runCode);
document.getElementById('open-link-btn').addEventListener('click', openGameLink);
document.getElementById('save-btn').addEventListener('click', saveDraft);
document.getElementById('publish-btn').addEventListener('click', publishGame);
studio.editor.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = studio.editor.selectionStart, en = studio.editor.selectionEnd;
    studio.editor.value = studio.editor.value.slice(0, s) + '  ' + studio.editor.value.slice(en);
    studio.editor.selectionStart = studio.editor.selectionEnd = s + 2;
  }
});
// auto-save draft while typing (light throttle)
let draftT = null;
studio.editor.addEventListener('input', () => {
  clearTimeout(draftT);
  draftT = setTimeout(() => localStorage.setItem(KOT_DRAFT, studio.editor.value), 600);
});

// ============================================================
//  BOOT — detect the real server, restore session
// ============================================================
(async function boot() {
  await detectServer();

  const statusEl = document.getElementById('server-status');
  if (statusEl) {
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.)/.test(location.hostname);
    if (KOT.online) {
      statusEl.textContent = '🟢 Server online — real accounts & live friends';
      statusEl.className = 'srv-on';
    } else if (isLocal) {
      statusEl.textContent = '🟡 Offline demo mode — run: python3 kotgames_server.py';
      statusEl.className = 'srv-off';
    } else {
      statusEl.textContent = '🎮 Guest mode — accounts are saved in this browser';
      statusEl.className = 'srv-off';
    }
    // Show the matching hint
    const fbHint = document.getElementById('hint-fallback');
    const realHint = document.getElementById('hint-real');
    if (fbHint && realHint) {
      const useFallback = !KOT.online && !isLocal;
      fbHint.style.display = useFallback ? 'block' : 'none';
      realHint.style.display = useFallback ? 'none' : 'block';
    }
  }

  seedDemoAccounts();
  seedAdmin();

  if (KOT.online && KOT.token) {
    try {
      const me = await api('/api/me?token=' + encodeURIComponent(KOT.token));
      currentUser = me.name;
      KOT.admin = !!me.admin;
      if (KOT.admin) adminModeOn();
      startHeartbeat();
      if (!checkHashGame()) showHome();
      return;
    } catch (e) {
      clearSession();
    }
  }

  if (!checkHashGame()) {
    if (!restoreSession()) showAuth();
  }
})();
