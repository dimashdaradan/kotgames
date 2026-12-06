/* ============================================================
   STANDOFF 2 — Web Edition
   3D FPS shooter built with Three.js
   ============================================================ */

'use strict';

// ------------------------------------------------------------
// Globals
// ------------------------------------------------------------
let scene, camera, renderer;
let yawObject, pitchObject;      // player rig
let clock;

const colliders = [];            // AABB list for physics  {min:Vector3, max:Vector3, top}
const worldMeshes = [];          // solid meshes for raycast (bullets, AI line-of-sight)
const enemyMeshes = [];
const tracers = [];
const particles = [];
const enemies = [];

let running = false;
let gameOver = false;

// menu / shop state
let menuMode = true;          // main menu & stores visible
let knifeSwingT = 0;          // knife attack animation timer
let showcase = null;          // 3D character shown on the main menu
let showcaseKnifeHolder = null;
let currentModalKind = null;
const LIGHT_REFS = { hemi: null, sun: null };

// ------------------------------------------------------------
// Player state
// ------------------------------------------------------------
const player = {
  pos: new THREE.Vector3(0, 0, 30),   // feet position
  vel: new THREE.Vector3(),
  onGround: false,
  health: 100, maxHealth: 100,
  armor: 50, maxArmor: 50,
  radius: 0.38,
  height: 1.75,
  eyeHeight: 1.62,
  yaw: Math.PI, pitch: 0,
  kills: 0, shotsFired: 0, shotsHit: 0,
  lastDamageTime: -99,
  dead: false
};

// ------------------------------------------------------------
// Weapons
// ------------------------------------------------------------
const WEAPONS = {
  rifle: {
    name: 'AKR | Assault',
    mag: 30, reserve: 120, ammo: 30,
    damage: 26, headMult: 3,
    fireRate: 0.105,           // sec between shots
    auto: true,
    spreadBase: 0.0045, spreadMax: 0.035, spreadPerShot: 0.006, spreadRecover: 0.09,
    recoilPitch: 0.012, recoilYaw: 0.004,
    reloadTime: 2.1,
    range: 120,
    adsFov: 52, hipFov: 78,
    sound: 'rifle'
  },
  pistol: {
    name: 'USP | Sidearm',
    mag: 12, reserve: 60, ammo: 12,
    damage: 34, headMult: 3.4,
    fireRate: 0.19,
    auto: false,
    spreadBase: 0.003, spreadMax: 0.026, spreadPerShot: 0.008, spreadRecover: 0.1,
    recoilPitch: 0.016, recoilYaw: 0.003,
    reloadTime: 1.5,
    range: 90,
    adsFov: 58, hipFov: 78,
    sound: 'pistol'
  },
  m4: {
    name: 'M4 | Valor',
    mag: 30, reserve: 140, ammo: 30,
    damage: 22, headMult: 3,
    fireRate: 0.085,           // faster than AKR
    auto: true,
    spreadBase: 0.0038, spreadMax: 0.03, spreadPerShot: 0.005, spreadRecover: 0.11,
    recoilPitch: 0.008, recoilYaw: 0.003,
    reloadTime: 1.8,
    range: 120,
    adsFov: 50, hipFov: 78,
    sound: 'rifle'
  },
  knife: {
    name: 'Knife',
    mag: Infinity, reserve: Infinity, ammo: Infinity,
    damage: 55, headMult: 1.6,
    fireRate: 0.42,
    auto: true,
    spreadBase: 0, spreadMax: 0, spreadPerShot: 0, spreadRecover: 0,
    recoilPitch: 0, recoilYaw: 0,
    reloadTime: 0,
    range: 2.7,
    adsFov: 68, hipFov: 78,
    sound: 'knife'
  }
};

/* ------------------------------------------------------------
   Economy: money, save file, shop catalog
   ------------------------------------------------------------ */
const SAVE_KEY = 'so2web_save_v1';
const PROMO_CODE = 'HALLOWEENEND2026';           // secret — not shown anywhere in the UI
const PROMO_DEADLINE = new Date(2026, 10, 29, 23, 59, 59);  // Nov 29 2026

const CATALOG = {
  guns: [
    { id: 'akr',     kind: 'rifle',    name: 'AKR | Assault',    price: 0,   desc: 'Your starter automatic rifle.' },
    { id: 'm4',      kind: 'rifle',    name: 'M4 | Valor',       price: 50,  desc: 'High rate of fire, low recoil. Auto rifle.' },
    { id: 'cKnife',  kind: 'knife',    name: 'Combat Knife',     price: 30,  desc: 'Swift melee blade. Fast close-range kills.' },
    { id: 'gakr',    kind: 'rifleSkin',name: 'Golden AKR Skin',  price: 100, desc: '24K gold plating for your AKR.' }
  ],
  skins: [
    { id: 'skin_default', kind: 'skin', name: 'Default',         price: 0,   color: 0x4a5560, accent: 0x8c3a2e, glove: 0x2f3a44, desc: 'Standard issue operator.' },
    { id: 'skin_urban',   kind: 'skin', name: 'Urban Ghost',     price: 40,  color: 0x6b7680, accent: 0x39434d, glove: 0x23282d, desc: 'Grey urban camouflage.' },
    { id: 'skin_crimson', kind: 'skin', name: 'Crimson Hound',   price: 60,  color: 0x94302c, accent: 0x2b1414, glove: 0x54211f, desc: 'Blood-red tactical armor.' },
    { id: 'skin_gold',    kind: 'skin', name: 'Golden Phantom',  price: 100, color: 0xc2a13a, accent: 0x6d5a1c, glove: 0x8a6b1c, desc: 'Pure gold plating. Flex on them.' }
  ]
};

function findItem(id) {
  return CATALOG.guns.find(i => i.id === id) || CATALOG.skins.find(i => i.id === id) ||
    (id === 'butterfly' ? { id: 'butterfly', kind: 'knife', name: 'Butterfly Knife', price: 0, desc: 'Exclusive premium balisong. Promocode only.' } : null) || null;
}

function defaultSave() {
  return {
    money: 0,
    owned: { akr: true, pistol: true, skin_default: true },
    equipped: { rifle: 'akr', knife: null, skin: 'skin_default', rifleSkin: null },
    promoUsed: false
  };
}
const TEAM = { mode: false, mine: 'thief', score: { thief: 0, police: 0 }, winTarget: 10 };
function otherTeam(t) { return t === 'thief' ? 'police' : 'thief'; }
let SAVE = defaultSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const s = JSON.parse(raw);
    if (s && typeof s === 'object') {
      SAVE = Object.assign(defaultSave(), s);
      SAVE.owned = Object.assign(defaultSave().owned, s.owned || {});
      SAVE.equipped = Object.assign(defaultSave().equipped, s.equipped || {});
    }
  }
} catch (e) { /* storage unavailable — play without persistence */ }

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {}
  updateMoneyUI();
}

function updateMoneyUI() {
  const el = document.getElementById('money-val');
  if (el) el.textContent = SAVE.money;
}

function skinDef(id) {
  return CATALOG.skins.find(i => i.id === id) || CATALOG.skins[0];
}

function knifeDisplayName() {
  if (SAVE.equipped.knife === 'butterfly') return 'Butterfly Knife';
  return 'Combat Knife';
}

/* ============================================================
   LAN MULTIPLAYER — WebRTC data channels via PeerJS
   One player hosts; everyone on the same Wi-Fi joins with a
   room code / shared link. Gameplay traffic stays on the LAN.
   ============================================================ */
const MP = {
  active: false, started: false, isHost: false,
  room: '', myId: '',
  name: 'Player-' + (100 + Math.floor(Math.random() * 900)),
  ws: null,
  members: {},          // id -> name (server-reported presence)
  players: {},          // remote players: id -> {grp, tYaw, hp, name, meshes, animT}
  meshes: [],           // remote avatar meshes (for raycast)
  membersMeta: [],      // server roster [{i, n, m}] — join order preserved
  sendTimer: 0, deaths: 0, lobbyPoll: 0
};

function mpStatus(text) {
  const el = document.getElementById('mp-status');
  if (el) el.textContent = text;
}

function syncLanHostUI() {
  const row = document.getElementById('mp-lanhost');
  if (!row) return;
  const inApp = isInApp();
  row.style.display = inApp ? '' : 'none';
  if (inApp) document.getElementById('mp-lanhost-input').value = mpLanHost();
}

// discovered LAN servers (pushed from the Android app via UDP scan)
function renderFoundServers() {
  const wrap = document.getElementById('mp-found');
  const listEl = document.getElementById('mp-found-list');
  if (!wrap || !listEl) return;
  const hosts = (typeof window.LAN_HOSTS !== 'undefined' && Array.isArray(window.LAN_HOSTS)) ? window.LAN_HOSTS : [];
  wrap.style.display = hosts.length ? '' : 'none';
  listEl.innerHTML = '';
  hosts.forEach(h => {
    const btn = document.createElement('button');
    btn.className = 'mapmini';
    let roomsInfo = '';
    try {
      const rooms = JSON.parse(h.rooms || '[]');
      if (rooms.length) {
        roomsInfo = ' · ' + rooms.map(function(r){ return 'room ' + r.r + ' (' + r.p + '/5)'; }).join(' · ');
      } else {
        roomsInfo = ' · empty';
      }
    } catch (e) { roomsInfo = ''; }
    btn.textContent = '🖥 ' + h.host + roomsInfo;
    btn.addEventListener('click', () => {
      try { localStorage.setItem('so2web_lanhost', h.host); } catch (e) {}
      mpStatus('✅ Server selected: ' + h.host + ' — now join or host a room');
      AudioSys.click(700);
    });
    listEl.appendChild(btn);
  });
}

// keep the discovered list fresh while the multiplayer screen is open
setInterval(() => {
  if (currentModalKind === 'mp') renderFoundServers();
}, 1000);

function mpLobbyRender() {
  const info = document.getElementById('mp-roominfo');
  if (!info) return;
  info.style.display = MP.room && MP.ws ? '' : 'none';
  document.getElementById('mp-code').textContent = MP.room || '—';
  document.getElementById('mp-count').textContent = Math.max(1, 1 + Object.keys(MP.members).length);
  const share = isInApp()
    ? (window.APP_SELF_HOST ? 'http://' + window.APP_SELF_HOST + '  — your phone is running the game server!' : '')
    : window.location.href.split('#')[0] + '#j=' + MP.room;
  document.getElementById('mp-share').textContent = share;
  // map choice highlight (my choice + leader marker)
  const leader = MP.membersMeta && MP.membersMeta.length ? MP.membersMeta[0] : null;
  document.querySelectorAll('#modal-mp .mapmini').forEach(b => {
    const isMine = (SAVE.lastMap || 'sandstone') === b.dataset.map;
    b.classList.toggle('active', isMine);
    b.textContent = b.dataset.map.toUpperCase() + (leader && leader.m === b.dataset.map ? ' 👑' : '');
  });
}
MP.lobbyRender = mpLobbyRender;   // callable both as method and free function

function mpNetSend(msg) {
  if (!MP.ws || MP.ws.readyState !== WebSocket.OPEN) return;
  msg.i = msg.i || MP.myId;
  msg.r = msg.r || MP.room;
  try { MP.ws.send(JSON.stringify(msg)); } catch (e) {}
}

function mpCloseWS() {
  if (MP.ws) {
    try { MP.ws.onclose = null; MP.ws.close(); } catch (e) {}
    MP.ws = null;
  }
}

// Room code: just a shared label — the server routes by it. Everyone is equal.
function mpLanHost() {
  if (location.host) return location.host;                 // browser served over http
  let stored = '';
  try { stored = localStorage.getItem('so2web_lanhost') || ''; } catch (e) {}
  // priority: manual setting → this phone's own embedded server → baked default
  return stored || window.APP_SELF_HOST || window.APP_DEFAULT_HOST || '';
}

function isInApp() { return !location.host; }

function mpConnectWS(room, friendlyLabel) {
  mpCloseWS();
  const lanHost = mpLanHost();
  if (!lanHost) {
    mpStatus('⚠ First set the SERVER ADDRESS (the PC running the game, e.g. 192.168.1.5:8767)');
    return;
  }
  const wsUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://') + lanHost + '/ws';
  let ws;
  try {
    ws = new WebSocket(wsUrl);
  } catch (e) {
    mpStatus('⚠ Cannot connect to the game server (' + e.message + ')');
    return;
  }
  MP.ws = ws;
  mpStatus(friendlyLabel + ' — connecting…');
  ws.onopen = () => {
    MP.myId = mpMyRandomId();
    ws.send(JSON.stringify({
      t: 'join', r: room, i: MP.myId, n: MP.name,
      m: MAP_DEFS[SAVE.lastMap] ? SAVE.lastMap : 'sandstone'
    }));
    mpStatus('✅ ' + friendlyLabel + ' — everyone on your Wi-Fi can join.');
    MP.lobbyRender();
    // app deep-link (standoff2://join/CODE): auto-enter the match
    if (window.__autoMatch) {
      setTimeout(() => {
        if (MP.active && MP.ws === ws && !MP.started) startMPMatch();
      }, 1600);
    }
  };
  ws.onmessage = (e) => {
    let d;
    try { d = JSON.parse(e.data); } catch (err) { return; }
    if (!d || !d.t) return;
    if (d.t === 's') mpApplyState(d.i, d);
    else if (d.t === 'dmg') { if (d.v === MP.myId) damagePlayer(d.d, d.k); }
    else if (d.t === 'shot') mpShowShot(d, d.i);
    else if (d.t === 'die') mpApplyDeath(d, d.i);
    else if (d.t === 'join') {
      if (d.i === MP.myId) return;
      MP.members[d.i] = d.n || 'Player';
      if (d.m) MP.membersMeta.push({ i: d.i, n: d.n, m: d.m });
      addKillFeed('—— ' + (d.n || 'Player') + ' entered the room ——', true);
      MP.lobbyRender();
    } else if (d.t === 'members') {
      // authoritative room roster from the server (join order preserved)
      MP.membersMeta = (d.list || []).slice();
      d.list.forEach(p => { MP.members[p.i] = p.n || 'Player'; });
      MP.lobbyRender();
    } else if (d.t === 'left') {
      const nm = MP.members[d.id] || 'Player';
      MP.membersMeta = (MP.membersMeta || []).filter(p => p.i !== d.id);
      if (MP.players[d.id]) {
        addKillFeed('—— ' + nm + ' left ——', true);
        mpRemoveRemote(d.id);
      }
      delete MP.members[d.id];
      MP.lobbyRender();
    }
  };
  ws.onclose = () => {
    if (MP.ws !== ws) return;
    mpStatus('Lost connection to the game server.');
    MP.started = false;
    if (MP.active && !menuMode && !player.dead) gotoMenu();
  };
  ws.onerror = () => {};
}

// --- host flow (host is just an equal player — everyone relays) ---
function mpHost() {
  AudioSys.init();
  MP.active = true; MP.isHost = true; MP.started = false;
  MP.room = mpRandomRoom(); MP.deaths = 0;
  MP.members = {}; MP.players = {}; MP.meshes = [];
  MP.room = MP.room;
  mpConnectWS(MP.room, 'Creating room ' + MP.room);
  MP.lobbyRender();
}

// --- guest flow ------------------------------------------------
function mpJoin(roomRaw) {
  AudioSys.init();
  const room = (roomRaw || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,10}$/.test(room)) { mpStatus('Enter the room code your friend gave you (e.g. K7X2QA).'); return; }
  MP.active = true; MP.isHost = false; MP.started = false;
  MP.room = room; MP.deaths = 0;
  MP.members = {}; MP.players = {}; MP.meshes = [];
  mpConnectWS(room, 'Joining room ' + room);
  MP.lobbyRender();
}

// --- shared world simulation -----------------------------------
function mpApplyState(id, d) {
  if (!id || id === MP.myId) return;
  let p = MP.players[id];
  if (!p) {
    p = MP.players[id] = {
      name: d.n || 'Player', hp: typeof d.hp === 'number' ? d.hp : 100,
      tYaw: d.yaw || 0, tX: d.x, tY: d.y, tZ: d.z,
      grp: null, meshes: [], plate: null, animT: Math.random() * 10
    };
    mpBuildRemote(id, p, d);
    addKillFeed('—— ' + p.name + ' joined ——', true);
  }
  p.tX = d.x; p.tY = d.y; p.tZ = d.z;
  p.tYaw = d.yaw || p.tYaw;
  if (typeof d.hp === 'number') p.hp = d.hp;
  const prevName = p.name;
  p.name = d.n || p.name;
  // nameplate relabels itself if the operator renamed mid-match
  if (p.grp && p.name !== prevName && p.plate) {
    p.grp.remove(p.plate);
    p.plate = mpNameplate(p.name);
    p.grp.add(p.plate);
  }
  if (p.grp) p.grp.visible = p.hp > 0;
  if (currentModalKind === 'mp') MP.lobbyRender();
}

function mpRemoveRemote(id) {
  const p = MP.players[id];
  if (!p) return;
  if (p.grp) scene.remove(p.grp);
  p.meshes.forEach(m => {
    const i = MP.meshes.indexOf(m);
    if (i >= 0) MP.meshes.splice(i, 1);
  });
  delete MP.players[id];
  if (currentModalKind === 'mp') MP.lobbyRender();
}

