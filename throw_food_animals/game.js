/* ============================================================
   🍖 THROW FOOD FOR ANIMALS — 3D browser game (Three.js r128)
   Throw food → animals get attracted → they join your pen →
   your pen pays money → buy better food → train throw power →
   unlock new zones with rarer animals.
   ============================================================ */
(() => {
'use strict';

/* ================= CONFIG ================= */

const FOODS = [
  { id:'carrot',  name:'Carrot',       emoji:'🥕', tier:1, costPerThrow:0,    unlockCost:0,     color:0xff8c2e },
  { id:'apple',   name:'Apple',        emoji:'🍎', tier:2, costPerThrow:25,   unlockCost:100,   color:0xff3b30 },
  { id:'meat',    name:'Meat',         emoji:'🍖', tier:3, costPerThrow:150,  unlockCost:600,   color:0xb5562e },
  { id:'burger',  name:'Mega Burger',  emoji:'🍔', tier:4, costPerThrow:800,  unlockCost:3000,  color:0xe8a33d },
  { id:'steak',   name:'Golden Steak', emoji:'🥩', tier:5, costPerThrow:4000, unlockCost:15000, color:0xffd700 },
];

const ZONES = [
  { name:'Starter Meadow', zMin:10,   zMax:70,  ground:0x7ec850, sky:0x9fd9ff, fog:0xbfe6ff, gate:null,        decor:'meadow'  },
  { name:'Whispering Forest', zMin:70, zMax:150, ground:0x3f7d3a, sky:0x86b7e8, fog:0x9dc7d8, gate:20,         decor:'forest'  },
  { name:'Sunset Savanna', zMin:150,  zMax:250, ground:0xd8b45a, sky:0xffd9a0, fog:0xf0d3a0, gate:50,         decor:'savanna' },
  { name:'Frost Peaks',    zMin:250,  zMax:350, ground:0xe8f2fa, sky:0xcfe8ff, fog:0xdfeeff, gate:100,        decor:'arctic'  },
  { name:'Ember Volcano',  zMin:350,  zMax:470, ground:0x4a3b3b, sky:0x6b4a52, fog:0x8a5a58, gate:200,        decor:'volcano' },
];

const PLAZA = { zMin:-14, zMax:10, ground:0x9aa5b1 };

// zoneIndex -> animal defs
const ANIMALS = [
  [ // tier 1 — Meadow
    { name:'Bunny',        emoji:'🐇', tier:1, speed:3.4, s:0.8, body:0xf2f2f2, head:0xffffff, legs:0xdcdcdc, extra:0xffb6c1, ears:'tall',  tail:'puff' },
    { name:'Chicken',      emoji:'🐔', tier:1, speed:2.6, s:0.85, body:0xffffff, head:0xffffff, legs:0xffb300, extra:0xff4d4d, ears:'comb',  beak:true, tail:'puff' },
    { name:'Sheep',        emoji:'🐑', tier:1, speed:2.4, s:1.05, body:0xf7f3e8, head:0x3a3a3a, legs:0x3a3a3a, extra:0xf7f3e8, tail:'puff' },
  ],
  [ // tier 2 — Forest
    { name:'Fox',          emoji:'🦊', tier:2, speed:4.2, s:0.95, body:0xe8792e, head:0xe8792e, legs:0x8a4a1a, extra:0xffffff, ears:'tall',  tail:'fluff' },
    { name:'Deer',         emoji:'🦌', tier:2, speed:4.6, s:1.1,  body:0x9c6b3a, head:0x9c6b3a, legs:0x7a5228, extra:0xe8d8b8, ears:'round', antlers:true, tail:'puff' },
    { name:'Wolf',         emoji:'🐺', tier:2, speed:5.0, s:1.0,  body:0x8d93a1, head:0x8d93a1, legs:0x6b7280, extra:0x4a4f5a, ears:'tall',  tail:'fluff' },
  ],
  [ // tier 3 — Savanna
    { name:'Zebra',        emoji:'🦓', tier:3, speed:4.8, s:1.15, body:0xf2f2f2, head:0xf2f2f2, legs:0xf2f2f2, extra:0x2b2b2b, stripes:true, ears:'tall', tail:'long' },
    { name:'Lion',         emoji:'🦁', tier:3, speed:5.0, s:1.2,  body:0xd8a44a, head:0xd8a44a, legs:0xb8863a, extra:0x8a5a1e, mane:true,   tail:'long' },
    { name:'Elephant',     emoji:'🐘', tier:3, speed:3.2, s:1.7,  body:0x9aa0a8, head:0x9aa0a8, legs:0x8a9098, extra:0x9aa0a8, trunk:true,  ears:'big' },
  ],
  [ // tier 4 — Arctic
    { name:'Penguin',      emoji:'🐧', tier:4, speed:3.0, s:0.95, body:0x23272e, head:0x23272e, legs:0xffb300, extra:0xffffff, beak:true, flippers:true, tail:'puff' },
    { name:'Seal',         emoji:'🦭', tier:4, speed:3.4, s:1.1,  body:0xa8b0ba, head:0xa8b0ba, legs:0xa8b0ba, extra:0x8a92a0, tail:'flippers' },
    { name:'Polar Bear',   emoji:'🐻‍❄️', tier:4, speed:3.8, s:1.9, body:0xf5faff, head:0xf5faff, legs:0xf5faff, extra:0xf5faff, ears:'round', tail:'puff' },
  ],
  [ // tier 5 — Volcano
    { name:'Salamander',   emoji:'🦎', tier:5, speed:5.2, s:1.1,  body:0xff5a2e, head:0xff5a2e, legs:0xd83a10, extra:0xffd166, glow:true, tail:'long' },
    { name:'Obsidian Golem', emoji:'🗿', tier:5, speed:2.6, s:1.8, body:0x2a2330, head:0x2a2330, legs:0x241e2a, extra:0xff5a2e, glow:true, tail:'none' },
    { name:'Dragon',       emoji:'🐉', tier:5, speed:4.4, s:2.0,  body:0x2e8b57, head:0x2e8b57, legs:0x226b42, extra:0xff3b30, wings:true, glow:true, tail:'long' },
    { name:'Phoenix',      emoji:'🔥', tier:5, speed:6.0, s:1.5,  body:0xffa500, head:0xff8c00, legs:0xffd700, extra:0xff4500, glow:true, wings:true, tail:'fluff' },
  ],
];

const G = 26;                  // gravity for throws/jumps
const ZONE_CAP = 5;            // wandering animals per zone
const PEN_CENTER = { x:-15, z:-3 };
const PEN_RADIUS = 7;
const PEN_BASE_SLOTS = 10;

/* ================= STATE ================= */

const state = {
  money: 0,
  power: 10,
  food: 0,                    // current food index
  unlocked: [true, false, false, false, false],
  penSlots: PEN_BASE_SLOTS,
  penUpgrades: 0,
  seenZones: new Set([0]),
};

const runtime = {
  animals: [],    // all animal instances
  foods: [],      // active thrown foods
  labels: [],     // floating DOM labels
  training: false,
  trainT: 0,
  charging: false,
  chargeT: 0,
  paused: true,
  lastIncomeTick: 0,
};

/* ================= SAVE / LOAD ================= */

const SAVE_KEY = 'tfa_save_v1';
function save() {
  const pen = runtime.animals.filter(a => a.state === 'penned')
    .map(a => ({ t: a.def.tier, z: a.zoneIndex, g: a.golden ? 1 : 0 }));
  localStorage.setItem(SAVE_KEY, JSON.stringify({
    money: state.money, power: state.power, food: state.food,
    unlocked: state.unlocked, penSlots: state.penSlots, penUpgrades: state.penUpgrades, pen,
  }));
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d) return;
    state.money = d.money || 0;
    state.power = d.power || 10;
    state.food = d.food || 0;
    state.penSlots = d.penSlots || PEN_BASE_SLOTS;
    state.penUpgrades = d.penUpgrades || 0;
    if (Array.isArray(d.unlocked)) state.unlocked = d.unlocked.map(Boolean);
    state.unlocked[0] = true;
    if (Array.isArray(d.pen)) {
      d.pen.forEach(p => {
        const def = (ANIMALS[p.z - 1] || ANIMALS[0]).find(a => a.tier === p.t) || ANIMALS[0][0];
        spawnAnimal(def, p.z || 1, p.g > 0, 'penned');
      });
    }
  } catch (e) { /* corrupted save, ignore */ }
}

