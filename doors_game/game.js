/* =========================================================================
   THE HALLWAYS — a first-person "doors" horror game
   Procedural rooms · numbered doors · closets · RUSH entity
   ========================================================================= */
import * as THREE from 'three';

/* ---------------- DOM ---------------- */
const canvas = document.getElementById('game');
const ui = {
  menu: document.getElementById('menu'),
  play: document.getElementById('playBtn'),
  hud: document.getElementById('hud'),
  door: document.getElementById('doorLabel'),
  prompt: document.getElementById('prompt'),
  hint: document.getElementById('hint'),
  death: document.getElementById('death'),
  deathCause: document.getElementById('deathCause'),
  deathDoor: document.getElementById('deathDoor'),
  restart: document.getElementById('restartBtn'),
  win: document.getElementById('win'),
  winDoor: document.getElementById('winDoor'),
  winRestart: document.getElementById('winRestartBtn'),
  pause: document.getElementById('pause'),
  danger: document.getElementById('danger'),
  hideOv: document.getElementById('hideOverlay'),
  flash: document.getElementById('flash'),
};

/* ---------------- constants ---------------- */
const WALL_T = 0.3;          // wall thickness
const ROOM_H = 3.4;          // room height
const DW = 1.8;              // doorway width
const DH = 2.45;             // doorway height
const MAXI = 50;             // final room index — entering it means all 50 doors are open
const DIRS = { N:{x:0,z:-1}, S:{x:0,z:1}, E:{x:1,z:0}, W:{x:-1,z:0} };
const OPP  = { N:'S', S:'N', E:'W', W:'E' };
const rnd  = (a,b)=>a+Math.random()*(b-a);
const pick = a=>a[Math.floor(Math.random()*a.length)];
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------------- renderer / scene ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.Fog(0x000000, 2, 24);

const camera = new THREE.PerspectiveCamera(74, innerWidth/innerHeight, 0.05, 60);
camera.rotation.order = 'YXZ';
scene.add(camera);

addEventListener('resize', ()=>{
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.AmbientLight(0x3a4152, 0.28));

/* flashlight */
const flashlight = new THREE.SpotLight(0xffe6b3, 2.6, 22, Math.PI/5.5, 0.45, 1.2);
flashlight.position.set(0.18, -0.12, 0);
camera.add(flashlight);
const flashTarget = new THREE.Object3D();
flashTarget.position.set(0, 0, -1);
camera.add(flashTarget);
flashlight.target = flashTarget;
let flashOn = true;

/* ---------------- materials ---------------- */
const lam = (c)=>new THREE.MeshLambertMaterial({ color:c });
const M = {
  floorA: lam(0x6b5842), floorB: lam(0x5a4a38),
  wallA:  lam(0x8a7a66), wallB:  lam(0x7d6d5c),
  wallDark: lam(0x4a4038),
  ceil:   lam(0x39332b),
  wood:   lam(0x6e4a26),
  woodDark: new THREE.MeshLambertMaterial({ color:0x3c2a16, side:THREE.DoubleSide }),
  crate:  lam(0x7a5c30),
  metal:  lam(0x555a5e),
  metalB: new THREE.MeshLambertMaterial({ color:0xb8a468 }),
  door:   lam(0x6e4a26),
};
const GEO = {
  bulb: new THREE.SphereGeometry(0.09, 10, 8),
  knob: new THREE.SphereGeometry(0.05, 8, 6),
};

/* ---------------- audio ---------------- */
let AC = null, master, rumbleG, noiseBuf, rumbleTarget = 0;
function initAudio(){
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.7; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate*2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    // room-tone ambience
    const amb = AC.createBufferSource(); amb.buffer = noiseBuf; amb.loop = true;
    const af = AC.createBiquadFilter(); af.type='lowpass'; af.frequency.value = 130;
    const ag = AC.createGain(); ag.gain.value = 0.045;
    amb.connect(af); af.connect(ag); ag.connect(master); amb.start();
    // rush rumble (gain driven per-frame)
    const rs = AC.createBufferSource(); rs.buffer = noiseBuf; rs.loop = true; rs.playbackRate.value = 0.6;
    const rf = AC.createBiquadFilter(); rf.type='lowpass'; rf.frequency.value = 80;
    rumbleG = AC.createGain(); rumbleG.gain.value = 0;
    rs.connect(rf); rf.connect(rumbleG); rumbleG.connect(master); rs.start();
  } catch(e){ AC = null; }
}
function tone(freq, endFreq, dur, type, vol){
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, AC.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq), AC.currentTime+dur);
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime+dur);
  o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime+dur+0.05);
}
function noiseHit(dur, freq, vol){
  if (!AC) return;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type='bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
  const g = AC.createGain();
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime+dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(); s.stop(AC.currentTime+dur+0.05);
}
const sfxClick  = ()=> noiseHit(0.035, 2400, 0.25);
const sfxCreak  = ()=>{ tone(120, 65, 0.7, 'sawtooth', 0.07); noiseHit(0.5, 500, 0.05); };
const sfxHeart  = ()=>{ tone(58, 40, 0.16, 'sine', 0.55); setTimeout(()=>tone(52,36,0.14,'sine',0.4), 140); };
const sfxSlam   = (v=0.4)=>{ tone(90, 35, 0.18, 'sine', v); noiseHit(0.12, 300, v*0.5); };
const sfxScream = ()=>{ tone(900, 90, 0.9, 'sawtooth', 0.35); noiseHit(0.9, 800, 0.4); };