function mpRoomHostId(room) { return 'so2web-lan-host-' + String(room || '').toLowerCase(); }
function mpMyRandomId() { return 'so2web-lan-p-' + Math.random().toString(36).slice(2, 10); }
function mpRandomRoom() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = '';
  for (let i = 0; i < 6; i++) r += A[Math.floor(Math.random() * A.length)];
  return r;
}

function mpNameplate(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = '700 32px Rajdhani, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,10,14,0.55)';
  ctx.fillRect(24, 8, 208, 48);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.position.y = 2.4;
  spr.scale.set(1.8, 0.45, 1);
  return spr;
}

function mpBuildRemote(id, p, d) {
  const g = new THREE.Group();
  const col = d.c || 0x4a5560;
  const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x39434d, roughness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x23232a, roughness: 0.45, metalness: 0.5 });

  const body = box(0.62, 1.28, 0.4, bodyMat, 0, 1.0, 0);
  const vest = box(0.66, 0.6, 0.36, vestMat, 0, 1.2, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc9a383, roughness: 0.9 }));
  head.position.y = 1.87;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2.1), bodyMat);
  helmet.position.y = 1.89;
  const gun = box(0.09, 0.12, 0.7, steel, 0.26, 1.25, -0.35);
  const legs = [box(0.2, 0.85, 0.2, bodyMat, -0.16, 0.42, 0), box(0.2, 0.85, 0.2, bodyMat, 0.16, 0.42, 0)];
  [body, vest, head, helmet, gun, ...legs].forEach(m => { m.castShadow = true; g.add(m); });

  const plate = mpNameplate(p.name);
  g.add(plate);
  p.plate = plate;

  const meshes = [body, vest, head, helmet];
  meshes.forEach(m => { m.userData = { mpId: id, part: 'body' }; MP.meshes.push(m); });
  head.userData = { mpId: id, part: 'head' };
  p.grp = g;
  p.meshes = meshes;
  g.position.set(p.tX || 0, p.tY || 0, p.tZ || 0);
  g.rotation.y = p.tYaw;
  scene.add(g);
  updateHUD();
}

function mpUpdateRemotes(dt) {
  for (const id in MP.players) {
    const p = MP.players[id];
    const g = p.grp;
    if (!g) continue;
    const prevX = g.position.x, prevZ = g.position.z;
    g.position.x += (p.tX - g.position.x) * Math.min(1, dt * 10);
    g.position.y += (p.tY - g.position.y) * Math.min(1, dt * 10);
    g.position.z += (p.tZ - g.position.z) * Math.min(1, dt * 10);
    let dy = p.tYaw - g.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    g.rotation.y += dy * Math.min(1, dt * 12);
    const speed = Math.hypot(g.position.x - prevX, g.position.z - prevZ) / Math.max(dt, 0.001);
    if (speed > 0.6 && p.legs) {
      p.animT += dt * 9;
      p.legs[0].rotation.x = Math.sin(p.animT) * 0.55;
      p.legs[1].rotation.x = -Math.sin(p.animT) * 0.55;
    } else if (p.legs) {
      p.legs[0].rotation.x *= 0.8;
      p.legs[1].rotation.x *= 0.8;
    }
  }
}

function mpShowShot(d, pid) {
  if (pid === MP.myId) return;
  const from = new THREE.Vector3(d.fx, d.fy, d.fz);
  const to = new THREE.Vector3(d.tx, d.ty, d.tz);
  addTracer(from, to, 0xff9a55, 220);
  const ear = new THREE.Vector3(player.pos.x, player.pos.y + 1.5, player.pos.z);
  AudioSys.shot(d.k === 'pistol' ? 'pistol' : 'rifle', from.distanceTo(ear));
}

function mpSendShot(kind, from, to) {
  if (!MP.active) return;
  mpNetSend({ t: 'shot', fx: from.x, fy: from.y, fz: from.z, tx: to.x, ty: to.y, tz: to.z, k: kind });
}

function mpSendDamage(victimId, dmg) {
  if (!MP.active) return;
  mpNetSend({ t: 'dmg', v: victimId, d: Math.round(dmg), k: MP.myId });
}

function mpApplyDeath(d, byId) {
  const victim = d.v, killer = d.k || byId;
  // my own death commit was already handled locally in die() — skip the echo
  if (victim === MP.myId) { updateHUD(); return; }
  const vName = (MP.players[victim] && MP.players[victim].name) || 'Player';
  const kName = (killer === MP.myId) ? (MP.name + ' (You)')
    : ((MP.players[killer] && MP.players[killer].name) || 'Player');
  addKillFeed(kName + '  ✖  ' + vName, killer === MP.myId);
  if (MP.players[victim]) { MP.players[victim].hp = 0; if (MP.players[victim].grp) MP.players[victim].grp.visible = false; }
  if (killer === MP.myId) {
    player.kills++; score += 100;
    SAVE.money += 5; saveGame();       // PvP kill bounty
    addKillFeed('Ⓜ +5 kill bounty', true);
  }
  updateHUD();
}

function mpNotifyDie(killerId) {
  MP.deaths++;
  mpNetSend({ t: 'die', k: killerId || '', v: MP.myId });
}

function mpSendState() {
  const s = {
    t: 's',
    x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2),
    yaw: +player.yaw.toFixed(3),
    hp: Math.ceil(Math.max(0, player.health)),
    c: skinDef(SAVE.equipped.skin).color,
    n: MP.name
  };
  mpNetSend(s);
}

function mpRespawn() {
  player.pos.copy(randomSpawn());
  player.vel.set(0, 0, 0);
  player.yaw = Math.atan2(player.pos.x, player.pos.z);   // face the map center
  player.pitch = 0;
  yawObject.position.copy(player.pos);
  player.health = 100; player.armor = 50; player.dead = false;
  document.getElementById('death').classList.add('hidden');
  try { safePointerLock(); } catch (e) {}
  running = true; gameOver = false;
  updateHUD();
  applyTouchVisibility();
}

function mpStop() {
  try { MP.ws && MP.ws.close(); } catch (e) {}
  MP.ws = null;
  Object.keys(MP.players).forEach(id => mpRemoveRemote(id));
  MP.members = {}; MP.meshes = []; MP.membersMeta = [];
  MP.active = false; MP.started = false; MP.isHost = false; MP.room = '';
  mpStatus('Idle');
  setTopBarMode(false);
}

function setTopBarMode(mode) {
  const mp = mode === 'mp' || mode === true;
  const team = mode === 'team';
  const wi = document.getElementById('wave-info');
  const si = document.getElementById('score-info');
  if (wi && wi.childNodes[0]) wi.childNodes[0].textContent = team ? 'THIEF ' : (mp ? 'KILLS ' : 'WAVE ');
  if (si && si.childNodes[0]) si.childNodes[0].textContent = team ? 'POLICE ' : (mp ? 'DOWNS ' : 'SCORE ');
}

// --- MP match --------------------------------------------------
function startMPMatch() {
  AudioSys.init();
  closeModal();
  menuMode = false;
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('death').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  document.body.classList.remove('in-menu', 'paused');
  document.body.classList.add('playing');
  if (showcase) showcase.visible = false;
  MP.started = true;
  // adopt the lobby leader's map (first player who joined the room)
  const first = (MP.membersMeta && MP.membersMeta.length) ? MP.membersMeta[0] : null;
  const leaderMap = (first && first.i !== MP.myId && MAP_DEFS[first.m]) ? first.m : (SAVE.lastMap || 'sandstone');
  const myMap = (SAVE.lastMap || 'sandstone');
  const mapKey = MAP_DEFS[leaderMap] ? leaderMap : MAP_DEFS[myMap] ? myMap : 'sandstone';
  if (builtMapKey !== mapKey) {
    buildMap(mapKey);
    addKillFeed('— MAP: ' + MAP_DEFS[mapKey].name + ' (from room leader) —', true);
  } else {
    addKillFeed('— MAP: ' + MAP_DEFS[mapKey].name + ' —', true);
  }
  SAVE.lastMap = mapKey; saveGame();
  player.pos.copy(randomSpawn());
  player.vel.set(0, 0, 0);
  player.yaw = Math.atan2(player.pos.x, player.pos.z);   // face the map center
  player.pitch = 0;
  player.health = 100; player.armor = 50; player.dead = false;
  yawObject.position.copy(player.pos);
  currentWeaponKey = selectPrimaryKey();
  applyWeaponVisibility();
  if (weaponGroup) weaponGroup.visible = true;
  score = 0; player.kills = 0; MP.deaths = 0;
  wave = 1; enemiesToSpawn = 0; betweenWaves = false;
  setTopBarMode(true);
  try { safePointerLock(); } catch (e) {}
  running = true; gameOver = false;
  updateHUD();
  updateAcBadge();
  applyTouchVisibility();
}

let currentWeaponKey = 'rifle';
let nextFireTime = 0;
let reloading = false;
let reloadEndTime = 0;
let aiming = false;
let rmbHeld = false;          // right mouse button
let semiLatch = false;        // semi-auto needs a re-press
let currentSpread = 0;
let weaponGroup, muzzleFlash, muzzlePoint;

// view-model recoil / bob
let gunRecoil = 0, gunBobT = 0;

// ------------------------------------------------------------
// Input
// ------------------------------------------------------------
const keys = {};
let mouseDown = false;
const domElement = document.getElementById('game-container');

// ------------------------------------------------------------
// Audio (WebAudio synth — no external files)
// ------------------------------------------------------------
const AudioSys = {
  ctx: null,
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  },
  noiseBuffer: null,
  getNoise() {
    if (!this.noiseBuffer) {
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  },
  shot(kind = 'rifle', dist = 0) {
    if (!this.ctx) return;
    const vol = Math.max(0.05, 0.5 - dist * 0.004);
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = kind === 'rifle' ? 2600 : 3000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'rifle' ? 0.22 : 0.14));
    src.connect(filt).connect(gain).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.3);

    // low thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.frequency.setValueAtTime(kind === 'rifle' ? 160 : 220, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    og.gain.setValueAtTime(vol * 0.8, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.15);
  },
  hit(head) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(head ? 1400 : 900, t);
    osc.frequency.exponentialRampToValueAtTime(head ? 700 : 500, t + 0.07);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.1);
  },
  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.18);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.22);
  },
  click(freq = 600) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.06);
  },
  kill() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t + i * 0.07);
      g.gain.linearRampToValueAtTime(0.14, t + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.25);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.3);
    });
  },
  swing() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, t);
    filt.frequency.exponentialRampToValueAtTime(500, t + 0.16);
    filt.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(filt).connect(g).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.2);
  }
};

// ------------------------------------------------------------
// Additional game state
// ------------------------------------------------------------
let wave = 1;
let score = 0;
let enemiesToSpawn = 0;
let spawnTimer = 0;
let waveBreakTimer = 0;
let betweenWaves = false;
let muzzleLight;

// ============================================================
// INIT
// ============================================================
function init() {
  clock = new THREE.Clock();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc9b382);
  scene.fog = new THREE.Fog(0xc9b382, 40, 130);

  camera = new THREE.PerspectiveCamera(WEAPONS.rifle.hipFov, window.innerWidth / window.innerHeight, 0.05, 300);

  // Player rig: yaw (feet) -> pitch (camera)
  yawObject = new THREE.Object3D();
  pitchObject = new THREE.Object3D();
  pitchObject.position.y = player.eyeHeight;
  pitchObject.add(camera);
  yawObject.add(pitchObject);
  yawObject.position.copy(player.pos);
  scene.add(yawObject);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  domElement.prepend(renderer.domElement);

  buildLights();
  buildWeaponModel();
  buildMap(SAVE.lastMap || 'sandstone');

  // events
  window.addEventListener('resize', onResize);
  document.addEventListener('keydown', e => { keys[e.code] = true; onKeyDown(e); });
  document.addEventListener('keyup', e => { keys[e.code] = false; updateAimState(); });
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', onPointerLockChange);

  document.getElementById('btn-play').addEventListener('click', () => openModal('maps'));
  document.getElementById('btn-resume').addEventListener('click', resumeFromPause);
  document.getElementById('btn-restart').addEventListener('click', restartGame);
  document.getElementById('btn-menu').addEventListener('click', gotoMenu);
  document.getElementById('btn-pause-menu').addEventListener('click', gotoMenu);

  // store / promo / inventory
  document.getElementById('btn-gun-store').addEventListener('click', () => openModal('guns'));
  document.getElementById('btn-skin-store').addEventListener('click', () => openModal('skins'));
  document.getElementById('btn-promo').addEventListener('click', () => openModal('promo'));
  document.getElementById('btn-inventory').addEventListener('click', () => openModal('inventory'));
  document.getElementById('btn-multiplayer').addEventListener('click', () => openModal('mp'));
  document.getElementById('btn-mp-host').addEventListener('click', () => { try { window.__mpAutoJoin = false; } catch (e) {} mpHost(); });
  document.getElementById('btn-mp-join').addEventListener('click', () => mpJoin(document.getElementById('mp-room').value));
  document.getElementById('btn-mp-lanhost').addEventListener('click', () => {
    const v = (document.getElementById('mp-lanhost-input').value || '').trim();
    if (!v) return;
    try { localStorage.setItem('so2web_lanhost', v); } catch (e) {}
    mpStatus('✅ Server address saved: ' + v);
  });
  document.getElementById('mp-room').addEventListener('keydown', e => {
    if (e.key === 'Enter') mpJoin(document.getElementById('mp-room').value);
    e.stopPropagation();
  });
  document.getElementById('btn-mp-enter').addEventListener('click', () => { startMPMatch(); closeModal(); });
  window.addEventListener('beforeunload', () => { try { mpCloseWS(); } catch (e) {} });
  // settings: gear + phone buttons + anticheat badge + operator profile
  document.getElementById('btn-settings').addEventListener('click', () => openModal('settings'));
  document.getElementById('btn-pause-map').addEventListener('click', () => openModal('maps'));
  document.getElementById('team-thief').addEventListener('click', () => { if (!TEAM.screenLock) startTeamMatch('thief'); });
  document.getElementById('team-police').addEventListener('click', () => { if (!TEAM.screenLock) startTeamMatch('police'); });
  document.getElementById('btn-pause-settings').addEventListener('click', () => openModal('settings'));
  document.getElementById('btn-profile').addEventListener('click', () => openModal('profile'));
  document.getElementById('btn-profile-save').addEventListener('click', applyProfileSave);
  document.getElementById('btn-profile-clear').addEventListener('click', applyProfileClear);
  ['prof-name', 'prof-old', 'prof-new', 'prof-confirm'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') applyProfileSave();
      e.stopPropagation();
    });
  });
  document.getElementById('btn-touch-toggle').addEventListener('click', toggleTouchControls);
  document.getElementById('btn-touch-customize').addEventListener('click', enterCustomize);
  document.getElementById('btn-customize-done').addEventListener('click', exitCustomizeSave);
  document.getElementById('btn-customize-reset').addEventListener('click', resetTouchLayout);
  document.getElementById('btn-ac-badge').addEventListener('click', toggleAcBadge);
  document.querySelectorAll('#modal-mp .mapmini').forEach(b => {
    b.addEventListener('click', () => {
      SAVE.lastMap = b.dataset.map; saveGame(); updateHUD();
      mpNetSend({ t: 'map', m: b.dataset.map });
      MP.lobbyRender();
      AudioSys.click(700);
    });
  });
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  document.getElementById('btn-promo-apply').addEventListener('click', applyPromo);
  document.getElementById('promo-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') applyPromo();
    e.stopPropagation();   // don't trigger game hotkeys while typing
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('modal').classList.contains('open')) closeModal();
  });

  // surface any runtime error while a shop modal is open (helps remote debugging)
  window.addEventListener('error', ev => {
    const m = document.getElementById('modal-msg');
    if (m && document.getElementById('modal').classList.contains('open')) {
      m.style.color = '#ff7777';
      m.textContent = '⚠ Error: ' + (ev.message || 'unknown') + ' (line ' + ev.lineno + ' in game.js)';
    }
  });

  // boot the menu
  buildShowcase();
  refreshShowcaseKnife();
  applySkinColors();
  updateMoneyUI();
  initTouchUI();
  applyProfile();          // operator name + 🔒 state (from device storage)
  gotoMenu();

  // join link (#j=CODE) — prefill & auto-connect
  const autoRoom = (location.hash.match(/j=([A-Za-z0-9]{4,12})/) || [])[1];
  if (autoRoom) {
    window.__autoMatch = true;   // invite link: join AND auto-enter the match
    openModal('mp');
    document.getElementById('mp-room').value = autoRoom.toUpperCase();
    // in APP mode the page must wait for MainActivity to inject APP_SELF_HOST
    if (isInApp()) {
      const joinWhenReady = (attempt) => {
        if (window.APP_SELF_HOST !== undefined || window.APP_DEFAULT_HOST === undefined || attempt >= 20) {
          mpJoin(autoRoom);
        } else {
          setTimeout(() => joinWhenReady(attempt + 1), 200);
        }
      };
      joinWhenReady(0);
    } else {
      mpJoin(autoRoom);
    }
    history.replaceState(null, '', location.pathname + location.search);
  }

  animate();
}