/* ================= AUDIO ================= */

let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  return AC;
}
function blip(freq, dur = 0.12, type = 'square', vol = 0.14, slide = 0) {
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur + 0.02);
}
const sfx = {
  throw:  () => blip(300, 0.18, 'sawtooth', 0.12, 500),
  land:   () => blip(140, 0.1, 'triangle', 0.12),
  eat:    () => { blip(90, 0.07, 'square', 0.18); setTimeout(() => blip(70, 0.07, 'square', 0.18), 110); },
  collect:(tier) => { const b = 440 + tier * 80; [0, 1, 2].forEach(i => setTimeout(() => blip(b * Math.pow(1.26, i), 0.12, 'triangle', 0.16), i * 80)); },
  buy:    () => { blip(520, 0.1, 'triangle', 0.16); setTimeout(() => blip(780, 0.14, 'triangle', 0.16), 90); },
  train:  () => blip(200, 0.08, 'square', 0.1, 160),
  deny:   () => blip(160, 0.16, 'sawtooth', 0.14, -70),
  gate:   () => { blip(200, 0.15, 'sawtooth', 0.12); setTimeout(() => blip(150, 0.2, 'sawtooth', 0.12), 130); },
};

/* ================= THREE SETUP ================= */

const scene = new THREE.Scene();
scene.background = new THREE.Color(ZONES[0].sky);
scene.fog = new THREE.Fog(ZONES[0].fog, 70, 280);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 900);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game').appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xffffff, 0x6b7a55, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3d6, 1.05);
sun.position.set(30, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 10; sc.far = 200;
scene.add(sun); scene.add(sun.target);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ================= BUILD HELPERS ================= */

function box(w, h, d, color, opts = {}) {
  const mat = new THREE.MeshLambertMaterial({ color });
  if (opts.emissive) mat.emissive = new THREE.Color(opts.emissive);
  if (opts.emissiveIntensity != null) mat.emissiveIntensity = opts.emissiveIntensity;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = !!opts.receive;
  return m;
}
function cyl(rt, rb, h, color, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), new THREE.MeshLambertMaterial({ color }));
  m.castShadow = true;
  return m;
}
function sph(r, color, opts = {}) {
  const mat = new THREE.MeshLambertMaterial({ color });
  if (opts.emissive) mat.emissive = new THREE.Color(opts.emissive);
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.w || 12, opts.h || 9), mat);
  m.castShadow = true;
  return m;
}
function cone(r, h, color, seg = 9, emissive) {
  const mat = new THREE.MeshLambertMaterial({ color });
  if (emissive) mat.emissive = new THREE.Color(emissive);
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.castShadow = true;
  return m;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function signBoard(text, sub, color = '#ffffff') {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#5b3a1e'; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = '#3a2412'; c.lineWidth = 16; c.strokeRect(8, 8, 496, 240);
  c.fillStyle = color; c.textAlign = 'center';
  c.font = '900 64px "Trebuchet MS", sans-serif';
  c.fillText(text, 256, 108);
  c.font = '700 44px "Trebuchet MS", sans-serif';
  c.fillStyle = '#ffe259';
  c.fillText(sub, 256, 190);
  const tex = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 2.5),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  return m;
}

/* ================= WORLD ================= */

const world = new THREE.Group();
scene.add(world);

function groundStrip(zMin, zMax, color) {
  const len = zMax - zMin;
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(80, len),
    new THREE.MeshLambertMaterial({ color })
  );
  g.rotation.x = -Math.PI / 2;
  g.position.set(0, 0, (zMin + zMax) / 2);
  g.receiveShadow = true;
  world.add(g);
}
groundStrip(PLAZA.zMin, PLAZA.zMax, PLAZA.ground);
ZONES.forEach(z => groundStrip(z.zMin, z.zMax, z.ground));

// border walls (invisible colliders, low visible hedges)
const WALL_X = 39, Z_MIN = PLAZA.zMin, Z_MAX = 468;
function hedge(x, z, w, d) {
  const m = box(w, 2.2, d, 0x2e6b34, { receive: true });
  m.position.set(x, 1.1, z);
  world.add(m);
}
hedge(-WALL_X - 1, (Z_MIN + Z_MAX) / 2, 2, Z_MAX - Z_MIN);
hedge(WALL_X + 1, (Z_MIN + Z_MAX) / 2, 2, Z_MAX - Z_MIN);
hedge(0, Z_MIN - 1, 82, 2);
hedge(0, Z_MAX + 1, 82, 2);

function treePine(x, z, trunkC, leafC, s = 1) {
  const g = new THREE.Group();
  const t = cyl(0.28 * s, 0.36 * s, 2.2 * s, trunkC); t.position.y = 1.1 * s; g.add(t);
  for (let i = 0; i < 3; i++) {
    const c = cone((1.7 - i * 0.42) * s, 1.6 * s, leafC);
    c.position.y = (2.1 + i * 1.05) * s; g.add(c);
  }
  g.position.set(x, 0, z);
  world.add(g);
}
function treeRound(x, z, s = 1) {
  const g = new THREE.Group();
  const t = cyl(0.25 * s, 0.35 * s, 2.4 * s, 0x8a5a2e); t.position.y = 1.2 * s; g.add(t);
  const l = sph(1.5 * s, 0x4f9e3c, { w: 9, h: 7 }); l.position.y = 3.1 * s; l.scale.y = 0.85; g.add(l);
  g.position.set(x, 0, z);
  world.add(g);
}
function acacia(x, z, s = 1) {
  const g = new THREE.Group();
  const t = cyl(0.2 * s, 0.3 * s, 3.2 * s, 0x9c6b3a); t.position.y = 1.6 * s; t.rotation.z = rnd(-0.1, 0.1); g.add(t);
  const l = sph(1.9 * s, 0x6f9e3c, { w: 9, h: 6 }); l.position.y = 3.6 * s; l.scale.y = 0.4; g.add(l);
  g.position.set(x, 0, z);
  world.add(g);
}
function rock(x, z, s = 1, color = 0x8a8f98, emissive) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), new THREE.MeshLambertMaterial({ color, emissive: emissive ? new THREE.Color(emissive) : 0x000000 }));
  m.castShadow = true;
  m.position.set(x, s * 0.55, z);
  m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
  world.add(m);
}
function flower(x, z, color) {
  const m = box(0.25, 0.35, 0.25, color, { cast: false });
  m.position.set(x, 0.18, z);
  world.add(m);
}
function lavaCrack(x, z, s) {
  const m = box(2.5 * s, 0.12, 1.1 * s, 0xff5a2e, { cast: false, emissive: 0xff3300 });
  m.position.set(x, 0.06, z);
  world.add(m);
}

