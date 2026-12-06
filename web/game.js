/* ============================================================
   SHERIFGUN1 — ROBLOX-STYLE MURDER MYSTERY
   A round-based 3D murder game.
   1 Murderer (knife) • 1 Sheriff (gun) • Innocents (+ YOU)
   + Lobby hub • Map choosing (8 free maps) • Knife shop
   + Persistent wallet & unlocks (localStorage)
   + Solo mode • LAN multiplayer (WebSocket relay)
   ============================================================ */
'use strict';

/* ---------------- helpers ---------------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}
const fmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

/* ---------------- audio (WebAudio, no assets) ---------------- */
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return AC; }
function beep(freq, dur, type = 'sine', vol = 0.15, slide = 0, when = 0) {
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur = 0.15, vol = 0.3, freq = 1000) {
  const a = ac(); if (!a) return;
  const t0 = a.currentTime;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(a.destination);
  src.start(t0);
}
const sfx = {
  shot()  { noiseBurst(0.18, 0.5, 1500); beep(160, 0.12, 'sawtooth', 0.2, -100); },
  stab()  { noiseBurst(0.09, 0.35, 900); beep(220, 0.08, 'triangle', 0.15, -120); },
  swing() { noiseBurst(0.06, 0.15, 2500); },
  death() { beep(140, 0.4, 'sawtooth', 0.25, -90); },
  coin()  { beep(900, 0.07, 'sine', 0.15); beep(1350, 0.1, 'sine', 0.15, 0, 0.07); },
  jump()  { beep(300, 0.1, 'sine', 0.1, 220); },
  win()   { [440, 554, 659, 880].forEach((f, i) => beep(f, 0.18, 'triangle', 0.18, 0, i * 0.12)); },
  lose()  { [330, 262, 196].forEach((f, i) => beep(f, 0.25, 'sawtooth', 0.2, 0, i * 0.15)); },
  buy()   { beep(700, 0.08, 'triangle', 0.2); beep(1050, 0.12, 'triangle', 0.2, 0, 0.08); beep(1400, 0.16, 'triangle', 0.2, 0, 0.16); },
};

/* ---------------- persistence ---------------- */
const SAVE_KEY = 'mm2_blocktown_save';
const ALL_MAPS = ['blocktown', 'foundry', 'steelworks', 'blockout', 'dockside', 'snowville', 'desert', 'neon'];
let save = { wallet: 250, knives: ['default'], equipped: 'default', map: 'blocktown', maps: ALL_MAPS.slice() };
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (s && typeof s.wallet === 'number') save = Object.assign(save, s);
} catch (e) {}
save.maps = ALL_MAPS.slice();               // all maps are always free
if (!save.knives.includes('default')) save.knives.push('default');
if (!save.map || !ALL_MAPS.includes(save.map)) save.map = 'blocktown';
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

/* ---------------- catalogs: knives & maps ---------------- */
const RARITY = {
  common:    { color: '#9aa7bf', label: 'Common' },
  uncommon:  { color: '#4dff88', label: 'Uncommon' },
  rare:      { color: '#4da3ff', label: 'Rare' },
  epic:      { color: '#b06bff', label: 'Epic' },
  legendary: { color: '#ff9d3f', label: 'Legendary' },
  godly:     { color: '#ff4d6d', label: 'Godly' },
};
const KNIVES = [
  { id: 'default',  name: 'Default',      rarity: 'common',    price: 0,    blade: 0xc8ccd4, glow: 0 },
  { id: 'copper',   name: 'Copper',       rarity: 'common',    price: 150,  blade: 0xd07a3f, glow: 0 },
  { id: 'steel',    name: 'Steel Fang',   rarity: 'uncommon',  price: 350,  blade: 0x9fd8e8, glow: 0 },
  { id: 'amber',    name: 'Amber Edge',   rarity: 'rare',      price: 600,  blade: 0xffb347, glow: 0x552d00 },
  { id: 'violet',   name: 'Violet Razor', rarity: 'epic',      price: 900,  blade: 0xb06bff, glow: 0x552299 },
  { id: 'inferno',  name: 'Inferno',      rarity: 'legendary', price: 1400, blade: 0xff5a3c, glow: 0x882200 },
  { id: 'frost',    name: 'Frost',        rarity: 'godly',     price: 2500, blade: 0xbfefff, glow: 0x2288cc },
];
function knifeDef(id) { return KNIVES.find(k => k.id === id) || KNIVES[0]; }

const MAPS = {
  blocktown: {
    name: 'BLOCKTOWN', desc: 'The classic neighborhood. Trust no one.', style: 'town', accent: 0x2f6b3f,
    sky: 0x0a0f1e, fog: 0x0a0f1e, ground: 0x2b4436, path: 0x8a7a5c, wall: 0x3a3f52,
    house: 0x6b5a48, roof: 0x4a3527, crate: 0x8a6a3f, hedge: 0x2f5d3a, trunk: 0x5a4030,
    tree: 0x2f6b3f, fountain: 0x7d8496, water: 0x2e6f8e, lamp: 0xffb46b, win: 0xffd9a0, snow: false,
  },
  foundry: {
    name: 'FOUNDRY YARD', desc: 'Orange warehouse arena. Crates, barrels and blind corners.', style: 'warehouse', accent: 0xff8a2b,
    sky: 0x2a1a0e, fog: 0x3a2414, ground: 0x4a423c, path: 0x6a6155, wall: 0xe0701f,
    house: 0xd0601c, roof: 0x8a3c12, crate: 0xe8c878, hedge: 0x6b4a2f, trunk: 0x6b4a2f,
    tree: 0x7a6a4f, fountain: 0x8a8f99, water: 0x3f8f9e, lamp: 0xffb060, win: 0xffb366, snow: false,
  },
  steelworks: {
    name: 'STEELWORKS', desc: 'Cold industrial plant. Grey steel and cyan lamps.', style: 'warehouse', accent: 0x4fd6e8,
    sky: 0x0c1420, fog: 0x14202e, ground: 0x343a45, path: 0x4a5566, wall: 0x46587a,
    house: 0x3c4c6a, roof: 0x243044, crate: 0xa7b2c4, hedge: 0x2f4a5a, trunk: 0x3a4050,
    tree: 0x3f7a6a, fountain: 0x55616e, water: 0x1de8b8, lamp: 0x4de8ff, win: 0x66f0ff, snow: false,
  },
  blockout: {
    name: 'BLOCK OUT', desc: 'Grey-box urban arena. Catwalks, stairs and a water tower.', style: 'blockout', accent: 0x3f6fa8,
    sky: 0x9aa6b2, fog: 0xa8b3bf, ground: 0x6a7178, path: 0x262a2f, wall: 0xa8b0b8,
    house: 0x5f6870, roof: 0x414952, crate: 0x7c848c, hedge: 0x6c747c, trunk: 0x545b62,
    tree: 0x63707a, fountain: 0x8a9299, water: 0x3f7198, lamp: 0xfff0d0, win: 0xfff4dd, snow: false,
  },
  dockside: {
    name: 'DOCKSIDE YARD', desc: 'Low-poly container docks. Colourful cover and a crane.', style: 'dockside', accent: 0xe8743c,
    sky: 0x0e1a24, fog: 0x14242e, ground: 0x6e7379, path: 0x4e5359, wall: 0xbfc4c9,
    house: 0xb45838, roof: 0x8a3f28, crate: 0x3a8fbf, hedge: 0x5a6a72, trunk: 0x5f666e,
    tree: 0x4f7a6a, fountain: 0x9aa1a9, water: 0x2e88aa, lamp: 0xffc46b, win: 0xffd9a0, snow: false,
  },
  snowville: {
    name: 'SNOWY VILLAGE', desc: 'Falling snow. Silent streets. A killer in the storm.', style: 'town', accent: 0xdfe8f2,
    sky: 0x101828, fog: 0x18222f, ground: 0xdfe8f2, path: 0xbcc9d8, wall: 0x5a6d8a,
    house: 0x8a97ad, roof: 0x46536b, crate: 0x9aa8bd, hedge: 0x6f8f7f, trunk: 0x5a4030,
    tree: 0x3f6b4f, fountain: 0x93a7bd, water: 0x9fd0e8, lamp: 0x9fc8ff, win: 0xffd9a0, snow: true,
  },
  desert: {
    name: 'DESERT OUTPOST', desc: 'Old adobe walls. Long shadows. Nowhere to run.', style: 'town', accent: 0xb59a5e,
    sky: 0x1a1208, fog: 0x241a10, ground: 0x8a6f42, path: 0xb59a5e, wall: 0x6b5236,
    house: 0x9c7a4c, roof: 0x6b4f2f, crate: 0xa8813f, hedge: 0x7a8f3f, trunk: 0x6b4a2f,
    tree: 0x5f8f3f, fountain: 0xb0955e, water: 0x3f8f9e, lamp: 0xffc46b, win: 0xffc46b, snow: false,
  },
  neon: {
    name: 'NEON DISTRICT', desc: 'Cyber streets glow. The blade hides in the dark.', style: 'town', accent: 0x1de8b8,
    sky: 0x060a14, fog: 0x0a0e1a, ground: 0x1a1e2a, path: 0x2a3040, wall: 0x252b3a,
    house: 0x2e3648, roof: 0x1e2433, crate: 0x3a4256, hedge: 0x2a4a3a, trunk: 0x2f3442,
    tree: 0x2f6b3f, fountain: 0x33415a, water: 0x1de8b8, lamp: 0x4de8ff, win: 0x66f0ff, snow: false,
  },
};

/* ---------------- three.js setup ---------------- */
const ARENA = 84, half = ARENA / 2, ROUND_TIME = 180;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const hemiL = new THREE.HemisphereLight(0x93b8ff, 0x1a2436, 0.55);
scene.add(hemiL);
const moonL = new THREE.DirectionalLight(0xcfe0ff, 0.85);
moonL.position.set(45, 70, 25);
moonL.castShadow = true;
moonL.shadow.mapSize.set(2048, 2048);
Object.assign(moonL.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 220 });
scene.add(moonL);

/* muzzle-flash light (shared) */
const flashL = new THREE.PointLight(0xffc36b, 0, 14);
scene.add(flashL);

/* ============================================================
   MAP SYSTEM — rebuildable per selected map
   ============================================================ */
const colliders = [];   // {type:'box',minX..} | {type:'circle',x,z,r}
const wallMeshes = [];  // meshes that block line-of-sight / bullets
let mapGroup = null, snowPts = null;

const matCache = {};
function mat(color, rough = 0.9, metal = 0) {
  const key = color + '_' + rough + '_' + metal;
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  return matCache[key];
}

function clearMap() {
  if (mapGroup) { scene.remove(mapGroup); mapGroup = null; }
  colliders.length = 0;
  wallMeshes.length = 0;
  snowPts = null;
}

function buildMap(id) {
  clearMap();
  const M = MAPS[id];
  mapGroup = new THREE.Group();
  scene.add(mapGroup);
  scene.background = new THREE.Color(M.sky);
  scene.fog = new THREE.Fog(M.fog, 40, 135);
  /* per-map lighting mood */
  if (M.style === 'warehouse') {
    hemiL.intensity = 0.95;
    hemiL.color.setHex(0xffd8b0);
    hemiL.groundColor.setHex(0x3a2a20);
    moonL.intensity = 1.05;
    moonL.color.setHex(0xffe0c0);
  } else if (M.style === 'blockout') {
    /* overcast daylight white-box */
    hemiL.intensity = 0.78;
    hemiL.color.setHex(0xdfe6ee);
    hemiL.groundColor.setHex(0x6d747c);
    moonL.intensity = 0.9;
    moonL.color.setHex(0xf2f6fa);
  } else if (M.style === 'dockside') {
    hemiL.intensity = 0.72;
    hemiL.color.setHex(0xbcd4e8);
    hemiL.groundColor.setHex(0x2a3038);
    moonL.intensity = 0.9;
    moonL.color.setHex(0xcfe4ff);
  } else {
    hemiL.intensity = 0.55;
    hemiL.color.setHex(0x93b8ff);
    hemiL.groundColor.setHex(0x1a2436);
    moonL.intensity = 0.85;
    moonL.color.setHex(0xcfe0ff);
  }

  function box(x, y, z, w, h, d, color, solid = true, los = true, parent = mapGroup, walk = false, bottom = undefined) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    if (solid) {
      colliders.push({
        type: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
        top: y + h / 2,          // feet above this can pass / stand on it
        bottom: bottom,          // pass underneath when this is set
        walk,                    // true = can be stood upon (platform)
        low: y + h / 2 <= 1.9,   // short enough to jump over
      });
    }
    if (los) wallMeshes.push(m);
    return m;
  }

  /* ground + paths */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(ARENA + 16, ARENA + 16), mat(M.ground));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  mapGroup.add(ground);

  if (M.style === 'warehouse') buildWarehouse(M, box);
  else if (M.style === 'blockout') buildBlockout(M, box);
  else if (M.style === 'dockside') buildDockside(M, box);
  else buildTown(M, box);

  /* falling snow */
  if (M.snow) snowPts = makeSnow();
}