function buildLights() {
  const hemi = new THREE.HemisphereLight(0xfff2d8, 0x8a6f4a, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d0, 1.05);
  sun.position.set(35, 55, -20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  scene.add(new THREE.AmbientLight(0x444444, 0.25));

  muzzleLight = new THREE.PointLight(0xffd27a, 0, 14);
  scene.add(muzzleLight);

  LIGHT_REFS.hemi = hemi;
  LIGHT_REFS.sun = sun;
}

// ------------------------------------------------------------
// Main-menu showcase: your operator + platform (right side of menu)
// ------------------------------------------------------------
const mats = { ui: null };   // showcase materials (tinted by skin)

function buildShowcase() {
  if (showcase) return;
  const S = skinDef(SAVE.equipped.skin);
  showcase = new THREE.Group();
  showcaseKnifeHolder = new THREE.Group();
  showcase.position.set(10, 0, 26);

  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.9, 0.12, 36),
    new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.55, metalness: 0.35 })
  );
  platform.position.y = -0.01;
  platform.receiveShadow = true;
  showcase.add(platform);

  const bodyMat = new THREE.MeshStandardMaterial({ color: S.color, roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({ color: S.accent, roughness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xc9a383, roughness: 0.9 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: S.color, roughness: 0.75 });
  const armMat = new THREE.MeshStandardMaterial({ color: S.color, roughness: 0.8 });
  const legMat = new THREE.MeshStandardMaterial({ color: S.color, roughness: 0.85 });
  const gloveMat2 = new THREE.MeshStandardMaterial({ color: S.glove, roughness: 0.8 });
  mats.ui = { body: bodyMat, vest: vestMat, helmet: helmetMat, arm: armMat, leg: legMat, glove: gloveMat2 };

  const chars = new THREE.Group();
  chars.position.y = 0.06;

  const body = box(0.62, 1.28, 0.4, bodyMat, 0, 1.0, 0);
  const vest = box(0.66, 0.6, 0.36, vestMat, 0, 1.2, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), headMat);
  head.position.y = 1.87;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 12, 0, Math.PI * 2, 0, Math.PI / 2.1), helmetMat);
  helmet.position.y = 1.89;
  const rightArm = box(0.16, 0.9, 0.16, armMat, 0.42, 1.15, 0);
  rightArm.rotation.x = -0.52;                    // bent — holds the knife
  const leftArm = box(0.16, 0.9, 0.16, armMat, -0.42, 1.15, 0);
  leftArm.rotation.x = 0.25;
  const legs = [box(0.2, 0.85, 0.2, legMat, -0.16, 0.42, 0), box(0.2, 0.85, 0.2, legMat, 0.16, 0.42, 0)];
  [body, vest, head, helmet, rightArm, leftArm, ...legs].forEach(m => m.castShadow = true);
  chars.add(body, vest, head, helmet, rightArm, leftArm, ...legs, showcaseKnifeHolder);

  showcase.add(chars);
  scene.add(showcase);

  // warm key light on the character
  const key = new THREE.PointLight(0xffe9c0, 1.15, 11);
  key.position.set(8.6, 4.6, 29.4);
  scene.add(key);
}

// Attach the equipped knife to the showcase character's right hand
function refreshShowcaseKnife() {
  if (!showcaseKnifeHolder) return;
  while (showcaseKnifeHolder.children.length) showcaseKnifeHolder.remove(showcaseKnifeHolder.children[0]);
  showcaseKnifeHolder.rotation.set(0, 0, 0);
  showcaseKnifeHolder.position.set(0, 0, 0);
  const holder = showcaseKnifeHolder;
  const arm = showcase.children[1] && showcase.children[1].children;
  // find the right arm inside chars
  const chars = showcase.children[1];
  if (chars) {
    const hand = chars.children.find(c => c.isMesh && c.geometry &&
      c.position.x > 0.3 && c.position.y > 1.0);
    if (hand) {
      holder.position.set(0, -0.47, 0);
      hand.add(holder);
    }
  }
  if (!SAVE.equipped.knife) return;
  const k = buildKnifeGroup();
  k.group.children.forEach(c => c.visible = false);
  const want = SAVE.equipped.knife === 'butterfly' ? k.bfly : k.combat;
  if (want) {
    k.group.rotation.x = -Math.PI / 2;   // blade continues along the forearm
    holder.add(k.group);
  }
}

// ------------------------------------------------------------
// Textures (canvas-generated — dusty / crate style)
// ------------------------------------------------------------
function makeCanvasTexture(w, h, drawFn, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

function noiseOverlay(ctx, w, h, alpha) {
  for (let i = 0; i < w * h / 22; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

const TEX = {};
function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  return c;
}
function canvasTexture(c) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
function buildTextures() {
  const sandDraw = (ctx, w, h) => {
    ctx.fillStyle = '#b89b64'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const s = 2 + Math.random() * 5;
      ctx.fillStyle = `rgba(${140 + Math.random() * 60 | 0},${110 + Math.random() * 50 | 0},${60 + Math.random() * 30 | 0},${0.25 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    noiseOverlay(ctx, w, h, 0.15);
  };
  const paleDraw = (ctx, w, h) => {
    ctx.fillStyle = '#ded2b8'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      const s = 2 + Math.random() * 5;
      ctx.fillStyle = `rgba(${190 + Math.random() * 40 | 0},${180 + Math.random() * 40 | 0},${140 + Math.random() * 40 | 0},${0.3 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(110,190,200,${0.05 + Math.random() * 0.1})`;
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 3 + Math.random() * 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    noiseOverlay(ctx, w, h, 0.08);
  };
  const grassDraw = (ctx, w, h) => {
    ctx.fillStyle = '#7f9b52'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${130 + Math.random() * 50 | 0},${60 + Math.random() * 40 | 0},${0.3 + Math.random() * 0.35})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 3 + Math.random() * 5);
    }
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(150,190,110,${0.25 + Math.random() * 0.3})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y); ctx.lineTo(x + Math.random() * 4 - 2, y - 3 - Math.random() * 3);
      ctx.stroke();
    }
    noiseOverlay(ctx, w, h, 0.08);
  };
  TEX.ground = new THREE.CanvasTexture(makeCanvas(256, 256, sandDraw));
  TEX.ground.wrapS = TEX.ground.wrapT = THREE.RepeatWrapping;
  TEX.groundPale = new THREE.CanvasTexture(makeCanvas(256, 256, paleDraw));
  TEX.groundPale.wrapS = TEX.groundPale.wrapT = THREE.RepeatWrapping;
  TEX.groundGrass = new THREE.CanvasTexture(makeCanvas(256, 256, grassDraw));
  TEX.groundGrass.wrapS = TEX.groundGrass.wrapT = THREE.RepeatWrapping;

  TEX.wall = canvasTexture(makeCanvas(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c7b184'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,70,40,.35)'; ctx.lineWidth = 2;
    const bh = 16;
    for (let y = 0; y < h; y += bh) {
      const off = (y / bh) % 2 ? 24 : 0;
      for (let x = -24; x < w + 24; x += 48) {
        ctx.strokeRect(x + off + 1, y + 1, 46, bh - 2);
        ctx.fillStyle = `rgba(96,74,42,${0.04 + Math.random() * 0.06})`;
        ctx.fillRect(x + off + 1, y + 1, 46, bh - 2);
      }
    }
    noiseOverlay(ctx, w, h, 0.12);
  }));

  TEX.crate = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#a37c3f'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6f5226'; ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, 6); ctx.lineTo(w - 6, h - 6);
    ctx.moveTo(w - 6, 6); ctx.lineTo(6, h - 6);
    ctx.stroke();
    noiseOverlay(ctx, w, h, 0.15);
  });

  TEX.metal = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#5f6a72'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.1})`;
      ctx.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2);
    }
    noiseOverlay(ctx, w, h, 0.1);
  });
}

// ------------------------------------------------------------
// MAPS: sandstone / breeze / training
// ------------------------------------------------------------
const MAP_DEFS = {
  sandstone: { key: 'sandstone', name: 'SANDSTONE', desc: 'Classic dusty courtyard — mid-fight central', sky: 0xc9b382, fogN: 40, fogF: 130, sunI: 1.05, sunC: 0xfff0d0, hemiSky: 0xfff2d8, hemiGr: 0x8a6f4a, ground: 'sand', groundTint: 0xffffff, wallTint: 0xffffff, crateTint: 0xffffff, obstacleTint: 0xffffff, skyline: 0xa8956c, half: 44, wallH: 9 },
  breeze:    { key: 'breeze', name: 'BREEZE', desc: 'Bright coastal town — tall towers, open sightlines', sky: 0x8fd0ea, fogN: 55, fogF: 150, sunI: 1.2, sunC: 0xffffff, hemiSky: 0xdff4ff, hemiGr: 0x7a95a8, ground: 'pale', groundTint: 0xffffff, wallTint: 0xb9d6e2, crateTint: 0x9fd4e8, obstacleTint: 0xffffff, skyline: 0xbfd9e6, half: 44, wallH: 10 },
  training:  { key: 'training', name: 'TRAINING OUTSIDE', desc: 'Open grass range with practice targets', sky: 0xcfe6ff, fogN: 80, fogF: 200, sunI: 1.2, sunC: 0xfffbe8, hemiSky: 0xffffff, hemiGr: 0x6d8050, ground: 'grass', groundTint: 0xffffff, wallTint: 0xa2abb3, crateTint: 0xbfd49a, obstacleTint: 0xffffff, skyline: 0xb9c6b0, half: 40, wallH: 6 }
};

const LAYOUTS = {
  sandstone: {
    buildings: [
      [0, -2, 20, 5.5, 12],      // main central block
      [0, -2, 6, 7.5, 5],        // tall tower through roof
      [-28, -14, 14, 6, 10],
      [30, 12, 12, 6.5, 14],
      [-24, 24, 12, 5, 12],
      [26, -26, 12, 7, 10]
    ],
    slabs: [[0, -2, 21, 5.5, 1, 13]],
    innerWalls: [[-14, -22, 16, 4, 1.2], [16, 8, 1.2, 4, 18], [-8, 14, 1.2, 3.5, 14]],
    crates: [[-8, -12], [-6.5, -12], [-7, -10.5], [10, -20], [11.5, -20], [10.7, -20], [18, -6], [19.5, -6], [18.7, -6], [-20, 6], [-21.5, 6], [-20.7, 6], [6, 20], [7.5, 20], [6.7, 20], [-30, 0], [-31.5, 0], [22, 22], [23.5, 22], [-34, -30], [34, 30], [0, 34], [-2, 34], [36, -18], [-36, 14]],
    barriers: [[-2, 26, 6, 1.4, 0.6], [12, -10, 0.6, 1.4, 6], [-16, -4, 6, 1.4, 0.6]],
    barrels: [[-13, -30], [-12.2, -29], [31, -8], [-33, 32], [15, 33], [40, 2]],
    targets: null
  },
  breeze: {
    buildings: [
      [0, -8, 28, 6, 12],
      [0, 12, 8, 10, 8],
      [-28, 10, 12, 5, 10],
      [30, -18, 14, 6, 10]
    ],
    slabs: [[0, -8, 29, 6, 1, 13]],
    innerWalls: [[0, 22, 18, 4, 1.2], [15, 0, 1.2, 4, 16], [-16, -20, 1.2, 3.5, 12]],
    crates: [[-10, -16], [-8.5, -16], [-9.2, -14.8], [8, -18], [9.5, -18], [8.7, -18], [20, -28], [21.5, -28], [-20, 18], [-21.5, 18], [-20.7, 18], [6, 26], [7.5, 26], [-30, -6], [33, 26]],
    barriers: [[-12, 30, 6, 1.4, 0.6], [10, -14, 0.6, 1.4, 6], [-2, -30, 6, 1.4, 0.6]],
    barrels: [[-14, 32], [-12.8, 31], [26, -30], [-33, -28], [36, 8]],
    targets: null
  },
  training: {
    buildings: [],
    slabs: [],
    innerWalls: [[0, -20, 18, 3, 1.2], [14, 10, 1.2, 3, 14], [-14, 10, 1.2, 3, 14]],
    crates: [[-8, 8], [-9.5, 8], [-8.7, 9.2], [8, 20], [9.5, 20], [-20, -14], [-21.5, -14], [20, -14], [21.5, -14], [0, -28], [-2, -28]],
    barriers: [[-6, 16, 6, 1.4, 0.6], [6, 16, 6, 1.4, 0.6]],
    barrels: [[-32, 22], [33, -20]],
    targets: [[-16, -30], [-8, -30], [0, -30], [8, -30], [16, -30], [-24, -30], [24, -30]]
  }
};

function randomSpawn() {
  const S = (MAP_DEFS[builtMapKey] || MAP_DEFS.sandstone).half - 5;
  const pts = [
    new THREE.Vector3(-S, 0, -S), new THREE.Vector3(S, 0, -S),
    new THREE.Vector3(-S, 0, S), new THREE.Vector3(S, 0, S),
    new THREE.Vector3(0, 0, -S), new THREE.Vector3(-S, 0, 0),
    new THREE.Vector3(S, 0, 0), new THREE.Vector3(0, 0, S)
  ];
  return pts[Math.floor(Math.random() * pts.length)].clone();
}

function addBox(x, y, z, w, h, d, material, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mapRoot.add(mesh);
  if (!opts.noCollide) {
    colliders.push({
      min: new THREE.Vector3(x - w / 2, y, z - d / 2),
      max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
      top: y + h
    });
  }
  if (!opts.noRay) worldMeshes.push(mesh);
  return mesh;
}

function mat(tex, color, rough) {
  return new THREE.MeshStandardMaterial({ map: tex, color: color || 0xffffff, roughness: rough ?? 0.9, metalness: 0.02 });
}

let mapRoot = null;
let builtMapKey = null;

function clearMap() {
  if (mapRoot) { scene.remove(mapRoot); mapRoot = null; }
  colliders.length = 0;
  worldMeshes.length = 0;
}

function setScenePalette(def) {
  scene.background = new THREE.Color(def.sky);
  scene.fog = new THREE.Fog(def.sky, def.fogN, def.fogF);
  if (LIGHT_REFS.hemi) {
    LIGHT_REFS.hemi.color.setHex(def.hemiSky);
    LIGHT_REFS.hemi.groundColor.setHex(def.hemiGr);
    LIGHT_REFS.hemi.intensity = def.key === 'training' ? 1.0 : 0.85;
  }
  if (LIGHT_REFS.sun) {
    LIGHT_REFS.sun.color.setHex(def.sunC);
    LIGHT_REFS.sun.intensity = def.sunI;
  }
}

function buildMap(key) {
  const def = MAP_DEFS[key] || MAP_DEFS.sandstone;
  const L = LAYOUTS[def.key];
  builtMapKey = def.key;
  clearMap();
  mapRoot = new THREE.Group();
  scene.add(mapRoot);
  if (!TEX.groundGrass) buildTextures();

  // ground
  const gtex = def.ground === 'sand' ? TEX.ground : def.ground === 'pale' ? TEX.groundPale : TEX.groundGrass;
  const groundMat = mat(gtex, def.groundTint, 0.95);
  groundMat.map.repeat.set(26, 26);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  mapRoot.add(ground);
  worldMeshes.push(ground);
  colliders.push({ min: new THREE.Vector3(-60, -1, -60), max: new THREE.Vector3(60, 0, 60), top: 0 });

  const wallMat = mat(TEX.wall, def.wallTint);
  const crateMat = mat(TEX.crate, def.crateTint);
  const metalMat = mat(TEX.metal, def.obstacleTint, 0.55);
  const concrete = new THREE.MeshStandardMaterial({ color: def.skyline, roughness: 0.92 });

  // perimeter walls
  const T = 1.5, H = def.wallH, HALF = def.half;
  addBox(0, 0, -HALF, HALF * 2, H, T, wallMat);
  addBox(0, 0, HALF, HALF * 2, H, T, wallMat);
  addBox(-HALF, 0, 0, T, H, HALF * 2, wallMat);
  addBox(HALF, 0, 0, T, H, HALF * 2, wallMat);

  // buildings & slabs
  (L.buildings || []).forEach(([x, z, w, h, d]) => addBox(x, 0, z, w, h, d, wallMat));
  (L.slabs || []).forEach(([x, z, w, y, h, d]) => addBox(x, y, z, w, h, d, concrete));

  // inner walls
  (L.innerWalls || []).forEach(([x, z, w, h, d]) => addBox(x, 0, z, w, h, d, wallMat));

  // crates (every 3rd stacked)
  (L.crates || []).forEach(([x, z], i) => {
    const s = 1.9;
    addBox(x, 0, z, s, s, s, crateMat);
    if (i % 3 === 0) addBox(x, s, z, s * 0.95, s * 0.95, s * 0.95, crateMat);
  });

  // metal barriers
  (L.barriers || []).forEach(([x, z, w, h, d]) => addBox(x, 0, z, w, h, d, metalMat));

  // barrels
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x9c3d2e, roughness: 0.6, metalness: 0.3 });
  (def.key === 'breeze' ? new THREE.MeshStandardMaterial({ color: 0x2e6e8c, roughness: 0.6, metalness: 0.3 }) : barrelMat);
  const bMat = def.key === 'breeze' ? new THREE.MeshStandardMaterial({ color: 0x2e6e8c, roughness: 0.6, metalness: 0.3 }) : barrelMat;
  const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.15, 14);
  (L.barrels || []).forEach(([x, z]) => {
    const b = new THREE.Mesh(barrelGeo, bMat);
    b.position.set(x, 0.58, z);
    b.castShadow = true; b.receiveShadow = true;
    mapRoot.add(b);
    worldMeshes.push(b);
    colliders.push({ min: new THREE.Vector3(x - 0.45, 0, z - 0.45), max: new THREE.Vector3(x + 0.45, 1.15, z + 0.45), top: 1.15 });
  });

  // training-range targets
  if (L.targets) {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6b6f66, roughness: 0.8 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xd94b3f, roughness: 0.7 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 0.7 });
    L.targets.forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), postMat);
      post.position.set(x, 0.6, z);
      post.castShadow = true;
      mapRoot.add(post);
      worldMeshes.push(post);
      colliders.push({ min: new THREE.Vector3(x - 0.1, 0, z - 0.1), max: new THREE.Vector3(x + 0.1, 1.2, z + 0.1), top: 1.2 });
      const board = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.07, 20), boardMat);
      board.rotation.x = Math.PI / 2;
      board.position.set(x, 1.55, z);
      mapRoot.add(board);
      worldMeshes.push(board);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.075, 20), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 1.55, z + 0.002);
      mapRoot.add(ring);
    });
  }

  // distant skyline boxes for atmosphere
  const skyMat = new THREE.MeshStandardMaterial({ color: def.skyline, roughness: 1 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 70 + Math.random() * 22;
    const h = 8 + Math.random() * 16;
    const m = new THREE.Mesh(new THREE.BoxGeometry(6 + Math.random() * 8, h, 6 + Math.random() * 8), skyMat);
    m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    mapRoot.add(m);
  }

  setScenePalette(def);
}