// decorate zones
function decorate() {
  const spots = (zMin, zMax, n) => {
    const arr = [];
    for (let i = 0; i < n; i++) arr.push([rnd(-36, 36), rnd(zMin + 4, zMax - 4)]);
    return arr;
  };
  const Z = ZONES;
  spots(Z[0].zMin, Z[0].zMax, 14).forEach(([x, z]) => Math.random() < 0.55 ? treeRound(x, z, rnd(0.8, 1.4)) : rock(x, z, rnd(0.4, 0.9)));
  spots(Z[0].zMin, Z[0].zMax, 22).forEach(([x, z]) => flower(x, z, [0xff5d8f, 0xffe259, 0xffffff, 0xff8c2e][Math.floor(rnd(0, 4))]));
  spots(Z[1].zMin, Z[1].zMax, 26).forEach(([x, z]) => treePine(x, z, 0x6b4423, 0x1f5e2e, rnd(0.9, 1.7)));
  spots(Z[2].zMin, Z[2].zMax, 14).forEach(([x, z]) => Math.random() < 0.6 ? acacia(x, z, rnd(0.9, 1.5)) : rock(x, z, rnd(0.5, 1.2), 0xb59d6a));
  spots(Z[3].zMin, Z[3].zMax, 20).forEach(([x, z]) => Math.random() < 0.65 ? treePine(x, z, 0x5b4433, 0xe8f2fa, rnd(0.9, 1.6)) : rock(x, z, rnd(0.5, 1.3), 0xcfe0ee));
  spots(Z[4].zMin, Z[4].zMax, 18).forEach(([x, z]) => Math.random() < 0.5 ? rock(x, z, rnd(0.7, 1.6), 0x2f2626) : lavaCrack(x, z, rnd(0.8, 1.8)));

  // big volcano at the end
  const vol = cone(26, 40, 0x3a2a2a, 12);
  vol.position.set(0, 20, Z_MAX - 6);
  world.add(vol);
  const lavaTop = cyl(4, 7, 2, 0xff5a2e);
  lavaTop.position.set(0, 40.5, Z_MAX - 6);
  lavaTop.material.emissive = new THREE.Color(0xff3300);
  world.add(lavaTop);

  // gates between zones
  for (let i = 0; i < ZONES.length - 1; i++) {
    const z = ZONES[i].zMax;
    const gate = new THREE.Group();
    const req = ZONES[i + 1].gate;
    [-8, 8].forEach(x => {
      const p = cyl(0.5, 0.7, 6, 0x6b4423); p.position.set(x, 3, 0); gate.add(p);
    });
    const top = box(17.6, 1, 1.2, 0x8a5a2e); top.position.y = 6; gate.add(top);
    const s = signBoard(ZONES[i + 1].name, `💪 Throw Power ${req}`, '#ffffff');
    s.position.set(0, 4.4, 0.7); gate.add(s);
    // low fence blocking visual
    const fence = box(17.6, 1.4, 0.5, 0x7a4a22); fence.position.y = 0.7; gate.add(fence);
    gate.position.set(0, 0, z);
    world.add(gate);
  }
}
decorate();

/* ---- Plaza: pen, pull-up bar, shop stand ---- */

// Pen fence ring
(function buildPen() {
  const posts = 14;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const p = cyl(0.14, 0.14, 1.3, 0x8a5a2e, 6);
    p.position.set(PEN_CENTER.x + Math.cos(a) * PEN_RADIUS, 0.65, PEN_CENTER.z + Math.sin(a) * PEN_RADIUS);
    world.add(p);
    if (i % 2 === 0) {
      const rail = box(0.1, 0.12, 2.6, 0xb8863a);
      rail.position.set(PEN_CENTER.x + Math.cos(a + Math.PI / posts) * PEN_RADIUS, 0.9, PEN_CENTER.z + Math.sin(a + Math.PI / posts) * PEN_RADIUS);
      rail.rotation.y = -a - Math.PI / posts;
      world.add(rail);
    }
  }
  const s = signBoard('🐾 ANIMAL PEN', 'Animals earn you $/s');
  s.position.set(PEN_CENTER.x, 2.4, PEN_CENTER.z + PEN_RADIUS + 1.5);
  world.add(s);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(PEN_RADIUS - 0.3, 24), new THREE.MeshLambertMaterial({ color: 0x6ec44a }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(PEN_CENTER.x, 0.02, PEN_CENTER.z);
  grass.receiveShadow = true;
  world.add(grass);
})();

// Pull-up bar
const PULLUP = { x: 0, z: -11 };
(function buildPullup() {
  const g = new THREE.Group();
  [-1.4, 1.4].forEach(x => { const p = cyl(0.16, 0.16, 3.4, 0xd94f3d); p.position.set(x, 1.7, 0); g.add(p); });
  const bar = cyl(0.09, 0.09, 2.9, 0xd8d8d8, 8);
  bar.rotation.z = Math.PI / 2; bar.position.y = 3.3; g.add(bar);
  const s = signBoard('💪 PULL-UP BAR', 'Hold E to train!', '#ffe259');
  s.position.set(0, 2.1, 2.2);
  g.add(s);
  g.position.set(PULLUP.x, 0, PULLUP.z);
  world.add(g);
})();

// Shop stand
const SHOPSTAND = { x: 12, z: -8 };
(function buildShop() {
  const g = new THREE.Group();
  const stand = box(4, 2.6, 1.4, 0x7a4a22, { receive: true }); stand.position.y = 1.3; g.add(stand);
  const top = box(4.6, 0.3, 2, 0xa8682e); top.position.y = 2.7; g.add(top);
  const roof = box(5.2, 0.25, 2.6, 0xd94f3d); roof.position.y = 3.8; roof.rotation.x = 0.12; g.add(roof);
  [-2, 2].forEach(x => { const p = cyl(0.1, 0.1, 2.4, 0x8a5a2e, 6); p.position.set(x, 2.5, 0); g.add(p); });
  const s = signBoard('🛒 SHOP', 'Press B', '#9fd6ff');
  s.position.set(0, 5.2, 0);
  g.add(s);
  g.position.set(SHOPSTAND.x, 0, SHOPSTAND.z);
  g.rotation.y = -0.4;
  world.add(g);
})();

/* ================= PLAYER (Roblox-style) ================= */

const player = new THREE.Group();
const pParts = {};
(function buildPlayer() {
  const skin = 0xffc93c, shirt = 0x2e8bd8, pants = 0x34558b;
  const torso = box(1.1, 1.25, 0.62, shirt); torso.position.y = 2.05; player.add(torso);
  const head = box(0.85, 0.8, 0.8, skin); head.position.y = 3.15; player.add(head);
  // face
  const eyeL = box(0.14, 0.18, 0.06, 0x1a1a1a, { cast: false }); eyeL.position.set(-0.2, 0.05, 0.42); head.add(eyeL);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.2; head.add(eyeR);
  const smile = box(0.32, 0.07, 0.06, 0x1a1a1a, { cast: false }); smile.position.set(0, -0.22, 0.42); head.add(smile);
  function limb(w, h, d, color) {
    const pivot = new THREE.Group();
    const m = box(w, h, d, color); m.position.y = -h / 2;
    pivot.add(m);
    return pivot;
  }
  pParts.armL = limb(0.34, 1.2, 0.34, shirt); pParts.armL.position.set(-0.74, 2.6, 0); player.add(pParts.armL);
  pParts.armR = limb(0.34, 1.2, 0.34, shirt); pParts.armR.position.set(0.74, 2.6, 0); player.add(pParts.armR);
  pParts.legL = limb(0.44, 1.35, 0.44, pants); pParts.legL.position.set(-0.3, 1.4, 0); player.add(pParts.legL);
  pParts.legR = limb(0.44, 1.35, 0.44, pants); pParts.legR.position.set(0.3, 1.4, 0); player.add(pParts.legR);
  pParts.armR2 = pParts.armR;
})();
player.position.set(0, 0, 0);
scene.add(player);

const pState = { vy: 0, onGround: true, yaw: 0, walkT: 0, moving: false, throwAnim: 0 };
const camCtl = { yaw: 0, pitch: 0.32, dist: 9 };

/* ================= ANIMALS ================= */

