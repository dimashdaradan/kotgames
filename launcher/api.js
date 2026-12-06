// ============================================================
//  kotgames API client — talks to kotgames_server.py
//  If the server isn't running, falls back to offline demo mode.
// ============================================================
const API_BASE = (location.protocol.startsWith('http')
  ? location.origin
  : 'http://localhost:8777');

const KOT = {
  token: localStorage.getItem('kotgames_token') || '',
  name: localStorage.getItem('kotgames_name') || '',
  admin: localStorage.getItem('kotgames_admin') === '1',
  online: false,          // is the real server reachable?
  heartbeatTimer: null,
  currentGame: 'Launcher',
};

async function api(path, opts = {}) {
  const url = API_BASE + path;
  const init = { headers: { 'Content-Type': 'application/json' } };
  if (opts.body) {
    init.method = 'POST';
    init.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, init);
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok && data.error) {
    const err = new Error(data.error);
    err.status = res.status;
    throw err;
  }
  return data;
}

// probe the server once at boot
async function detectServer() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const r = await fetch(API_BASE + '/api/online', { signal: ctrl.signal });
    clearTimeout(t);
    KOT.online = r.ok;
  } catch (e) {
    KOT.online = false;
  }
  return KOT.online;
}

function saveSession(data) {
  KOT.token = data.token || '';
  KOT.name = data.name || '';
  KOT.admin = !!data.admin;
  localStorage.setItem('kotgames_token', KOT.token);
  localStorage.setItem('kotgames_name', KOT.name);
  localStorage.setItem('kotgames_admin', KOT.admin ? '1' : '0');
}
function clearSession() {
  KOT.token = '';
  KOT.name = '';
  KOT.admin = false;
  localStorage.removeItem('kotgames_token');
  localStorage.removeItem('kotgames_name');
  localStorage.removeItem('kotgames_admin');
  stopHeartbeat();
}

// ---------- presence heartbeat ----------
function startHeartbeat() {
  stopHeartbeat();
  if (!KOT.online || !KOT.token) return;
  const beat = () => {
    api('/api/heartbeat', { body: { token: KOT.token, game: KOT.currentGame } }).catch(() => {});
  };
  beat();
  KOT.heartbeatTimer = setInterval(beat, 8000);
}
function stopHeartbeat() {
  if (KOT.heartbeatTimer) clearInterval(KOT.heartbeatTimer);
  KOT.heartbeatTimer = null;
}
function setPlaying(gameName) {
  KOT.currentGame = gameName || 'Launcher';
  if (KOT.online && KOT.token) {
    api('/api/heartbeat', { body: { token: KOT.token, game: KOT.currentGame } }).catch(() => {});
  }
}