// ------------------------------------------------------------
// Weapon view models (procedural: AKR / M4 / pistol / knives)
// ------------------------------------------------------------
function box(w, h, d, m, x, y, z, rx) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  if (rx) mesh.rotation.x = rx;
  return mesh;
}
function cyl(r, len, seg, m, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

function buildRifleModel(gunMat, woodMat, darkMat) {
  const g = new THREE.Group();
  g.add(box(0.075, 0.1, 0.62, gunMat, 0, 0, -0.24));          // body
  g.add(cyl(0.016, 0.4, 10, darkMat, 0, 0.012, -0.72));       // barrel
  g.add(cyl(0.012, 0.24, 8, darkMat, 0, 0.045, -0.6));        // gas tube
  g.add(box(0.06, 0.055, 0.26, woodMat, 0, 0.008, -0.55));    // handguard
  g.add(box(0.055, 0.2, 0.09, gunMat, 0, -0.12, -0.14, 0.45));// mag
  g.add(box(0.06, 0.11, 0.3, woodMat, 0, -0.02, 0.16));       // stock
  g.add(box(0.05, 0.12, 0.055, darkMat, 0, -0.1, -0.02, -0.4));// grip
  g.add(box(0.012, 0.05, 0.012, darkMat, 0, 0.075, -0.68));   // front sight
  g.add(box(0.05, 0.03, 0.014, darkMat, 0, 0.07, -0.2));      // rear sight
  return g;
}

function buildM4Model(m4Mat, darkMat) {
  const g = new THREE.Group();
  g.add(box(0.07, 0.09, 0.6, m4Mat, 0, 0, -0.22));            // body
  g.add(cyl(0.014, 0.42, 10, darkMat, 0, 0.005, -0.7));       // barrel
  g.add(box(0.062, 0.06, 0.3, darkMat, 0, 0.005, -0.5));      // handguard
  g.add(box(0.05, 0.16, 0.075, m4Mat, 0, -0.11, -0.12));      // mag
  g.add(box(0.05, 0.09, 0.26, m4Mat, 0, -0.01, 0.2));         // stock
  g.add(box(0.05, 0.11, 0.05, darkMat, 0, -0.09, -0.01, -0.4));// grip
  g.add(box(0.014, 0.045, 0.02, darkMat, 0, 0.065, -0.62));   // front sight
  g.add(box(0.04, 0.028, 0.02, darkMat, 0, 0.06, -0.16));     // rear sight
  return g;
}

function buildPistolGroup(gunMat, darkMat) {
  const g = new THREE.Group();
  g.add(box(0.05, 0.08, 0.26, gunMat, 0, 0, -0.1));
  g.add(box(0.045, 0.16, 0.06, darkMat, 0, -0.1, 0.02, -0.25));
  g.add(box(0.055, 0.035, 0.3, darkMat, 0, 0.05, -0.12));
  return g;
}

// Returns { group, bfly, combat } — butterfly & combat variants share one group
function buildKnifeGroup() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c2c7, roughness: 0.25, metalness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.3, metalness: 0.8 });
  const darkH = new THREE.MeshStandardMaterial({ color: 0x1c1c24, roughness: 0.6, metalness: 0.35 });
  const cHandle = new THREE.MeshStandardMaterial({ color: 0x2e2e34, roughness: 0.7 });

  const bfly = new THREE.Group();
  bfly.add(box(0.028, 0.1, 0.5, gold, 0, 0.02, -0.5));        // golden blade
  bfly.add(box(0.02, 0.032, 0.3, darkH, -0.035, 0.0, -0.08, 0));
  bfly.add(box(0.02, 0.032, 0.3, darkH, 0.035, 0.0, -0.08, 0));
  bfly.children[1].rotation.z = 0.5;
  bfly.children[2].rotation.z = -0.5;

  const combat = new THREE.Group();
  combat.add(box(0.03, 0.11, 0.5, steel, 0, 0.015, -0.45));   // steel blade
  combat.add(box(0.035, 0.05, 0.26, cHandle, 0, 0, -0.05));   // handle
  combat.add(box(0.06, 0.02, 0.02, darkH, 0, 0, -0.18));      // guard

  const group = new THREE.Group();
  group.add(bfly); group.add(combat);
  return { group, bfly, combat };
}

function buildWeaponModel() {
  weaponGroup = new THREE.Group();
  camera.add(weaponGroup);

  const akrGunMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.55, metalness: 0.55 });
  const akrWoodMat = new THREE.MeshStandardMaterial({ color: 0x6e4a24, roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.7, metalness: 0.4 });
  const m4Mat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.5, metalness: 0.55 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2f3a44, roughness: 0.8 });

  const rifleGroup = buildRifleModel(akrGunMat, akrWoodMat, darkMat);
  const m4Group = buildM4Model(m4Mat, darkMat);
  const pistolGroup = buildPistolGroup(akrGunMat, darkMat);
  const knife = buildKnifeGroup();

  weaponGroup.add(rifleGroup, m4Group, pistolGroup, knife.group);
  m4Group.visible = pistolGroup.visible = knife.group.visible = false;

  // operator glove (visible hand holding the weapon — tinted by skin)
  const glove = box(0.085, 0.085, 0.13, gloveMat, -0.02, -0.13, -0.36);
  weaponGroup.add(glove);

  // muzzle flash sprite (simple emissive plane)
  const flashTex = makeCanvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,240,180,1)');
    g.addColorStop(0.4, 'rgba(255,170,60,.85)');
    g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
  muzzleFlash = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.28),
    new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  muzzleFlash.position.set(0, 0.012, -0.94);
  muzzleFlash.visible = false;
  weaponGroup.add(muzzleFlash);

  weaponGroup.position.set(0.22, -0.22, -0.35);
  weaponGroup.userData = {
    rifleGroup, m4Group, pistolGroup, gloveMat, akrGunMat,
    knifeGroup: knife.group, knifeBfly: knife.bfly, knifeCombat: knife.combat
  };
}

function setWeapon(key) {
  if (key === currentWeaponKey || reloading) return;
  if (!WEAPONS[key]) return;
  currentWeaponKey = key;
  applyWeaponVisibility();
  camera.fov = aiming ? WEAPONS[key].adsFov : WEAPONS[key].hipFov;
  camera.updateProjectionMatrix();
  muzzleFlash.visible = false;
  semiLatch = false;
  weaponGroup.rotation.z = 0;
  updateHUD();
  AudioSys.click(500);
}

function selectPrimaryKey() {
  const hasM4 = SAVE.owned['m4'] && SAVE.equipped.rifle === 'm4';
  return hasM4 ? 'm4' : 'rifle';
}

function applyWeaponVisibility() {
  if (!weaponGroup) return;
  const ud = weaponGroup.userData;
  ud.rifleGroup.visible = currentWeaponKey === 'rifle';
  ud.m4Group.visible = currentWeaponKey === 'm4';
  ud.pistolGroup.visible = currentWeaponKey === 'pistol';
  ud.knifeGroup.visible = currentWeaponKey === 'knife';
  muzzleFlash.position.z = { rifle: -0.94, m4: -0.92, pistol: -0.42, knife: -0.5 }[currentWeaponKey];
  muzzleFlash.visible = false;
}

function setEquippedKnifeModel() {
  if (!weaponGroup) return;
  const ud = weaponGroup.userData;
  ud.knifeBfly.visible = SAVE.equipped.knife === 'butterfly';
  ud.knifeCombat.visible = SAVE.equipped.knife === 'cKnife';
  ud.knifeGroup.visible = currentWeaponKey === 'knife';
}

// Tints view-model glove/rifle + the showcase character to the equipped skin
function applySkinColors() {
  if (!weaponGroup) return;
  const ud = weaponGroup.userData;
  const s = skinDef(SAVE.equipped.skin);
  ud.gloveMat.color.setHex(s.glove);

  const gold = SAVE.equipped.rifleSkin === 'gakr';
  ud.akrGunMat.color.setHex(gold ? 0xb8962e : 0x2b2b2e);
  ud.akrGunMat.metalness = gold ? 0.85 : 0.55;
  ud.akrGunMat.roughness = gold ? 0.28 : 0.55;

  if (mats.ui) {
    mats.ui.body.color.setHex(s.color);
    mats.ui.vest.color.setHex(s.accent);
    mats.ui.helmet.color.setHex(s.color);
    mats.ui.arm.color.setHex(s.color);
    mats.ui.leg.color.setHex(s.color);
    mats.ui.glove.color.setHex(s.glove);
  }
  setEquippedKnifeModel();
}

// ============================================================
// Enemies
// ============================================================
const SPAWN_POINTS = [
  new THREE.Vector3(-36, 0, -36), new THREE.Vector3(36, 0, -36),
  new THREE.Vector3(-36, 0, 36), new THREE.Vector3(36, 0, 36),
  new THREE.Vector3(0, 0, -40), new THREE.Vector3(-40, 0, 0),
  new THREE.Vector3(40, 0, 0), new THREE.Vector3(0, 0, 40)
];

class Enemy {
  constructor(spawn, team) {
    this.team = team || 'solo';
    this.health = 100;
    this.maxHealth = 100;
    this.speed = 3.4 + Math.random() * 1.4 + wave * 0.12;
    this.fireInterval = 0.55 + Math.random() * 0.5;
    this.fireTimer = Math.random() * this.fireInterval;
    this.accuracy = 0.28 + Math.min(0.3, wave * 0.03);
    this.range = 46;
    this.dead = false;
    this.deathTime = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 0;
    this.radius = 0.36;
    this.vel = new THREE.Vector3();
    this.onGround = false;

    // --- model (team-tinted) ---
    this.group = new THREE.Group();
    const teamCol = this.team === 'thief' ? 0x3a2f4d : this.team === 'police' ? 0x2c4a8f : 0x4a5560;
    const teamVest = this.team === 'thief' ? 0x131018 : this.team === 'police' ? 0x16294d : 0x8c3a2e;
    const skin = new THREE.MeshStandardMaterial({ color: teamCol, roughness: 0.8 });
    const accent = new THREE.MeshStandardMaterial({ color: teamVest, roughness: 0.7 });
    const headSkin = new THREE.MeshStandardMaterial({ color: 0xc9a383, roughness: 0.9 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.28, 0.4), skin);
    body.position.y = 1.0;
    body.castShadow = true;
    body.userData = { enemy: this, part: 'body' };
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.6, 0.36), accent);
    vest.position.y = 1.2;
    vest.castShadow = true;
    vest.userData = { enemy: this, part: 'body' };

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), headSkin);
    head.position.y = 1.87;
    head.castShadow = true;
    head.userData = { enemy: this, part: 'head' };

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2.1), skin);
    helmet.position.y = 1.89;
    helmet.userData = { enemy: this, part: 'head' };

    this.arms = [];
    [-1, 1].forEach(s => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), skin);
      arm.position.set(s * 0.42, 1.15, 0);
      arm.userData = { enemy: this, part: 'body' };
      this.group.add(arm); this.arms.push(arm);
    });
    const legs = [];
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.2), skin);
      leg.position.set(s * 0.16, 0.42, 0);
      leg.userData = { enemy: this, part: 'body' };
      this.group.add(leg); legs.push(leg);
    });
    this.legs = legs;

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.75), new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.5, metalness: 0.5 }));
    gun.position.set(0.24, 1.28, -0.4);
    this.group.add(gun);
    this.gunTip = new THREE.Object3D();
    this.gunTip.position.set(0.24, 1.28, -0.85);
    this.group.add(this.gunTip);

    // floating team tag (colored by team so allies/enemies are readable)
    if (this.team !== 'solo') {
      const myTeam = TEAM.mine;
      const isAlly = TEAM.mode && this.team === myTeam;
      const label = this.team === 'thief' ? '🥷 THIEF' : '👮 POLICE';
      const tagCol = isAlly ? 'rgba(53,150,90,.85)' : 'rgba(170,40,40,.85)';
      const tag = makeTeamTag(label, tagCol);
      tag.position.y = 2.28;
      this.group.add(tag);
    }

    this.group.add(body, vest, head, helmet);
    this.group.position.copy(spawn);
    this.meshes = [body, vest, head, helmet, ...this.arms, ...legs];
    scene.add(this.group);
    enemyMeshes.push(...this.meshes);
    enemies.push(this);
    this.id = ++enemyIdCounter;
  }

  headPos() {
    return this.group.position.clone().add(new THREE.Vector3(0, 1.87, 0));
  }

  update(dt) {
    if (this.dead) {
      // collapse animation
      this.deathTime += dt;
      const t = Math.min(this.deathTime / 0.5, 1);
      this.group.rotation.x = -Math.PI / 2 * easeOut(t);
      this.group.position.y = Math.max(0, (1 - t) * 0.1);
      if (this.deathTime > 4) this.remove();
      return;
    }

    // ----- pick the nearest opposing unit (player or bot of the other team) -----
    let tp = player.pos, targetRef = 'player';
    if (TEAM.mode) {
      let bestD = Infinity, best = null;
      if (this.team !== TEAM.mine) {
        const d = this.group.position.distanceTo(player.pos);
        if (d < bestD) { bestD = d; best = { type: 'player' }; }
      }
      for (const o of enemies) {
        if (o === this || o.dead || o.team === this.team) continue;
        const d = this.group.position.distanceTo(o.group.position);
        if (d < bestD) { bestD = d; best = { type: 'bot', bot: o }; }
      }
      if (!best) return;   // nothing to hunt — hold position
      if (best.type === 'player') { tp = player.pos; targetRef = 'player'; }
      else { tp = best.bot.group.position; targetRef = best.bot; }
    }

    const ep = this.group.position;
    const toPlayer = new THREE.Vector3(tp.x - ep.x, 0, tp.z - ep.z);
    const dist = Math.max(0.001, toPlayer.length());

    // face the player (model's "front" is local -Z: gun points that way)
    this.group.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);

    // hide target info on the radar-facing gun
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeTimer = 0.8 + Math.random() * 1.2;
      this.strafeDir *= -1;
    }

    let dirX = 0, dirZ = 0;
    const idealDist = 9 + Math.random() * 6;
    if (dist > idealDist + 2) {
      dirX = toPlayer.x / dist; dirZ = toPlayer.z / dist;
    } else if (dist < idealDist - 3) {
      dirX = -toPlayer.x / dist; dirZ = -toPlayer.z / dist;
    }
    // strafing component
    dirX += (-toPlayer.z / dist) * 0.7 * this.strafeDir;
    dirZ += (toPlayer.x / dist) * 0.7 * this.strafeDir;

    const len = Math.hypot(dirX, dirZ) || 1;
    const moveX = (dirX / len) * this.speed * dt;
    const moveZ = (dirZ / len) * this.speed * dt;
    this.moveAmount = this.moveAxis('x', moveX) + this.moveAxis('z', moveZ);
    // gravity
    this.vel.y -= 22 * dt;
    this.moveAxis('y', this.vel.y * dt);

    // leg animation
    if (this.moveAmount > 0.001) {
      const t = performance.now() / 130;
      this.legs[0].rotation.x = Math.sin(t) * 0.55;
      this.legs[1].rotation.x = -Math.sin(t) * 0.55;
      this.arms[0].rotation.x = -Math.sin(t) * 0.3;
    } else {
      this.legs.forEach(l => l.rotation.x *= 0.8);
    }

    // --- shooting AI ---
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && dist < this.range && this.hasLOS(tp)) {
      this.fireTimer = this.fireInterval * (0.7 + Math.random() * 0.6);
      this.shoot(dist, targetRef, tp);
    }
  }

  moveAmount = 0;

  moveAxis(axis, delta) {
    if (axis === 'y') {
      this.group.position.y += delta;
      // enemies collide only against ground/roofs of colliders beneath feet
      let ground = 0;
      const p = this.group.position;
      for (const c of colliders) {
        const aboveFeet = p.y >= c.max.y - 0.3;
        const withinXZ = p.x > c.min.x - this.radius && p.x < c.max.x + this.radius &&
                         p.z > c.min.z - this.radius && p.z < c.max.z + this.radius;
        if (aboveFeet && withinXZ) ground = Math.max(ground, c.max.y);
      }
      if (p.y <= ground) { p.y = ground; this.vel.y = 0; this.onGround = true; }
      else this.onGround = false;
      return delta !== 0 ? Math.abs(delta) : 0;
    }
    this.group.position[axis] += delta;
    const p = this.group.position;
    for (const c of colliders) {
      if (p.x > c.min.x - this.radius && p.x < c.max.x + this.radius &&
          p.z > c.min.z - this.radius && p.z < c.max.z + this.radius &&
          p.y < c.max.y - 0.25 && p.y + 1.9 > c.min.y + 0.25) {
        // blocked — push back
        this.group.position[axis] -= delta;
        // don't stand still: try snapping toward the player around obstacle
        return 0;
      }
    }
    return Math.abs(delta);
  }

  hasLOS(tp) {
    const from = this.gunTip.getWorldPosition(new THREE.Vector3());
    const target = new THREE.Vector3(tp.x, (tp.y || 0) + 1.45, tp.z);
    const dir = target.clone().sub(from);
    const dist = dir.length();
    if (dist < 0.5) return true;
    dir.normalize();
    const ray = new THREE.Raycaster(from, dir, 0, dist);
    return ray.intersectObjects(worldMeshes, false).length === 0;
  }

  shoot(dist, targetRef, tp) {
    AudioSys.shot('rifle', dist);
    const from = this.gunTip.getWorldPosition(new THREE.Vector3());
    const target = new THREE.Vector3(tp.x, (tp.y || 0) + 1.2 + Math.random() * 0.4, tp.z);
    addTracer(from, target, 0xffb84d, 60);

    const hitChance = this.accuracy * Math.max(0.25, 1 - dist / this.range);
    if (Math.random() < hitChance) {
      const dmg = 7 + Math.random() * 9;
      if (targetRef === 'player') damagePlayer(dmg);
      else targetRef.takeDamage(dmg, 'body');
    }
  }

  takeDamage(amount, part) {
    if (this.dead) return;
    const real = part === 'head' ? amount * 1 : amount;
    this.health -= real;
    if (this.health <= 0) {
      this.die(part);
    }
  }

  die(part) {
    this.dead = true;
    this.deathTime = 0;
    this.meshes.forEach(m => {
      const i = enemyMeshes.indexOf(m);
      if (i >= 0) enemyMeshes.splice(i, 1);
    });

    if (TEAM.mode) {
      // 5v5 TDM: the opposite team scores a point on any elimination
      const scorer = otherTeam(this.team);
      TEAM.score[scorer]++;
      const win = TEAM.score[TEAM.score.thief] >= TEAM.winTarget || TEAM.score[TEAM.score.police] >= TEAM.winTarget;
      if (win) {
        const w = TEAM.score.thief >= TEAM.winTarget ? 'THIEF' : 'POLICE';
        addKillFeed('🏆 TEAM ' + w + ' WINS THE MAP! 🏆', true);
      } else {
        addKillFeed((scorer === 'thief' ? '🥷 THIEF' : '👮 POLICE') + ' scored — ' + TEAM.score.thief + ' : ' + TEAM.score.police, true);
      }
      if (scorer === TEAM.mine) {
        // my team scored — small money reward per elimination
        SAVE.money += 2; saveGame();
      }
      // team respawn: a fresh bot of the same team returns after 4s
      const t = this.team;
      setTimeout(() => {
        if (TEAM.mode && running && !player.dead) spawnTeamBot(t);
      }, 4000);
      updateHUD();
      return;
    }

    player.kills++;
    const pts = part === 'head' ? 250 : 100;
    score += pts + wave * 25;
    addKillFeed(part === 'head' ? `You  ⌖ HEADSHOT  Bot-${this.id}` : `You  ✖  Bot-${this.id}`);
    AudioSys.kill();
    checkWaveClear();
  }

  remove() {
    scene.remove(this.group);
    const i = enemies.indexOf(this);
    if (i >= 0) enemies.splice(i, 1);
  }
}