function buildAnimal(def) {
  const g = new THREE.Group();
  const s = def.s;
  const parts = { legs: [], def, walkT: Math.random() * 10 };
  const bodyW = 0.9 * s, bodyH = 0.62 * s, bodyL = 1.35 * s;
  const bodyY = 0.55 * s + bodyH / 2;
  const body = box(bodyW, bodyH, bodyL, def.body); body.position.y = bodyY; g.add(body);

  const headS = 0.62 * s;
  const head = box(headS, headS, headS, def.head);
  head.position.set(0, bodyY + headS * 0.45, bodyL / 2 + headS * 0.25);
  g.add(head);
  parts.head = head;

  // eyes
  [-1, 1].forEach(sx => {
    const e = box(0.09 * s, 0.11 * s, 0.05, 0x141414, { cast: false });
    e.position.set(sx * headS * 0.22, headS * 0.08, headS * 0.52);
    head.add(e);
  });

  const legH = 0.55 * s, legW = 0.2 * s;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const pivot = new THREE.Group();
    const leg = box(legW, legH, legW, def.legs);
    leg.position.y = -legH / 2;
    pivot.add(leg);
    pivot.position.set(sx * bodyW * 0.36, bodyY - bodyH / 2 + legH * 0.02, sz * bodyL * 0.32);
    g.add(pivot);
    parts.legs.push(pivot);
  });

  const ex = def.extra;
  // ears
  if (def.ears === 'tall') {
    [-1, 1].forEach(sx => {
      const ear = box(0.16 * s, 0.5 * s, 0.12 * s, ex);
      ear.position.set(sx * headS * 0.24, headS * 0.75, 0);
      head.add(ear);
    });
  } else if (def.ears === 'round') {
    [-1, 1].forEach(sx => {
      const ear = sph(0.14 * s, ex, { w: 7, h: 5 });
      ear.position.set(sx * headS * 0.45, headS * 0.55, 0);
      head.add(ear);
    });
  } else if (def.ears === 'big') {
    [-1, 1].forEach(sx => {
      const ear = box(0.5 * s, 0.6 * s, 0.08 * s, ex);
      ear.position.set(sx * headS * 0.62, headS * 0.35, 0);
      ear.rotation.z = sx * 0.35;
      head.add(ear);
    });
  } else if (def.ears === 'comb') {
    const comb = box(0.14 * s, 0.3 * s, 0.5 * s, ex);
    comb.position.y = headS * 0.68; head.add(comb);
  }
  if (def.mane) {
    const mane = sph(headS * 0.72, ex, { w: 9, h: 7 });
    mane.position.z = -headS * 0.15;
    head.add(mane);
  }
  if (def.trunk) {
    const tr = cyl(0.14 * s, 0.19 * s, 0.75 * s, ex, 7);
    tr.position.set(0, -headS * 0.35, headS * 0.55);
    tr.rotation.x = 0.5;
    head.add(tr);
  }
  if (def.antlers) {
    [-1, 1].forEach(sx => {
      const a1 = box(0.07 * s, 0.5 * s, 0.07 * s, ex);
      a1.position.set(sx * headS * 0.3, headS * 0.85, 0);
      a1.rotation.z = sx * 0.3;
      head.add(a1);
      const a2 = box(0.06 * s, 0.3 * s, 0.06 * s, ex);
      a2.position.set(sx * headS * 0.42, headS * 1.05, 0);
      head.add(a2);
    });
  }
  if (def.beak) {
    const bk = cone(0.12 * s, 0.3 * s, 0xffb300, 5);
    bk.rotation.x = Math.PI / 2;
    bk.position.set(0, -headS * 0.05, headS * 0.68);
    head.add(bk);
  }
  if (def.stripes) {
    for (let i = 0; i < 4; i++) {
      const st = box(bodyW + 0.02, bodyH + 0.02, 0.12 * s, ex, { cast: false });
      st.position.set(0, bodyY, -bodyL / 2 + bodyL * (0.2 + i * 0.2));
      g.add(st);
    }
    [-1, 1].forEach(sx => {
      const st = box(0.12 * s, bodyH, bodyL * 0.9, ex, { cast: false });
      st.position.set(sx * (bodyW / 2), bodyY, 0);
      g.add(st);
    });
  }
  if (def.wings) {
    [-1, 1].forEach(sx => {
      const w = box(0.9 * s, 0.1 * s, 0.55 * s, ex);
      w.position.set(sx * bodyW * 0.85, bodyY + bodyH * 0.3, -0.1 * s);
      w.userData.flap = sx;
      g.add(w);
      parts.wings = parts.wings || [];
      parts.wings.push(w);
    });
  }
  if (def.flippers) {
    [-1, 1].forEach(sx => {
      const f = box(0.5 * s, 0.1 * s, 0.3 * s, def.body);
      f.position.set(sx * bodyW * 0.62, bodyY - bodyH * 0.15, 0);
      g.add(f);
    });
  }
  // tails
  if (def.tail === 'puff') {
    const t = sph(0.16 * s, ex, { w: 7, h: 5 });
    t.position.set(0, bodyY + 0.05, -bodyL / 2 - 0.1 * s); g.add(t);
  } else if (def.tail === 'fluff') {
    const t = box(0.2 * s, 0.2 * s, 0.55 * s, ex);
    t.position.set(0, bodyY, -bodyL / 2 - 0.25 * s); t.rotation.x = 0.5; g.add(t);
  } else if (def.tail === 'long') {
    const t = box(0.12 * s, 0.12 * s, 0.8 * s, ex);
    t.position.set(0, bodyY + 0.12 * s, -bodyL / 2 - 0.35 * s); t.rotation.x = 0.35; g.add(t);
  } else if (def.tail === 'flippers') {
    const t = box(0.5 * s, 0.1 * s, 0.6 * s, def.body);
    t.position.set(0, bodyY - bodyH * 0.2, -bodyL / 2 - 0.15 * s); g.add(t);
  }
  if (def.glow) {
    g.traverse(o => {
      if (o.material && o.material.emissive && o.material.emissive.getHex() === 0) {
        o.material.emissive = new THREE.Color(def.body).multiplyScalar(0.22);
      }
    });
  }
  g.userData.parts = parts;
  return g;
}

function animalValue(def, golden) {
  const base = 20 * def.tier;          // instant bonus
  const income = 2 * def.tier;         // $/s in pen
  return golden ? { bonus: base * 5, income: income * 5 } : { bonus: base, income };
}

function spawnAnimal(def, zoneIndex, golden = false, forceState = null, pos = null) {
  const goldenRoll = golden || (def.tier >= 2 && Math.random() < 0.08);
  const mesh = buildAnimal(def);
  if (goldenRoll) {
    mesh.traverse(o => {
      if (o.material && o.material.color) o.material.color.lerp(new THREE.Color(0xffd700), 0.65);
    });
  }
  let p;
  if (pos) p = pos;
  else if (forceState === 'penned') {
    const a = Math.random() * Math.PI * 2, r = Math.random() * (PEN_RADIUS - 2);
    p = new THREE.Vector3(PEN_CENTER.x + Math.cos(a) * r, 0, PEN_CENTER.z + Math.sin(a) * r);
  } else {
    const z = ZONES[zoneIndex - 1];
    p = new THREE.Vector3(rnd(-32, 32), 0, rnd(z.zMin + 5, z.zMax - 5));
  }
  mesh.position.copy(p);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  scene.add(mesh);
  const val = animalValue(def, goldenRoll);
  const a = {
    def, zoneIndex, golden: goldenRoll, mesh,
    state: forceState || 'wander', // wander | attracted | waiting | eating | collected | penned
    target: null, food: null, eatT: 0, speed: def.speed,
    bonus: val.bonus, income: val.income,
    wanderT: 0, dest: null, anim: mesh.userData.parts,
  };
  runtime.animals.push(a);
  return a;
}