/* ---------------- geometry helpers ---------------- */
function addBox(group, mat, x, y, z, sx, sy, sz){
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
function wallSeg(group, colliders, mat, cx, cy, cz, sx, sy, sz){
  addBox(group, mat, cx, cy, cz, sx, sy, sz);
  colliders.push({ minX:cx-sx/2, maxX:cx+sx/2, minY:cy-sy/2, maxY:cy+sy/2, minZ:cz-sz/2, maxZ:cz+sz/2 });
}
function buildWall(room, side, holes){
  const g = room.group, cols = room.colliders, mat = room.wallMat;
  let axis, at, from, to;
  if (side==='N'){ axis='x'; at=room.cz-room.d/2; from=room.cx-room.w/2; to=room.cx+room.w/2; }
  else if (side==='S'){ axis='x'; at=room.cz+room.d/2; from=room.cx-room.w/2; to=room.cx+room.w/2; }
  else if (side==='W'){ axis='z'; at=room.cx-room.w/2; from=room.cz-room.d/2; to=room.cz+room.d/2; }
  else { axis='z'; at=room.cx+room.w/2; from=room.cz-room.d/2; to=room.cz+room.d/2; }
  const sorted = [...holes].sort((a,b)=>a.pos-b.pos);
  const segs = [];
  let cur = from;
  for (const h of sorted){
    const l = h.pos-h.w/2, r = h.pos+h.w/2;
    if (l > cur+0.02) segs.push({ a:cur, b:l, y0:0, y1:ROOM_H });
    segs.push({ a:Math.max(l,cur), b:r, y0:DH, y1:ROOM_H });
    cur = r;
  }
  if (cur < to-0.02) segs.push({ a:cur, b:to, y0:0, y1:ROOM_H });
  for (const s of segs){
    const len = s.b-s.a, hy = s.y1-s.y0;
    if (len<=0.02 || hy<=0.02) continue;
    if (axis==='x') wallSeg(g, cols, mat, s.a+len/2, s.y0+hy/2, at, len, hy, WALL_T);
    else            wallSeg(g, cols, mat, at, s.y0+hy/2, s.a+len/2, WALL_T, hy, len);
  }
}

/* number plates above doors */
const numTexCache = new Map();
function numberTexture(n){
  if (numTexCache.has(n)) return numTexCache.get(n);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241b12'; ctx.fillRect(0,0,256,256);
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 10; ctx.strokeRect(14,14,228,228);
  ctx.fillStyle = '#d9b36a';
  ctx.font = 'bold 140px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 128, 138);
  const t = new THREE.CanvasTexture(c);
  numTexCache.set(n, t);
  return t;
}

/* ---------------- game state ---------------- */
const G = {
  started:false, dead:false, won:false,
  rooms:[], cur:0, time:0,
  nextRushAt:null, rush:null, nextBeat:0,
  seek:null, seekEndRoom:0,
  shake:0, act:null,
};
const player = { x:0, z:0, yaw:0, pitch:0, crouch:false, hidden:null, hideReturn:null, eye:1.68, bob:0, bobAmp:0 };
const keys = new Set();

/* ---------------- room generation ---------------- */
function generateRoom(index, prev){
  let entryDir = null, entryWallSide = null;
  let cx = 0, cz = 0, w = 10, d = 10;
  if (prev){
    entryDir = prev.exit.dir;
    entryWallSide = OPP[entryDir];
    const T = DIRS[entryDir];
    const axisZ = T.z !== 0;
    for (let a=0; a<14; a++){
      w = Math.max(6, rnd(7,14) - a*0.6);
      d = Math.max(6, rnd(7,14) - a*0.6);
      if (axisZ){ cx = prev.exit.x; cz = prev.exit.z + T.z*(0.85 + d/2); }
      else      { cx = prev.exit.x + T.x*(0.85 + w/2); cz = prev.exit.z; }
      const r = { minX:cx-w/2-0.9, maxX:cx+w/2+0.9, minZ:cz-d/2-0.9, maxZ:cz+d/2+0.9 };
      let bad = false;
      for (const o of G.rooms){
        if (!(r.maxX<o.rect.minX || r.minX>o.rect.maxX || r.maxZ<o.rect.minZ || r.minZ>o.rect.maxZ)){ bad = true; break; }
      }
      if (!bad) break;
    }
  } else {
    w = rnd(9,12); d = rnd(9,12);
  }

  const sides = ['N','S','E','W'].filter(s=>s!==entryWallSide);
  const exitSide = pick(sides);
  let exit;
  if (exitSide==='N' || exitSide==='S'){
    exit = { dir:exitSide, x:cx+rnd(-(w/2-1.7), w/2-1.7), z:cz+(exitSide==='S'? d/2 : -d/2) };
  } else {
    exit = { dir:exitSide, x:cx+(exitSide==='E'? w/2 : -w/2), z:cz+rnd(-(d/2-1.7), d/2-1.7) };
  }

  const room = {
    index, cx, cz, w, d, exit, entryDir,
    rect:{ minX:cx-w/2, maxX:cx+w/2, minZ:cz-d/2, maxZ:cz+d/2 },
    group:new THREE.Group(), colliders:[], closets:[], lightObjs:[],
    holes:{}, furn:[],
    dark: index>=5 && Math.random()<0.18,
    nextBuilt:false, broken:false, flickerUntil:0, nextClick:0,
  };
  room.wallMat = room.dark ? M.wallDark : (index%2 ? M.wallB : M.wallA);
  scene.add(room.group);
  G.rooms.push(room);

  buildRoomInterior(room);
  buildExitDoor(room);
  return room;
}

function buildRoomInterior(room){
  const { cx, cz, w, d, index } = room;
  addBox(room.group, index%2 ? M.floorB : M.floorA, cx, -0.11, cz, w+1.4, 0.2, d+1.4);
  addBox(room.group, M.ceil, cx, ROOM_H+0.11, cz, w+1.4, 0.2, d+1.4);

  const axisOf = s => (s==='N'||s==='S') ? 'x' : 'z';
  const holesFor = s => {
    const hs = [];
    if (room.entryDir && OPP[room.entryDir]===s)
      hs.push({ pos: axisOf(s)==='x'? cx : cz, w:DW, top:DH });
    if (room.exit.dir===s && room.index < MAXI)
      hs.push({ pos: axisOf(s)==='x'? room.exit.x : room.exit.z, w:DW, top:DH });
    return hs;
  };
  for (const s of ['N','S','E','W']){
    room.holes[s] = holesFor(s);
    buildWall(room, s, room.holes[s]);
  }

  /* ceiling lights */
  room.bulbMat = new THREE.MeshBasicMaterial({ color: room.dark ? 0x1a1712 : 0xffe6b0 });
  const big = w*d > 95;
  const n = big ? 3 : 2;
  const alongX = w >= d;
  for (let i=0; i<n; i++){
    const f = (i+1)/(n+1);
    const px = alongX ? cx-w/2+f*w : cx;
    const pz = alongX ? cz : cz-d/2+f*d;
    addBox(room.group, M.metal, px, ROOM_H-0.08, pz, 0.55, 0.1, 0.55);
    const bulb = new THREE.Mesh(GEO.bulb, room.bulbMat);
    bulb.position.set(px, ROOM_H-0.26, pz);
    room.group.add(bulb);
    if (!room.dark){
      const li = new THREE.PointLight(0xffdca8, 1.05, 13, 1.6);
      li.position.set(px, ROOM_H-0.55, pz);
      room.group.add(li);
      room.lightObjs.push({ light:li, base:1.05 });
    }
  }

  /* closets (hiding spots) */
  const cCount = Math.random()<0.85 ? (Math.random()<0.35?2:1) : 0;
  for (let i=0; i<cCount; i++){
    for (let t=0; t<14; t++){
      const s = pick(['N','S','E','W']);
      const alongWall = (s==='N'||s==='S');
      const span = alongWall ? room.w : room.d;
      const off = rnd(-span/2+1.3, span/2-1.3);
      let x, z, fx, fz;
      if (alongWall){ x = cx+off; z = s==='N'? cz-d/2+0.62 : cz+d/2-0.62; fx = 0; fz = s==='N'? 1 : -1; }
      else          { z = cz+off; x = s==='W'? cx-w/2+0.62 : cx+w/2-0.62; fx = s==='W'? 1 : -1; fz = 0; }
      let ok = true;
      for (const h of room.holes[s]) if (Math.abs((alongWall?x:z) - h.pos) < 2.1) ok = false;
      for (const c of room.closets) if (Math.hypot(c.x-x, c.z-z) < 2.3) ok = false;
      if (!ok) continue;
      buildCloset(room, x, z, fx, fz);
      break;
    }
  }

  /* furniture */
  const items = 1 + Math.floor(Math.random()*3);
  for (let i=0; i<items; i++){
    for (let t=0; t<10; t++){
      const x = cx + rnd(-w/2+1.7, w/2-1.7);
      const z = cz + rnd(-d/2+1.7, d/2-1.7);
      let ok = true;
      for (const c of room.closets) if (Math.hypot(c.x-x, c.z-z) < 2.2) ok = false;
      for (const f of room.furn)   if (Math.hypot(f.x-x, f.z-z) < 2.0) ok = false;
      for (const s of ['N','S','E','W']) for (const h of room.holes[s]){
        const hx = (s==='N'||s==='S') ? cx*0 + h.pos : cx + (s==='E'? w/2 : -w/2);
        const hz = (s==='N'||s==='S') ? cz + (s==='S'? d/2 : -d/2) : h.pos;
        if (Math.hypot(hx-x, hz-z) < 2.4) ok = false;
      }
      if (!ok) continue;
      const type = pick(['table','crate','barrel']);
      if (type==='table'){
        const g = new THREE.Group();
        addBox(g, M.wood, 0, 0.75, 0, 1.5, 0.1, 0.9);
        for (const [lx,lz] of [[-0.65,-0.35],[0.65,-0.35],[-0.65,0.35],[0.65,0.35]])
          addBox(g, M.woodDark, lx, 0.375, lz, 0.09, 0.75, 0.09);
        g.position.set(x, 0, z);
        g.rotation.y = rnd(0, Math.PI);
        room.group.add(g);
        room.colliders.push({ minX:x-0.8, maxX:x+0.8, minY:0, maxY:0.85, minZ:z-0.5, maxZ:z+0.5 });
      } else if (type==='crate'){
        addBox(room.group, M.crate, x, 0.45, z, 0.95, 0.9, 0.95).rotation.y = rnd(0, Math.PI);
        room.colliders.push({ minX:x-0.55, maxX:x+0.55, minY:0, maxY:0.95, minZ:z-0.55, maxZ:z+0.55 });
      } else {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 12), M.metal);
        b.position.set(x, 0.5, z); room.group.add(b);
        room.colliders.push({ minX:x-0.38, maxX:x+0.38, minY:0, maxY:1.0, minZ:z-0.38, maxZ:z+0.38 });
      }
      room.furn.push({ x, z });
      break;
    }
  }

  /* paintings */
  const pCount = Math.floor(Math.random()*3);
  for (let i=0; i<pCount; i++){
    const s = pick(['N','S','E','W']);
    const alongWall = (s==='N'||s==='S');
    const span = alongWall ? room.w : room.d;
    const off = rnd(-span/2+1.4, span/2-1.4);
    let bad = false;
    for (const h of room.holes[s]) if (Math.abs(off-h.pos) < 1.6) bad = true;
    if (bad) continue;
    const mat = lam(pick([0x2c2620, 0x33241c, 0x1f2a26, 0x2e1e28]));
    if (alongWall) addBox(room.group, mat, cx+off, 1.8, s==='N'? cz-d/2+0.19 : cz+d/2-0.19, 1.1, 0.8, 0.06);
    else           addBox(room.group, mat, s==='W'? cx-w/2+0.19 : cx+w/2-0.19, 1.8, cz+off, 0.06, 0.8, 1.1);
  }
}