/* ---------------- town maps (Blocktown / Snowy / Desert / Neon) ---------------- */
function buildTown(M, box) {
  const pathMat = mat(M.path);
  function path(x, z, w, d) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.02, z);
    p.receiveShadow = true;
    mapGroup.add(p);
  }
  path(0, 0, 10, ARENA - 10);
  path(0, 0, ARENA - 10, 10);

  /* perimeter walls */
  box(0, 2.5, -half, ARENA + 2, 5, 1.2, M.wall);
  box(0, 2.5,  half, ARENA + 2, 5, 1.2, M.wall);
  box(-half, 2.5, 0, 1.2, 5, ARENA + 2, M.wall);
  box( half, 2.5, 0, 1.2, 5, ARENA + 2, M.wall);

  /* houses with doorways + glowing windows */
  function house(cx, cz, w, d, doors) {
    const t = 0.7, h = 3.6, gap = 2.6, hw = w / 2, hd = d / 2;
    [['n', cz - hd], ['s', cz + hd]].forEach(([k, z]) => {
      if (doors.includes(k)) {
        const seg = (w - gap) / 2;
        box(cx - (gap / 2 + seg / 2), h / 2, z, seg, h, t, M.house);
        box(cx + (gap / 2 + seg / 2), h / 2, z, seg, h, t, M.house);
        box(cx, h - 0.6, z, gap, 1.2, t, M.house, false, true);
      } else box(cx, h / 2, z, w, h, t, M.house);
    });
    [['w', cx - hw], ['e', cx + hw]].forEach(([k, x]) => {
      if (doors.includes(k)) {
        const seg = (d - gap) / 2;
        box(x, h / 2, cz - (gap / 2 + seg / 2), t, h, seg, M.house);
        box(x, h / 2, cz + (gap / 2 + seg / 2), t, h, seg, M.house);
        box(x, h - 0.6, cz, t, 1.2, gap, M.house, false, true);
      } else box(x, h / 2, cz, t, h, d, M.house);
    });
    box(cx, h + 0.35, cz, w + 1.2, 0.7, d + 1.2, M.roof, false, false); // roof
    const wm = new THREE.MeshStandardMaterial({ color: M.win, emissive: M.win, emissiveIntensity: 1.3 });
    [[cx - w / 4, cz - hd / 2], [cx + w / 4, cz - hd / 2]].forEach(([x, z]) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.12), wm);
      win.position.set(x, 2.2, z + 0.37); mapGroup.add(win);
    });
  }
  house(-24, -20, 16, 12, ['e']);
  house(24, -22, 14, 14, ['w', 's']);
  house(24, 22, 16, 12, ['n']);
  house(-24, 22, 14, 12, ['e', 'w']);
  house(0, -32, 12, 10, ['s']);
  house(0, 34, 12, 10, ['n']);

  /* crates (some stacked) */
  const CRATES = [[8, -8], [9.6, -8], [8.8, -6.5], [-10, 10], [-10, 11.7], [-8.4, 10.8], [-14, -4], [16, 8], [17.7, 8], [-6, -16], [12, 18], [-18, 8]];
  CRATES.forEach(([x, z], i) => {
    box(x, 0.85, z, 1.7, 1.7, 1.7, M.crate);
    if (i % 3 === 0) box(x + 0.1, 2.55, z - 0.1, 1.5, 1.5, 1.5, M.crate);
  });

  /* courtyard hedges */
  box(0, 0.7, -12, 14, 1.4, 1.2, M.hedge);
  box(0, 0.7, 12, 14, 1.4, 1.2, M.hedge);
  box(-12, 0.7, 0, 1.2, 1.4, 14, M.hedge);
  box(12, 0.7, 0, 1.2, 1.4, 14, M.hedge);

  /* fountain */
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 1.1, 20), mat(M.fountain));
  fountain.position.y = 0.55; fountain.castShadow = true; fountain.receiveShadow = true;
  mapGroup.add(fountain);
  const waterMat = new THREE.MeshStandardMaterial({ color: M.water, emissive: M.water, emissiveIntensity: 0.35, roughness: 0.3 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.15, 20), waterMat);
  water.position.y = 1.05; mapGroup.add(water);
  colliders.push({ type: 'circle', x: 0, z: 0, r: 3.5, top: 1.1, walk: true });

  /* trees */
  [[38, 0], [-38, 0], [0, 38], [0, -38], [34, 34], [-34, 34], [34, -34], [-34, -34]].forEach(([x, z]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2.8, 8), mat(M.trunk));
    trunk.position.set(x, 1.4, z); trunk.castShadow = true; mapGroup.add(trunk);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 8), mat(M.tree));
    top.position.set(x, 4.2, z); top.castShadow = true; mapGroup.add(top);
    colliders.push({ type: 'circle', x, z, r: 0.55, top: 5.6 });
  });

  addLamps(M);
}

/* ---------------- BLOCK OUT (grey-box urban level) ---------------- */
function buildBlockout(M, box) {
  const concrete = 0xb2b9c0, plaza = 0x9aa1a8, darkTop = 0x3f474f, blue = 0x3f6fa8;
  const black = 0x1e2228, yellow = 0xd8c53a;

  /* ground: asphalt roads + pale concrete blocks */
  const roadMat = mat(0x24282d, 1);
  const roads = [[0, 0, 12, ARENA], [0, -6, ARENA, 11], [18, 0, 9, ARENA], [-20, 0, 9, ARENA]];
  roads.forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.02, z); p.receiveShadow = true; mapGroup.add(p);
  });
  /* concrete plaza patches */
  [[-24, 22, 16, 14], [22, 24, 16, 14], [24, -24, 18, 14], [-24, -24, 14, 16]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0x868d94, 1));
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.035, z); p.receiveShadow = true; mapGroup.add(p);
  });
  /* road markings */
  const markMat = new THREE.MeshStandardMaterial({ color: 0xe8e2c8, roughness: 1 });
  for (let z = -38; z < 40; z += 6) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.6), markMat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.04, z); mapGroup.add(m);
  }

  /* boundary: concrete with white stripe */
  box(0, 2.4, -half, ARENA + 2, 4.8, 1.1, concrete);
  box(0, 2.4,  half, ARENA + 2, 4.8, 1.1, concrete);
  box(-half, 2.4, 0, 1.1, 4.8, ARENA + 2, concrete);
  box( half, 2.4, 0, 1.1, 4.8, ARENA + 2, concrete);

  /* === BUILDING BLOCKS (flat-roofed slate slabs like the reference) === */
  function building(x, z, w, d, h, roofCol) {
    box(x, h / 2, z, w, h, d, M.house);
    box(x, h + 0.15, z, w + 0.5, 0.3, d + 0.5, roofCol || darkTop, false, false);
    /* roof parapet */
    box(x, h + 0.6, z - d / 2 + 0.2, w, 0.6, 0.3, darkTop, false, false);
    box(x, h + 0.6, z + d / 2 - 0.2, w, 0.6, 0.3, darkTop, false, false);
  }
  building(-30, -30, 14, 12, 5);
  building(-6, -30, 16, 10, 3.6);
  building(21, -34, 12, 9, 6);
  building(32, 18, 12, 16, 4.5);
  building(4, 32, 18, 10, 3.2);
  building(-30, 30, 12, 12, 5.5);
  building(-6, 8, 8, 8, 2.6);   // small kiosk on the main road
  building(24, -4, 7, 9, 3.0);

  /* === STAIRS (blue, climbing onto low roofs) === */
  function stairs(x, z, steps, rotY, height) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const sw = 3.2, sh = height / steps, sd = 0.75;
    for (let i = 0; i < steps; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), mat(blue));
      s.position.set(0, sh * (i + 0.5), -i * sd); s.castShadow = true; s.receiveShadow = true; g.add(s);
    }
    /* steps are walkable ramps — no invisible blocking box */
  }
  stairs(-1, -23, 5, 0, 3.6);
  stairs(28, 11, 6, Math.PI / 2, 4.5);
  stairs(-23, 23, 5, Math.PI, 3.2);

  /* === CATWALK (elevated bridge across the arena) === */
  function catwalk(x, z, len, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 2.4), mat(0x5a626c));
    deck.position.y = 4.2; deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
    /* railings */
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), mat(darkTop));
      rail.position.set(0, 5.2, side * 1.15); g.add(rail);
      for (let i = -len / 2; i <= len / 2; i += 2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), mat(darkTop));
        post.position.set(i, 4.7, side * 1.15); g.add(post);
      }
    }
    /* support legs (real physical posts only) */
    for (const lx of [-len / 2 + 1.5, len / 2 - 1.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), mat(darkTop));
      leg.position.set(lx, 2.1, 0); leg.castShadow = true; g.add(leg);
      const wx = x + lx * Math.cos(rotY), wz = z - lx * Math.sin(rotY);
      colliders.push({ type: 'circle', x: wx, z: wz, r: 0.45, top: 4.2 });
    }
  }
  catwalk(14, 22, 22, 0);
  catwalk(-16, -10, 18, Math.PI / 2);

  /* === GUARD TOWERS === */
  function guardTower(x, z) {
    for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.8, 0.35), mat(darkTop));
      leg.position.set(x + ox, 2.4, z + oz); leg.castShadow = true; mapGroup.add(leg);
      colliders.push({ type: 'circle', x: x + ox, z: z + oz, r: 0.4, top: 4.8 });
    }
    box(x, 4.9, z, 4, 0.35, 4, 0x6a737d, false, false);
    box(x, 5.9, z - 1.8, 4, 1.8, 0.25, darkTop, false, false);
    box(x, 5.9, z + 1.8, 4, 1.8, 0.25, darkTop, false, false);
  }
  guardTower(-36, 4);
  guardTower(36, -8);

  /* === WATER TOWER (signature blue landmark) === */
  (function waterTower(x, z) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7, 6), mat(blue));
      leg.position.set(x + Math.cos(a) * 2.2, 3.5, z + Math.sin(a) * 2.2);
      leg.rotation.z = Math.cos(a) * 0.12; leg.rotation.x = -Math.sin(a) * 0.12;
      leg.castShadow = true; mapGroup.add(leg);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3, 12), mat(0x4a7fa8));
    tank.position.set(x, 8.4, z); tank.castShadow = true; mapGroup.add(tank);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.4, 12), mat(0x35618a));
    cap.position.set(x, 10.6, z); mapGroup.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.66, 2.66, 0.2, 12), mat(0x2b4d70));
    band.position.set(x, 9.6, z); mapGroup.add(band);
    colliders.push({ type: 'circle', x, z, r: 2.5, top: 9.8 });
  })(-34, -18);

  /* === BARRIER OBJECTS: jersey barriers, pallets, sandbags === */
  function jersey(x, z, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1, 0.7), mat(concrete));
    b.position.y = 0.5; b.castShadow = true; g.add(b);
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 0.4), mat(0xc9ced3));
    t.position.y = 1.15; t.castShadow = true; g.add(t);
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    colliders.push({ type: 'box', minX: x - (cos ? 1.6 : 0.4), maxX: x + (cos ? 1.6 : 0.4),
      minZ: z - (cos ? 0.4 : 1.6), maxZ: z + (cos ? 0.4 : 1.6), top: 1.35, low: true });
  }
  [[8, -12, 0], [8, -16, 0.3], [-8, 4, 1.57], [-8, 8, 1.4], [16, -8, 0], [-16, 14, 1.57], [2, 18, 0.2]]
    .forEach(([x, z, r]) => jersey(x, z, r));

  function pallet(x, z, n) {
    for (let i = 0; i < n; i++) box(x + rand(-0.2, 0.2), 0.35 + i * 0.55, z + rand(-0.2, 0.2), 2, 0.5, 1.6, 0xa8905f);
  }
  pallet(30, -20, 2); pallet(-14, -30, 1); pallet(26, 26, 2); pallet(-30, 16, 1);

  /* yellow hazard posts along the road */
  for (let z = -34; z <= 34; z += 8) {
    [[5.4, z], [-5.4, z]].forEach(([x, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6), mat(yellow));
      post.position.set(x, 0.45, pz); mapGroup.add(post);
      colliders.push({ type: 'circle', x, z: pz, r: 0.22, top: 0.9 });
    });
  }

  addLamps(M);
}