function removeAnimal(a) {
  scene.remove(a.mesh);
  const i = runtime.animals.indexOf(a);
  if (i >= 0) runtime.animals.splice(i, 1);
}

function penCount() { return runtime.animals.filter(a => a.state === 'penned').length; }

/* ================= FOOD MESHES ================= */

function makeFoodMesh(fid) {
  const g = new THREE.Group();
  if (fid === 'carrot') {
    const c = cone(0.16, 0.55, 0xff8c2e, 7);
    c.rotation.x = Math.PI; c.position.y = -0.1; g.add(c);
    const l = box(0.08, 0.3, 0.08, 0x3fae4a, { cast: false }); l.position.y = 0.3; g.add(l);
    const l2 = box(0.08, 0.24, 0.08, 0x5ecf6b, { cast: false }); l2.position.set(0.08, 0.26, 0); l2.rotation.z = 0.5; g.add(l2);
  } else if (fid === 'apple') {
    g.add(sph(0.26, 0xff3b30));
    const st = cyl(0.03, 0.04, 0.2, 0x6b4423, 6); st.position.y = 0.28; g.add(st);
    const lf = box(0.16, 0.03, 0.09, 0x3fae4a, { cast: false }); lf.position.set(0.09, 0.33, 0); g.add(lf);
  } else if (fid === 'meat') {
    const m = box(0.5, 0.24, 0.3, 0xb5562e); g.add(m);
    const b = cyl(0.04, 0.04, 0.75, 0xf5f0e0, 6); b.rotation.z = Math.PI / 2; b.position.y = 0.02; g.add(b);
    [-1, 1].forEach(sx => { const k = sph(0.08, 0xf5f0e0, { w: 6, h: 5 }); k.position.set(sx * 0.38, 0.02, 0); g.add(k); });
  } else if (fid === 'burger') {
    const bun0 = cyl(0.3, 0.32, 0.12, 0xe8a33d, 12); bun0.position.y = -0.14; g.add(bun0);
    const patty = cyl(0.33, 0.33, 0.1, 0x7a4a22, 12); patty.position.y = -0.02; g.add(patty);
    const chz = box(0.55, 0.04, 0.55, 0xffd23e, { cast: false }); chz.position.y = 0.06; g.add(chz);
    const bunT = sph(0.32, 0xe8a33d, { w: 12, h: 7 }); bunT.scale.y = 0.55; bunT.position.y = 0.14; g.add(bunT);
  } else { // steak
    const m = box(0.55, 0.2, 0.4, 0xffd700);
    m.material.emissive = new THREE.Color(0xaa8800);
    g.add(m);
    const gl = box(0.2, 0.22, 0.44, 0xfff2a0, { cast: false }); g.add(gl);
  }
  return g;
}

/* ================= THROWING ================= */

const trajGeo = new THREE.BufferGeometry();
trajGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 48), 3));
const trajLine = new THREE.Line(trajGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
trajLine.visible = false;
scene.add(trajLine);
const trajPts = [];

function maxThrowRange() { return 5 + state.power * 1.7; }

function throwFood() {
  const f = FOODS[state.food];
  if (state.money < f.costPerThrow) {
    sfx.deny(); addFeed(`Not enough money for ${f.emoji} ${f.name}!`, 'bad');
    return;
  }
  state.money -= f.costPerThrow;
  updateHUD();

  const charge = runtime.chargeT;
  const factor = 0.12 + 0.88 * charge;
  const D = Math.min(maxThrowRange() * factor, 520);
  const v = Math.sqrt(D * G);
  const dir = new THREE.Vector3(Math.sin(camCtl.yaw), 0, Math.cos(camCtl.yaw)).normalize();

  const mesh = makeFoodMesh(f.id);
  const start = new THREE.Vector3(0, 1.7, 0).add(player.position).add(dir.clone().multiplyScalar(0.8));
  mesh.position.copy(start);
  scene.add(mesh);

  runtime.foods.push({
    mesh, type: f, landed: false, life: 16, claim: null,
    vel: new THREE.Vector3(dir.x * v * 0.7071, v * 0.7071, dir.z * v * 0.7071),
  });

  sfx.throw();
  pState.throwAnim = 0.35;
  trajLine.visible = false;
}

function updateTrajectory() {
  const f = FOODS[state.food];
  trajLine.visible = true;
  trajLine.material.color.set(f.color);
  const charge = runtime.chargeT;
  const factor = 0.12 + 0.88 * charge;
  const D = Math.min(maxThrowRange() * factor, 520);
  const v = Math.sqrt(D * G);
  const dir = new THREE.Vector3(Math.sin(camCtl.yaw), 0, Math.cos(camCtl.yaw)).normalize();
  const start = new THREE.Vector3(0, 1.7, 0).add(player.position).add(dir.clone().multiplyScalar(0.8));
  const vh = v * 0.7071;
  const vy = v * 0.7071;
  const tTotal = (2 * vy) / G;
  const pos = trajGeo.attributes.position;
  trajPts.length = 0;
  const N = 46;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * tTotal;
    trajPts.push(new THREE.Vector3(
      start.x + dir.x * vh * t,
      Math.max(0.05, start.y + vy * t - 0.5 * G * t * t),
      start.z + dir.z * vh * t
    ));
  }
  for (let i = 0; i < pos.count; i++) {
    const p = trajPts[Math.min(i, trajPts.length - 1)];
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  trajGeo.setDrawRange(0, trajPts.length);
}

const rings = [];
function spawnRing(pos, color = 0xffffff) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.55, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.copy(pos); m.position.y = 0.06;
  scene.add(m);
  rings.push({ mesh: m, t: 0 });
}
function updateRings(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.t += dt;
    const s = 1 + r.t * 6;
    r.mesh.scale.set(s, s, 1);
    r.mesh.material.opacity = Math.max(0, 0.9 - r.t * 1.6);
    if (r.t > 0.6) { scene.remove(r.mesh); rings.splice(i, 1); }
  }
}

/* ================= UI ================= */

const $ = id => document.getElementById(id);
function fmt(n) {
  n = Math.floor(n);
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toLocaleString('en-US');
}
function updateHUD() {
  $('hud-money').textContent = fmt(state.money);
  let inc = 0;
  runtime.animals.forEach(a => { if (a.state === 'penned') inc += a.income; });
  $('hud-income').textContent = '+$' + (Math.round(inc * 10) / 10) + '/s';
  $('hud-power').textContent = `Throw Power ${state.power}`;
  $('hud-power-range').textContent = `Max throw ~${Math.round(maxThrowRange())}m`;
  $('hud-pen').textContent = `Pen ${penCount()}/${state.penSlots}`;
  const zn = zoneAt(player.position.z);
  $('hud-zone').textContent = zn ? zn.name : 'Plaza';
  buildHotbar();
}