function buildCloset(room, x, z, fx, fz){
  const g = new THREE.Group();
  addBox(g, M.woodDark, 0, 1.125, 0, 1.25, 2.25, 0.8);
  addBox(g, M.wood, -0.315, 1.02, 0.415, 0.56, 1.95, 0.05);
  addBox(g, M.wood,  0.315, 1.02, 0.415, 0.56, 1.95, 0.05);
  addBox(g, M.metalB, -0.05, 1.02, 0.46, 0.03, 0.16, 0.03);
  addBox(g, M.metalB,  0.05, 1.02, 0.46, 0.03, 0.16, 0.03);
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(fx, fz);
  room.group.add(g);
  const sx = fx!==0 ? 0.8 : 1.25;
  const sz = fx!==0 ? 1.25 : 0.8;
  room.colliders.push({ minX:x-sx/2, maxX:x+sx/2, minY:0, maxY:2.25, minZ:z-sz/2, maxZ:z+sz/2 });
  room.closets.push({ x, z, fx, fz, front:{ x:x+fx*0.75, z:z+fz*0.75 } });
}

function buildExitDoor(room){
  /* the final room is a dead end — no door out of it */
  if (room.index >= MAXI) return;
  const e = room.exit, T = DIRS[e.dir], axisZ = T.z !== 0;
  const pivot = new THREE.Group();
  const pw = DW-0.12, ph = DH-0.06;
  let col, sign;
  if (axisZ){
    pivot.position.set(e.x-DW/2+0.06, 0, e.z);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.09), M.door);
    panel.position.set(pw/2, ph/2, 0);
    pivot.add(panel);
    const knob = new THREE.Mesh(GEO.knob, M.metalB);
    knob.position.set(pw-0.14, 1.02, 0.09);
    pivot.add(knob);
    col = { minX:e.x-DW/2, maxX:e.x+DW/2, minZ:e.z-0.07, maxZ:e.z+0.07, minY:0, maxY:DH };
    sign = -T.z;
  } else {
    pivot.position.set(e.x, 0, e.z-DW/2+0.06);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.09, ph, pw), M.door);
    panel.position.set(0, ph/2, pw/2);
    pivot.add(panel);
    const knob = new THREE.Mesh(GEO.knob, M.metalB);
    knob.position.set(0.09, 1.02, pw-0.14);
    pivot.add(knob);
    col = { minX:e.x-0.07, maxX:e.x+0.07, minZ:e.z-DW/2, maxZ:e.z+DW/2, minY:0, maxY:DH };
    sign = T.x;
  }
  room.group.add(pivot);
  room.colliders.push(col);

  const num = room.index + 1;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.8),
    new THREE.MeshBasicMaterial({ map:numberTexture(num) })
  );
  plate.position.set(e.x - T.x*0.27, DH+0.52, e.z - T.z*0.27);
  plate.rotation.y = axisZ ? (T.z>0 ? Math.PI : 0) : (T.x>0 ? -Math.PI/2 : Math.PI/2);
  room.group.add(plate);

  const gl = new THREE.PointLight(0x3a66ff, 0.55, 5, 2);
  gl.position.set(e.x - T.x*0.9, 2.2, e.z - T.z*0.9);
  room.group.add(gl);

  room.exitDoor = { room, pivot, pos:{ x:e.x, z:e.z }, num, open:false, opening:false, col, sign, rot:0 };
}