let enemyIdCounter = 0;

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

function spawnEnemy() {
  // choose spawn point far from player (clamped inside this map's walls)
  const bound = MAP_DEFS[builtMapKey] ? MAP_DEFS[builtMapKey].half - 5 : 39;
  const pts = SPAWN_POINTS.map(p => new THREE.Vector3(
    Math.max(-bound, Math.min(bound, p.x)), 0, Math.max(-bound, Math.min(bound, p.z))));
  let best = null, bestDist = -1;
  for (const sp of pts) {
    const d = sp.distanceTo(player.pos);
    if (d > bestDist) { bestDist = d; best = sp; }
  }
  const collideFree = !enemies.some(e => e.group.position.distanceTo(best) < 3);
  if (!collideFree) best = randomSpawn();
  const e = new Enemy(best.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)));
}

// ============================================================
// Wave manager
// ============================================================
function updateWaves(dt) {
  if (MP.active || TEAM.mode) return;
  if (betweenWaves) {
    waveBreakTimer -= dt;
    if (waveBreakTimer <= 0) {
      betweenWaves = false;
      startWave(wave + 1);   // advance to the next wave
    }
    return;
  }
  if (enemiesToSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = 0.8;
      enemiesToSpawn--;
      spawnEnemy();
    }
  }
}

function startWave(n) {
  if (MP.active || TEAM.mode || n <= 0) return;
  wave = n;
  enemiesToSpawn = Math.min(4 + n, 10);
  spawnTimer = 0.4;
  addKillFeed(`— WAVE ${n} STARTED —`, true);
  updateHUD();
}

function checkWaveClear() {
  if (MP.active || TEAM.mode) return;
  if (enemiesToSpawn > 0) return;
  setTimeout(() => {
    if (!gameOver && running && enemies.filter(e => !e.dead).length === 0 && enemiesToSpawn === 0) {
      betweenWaves = true;
      waveBreakTimer = 4;
      addKillFeed(`WAVE ${wave} CLEARED! Next wave in 4s`, true);
      score += 200;
      // reward: +10 money, small heal, reserve ammo
      SAVE.money += 10;
      saveGame();
      addKillFeed('Ⓜ +10 — WAVE REWARD', true);
      player.health = Math.min(player.maxHealth, player.health + 25);
      if (currentWeaponKey !== 'knife') {
        const w = WEAPONS[currentWeaponKey];
        w.reserve += w.mag * 2;
      }
      updateHUD();
    }
  }, 300);
}

// ============================================================
// Shooting
// ============================================================
function safePointerLock() {
  // desktop browsers lock the cursor for mouse-look; Android WebView throws
  // WrongDocumentError (and rejects a promise) — swallow both, touch is used there
  try {
    const p = safePointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (e) {}
}

function tryFire() {
  const w = WEAPONS[currentWeaponKey];
  const now = clock.elapsedTime;
  if (reloading || player.dead) return;
  if (now < nextFireTime) return;

  if (w.ammo <= 0) {
    AudioSys.click(300);
    nextFireTime = now + 0.25;
    startReload();
    return;
  }

  // --- knife melee ---
  if (currentWeaponKey === 'knife') {
    nextFireTime = now + w.fireRate;
    knifeSwingT = 0.28;
    knifeSwingT = Math.min(knifeSwingT, 0.28);
    AudioSys.swing();
    meleeStrike(w);
    updateHUD();
    return;
  }

  if (!w.auto) {
    if (semiLatch) return;   // semi-auto: must release fire input between shots
    semiLatch = true;
  }
  w.ammo--;
  player.shotsFired++;
  nextFireTime = now + w.fireRate;

  // --- spread ---
  const moveFactor = Math.min(1, new THREE.Vector2(player.vel.x, player.vel.z).length() / 7);
  const airFactor = player.onGround ? 1 : 2.2;
  const spread = (currentSpread + ((aiming ? 0.25 : 1) * w.spreadBase + moveFactor * 0.012 * airFactor)) * (aiming ? 0.4 : 1);
  currentSpread = Math.min(w.spreadMax, currentSpread + w.spreadPerShot);

  // direction with random spread cone
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir).normalize();
  dir
    .add(right.multiplyScalar((Math.random() - 0.5) * 2 * spread))
    .add(up.multiplyScalar((Math.random() - 0.5) * 2 * spread))
    .normalize();

  // --- raycast ---
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster(origin, dir, 0, w.range);
  ray.far = w.range;
  const targets = [...enemyMeshes, ...worldMeshes, ...MP.meshes];
  const hits = ray.intersectObjects(targets, false);

  const from = muzzleFlash.getWorldPosition(new THREE.Vector3());
  let endPoint = origin.clone().add(dir.clone().multiplyScalar(w.range));
  let hitPoint = null;

  if (hits.length > 0) {
    const hit = hits[0];
    endPoint = hit.point;
    hitPoint = hit.point;
    const ud = hit.object.userData;
    if (ud && ud.enemy && !ud.enemy.dead) {
      // team play: no friendly fire on your own squad
      if (TEAM.mode && ud.enemy.team === TEAM.mine) {
        addHitParticles(hit.point, 0x88c9ff, 4);
      } else {
        player.shotsHit++;
        const isHead = ud.part === 'head';
        let dmg = w.damage * (isHead ? w.headMult : 1);
        // wall penetration falloff — nah, direct
        addHitParticles(hit.point, isHead ? 0xcc2222 : 0x991111, 10);
        addTracer(from, hit.point, 0xffe28a, 240);
        ud.enemy.takeDamage(dmg, isHead ? 'head' : 'body');
        showHitmarker(isHead);
        AudioSys.hit(isHead);
      }
    } else if (ud && ud.mpId && MP.players[ud.mpId] && MP.players[ud.mpId].hp > 0) {
      // LAN multiplayer hit
      player.shotsHit++;
      const isHead = ud.part === 'head';
      const dmg = w.damage * (isHead ? w.headMult : 1);
      addHitParticles(hit.point, isHead ? 0xd45a5a : 0x5a8fd4, 10);
      addTracer(from, hit.point, 0xffe28a, 240);
      showHitmarker(isHead);
      AudioSys.hit(isHead);
      mpSendDamage(ud.mpId, dmg);
    } else {
      addHitParticles(hit.point, 0xcdb98a, 8);
      addTracer(from, hit.point, 0xffe28a, 200);
    }
  } else {
    addTracer(from, endPoint, 0xffe28a, 180);
  }
  mpSendShot(currentWeaponKey === 'pistol' ? 'pistol' : 'rifle', from, hitPoint || endPoint);

  // --- FX & recoil ---
  gunRecoil = Math.min(1, gunRecoil + 0.55);
  player.pitch += w.recoilPitch * (0.7 + Math.random() * 0.6);
  player.yaw += (Math.random() - 0.5) * w.recoilYaw * 2;
  muzzleFlash.visible = true;
  muzzleFlash.rotation.z = Math.random() * Math.PI;
  muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.6);
  muzzleTimer = 0.045;

  muzzleLight.position.copy(from);
  muzzleLight.intensity = 2.2;

  AudioSys.shot(w.sound);
  updateHUD();
}

let muzzleTimer = 0;

function meleeStrike(w) {
  player.shotsFired++;
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const ray = new THREE.Raycaster(origin, dir, 0, w.range);
  ray.far = w.range;

  const targets = [...enemyMeshes, ...worldMeshes, ...MP.meshes];
  const hits = ray.intersectObjects(targets, false);
  if (hits.length === 0) return; // whiff — swing sound only

  const hit = hits[0];
  const ud = hit.object.userData;
  if (ud && ud.enemy && !ud.enemy.dead) {
    if (TEAM.mode && ud.enemy.team === TEAM.mine) {
      addHitParticles(hit.point, 0x88c9ff, 5);   // can't cut squadmates
      return;
    }
    player.shotsHit++;
    const isHead = ud.part === 'head';
    addHitParticles(hit.point, isHead ? 0xcc2222 : 0x991111, 12);
    showHitmarker(isHead);
    AudioSys.hit(isHead);
    ud.enemy.takeDamage(w.damage * (isHead ? w.headMult : 1), isHead ? 'head' : 'body');
  } else if (ud && ud.mpId && MP.players[ud.mpId] && MP.players[ud.mpId].hp > 0) {
    player.shotsHit++;
    const isHead = ud.part === 'head';
    addHitParticles(hit.point, isHead ? 0xd45a5a : 0x5a8fd4, 12);
    showHitmarker(isHead);
    AudioSys.hit(isHead);
    mpSendDamage(ud.mpId, w.damage * (isHead ? w.headMult : 1));
  } else {
    addHitParticles(hit.point, 0x9aa4ac, 6);   // sparks on the wall/barrel
    AudioSys.click(1200);
  }
}

// team hook (ally knives can't hurt squadmates either)

// ============================================================
// TEAM MODE: THIEF vs POLICE (5v5 with AI)
// ============================================================
function makeTeamTag(text, bg) {
  const c = document.createElement('canvas');
  c.width = 192; c.height = 48;
  const ctx = c.getContext('2d');
  ctx.font = '700 26px Rajdhani, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = bg;
  ctx.fillRect(14, 6, 164, 36);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 96, 25);
  const tex = new THREE.CanvasTexture(c);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(1.35, 0.34, 1);
  return spr;
}

function teamSpawnPos(team, exact) {
  const S = MAP_DEFS[builtMapKey] ? MAP_DEFS[builtMapKey].half : 44;
  const zSign = team === 'police' ? 1 : -1;
  const z = zSign * (S - 16);
  if (exact) return new THREE.Vector3(0, 0, z);
  return new THREE.Vector3((Math.random() * 2 - 1) * (S * 0.55), 0, z + (Math.random() * 2 - 1) * 7);
}

function spawnTeamBot(team) {
  if (!TEAM.mode) return null;
  const pos = teamSpawnPos(team, false);
  pos.y = 0;
  const bot = new Enemy(pos, team);
  return bot;
}

function teamRespawn() {
  player.pos.copy(teamSpawnPos(TEAM.mine, true));
  player.vel.set(0, 0, 0);
  player.yaw = TEAM.mine === 'thief' ? Math.PI : 0;   // face the enemy half
  player.pitch = 0;
  yawObject.position.copy(player.pos);
  player.health = 100; player.armor = 50; player.dead = false;
  document.getElementById('death').classList.add('hidden');
  try { safePointerLock(); } catch (e) {}
  running = true; gameOver = false;
  updateHUD();
  applyTouchVisibility();
}

function openTeamScreen(mapKey) {
  SAVE.lastMap = mapKey; saveGame();
  if (builtMapKey !== mapKey) buildMap(mapKey);        // chosen map shows behind the team screen
  document.getElementById('team-mapname').textContent = 'MAP: ' + MAP_DEFS[mapKey].name + ' — first team to ' + TEAM.winTarget + ' wins';
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('team-screen').classList.remove('hidden');
  TEAM.screenLock = true;                             // one click only
  setTimeout(() => { TEAM.screenLock = false; }, 600);
  AudioSys.init();
  AudioSys.click(700);
}

function startTeamMatch(team) {
  AudioSys.init();
  closeModal();
  TEAM.mode = true;
  TEAM.mine = team;
  TEAM.score.thief = 0; TEAM.score.police = 0;
  document.getElementById('team-screen').classList.add('hidden');
  menuMode = false;
  document.getElementById('death').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  document.body.classList.remove('in-menu', 'paused');
  document.body.classList.add('playing');
  if (showcase) showcase.visible = false;
  // wipe any leftover bots, then build both squads
  enemies.slice().forEach(e => { scene.remove(e.group); });
  enemies.length = 0; enemyMeshes.length = 0;
  for (let i = 0; i < 5; i++) spawnTeamBot(otherTeam(team));   // enemy squad
  for (let i = 0; i < 4; i++) spawnTeamBot(team);              // my 4 AI teammates (5th = me)
  player.pos.copy(teamSpawnPos(team, true));
  player.vel.set(0, 0, 0);
  player.yaw = team === 'thief' ? Math.PI : 0;
  player.pitch = 0;
  player.health = 100; player.armor = 50; player.dead = false;
  yawObject.position.copy(player.pos);
  currentWeaponKey = selectPrimaryKey();
  applyWeaponVisibility();
  if (weaponGroup) weaponGroup.visible = true;
  score = 0; player.kills = 0;
  reloading = false; betweenWaves = false; enemiesToSpawn = 0; currentSpread = 0;
  setTopBarMode('team');
  try { safePointerLock(); } catch (e) {}
  running = true; gameOver = false;
  addKillFeed('— ' + (team === 'thief' ? '🥷 THIEF' : '👮 POLICE') + ' SQUAD — 5 vs 5 — FIRST TO ' + TEAM.winTarget + ' —', true);
  updateHUD();
  updateAcBadge();
  applyTouchVisibility();
}