/* ---------------- DOCKSIDE (low-poly container yard) ---------------- */
function buildDockside(M, box) {
  const containerCols = [0xd9503f, 0x2f8fc9, 0x2ba7a0, 0xe0a33c, 0x4f7dc9];
  const shedCol = 0xe07a44, shedRoof = 0xa8522f;
  const palletWood = 0xb09062, concrete = 0xc9cdd1;

  /* concrete apron + asphalt lanes */
  const laneMat = mat(0x5f646a, 1);
  [[-14, 0, 16, ARENA], [14, 0, 16, ARENA], [0, -20, ARENA, 14]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), laneMat);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.02, z); p.receiveShadow = true; mapGroup.add(p);
  });
  /* painted lane lines */
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8dfa8, roughness: 1 });
  for (let z = -38; z < 40; z += 7) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 3), lineMat);
    m.rotation.x = -Math.PI / 2; m.position.set(-14, 0.04, z); mapGroup.add(m);
    const m2 = m.clone(); m2.position.x = 14; mapGroup.add(m2);
  }

  /* perimeter: light concrete wall with fence posts */
  box(0, 2.2, -half, ARENA + 2, 4.4, 1.1, M.wall);
  box(0, 2.2,  half, ARENA + 2, 4.4, 1.1, M.wall);
  box(-half, 2.2, 0, 1.1, 4.4, ARENA + 2, M.wall);
  box( half, 2.2, 0, 1.1, 4.4, ARENA + 2, M.wall);
  /* fence posts along the perimeter */
  for (let i = -half + 4; i < half; i += 8) {
    [[i, -half + 2], [i, half - 2]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), mat(0x3a4048));
      post.position.set(px, 1.6, pz); post.castShadow = true; mapGroup.add(post);
    });
    [[-half + 2, i], [half - 2, i]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), mat(0x3a4048));
      post.position.set(px, 1.6, pz); post.castShadow = true; mapGroup.add(post);
    });
  }

  /* === SHIPPING CONTAINERS (the star of the map) === */
  function container(x, z, rotY, len, stack, col) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const cw = 2.6, ch = 2.5, cl = len || 6.2;
    const cMat = mat(col, 0.8, 0.15), trim = new THREE.Color(col).multiplyScalar(0.72).getHex();
    for (let i = 0; i < (stack || 1); i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cl), cMat);
      b.position.y = ch / 2 + i * (ch + 0.06);
      b.castShadow = true; b.receiveShadow = true; g.add(b);
      /* corrugated ribs */
      for (let r = -cl / 2 + 0.6; r < cl / 2; r += 0.62) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.06, ch * 0.92, 0.07), mat(trim));
        rib.position.set(0, ch / 2 + i * (ch + 0.06), r); g.add(rib);
      }
      /* door end */
      const door = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.9, ch * 0.86, 0.1), mat(trim));
      door.position.set(0, ch / 2 + i * (ch + 0.06), cl / 2 + 0.06); g.add(door);
    }
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    const hw = cos ? cw / 2 : cl / 2, hd = cos ? cl / 2 : cw / 2;
    colliders.push({ type: 'box', minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, top: 2.5 * (stack || 1) + 0.1 });
  }
  const CONTAINERS = [
    [-26, -30, Math.PI / 2, 6.2, 1], [-26, -22, Math.PI / 2, 6.2, 2], [-34, 26, 0, 6.2, 1],
    [-34, 33, 0, 6.2, 2], [26, -30, Math.PI / 2, 6.2, 1], [26, -22, Math.PI / 2, 6.2, 1],
    [12, 34, 0, 6.2, 2], [34, 15, 0, 6.2, 1], [4, -8, Math.PI / 2, 6.2, 2], [-4, 14, 0, 6.2, 1],
    [10, 20, Math.PI / 2, 6.2, 1], [-10, 26, 0, 6.2, 2], [18, 0, 0, 6.2, 1], [-20, 0, Math.PI / 2, 6.2, 1],
    [0, 34, 0, 6.2, 1], [-2, -26, 0, 6.2, 1],
  ];
  CONTAINERS.forEach(([x, z, r, l, s], i) => container(x, z, r, l, s, containerCols[i % containerCols.length]));

  /* === WAREHOUSE SHEDS (orange roofs) === */
  function shed(x, z, w, d, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, d), mat(0xc9cdd1));
    body.position.y = 1.7; body.castShadow = true; body.receiveShadow = true; g.add(body);
    /* pitched roof */
    const roofGeo = new THREE.BoxGeometry(w + 1.2, 0.35, d / 2 + 1);
    const r1 = new THREE.Mesh(roofGeo, mat(shedRoof));
    r1.position.set(0, 3.9, -d / 4); r1.rotation.x = 0.32; r1.castShadow = true; g.add(r1);
    const r2 = new THREE.Mesh(roofGeo, mat(shedRoof));
    r2.position.set(0, 3.9, d / 4); r2.rotation.x = -0.32; r2.castShadow = true; g.add(r2);
    /* big roller door */
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 2.2, 0.12), mat(0x6b7076));
    door.position.set(0, 1.1, d / 2 + 0.06); g.add(door);
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    colliders.push({ type: 'box', minX: x - (cos ? w / 2 : d / 2), maxX: x + (cos ? w / 2 : d / 2),
      minZ: z - (cos ? d / 2 : w / 2), maxZ: z + (cos ? d / 2 : w / 2), top: 4.4 });
  }
  shed(-30, 14, 12, 9, 0);
  shed(30, -16, 10, 8, Math.PI);
  shed(0, 12, 9, 7, Math.PI / 2);

  /* === GANTRY CRANE === */
  (function crane(x, z) {
    for (const [ox, oz] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9, 0.55), mat(0xd8a33c, 0.6, 0.4));
      leg.position.set(x + ox, 4.5, z + oz); leg.castShadow = true; mapGroup.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 1.2), mat(0xd8a33c, 0.6, 0.4));
    beam.position.set(x, 9.4, z); beam.castShadow = true; mapGroup.add(beam);
    const beam2 = beam.clone(); beam2.position.z = z + 6; mapGroup.add(beam2);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 1.6), mat(0x4a4f56));
    trolley.position.set(x + 2, 8.4, z + 1.5); mapGroup.add(trolley);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), mat(0x2a2d32));
    cable.position.set(x + 2, 6.2, z + 1.5); mapGroup.add(cable);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), mat(0x2a2d32));
    hook.position.set(x + 2, 4.3, z + 1.5); mapGroup.add(hook);
    /* only the four crane legs are solid */
    for (const [ox, oz] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) {
      colliders.push({ type: 'circle', x: x + ox, z: z + oz, r: 0.55, top: 9 });
    }
  })(-2, 4);

  /* === PALLETS & CRATE PILES === */
  function pallet(x, z, n, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY || 0; mapGroup.add(g);
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2, 0.45, 1.7), mat(palletWood));
      b.position.y = 0.25 + i * 0.48; b.castShadow = true; g.add(b);
    }
    colliders.push({ type: 'box', minX: x - 1.1, maxX: x + 1.1, minZ: z - 0.95, maxZ: z + 0.95, top: (n || 1) * 0.48 + 0.1 });
  }
  pallet(-14, -12, 3, 0.2); pallet(20, 24, 2, 0.5); pallet(-4, -32, 2, 0); pallet(14, -20, 3, 0.1);
  pallet(28, 32, 2, 0); pallet(-24, -8, 2, 0.8);

  /* small wooden boxes scattered */
  const boxSpots = [[-8, -4], [6, -2], [12, 8], [-16, 18], [22, -24], [-28, -2], [2, 28], [30, 26], [-12, 6]];
  boxSpots.forEach(([x, z], i) => {
    box(x, 0.45, z, 1.1, 0.9, 1.1, i % 3 === 0 ? 0xc07a30 : palletWood);
  });

  /* === LIGHTBODY MASTS / FLOODLIGHTS === */
  [[-10, -20], [10, -20], [-10, 20], [10, 20]].forEach(([x, z]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 10, 8), mat(0x5a6068));
    mast.position.set(x, 5, z); mast.castShadow = true; mapGroup.add(mast);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 0.5), mat(0x2a2d32));
    head.position.set(x, 10.1, z); mapGroup.add(head);
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xfff2cc, emissiveIntensity: 1.4, side: THREE.DoubleSide }));
    lamp.position.set(x, 10.1, z + 0.27); mapGroup.add(lamp);
    const l = new THREE.PointLight(0xffe6b0, 0.85, 26);
    l.position.set(x, 9.6, z); mapGroup.add(l);
    colliders.push({ type: 'circle', x, z, r: 0.4, top: 10 });
  });

  addLamps(M);
}
function buildWarehouse(M, box) {
  const A = M.accent;
  const concrete = 0x9aa0a8, darkMetal = 0x3a3f47, wood = M.crate, red = 0xc2342a;
  const barrelWhite = 0xe6e2d8, barrelBlue = 0x2f6bb5, barrelRed = 0xc2342a;

  /* steel-plate floor patches for texture interest */
  const plateMat = mat(0x4a423a, 0.95);
  [[-20, -18, 22, 14], [18, 16, 20, 16], [0, 0, 26, 10], [22, -20, 14, 18]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), plateMat);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.02, z); p.receiveShadow = true;
    mapGroup.add(p);
  });
  /* painted walkway stripes (subtle, worn paint) */
  const stripeCol = new THREE.Color(M.accent).multiplyScalar(0.42);
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeCol, roughness: 1, metalness: 0 });
  [[0, 0, 2.6, ARENA - 14], [0, 0, ARENA - 14, 2.6]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), stripeMat);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.03, z); mapGroup.add(p);
  });

  /* high industrial walls */
  box(0, 3.2, -half, ARENA + 2, 6.4, 1.4, M.wall);
  box(0, 3.2,  half, ARENA + 2, 6.4, 1.4, M.wall);
  box(-half, 3.2, 0, 1.4, 6.4, ARENA + 2, M.wall);
  box( half, 3.2, 0, 1.4, 6.4, ARENA + 2, M.wall);
  /* wall base trim */
  box(0, 0.5, -half + 1.2, ARENA, 1, 0.4, darkMetal, false, false);
  box(0, 0.5,  half - 1.2, ARENA, 1, 0.4, darkMetal, false, false);
  box(-half + 1.2, 0.5, 0, 0.4, 1, ARENA, darkMetal, false, false);
  box( half - 1.2, 0.5, 0, 0.4, 1, ARENA, darkMetal, false, false);

  /* === TALL PILLARS like the reference === */
  const pillars = [[-16, -10, 2.2, 2.2, 8], [14, 4, 2.4, 2.4, 9], [-4, 16, 2, 2, 7], [22, -24, 2, 2, 8], [-26, 22, 2.2, 2.2, 7.5]];
  pillars.forEach(([x, z, w, d, h]) => {
    box(x, h / 2, z, w, h, d, A);
    box(x, h + 0.2, z, w + 0.5, 0.4, d + 0.5, darkMetal, false, false);
  });

  /* === WINDOW WALLS (rooms with peek-through slots) === */
  function windowWall(cx, cz, len, rotY) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz); g.rotation.y = rotY;
    mapGroup.add(g);
    const h = 3.4, segs = 3, segW = len / segs;
    for (let i = 0; i < segs; i++) {
      const sx = -len / 2 + segW * (i + 0.5);
      // solid lower + upper, window gap in middle
      const low = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.1, 0.5), mat(M.house));
      low.position.set(sx, 0.55, 0); low.castShadow = true; low.receiveShadow = true; g.add(low);
      wallMeshes.push(low);
      const up = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.7, 0.5), mat(M.house));
      up.position.set(sx, h - 0.35, 0); up.castShadow = true; up.receiveShadow = true; g.add(up);
      wallMeshes.push(up);
      // frame posts between windows
      if (i > 0) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, 0.5), mat(darkMetal));
        post.position.set(-len / 2 + segW * i, h / 2, 0); post.castShadow = true; g.add(post);
        wallMeshes.push(post);
      }
    }
    /* colliders in world space, accounting for rotation */
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const ex = Math.abs(cos) * segW / 2 + Math.abs(sin) * 0.35;
    const ez = Math.abs(sin) * segW / 2 + Math.abs(cos) * 0.35;
    for (let i = 0; i < segs; i++) {
      const lx = -len / 2 + segW * (i + 0.5);
      const wx = cx + lx * cos, wz = cz - lx * sin;
      colliders.push({ type: 'box', minX: wx - ex, maxX: wx + ex, minZ: wz - ez, maxZ: wz + ez, top: 3.4 });
    }
    return g;
  }
  windowWall(-15, -20, 14, 0);
  windowWall(16, -20, 14, 0);
  windowWall(-15, 20, 14, 0);
  windowWall(16, 20, 14, 0);
  windowWall(-26, -2, 12, Math.PI / 2);
  windowWall(26, -2, 12, Math.PI / 2);

  /* === CRATE STACKS === */
  function crateStack(x, z, n) {
    for (let i = 0; i < n; i++) {
      const s = 1.55 - i * 0.12;
      box(x + rand(-0.15, 0.15), 0.78 + i * s, z + rand(-0.15, 0.15), s, s, s, wood);
      // red crate variant band
      if (i % 2 === 1) box(x, 0.78 + i * s + s / 2 + 0.01, z, s * 0.9, 0.06, s * 0.9, red, false, false);
    }
  }
  [[-9, -28, 2], [10, -30, 3], [30, -10, 2], [-32, -6, 2], [32, 8, 3], [-31, 12, 2], [8, 28, 2], [-8, 30, 3],
   [18, -8, 1], [-18, 6, 2], [0, -10, 3], [12, 12, 1]].forEach(([x, z, n]) => crateStack(x, z, n));

  /* random loose crates for cover */
  [[6, -4], [-6, -6], [20, 14], [-20, -14], [26, -28], [-26, 28], [4, 22], [-4, -24]].forEach(([x, z]) => {
    box(x, 0.6, z, 1.2, 1.2, 1.2, red);
  });

  /* === BARRELS (with white/blue/red bands) === */
  const barrelGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12);
  function barrel(x, z, col) {
    const b = new THREE.Mesh(barrelGeo, mat(col, 0.6, 0.3));
    b.position.set(x, 0.53, z); b.castShadow = true; b.receiveShadow = true; mapGroup.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 12), mat(0xf2f2f2));
    band.position.set(x, 0.75, z); mapGroup.add(band);
    colliders.push({ type: 'circle', x, z, r: 0.5, top: 1.06 });
  }
  [[-12, -6], [-11.4, -7.1], [-12.6, -7.4], [14, -6], [14.7, -6.8], [-2, 8], [-1.2, 8.9], [24, 4],
   [25, 4.7], [-22, -20], [-21, -21], [6, -16], [7, -16.7], [-16, 14], [30, -18], [-30, 2]]
    .forEach(([x, z], i) => barrel(x, z, i % 4 === 0 ? barrelBlue : i % 3 === 0 ? barrelRed : barrelWhite));

  /* === SHELVING / LOCKERS === */
  function shelf(x, z, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    for (const sx of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.6), mat(darkMetal));
      leg.position.set(sx, 1.3, 0); leg.castShadow = true; g.add(leg);
    }
    for (let l = 0; l < 3; l++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.65), mat(0x7a808c, 0.5, 0.5));
      sh.position.set(0, 0.5 + l * 0.9, 0); sh.castShadow = true; g.add(sh);
      // little boxes on shelves
      for (let b = 0; b < 3; b++) {
        const bx = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), mat(b % 2 ? red : wood));
        bx.position.set(-0.95 + b * 0.95, 0.81 + l * 0.9, 0); bx.castShadow = true; g.add(bx);
      }
    }
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    colliders.push({ type: 'box', minX: x - (cos ? 1.55 : 0.4), maxX: x + (cos ? 1.55 : 0.4),
      minZ: z - (cos ? 0.4 : 1.55), maxZ: z + (cos ? 0.4 : 1.55), top: 2.6 });
  }
  shelf(-30, -20, 0); shelf(-30, -16, 0); shelf(30, 20, 0); shelf(31, 24, 0);
  shelf(6, 32, Math.PI / 2); shelf(-18, 30, Math.PI / 2);

  /* === LOCKER ROWS (grey/white cabinets like the picture) === */
  function lockers(x, z, n, rotY) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.75), mat(0x7f8794, 0.65, 0.2));
      c.position.set(i * 1.15 - (n - 1) * 0.575, 1.2, 0); c.castShadow = true; c.receiveShadow = true; g.add(c);
      // door highlight
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.1, 0.06), mat(0xc9ced6, 0.5, 0.15));
      door.position.set(i * 1.15 - (n - 1) * 0.575, 1.2, 0.39); g.add(door);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), mat(0x2a2d35));
      handle.position.set(i * 1.15 - (n - 1) * 0.575 + 0.28, 1.2, 0.44); g.add(handle);
    }
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    const w = n * 1.15, d = 0.95;
    colliders.push({ type: 'box', minX: x - (cos ? w / 2 : d / 2), maxX: x + (cos ? w / 2 : d / 2),
      minZ: z - (cos ? d / 2 : w / 2), maxZ: z + (cos ? d / 2 : w / 2), top: 2.4 });
  }
  lockers(-24, 8, 6, 0); lockers(20, 30, 6, Math.PI); lockers(34, -18, 5, Math.PI / 2);

  /* === FORKLIFT / TRUCK shapes === */
  function truck(x, z, rotY, col) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 5.4), mat(col, 0.6, 0.1));
    body.position.y = 1.15; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 2.4), mat(0x2f3540, 0.4, 0.3));
    cab.position.set(0, 2.2, 0.9); cab.castShadow = true; g.add(cab);
    const win = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 0.1), mat(0x1a2a3a, 0.2, 0.5));
    win.position.set(0, 2.35, -0.32); g.add(win);
    [-1.25, -2.1, 1.25, 2.1].forEach(wz => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), mat(0x1b1d22));
      wheel.rotation.z = Math.PI / 2; wheel.position.set(1.5, 0.55, wz); g.add(wheel);
      const wheel2 = wheel.clone(); wheel2.position.x = -1.5; g.add(wheel2);
    });
    const cos = Math.abs(Math.cos(rotY)) > 0.5;
    colliders.push({ type: 'box', minX: x - (cos ? 1.9 : 2.9), maxX: x + (cos ? 1.9 : 2.9),
      minZ: z - (cos ? 2.9 : 1.9), maxZ: z + (cos ? 2.9 : 1.9), top: 3.6 });
  }
  truck(-12, 24, 0.4, 0xb8342a);
  truck(22, -12, Math.PI / 2 + 0.2, 0xc07a30);

  /* === CONCRETE BLOCKS === */
  function bigBlock(x, z, w, h, d) {
    box(x, h / 2, z, w, h, d, concrete);
    box(x, h + 0.05, z, w + 0.15, 0.1, d + 0.15, 0x6f757d, false, false);
  }
  bigBlock(0, -22, 8, 2.6, 2.2);
  bigBlock(-4, -22, 5, 3.4, 2);
  bigBlock(18, 0, 2.4, 2.2, 7);
  bigBlock(-20, 0, 2.4, 3, 6);

  /* === CENTRAL PLATFORM (raised stage) === */
  box(0, 0.45, 0, 9, 0.9, 9, 0x5b6068, true, true, mapGroup, true);
  box(0, 0.92, 0, 9.2, 0.06, 9.2, 0x3f444c, false, false);
  /* accent edge trim */
  const trimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(M.accent).multiplyScalar(0.55), roughness: 0.8 });
  [[0, -4.5], [0, 4.5]].forEach(([tx, tz]) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.1, 0.18), trimMat);
    t.position.set(tx, 0.97, tz); mapGroup.add(t);
  });
  [[-4.5, 0], [4.5, 0]].forEach(([tx, tz]) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 9.2), trimMat);
    t.position.set(tx, 0.97, tz); mapGroup.add(t);
  });
  


  /* ventilation ducts overhead */
  const duct = new THREE.Mesh(new THREE.BoxGeometry(38, 0.9, 1.4), mat(0x8a8f99, 0.5, 0.4));
  duct.position.set(0, 6, -28); mapGroup.add(duct);
  const duct2 = duct.clone(); duct2.position.set(-28, 6.4, 0); duct2.rotation.y = Math.PI / 2; mapGroup.add(duct2);

  addLamps(M);
}