function buildTunnel(prev, next){
  const e = prev.exit, T = DIRS[e.dir], axisZ = T.z !== 0;
  const g = next.group, cols = next.colliders;
  const inner = DW/2 + 0.16;
  const mid = 0.4;              // center along travel axis (relative to exit wall plane)
  const len = 1.24;
  if (axisZ){
    wallSeg(g, cols, M.woodDark, e.x+inner, DH/2, e.z+T.z*mid, 0.3, DH, len);
    wallSeg(g, cols, M.woodDark, e.x-inner, DH/2, e.z+T.z*mid, 0.3, DH, len);
    wallSeg(g, cols, M.woodDark, e.x, (DH+ROOM_H)/2, e.z+T.z*mid, inner*2+0.3, ROOM_H-DH, len);
  } else {
    wallSeg(g, cols, M.woodDark, e.x+T.x*mid, DH/2, e.z+inner, len, DH, 0.3);
    wallSeg(g, cols, M.woodDark, e.x+T.x*mid, DH/2, e.z-inner, len, DH, 0.3);
    wallSeg(g, cols, M.woodDark, e.x+T.x*mid, (DH+ROOM_H)/2, e.z, len, ROOM_H-DH, inner*2+0.3);
  }
}

function generateNextRoom(prev){
  if (prev.nextBuilt || prev.index+1 > MAXI) return;
  prev.nextBuilt = true;
  const room = generateRoom(prev.index+1, prev);
  buildTunnel(prev, room);
}