function startReload() {
  const w = WEAPONS[currentWeaponKey];
  if (reloading || w.ammo === w.mag || w.reserve <= 0 || player.dead) return;
  reloading = true;
  reloadEndTime = clock.elapsedTime + w.reloadTime;
  AudioSys.click(700);
  setTimeout(() => AudioSys.click(420), w.reloadTime * 600);
  document.getElementById('reload-hint').style.visibility = 'visible';
}

function finishReload() {
  const w = WEAPONS[currentWeaponKey];
  const need = w.mag - w.ammo;
  const take = Math.min(need, w.reserve);
  w.ammo += take;
  w.reserve -= take;
  reloading = false;
  AudioSys.click(800);
  document.getElementById('reload-hint').style.visibility = 'hidden';
  updateHUD();
}

// ============================================================
// FX helpers
// ============================================================
function addTracer(from, to, color, opacity) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 }));
  scene.add(line);
  tracers.push({ line, life: 0.09, maxOpacity: opacity / 255 });
}

function addHitParticles(pos, color, count) {
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 5, 4),
      new THREE.MeshBasicMaterial({ color, transparent: true })
    );
    p.position.copy(pos);
    const v = new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3.5, (Math.random() - 0.5) * 4);
    scene.add(p);
    particles.push({ mesh: p, vel: v, life: 0.5 + Math.random() * 0.3 });
  }
}

function updateFX(dt) {
  // tracers
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.line.material.opacity = Math.max(0, t.life / 0.09) * t.maxOpacity;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose(); t.line.material.dispose();
      tracers.splice(i, 1);
    }
  }
  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y -= 9 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = Math.max(0, p.life * 2);
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  }
  // muzzle flash timer
  if (muzzleTimer > 0) {
    muzzleTimer -= dt;
    if (muzzleTimer <= 0) muzzleFlash.visible = false;
  }
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 18);
}

// ============================================================
// Player physics & update
// ============================================================
const GRAVITY = 22;

function playerAABBOverlaps(pos, c) {
  const r = player.radius, h = player.height;
  return pos.x + r > c.min.x && pos.x - r < c.max.x &&
         pos.z + r > c.min.z && pos.z - r < c.max.z &&
         pos.y + h > c.min.y + 0.01 && pos.y < c.max.y - 0.01;
}

function movePlayerAxis(axis, delta) {
  player.pos[axis] += delta;
  const r = player.radius;
  for (const c of colliders) {
    if (!playerAABBOverlaps(player.pos, c)) continue;
    if (axis === 'y') {
      if (delta <= 0) {
        player.pos.y = c.max.y;
        player.vel.y = 0;
        player.onGround = true;
      } else {
        player.pos.y = c.min.y - player.height;
        player.vel.y = 0;
      }
    } else {
      // try step-up (climb small ledges / crates)
      const stepH = c.max.y - player.pos.y;
      if (stepH > 0 && stepH <= 0.65) {
        const saveY = player.pos.y;
        const test = player.pos.clone(); test.y = c.max.y;
        let clear = true;
        for (const c2 of colliders) {
          if (c2 !== c && playerAABBOverlaps(test, c2)) { clear = false; break; }
        }
        if (clear) { player.pos.y = c.max.y; continue; }
        player.pos[axis] -= delta;
      } else {
        player.pos[axis] -= delta;
      }
      if (axis === 'x') player.vel.x = 0; else player.vel.z = 0;
    }
  }
  const HALF = 43.5;
  player.pos.x = Math.max(-HALF, Math.min(HALF, player.pos.x));
  player.pos.z = Math.max(-HALF, Math.min(HALF, player.pos.z));
}

function updatePlayer(dt) {
  if (player.dead) { cameraDeathUpdate(dt); return; }

  // input direction
  const kbForward = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
  const kbStrafe = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
  const forward = Math.max(-1, Math.min(1, kbForward - TOUCH.moveVec.y));
  const strafe = Math.max(-1, Math.min(1, kbStrafe + TOUCH.moveVec.x));
  const sprint = keys['ShiftLeft'] && forward > 0 && !aiming;

  const speed = aiming ? 2.6 : (sprint ? 8.2 : 5.4);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  // forward = -Z at yaw 0
  const wishX = (strafe * cos - forward * sin);
  const wishZ = (-strafe * sin - forward * cos);
  const wishLen = Math.hypot(wishX, wishZ);
  let targetX = 0, targetZ = 0;
  if (wishLen > 0) {
    targetX = (wishX / wishLen) * speed;
    targetZ = (wishZ / wishLen) * speed;
  }

  // accelerate smoothly
  const accel = player.onGround ? 14 : 4;
  player.vel.x += (targetX - player.vel.x) * Math.min(1, accel * dt);
  player.vel.z += (targetZ - player.vel.z) * Math.min(1, accel * dt);

  // gravity & jump
  player.vel.y -= GRAVITY * dt;
  if ((keys['Space'] || TOUCH.pressed.jump) && player.onGround) {
    player.vel.y = 7.6;
    player.onGround = false;
  }

  player.onGround = false;
  movePlayerAxis('y', player.vel.y * dt);
  // ground check
  let groundY = 0;
  for (const c of colliders) {
    if (player.pos.x + player.radius > c.min.x && player.pos.x - player.radius < c.max.x &&
        player.pos.z + player.radius > c.min.z && player.pos.z - player.radius < c.max.z &&
        c.max.y <= player.pos.y + 0.02 && c.max.y > groundY) {
      groundY = c.max.y;
    }
  }
  if (player.pos.y <= groundY + 0.001 && player.vel.y <= 0) {
    player.pos.y = groundY;
    player.vel.y = 0;
    player.onGround = true;
  }

  movePlayerAxis('x', player.vel.x * dt);
  movePlayerAxis('z', player.vel.z * dt);

  // apply to rig
  yawObject.position.copy(player.pos);
  yawObject.rotation.y = player.yaw;
  pitchObject.rotation.x = player.pitch;

  // head bob
  const moving = Math.hypot(player.vel.x, player.vel.z) > 0.5 && player.onGround;
  if (moving) {
    gunBobT += dt * (sprint ? 13 : 9);
  }

  // spread recovery
  const w = WEAPONS[currentWeaponKey];
  currentSpread = Math.max(0, currentSpread - w.spreadRecover * dt);

  // recoil recover (pull view back down slightly)
  gunRecoil = Math.max(0, gunRecoil - dt * 5);

  // health regen
  if (clock.elapsedTime - player.lastDamageTime > 5 && player.health < player.maxHealth) {
    player.health = Math.min(player.maxHealth, player.health + 6 * dt);
    updateHUD();
  }

  // reload
  if (reloading && clock.elapsedTime >= reloadEndTime) finishReload();
}

const hipX = 0.22, hipY = -0.22, hipZ = -0.35;
let deathCamT = 0;
function cameraDeathUpdate(dt) {
  deathCamT = Math.min(1, deathCamT + dt * 1.4);
  pitchObject.position.y = player.eyeHeight * (1 - deathCamT * 0.72);
  player.pitch = Math.max(player.pitch, -0.35);
  pitchObject.rotation.x = player.pitch;
  camera.rotation.z = deathCamT * 0.5;
}

function onMouseMove(e) {
  if (!running || document.pointerLockElement !== document.body) return;
  const sens = aiming ? 0.0012 : 0.0022;
  player.yaw -= e.movementX * sens;
  player.pitch -= e.movementY * sens;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
}

function onKeyDown(e) {
  if (!running) return;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'Digit1') setWeapon(selectPrimaryKey());
  if (e.code === 'Digit2') setWeapon('pistol');
  if (e.code === 'Digit3') {
    if (SAVE.equipped.knife) setWeapon('knife');
    else AudioSys.click(240);   // no knife owned/equipped
  }
  if (e.code === 'KeyF') tryFire();          // keyboard fire (trackpad)
  if (e.code === 'KeyE') updateAimState();   // keyboard aim (trackpad)
}

function onMouseDown(e) {
  if (e.target && e.target.closest && e.target.closest('#touch-ui')) return; // on-screen buttons
  if (!running) return;
  if (document.pointerLockElement !== document.body) {
    try { safePointerLock(); } catch (err) {}
    return;
  }
  if (e.button === 0) { mouseDown = true; tryFire(); }
  if (e.button === 2) { rmbHeld = true; updateAimState(); }
}

function onMouseUp(e) {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) { rmbHeld = false; updateAimState(); }
}

// aim = RMB OR the E key (for MacBook trackpad users)
function updateAimState() {
  const want = rmbHeld || keys['KeyE'] || TOUCH.pressed.ads;
  if (want !== aiming) {
    aiming = want;
    updateADFov();
  }
}

function updateADFov() {
  const w = WEAPONS[currentWeaponKey];
  camera.fov = aiming ? w.adsFov : w.hipFov;
  camera.updateProjectionMatrix();
}

function damagePlayer(amount, attackerId) {
  if (player.dead || gameOver) return;
  player.__lastAttacker = attackerId || player.__lastAttacker || '';
  // armor absorbs 50%
  if (player.armor > 0) {
    const absorbed = Math.min(player.armor, amount * 0.5);
    player.armor -= absorbed;
    amount -= absorbed;
  }
  player.health -= amount;
  player.lastDamageTime = clock.elapsedTime;
  AudioSys.hurt();

  const vg = document.getElementById('damage-vignette');
  vg.style.opacity = String(Math.min(1, 0.35 + amount / 30));
  setTimeout(() => { if (!player.dead) vg.style.opacity = '0'; }, 180);

  if (player.health <= 0) {
    player.health = 0;
    die();
  }
  updateHUD();
}

function die() {
  player.dead = true;
  deathCamT = 0;
  gameOver = true;
  running = false;
  document.exitPointerLock();

  if (TEAM.mode) {
    // 5v5 team play: deaths respawn you on your own half
    TEAM.counts = TEAM.counts || { deaths: 0 };
    TEAM.counts.deaths++;
    document.getElementById('btn-restart').textContent = 'RESPAWN';
    document.getElementById('death-score').textContent = TEAM.score[TEAM.mine];
    document.getElementById('death-kills').textContent = player.kills;
    document.getElementById('death-wave').textContent = TEAM.score[otherTeam(TEAM.mine)];
    const acc = player.shotsFired ? Math.round(player.shotsHit / player.shotsFired * 100) : 0;
    document.getElementById('death-acc').textContent = acc + '%';
    document.getElementById('death-money').textContent = SAVE.money + ' Ⓜ';
    updateMoneyUI();
    document.getElementById('death').classList.remove('hidden');
    gameOver = false;   // match continues
    return;
  }

  if (MP.active) {
    // LAN deathmatch: show respawn screen instead of ending the match
    MP.deaths++;
    const killer = player.__lastAttacker || '';
    mpNotifyDie(killer);
    addKillFeed((((MP.players[killer] && MP.players[killer].name)) || 'Enemy') + '  ✖  ' + MP.name);
    document.getElementById('btn-restart').textContent = 'RESPAWN';
    document.getElementById('death-score').textContent = score;
    document.getElementById('death-kills').textContent = player.kills;
    document.getElementById('death-wave').textContent = MP.deaths;
    const acc = player.shotsFired ? Math.round(player.shotsHit / player.shotsFired * 100) : 0;
    document.getElementById('death-acc').textContent = acc + '%';
    document.getElementById('death-money').textContent = SAVE.money + ' Ⓜ';
    updateMoneyUI();
    document.getElementById('death').classList.remove('hidden');
    return;
  }

  document.getElementById('death-score').textContent = score;
  document.getElementById('death-kills').textContent = player.kills;
  document.getElementById('death-wave').textContent = wave;
  document.getElementById('btn-restart').textContent = 'PLAY AGAIN';
  const acc = player.shotsFired ? Math.round(player.shotsHit / player.shotsFired * 100) : 0;
  document.getElementById('death-acc').textContent = acc + '%';
  document.getElementById('death-money').textContent = SAVE.money + ' Ⓜ';
  updateMoneyUI();
  document.getElementById('death').classList.remove('hidden');
}

// ============================================================
// HUD
// ============================================================
const ammoMagEl = document.getElementById('ammo-mag');
const ammoResEl = document.getElementById('ammo-res');
const healthFill = document.getElementById('health-fill');
const armorFill = document.getElementById('armor-fill');
const healthText = document.getElementById('health-text');
const weaponNameEl = document.getElementById('weapon-name');
const waveNumEl = document.getElementById('wave-num');
const scoreNumEl = document.getElementById('score-num');

function updateHUD() {
  const w = WEAPONS[currentWeaponKey];
  const isKnife = currentWeaponKey === 'knife';  if (isKnife) {
    ammoMagEl.textContent = '\u221E';
    ammoResEl.textContent = '\u221E';
  } else {
    ammoMagEl.textContent = w.ammo;
    ammoResEl.textContent = w.reserve;
  }
  ammoMagEl.classList.toggle('low', !isKnife && w.ammo <= Math.ceil(w.mag * 0.25));

  let label;
  if (isKnife) label = knifeDisplayName();
  else if (currentWeaponKey === 'rifle' && SAVE.equipped.rifleSkin === 'gakr') label = w.name + ' (GOLD)';
  else label = w.name;
  weaponNameEl.textContent = label;

  waveNumEl.textContent = TEAM.mode ? TEAM.score[TEAM.mine] : (MP.active ? player.kills : wave);
  scoreNumEl.textContent = TEAM.mode ? TEAM.score[otherTeam(TEAM.mine)] : score;
  healthFill.style.width = Math.max(0, player.health) + '%';
  armorFill.style.width = (player.armor / player.maxArmor * 100) + '%';
  healthText.textContent = Math.ceil(Math.max(0, player.health));
  healthText.classList.toggle('low', player.health <= 30);
}

function updateAcBadge() {
  const el = document.getElementById('ac-badge');
  if (!el) return;
  el.style.display = (MP.active && acBadgeVisible() && !menuMode) ? 'block' : 'none';
}

function showHitmarker(head) {
  const hm = document.getElementById('hitmarker');
  hm.style.setProperty('--c', head ? '#ff4444' : '#fff');
  hm.classList.remove('show');
  void hm.offsetWidth;
  hm.classList.add('show');
  const ch = document.getElementById('crosshair');
  ch.classList.add('hit');
  setTimeout(() => ch.classList.remove('hit'), 90);
}

function addKillFeed(text, isInfo) {
  const kf = document.getElementById('killfeed');
  const row = document.createElement('div');
  row.className = 'kf-row';
  if (isInfo) row.style.borderRightColor = '#ffd166';
  row.textContent = text;
  kf.prepend(row);
  while (kf.children.length > 5) kf.lastChild.remove();
  setTimeout(() => { row.classList.add('out'); setTimeout(() => row.remove(), 450); }, 3200);
}

// ------------------------------------------------------------
// Radar
// ------------------------------------------------------------
const radarCanvas = document.getElementById('radar');
const radarCtx = radarCanvas.getContext('2d');
radarCanvas.width = 140; radarCanvas.height = 140;