function addLamps(M) {
  [[-15, -15], [15, -15], [-15, 15], [15, 15]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 4.4, 8), mat(0x2c2f3a));
    pole.position.set(x, 2.2, z); pole.castShadow = true; mapGroup.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10),
      new THREE.MeshStandardMaterial({ color: M.lamp, emissive: M.lamp, emissiveIntensity: 2 }));
    bulb.position.set(x, 4.5, z); mapGroup.add(bulb);
    const l = new THREE.PointLight(M.lamp, 1.2, 26);
    l.position.set(x, 4.4, z); mapGroup.add(l);
  });
  /* central accent light for industrial maps */
  if (M.style === 'warehouse') {
    const l = new THREE.PointLight(M.accent, 1.6, 40);
    l.position.set(0, 9, 0); mapGroup.add(l);
  }
}

function makeSnow() {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(-half, half);
    pos[i * 3 + 1] = rand(0, 30);
    pos[i * 3 + 2] = rand(-half, half);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.85 }));
  mapGroup.add(p);
  return p;
}
function updateSnow(dt) {
  if (!snowPts) return;
  const a = snowPts.geometry.attributes.position, arr = a.array;
  for (let i = 1; i < arr.length; i += 3) {
    arr[i] -= dt * (5 + (i % 7));
    if (arr[i] < 0) arr[i] += 30;
  }
  a.needsUpdate = true;
  snowPts.rotation.y += dt * 0.02;
}

/* ---------------- game state ---------------- */
let state = 'menu';
let soloMode = false;      // true = play alone (no bots), false = full round
let nextMode = null;       // 'solo' | 'maps' — what the map screen starts
let chars = [], player = null, murderer = null, sheriff = null;
let hittables = [];
let coins = [], guns = [], pools = [];
let coinsCount = 0, timeLeft = ROUND_TIME, nearGun = null;
let yaw = 0, pitch = 0.35, specAngle = 0, coinT = 0, flashT = 0, revealTO = null;
const me = { role: null, dead: false, hasGun: false, hero: false, ammo: 0, attackCd: 0, kills: 0 };
/* vertical physics for the player */
const GROUND_Y = 0, GRAVITY = 26, JUMP_V = 10.2;
let pvy = 0, grounded = true, jumpQueued = false;
/* touch joystick vector (-1..1) for phone/tablet */
const touchVec = { x: 0, y: 0 };

const rayc = new THREE.Raycaster();

/* ---------------- collision (height-aware) ---------------- */
/* Every collider carries a `top` height. If your feet are at/above the top you
   stand on it instead of being pushed away. This is what lets you jump onto
   crates and platforms and stay there. */
const STAND_TOL = 0.35;   // how close below a top still counts as standing on it
const STEP_UP = 0.95;     // tallest ledge you can walk straight onto (also lets you mount crates)

function collide(pos, r, feetY) {
  const fy = feetY || 0;
  for (const c of colliders) {
    if (c.top !== undefined && c.top <= fy + STEP_UP) continue;  // ledge: step onto it instead of blocking
    if (c.bottom !== undefined && fy + 1.8 <= c.bottom) continue;  // passing underneath
    if (c.type === 'circle') {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const d = Math.hypot(dx, dz), rr = c.r + r;
      if (d < rr) { const k = (rr - d) / (d || 1); pos.x += dx * k; pos.z += dz * k; }
    } else {
      const nx = clamp(pos.x, c.minX, c.maxX), nz = clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          pos.x += dx * k; pos.z += dz * k;
        } else { // center inside box: exit along nearest face
          const L = pos.x - c.minX, R = c.maxX - pos.x, T = pos.z - c.minZ, B = c.maxZ - pos.z;
          const m = Math.min(L, R, T, B);
          if (m === L) pos.x = c.minX - r; else if (m === R) pos.x = c.maxX + r;
          else if (m === T) pos.z = c.minZ - r; else pos.z = c.maxZ + r;
        }
      }
    }
  }
  /* keep inside the map (the perimeter walls are the real barrier) */
  const LIMIT = half - r - 0.6;
  pos.x = clamp(pos.x, -LIMIT, LIMIT);
  pos.z = clamp(pos.z, -LIMIT, LIMIT);
}

/* Highest surface under the feet that we can legitimately stand on.
   ANY solid block counts now — crates, cars, rooftops, platforms.
   A small grace margin keeps you from slipping off right at an edge. */
const EDGE_GRACE = 0.28;
function groundHeightAt(x, z, feetY) {
  const fy = (feetY === undefined) ? Infinity : feetY;
  let g = 0;
  for (const c of colliders) {
    if (c.top === undefined || c.top <= 0.05) continue;
    if (c.top > fy + STAND_TOL) continue;          // above us — not a floor yet
    const inside = c.type === 'circle'
      ? Math.hypot(x - c.x, z - c.z) < c.r + EDGE_GRACE
      : (x > c.minX - EDGE_GRACE && x < c.maxX + EDGE_GRACE &&
         z > c.minZ - EDGE_GRACE && z < c.maxZ + EDGE_GRACE);
    if (inside && c.top > g) g = c.top;
  }
  return g;
}

/* step-up assist: auto climb small ledges/stairs (max ~0.95 up) */
function tryStepUp(pos, r, feetY) {
  let best = feetY;
  for (const c of colliders) {
    if (c.top === undefined) continue;
    if (c.top <= feetY + 0.02) continue;
    if (c.top > feetY + STEP_UP) continue;         // too tall to walk up
    const near = c.type === 'circle'
      ? Math.hypot(pos.x - c.x, pos.z - c.z) < c.r + r + 0.35
      : (pos.x > c.minX - r - 0.35 && pos.x < c.maxX + r + 0.35 &&
         pos.z > c.minZ - r - 0.35 && pos.z < c.maxZ + r + 0.35);
    if (near && c.top > best) best = c.top;
  }
  return best;
}

function canSee(a, b, maxD) {
  const pa = a.root.position, pb = b.root.position;
  const dx = pb.x - pa.x, dz = pb.z - pa.z;
  const d = Math.hypot(dx, dz);
  if (d > maxD) return false;
  if (d < 0.6) return true;
  rayc.set(new THREE.Vector3(pa.x, 1.6, pa.z), new THREE.Vector3(dx / d, 0, dz / d));
  rayc.far = d - 0.4;
  return rayc.intersectObjects(wallMeshes, false).length === 0;
}

/* ---------------- characters ---------------- */
const SKIN = 0xf5c542;
function makeNameplate(text) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.font = '700 34px Segoe UI, Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.85)';
  ctx.strokeText(text, 128, 34);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.4, 0.6, 1);
  return sp;
}

function createCharacter(name, color, isPlayer) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const cMat = mat(color), sMat = mat(SKIN);
  function part(w, h, d, m, x, y, z, parent) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    g.position.set(x, y, z); g.castShadow = true;
    parent.add(g); return g;
  }
  const torso = part(0.78, 0.95, 0.44, cMat, 0, 1.32, 0, body);
  const head = part(0.52, 0.5, 0.52, sMat, 0, 2.06, 0, body);
  const eyeM = mat(0x1b1b22);
  part(0.09, 0.13, 0.03, eyeM, -0.12, 0.05, 0.27, head);
  part(0.09, 0.13, 0.03, eyeM, 0.12, 0.05, 0.27, head);

  const lArm = new THREE.Group(); lArm.position.set(-0.55, 1.72, 0); body.add(lArm);
  part(0.24, 0.85, 0.24, cMat, 0, -0.42, 0, lArm);
  const rArm = new THREE.Group(); rArm.position.set(0.55, 1.72, 0); body.add(rArm);
  part(0.24, 0.85, 0.24, cMat, 0, -0.42, 0, rArm);
  const lLeg = new THREE.Group(); lLeg.position.set(-0.2, 0.9, 0); body.add(lLeg);
  part(0.3, 0.9, 0.3, mat(0x2b2f3d), 0, -0.45, 0, lLeg);
  const rLeg = new THREE.Group(); rLeg.position.set(0.2, 0.9, 0); body.add(rLeg);
  part(0.3, 0.9, 0.3, mat(0x2b2f3d), 0, -0.45, 0, rLeg);

  /* knife (murderer) — blade has its own material so shop skins can tint it */
  const knife = new THREE.Group(); knife.position.set(0, -0.85, 0); rArm.add(knife);
  part(0.09, 0.3, 0.09, mat(0x24262e), 0, -0.95, 0, knife);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.9, roughness: 0.25 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.16), bladeMat);
  blade.position.set(0, -1.28, 0); blade.castShadow = true; knife.add(blade);
  knife.visible = false;

  /* gun (sheriff) */
  const gun = new THREE.Group(); gun.position.set(0, -0.9, 0); rArm.add(gun);
  part(0.1, 0.2, 0.12, mat(0x24262e), 0, -1.0, 0, gun);
  part(0.1, 0.18, 0.36, mat(0x4a4f5a, 0.4, 0.7), 0, -1.05, 0.16, gun);
  part(0.07, 0.07, 0.3, mat(0x6a707c, 0.35, 0.8), 0, -1.05, 0.42, gun);
  gun.visible = false;

  /* invisible hitbox */
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 2.3, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 1.15; root.add(hit);
  hittables.push(hit);

  /* nameplate above everyone's head — including your own chosen name */
  const plate = makeNameplate(name);
  plate.position.y = 2.85; root.add(plate);

  const ch = {
    name, color, isPlayer,
    root, body, torso, head, lArm, rArm, lLeg, rLeg, knife, gun, hit, bladeMat, nameplate: plate,
    role: null, alive: true, yaw: rand(0, TAU), moveAmt: 0, walkT: 0,
    fallT: -1, swingT: 0, killCd: 0, armed: false,
    wanderT: 0, wx: 0, wz: 0, tx: 0, tz: 0,
    aimT: 0, shootCd: rand(2, 4), panicT: 0,
    detourT: 0, detourA: 0,
  };
  hit.userData.char = ch;
  root.rotation.y = ch.yaw;
  return ch;
}