/* ---------------- room bookkeeping ---------------- */
function roomAt(x, z){
  for (let i=G.rooms.length-1; i>=0; i--){
    const r = G.rooms[i];
    if (x>r.rect.minX-0.4 && x<r.rect.maxX+0.4 && z>r.rect.minZ-0.4 && z<r.rect.maxZ+0.4) return i;
  }
  return G.cur;
}
function disposeGroup(g){
  scene.remove(g);
  g.traverse(o=>{ if (o.geometry) o.geometry.dispose(); });
}
function cleanupRooms(){
  for (const r of G.rooms){
    if (r.group && r.index < G.cur-2){
      disposeGroup(r.group);
      r.group = null; r.colliders = []; r.closets = []; r.lightObjs = [];
    }
  }
}
function onEnterRoom(idx){
  if (idx === G.cur) return;
  G.cur = idx;
  ui.door.textContent = 'DOOR ' + Math.min(idx+1, 50) + ' / 50';
  generateNextRoom(G.rooms[idx]);
  cleanupRooms();
  if (idx>=3 && idx<47 && G.nextRushAt===null) G.nextRushAt = G.time + rnd(10, 20);
  if (idx===30 && !G.seek && !G.rush) startSeek();
  if (idx >= MAXI) win();}

/* ---------------- RUSH ---------------- */
function startRushWarning(){
  G.rush = { phase:'warn', t:0 };
  for (let i=Math.max(0, G.cur-4); i<=G.cur; i++) G.rooms[i].flickerUntil = G.time + 2.3;
  showToast('The lights... HIDE!', 2400);
}
function makeRushMesh(){
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color:0x14101c, emissive:0x0a0612 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), mat));
  for (let i=0; i<9; i++){
    const s = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.25,0.6), 8, 6), mat);
    const a = rnd(0, Math.PI*2);
    s.userData.off = { x:Math.cos(a)*rnd(0.7,1.5), y:rnd(-0.7,0.9), z:Math.sin(a)*rnd(0.7,1.5), p:rnd(0,6) };
    g.add(s);
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color:0xe8e2ff });
  for (const ex of [-0.26, 0.26]){
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), eyeMat);
    eye.position.set(ex, 0.25, 1.0);
    g.add(eye);
  }
  const l = new THREE.PointLight(0x7744ff, 1.3, 9, 1.8);
  g.add(l);
  return g;
}
function spawnRush(){
  const startIdx = Math.max(0, G.cur-5);
  const pts = [];
  for (let i=startIdx; i<=G.cur; i++){
    const r = G.rooms[i];
    pts.push({ x:r.cx, z:r.cz });
    pts.push({ x:r.exit.x, z:r.exit.z });
  }
  const rEnd = G.rooms[G.cur], T = DIRS[rEnd.exit.dir];
  pts.push({ x:rEnd.exit.x+T.x*6, z:rEnd.exit.z+T.z*6 });
  const lens = [0]; let total = 0;
  for (let i=1; i<pts.length; i++){
    total += Math.hypot(pts[i].x-pts[i-1].x, pts[i].z-pts[i-1].z);
    lens.push(total);
  }
  const mesh = makeRushMesh();
  mesh.position.set(pts[0].x, 1.5, pts[0].z);
  scene.add(mesh);
  Object.assign(G.rush, { phase:'go', pts, lens, total, dist:0, mesh, lastRoom:-1 });
}
function endRush(){
  const R = G.rush;
  if (R.mesh){
    R.mesh.traverse(o=>{ if (o.geometry) o.geometry.dispose(); });
    scene.remove(R.mesh);
  }
  G.rush = null;
  rumbleTarget = 0;
  G.nextRushAt = G.time + rnd(26, 46);
}
function updateRush(dt){
  if (!G.rush){
    if (!G.seek && G.nextRushAt!==null && G.time>=G.nextRushAt && G.cur>=3 && G.cur<47 && !G.dead && !G.won)
      startRushWarning();
    return;
  }
  const R = G.rush;
  if (R.phase==='warn'){
    R.t += dt;
    if (G.time > G.nextBeat){ sfxHeart(); G.nextBeat = G.time + 0.5; }
    if (R.t > 2.3) spawnRush();
    return;
  }
  R.dist += 13.5*dt;
  if (R.dist >= R.total){ endRush(); return; }
  let i = 1;
  while (R.lens[i] < R.dist) i++;
  const t = (R.dist - R.lens[i-1]) / (R.lens[i] - R.lens[i-1]);
  const a = R.pts[i-1], b = R.pts[i];
  const x = a.x + (b.x-a.x)*t, z = a.z + (b.z-a.z)*t;
  R.mesh.position.set(x, 1.5 + Math.sin(G.time*9)*0.15, z);
  R.mesh.lookAt(b.x, 1.5, b.z);
  R.mesh.children.forEach(c=>{
    if (c.userData.off){
      c.position.set(
        c.userData.off.x + Math.sin(G.time*11 + c.userData.p)*0.25,
        c.userData.off.y + Math.sin(G.time*13 + c.userData.p*2)*0.2,
        c.userData.off.z + Math.cos(G.time*12 + c.userData.p)*0.25
      );
    }
  });
  /* break lights in the room it passes */
  const ri = roomAt(x, z);
  if (ri !== R.lastRoom){
    R.lastRoom = ri;
    const r = G.rooms[ri];
    if (r && !r.broken){
      r.broken = true;
      for (const lo of r.lightObjs) lo.light.intensity = 0;
      if (r.bulbMat) r.bulbMat.color.setHex(0x14100c);
      sfxClick();
    }
  }
  /* danger */
  const pd = Math.hypot(player.x-x, player.z-z);
  rumbleTarget = clamp(1 - pd/30, 0, 1);
  ui.danger.style.opacity = clamp(1 - pd/14, 0, 0.85);
  if (pd < 15) G.shake = Math.max(G.shake, (15-pd)/15 * 0.9);
  if (G.time > G.nextBeat){ sfxHeart(); G.nextBeat = G.time + clamp(pd/18, 0.28, 0.85); }
  if (pd < 2.7 && !player.hidden && !G.dead) die('RUSH');
}