let hotbarBuilt = false;
function buildHotbar() {
  const hb = $('hotbar');
  if (!hotbarBuilt) {
    FOODS.forEach((f, i) => {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<span class="num">${i + 1}</span><span class="emoji">${f.emoji}</span><span class="name">${f.name}</span><span class="cost"></span>`;
      d.addEventListener('click', () => selectFood(i));
      hb.appendChild(d);
    });
    hotbarBuilt = true;
  }
  [...hb.children].forEach((d, i) => {
    const f = FOODS[i];
    d.classList.toggle('locked', !state.unlocked[i]);
    d.classList.toggle('sel', state.food === i);
    d.querySelector('.cost').textContent =
      !state.unlocked[i] ? `🔒 ${fmt(f.unlockCost)}` :
      f.costPerThrow ? `${fmt(f.costPerThrow)}/throw` : 'free';
  });
}
function selectFood(i) {
  if (!state.unlocked[i]) { openShop(); sfx.deny(); return; }
  state.food = i;
  buildHotbar();
  blip(340 + i * 60, 0.07, 'triangle', 0.1);
}

function addFeed(text, cls = '') {
  const d = document.createElement('div');
  d.className = 'feed-item ' + cls;
  d.textContent = text;
  $('feed').appendChild(d);
  while ($('feed').children.length > 6) $('feed').removeChild($('feed').firstChild);
  setTimeout(() => d.remove(), 5000);
}

const v3tmp = new THREE.Vector3();
function floatLabel(worldPos, text, color = '#ffe259') {
  v3tmp.copy(worldPos);
  v3tmp.project(camera);
  if (v3tmp.z > 1) return;
  const x = (v3tmp.x * 0.5 + 0.5) * innerWidth;
  const y = (-v3tmp.y * 0.5 + 0.5) * innerHeight;
  const d = document.createElement('div');
  d.className = 'flabel';
  d.style.left = x + 'px';
  d.style.top = y + 'px';
  d.style.color = color;
  d.textContent = text;
  $('labels').appendChild(d);
  setTimeout(() => d.remove(), 1150);
}

let toastT = null;
function toast(text, sub = '') {
  const t = $('toast');
  t.innerHTML = text + (sub ? `<span class="tsub">${sub}</span>` : '');
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ================= SHOP ================= */

function openShop() { $('shop').classList.remove('hidden'); renderShop(); }
function closeShop() { $('shop').classList.add('hidden'); }
function renderShop() {
  $('shop-money-val').textContent = fmt(state.money);
  const wrapF = $('shop-foods');
  wrapF.innerHTML = '';
  FOODS.forEach((f, i) => {
    const owned = state.unlocked[i];
    const d = document.createElement('div');
    d.className = 'shop-item' + (owned ? ' owned' : '');
    d.innerHTML = `
      <div class="si-emoji">${owned ? f.emoji : '🔒'}</div>
      <div class="si-info"><b>${f.name}</b><span>
        ${owned ? (f.costPerThrow ? `Pays ${fmt(f.costPerThrow)} per throw · attracts Tier ${f.tier} animals` : 'Free · attracts Tier 1 animals')
                : `Unlocks Tier ${f.tier} food · needed for Tier ${f.tier} animals`}</span></div>`;
    const b = document.createElement('button');
    if (owned) { b.textContent = 'OWNED'; b.disabled = true; }
    else {
      b.textContent = `Unlock ${fmt(f.unlockCost)}`;
      b.disabled = state.money < f.unlockCost;
      b.addEventListener('click', () => {
        if (state.money < f.unlockCost) return;
        state.money -= f.unlockCost;
        state.unlocked[i] = true;
        sfx.buy();
        addFeed(`Unlocked ${f.emoji} ${f.name}!`, 'gold');
        toast(`${f.emoji} ${f.name} unlocked!`, 'Selected with key ' + (i + 1));
        save(); updateHUD(); renderShop();
      });
    }
    d.appendChild(b);
    wrapF.appendChild(d);
  });

  const wrapP = $('shop-pen');
  wrapP.innerHTML = '';
  const cost = penUpgradeCost();
  const d = document.createElement('div');
  d.className = 'shop-item';
  d.innerHTML = `
    <div class="si-emoji">🏠</div>
    <div class="si-info"><b>Bigger Pen (+5 slots)</b><span>Current: ${penCount()}/${state.penSlots} animals · more animals = more $/s</span></div>`;
  const b = document.createElement('button');
  b.textContent = `Upgrade ${fmt(cost)}`;
  b.disabled = state.money < cost;
  b.addEventListener('click', () => {
    if (state.money < cost) return;
    state.money -= cost;
    state.penSlots += 5;
    state.penUpgrades++;
    sfx.buy();
    addFeed(`Pen upgraded to ${state.penSlots} slots!`, 'good');
    save(); updateHUD(); renderShop();
  });
  d.appendChild(b);
  wrapP.appendChild(d);
}
function penUpgradeCost() { return Math.floor(200 * Math.pow(2.2, state.penUpgrades)); }

$('btn-shop').addEventListener('click', openShop);
$('shop-close').addEventListener('click', closeShop);
$('shop').addEventListener('click', e => { if (e.target === $('shop')) closeShop(); });

/* ================= ZONES & GATES ================= */

function zoneAt(z) {
  if (z < PLAZA.zMax) return null;
  for (const zn of ZONES) if (z >= zn.zMin && z <= zn.zMax) return zn;
  return ZONES[ZONES.length - 1];
}

let gateCooldown = 0;
function checkGates() {
  if (gateCooldown > 0) gateCooldown -= 1 / 60;
  for (let i = 0; i < ZONES.length - 1; i++) {
    const bZ = ZONES[i].zMax;
    if (player.position.z > bZ - 0.9 && player.position.z < bZ + 3) {
      const req = ZONES[i + 1].gate;
      if (state.power < req) {
        player.position.z = bZ - 0.9;
        if (gateCooldown <= 0) {
          gateCooldown = 2;
          sfx.gate();
          toast(`🚧 Gate locked!`, `Train at the pull-up bar — need Throw Power ${req}`);
        }
      }
    }
  }
}

/* ================= INPUT ================= */

const keys = {};
let dragging = false, lastMX = 0, lastMY = 0;

addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyB') { $('shop').classList.contains('hidden') ? openShop() : closeShop(); }
  if (e.code === 'Escape') closeShop();
  if (e.code.startsWith('Digit')) {
    const n = parseInt(e.code.slice(5)) - 1;
    if (n >= 0 && n < FOODS.length) selectFood(n);
  }
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });

addEventListener('contextmenu', e => e.preventDefault());

renderer.domElement.addEventListener('mousedown', e => {
  dragging = true; lastMX = e.clientX; lastMY = e.clientY;
  if (e.button === 0 && !runtime.paused) {
    runtime.charging = true;
    runtime.chargeT = 0;
    $('charge-wrap').classList.add('on');
  }
});
addEventListener('mousemove', e => {
  if (!dragging) return;
  camCtl.yaw -= (e.clientX - lastMX) * 0.0055;
  camCtl.pitch = Math.max(-0.05, Math.min(1.1, camCtl.pitch + (e.clientY - lastMY) * 0.0035));
  lastMX = e.clientX; lastMY = e.clientY;
});
addEventListener('mouseup', e => {
  dragging = false;
  if (e.button === 0 && runtime.charging) {
    runtime.charging = false;
    $('charge-wrap').classList.remove('on');
    if (!runtime.paused) throwFood();
  }
});
renderer.domElement.addEventListener('wheel', e => {
  camCtl.dist = Math.max(4, Math.min(20, camCtl.dist + e.deltaY * 0.012));
}, { passive: true });

$('intro-start').addEventListener('click', () => {
  $('intro').classList.add('hidden');
  runtime.paused = false;
  audio();
  toast('🍖 Throw food to attract animals!', 'Hold Left Mouse, release to throw');
});

/* ================= UPDATE: PLAYER ================= */

function updatePlayer(dt) {
  // movement relative to camera
  let mx = 0, mz = 0;
  if (keys.KeyW || keys.ArrowUp) mz += 1;
  if (keys.KeyS || keys.ArrowDown) mz -= 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  const moving = (mx || mz);
  pState.moving = !!moving;

  const speed = 9;
  if (moving) {
    const len = Math.hypot(mx, mz);
    mx /= len; mz /= len;
    const sin = Math.sin(camCtl.yaw), cos = Math.cos(camCtl.yaw);
    const dx = (mz * sin + mx * cos) * speed * dt;
    const dz = (mz * cos - mx * sin) * speed * dt;
    player.position.x = Math.max(-WALL_X, Math.min(WALL_X, player.position.x + dx));
    player.position.z = Math.max(Z_MIN + 1, Math.min(Z_MAX - 1, player.position.z + dz));
    pState.yaw = Math.atan2(dx, dz);
  }
  if (runtime.charging) pState.yaw = camCtl.yaw;

  // smooth rotation
  let cur = player.rotation.y;
  let diff = pState.yaw - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  player.rotation.y = cur + diff * Math.min(1, dt * 12);

  // jump
  if (keys.Space && pState.onGround) { pState.vy = 9.5; pState.onGround = false; blip(260, 0.1, 'triangle', 0.08, 160); }
  if (!pState.onGround) {
    pState.vy -= G * dt;
    player.position.y += pState.vy * dt;
    if (player.position.y <= 0) { player.position.y = 0; pState.vy = 0; pState.onGround = true; }
  }

  // walk animation
  if (pState.moving && pState.onGround) {
    pState.walkT += dt * 11;
    const sw = Math.sin(pState.walkT) * 0.75;
    pParts.legL.rotation.x = sw; pParts.legR.rotation.x = -sw;
    pParts.armL.rotation.x = -sw * 0.8;
    if (pState.throwAnim <= 0) pParts.armR.rotation.x = sw * 0.8;
  } else {
    const rest = Math.sin(performance.now() * 0.002) * 0.04;
    pParts.legL.rotation.x = rest; pParts.legR.rotation.x = -rest;
    if (pState.throwAnim <= 0) { pParts.armL.rotation.x = rest; pParts.armR.rotation.x = -rest; }
  }
  // throw animation
  if (pState.throwAnim > 0) {
    pState.throwAnim -= dt;
    const t = Math.max(0, pState.throwAnim) / 0.35;
    pParts.armR.rotation.x = -2.4 + (1 - t) * 2.4;
  }

  // charging
  if (runtime.charging) {
    runtime.chargeT = Math.min(1, runtime.chargeT + dt / 1.15);
    $('charge-bar').style.width = (runtime.chargeT * 100).toFixed(0) + '%';
    updateTrajectory();
  } else if (trajLine.visible) {
    trajLine.visible = false;
  }

  checkGates();

  // hints
  const dPull = Math.hypot(player.position.x - PULLUP.x, player.position.z - PULLUP.z);
  const dShop = Math.hypot(player.position.x - SHOPSTAND.x, player.position.z - SHOPSTAND.z);
  const hint = $('hint');
  if (dPull < 4) {
    hint.textContent = '💪 Hold E to train (+1 Throw Power per rep)';
    hint.classList.add('on');
    if (keys.KeyE) startTraining();
    else stopTraining();
  } else if (dShop < 5) {
    hint.textContent = '🛒 Press B to open the shop';
    hint.classList.add('on');
    stopTraining();
  } else {
    hint.classList.remove('on');
    stopTraining();
  }
}

/* ================= TRAINING ================= */

function startTraining() {
  if (runtime.training || state.power >= 400) return;
  runtime.training = true;
  runtime.trainT = 0;
  $('train-wrap').classList.add('on');
}
function stopTraining() {
  if (!runtime.training) return;
  runtime.training = false;
  $('train-wrap').classList.remove('on');
}
function updateTraining(dt) {
  if (!runtime.training) return;
  runtime.trainT += dt / 0.55;
  $('train-bar').style.width = Math.min(100, runtime.trainT * 100) + '%';
  // little pull-up bounce
  const b = Math.abs(Math.sin(runtime.trainT * Math.PI)) * 0.5;
  player.position.y = b * 0.5;
  pParts.armL.rotation.x = pParts.armR.rotation.x = -2.6;
  pParts.legL.rotation.x = pParts.legR.rotation.x = 0.3;
  if (runtime.trainT >= 1) {
    runtime.trainT = 0;
    state.power++;
    sfx.train();
    floatLabel(player.position.clone().add(new THREE.Vector3(0, 3.5, 0)), `💪 +1 Power (${state.power})`, '#7cff6b');
    if (state.power === ZONES[1].gate) toast('💪 Throw Power 20!', 'You can pass the forest gate now');
    if (state.power === ZONES[2].gate) toast('💪 Throw Power 50!', 'The savanna gate is open');
    if (state.power === ZONES[3].gate) toast('💪 Throw Power 100!', 'The frost gate is open');
    if (state.power === ZONES[4].gate) toast('💪 Throw Power 200!', 'The volcano gate is open');
    updateHUD();
    if (state.power >= 400) stopTraining();
  }
}

/* ================= UPDATE: FOOD & ATTRACTION ================= */

function updateFoods(dt) {
  for (let i = runtime.foods.length - 1; i >= 0; i--) {
    const f = runtime.foods[i];
    if (!f.landed) {
      f.vel.y -= G * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += dt * 7;
      f.mesh.rotation.z += dt * 3;
      if (f.mesh.position.y <= 0.25) {
        f.mesh.position.y = 0.25;
        f.landed = true;
        f.life = 16;
        spawnRing(f.mesh.position, f.type.color);
        sfx.land();
      }
      // flew out of world
      if (f.mesh.position.z > Z_MAX + 10 || Math.abs(f.mesh.position.x) > WALL_X + 5) {
        scene.remove(f.mesh); runtime.foods.splice(i, 1); continue;
      }
    } else {
      f.life -= dt;
      attractAnimals(f);
      if (f.life <= 0 || f.claim) {
        if (f.claim) { /* eaten via animal */ }
        scene.remove(f.mesh);
        runtime.foods.splice(i, 1);
      }
    }
  }
}

function attractAnimals(f) {
  const radius = 12 + f.type.tier * 6;
  for (const a of runtime.animals) {
    if (a.state !== 'wander') continue;
    if (a.def.tier > f.type.tier) continue; // needs better food
    const d = a.mesh.position.distanceTo(f.mesh.position);
    if (d < radius) {
      a.state = 'attracted';
      a.food = f;
    }
  }
}

/* ================= UPDATE: ANIMALS ================= */

function updateAnimals(dt) {
  for (const a of runtime.animals) {
    const m = a.mesh;
    // face target dir smoothly
    const faceTo = (tx, tz, sp = 8) => {
      const want = Math.atan2(tx - m.position.x, tz - m.position.z);
      let diff = want - m.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.rotation.y += diff * Math.min(1, dt * sp);
    };
    const moveToward = (tx, tz, sp) => {
      const dx = tx - m.position.x, dz = tz - m.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const st = Math.min(sp * dt, d);
        m.position.x += (dx / d) * st;
        m.position.z += (dz / d) * st;
        faceTo(tx, tz);
      }
      return d;
    };

    let moving = false;

    if (a.state === 'wander') {
      a.wanderT -= dt;
      if (!a.dest || a.wanderT <= 0) {
        a.wanderT = rnd(2.5, 6);
        const z = ZONES[a.zoneIndex - 1];
        a.dest = new THREE.Vector3(rnd(-32, 32), 0, rnd(z.zMin + 4, z.zMax - 4));
      }
      const d = moveToward(a.dest.x, a.dest.z, a.speed * 0.5);
      moving = d > 0.6;
    }
    else if (a.state === 'attracted') {
      if (!a.food || runtime.foods.indexOf(a.food) < 0) { a.state = 'wander'; a.food = null; }
      else {
        const d = moveToward(a.food.mesh.position.x, a.food.mesh.position.z, a.speed);
        moving = true;
        if (d < 1.1) {
          if (!a.food.claim) {
            a.food.claim = a;
            a.food.life = 0; // remove food
            a.state = 'eating';
            a.eatT = 1.4;
            a.food = null;
            sfx.eat();
            // others nearby lose interest
            runtime.animals.forEach(o => { if (o.food === null && o.state === 'attracted') o.state = 'wander'; });
          } else {
            a.state = 'waiting';
            a.waitT = 2.5;
          }
        }
      }
    }
    else if (a.state === 'eating') {
      a.eatT -= dt;
      m.position.y = Math.abs(Math.sin(a.eatT * 12)) * 0.08;
      if (a.eatT <= 0) {
        m.position.y = 0;
        collectAnimal(a);
      }
    }
    else if (a.state === 'waiting') {
      a.waitT -= dt;
      if (a.waitT <= 0) a.state = 'wander';
    }
    else if (a.state === 'collected') {
      const target = a.penSpot;
      const dH = Math.hypot(target.x - m.position.x, target.z - m.position.z);
      // run faster when far from the pen (long trip from later zones)
      const spd = a.speed * (dH > 60 ? 5 : 1.6);
      const d = moveToward(target.x, target.z, spd);
      moving = d > 0.5;
      if (d <= 0.5) {
        a.state = 'penned';
        a.wanderT = 0;
        addFeed(`${a.def.emoji} ${a.golden ? '✨Golden ' : ''}${a.def.name} joined your pen! (+${fmt(a.income)}/s)`, a.golden ? 'gold' : 'good');
      }
    }
    else if (a.state === 'penned') {
      a.wanderT -= dt;
      if (!a.dest || a.wanderT <= 0) {
        a.wanderT = rnd(3, 7);
        const ang = Math.random() * Math.PI * 2, r = Math.random() * (PEN_RADIUS - 2.5);
        a.dest = new THREE.Vector3(PEN_CENTER.x + Math.cos(ang) * r, 0, PEN_CENTER.z + Math.sin(ang) * r);
      }
      const d = moveToward(a.dest.x, a.dest.z, a.speed * 0.28);
      moving = d > 0.4;
    }

    // walk bob + legs
    if (moving) {
      a.anim.walkT += dt * a.speed * 3.4;
      const sw = Math.sin(a.anim.walkT) * 0.5;
      a.anim.legs.forEach((l, li) => { l.rotation.x = (li % 2 === 0 ? sw : -sw); });
      if (a.anim.wings) a.anim.wings.forEach(w => { w.rotation.z = (w.userData.flap) * Math.abs(Math.sin(a.anim.walkT * 2)) * 0.6; });
      m.position.y = Math.abs(Math.sin(a.anim.walkT)) * 0.06 * a.def.s;
    } else if (a.state !== 'eating') {
      a.anim.legs.forEach(l => { l.rotation.x *= 0.85; });
      m.position.y = Math.abs(Math.sin(performance.now() * 0.002 + a.anim.walkT)) * 0.02;
    }
  }
}

function collectAnimal(a) {
  state.money += a.bonus;
  floatLabel(a.mesh.position.clone().add(new THREE.Vector3(0, 2, 0)), `+${fmt(a.bonus)}`, a.golden ? '#ffd700' : '#7cff6b');
  sfx.collect(a.def.tier);
  if (penCount() < state.penSlots) {
    a.state = 'collected';
    const ang = Math.random() * Math.PI * 2, r = Math.random() * (PEN_RADIUS - 2.5);
    a.penSpot = new THREE.Vector3(PEN_CENTER.x + Math.cos(ang) * r, 0, PEN_CENTER.z + Math.sin(ang) * r);
    spawnRing(a.mesh.position, a.golden ? 0xffd700 : 0x6bff8f);
    if (a.golden) toast('✨ GOLDEN animal!', `${a.golden ? '' : ''}${a.def.name} pays 5× more!`);
  } else {
    addFeed(`🏠 Pen full! Sold ${a.def.emoji} ${a.def.name} for ${fmt(a.bonus)}`, 'bad');
    removeAnimal(a);
  }
  updateHUD();
}

/* ================= SPAWNING ================= */

let spawnTimer = 0;
function updateSpawning(dt) {
  spawnTimer -= dt;
  if (spawnTimer > 0) return;
  spawnTimer = 2.2;
  // wandering counts per zone
  const counts = {};
  runtime.animals.forEach(a => {
    if (a.state === 'wander' || a.state === 'attracted' || a.state === 'waiting') {
      counts[a.zoneIndex] = (counts[a.zoneIndex] || 0) + 1;
    }
  });
  // zones the player can reach (unlocked by power) get spawns
  for (let zi = 1; zi <= ZONES.length; zi++) {
    const req = ZONES[zi - 1].gate || 0; // this zone's own gate requirement
    if (state.power < req) continue;
    const cap = ZONE_CAP + (zi === 1 ? 2 : 0);
    if ((counts[zi] || 0) < cap) {
      const list = ANIMALS[zi - 1];
      spawnAnimal(list[Math.floor(Math.random() * list.length)], zi);
      return; // one per tick
    }
  }
}

/* ================= CAMERA ================= */

function updateCamera(dt) {
  const target = new THREE.Vector3(player.position.x, player.position.y + 3.4, player.position.z);
  const cp = new THREE.Vector3(
    target.x - Math.sin(camCtl.yaw) * Math.cos(camCtl.pitch) * camCtl.dist,
    target.y + Math.sin(camCtl.pitch) * camCtl.dist,
    target.z - Math.cos(camCtl.yaw) * Math.cos(camCtl.pitch) * camCtl.dist
  );
  cp.y = Math.max(0.6, cp.y);
  camera.position.lerp(cp, Math.min(1, dt * 14));
  camera.lookAt(target);

  // sun follows player for shadows
  sun.position.set(player.position.x + 30, 60, player.position.z + 20);
  sun.target.position.copy(player.position);
}

/* ================= ZONE ATMOSPHERE ================= */

const curSky = new THREE.Color(ZONES[0].sky), curFog = new THREE.Color(ZONES[0].fog);
function updateAtmosphere(dt) {
  const zn = zoneAt(player.position.z);
  const skyT = zn ? zn.sky : 0x87c5f5;
  const fogT = zn ? zn.fog : 0xbfe6ff;
  curSky.lerp(new THREE.Color(skyT), dt * 1.5);
  curFog.lerp(new THREE.Color(fogT), dt * 1.5);
  scene.background = curSky;
  scene.fog.color = curFog;
}

/* ================= INCOME TICK ================= */

function updateIncome() {
  const now = performance.now();
  if (now - runtime.lastIncomeTick < 1000) return;
  runtime.lastIncomeTick = now;
  let inc = 0;
  runtime.animals.forEach(a => { if (a.state === 'penned') inc += a.income; });
  if (inc > 0) {
    state.money += inc;
    updateHUD();
  }
}

/* ================= MAIN LOOP ================= */

load();
updateHUD();
buildHotbar();

let lastT = performance.now();
function tick(dt) {
  if (!runtime.paused) {
    updatePlayer(dt);
    updateTraining(dt);
    updateFoods(dt);
    updateAnimals(dt);
    updateSpawning(dt);
    updateRings(dt);
    updateIncome();
  }
  updateCamera(dt);
  updateAtmosphere(dt);

  // zone toast
  const zi = ZONES.findIndex(z => player.position.z >= z.zMin && player.position.z <= z.zMax);
  if (zi >= 0 && !state.seenZones.has(zi)) {
    state.seenZones.add(zi);
    const animalNames = ANIMALS[zi].map(a => a.emoji).join(' ');
    toast(`🌍 ${ZONES[zi].name}!`, `New animals: ${animalNames}`);
    save();
  }
}
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  let dt = (now - lastT) / 1000;
  lastT = now;
  dt = Math.min(dt, 0.05);
  tick(dt);
  renderer.render(scene, camera);
}
loop();

// keeps simulation alive when RAF is throttled or the window is occluded
setInterval(() => {
  if (document.hidden || performance.now() - lastT > 250) {
    const now = performance.now();
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    tick(dt);
  }
}, 50);

// debug/testing hook
window.__tfa = { state, runtime, player, camCtl, ZONES, penCount, keys };

// autosave
setInterval(save, 4000);
addEventListener('beforeunload', save);

})();