function drawRadar() {
  const ctx = radarCtx;
  const W = 140, H = 140, cx = W / 2, cy = H / 2, radius = 66;
  const scale = 2.1; // world units -> px
  ctx.clearRect(0, 0, W, H);

  // player arrow points forward (up on radar)
  ctx.fillStyle = '#7CFC9A';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.5, cy + 5); ctx.lineTo(cx, cy + 2.5); ctx.lineTo(cx - 4.5, cy + 5);
  ctx.closePath(); ctx.fill();

  // enemies (red) — or colored by team in team mode (allies green)
  for (const e of enemies) {
    if (e.dead) continue;
    const isAlly = TEAM.mode && e.team === TEAM.mine;
    const dx = e.group.position.x - player.pos.x;
    const dz = e.group.position.z - player.pos.z;
    // world -> player-local: forward (-Z at yaw 0) maps to screen-up
    const rx = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
    const rz = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);
    let px = cx + rx * scale;
    let py = cy + rz * scale;
    const d = Math.hypot(px - cx, py - cy);
    if (d > radius - 4) {
      px = cx + (px - cx) / d * (radius - 4);
      py = cy + (py - cy) / d * (radius - 4);
    }
    ctx.fillStyle = (TEAM.mode && isAlly) ? '#35d46a' : '#ff5544';
    ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // LAN multiplayer players — cyan dots
  for (const id in MP.players) {
    const p = MP.players[id];
    if (!p || p.hp <= 0) continue;
    const dx = (p.grp ? p.grp.position.x : p.tX) - player.pos.x;
    const dz = (p.grp ? p.grp.position.z : p.tZ) - player.pos.z;
    const rxx = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
    const rzz = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);
    let px2 = cx + rxx * scale;
    let py2 = cy + rzz * scale;
    const d2 = Math.hypot(px2 - cx, py2 - cy);
    if (d2 > radius - 4) {
      px2 = cx + (px2 - cx) / d2 * (radius - 4);
      py2 = cy + (py2 - cy) / d2 * (radius - 4);
    }
    ctx.fillStyle = '#7dd4ff';
    ctx.beginPath(); ctx.arc(px2, py2, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

// ============================================================
// TOUCH on-screen controls (phone) + customization
// ============================================================
const TOUCH = {
  pref: null,                 // null = auto-detect
  pressed: { fire: false, jump: false, ads: false },
  moveId: null, moveVec: { x: 0, y: 0 },
  lookId: null, lastLookX: 0, lastLookY: 0,
  dragBtn: null, dragOffX: 0, dragOffY: 0
};
const JOY_R = 46;
const TOUCH_DEFAULTS = {
  joy: { x: 14, y: 66 }, fire: { x: 87, y: 62 }, ads: { x: 73, y: 66 },
  jump: { x: 87, y: 84 }, reload: { x: 73, y: 84 }, swap: { x: 48, y: 88 },
  pause: { x: 92, y: 18 }
};

function touchEnabled() {
  if (TOUCH.pref === null) {
    let v = null;
    try { v = localStorage.getItem('so2web_touch_on'); } catch (e) {}
    TOUCH.pref = v === null
      ? matchMedia('(pointer: coarse)').matches   // real touch-first devices only
      : v === '1';
  }
  return TOUCH.pref;
}

function setTouchPref(on) {
  TOUCH.pref = !!on;
  try { localStorage.setItem('so2web_touch_on', on ? '1' : '0'); } catch (e) {}
  syncSettingsUI();
  applyTouchVisibility();
}

function toggleTouchControls() { setTouchPref(!touchEnabled()); }

function loadTouchLayout() {
  try { return Object.assign({}, TOUCH_DEFAULTS, JSON.parse(localStorage.getItem('so2web_touch_layout') || '{}')); } catch (e) { return Object.assign({}, TOUCH_DEFAULTS); }
}

function applyTouchLayout() {
  const lay = loadTouchLayout();
  document.querySelectorAll('#touch-ui .tbtn, #joy-zone').forEach(el => {
    const p = lay[el.dataset.tb] || { x: 50, y: 50 };
    el.style.left = p.x + '%';
    el.style.top = p.y + '%';
    el.style.transform = 'translate(-50%,-50%)';
  });
}

function saveTouchLayout() {
  const lay = {};
  document.querySelectorAll('#touch-ui .tbtn, #joy-zone').forEach(el => {
    lay[el.dataset.tb] = {
      x: parseFloat(el.style.left) || 50,
      y: parseFloat(el.style.top) || 50
    };
  });
  try { localStorage.setItem('so2web_touch_layout', JSON.stringify(lay)); } catch (e) {}
}

function resetTouchLayout() {
  try { localStorage.removeItem('so2web_touch_layout'); } catch (e) {}
  applyTouchLayout();
}

function applyTouchVisibility() {
  const el = document.getElementById('touch-ui');
  const show = document.body.classList.contains('customizing') ||
    (touchEnabled() && !menuMode && !gameOver);
  el.classList.toggle('hidden', !show);
}

function enterCustomize() {
  closeModal();
  document.body.classList.add('customizing');
  document.getElementById('customize-hint').classList.remove('hidden');
  applyTouchVisibility();
}

function exitCustomizeSave() {
  document.body.classList.remove('customizing');
  document.getElementById('customize-hint').classList.add('hidden');
  saveTouchLayout();
  applyTouchVisibility();
  AudioSys.click(700);
}

function initTouchUI() {
  applyTouchLayout();
  applyTouchVisibility();

  const doc = document;
  doc.addEventListener('pointerdown', e => {
    if (document.body.classList.contains('customizing')) {
      const el = e.target.closest && e.target.closest('#touch-ui .tbtn, #touch-ui #joy-zone');
      if (el) {
        TOUCH.dragBtn = el;
        const r = el.getBoundingClientRect();
        TOUCH.dragOffX = (e.clientX - (r.left + r.width / 2)) / window.innerWidth * 100;
        TOUCH.dragOffY = (e.clientY - (r.top + r.height / 2)) / window.innerHeight * 100;
        e.preventDefault();
      }
      return;
    }
    if (!touchEnabled() || e.pointerType !== 'touch') return;
    e.preventDefault();

    const btn = e.target.closest && e.target.closest('#touch-ui .tbtn');
    if (btn) {
      const action = btn.dataset.tb;
      if (action === 'fire') { TOUCH.pressed.fire = true; btn.classList.add('pressed'); tryFire(); }
      else if (action === 'jump') { TOUCH.pressed.jump = true; btn.classList.add('pressed'); }
      else if (action === 'ads') { TOUCH.pressed.ads = true; btn.classList.add('pressed'); updateAimState(); }
      else if (action === 'reload') { startReload(); btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 300); }
      else if (action === 'swap') { touchSwapWeapon(); btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 220); }
      else if (action === 'pause') { touchPause(); }
      return;
    }

    const joy = e.target.closest && e.target.closest('#joy-zone');
    if (joy && TOUCH.moveId === null) {
      TOUCH.moveId = e.pointerId;
      updateJoy(e);
      e.preventDefault();
      return;
    }

    // look-drag anywhere over the 3D view
    if (TOUCH.lookId === null && e.target === renderer.domElement) {
      TOUCH.lookId = e.pointerId;
      TOUCH.lastLookX = e.clientX;
      TOUCH.lastLookY = e.clientY;
    }
  }, { passive: false });

  doc.addEventListener('pointermove', e => {
    if (document.body.classList.contains('customizing')) {
      if (TOUCH.dragBtn) {
        let xPct = e.clientX / window.innerWidth * 100 - TOUCH.dragOffX;
        let yPct = e.clientY / window.innerHeight * 100 - TOUCH.dragOffY;
        xPct = Math.max(4, Math.min(96, xPct));
        yPct = Math.max(4, Math.min(96, yPct));
        TOUCH.dragBtn.style.left = xPct + '%';
        TOUCH.dragBtn.style.top = yPct + '%';
        TOUCH.dragBtn.style.transform = 'translate(-50%,-50%)';
        e.preventDefault();
      }
      return;
    }
    if (e.pointerId === TOUCH.moveId) { updateJoy(e); return; }
    if (e.pointerId === TOUCH.lookId && !player.dead) {
      const sens = aiming ? 0.0032 : 0.0044;
      player.yaw -= (e.clientX - TOUCH.lastLookX) * sens;
      player.pitch -= (e.clientY - TOUCH.lastLookY) * sens;
      player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
      TOUCH.lastLookX = e.clientX;
      TOUCH.lastLookY = e.clientY;
    }
  }, { passive: false });

  const up = e => {
    if (e.pointerId === TOUCH.moveId) {
      TOUCH.moveId = null;
      TOUCH.moveVec.x = 0; TOUCH.moveVec.y = 0;
      const knob = document.getElementById('joy-knob');
      knob.style.transform = 'translate(-50%,-50%)';
    }
    if (e.pointerId === TOUCH.lookId) TOUCH.lookId = null;
    if (TOUCH.dragBtn) TOUCH.dragBtn = null;
    for (const key of ['fire', 'jump', 'ads']) {
      if (TOUCH.pressed[key]) {
        TOUCH.pressed[key] = false;
        const b = document.querySelector('#touch-ui .tbtn[data-tb="' + key + '"]');
        if (b) b.classList.remove('pressed');
        if (key === 'ads') updateAimState();
        if (key === 'fire') semiLatch = false;
      }
    }
  };
  doc.addEventListener('pointerup', up);
  doc.addEventListener('pointercancel', up);
}

function updateJoy(e) {
  const zone = document.getElementById('joy-zone');
  const knob = document.getElementById('joy-knob');
  const r = zone.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx = dx / d * JOY_R; dy = dy / d * JOY_R; }
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  TOUCH.moveVec.x = dx / JOY_R;
  TOUCH.moveVec.y = dy / JOY_R;
}

function touchSwapWeapon() {
  const order = [];
  const primary = selectPrimaryKey();
  if (WEAPONS[primary]) order.push(primary);
  order.push('pistol');
  if (SAVE.equipped.knife) order.push('knife');
  const i = order.indexOf(currentWeaponKey);
  const next = order[(i + 1) % order.length];
  if (next && next !== currentWeaponKey) setWeapon(next);
}

function touchPause() {
  running = false;
  document.body.classList.add('paused');
  document.getElementById('pause').classList.remove('hidden');
  try { document.exitPointerLock(); } catch (e) {}
}

// hint box display (already markup): show gear on touch when playing too
function toggleAcBadge() {
  TOUCH.showBadge = !(localStorage.getItem('so2web_acbadge') !== '1');
  try { localStorage.setItem('so2web_acbadge', TOUCH.showBadge ? '1' : '0'); } catch (e) {}
  syncSettingsUI();
  updateHUD();
}

function acBadgeVisible() {
  try { return localStorage.getItem('so2web_acbadge') === '1'; } catch (e) { return false; }
}

function syncSettingsUI() {
  const tBtn = document.getElementById('btn-touch-toggle');
  if (tBtn) tBtn.textContent = touchEnabled() ? 'ON' : 'OFF';
  const bBtn = document.getElementById('btn-ac-badge');
  if (bBtn) bBtn.textContent = acBadgeVisible() ? 'HIDDEN' : 'SHOWN';
}

// ============================================================
// Operator profile (local device "account" — name + fake lock)
// ============================================================
const PROF = { name: '', hash: '' };
try {
  const raw = JSON.parse(localStorage.getItem('so2web_profile') || '{}');
  PROF.name = raw.name || '';
  PROF.hash = raw.hash || '';
} catch (e) {}

function profHash(str) { return btoa(unescape(encodeURIComponent('so2web~' + str))).slice(0, 20); }

function applyProfile() {
  MP.name = PROF.name || MP.name;
  const g = document.getElementById('menu-operator');
  if (g) g.textContent = '👤 operator: ' + MP.name + (PROF.hash ? ' 🔒' : '');
  const av = document.getElementById('prof-avatar');
  if (av) av.textContent = (MP.name[0] || 'P').toUpperCase();
  // broadcast a name change to the room roster if connected
  if (MP.ws && MP.ws.readyState === WebSocket.OPEN) {
    mpNetSend({ t: 'meta', n: MP.name });
  }
}

function openProfileInputsPrefill() {
  document.getElementById('prof-name').value = PROF.name;
  document.getElementById('prof-old').value = '';
  document.getElementById('prof-new').value = '';
  document.getElementById('prof-confirm').value = '';
  document.getElementById('prof-locked').classList.toggle('has-pass', !!PROF.hash);
}

function applyProfileSave() {
  const nameEl = document.getElementById('prof-name');
  const oldEl = document.getElementById('prof-old');
  const newEl = document.getElementById('prof-new');
  const confEl = document.getElementById('prof-confirm');
  const msg = document.getElementById('modal-msg');
  const name = (nameEl.value || '').trim();

  if (name.length < 3) { msg.textContent = '⚠ Name must be at least 3 characters.'; return; }
  if (PROF.hash && profHash(oldEl.value) !== PROF.hash) { msg.textContent = '🔒 Wrong current password — cannot save.'; return; }
  const np = newEl.value, cp = confEl.value;
  if (np || cp) {
    if (np.length < 3) { msg.textContent = '⚠ Password must be at least 3 characters.'; return; }
    if (np !== cp) { msg.textContent = '⚠ New passwords do not match.'; return; }
    PROF.hash = profHash(np);
  }
  PROF.name = name;
  try { localStorage.setItem('so2web_profile', JSON.stringify(PROF)); } catch (e) {}
  applyProfile();
  newEl.value = confEl.value = oldEl.value = '';
  document.getElementById('prof-locked').classList.toggle('has-pass', !!PROF.hash);
  msg.style.color = '#8fe3a2';
  msg.textContent = '✅ Profile saved! You are "' + MP.name + '" in every room' + (PROF.hash ? '.' : '.');
  setTimeout(() => { msg.style.color = ''; }, 400);
  AudioSys.kill();
}

function applyProfileClear() {
  const oldEl = document.getElementById('prof-old');
  const msg = document.getElementById('modal-msg');
  if (!PROF.hash) { msg.textContent = 'There is no password set.'; return; }
  if (profHash(oldEl.value) !== PROF.hash) { msg.textContent = '🔒 Wrong current password — cannot remove it.'; return; }
  PROF.hash = '';
  try { localStorage.setItem('so2web_profile', JSON.stringify(PROF)); } catch (e) {}
  applyProfile();
  oldEl.value = '';
  document.getElementById('prof-locked').classList.remove('has-pass');
  msg.textContent = '🔓 Password removed.';
  AudioSys.click(500);
}

// ============================================================
// Store / inventory / promocode UI
// ============================================================
function openModal(kind) {
  currentModalKind = kind;
  const modal = document.getElementById('modal');
  modal.classList.add('open');
  const msgEl = document.getElementById('modal-msg');
  msgEl.textContent = '';
  msgEl.style.color = '';
  const itemsEl = document.getElementById('modal-items');
  const promoEl = document.getElementById('modal-promo');
  const mpEl = document.getElementById('modal-mp');
  const setEl = document.getElementById('modal-settings');
  const mapsEl = document.getElementById('modal-maps');
  const profEl = document.getElementById('modal-profile');
  itemsEl.innerHTML = '';
  itemsEl.style.display = '';
  promoEl.style.display = 'none';
  mpEl.style.display = 'none';
  setEl.style.display = 'none';
  mapsEl.style.display = 'none';
  profEl.style.display = 'none';
  const titles = { guns: '🔫 GUN STORE', skins: '🧍 SKIN STORE', inventory: '🎒 INVENTORY', promo: '🎟️ ENTER PROMOCODE', mp: '🌐 MULTIPLAYER — SAME WI-FI', settings: '⚙️ SETTINGS', maps: '🗺️ CHOOSE MAP', profile: '👤 OPERATOR ACCOUNT' };
  document.getElementById('modal-title').textContent = titles[kind];
  if (kind === 'guns') CATALOG.guns.forEach(it => itemsEl.appendChild(storeCard(it)));
  else if (kind === 'skins') CATALOG.skins.forEach(it => itemsEl.appendChild(storeCard(it)));
  else if (kind === 'inventory') renderInventory(itemsEl);
  else if (kind === 'promo') promoEl.style.display = '';
  else if (kind === 'mp') { itemsEl.style.display = 'none'; mpEl.style.display = ''; syncLanHostUI(); renderFoundServers(); MP.lobbyRender(); }
  else if (kind === 'settings') { itemsEl.style.display = 'none'; setEl.style.display = ''; syncSettingsUI(); }
  else if (kind === 'maps') { itemsEl.style.display = 'none'; mapsEl.style.display = ''; renderMapCards(); }
  else if (kind === 'profile') { itemsEl.style.display = 'none'; profEl.style.display = ''; openProfileInputsPrefill(); }
  AudioSys.init();
  AudioSys.click(600);
}

function closeModal() {
  document.getElementById('modal-settings').style.display = 'none';
  document.getElementById('modal-maps').style.display = 'none';
  document.getElementById('modal-profile').style.display = 'none';
  document.getElementById('modal').classList.remove('open');
  currentModalKind = null;
}

function storeCard(it) {
  const card = document.createElement('div');
  card.className = 'item-card';
  const name = document.createElement('div');
  name.className = 'item-name';
  name.textContent = it.name;
  const desc = document.createElement('div');
  desc.className = 'item-desc';
  desc.textContent = it.desc || '';
  const foot = document.createElement('div');
  foot.className = 'item-foot';
  const price = document.createElement('span');
  price.className = 'item-price';
  price.textContent = it.price > 0 ? it.price + ' Ⓜ' : 'FREE';
  const btn = document.createElement('button');
  const owned = !!SAVE.owned[it.id];
  if (owned) {
    btn.textContent = 'EQUIP';
    btn.className = 'owned';
    btn.addEventListener('click', () => equipItem(it.id));
  } else {
    btn.textContent = 'BUY ' + it.price + ' Ⓜ';
    if (SAVE.money < it.price) btn.classList.add('cant');
    btn.addEventListener('click', () => buyItem(it.id));
  }
  foot.appendChild(price);
  foot.appendChild(btn);
  card.appendChild(name); card.appendChild(desc); card.appendChild(foot);
  return card;
}

function shopMsg(text) {
  document.getElementById('modal-msg').textContent = text;
}

function buyItem(id) {
  const it = findItem(id);
  if (!it) return;
  if (SAVE.owned[id]) { shopMsg('Already owned — equip it from INVENTORY.'); return; }
  if (SAVE.money < it.price) { shopMsg('Not enough Ⓜ — clear more waves to earn money!'); return; }
  SAVE.money -= it.price;
  SAVE.owned[id] = true;
  // auto-equip on purchase
  if (it.kind === 'rifle') SAVE.equipped.rifle = id;
  else if (it.kind === 'knife') SAVE.equipped.knife = id;
  else if (it.kind === 'skin') SAVE.equipped.skin = id;
  else if (it.kind === 'rifleSkin') SAVE.equipped.rifleSkin = id;
  saveGame();
  applySkinColors();
  if (currentModalKind === 'guns' || currentModalKind === 'skins') {
    document.getElementById('modal-items').innerHTML = '';
    (currentModalKind === 'guns' ? CATALOG.guns : CATALOG.skins).forEach(x => document.getElementById('modal-items').appendChild(storeCard(x)));
  }
  shopMsg('✅ ' + it.name + ' purchased and equipped!');
  AudioSys.kill();
  updateMoneyUI();
}