/* ---------------- SEEK (scripted chase at Door 30) ---------------- */
function makeSeekMesh(){
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color:0x0a0a12, emissive:0x14060f });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 12), mat));
  for (let i=0; i<7; i++){
    const a = rnd(0, Math.PI*2);
    const s = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.2,0.45), 8, 6), mat);
    s.position.set(Math.cos(a)*rnd(0.4,1.0), rnd(-1.2,-0.3), Math.sin(a)*rnd(0.4,1.0));
    s.userData.tendril = true;
    g.add(s);
  }
  const eyeWhite = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 12, 10),
    new THREE.MeshBasicMaterial({ color:0xf5f2ff })
  );
  eyeWhite.position.set(0, 0.3, 0.85);
  eyeWhite.scale.z = 0.5;
  g.add(eyeWhite);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshBasicMaterial({ color:0xd41b1b })
  );
  pupil.position.set(0, 0.3, 1.06);
  g.add(pupil);
  const l = new THREE.PointLight(0xaa2020, 1.6, 10, 1.8);
  g.add(l);
  return g;
}
function startSeek(){
  const startIdx = Math.max(0, G.cur-2);
  const r0 = G.rooms[startIdx];
  const mesh = makeSeekMesh();
  mesh.position.set(r0.cx, 1.4, r0.cz);
  scene.add(mesh);
  G.seek = { mesh, t:0 };
  G.seekEndRoom = G.cur + 3;
  showToast('RUN!! DON\'T LOOK BACK!', 6000);
  tone(220, 660, 1.2, 'sawtooth', 0.2);
  if (G.rush && G.rush.phase==='warn') G.rush = null; // the chase takes over
}
function endSeek(){
  const S = G.seek;
  if (S.mesh){
    S.mesh.traverse(o=>{ if (o.geometry) o.geometry.dispose(); });
    scene.remove(S.mesh);
  }
  G.seek = null;
  rumbleTarget = 0;
  G.nextRushAt = G.time + rnd(22, 40);
  showToast('It gave up... keep moving.', 3000);
}
function updateSeek(dt){
  const S = G.seek;
  if (!S) return;
  S.t += dt;
  const p = S.mesh.position;
  const sRoom = roomAt(p.x, p.z);
  let tx, tz;
  if (sRoom < G.cur){
    /* aim for the NEXT room's center — the straight line passes through the
       aligned doorway, so it never gets stuck at a threshold */
    const nr = G.rooms[Math.min(sRoom+1, G.cur)];
    tx = nr.cx; tz = nr.cz;
  } else {
    tx = player.x; tz = player.z;   // same room — it locks onto you
  }
  const dx = tx-p.x, dz = tz-p.z;
  const dl = Math.hypot(dx, dz) || 1;
  const sp = 5.2;                     // sprint (6.2) outruns it, walking (3.9) does not
  p.x += dx/dl*sp*dt;
  p.z += dz/dl*sp*dt;
  p.y = 1.4 + Math.sin(G.time*10)*0.12;
  S.mesh.lookAt(tx, 1.4, tz);
  S.mesh.children.forEach(c=>{
    if (c.userData.tendril){
      c.position.y += Math.sin(G.time*9 + c.position.x*3)*0.004;
    }
  });
  const pd = Math.hypot(player.x-p.x, player.z-p.z);
  rumbleTarget = Math.max(rumbleTarget, clamp(1 - pd/25, 0, 1));
  ui.danger.style.opacity = clamp(1 - pd/12, 0, 0.9);
  if (pd < 10) G.shake = Math.max(G.shake, (10-pd)/10 * 0.6);
  if (G.time > G.nextBeat){ sfxHeart(); G.nextBeat = G.time + clamp(pd/18, 0.25, 0.7); }
  /* hiding does NOT save you from Seek */
  if (pd < 2.2 && !G.dead) { die('SEEK'); return; }
  if (G.cur >= G.seekEndRoom) endSeek();
}