function applyKnife(ch, id) {
  const d = knifeDef(id);
  ch.bladeMat.color.setHex(d.blade);
  ch.bladeMat.emissive.setHex(d.glow || 0x000000);
  ch.bladeMat.emissiveIntensity = d.glow ? 1.1 : 0;
}

function animateChar(ch, dt) {
  if (!ch.alive) {
    if (ch.fallT >= 0 && ch.fallT < 0.5) {
      ch.fallT += dt;
      const k = Math.min(1, ch.fallT / 0.45);
      ch.body.rotation.x = k * Math.PI / 2;
    }
    return;
  }
  if (ch.moveAmt > 0.01) ch.walkT += dt * (7 + ch.moveAmt * 6);
  const s = Math.sin(ch.walkT) * 0.75 * ch.moveAmt;
  ch.lLeg.rotation.x = s;
  ch.rLeg.rotation.x = -s;
  ch.lArm.rotation.x = -s * 0.6;
  let rBase = s * 0.6;
  if (ch.armed) {
    rBase = -1.35;
    if (ch.swingT > 0) {
      ch.swingT -= dt;
      const prog = 1 - Math.max(0, ch.swingT) / 0.25;
      rBase = -2.3 + 1.5 * prog;
    }
  }
  ch.rArm.rotation.x = rBase;
}

/* ---------------- coins ---------------- */
const COIN_SPOTS = [[-24, -12], [24, -16], [30, 22], [-30, 26], [0, -28], [0, 30], [-14, 0], [14, 0], [-34, 0], [34, -6], [20, 0], [-20, 14], [10, -22], [-10, 22], [36, 10]];
function spawnCoins() {
  const geo = new THREE.CylinderGeometry(0.45, 0.45, 0.09, 20);
  const gm = new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0x8a6a10, emissiveIntensity: 0.6, metalness: 0.85, roughness: 0.3 });
  coins = COIN_SPOTS.map(([x, z]) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, gm);
    m.rotation.x = Math.PI / 2; m.castShadow = true;
    g.add(m);
    g.position.set(x, 1, z);
    scene.add(g);
    return { group: g, x, z, taken: false };
  });
}
function spinCoins(dt) {
  coinT += dt;
  for (const c of coins) {
    if (c.taken) continue;
    c.group.rotation.y += dt * 2.5;
    c.group.position.y = 1 + Math.sin(coinT * 2 + c.x) * 0.12;
  }
}

/* ---------------- dropped guns ---------------- */
function dropGun(x, z) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.55), mat(0x4a4f5a, 0.4, 0.7));
  b.castShadow = true; g.add(b);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.12), mat(0x24262e));
  grip.position.set(0, -0.08, -0.2); grip.castShadow = true; g.add(grip);
  g.position.set(x + rand(-0.6, 0.6), 0.18, z + rand(-0.6, 0.6));
  g.rotation.y = rand(0, TAU);
  scene.add(g);
  guns.push({ group: g, x: g.position.x, z: g.position.z });
}

/* ---------------- HUD ---------------- */
function addFeed(text, color) {
  const d = document.createElement('div');
  d.className = 'feedItem';
  d.style.borderRightColor = color || '#c9d4e3';
  d.textContent = text;
  const f = $('feed');
  f.prepend(d);
  while (f.children.length > 5) f.lastChild.remove();
  setTimeout(() => { d.classList.add('fade'); setTimeout(() => d.remove(), 600); }, 5200);
}
let msgTimer = null;
function showMsg(t) {
  const m = $('msg');
  m.textContent = t; m.classList.add('show');
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => m.classList.remove('show'), 2200);
}
function setBadge(t, color, subText) {
  const b = $('roleBadge');
  b.style.borderLeftColor = color;
  b.innerHTML = t + (subText ? '<small>' + subText + '</small>' : '');
}
function updateAliveHud() {
  $('alive').textContent = '👥 ' + chars.filter(c => c.alive).length + ' alive';
}
function updateCoinsHud() { $('coins').textContent = '🪙 ' + coinsCount; }

/* ---------------- lobby / shop / maps UI ---------------- */
function renderLobby() {
  $('walletAmt').textContent = save.wallet;
  const k = knifeDef(save.equipped);
  const r = RARITY[k.rarity];
  const kn = $('knifeName');
  kn.textContent = k.name + ' · ' + r.label;
  kn.style.color = r.color;
  $('mapName').textContent = MAPS[save.map].name;
}
const MAP_STYLE_TAG = { warehouse: '🏭 INDUSTRIAL ARENA', blockout: '🏙 GREY-BOX ARENA', dockside: '🚢 CONTAINER DOCKS', town: '🏘 OPEN NEIGHBORHOOD' };
function renderMaps() {
  const grid = $('mapGrid');
  grid.innerHTML = '';
  const soloPick = nextMode === 'solo';
  const lanPick = nextMode === 'lan';
  $('mapsTitle').textContent = soloPick ? '👤 PLAY ALONE — CHOOSE A MAP'
    : lanPick ? '📡 LAN ROOM — CHOOSE A MAP'
    : '🗺 CHOOSE A MAP';
  $('mapsFor').textContent = soloPick
    ? 'Pick a map and you will spawn there alone to explore freely.'
    : lanPick
      ? 'Pick the map — everyone in your LAN room will play it.'
      : 'Select the map used for your next round.';
  for (const id of Object.keys(MAPS)) {
    const M = MAPS[id];
    const sel = save.map === id;
    const card = document.createElement('div');
    card.className = 'mCard' + (sel ? ' sel' : '');
    const action = soloPick ? '👤 PLAY ALONE HERE' : '▶ PLAY THIS MAP';
    card.innerHTML =
      '<div class="mPrev" style="background:linear-gradient(160deg,' + hex(M.sky) + ' 0%,' + hex(M.ground) + ' 62%,' + hex(M.path) + ' 100%)"></div>' +
      '<div class="mName">' + M.name + '</div>' +
      '<div class="mStyle">' + (MAP_STYLE_TAG[M.style] || MAP_STYLE_TAG.town) + '</div>' +
      '<div class="mDesc">' + M.desc + '</div>' +
      '<div class="price ' + (sel ? 'eq' : 'own') + '">' + (sel && !soloPick ? '✓ SELECTED' : action) + '</div>';
    card.onclick = () => {
      save.map = id;
      persist(); sfx.coin();
      if (soloPick) { startSolo(id); return; }
      if (nextMode === 'lan') {
        lanAnnounceMap(id);
        $('maps').classList.add('hidden');
        nextMode = null;
        startSolo(id);
        return;
      }
      buildMap(save.map); renderMaps(); renderLobby();
    };
    grid.appendChild(card);
  }
}
function renderShop() {
  $('shopWallet').textContent = '🪙 Wallet: ' + save.wallet;
  const grid = $('shopGrid');
  grid.innerHTML = '';
  for (const k of KNIVES) {
    const r = RARITY[k.rarity];
    const owned = save.knives.includes(k.id);
    const eq = save.equipped === k.id;
    const card = document.createElement('div');
    card.className = 'kCard' + (eq ? ' eq' : '');
    card.innerHTML =
      '<div class="kBlade" style="box-shadow:inset 0 0 18px ' + hex(k.blade) + (k.glow ? ',' + hex(k.glow) : '') + '">🔪</div>' +
      '<div class="kName">' + k.name + '</div>' +
      '<span class="rTag" style="background:' + r.color + '">' + r.label + '</span>' +
      '<div class="price ' + (eq ? 'eq' : owned ? 'own' : (save.wallet >= k.price ? '' : 'lock')) + '">' +
        (eq ? '★ EQUIPPED' : owned ? 'OWNED — EQUIP' : '🪙 ' + k.price) +
      '</div>';
    card.onclick = () => {
      if (eq) return;
      if (owned) { save.equipped = k.id; sfx.coin(); }
      else if (save.wallet >= k.price) {
        save.wallet -= k.price; save.knives.push(k.id); save.equipped = k.id;
        sfx.buy(); showLobbyToast('Bought ' + k.name + '!');
      } else { sfx.lose(); return; }
      persist(); renderShop(); renderLobby();
    };
    grid.appendChild(card);
  }
}
function showLobbyToast(t) { showMsg(t); }

/* ---------------- round management ---------------- */
const SPAWN = [[-30, 0], [15, 26], [29, 7.8], [29, -7.8], [15, -26], [-15, -26], [-29, -7.8], [-29, 7.8], [-15, 26]];
const BOTS = [
  ['Nova', 0xd9534f], ['Blaze', 0xf0ad4e], ['Vex', 0x9b59b6], ['Rook', 0x1abc9c],
  ['Pixel', 0x3498db], ['Mango', 0xe67e22], ['Shadow', 0x7f8c8d], ['Luna', 0x2ecc71],
];

function clearRound() {
  for (const c of chars) scene.remove(c.root);
  chars = []; hittables = [];
  for (const c of coins) scene.remove(c.group);
  coins = [];
  for (const g of guns) scene.remove(g.group);
  guns = [];
  for (const p of pools) scene.remove(p);
  pools = [];
  clearTimeout(revealTO);
}

function startRound() {
  clearRound();
  buildMap(save.map);
  Object.assign(me, { dead: false, hasGun: false, hero: false, ammo: 0, attackCd: 0, kills: 0 });
  pvy = 0; grounded = true; jumpQueued = false;
  coinsCount = 0; timeLeft = ROUND_TIME; nearGun = null;
  updateCoinsHud();
  $('feed').innerHTML = '';
  $('crosshair').style.display = 'block';

  player = createCharacter(settings.name || 'You', 0x3f8cff, true);
  player.root.position.set(SPAWN[0][0], 0, SPAWN[0][1]);  scene.add(player.root);
  chars = [player];
  for (let i = 0; i < 8; i++) {
    const b = createCharacter(BOTS[i][0], BOTS[i][1], false);
    b.root.position.set(SPAWN[i + 1][0], 0, SPAWN[i + 1][1]);
    scene.add(b.root);
    chars.push(b);
  }

  /* assign roles */
  const order = [...chars].sort(() => Math.random() - 0.5);
  murderer = order[0]; sheriff = order[1];
  murderer.role = 'murderer'; sheriff.role = 'sheriff';
  murderer.knife.visible = true; murderer.armed = true;
  sheriff.gun.visible = true; sheriff.armed = true; sheriff.hasGun = true;
  for (const c of chars) if (!c.role) c.role = 'innocent';
  me.role = player.role;
  if (me.role === 'sheriff') me.hasGun = true;
  /* your equipped knife skin, if you are the murderer */
  if (me.role === 'murderer') applyKnife(player, save.equipped);

  yaw = Math.atan2(-player.root.position.x, -player.root.position.z);
  pitch = 0.35;
  player.root.rotation.y = player.yaw = yaw;

  spawnCoins();
  updateAliveHud();
  showReveal();
  updateTouchLabels();
}

function showReveal() {
  state = 'reveal';
  const role = $('revealRole'), sub = $('revealSub');
  if (me.role === 'murderer') {
    role.textContent = 'MURDERER';
    role.style.color = '#ff4d4d'; role.style.textShadow = '0 0 34px rgba(255,60,60,.8)';
    sub.textContent = 'Stab everyone before time runs out. Sabotage. Strike from the dark. Do not get shot. 🔪';
    setBadge('🔪 MURDERER', '#ff4d4d', 'Left click to stab');
  } else if (me.role === 'sheriff') {
    role.textContent = 'SHERIFF';
    role.style.color = '#4da3ff'; role.style.textShadow = '0 0 34px rgba(80,160,255,.8)';
    sub.textContent = 'You hold the only gun. Find the murderer and shoot them — but if you shoot an innocent, you die too. 🔫';
    setBadge('🔫 SHERIFF', '#4da3ff', 'Left click to shoot');
  } else {
    role.textContent = 'INNOCENT';
    role.style.color = '#4dff88'; role.style.textShadow = '0 0 34px rgba(70,255,140,.7)';
    sub.textContent = 'Survive the night and collect coins. If the sheriff falls, the dropped gun can make you the HERO.';
    setBadge('🙂 INNOCENT', '#4dff88', 'Survive & collect coins');
  }
  $('reveal').classList.remove('hidden');
  clearTimeout(revealTO);
  revealTO = setTimeout(() => {
    $('reveal').classList.add('hidden');
    state = 'play';
    refreshTouchVisibility();
    showMsg('The round has begun — trust no one!');
  }, 3200);
}