function equipItem(id) {
  const it = findItem(id);
  if (!it || !SAVE.owned[id]) { shopMsg('You do not own this item.'); return; }
  if (it.kind === 'skin') {
    SAVE.equipped.skin = id;
  } else if (it.kind === 'rifle') {
    SAVE.equipped.rifle = id;
  } else if (it.kind === 'knife') {
    SAVE.equipped.knife = (SAVE.equipped.knife === id) ? null : id;   // equip/unequip
    if (currentWeaponKey === 'knife' && !SAVE.equipped.knife) setWeapon(selectPrimaryKey());
  } else if (it.kind === 'rifleSkin') {
    SAVE.equipped.rifleSkin = (SAVE.equipped.rifleSkin === id) ? null : id;
  }
  applySkinColors();
  saveGame();
  updateHUD();
  AudioSys.click(700);
}

function renderMapCards() {
  const host = document.getElementById('map-cards');
  if (!host) return;
  host.innerHTML = '';
  Object.values(MAP_DEFS).forEach(def => {
    const card = document.createElement('div');
    card.className = 'item-card map-card ' + def.key;
    const art = document.createElement('div');
    art.className = 'map-art';
    const name = document.createElement('div');
    name.className = 'item-name';
    name.textContent = def.name + (SAVE.lastMap === def.key ? '  ★' : '');
    const desc = document.createElement('div');
    desc.className = 'item-desc';
    desc.textContent = def.desc;
    const foot = document.createElement('div');
    foot.className = 'item-foot';
    const size = document.createElement('span');
    size.className = 'item-price';
    size.textContent = def.half * 2 + '×' + def.half * 2;
    let btnError = null;
    const btn = document.createElement('button');
    btn.textContent = '▶ START';
    btn.addEventListener('click', () => {
      try {
        SAVE.lastMap = def.key; saveGame();
        AudioSys.init();
        AudioSys.click(650);
        if (menuMode) {
          closeModal();
          openTeamScreen(def.key);                      // app-style team pick (thief / police)
        } else if (MP.active) {
          closeModal();
          startMPMatch();                               // MP follows the lobby leader
        } else if (!gameOver) {
          closeModal();
          switchMapLive(def.key);                       // teleport into the new map mid-game
        } else {
          closeModal();
          startGame();
        }
      } catch (ex) {
        btnError = ex;
        shopMsg('⚠ Cannot start: ' + (ex && ex.message ? ex.message : ex));
      }
    });
    foot.appendChild(size); foot.appendChild(btn);
    card.appendChild(art); card.appendChild(name); card.appendChild(desc); card.appendChild(foot);
    host.appendChild(card);
  });
}

// Rebuild the map mid-match and teleport the player into its spawn area
function switchMapLive(key) {
  const def = MAP_DEFS[key] || MAP_DEFS.sandstone;
  const keepRunning = running;
  buildMap(key);
  const S = def.half;
  player.pos.set(0, 0, S - 14);
  player.vel.set(0, 0, 0);
  player.yaw = 0; player.pitch = 0;
  yawObject.position.copy(player.pos);
  running = keepRunning;
  addKillFeed('— TELEPORTED TO ' + def.name + ' —', true);
  // clear local FX so nothing hangs mid-air
  tracers.forEach(t => { scene.remove(t.line); });
  tracers.length = 0;
  updateHUD();
  try { safePointerLock(); } catch (e) {}
  applyTouchVisibility();
}

function invCard(title, tag, btnState, onAction) {
  const card = document.createElement('div');
  card.className = 'item-card';
  const name = document.createElement('div');
  name.className = 'item-name';
  name.textContent = title;
  const desc = document.createElement('div');
  desc.className = 'item-desc';
  desc.textContent = tag || '';
  card.appendChild(name); card.appendChild(desc);
  const foot = document.createElement('div');
  foot.className = 'item-foot';
  const btn = document.createElement('button');
  if (btnState === 'equipped') {
    btn.textContent = 'EQUIPPED ✓';
    btn.className = 'equipped';
    btn.disabled = true;
  } else if (btnState === 'cant') {
    btn.textContent = 'IN STORE';
    btn.className = 'cant';
    btn.disabled = true;
  } else {
    btn.textContent = btnState || 'EQUIP';
    btn.className = 'owned';
    btn.addEventListener('click', onAction);
  }
  foot.appendChild(btn);
  card.appendChild(foot);
  return card;
}

function renderInventory(itemsEl) {
  const section = (t) => { const h = document.createElement('div'); h.className = 'inv-section-title'; h.textContent = t; itemsEl.appendChild(h); };

  section('— RIFLES —');
  ['akr', 'm4'].forEach(id => {
    const it = findItem(id);
    if (!SAVE.owned[id]) return;
    const equipped = SAVE.equipped.rifle === id;
    itemsEl.appendChild(invCard(it.name, equipped ? 'Selected on key 1' : 'Click to select on key 1',
      equipped ? 'equipped' : 'EQUIP', () => equipItem(id)));
  });

  section('— RIFLE SKINS —');
  if (SAVE.owned['gakr']) {
    const equipped = SAVE.equipped.rifleSkin === 'gakr';
    itemsEl.appendChild(invCard('Golden AKR Skin', equipped ? 'Your AKR is 24K gold' : 'Click to plate your AKR',
      equipped ? 'equipped' : 'EQUIP', () => equipItem('gakr')));
  } else {
    itemsEl.appendChild(invCard('Golden AKR Skin', 'Available in GUN STORE', 'cant'));
  }

  section('— KNIVES —');
  [SAVE.owned['butterfly'] ? 'butterfly' : null].filter(Boolean).forEach(id => {
    const equipped = SAVE.equipped.knife === id;
    itemsEl.appendChild(invCard('Butterfly Knife', equipped ? 'Equipped on key 3' : 'Click to equip on key 3',
      equipped ? 'equipped' : 'EQUIP', () => equipItem(id)));
  });
  if (SAVE.owned['cKnife']) {
    const equipped = SAVE.equipped.knife === 'cKnife';
    itemsEl.appendChild(invCard('Combat Knife', equipped ? 'Equipped on key 3' : 'Click to equip on key 3',
      equipped ? 'equipped' : equipped === null ? 'UNEQUIP' : 'EQUIP', () => equipItem('cKnife')));
  } else {
    itemsEl.appendChild(invCard('Combat Knife', 'Available in GUN STORE', 'cant'));
  }
  const related = document.createElement('div');
  related.className = 'inv-section-title';
  related.innerHTML = SAVE.equipped.knife ? '' : '<span style="color:#77808a">No knife equipped — key 3 disabled.</span>';
  itemsEl.appendChild(related);

  section('— CHARACTER SKINS —');
  CATALOG.skins.forEach(s => {
    if (!SAVE.owned[s.id]) return;
    const equipped = SAVE.equipped.skin === s.id;
    itemsEl.appendChild(invCard(s.name, equipped ? 'Currently worn' : 'Click to wear', equipped ? 'equipped' : 'EQUIP', () => equipItem(s.id)));
  });

  // purchasable skins hint
  CATALOG.skins.forEach(s => {
    if (SAVE.owned[s.id]) return;
    itemsEl.appendChild(invCard(s.name, 'Available in SKIN STORE', 'cant'));
  });
}

function applyPromo() {
  const input = document.getElementById('promo-input');
  const v = (input.value || '').trim().toUpperCase();
  const msg = document.getElementById('modal-msg');
  if (!v) { msg.textContent = 'Enter a promocode first.'; return; }
  if (SAVE.promoUsed) { msg.textContent = 'This promocode was already used on this account.'; return; }
  if (Date.now() > PROMO_DEADLINE.getTime()) { msg.textContent = '⏰ This promocode has expired.'; return; }
  if (v !== PROMO_CODE) { msg.textContent = '❌ Invalid promocode. Check spelling and try again.'; return; }
  SAVE.owned['butterfly'] = true;
  SAVE.equipped.knife = 'butterfly';
  SAVE.promoUsed = true;
  saveGame();
  applySkinColors();
  input.value = '';
  msg.textContent = '🎁 PROMOCODE ACCEPTED — BUTTERFLY KNIFE unlocked and equipped (key 3)!';
  AudioSys.kill();
}

// ============================================================
// Flow control (wave restart, lock, resize)
// ============================================================
function setMenuCameraPose() {
  player.pos.set(10, 0, 30.8);
  player.vel.set(0, 0, 0);
  player.yaw = 0;              // face -Z → looks at the showcase character
  player.pitch = -0.09;
  yawObject.position.copy(player.pos);
  yawObject.rotation.y = player.yaw;
  pitchObject.rotation.x = player.pitch;
  pitchObject.position.y = player.eyeHeight;
  camera.rotation.z = 0;
  camera.fov = 68;
  camera.updateProjectionMatrix();
  if (weaponGroup) weaponGroup.visible = false;
}

function gotoMenu() {
  if (MP.active) mpStop();
  TEAM.mode = false;
  TEAM.counts = null;
  enemies.slice().forEach(e => { scene.remove(e.group); });
  enemies.length = 0; enemyMeshes.length = 0;
  running = false; gameOver = false; player.dead = false;
  player.health = 100; player.armor = 50;
  player.kills = 0; player.shotsFired = 0; player.shotsHit = 0;
  reloading = false;
  document.getElementById('reload-hint').style.visibility = 'hidden';
  betweenWaves = false; enemiesToSpawn = 0; currentSpread = 0;
  camera.rotation.z = 0;
  pitchObject.position.y = player.eyeHeight;
  currentWeaponKey = selectPrimaryKey();
  applySkinColors();
  applyWeaponVisibility();
  updateHUD();
  updateAcBadge();
  menuMode = true;
  if (showcase) showcase.visible = true;
  refreshShowcaseKnife();
  document.getElementById('pause').classList.add('hidden');
  document.getElementById('death').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  document.body.classList.remove('playing', 'paused');
  document.body.classList.add('in-menu');
  setTopBarMode(false);
  setMenuCameraPose();
  applyTouchVisibility();
}

function startGame() {
  AudioSys.init();
  closeModal();
  menuMode = false;
  document.getElementById('btn-restart').textContent = 'PLAY AGAIN';
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('death').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  document.body.classList.remove('in-menu', 'paused');
  document.body.classList.add('playing');
  if (showcase) showcase.visible = false;
  // build the chosen map (only if it changed)
  const mapKey = MAP_DEFS[SAVE.lastMap] ? SAVE.lastMap : 'sandstone';
  if (builtMapKey !== mapKey) buildMap(mapKey);
  // reset player to spawn and loadout
  const S = MAP_DEFS[builtMapKey].half;
  player.pos.set(0, 0, S - 14); player.vel.set(0, 0, 0);
  player.yaw = 0; player.pitch = 0;      // face the map center (-Z)
  yawObject.position.copy(player.pos);
  currentWeaponKey = selectPrimaryKey();
  applyWeaponVisibility();
  if (weaponGroup) weaponGroup.visible = true;
  try { safePointerLock(); } catch (e) {}
  startWave(1);
  running = true;
  gameOver = false;
  updateHUD();
  updateAcBadge();
  applyTouchVisibility();
}

function restartGame() {
  if (MP.active) { mpRespawn(); return; }
  if (TEAM.mode) { teamRespawn(); return; }
  // clear enemies
  enemies.slice().forEach(e => { scene.remove(e.group); });
  enemies.length = 0; enemyMeshes.length = 0;
  Object.keys(WEAPONS).forEach(k => {
    WEAPONS[k].ammo = WEAPONS[k].mag;
  });
  WEAPONS.rifle.reserve = 120; WEAPONS.pistol.reserve = 60; WEAPONS.m4.reserve = 140;
  const S = MAP_DEFS[builtMapKey] ? MAP_DEFS[builtMapKey].half : 44;
  player.pos.set(0, 0, S - 14);
  player.vel.set(0, 0, 0);
  player.health = 100; player.armor = 50;
  player.kills = 0; player.shotsFired = 0; player.shotsHit = 0;
  player.dead = false; player.yaw = 0; player.pitch = 0;
  camera.rotation.z = 0;
  pitchObject.position.y = player.eyeHeight;
  score = 0; wave = 1; betweenWaves = false; enemiesToSpawn = 0;
  reloading = false;
  document.getElementById('reload-hint').style.visibility = 'hidden';
  currentSpread = 0;
  updateHUD();
  document.getElementById('death').classList.add('hidden');
  document.body.classList.remove('in-menu', 'paused');
  currentWeaponKey = selectPrimaryKey();
  applyWeaponVisibility();
  applySkinColors();
  if (weaponGroup) weaponGroup.visible = true;
  try { safePointerLock(); } catch (e) {}
  startWave(1);
  running = true;
  gameOver = false;
  updateAcBadge();
  applyTouchVisibility();
}

function resumeFromPause() {
  document.getElementById('pause').classList.add('hidden');
  document.body.classList.remove('paused');
  running = !player.dead && !gameOver;
  if (!running) return;
  try { safePointerLock(); } catch (e) {}
  updateAcBadge();
  applyTouchVisibility();
}

function onPointerLockChange() {
  if (document.pointerLockElement !== document.body && running && !gameOver) {
    running = false;
    document.body.classList.add('paused');
    document.getElementById('pause').classList.remove('hidden');
  } else if (document.pointerLockElement === document.body && !gameOver) {
    running = true;
    document.body.classList.remove('paused');
    document.getElementById('pause').classList.add('hidden');
  }
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ============================================================
// Main loop
// ============================================================
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (running) {
    updatePlayer(dt);

    // fire input: LMB or F key; reset semi-auto latch when neither is held
    const wantFire = mouseDown || keys['KeyF'] || TOUCH.pressed.fire;
    if (!wantFire) semiLatch = false;
    else tryFire();

    for (const e of enemies) e.update(dt);
    updateWaves(dt);
    updateFX(dt);
    drawRadar();

    // LAN multiplayer: push my state, pull remote avatars
    if (MP.active) {
      MP.sendTimer -= dt;
      if (MP.sendTimer <= 0) { MP.sendTimer = 0.07; mpSendState(); }
      mpUpdateRemotes(dt);
    }
  }

  // animate gun recoil/ads even when paused slightly — only when running
  if (running) {
    // ADS transition + bob
    const targetX = aiming ? 0 : hipX;
    const targetY = aiming ? -0.055 : hipY;
    const targetZ = aiming ? -0.25 : hipZ;
    weaponGroup.position.x += (targetX - weaponGroup.position.x) * Math.min(1, dt * 14);
    weaponGroup.position.y += (targetY - weaponGroup.position.y) * Math.min(1, dt * 14);
    weaponGroup.position.z += (targetZ - weaponGroup.position.z) * Math.min(1, dt * 14);
    if (!aiming && Math.hypot(player.vel.x, player.vel.z) > 0.5 && player.onGround) {
      weaponGroup.position.x += Math.sin(gunBobT) * 0.007;
      weaponGroup.position.y -= Math.abs(Math.cos(gunBobT)) * 0.007;
    }
    const kick = gunRecoil * 0.06;
    if (currentWeaponKey === 'knife' && knifeSwingT > 0) {
      // knife swing animation
      knifeSwingT -= dt;
      const k = Math.max(0, knifeSwingT) / 0.28;
      const s = Math.sin((1 - k) * Math.PI);
      weaponGroup.rotation.x = -s * 0.95;
      weaponGroup.rotation.z = -s * 0.5;
    } else {
      weaponGroup.rotation.z = 0;
      weaponGroup.rotation.x = gunRecoil * 0.12;
      weaponGroup.position.z += kick;
    }
    // crosshair spread visual
    const spreadPx = 6 + currentSpread * 900 + (player.onGround ? 0 : 10);
    document.getElementById('crosshair').style.setProperty('--sp', spreadPx + 'px');
    applyCrosshairSpread();
  }

  // menu: showcase character slowly rotates
  if (menuMode && showcase) {
    showcase.rotation.y += dt * 0.55;
  }

  renderer.render(scene, camera);
}

function applyCrosshairSpread() {
  const ch = document.getElementById('crosshair');
  const sp = parseFloat(ch.style.getPropertyValue('--sp')) || 6;
  ch.querySelector('.top').style.top = (-sp - 8) + 'px';
  ch.querySelector('.bottom').style.top = sp + 'px';
  ch.querySelector('.left').style.left = (-sp - 8) + 'px';
  ch.querySelector('.right').style.left = sp + 'px';
}

// low-health blood overlay pulse
setInterval(() => {
  const bo = document.getElementById('blood-overlay');
  if (running && !player.dead && player.health < 35) {
    bo.style.opacity = String(0.25 + Math.sin(Date.now() / 300) * 0.15);
  } else {
    bo.style.opacity = '0';
  }
}, 120);

// boot
init();
updateHUD();