/* ---------------- interactions ---------------- */
function updateInteract(){
  let txt = null, act = null;
  if (G.dead || G.won){ G.act = null; }
  else if (player.hidden){ txt = 'Leave closet'; act = { type:'leave' }; }
  else {
    let bd = 2.4;
    for (let i=Math.max(0, G.cur-1); i<=Math.min(G.rooms.length-1, G.cur+1); i++){
      const r = G.rooms[i];
      if (r.exitDoor && !r.exitDoor.open && !r.exitDoor.opening){
        const dd = Math.hypot(player.x-r.exitDoor.pos.x, player.z-r.exitDoor.pos.z);
        if (dd < bd){ bd = dd; act = { type:'door', door:r.exitDoor }; txt = 'Open Door ' + r.exitDoor.num; }
      }
      for (const c of r.closets){
        const dd = Math.hypot(player.x-c.front.x, player.z-c.front.z);
        if (dd < bd){ bd = dd; act = { type:'hide', closet:c }; txt = 'Hide'; }
      }
    }
  }
  G.act = act;
  if (txt){
    ui.prompt.textContent = '[E] ' + txt;
    ui.prompt.style.opacity = 1;
  } else ui.prompt.style.opacity = 0;
}
function openDoor(d){
  if (d.open || d.opening) return;
  d.opening = true;
  d.col.maxY = -1;
  sfxCreak();
  generateNextRoom(d.room);
}
function hideIn(c){
  if (G.seek) showToast("It sees you — hiding won't save you. RUN!", 3000);
  player.hidden = c;
  player.hideReturn = { x:player.x, z:player.z, flash:flashOn };
  player.x = c.x + c.fx*0.05;
  player.z = c.z + c.fz*0.05;
  flashOn = false; flashlight.intensity = 0;
  ui.hideOv.classList.add('on');
  sfxSlam(0.25);
}
function leaveCloset(){
  const r = player.hideReturn;
  if (r){ player.x = r.x; player.z = r.z; flashOn = r.flash; }
  player.hidden = null;
  flashlight.intensity = flashOn ? 2.6 : 0;
  ui.hideOv.classList.remove('on');
  sfxCreak();
}
function doInteract(){
  if (!G.act || G.dead || G.won) return;
  const a = G.act;
  if (a.type==='door') openDoor(a.door);
  else if (a.type==='hide') hideIn(a.closet);
  else leaveCloset();
}

/* ---------------- player ---------------- */
function hits(x, z, top){
  const r = 0.35;
  for (const room of G.rooms){
    if (Math.abs(room.cx-x) > room.w/2+15 || Math.abs(room.cz-z) > room.d/2+15) continue;
    for (const c of room.colliders){
      if (x>c.minX-r && x<c.maxX+r && z>c.minZ-r && z<c.maxZ+r && c.minY<top && c.maxY>0.12) return true;
    }
  }
  return false;
}
function updatePlayer(dt){
  const locked = document.pointerLockElement === canvas;
  const canMove = locked && !player.hidden && !G.dead && !G.won;
  let moving = false;
  if (canMove){
    let mx = 0, mz = 0;
    if (keys.has('KeyW')) mz -= 1;
    if (keys.has('KeyS')) mz += 1;
    if (keys.has('KeyA')) mx -= 1;
    if (keys.has('KeyD')) mx += 1;
    if (mx || mz){
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const sp = player.crouch ? 2.1 : (sprint ? 6.2 : 3.9);
      const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
      const wx = mx*cy + mz*sy, wz = -mx*sy + mz*cy;
      const top = player.crouch ? 1.35 : 1.85;
      const nx = player.x + wx*sp*dt;
      if (!hits(nx, player.z, top)) player.x = nx;
      const nz = player.z + wz*sp*dt;
      if (!hits(player.x, nz, top)) player.z = nz;
      player.bob += dt*sp*2.2;
      moving = true;
      const fovT = sprint ? 80 : 74;
      if (Math.abs(camera.fov - fovT) > 0.1){
        camera.fov += (fovT - camera.fov) * dt*6;
        camera.updateProjectionMatrix();
      }
    }
  }
  player.bobAmp += ((moving && !player.crouch ? 1 : 0) - player.bobAmp) * Math.min(1, dt*8);
  const eyeT = player.hidden ? 1.45 : (player.crouch ? 1.15 : 1.68);
  player.eye += (eyeT - player.eye) * Math.min(1, dt*10);

  const ri = roomAt(player.x, player.z);
  if (ri !== G.cur) onEnterRoom(ri);
}

/* ---------------- doors anim ---------------- */
function updateDoors(dt){
  for (let i=Math.max(0, G.cur-1); i<=Math.min(G.rooms.length-1, G.cur+2); i++){
    const d = G.rooms[i] && G.rooms[i].exitDoor;
    if (!d || !d.opening) continue;
    d.rot = Math.min(1.9, d.rot + dt*2.7);
    d.pivot.rotation.y = d.sign * d.rot;
    if (d.rot >= 1.9){ d.opening = false; d.open = true; }
  }
}