function endRound(winner, reason) {
  if (state === 'end' || soloMode) return;
  state = 'end';
  clearTimeout(revealTO);
  document.exitPointerLock && document.exitPointerLock();
  const title = $('endTitle'), sub = $('endSub'), stats = $('endStats');

  /* ---- rewards ---- */
  let earned = coinsCount;                                  // coins picked up 1:1
  if (player.alive) earned += 30;                           // survival bonus
  if (me.role === 'murderer' && murderer === player && murderer.alive) earned += 50; // murderer win
  if (me.role !== 'murderer' && !murderer.alive && (me.hero || me.role === 'sheriff')) earned += 40; // gun stopper
  save.wallet += earned;
  persist();

  if (winner === 'murderer') {
    title.textContent = '💀 MURDERER WINS';
    title.style.color = '#ff4d4d';
  } else {
    title.textContent = '🎉 INNOCENTS WIN';
    title.style.color = '#4dff88';
  }
  sub.textContent = reason + ' — ' + MAPS[save.map].name;
  const goodWon = winner === 'innocents';
  const youGood = me.role !== 'murderer';
  const playerWon = me.dead ? false : (goodWon === youGood);
  stats.innerHTML =
    'Your role: <b>' + (me.hero ? 'HERO' : me.role.toUpperCase()) + '</b> on <b>' + MAPS[save.map].name + '</b><br>' +
    'Stabs: <b>🔪 ' + me.kills + '</b> &nbsp;•&nbsp; Coins collected: <b>🪙 ' + coinsCount + '</b><br>' +
    'Coins earned: <b style="color:#ffd166">+' + earned + ' 🪙</b> (wallet: ' + save.wallet + ')<br>' +
    'Survivors: <b>' + chars.filter(c => c.alive).length + ' / ' + chars.length + '</b><br>' +
    (playerWon ? '<span style="color:#4dff88">You survived — victory!</span>'
               : '<span style="color:#ff6b6b">Better luck next round…</span>');
  (playerWon ? sfx.win : sfx.lose)();
  $('touchUI').classList.add('hidden');
  $('end').classList.remove('hidden');
}

function checkEnd() {
  if (state !== 'play') return;
  if (soloMode) return;   // solo mode has no win/lose condition
  if (!murderer.alive) endRound('innocents', 'The murderer was stopped.');
  else if (chars.filter(c => c.alive && c !== murderer).length === 0)
    endRound('murderer', 'No one is left alive. 🔪');
}

/* ---------------- SOLO MODE ---------------- */
function startSolo(mapId) {
  ac();
  soloMode = true;
  nextMode = null;
  ['lobby', 'maps', 'shop', 'end', 'reveal', 'pause', 'lan'].forEach(id => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden');
  $('hint').style.display = 'none';
  $('msg').classList.remove('show');
  $('feed').innerHTML = '';

  clearRound();
  buildMap(mapId);
  save.map = mapId; persist();

  Object.assign(me, { role: 'innocent', dead: false, hasGun: false, hero: false, ammo: 0, attackCd: 0, kills: 0 });
  pvy = 0; grounded = true; jumpQueued = false;
  coinsCount = 0; timeLeft = Infinity; nearGun = null;
  murderer = null; sheriff = null;
  updateCoinsHud();
  $('timer').textContent = '∞';
  $('crosshair').style.display = 'block';

  player = createCharacter(settings.name || 'You', 0x3f8cff, true);
  player.root.position.set(SPAWN[0][0], 0, SPAWN[0][1]);
  scene.add(player.root);
  chars = [player];
  player.role = 'innocent';
  me.role = 'innocent';

  yaw = Math.atan2(-player.root.position.x, -player.root.position.z);
  pitch = 0.35;
  player.root.rotation.y = player.yaw = yaw;

  spawnCoins();
  updateAliveHud();
  setBadge('👤 SOLO — ' + MAPS[mapId].name, '#7ad3ff', 'Explore freely • collect coins');
  state = 'play';
  showMsg('Solo mode — ' + MAPS[mapId].name + '. Explore!');
  refreshTouchVisibility();
  lockMouse();
}

/* ---------------- death ---------------- */
const poolGeo = new THREE.CircleGeometry(0.9, 18);
function kill(victim, killer, cause) {
  if (!victim.alive || state !== 'play') return;
  victim.alive = false; victim.fallT = 0; victim.moveAmt = 0; victim.swingT = 0;

  const pool = new THREE.Mesh(poolGeo, new THREE.MeshStandardMaterial({ color: 0x6e0f14, roughness: 1 }));
  pool.rotation.x = -Math.PI / 2;
  pool.rotation.z = rand(0, TAU);
  pool.position.set(victim.root.position.x, 0.03, victim.root.position.z);
  pool.scale.setScalar(rand(0.8, 1.25));
  scene.add(pool);
  pools.push(pool);

  sfx.death();
  const youInvolved = victim.isPlayer || killer === player;
  addFeed((killer ? killer.name : '???') + (cause === 'stab' ? ' 🔪 stabbed ' : ' 🔫 shot ') + victim.name,
    youInvolved ? '#ff6b6b' : '#c9d4e3');

  if (killer === player && victim !== player) me.kills++;
  if (victim.hasGun) dropGun(victim.root.position.x, victim.root.position.z);

  /* nearby innocents witness the kill and panic */
  for (const c of chars) {
    if (c.alive && !c.isPlayer && c.role === 'innocent' &&
        c.root.position.distanceTo(victim.root.position) < 16)
      c.panicT = Math.max(c.panicT, rand(2.5, 4));
  }

  if (victim.isPlayer) {
    me.dead = true;
    $('crosshair').style.display = 'none';
    showMsg('You were killed — spectating…');
  }
  updateAliveHud();
  checkEnd();
}

/* ---------------- input ---------------- */
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyE') tryPickup();
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jumpQueued = true; }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  yaw -= e.movementX * 0.0023;
  pitch = clamp(pitch + e.movementY * 0.0023, -0.35, 1.15);
});
renderer.domElement.addEventListener('mousedown', () => {
  if (document.pointerLockElement === renderer.domElement) attack();
  else if ((state === 'play' || state === 'reveal') && !me.dead) lockMouse();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked && state === 'play' && !me.dead) $('pause').classList.remove('hidden');
  if (locked) $('pause').classList.add('hidden');
});
$('pause').addEventListener('click', () => lockMouse());

function updatePlayer(dt) {
  if (!player.alive) return;
  let ix = 0, iz = 0;
  if (keys['KeyW'] || keys['ArrowUp']) iz += 1;
  if (keys['KeyS'] || keys['ArrowDown']) iz -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
  /* touch joystick (phone/tablet) */
  if (touchVec.x || touchVec.y) {
    ix += touchVec.x;
    iz += touchVec.y;
  }
  const fx = Math.sin(yaw), fz = Math.cos(yaw);       // camera forward
  const rx = -Math.cos(yaw), rz = Math.sin(yaw);      // camera right
  let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
  const len = Math.hypot(dx, dz);
  const p = player.root.position;

  if (jumpQueued && grounded) { pvy = JUMP_V; grounded = false; sfx.jump(); }
  jumpQueued = false;

  if (len > 0.01) {
    dx /= len; dz /= len;
    const sp = me.role === 'murderer' ? 5.2 : 4.6;    // murderer is slightly faster
    p.x += dx * sp * dt; p.z += dz * sp * dt;
    player.yaw = lerpAngle(player.yaw, Math.atan2(dx, dz), Math.min(1, dt * 14));
    player.moveAmt = 1;
  } else player.moveAmt = 0;

  /* --- horizontal collision FIRST, using the height before gravity ---
     This is what stops the "pulled back" feeling: you cannot slide into the
     side of a block you haven't cleared yet, and once you are above its top
     you are allowed in so you can land on it. */
  collide(p, 0.5, p.y);

  /* --- vertical: gravity, jump arc, landing --- */
  pvy -= GRAVITY * dt;
  p.y += pvy * dt;
  if (pvy > 0) pvy = Math.max(pvy, 0);       // (kept for clarity, no-op guard)

  /* step-up assist: small ledges & stairs (only while not rising) */
  if (pvy <= 0) {
    const stepTo = tryStepUp(p, 0.5, p.y);
    if (stepTo > p.y && stepTo <= p.y + STEP_UP) { p.y = stepTo; pvy = 0; }
  }

  /* land on whatever surface is beneath us */
  const floor = groundHeightAt(p.x, p.z, p.y);
  if (p.y <= floor + 0.02) {
    p.y = floor;
    pvy = 0;
    grounded = true;
  } else {
    grounded = false;
  }

  /* if we walked off a ledge, fall naturally (gravity already applied above) */
  player.root.rotation.y = player.yaw;
}

function updateCamera() {
  const p = player.root.position;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  let d = 7, cx = p.x, cz = p.z;
  /* shrink distance until the camera stays inside the arena */
  for (let i = 0; i < 12; i++) {
    cx = p.x - Math.sin(yaw) * cp * d;
    cz = p.z - Math.cos(yaw) * cp * d;
    if (Math.abs(cx) < half - 1.4 && Math.abs(cz) < half - 1.4) break;
    d -= 0.5;
  }
  camera.position.set(cx, 1.7 + sp * d + p.y, cz);
  camera.lookAt(p.x, 1.5 + p.y, p.z);
}

/* ---------------- combat ---------------- */
function attack() {
  if (state !== 'play' || !player.alive || me.attackCd > 0) return;
  if (me.role === 'murderer') {
    me.attackCd = 0.55;
    player.swingT = 0.25;
    sfx.swing();
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    const p = player.root.position;
    let best = null, bd = 1e9;
    for (const c of chars) {
      if (c === player || !c.alive) continue;
      const ddx = c.root.position.x - p.x, ddz = c.root.position.z - p.z;
      const d = Math.hypot(ddx, ddz);
      if (d < 2.6 && (ddx * fx + ddz * fz) / (d || 1) > 0.35 && d < bd) { bd = d; best = c; }
    }
    if (best) { sfx.stab(); kill(best, player, 'stab'); }
  } else if (me.hasGun && (me.role === 'sheriff' || me.ammo > 0)) {
    me.attackCd = 1.0;
    if (me.hero) me.ammo--;
    sfx.shot();
    flash(player);
    shootRay();
  }
}

function shootRay() {
  const p = player.root.position;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const dir = new THREE.Vector3(Math.sin(yaw) * cp, -sp, Math.cos(yaw) * cp);
  rayc.set(new THREE.Vector3(p.x, 1.6, p.z), dir);
  rayc.far = 120;
  const hits = rayc.intersectObjects([...wallMeshes, ...hittables], false);
  for (const h of hits) {
    const ch = h.object.userData.char;
    if (ch) {
      if (ch === player || !ch.alive) continue;
      if (ch.role === 'murderer') kill(ch, player, 'shot');
      else {
        addFeed(player.name + ' shot an innocent!', '#ff6b6b');
        kill(player, player, 'shot');
      }
      return;
    } else { addFeed('Missed!', '#e8c559'); return; }
  }
  addFeed('Missed!', '#e8c559');
}

function flash(ch) {
  const p = ch.root.position;
  flashL.position.set(p.x + Math.sin(ch.yaw) * 0.7, 1.6, p.z + Math.cos(ch.yaw) * 0.7);
  flashT = 0.07;
}

/* ---------------- gun pickup ---------------- */
function updateGuns() {
  nearGun = null;
  if (player.alive && me.role !== 'murderer' && !me.hasGun) {
    for (const g of guns) {
      if (Math.hypot(player.root.position.x - g.x, player.root.position.z - g.z) < 2) nearGun = g;
    }
  }
  $('hint').style.display = nearGun ? 'block' : 'none';
}
function tryPickup() {
  if (!nearGun || state !== 'play' || !player.alive) return;
  me.hasGun = true; me.ammo = 1; me.hero = true;
  player.gun.visible = true; player.armed = true;
  scene.remove(nearGun.group);
  guns.splice(guns.indexOf(nearGun), 1);
  nearGun = null;
  addFeed(player.name + ' picked up the gun — HERO!', '#7ad3ff');
  setBadge('🔫 HERO', '#7ad3ff', 'One bullet. Make it count.');
  showMsg('You picked up the gun!');
  updateTouchLabels();
}