/* ---------------- lights flicker ---------------- */
function updateLights(){
  for (const r of G.rooms){
    if (r.broken || !r.lightObjs.length) continue;
    const flick = G.time < r.flickerUntil;
    const on = flick ? Math.random() < 0.55 : true;
    for (const lo of r.lightObjs) lo.light.intensity = on ? lo.base : 0;
    r.bulbMat.color.setHex(on ? 0xffe6b0 : 0x1a1712);
    if (flick && G.time > r.nextClick){ sfxClick(); r.nextClick = G.time + rnd(0.05, 0.2); }
  }
}

/* ---------------- UI helpers ---------------- */
let hintTimer = null;
function showToast(text, ms=3000){
  ui.hint.textContent = text;
  ui.hint.classList.add('on');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(()=>ui.hint.classList.remove('on'), ms);
}

/* ---------------- death / win ---------------- */
function die(cause){
  if (G.dead) return;
  G.dead = true;
  sfxScream();
  rumbleTarget = 0;
  ui.danger.style.opacity = 1;
  ui.flash.style.transition = 'none';
  ui.flash.style.opacity = 0.9;
  setTimeout(()=>{
    ui.flash.style.transition = 'opacity 1.2s';
    ui.flash.style.opacity = 0;
  }, 60);
  document.exitPointerLock();
  ui.deathCause.textContent = cause;
  ui.deathDoor.textContent = 'Door ' + Math.max(1, G.cur);
  ui.prompt.style.opacity = 0;
  setTimeout(()=>ui.death.classList.remove('hidden'), 900);
}
function win(){
  if (G.won) return;
  G.won = true;
  document.exitPointerLock();
  ui.winDoor.textContent = '50';
  ui.prompt.style.opacity = 0;
  ui.win.classList.remove('hidden');
}
ui.restart.onclick = ()=>location.reload();
ui.winRestart.onclick = ()=>location.reload();

/* debug / testing hook (harmless in production) */
window.__dbg = { G, player, keys, DIRS, openDoor, hideIn, leaveCloset, roomAt, hits, onEnterRoom, generateNextRoom };

/* ---------------- input ---------------- */
document.addEventListener('mousemove', e=>{
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * 0.0021;
  player.pitch = clamp(player.pitch - e.movementY*0.0021, -1.5, 1.5);
});
addEventListener('keydown', e=>{
  keys.add(e.code);
  if (e.code==='KeyE') doInteract();
  if (e.code==='KeyF' && !player.hidden){
    flashOn = !flashOn;
    flashlight.intensity = flashOn ? 2.6 : 0;
    sfxClick();
  }
  if (e.code==='KeyC') player.crouch = !player.crouch;
});
addEventListener('keyup', e=>keys.delete(e.code));
document.addEventListener('pointerlockchange', ()=>{
  const locked = document.pointerLockElement === canvas;
  if (!locked && G.started && !G.dead && !G.won) ui.pause.classList.remove('hidden');
  else ui.pause.classList.add('hidden');
});
ui.pause.onclick = ()=>canvas.requestPointerLock();
canvas.onclick = ()=>{
  if (G.started && !G.dead && !G.won && document.pointerLockElement !== canvas)
    canvas.requestPointerLock();
};

/* ---------------- start ---------------- */
ui.play.onclick = ()=>{
  initAudio();
  if (AC && AC.state==='suspended') AC.resume();
  ui.menu.classList.add('off');
  G.started = true;
  ui.hud.classList.add('on');
  canvas.requestPointerLock();
  showToast('Reach Door 50. When the lights flicker — hide!', 5000);
};

/* build world */
const startRoom = generateRoom(0, null);
player.x = startRoom.cx;
player.z = startRoom.cz;
{
  const dx = startRoom.exit.x - startRoom.cx;
  const dz = startRoom.exit.z - startRoom.cz;
  player.yaw = Math.atan2(-dx, -dz);
}
generateNextRoom(startRoom);
ui.door.textContent = 'DOOR 1 / 50';

/* ---------------- main loop ---------------- */
const clock = new THREE.Clock();
function update(dt){
  updateDoors(dt);
  updatePlayer(dt);
  updateRush(dt);
  updateSeek(dt);
  updateLights();
  updateInteract();
  if (!G.rush && !G.seek) ui.danger.style.opacity = 0;
  if (rumbleG) rumbleG.gain.value += (rumbleTarget*0.9 - rumbleG.gain.value)*Math.min(1, dt*6);
  G.shake = Math.max(0, G.shake - dt*2.2);
  /* camera */
  const sh = G.shake;
  camera.position.set(
    player.x + (Math.random()-0.5)*sh*0.14,
    player.eye + Math.sin(player.bob)*0.035*player.bobAmp + (Math.random()-0.5)*sh*0.14,
    player.z + (Math.random()-0.5)*sh*0.14
  );
  camera.rotation.set(player.pitch, player.yaw, 0);
}
function tick(){
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (G.started && !G.dead && !G.won){
    G.time += dt;
    update(dt);
  }
  renderer.render(scene, camera);
}
window.__dbg = Object.assign(window.__dbg || {}, { update, camera });
tick();