/* ---------------- bots ---------------- */
function nearestAlive(ch) {
  let best = null, bd = 1e9;
  for (const c of chars) {
    if (c === ch || !c.alive) continue;
    const d = ch.root.position.distanceTo(c.root.position);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function wander(ch, dt) {
  ch.wanderT -= dt;
  const p = ch.root.position;
  if (ch.wanderT <= 0) {
    ch.wanderT = rand(3, 7);
    ch.tx = rand(-half + 6, half - 6);
    ch.tz = rand(-half + 6, half - 6);
  }
  ch.wx = ch.tx - p.x; ch.wz = ch.tz - p.z;
  if (Math.hypot(ch.wx, ch.wz) < 1.5) { ch.wx = 0; ch.wz = 0; }
}

function updateBot(ch, dt) {
  if (!ch.alive) return;
  ch.killCd = Math.max(0, ch.killCd - dt);
  ch.shootCd = Math.max(0, ch.shootCd - dt);
  if (ch.panicT > 0) ch.panicT -= dt;

  let dx = 0, dz = 0, speed = 4.4;
  const p = ch.root.position;

  if (ch.role === 'murderer') {
    const t = nearestAlive(ch);
    if (t) {
      const tp = t.root.position;
      const d = Math.hypot(tp.x - p.x, tp.z - p.z);
      if (d < 1.9 && ch.killCd <= 0) {
        ch.killCd = 1.5; ch.swingT = 0.25;
        sfx.stab();
        kill(t, ch, 'stab');
      } else { dx = tp.x - p.x; dz = tp.z - p.z; speed = 5.0; }
    }
  } else if (ch.role === 'sheriff') {
    if (murderer.alive && canSee(ch, murderer, 16)) {
      const mp = murderer.root.position;
      const tmx = mp.x - p.x, tmz = mp.z - p.z;
      const td = Math.hypot(tmx, tmz);
      ch.yaw = Math.atan2(tmx, tmz);
      ch.aimT += dt;
      if (ch.aimT > 1.0 && ch.shootCd <= 0) {
        ch.shootCd = 2.6; ch.aimT = 0;
        sfx.shot(); flash(ch);
        if (Math.random() < 0.55) kill(murderer, ch, 'shot');
        else addFeed(ch.name + ' missed the shot!', '#e8c559');
      }
      if (td < 5) { dx = -tmx; dz = -tmz; speed = 4.6; } // keep distance
    } else {
      ch.aimT = 0;
      wander(ch, dt); dx = ch.wx; dz = ch.wz;
    }
  } else { /* innocent */
    if (murderer.alive && ch.panicT <= 0 && canSee(ch, murderer, 13)) ch.panicT = rand(2, 3.2);
    if (ch.panicT > 0 && murderer.alive) {
      const mp = murderer.root.position;
      dx = p.x - mp.x; dz = p.z - mp.z; speed = 5.2; // sprint away
    } else { wander(ch, dt); dx = ch.wx; dz = ch.wz; }
  }

  /* wall-slide detour when stuck */
  if (ch.detourT > 0) {
    ch.detourT -= dt;
    const l = Math.hypot(dx, dz) || 1;
    const a = Math.atan2(dx, dz) + ch.detourA;
    dx = Math.sin(a) * l; dz = Math.cos(a) * l;
  }
  const len = Math.hypot(dx, dz);
  if (len > 0.01) {
    dx /= len; dz /= len;
    const ox = p.x, oz = p.z;
    p.x += dx * speed * dt; p.z += dz * speed * dt;
    collide(p, 0.5, p.y);
    if (Math.hypot(p.x - ox, p.z - oz) < speed * dt * 0.35 && ch.detourT <= 0) {
      ch.detourT = rand(0.5, 0.9);
      ch.detourA = (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    }
    if (ch.detourT <= 0) ch.yaw = lerpAngle(ch.yaw, Math.atan2(dx, dz), Math.min(1, dt * 10));
    ch.moveAmt = 1;
  } else ch.moveAmt = 0;
  ch.root.rotation.y = ch.yaw;
}

/* ---------------- pickups / timer ---------------- */
function updateCoins(dt) {
  spinCoins(dt);
  if (!player.alive) return;
  for (const c of coins) {
    if (c.taken) continue;
    if (Math.hypot(player.root.position.x - c.x, player.root.position.z - c.z) < 1.4) {
      c.taken = true;
      scene.remove(c.group);
      coinsCount++;
      updateCoinsHud();
      sfx.coin();
    }
  }
}

/* ---------------- main loop ---------------- */
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state === 'play') {
    if (!soloMode) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        $('timer').textContent = '0:00';
        endRound('innocents', 'The sun rose — the town survived the night.');
      } else $('timer').textContent = fmt(timeLeft);
    }

    updatePlayer(dt);
    for (const c of chars) {
      if (!c.isPlayer) updateBot(c, dt);
      animateChar(c, dt);
    }
    updateCoins(dt);
    updateGuns();
    for (const g of guns) g.group.rotation.y += dt * 0.8;
    me.attackCd = Math.max(0, me.attackCd - dt);

    if (me.dead) { // spectate: slow orbit over the map
      specAngle += dt * 0.12;
      camera.position.set(Math.cos(specAngle) * 42, 26, Math.sin(specAngle) * 42);
      camera.lookAt(0, 1, 0);
    } else updateCamera();
  } else if (state === 'reveal') {
    for (const c of chars) animateChar(c, dt);
    spinCoins(dt);
    if (player && !me.dead) updateCamera();
  } else if (state === 'end') {
    for (const c of chars) animateChar(c, dt);
    spinCoins(dt);
    specAngle += dt * 0.1;
    camera.position.set(Math.cos(specAngle) * 42, 26, Math.sin(specAngle) * 42);
    camera.lookAt(0, 1, 0);
  } else { // menu — cinematic orbit over the selected map
    spinCoins(dt);
    specAngle += dt * 0.06;
    camera.position.set(Math.cos(specAngle) * 55, 30, Math.sin(specAngle) * 55);
    camera.lookAt(0, 2, 0);
  }

  updateSnow(dt);
  lanTick(dt);
  updateRemoteChars(dt);
  flashT -= dt;
  flashL.intensity = flashT > 0 ? 3 : 0;

  renderer.render(scene, camera);
}

/* ---------------- navigation ---------------- */
function goLobby() {
  state = 'menu';
  soloMode = false;
  nextMode = null;
  clearTimeout(revealTO);
  document.exitPointerLock && document.exitPointerLock();
  ['hud', 'reveal', 'end', 'shop', 'maps', 'pause', 'lan', 'settings'].forEach(id => $(id).classList.add('hidden'));
  $('lobby').classList.remove('hidden');
  $('touchUI').classList.add('hidden');
  document.body.classList.remove('hasTouch');
  /* clear remote LAN avatars so they don't leak into the lobby preview */
  for (const id of Object.keys(remoteChars)) {
    scene.remove(remoteChars[id].root);
    const hi = hittables.indexOf(remoteChars[id].hit);
    if (hi >= 0) hittables.splice(hi, 1);
    delete remoteChars[id];
  }
  clearRound();
  buildMap(save.map);
  spawnCoins();           // decorative preview coins
  $('timer').textContent = fmt(ROUND_TIME);
  renderLobby();
}
function playFromLobby() {
  ac(); // unlock audio
  soloMode = false;
  nextMode = null;
  /* hide EVERY overlay — including end/pause from the previous round */
  ['lobby', 'maps', 'shop', 'end', 'reveal', 'pause', 'lan'].forEach(id => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden');
  $('hint').style.display = 'none';
  $('msg').classList.remove('show');
  $('feed').innerHTML = '';
  startRound();
  refreshTouchVisibility();
  lockMouse();
}

$('playBtn').addEventListener('click', playFromLobby);
$('againBtn').addEventListener('click', playFromLobby);
$('lobbyBtn').addEventListener('click', goLobby);
$('mapsBtn').addEventListener('click', () => { nextMode = 'maps'; renderMaps(); $('maps').classList.remove('hidden'); });
$('shopBtn').addEventListener('click', () => { renderShop(); $('shop').classList.remove('hidden'); });
$('mapsClose').addEventListener('click', () => {
  $('maps').classList.add('hidden');
  nextMode = null; renderLobby();
});
$('shopClose').addEventListener('click', () => { $('shop').classList.add('hidden'); renderLobby(); });

/* ---- PLAY ALONE: opens map chooser, clicking a map spawns you there ---- */
$('soloBtn').addEventListener('click', () => {
  nextMode = 'solo';
  renderMaps();
  $('maps').classList.remove('hidden');
});

/* ---- LAN MULTIPLAYER ---- */
$('lanBtn').addEventListener('click', () => {
  $('lanName').value = localStorage.getItem('sg1_name') || (settings.name !== 'Player' ? settings.name : '');
  const savedServer = localStorage.getItem('sg1_server');
  $('lanServer').value = savedServer || (IS_ANDROID && window.APP_SELF_HOST
    ? 'ws://' + window.APP_SELF_HOST
    : 'ws://localhost:8787');
  $('lanRoom').value = localStorage.getItem('sg1_room') || 'SHERIFGUN1';
  $('lanInfo').innerHTML = IS_ANDROID
    ? 'You are the server 📶 — friends on this Wi-Fi join at <b>' + (window.APP_SELF_HOST || 'this phone') +
      '</b>. Tap HOST ROOM to open a room.'
    : 'Host or join a game on your local network.';
  $('lan').classList.remove('hidden');
  lanRefresh();
});
$('lanClose').addEventListener('click', () => {
  lanDisconnect();
  $('lan').classList.add('hidden');
});

/* safety: pointer lock can fail (embedded previews, iframes). Never let a
   failed lock call throw and break a button handler. */
function lockMouse() {
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (e) { /* ignore — game still playable */ }
}

/* ============================================================
   LAN MULTIPLAYER
   Uses a tiny WebSocket relay. If no relay is reachable the game
   stays fully playable and tells you exactly how to start one.
   ============================================================ */
let lanWS = null, lanMe = null, lanRoom = null, lanHosting = false;
let lanPlayers = {};     // id -> {name, x, y, z, yaw, role, alive}
let lanModels = {};      // id -> THREE.Group

function lanStatus(html) { $('lanStatus').innerHTML = html; }
function lanRefresh() {
  const list = Object.values(lanPlayers);
  $('lanPlayers').innerHTML = list.length
    ? 'Players in room: <b>' + list.length + '</b> — ' + list.map(p => p.name).join(', ')
    : '';
}
function lanSavePrefs() {
  try {
    localStorage.setItem('sg1_name', $('lanName').value || '');
    localStorage.setItem('sg1_server', $('lanServer').value || '');
    localStorage.setItem('sg1_room', $('lanRoom').value || '');
  } catch (e) {}
}

function lanConnect(url, room, name, host) {
  lanDisconnect();
  lanHosting = host;
  lanStatus('<span class="err">Connecting to ' + url + ' …</span>');
  let ws;
  try { ws = new WebSocket(url); } catch (e) {
    lanStatus('<span class="err">Invalid server URL.</span>');
    return;
  }
  lanWS = ws;
  lanMe = { id: 'p' + Math.random().toString(36).slice(2, 8), name, room, host };
  lanRoom = room;

  ws.onopen = () => {
    lanStatus('Connected. Joining room <b>' + room + '</b> …');
    ws.send(JSON.stringify({ t: 'join', id: lanMe.id, room, name, host }));
  };
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.t === 'welcome') {
      lanStatus(lanHosting
        ? '🖥 <b>Hosting</b> room <b>' + room + '</b>. Share the server URL + room code with friends on your LAN.'
        : '✅ Joined room <b>' + room + '</b>. Waiting for the host to start. You can also play solo.');
      $('lanStartRow').style.display = lanHosting ? 'flex' : 'none';
    } else if (m.t === 'players') {
      lanPlayers = m.players || {};
      lanRefresh();
      syncRemotePlayers();
    } else if (m.t === 'start') {
      // host (or anyone) started a round — everyone jumps to the chosen map
      if (m.map && MAPS[m.map]) {
        save.map = m.map; persist();
        $('lan').classList.add('hidden');
        startSolo(m.map);
      }
    } else if (m.t === 'state') {
      // remote player transform updates for simple LAN presence
      const p = lanPlayers[m.id];
      if (p) { p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.yaw; p.role = m.role; p.alive = m.alive; }
    }
  };
  ws.onerror = () => {
    lanStatus('<span class="err">Could not reach <b>' + url + '</b>.</span><br>' +
      'Start the LAN relay with <code>node lan-server.js</code> in this folder,<br>' +
      'or use <b>PLAY ALONE</b> / normal <b>PLAY</b> meanwhile.');
  };
  ws.onclose = () => {
    if (lanWS === ws) lanWS = null;
  };
}

function lanDisconnect() {
  if (lanWS) { try { lanWS.close(); } catch (e) {} lanWS = null; }
  lanPlayers = {};
}

$('lanHost').addEventListener('click', () => {
  lanSavePrefs();
  const name = ($('lanName').value || 'Host').trim().slice(0, 12);
  const room = ($('lanRoom').value || 'SHERIFGUN1').trim().slice(0, 12);
  const url = ($('lanServer').value || 'ws://localhost:8787').trim();
  lanConnect(url, room, name, true);
});
$('lanJoin').addEventListener('click', () => {
  lanSavePrefs();
  const name = ($('lanName').value || 'Player').trim().slice(0, 12);
  const room = ($('lanRoom').value || 'SHERIFGUN1').trim().slice(0, 12);
  const url = ($('lanServer').value || 'ws://localhost:8787').trim();
  lanConnect(url, room, name, false);
});
/* host picks a map, then broadcasts the start */
$('lanStart').addEventListener('click', () => {
  nextMode = 'lan';
  renderMaps();
  $('lan').classList.add('hidden');
  $('maps').classList.remove('hidden');
});
/* when the map screen is opened in 'lan' mode, clicking a card starts the room */
function lanAnnounceMap(mapId) {
  if (lanWS && lanWS.readyState === 1) {
    try { lanWS.send(JSON.stringify({ t: 'start', map: mapId })); } catch (e) {}
  }
}

/* send local position a few times a second while in a LAN room */
let lanSendT = 0;
function lanTick(dt) {
  if (!lanWS || lanWS.readyState !== 1 || !player) return;
  lanSendT += dt;
  if (lanSendT < 0.1) return;
  lanSendT = 0;
  const p = player.root.position;
  try {
    lanWS.send(JSON.stringify({ t: 'state', id: lanMe.id, room: lanRoom,
      x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2),
      yaw: +player.yaw.toFixed(2), role: me.role, alive: player.alive }));
  } catch (e) {}
}

/* ---------------- LAN remote players (see & play with friends) ---------------- */
const remoteChars = {};   // id -> character

function syncRemotePlayers() {
  if (!lanWS) return;
  const seen = {};
  for (const id of Object.keys(lanPlayers)) {
    if (!lanMe || id === lanMe.id) continue;
    const info = lanPlayers[id];
    seen[id] = true;
    let rc = remoteChars[id];
    if (!rc) {
      rc = createCharacter((info && info.name) || 'Friend', 0xe0556b, false);
      rc.isRemote = true;
      rc.root.position.set(0, 0, 0);
      scene.add(rc.root);
      remoteChars[id] = rc;
    }
    if (info && info.name && rc.nameplate && rc.name !== info.name) {
      rc.name = info.name;
      rc.root.remove(rc.nameplate);
      rc.nameplate = makeNameplate(info.name);
      rc.nameplate.position.y = 2.85;
      rc.root.add(rc.nameplate);
    }
  }
  for (const id of Object.keys(remoteChars)) {
    if (!seen[id]) {
      scene.remove(remoteChars[id].root);
      const hi = hittables.indexOf(remoteChars[id].hit);
      if (hi >= 0) hittables.splice(hi, 1);
      delete remoteChars[id];
    }
  }
}

function updateRemoteChars(dt) {
  for (const id of Object.keys(remoteChars)) {
    const rc = remoteChars[id];
    const info = lanPlayers[id];
    if (!info || info.x === undefined) continue;
    rc.root.position.set(info.x, info.y || 0, info.z);
    rc.yaw = lerpAngle(rc.yaw, info.yaw || 0, Math.min(1, dt * 10));
    rc.root.rotation.y = rc.yaw;
    rc.moveAmt = 0.8;
    animateChar(rc, dt);
    rc.nameplate.visible = info.alive !== false;
  }
}

/* ============================================================
   SETTINGS — player name, device type, touch button layout
   ============================================================ */
const DEFAULT_TOUCH = {
  stick:  { x: 40,  y: 0,   anchor: 'bottom-left' },
  attack: { x: 24,  y: 24,  anchor: 'bottom-right' },
  jump:   { x: 118, y: 8,   anchor: 'bottom-right' },
  pickup: { x: 88,  y: 104, anchor: 'bottom-right' },
};
let settings = {
  name: 'Player',
  device: 'computer',
  touch: true,
  layout: JSON.parse(JSON.stringify(DEFAULT_TOUCH)),
};
/* On Android we default to touch controls and the embedded LAN server. */
const IS_ANDROID = typeof window !== 'undefined' && !!window.APP_ANDROID;
if (IS_ANDROID) {
  settings.device = 'tablet';
  settings.touch = true;
}
try {
  const s = JSON.parse(localStorage.getItem('sg1_settings'));
  if (s) settings = Object.assign(settings, s);
} catch (e) {}
if (IS_ANDROID) { settings.device = 'tablet'; settings.touch = true; }
if (!settings.layout) settings.layout = JSON.parse(JSON.stringify(DEFAULT_TOUCH));
function saveSettings() {
  try { localStorage.setItem('sg1_settings', JSON.stringify(settings)); } catch (e) {}
}

let touchBuilt = false;
function buildTouchControls() {
  const ui = $('touchUI');
  if (touchBuilt) return;
  touchBuilt = true;
  ui.innerHTML =
    '<div id="tLook"></div>' +
    '<div class="tStick" id="tStick"><div class="knob"></div></div>' +
    '<button class="tBtn attack" id="tAttack">🔪</button>' +
    '<button class="tBtn" id="tJump">⬆</button>' +
    '<button class="tBtn" id="tPickup">🔫</button>';
  applyTouchLayout();
  bindTouch();
  updateTouchLabels();
}

function touchOnTouchDevice() {
  return settings.device === 'tablet' || settings.device === 'phone';
}
function refreshTouchVisibility() {
  const show = touchOnTouchDevice() && settings.touch &&
               (state === 'play' || state === 'reveal');
  $('touchUI').classList.toggle('hidden', !show);
  document.body.classList.toggle('hasTouch', show);
  if (show) buildTouchControls();
}
function updateTouchLabels() {
  const atk = $('tAttack');
  if (!atk) return;
  atk.textContent = me.role === 'murderer' ? '🔪' : (me.hasGun ? '🔫' : '👊');
  const pick = $('tPickup');
  if (pick) pick.style.opacity = nearGun ? '1' : '0.35';
}

/* place a button using anchor-relative pixel offsets (y = px up from bottom) */
function placeTouchBtn(el, cfg) {
  if (cfg.anchor === 'bottom-left') {
    el.style.left = cfg.x + 'px';
    el.style.bottom = (14 + cfg.y) + 'px';
    el.style.right = 'auto';
    el.style.top = 'auto';
  } else if (cfg.anchor === 'top-left') {
    el.style.left = cfg.x + 'px';
    el.style.top = cfg.y + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  } else if (cfg.anchor === 'top-right') {
    el.style.right = cfg.x + 'px';
    el.style.top = cfg.y + 'px';
    el.style.left = 'auto';
    el.style.bottom = 'auto';
  } else { // bottom-right
    el.style.right = cfg.x + 'px';
    el.style.bottom = (14 + cfg.y) + 'px';
    el.style.left = 'auto';
    el.style.top = 'auto';
  }
}
function applyTouchLayout() {
  const stick = $('tStick');
  if (stick) {
    const s = settings.layout.stick;
    stick.style.left = s.x + 'px';
    stick.style.bottom = (14 + s.y) + 'px';
    stick.style.right = 'auto';
    stick.style.top = 'auto';
  }
  const atk = $('tAttack'), jump = $('tJump'), pick = $('tPickup');
  if (atk) placeTouchBtn(atk, settings.layout.attack);
  if (jump) placeTouchBtn(jump, settings.layout.jump);
  if (pick) placeTouchBtn(pick, settings.layout.pickup);
}

/* ---- touch input wiring ---- */
function bindTouch() {
  const stick = $('tStick');
  let stickId = null, cx = 0, cy = 0;
  const knob = stick.querySelector('.knob');
  touchVec.x = 0; touchVec.y = 0;

  stick.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    stickId = t.identifier;
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    e.preventDefault();
  }, { passive: false });
  stick.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== stickId) continue;
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const max = 46, d = Math.hypot(dx, dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      touchVec.x = dx / max;
      touchVec.y = -dy / max;
      e.preventDefault();
    }
  }, { passive: false });
  const endStick = (e) => {
    for (const t of e.changedTouches) if (t.identifier === stickId) {
      stickId = null; touchVec.x = 0; touchVec.y = 0;
      knob.style.transform = '';
    }
  };
  stick.addEventListener('touchend', endStick);
  stick.addEventListener('touchcancel', endStick);

  /* right half of screen = look around */
  const look = $('tLook');
  let lookId = null, lx = 0, ly = 0;
  look.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookId = t.identifier; lx = t.clientX; ly = t.clientY;
    e.preventDefault();
  }, { passive: false });
  look.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== lookId) continue;
      yaw -= (t.clientX - lx) * 0.006;
      pitch = clamp(pitch + (t.clientY - ly) * 0.005, -0.35, 1.15);
      lx = t.clientX; ly = t.clientY;
      e.preventDefault();
    }
  }, { passive: false });
  const endLook = (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
  look.addEventListener('touchend', endLook);
  look.addEventListener('touchcancel', endLook);

  $('tAttack').addEventListener('touchstart', (e) => { e.preventDefault(); attack(); }, { passive: false });
  $('tJump').addEventListener('touchstart', (e) => { e.preventDefault(); jumpQueued = true; }, { passive: false });
  $('tPickup').addEventListener('touchstart', (e) => { e.preventDefault(); tryPickup(); }, { passive: false });
}

/* ---- settings editor (drag buttons on a stage) ---- */
let dragState = null;
function openSettings() {
  $('setName').value = settings.name;
  [...document.querySelectorAll('.devBtn[data-dev]')].forEach(b =>
    b.classList.toggle('on', b.dataset.dev === settings.device));
  $('touchOn').classList.toggle('on', settings.touch);
  $('touchOff').classList.toggle('on', !settings.touch);
  updateTouchRow();
  $('settings').classList.remove('hidden');
  buildEditor();
}
function updateTouchRow() {
  const onTouch = touchOnTouchDevice();
  $('touchRow').style.opacity = onTouch ? '1' : '0.4';
  $('touchRow').style.pointerEvents = onTouch ? 'auto' : 'none';
  $('setHint').textContent = onTouch
    ? 'On tablet/phone the on-screen buttons appear in game. Drag them on the pad below — they save automatically.'
    : 'Touch buttons only apply to Tablet and Phone. Computer and Laptop use the keyboard and mouse.';
}
function buildEditor() {
  const stage = $('touchStage');
  const onTouch = touchOnTouchDevice();
  $('touchEditor').classList.toggle('hidden', !onTouch || !settings.touch);
  if (!onTouch || !settings.touch) { stage.innerHTML = ''; return; }
  stage.innerHTML = '';
  const defs = [
    ['stick',  '🕹', 'Move'], ['attack', '🔪', 'Attack'],
    ['jump',   '⬆', 'Jump'],  ['pickup', '🔫', 'Grab'],
  ];
  for (const [key, icon, label] of defs) {
    const el = document.createElement('div');
    el.className = 'tBtn' + (key === 'attack' ? ' attack' : '');
    el.textContent = icon;
    el.title = label;
    el.dataset.key = key;
    stage.appendChild(el);
    const cfg = settings.layout[key];
    if (key === 'stick') {
      el.style.width = '78px'; el.style.height = '78px';
      el.style.left = cfg.x + 'px'; el.style.bottom = (14 - cfg.y) + 'px';
      el.style.right = 'auto'; el.style.top = 'auto';
    } else {
      el.style.left = (cfg.x < 900 ? cfg.x : 420) + 'px';
      el.style.bottom = (14 - cfg.y) + 'px';
    }
    /* position within the stage using anchor math on stage size */
    positionEditorBtn(el, cfg, stage);
    makeDraggable(el, key, stage);
  }
}
function positionEditorBtn(el, cfg, stage) {
  const W = stage.clientWidth, H = stage.clientHeight;
  const bw = el.offsetWidth || 62, bh = el.offsetHeight || 62;
  let left, bottom;
  if (cfg.anchor === 'bottom-left') { left = cfg.x; bottom = 14 + cfg.y; }
  else if (cfg.anchor === 'bottom-right') { left = W - 14 - bw - cfg.x; bottom = 14 + cfg.y; }
  else if (cfg.anchor === 'top-left') { left = cfg.x; bottom = H - 14 - bh - cfg.y; }
  else { left = W - 14 - bw - cfg.x; bottom = H - 14 - bh - cfg.y; }
  el.style.left = Math.max(4, Math.min(W - bw - 4, left)) + 'px';
  el.style.bottom = Math.max(4, Math.min(H - bh - 4, bottom)) + 'px';
}
function makeDraggable(el, key, stage) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    dragState = { el, key, stage, offX: e.clientX - r.left, offY: e.clientY - r.top };
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragState || dragState.el !== el) return;
    const st = dragState.stage.getBoundingClientRect();
    const bw = el.offsetWidth, bh = el.offsetHeight;
    let left = e.clientX - st.left - dragState.offX;
    let top  = e.clientY - st.top - dragState.offY;
    left = Math.max(2, Math.min(st.width - bw - 2, left));
    top  = Math.max(2, Math.min(st.height - bh - 2, top));
    el.style.left = left + 'px';
    el.style.bottom = (st.height - top - bh) + 'px';
    el.style.right = 'auto'; el.style.top = 'auto';
    /* store as anchor + offsets (y = px up from bottom edge) */
    const cfg = settings.layout[key];
    const atBottom = top + bh / 2 > st.height / 2;
    const atLeft = left + bw / 2 < st.width / 2;
    cfg.anchor = (atBottom ? 'bottom' : 'top') + '-' + (atLeft ? 'left' : 'right');
    cfg.x = Math.round(atLeft ? left : st.width - left - bw);
    cfg.y = Math.round(atBottom ? (st.height - top - bh) : top);
  });
  const stop = () => { dragState = null; saveSettings(); };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
}

/* ---- settings UI events ---- */
$('settingsBtn').addEventListener('click', openSettings);
$('settingsClose').addEventListener('click', () => {
  settings.name = ($('setName').value || 'Player').trim().slice(0, 14) || 'Player';
  saveSettings();
  $('settings').classList.add('hidden');
  renderLobby();
  /* rebuild the in-game touch UI so the new layout is used immediately */
  touchBuilt = false;
  $('touchUI').innerHTML = '';
  refreshTouchVisibility();
});
$('setName').addEventListener('input', () => {
  settings.name = ($('setName').value || 'Player').slice(0, 14);
  saveSettings();
});
[...document.querySelectorAll('.devBtn[data-dev]')].forEach(btn => {
  btn.addEventListener('click', () => {
    settings.device = btn.dataset.dev;
    saveSettings();
    [...document.querySelectorAll('.devBtn[data-dev]')].forEach(b =>
      b.classList.toggle('on', b.dataset.dev === settings.device));
    updateTouchRow();
    buildEditor();
    refreshTouchVisibility();
  });
});
$('touchOn').addEventListener('click', () => {
  settings.touch = true; saveSettings();
  $('touchOn').classList.add('on'); $('touchOff').classList.remove('on');
  buildEditor(); refreshTouchVisibility();
});
$('touchOff').addEventListener('click', () => {
  settings.touch = false; saveSettings();
  $('touchOff').classList.add('on'); $('touchOn').classList.remove('on');
  buildEditor(); refreshTouchVisibility();
});

/* ---------------- boot ---------------- */
buildMap(save.map);
spawnCoins();
renderLobby();
loop();
