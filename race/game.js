/* ============================================================
   ASPHALT LEGENDS — street racing (pseudo-3D, canvas, no libs)
   6-racer grid • laps • countdown • drift • perfect nitro
   ============================================================ */
'use strict';

/* ---------------- CONFIG ---------------- */
const CFG = {
  roadWidth: 2200, segLength: 200, rumbleLength: 3, lanes: 3,
  drawDistance: 200, fieldOfView: 100, cameraHeight: 1100,
  centrifugal: 0.33, maxSpeed: 12500,
};
const DAY = {
  skyTop:'#2d6fc4', skyMid:'#8fc4ee', skyLow:'#ffe2b0',
  grass1:'#4a8f3c', grass2:'#448638',
  road1:'#5a5f6a', road2:'#555a64',
  rumble1:'#f2f2f2', rumble2:'#d63030', lane:'#ffffff',
  fog:'#cfe4f2', skyline1:'#7d97b5', skyline2:'#93aac4',
};

const CARS = [
  { name:'VIPER GT',   cls:'C', body:'#d92b2b', accent:'#ffd45c', top:0.90, accel:0.88, nitroStat:0.85 },
  { name:'HURACAN S',  cls:'B', body:'#ff9a00', accent:'#101820', top:0.97, accel:0.95, nitroStat:0.90 },
  { name:'PHANTOM X',  cls:'A', body:'#19b6e6', accent:'#0a1030', top:1.04, accel:0.85, nitroStat:1.00 },
  { name:'GODLIKE GTR',cls:'S', body:'#111418', accent:'#00e5ff', top:1.12, accel:1.05, nitroStat:1.05 },
];
const RACERS = [
  { name:'KAI',    color:'#8a2be2' },
  { name:'RIVAL-9',color:'#ff6a00' },
  { name:'VIPRA',  color:'#ffffff' },
  { name:'TURBO S',color:'#00c853' },
  { name:'GHOST',  color:'#263238' },
];
const ORD = ['1st','2nd','3rd','4th','5th','6th'];

/* ---------------- CANVAS ---------------- */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
function resize() {
  const dpr = devicePixelRatio || 1;
  W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize); resize();
const DPR = () => devicePixelRatio || 1;

/* ---------------- STATE ---------------- */
let segments = [], trackLength = 0, cars = [], racers = [];
let player = null, carIdx = +(localStorage.getItem('al_car') || 0);
let state = 'menu';               // menu|countdown|race|finish|results
const camDepth = 1 / Math.tan((CFG.fieldOfView / 2) * Math.PI / 180);
const playerZ = CFG.cameraHeight * camDepth;
const TOTAL_LAPS = 2;

let stats = {};
function resetStats() {
  stats = { score:0, combo:1, comboTimer:0, overtakes:0, raceTime:0, topSpeed:0, maxCombo:1 };
}
resetStats();

const $ = id => document.getElementById(id);

/* ---------------- INPUT ---------------- */
const keys = {};
let lastNitroTap = -9;
addEventListener('keydown', e => {
  if (['ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space' && !keys.Space) {         // nitro tap (double-tap = perfect)
    AudioSys.init();
    if (state === 'race' && performance.now() / 1000 - lastNitroTap < 0.35) tryPerfectNitro();
    lastNitroTap = performance.now() / 1000;
  }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });

function bindTouch(id, code) {
  const el = $(id); if (!el) return;
  const on  = e => { e.preventDefault(); keys[code] = true; };
  const off = e => { e.preventDefault(); keys[code] = false; };
  for (const ev of ['touchstart','mousedown']) el.addEventListener(ev, on,  { passive:false });
  for (const ev of ['touchend','touchcancel','mouseup','mouseleave']) el.addEventListener(ev, off, { passive:false });
}
bindTouch('tc-left','ArrowLeft'); bindTouch('tc-right','ArrowRight');
bindTouch('tc-nitro','Space');    bindTouch('tc-brake','ArrowDown');

/* ---------------- AUDIO (WebAudio synth) ---------------- */
const AudioSys = {
  ctx:null, master:null, engOsc:null, engOsc2:null, engGain:null, noiseBuf:null, muted:false,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
      const o1 = this.ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
      const o2 = this.ctx.createOscillator(); o2.type = 'square';   o2.frequency.value = 30;
      const f  = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      const g  = this.ctx.createGain(); g.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
      o1.start(); o2.start();
      this.engOsc = o1; this.engOsc2 = o2; this.engGain = g; this.engFilt = f;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch (e) { /* audio unavailable */ }
  },
  engine(speedPct, nitro, drifting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 55 + speedPct * 150 + (nitro ? 70 : 0) + (drifting ? 20 : 0);
    this.engOsc.frequency.setTargetAtTime(f, t, 0.05);
    this.engOsc2.frequency.setTargetAtTime(f / 2, t, 0.05);
    this.engFilt.frequency.setTargetAtTime(400 + speedPct * 1800, t, 0.1);
    this.engGain.gain.setTargetAtTime(state === 'race' || state === 'finish' ? 0.05 + speedPct * 0.075 : 0.02, t, 0.1);
  },
  beep(freq, dur = 0.12, vol = 0.35, type = 'square') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(this.ctx.currentTime + dur);
  },
  burst(dur = 0.4, vol = 0.5, hp = 400) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(); s.stop(this.ctx.currentTime + dur);
  },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.45; },
};

/* ---------------- MATH ---------------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, t) => a + (b - a) * (1 - Math.cos(t * Math.PI)) / 2;

/* ---------------- TRACK ---------------- */
let skyOffset = 0, cloudSeed = 0;

function lastY() { return segments.length ? segments[segments.length - 1].p2.world.y : 0; }
function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index:n,
    p1:{ world:{ x:0, y:lastY(), z:n * CFG.segLength },     camera:{}, screen:{} },
    p2:{ world:{ x:0, y:y,       z:(n + 1) * CFG.segLength }, camera:{}, screen:{} },
    curve, cars:[], racers:[], sprites:[], clip:0, fog:0, looped:false,
    color: Math.floor(n / CFG.rumbleLength) % 2,
  });
}
function addRoad(enter, hold, leave, curve, y) {
  const sY = lastY(), eY = sY + y * CFG.segLength, total = enter + hold + leave;
  for (let i = 0; i < enter; i++) addSegment(ease(0, curve, i / enter), ease(sY, eY, i / total));
  for (let i = 0; i < hold; i++)  addSegment(curve, ease(sY, eY, (enter + i) / total));
  for (let i = 0; i < leave; i++) addSegment(ease(curve, 0, i / leave), ease(sY, eY, (enter + hold + i) / total));
}
function buildTrack() {
  segments = [];
  addRoad(40, 70, 40, 0, 0);
  addRoad(30, 60, 30, 3.2, 10);
  addRoad(30, 55, 30, -4, -14);
  addRoad(25, 40, 25, 0, 22);
  addRoad(30, 70, 30, 5, -12);
  addRoad(20, 28, 20, -2.2, 0);
  addRoad(20, 28, 20, 2.2, 0);
  addRoad(35, 55, 35, -5, 26);
  addRoad(30, 60, 30, 4, -22);
  addRoad(40, 60, 40, 0, 0);
  addRoad(28, 46, 28, -3.4, 12);
  addRoad(28, 46, 28, 3.4, -12);
  addRoad(22, 36, 22, -6, 0);
  addRoad(55, 90, 55, 0, 0);
  trackLength = segments.length * CFG.segLength;

  // roadside scenery: palms, lamp posts, billboards
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (i % 9 === 0) s.sprites.push({ off:-1.45 - rnd(0, 0.5), type:'palm', size:rnd(0.85, 1.35) });
    if (i % 9 === 4) s.sprites.push({ off: 1.45 + rnd(0, 0.5), type:'palm', size:rnd(0.85, 1.35) });
    if (i % 12 === 6) s.sprites.push({ off:(i % 24 === 6 ? -1.25 : 1.25), type:'lamp', size:1 });
    if (i % 48 === 24) s.sprites.push({ off:(Math.random() < 0.5 ? -1.9 : 1.9), type:'board', size:1, hue:Math.floor(rnd(0, 360)) });
  }
}
const findSegment = z => segments[Math.floor(z / CFG.segLength) % segments.length];
function relZ(a, b) {
  let d = a - b;
  if (d >  trackLength / 2) d -= trackLength;
  if (d < -trackLength / 2) d += trackLength;
  return d;
}

/* ---------------- TRAFFIC & RACERS ---------------- */
function addTraffic() {
  cars = [];
  for (let i = 0; i < 22; i++) {
    const lane = Math.floor(rnd(0, CFG.lanes));
    cars.push({
      offset: (lane - 1) * 0.62 + rnd(-0.07, 0.07),
      z: Math.floor(rnd(0, segments.length)) * CFG.segLength,
      baseSpeed: rnd(0.16, 0.5) * CFG.maxSpeed, speed: 0,
      color: ['#c8cdd6','#9aa3b0','#d8b13a','#3d8f68','#b0653a'][i % 5],
      percent: 0, wasAhead: true,
    });
  }
}

function spawnRacers() {
  racers = RACERS.map((r, i) => {
    const z = ((i + 1) * Math.floor(segments.length / 7)) % segments.length * CFG.segLength;
    const seg = findSegment(z);
    const rc = { ...r, z, offset:(i % 2 ? 0.55 : -0.55), speed:0, baseSpeed:rnd(0.62, 0.82) * CFG.maxSpeed,
      lap:1, progress:0, percent:0, wasAhead:true, targetOffset:(i % 2 ? 0.55 : -0.55), changeTimer:rnd(2, 6) };
    seg.racers.push(rc);
    return rc;
  });
}

function updateTraffic(dt) {
  for (const car of cars) {
    car.speed = car.baseSpeed;
    const oldSeg = findSegment(car.z);
    car.z += car.speed * dt;
    if (car.z >= trackLength) car.z -= trackLength;
    car.percent = (car.z % CFG.segLength) / CFG.segLength;
    const newSeg = findSegment(car.z);
    if (newSeg !== oldSeg) {
      const i = oldSeg.cars.indexOf(car); if (i >= 0) oldSeg.cars.splice(i, 1);
      newSeg.cars.push(car);
    }
    // dodge slower traffic
    const ahead = cars.find(c => c !== car && Math.abs(relZ(c.z, car.z)) < CFG.segLength * 5 && relZ(c.z, car.z) > 0 && c.baseSpeed < car.baseSpeed && Math.abs(c.offset - car.offset) < 0.5);
    if (ahead) car.offset += (car.offset < ahead.offset ? -1 : 1) * 0.14 * dt;
    car.offset = clamp(car.offset, -0.85, 0.85);

    // yield behind player
    const rel = relZ(car.z, playerWorldZ());
    if (rel < 0 && rel > -CFG.segLength * 6 && car.speed > player.speed && Math.abs(car.offset - player.offset) < 0.45)
      car.speed = player.speed * 0.95;
  }
}

function updateRacer(r, dt) {
  const myProgress = r.progress;
  const gap = myProgress - playerProgress;
  let target = r.baseSpeed;
  if (gap < -2500) target *= 1.14;          // rubber-band catch-up
  else if (gap > 3500) target *= 0.92;      // mercy slow-down
  r.speed = lerp(r.speed, target, 1 - Math.exp(-dt * 0.6));

  // lane changes & avoidance
  r.changeTimer -= dt;
  if (r.changeTimer <= 0) {
    r.changeTimer = rnd(2.5, 6);
    r.targetOffset = rnd(-0.6, 0.6);
  }
  // dodge traffic / other racers ahead
  const seg = findSegment(r.z);
  for (let n = 1; n < 7; n++) {
    const s2 = segments[(seg.index + n) % segments.length];
    const blocker = [...s2.cars, ...s2.racers].find(o => o !== r && Math.abs(o.offset - r.offset) < 0.45);
    if (blocker) { r.targetOffset = blocker.offset > 0 ? blocker.offset - 0.8 : blocker.offset + 0.8; break; }
  }
  // don't ram player from behind
  const rel = relZ(r.z, playerWorldZ());
  if (rel < 0 && rel > -CFG.segLength * 5 && r.speed > player.speed && Math.abs(r.offset - player.offset) < 0.45)
    r.targetOffset = player.offset + (r.offset < player.offset ? -0.8 : 0.8);

  r.offset += clamp(r.targetOffset - r.offset, -0.5 * dt, 0.5 * dt);
  r.offset = clamp(r.offset, -0.85, 0.85);

  const oldZ = r.z;
  r.z += r.speed * dt;
  let wrapped = false;
  if (r.z >= trackLength) { r.z -= trackLength; r.lap++; wrapped = true; }
  r.percent = (r.z % CFG.segLength) / CFG.segLength;

  const oldSeg = findSegment(oldZ);
  const newSeg = findSegment(r.z);
  if (newSeg !== oldSeg) {
    const i = oldSeg.racers.indexOf(r); if (i >= 0) oldSeg.racers.splice(i, 1);
    newSeg.racers.push(r);
  }
  if (r.lap > TOTAL_LAPS) r.speed = r.baseSpeed * 0.5; // finished, cruise
  r.progress = (r.lap - 1) * trackLength + r.z;
}

const playerWorldZ = () => (player.z + playerZ) % trackLength;
function playerProgress() { return (player.lap - 1) * trackLength + player.z + playerZ; }
function currentPos() {
  const p = playerProgress();
  let pos = 1;
  for (const r of racers) if (r.lap <= TOTAL_LAPS && r.progress > p) pos++;
  // finished racers always ahead
  for (const r of racers) if (r.lap > TOTAL_LAPS) pos++;
  return clamp(pos, 1, 6);
}

/* ---------------- PLAYER ---------------- */
function makePlayer() {
  const c = CARS[carIdx];
  return {
    offset:0, speed:0, z:0, lap:1, preset:c,
    nitro:0.35, nitroActive:false, perfect:false, perfectTimer:0, shockwave:0,
    crashed:0, slide:0, drift:false, finished:false, finishTime:0,
  };
}

function tryNitro() {
  if (player.nitro < 0.12 || player.nitroActive) return;
  player.nitroActive = true; player.perfect = false;
  AudioSys.burst(0.5, 0.28, 900);
}
function tryPerfectNitro() {
  if (player.nitro < 0.95) { tryNitro(); return; }
  player.nitroActive = true; player.perfect = true; player.shockwave = 0.7;
  AudioSys.burst(0.9, 0.5, 500); AudioSys.beep(1240, 0.4, 0.3, 'sawtooth');
  showMessage('PERFECT NITRO!', 'gold');
}

function crash(car) {
  if (player.crashed > 0.3) return;
  player.crashed = 1;
  player.speed *= 0.4;
  player.nitroActive = false;
  player.nitro = Math.max(0, player.nitro - 0.3);
  stats.combo = 1; stats.comboTimer = 0;
  car.baseSpeed *= 0.7; car.speed = car.baseSpeed;
  showMessage('CRASH!', 'bad');
  AudioSys.burst(0.5, 0.6, 150);
  shake(0.35);
}
function bumpRacer(r) {
  if (player.crashed > 0.3) return;
  player.crashed = 0.6;
  player.speed *= 0.88;
  r.speed *= 0.92;
  const push = player.offset < r.offset ? -1 : 1;
  player.offset += push * 0.12; r.offset -= push * 0.12;
  stats.combo = Math.max(1, stats.combo - 0.5);
  AudioSys.burst(0.2, 0.35, 300);
  shake(0.2);
}
let shakeT = 0;
function shake(t) { shakeT = Math.max(shakeT, t); }

function addScore(base) {
  stats.score += base * stats.combo;
  stats.combo = Math.min(stats.combo + 0.5, 8);
  stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
  stats.comboTimer = 4;
  stats.overtakes++;
  player.nitro = clamp(player.nitro + 0.14, 0, 1);
}

let msgTimer = null;
function showMessage(text, cls = '') {
  const el = $('center-message');
  el.textContent = text; el.className = cls;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => el.classList.add('hidden'), 1300);
}

/* ---------------- UPDATE ---------------- */
function update(dt) {
  const p = player, preset = p.preset;
  const maxSpeed = CFG.maxSpeed * preset.top;
  const accelRate = maxSpeed / (2.6 / preset.accel);
  const brakeRate = -maxSpeed / 1.5;
  const decelRate = -maxSpeed / 5;

  const inL = keys.ArrowLeft  || keys.KeyA;
  const inR = keys.ArrowRight || keys.KeyD;
  const inUp = keys.ArrowUp   || keys.KeyW;
  const inDn = keys.ArrowDown || keys.KeyS;
  const inNitro = keys.Space;

  const canDrive = state === 'race';

  // --- nitro ---
  if (p.nitroActive) {
    const drain = p.perfect ? 0.45 : 0.32;
    p.nitro = clamp(p.nitro - drain * dt, 0, 1);
    if (p.nitro <= 0) p.nitroActive = false;
  }
  if (inNitro && !p.nitroActive && canDrive) tryNitro();

  // --- drift ---
  const wasDrift = p.drift;
  p.drift = canDrive && inDn && p.speed > maxSpeed * 0.25 && (inL || inR);
  if (p.drift) p.nitro = clamp(p.nitro + 0.22 * dt, 0, 1);
  if (p.drift && !wasDrift) AudioSys.burst(0.3, 0.2, 2000);

  // --- speed ---
  if (p.crashed > 0.3) {
    p.speed += decelRate * dt * 2.2;
  } else if (!canDrive && !p.finished) {
    // countdown: rev only
    p.speed = 0;
  } else if (p.finished) {
    p.speed = lerp(p.speed, maxSpeed * 0.45, 1 - Math.exp(-dt));
  } else if (inUp || p.nitroActive) {
    const boost = p.nitroActive ? (p.perfect ? 1.5 : 1.32) : 1;
    p.speed += accelRate * boost * dt;
  } else if (inDn && !p.drift) {
    p.speed += brakeRate * dt;
  } else {
    p.speed += decelRate * dt;
  }
  if (p.nitroActive) p.speed = Math.min(p.speed, maxSpeed * (p.perfect ? 1.5 : 1.32));
  else p.speed = Math.min(p.speed, maxSpeed);
  p.speed = Math.max(p.speed, 0);

  // --- steering ---
  const speedPct = p.speed / maxSpeed;
  let turn = dt * (0.9 + 1.3 * speedPct) * (1 + preset.accel * 0.2);
  if (p.drift) turn *= 1.6;
  if (inL) p.offset -= turn;
  if (inR) p.offset += turn;

  const seg = findSegment(playerWorldZ());
  if (speedPct > 0.02) p.offset -= seg.curve * speedPct * CFG.centrifugal * dt * 1.4;
  p.offset = clamp(p.offset, -2.2, 2.2);

  // off-road
  const offRoad = Math.abs(p.offset) > 1.02;
  if (offRoad && p.speed > maxSpeed * 0.32) p.speed += -maxSpeed / 2.4 * dt;
  p.slide = offRoad ? Math.sin(performance.now() / 28) * 0.35 : p.slide * (1 - clamp(dt * 8, 0, 1));

  // --- move / laps ---
  if (canDrive || p.finished) {
    const oldZ = p.z;
    p.z += p.speed * dt;
    if (p.z >= trackLength) {
      p.z -= trackLength;
      if (!p.finished) {
        p.lap++;
        if (p.lap > TOTAL_LAPS) { finishRace(); }
        else { showMessage(`LAP ${p.lap}/${TOTAL_LAPS}`); AudioSys.beep(980, 0.25, 0.3); }
      }
    }
    stats.raceTime += canDrive && !p.finished ? dt : 0;
  }
  stats.topSpeed = Math.max(stats.topSpeed, p.speed);

  if (p.crashed > 0) p.crashed -= dt * 2;
  if (p.shockwave > 0) p.shockwave -= dt;
  if (stats.comboTimer > 0) { stats.comboTimer -= dt; if (stats.comboTimer <= 0) stats.combo = 1; }

  // --- collisions: traffic ---
  const pwz = playerWorldZ();
  for (const car of cars) {
    const rel = relZ(car.z, pwz);
    if (rel > 0 && rel < CFG.segLength * 1.4 && Math.abs(car.offset - p.offset) < 0.4) { crash(car); break; }
  }
  // --- collisions: racers (bump) ---
  for (const r of racers) {
    const rel = relZ(r.z, pwz);
    if (rel > 0 && rel < CFG.segLength * 1.2 && Math.abs(r.offset - p.offset) < 0.38) { bumpRacer(r); break; }
  }

  // --- overtakes ---
  for (const car of cars) {
    const rel = relZ(car.z, pwz);
    if (car.wasAhead && rel < -CFG.segLength * 1.5) {
      car.wasAhead = false;
      if (p.speed > car.speed && Math.abs(car.offset - p.offset) < 1.5 && canDrive) {
        addScore(150); showMessage(stats.combo >= 2 ? `COMBO x${Math.floor(stats.combo)}` : '+150');
        AudioSys.beep(1560, 0.09, 0.22, 'triangle');
      }
    }
    if (rel > CFG.segLength * 2) car.wasAhead = true;
  }
  for (const r of racers) {
    const rel = relZ(r.z, pwz);
    if (r.wasAhead && rel < -CFG.segLength * 1.5) {
      r.wasAhead = false;
      if (canDrive) {
        addScore(500);
        showMessage(`OVERTAKE +${Math.floor(500 * stats.combo)}`, 'gold');
        AudioSys.beep(880, 0.12, 0.3, 'triangle'); AudioSys.beep(1320, 0.15, 0.3, 'triangle');
      }
    }
    if (rel > CFG.segLength * 2) r.wasAhead = true;
  }

  updateTraffic(dt);
  for (const r of racers) updateRacer(r, dt);

  // position check for progress display
  AudioSys.engine(clamp(p.speed / (CFG.maxSpeed * 1.12), 0, 1), p.nitroActive, p.drift);
}

function finishRace() {
  player.finished = true;
  player.finishTime = stats.raceTime;
  state = 'finish';
  $('finish-banner').classList.remove('hidden');
  AudioSys.beep(660, 0.2, 0.35); AudioSys.beep(990, 0.3, 0.35);
  setTimeout(() => {
    $('finish-banner').classList.add('hidden');
    showResults();
  }, 2600);
}

function showResults() {
  state = 'results';
  const pos = currentPos();
  const stars = pos === 1 ? 3 : pos <= 3 ? 2 : 1;
  const credits = [0, 300, 800, 2000][stars] + stats.overtakes * 25;
  $('res-pos').textContent = ORD[pos - 1];
  $('res-stars').innerHTML =
    '<span>' + '★'.repeat(stars) + '</span><span class="off">' + '★'.repeat(3 - stars) + '</span>';
  $('res-time').textContent = fmtTime(stats.raceTime);
  $('res-top').textContent = Math.round(stats.topSpeed / CFG.maxSpeed * 320) + ' km/h';
  $('res-overtakes').textContent = stats.overtakes;
  $('res-credits').textContent = '+' + credits.toLocaleString();
  const total = +(localStorage.getItem('al_credits') || 0) + credits;
  localStorage.setItem('al_credits', total);
  $('credits-value').textContent = total.toLocaleString();
  $('results').classList.remove('hidden');
  $('hud').classList.add('hidden');
  $('touch-controls').classList.add('hidden');
  AudioSys.engine(0, false, false);
}

const fmtTime = t => {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
};

/* ---------------- HUD ---------------- */
let hudTick = 0;
function updateHUD(dt) {
  hudTick += dt;
  if (hudTick < 0.08) return;
  hudTick = 0;
  const p = player, maxSpeed = CFG.maxSpeed * p.preset.top;

  const pos = currentPos();
  const o = ORD[pos - 1];
  $('pos-value').innerHTML = o.replace(/(st|nd|rd|th)/, '<i>$1</i>');

  $('lap-value').textContent = Math.min(p.lap, TOTAL_LAPS);
  $('timer-value').textContent = fmtTime(stats.raceTime);
  $('speed-value').textContent = Math.round(p.speed / CFG.maxSpeed * 320);
  $('speed-value').classList.toggle('blaze', p.nitroActive);

  const nf = $('nitro-fill');
  nf.style.width = (p.nitro * 100) + '%';
  const ready = p.nitro >= 0.95;
  nf.classList.toggle('ready', ready);
  $('nitro-label').textContent = ready ? 'PERFECT NITRO READY — TAP ×2' : 'NITRO';
  $('nitro-label').classList.toggle('gold', ready);

  // leaderboard
  const board = [{ name:'YOU', color:p.preset.body, me:true, progress:playerProgress(), lap:p.lap, z:p.z },
    ...racers.map(r => ({ name:r.name, color:r.color, me:false, progress:r.progress, lap:r.lap, z:r.z }))]
    .sort((a, b) => b.progress - a.progress);
  $('leaderboard').innerHTML = board.map((r, i) =>
    `<div class="lb-row${r.me ? ' me' : ''}"><span class="dot" style="background:${r.color}"></span><span class="n">${r.name}</span><span class="p">${i + 1}</span></div>`).join('');

  // progress dots
  const fr = board.map(r => ({ ...r, f: (r.progress % trackLength) / trackLength }));
  $('progress-dots').innerHTML = fr.map(r =>
    `<div class="p-dot${r.me ? ' me' : ''}" style="top:calc(${(r.f * 100).toFixed(1)}% - ${r.me ? 7 : 5}px); background:${r.color}"></div>`).join('');
}

/* ---------------- PROJECTION & RENDER ---------------- */
function project(p, camX, camY, camZ, width, height, roadWidth) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = camDepth / p.camera.z;
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * roadWidth * width / 2);
}
const fogOf = z => 1 - Math.pow(1 - clamp(z, 0, 1), 2.2);

function quad(x1, y1, w1, x2, y2, w2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1); ctx.lineTo(x2 - w2, y2);
  ctx.lineTo(x2 + w2, y2); ctx.lineTo(x1 + w1, y1);
  ctx.closePath(); ctx.fill();
}
function rrect(x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath(); if (fill) ctx.fill();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* -------- scene -------- */
function render(dt) {
  const baseSeg = findSegment(player.z);
  const basePercent = (player.z % CFG.segLength) / CFG.segLength;
  const playerY = lerp(baseSeg.p1.world.y, baseSeg.p2.world.y, basePercent);
  let maxy = H;
  if (shakeT > 0) {
    shakeT -= dt;
    const s = shakeT * 22 * DPR();
    ctx.save();
    ctx.translate(rnd(-s, s), rnd(-s, s));
  }

  // ---- sky ----
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, DAY.skyTop); g.addColorStop(0.62, DAY.skyMid); g.addColorStop(1, DAY.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  drawCelestial(playerY);
  drawClouds();
  drawSkyline(playerY, baseSeg);

  // ---- road ----
  let x = 0, dx = -(baseSeg.curve * basePercent);
  for (let n = 0; n < CFG.drawDistance; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = fogOf(n / CFG.drawDistance);
    seg.clip = maxy;
    const camZ = player.z - (seg.looped ? trackLength : 0);
    project(seg.p1, player.offset * CFG.roadWidth - x, playerY + CFG.cameraHeight, camZ, W, H, CFG.roadWidth);
    project(seg.p2, player.offset * CFG.roadWidth - x - dx, playerY + CFG.cameraHeight, camZ, W, H, CFG.roadWidth);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    drawSegment(seg);
    maxy = seg.p2.screen.y;
  }

  // ---- sprites & cars far→near ----
  for (let n = CFG.drawDistance - 1; n > 0; n--) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    const dist = n / CFG.drawDistance;
    for (const sp of seg.sprites) drawRoadside(sp, seg, dist);
    for (const r of seg.racers) drawTrafficCar(r, seg, dist, r.color, '#ffffff');
    for (const c of seg.cars) drawTrafficCar(c, seg, dist, c.color, '#20242c');
  }

  drawPlayerCar(dt);
  drawParticles(dt);

  // nitro fx
  if (player.nitroActive && player.speed > CFG.maxSpeed * 0.3) drawNitroFX(player.perfect);
  if (player.shockwave > 0) drawShockwave(1 - player.shockwave / 0.7);

  // speed lines
  const spd = player.speed / (CFG.maxSpeed * player.preset.top);
  if (spd > 0.6) drawSpeedLines(clamp((spd - 0.6) * 2.2, 0, 0.55));

  if (player.crashed > 0) {
    ctx.fillStyle = `rgba(255,60,60,${clamp(player.crashed, 0, 1) * 0.3})`;
    ctx.fillRect(-50, -50, W + 100, H + 100);
  }
  if (shakeT > 0) ctx.restore();
}

function drawCelestial(playerY) {
  // sun
  const sx = W * 0.16, sy = H * 0.2;
  const gg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 90 * DPR());
  gg.addColorStop(0, 'rgba(255,250,220,.95)');
  gg.addColorStop(0.25, 'rgba(255,240,180,.55)');
  gg.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(sx - 100 * DPR(), sy - 100 * DPR(), 200 * DPR(), 200 * DPR());
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath(); ctx.arc(sx, sy, 26 * DPR(), 0, Math.PI * 2); ctx.fill();
}

function drawClouds() {
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 7; i++) {
    const seed = i * 173.13;
    const cx = ((seed * 13) % (W + 400)) - (skyOffset * 30 + performance.now() / 300) % (W + 400) + 200;
    const cy = H * (0.08 + (i % 3) * 0.05);
    const s = (0.5 + (i % 4) * 0.25) * DPR() * 30;
    ctx.beginPath();
    ctx.ellipse(cx % (W + 400), cy, s * 2.2, s * 0.8, 0, 0, Math.PI * 2);
    ctx.ellipse((cx + s) % (W + 400), cy - s * 0.3, s * 1.4, s * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(playerY, baseSeg) {
  const horizon = H / 2;
  const shift = (player.offset * 26 + skyOffset * 40) * DPR();
  ctx.save(); ctx.translate(shift, 0);
  for (let layer = 0; layer < 2; layer++) {
    const scale = layer === 0 ? 1 : 0.62;
    ctx.fillStyle = layer === 0 ? DAY.skyline1 : DAY.skyline2;
    const bw = 66 * scale * DPR();
    for (let i = -2; i < W / bw + 2; i++) {
      const seed = (Math.floor(i * 137.3 + layer * 71.7) % 97) / 97;
      const bh = (36 + seed * 110) * scale * DPR();
      const bx = i * bw - (layer === 1 ? 18 * DPR() : 0);
      const by = horizon - bh + playerY * 0.012;
      ctx.fillRect(bx, by, bw - 7 * scale * DPR(), bh + 2);
      // window grid
      ctx.fillStyle = layer === 0 ? 'rgba(30,60,100,.28)' : 'rgba(255,255,255,.28)';
      for (let wy = by + 8 * DPR(); wy < horizon - 6; wy += 13 * DPR())
        for (let wx = bx + 5 * DPR(); wx < bx + bw - 10 * DPR(); wx += 11 * DPR())
          if ((Math.floor(wx * 13.7 + wy * 7.1) % 5) < 2) ctx.fillRect(wx, wy, 4.5 * DPR(), 6 * DPR());
      ctx.fillStyle = layer === 0 ? DAY.skyline1 : DAY.skyline2;
    }
  }
  ctx.restore();
}

function drawSegment(seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen, c = seg.color, fog = seg.fog;
  ctx.fillStyle = c ? DAY.grass1 : DAY.grass2;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);

  // rumble strips
  const r1 = p1.w / 8, r2 = p2.w / 8;
  quad(p1.x - p1.w - r1 / 2, p1.y, r1 / 2, p2.x - p2.w - r2 / 2, p2.y, r2 / 2, c ? DAY.rumble1 : DAY.rumble2);
  quad(p1.x + p1.w + r1 / 2, p1.y, r1 / 2, p2.x + p2.w + r2 / 2, p2.y, r2 / 2, c ? DAY.rumble1 : DAY.rumble2);
  // road
  quad(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, c ? DAY.road1 : DAY.road2);
  // lane lines
  if (c === 0) {
    const lw1 = p1.w / 40, lw2 = p2.w / 40;
    for (let lane = 1; lane < CFG.lanes; lane++) {
      const t1 = p1.x - p1.w + p1.w * 2 * (lane / CFG.lanes);
      const t2 = p2.x - p2.w + p2.w * 2 * (lane / CFG.lanes);
      quad(t1, p1.y, lw1, t2, p2.y, lw2, DAY.lane);
    }
  }
  if (fog > 0.02) {
    ctx.globalAlpha = fog * 0.85;
    ctx.fillStyle = DAY.fog;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

/* -------- roadside sprites -------- */
function drawRoadside(sp, seg, dist) {
  const p = seg.p1.screen;
  if (p.w < 3) return;
  const x = p.x + p.w * sp.off * 1.02;
  const y = p.y;
  const unit = p.w * 0.16 * sp.size;
  ctx.globalAlpha = clamp(1 - seg.fog * 0.95, 0, 1);
  if (sp.type === 'palm') drawPalm(x, y, unit);
  else if (sp.type === 'lamp') drawLamp(x, y, unit);
  else if (sp.type === 'board') drawBillboard(x, y, unit * 1.6, sp.hue);
  ctx.globalAlpha = 1;
}
function drawPalm(x, y, s) {
  // trunk
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(1, s * 0.14);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.12, y - s * 1.4, x + s * 0.2, y - s * 2.4); ctx.stroke();
  // fronds
  ctx.strokeStyle = '#2f8f3e'; ctx.lineWidth = Math.max(1, s * 0.12);
  const tx = x + s * 0.2, ty = y - s * 2.4;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.15 + i * 0.14);
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * s * 0.8, ty - Math.sin(a) * s * 0.7, tx + Math.cos(a) * s * 1.3, ty - Math.sin(a) * s * 0.2 + s * 0.35);
    ctx.stroke();
  }
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.5, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
}
function drawLamp(x, y, s) {
  ctx.fillStyle = '#5a6472';
  ctx.fillRect(x - s * 0.07, y - s * 3.2, s * 0.14, s * 3.2);
  ctx.fillRect(x, y - s * 3.2, s * 0.8, s * 0.12);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(x + s * 0.6, y - s * 3.18, s * 0.34, s * 0.14);
}
function drawBillboard(x, y, s, hue) {
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.5, s * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a5568';
  ctx.fillRect(x - s * 0.05, y - s * 1.1, s * 0.1, s * 1.1);
  const g = ctx.createLinearGradient(x - s, y - s * 2.1, x + s, y - s * 1.1);
  g.addColorStop(0, `hsl(${hue},80%,55%)`);
  g.addColorStop(1, `hsl(${(hue + 60) % 360},80%,45%)`);
  ctx.fillStyle = g;
  rrect(x - s, y - s * 2.1, s * 2, s * 1.0, s * 0.08, true);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  rrect(x - s * 0.72, y - s * 1.95, s * 1.44, s * 0.28, s * 0.05, true);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  rrect(x - s * 0.72, y - s * 1.55, s * 1.0, s * 0.16, s * 0.04, true);
}

/* -------- vehicles -------- */
function drawTrafficCar(car, seg, dist, color, accent) {
  const p = seg.p1.screen, q = seg.p2.screen;
  const scale = lerp(p.scale, q.scale, car.percent);
  const x = lerp(p.x, q.x, car.percent) + scale * car.offset * CFG.roadWidth * W / 2;
  const y = lerp(p.y, q.y, car.percent);
  const w = scale * CFG.roadWidth * W * 0.26;
  if (w < 2 || y > seg.clip) return;
  ctx.globalAlpha = clamp(1 - seg.fog * 0.95, 0.05, 1);
  drawCarRear(x, y, w, color, accent, false, false, 0, 0);
  ctx.globalAlpha = 1;
}

function drawCarRear(cx, cy, w, color, accent, isPlayer, nitro, slide, tilt) {
  const h = w * 0.6;
  ctx.save();
  if (tilt) { ctx.translate(cx, cy); ctx.rotate(tilt); ctx.translate(-cx, -cy); }
  if (slide) ctx.transform(1, 0, slide * 0.1, 1, 0, 0);

  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.56, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();

  // wheels
  ctx.fillStyle = '#14161c';
  rrect(cx - w * 0.56, cy - h * 0.34, w * 0.17, h * 0.46, w * 0.02, true);
  rrect(cx + w * 0.39, cy - h * 0.34, w * 0.17, h * 0.46, w * 0.02, true);
  if (isPlayer) {
    ctx.fillStyle = '#3d434e';
    ctx.fillRect(cx - w * 0.53, cy - h * 0.3, w * 0.04, h * 0.2);
    ctx.fillRect(cx + w * 0.49, cy - h * 0.3, w * 0.04, h * 0.2);
  }
  // diffuser
  ctx.fillStyle = shade('#101318', 8);
  rrect(cx - w * 0.5, cy - h * 0.16, w, h * 0.18, w * 0.02, true);
  // body
  const grad = ctx.createLinearGradient(cx, cy - h * 0.95, cx, cy);
  grad.addColorStop(0, shade(color, 30)); grad.addColorStop(0.6, color); grad.addColorStop(1, shade(color, -55));
  ctx.fillStyle = grad;
  rrect(cx - w * 0.46, cy - h * 0.78, w * 0.92, h * 0.68, w * 0.07, true);
  // cabin
  ctx.fillStyle = '#0c1522';
  rrect(cx - w * 0.3, cy - h * 1.14, w * 0.6, h * 0.46, w * 0.06, true);
  ctx.fillStyle = 'rgba(170,215,255,.3)';
  rrect(cx - w * 0.24, cy - h * 1.08, w * 0.48, h * 0.16, w * 0.04, true);
  // spoiler
  ctx.fillStyle = shade(color, -65);
  ctx.fillRect(cx - w * 0.52, cy - h * 0.9, w * 1.04, h * 0.08);
  ctx.fillRect(cx - w * 0.4, cy - h * 0.84, w * 0.05, h * 0.1);
  ctx.fillRect(cx + w * 0.35, cy - h * 0.84, w * 0.05, h * 0.1);
  // accent stripe
  ctx.fillStyle = accent;
  ctx.fillRect(cx - w * 0.05, cy - h * 0.78, w * 0.1, h * 0.52);
  // tail-light bar
  const glow = nitro ? '#59e6ff' : '#ff2e2e';
  ctx.fillStyle = glow;
  ctx.shadowColor = glow; ctx.shadowBlur = (isPlayer ? 14 : 6) * DPR();
  rrect(cx - w * 0.43, cy - h * 0.55, w * 0.86, h * 0.1, w * 0.02, true);
  ctx.shadowBlur = 0;
  // exhaust flames
  if (isPlayer && nitro) {
    for (const ex of [cx - w * 0.26, cx + w * 0.26]) {
      const f = Math.random();
      const col = player.perfect ? '#ffd45c' : '#59e6ff';
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(ex, cy - h * 0.06, w * (0.05 + f * 0.05), h * (0.2 + f * 0.32), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(ex, cy - h * 0.02, w * 0.028, h * (0.1 + f * 0.14), 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlayerCar(dt) {
  const p = player;
  const w = W * 0.185;
  const spd = p.speed / (CFG.maxSpeed * p.preset.top);
  const bounce = (Math.random() * 2.2 * spd) * DPR() * (Math.random() > 0.5 ? 1 : -1);
  const tilt = p.drift ? (keys.ArrowLeft || keys.KeyA ? 0.1 : keys.ArrowRight || keys.KeyD ? -0.1 : 0) + p.slide * 0.08 : p.slide * 0.05;
  const x = W / 2;
  const y = H - w * 0.52 + bounce;

  // drift sparks
  if (p.drift && Math.random() < 0.8) {
    for (const sx of [x - w * 0.5, x + w * 0.5]) {
      particles.push({
        x: sx, y: y - w * 0.06, vx: rnd(-140, 140) * DPR(), vy: rnd(-260, -60) * DPR(),
        life: rnd(0.25, 0.5), max: 0.5,
        color: Math.random() < 0.5 ? '#ffb300' : '#ff7a00',
      });
    }
  }
  drawCarRear(x, y, w, p.preset.body, p.preset.accent, true, p.nitroActive && p.speed > 900, p.slide, tilt);

  // name tags for nearby racers
  const baseSeg = findSegment(p.z);
  for (let n = 1; n < 30; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    for (const r of seg.racers) {
      const sp = seg.p1.screen;
      if (sp.w > W * 0.05) {
        const rx = sp.x + sp.w * r.offset * 1.02;
        ctx.font = `${Math.max(9, W * 0.012)}px Arial`;
        ctx.fillStyle = 'rgba(2,20,40,.65)';
        const tw = ctx.measureText(r.name).width;
        rrect(rx - tw / 2 - 6 * DPR(), sp.y - W * 0.045, tw + 12 * DPR(), W * 0.02, 4 * DPR(), true);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.fillText(r.name, rx, sp.y - W * 0.03);
      }
    }
  }
  ctx.textAlign = 'left';
}

/* particles */
let particles = [];
function drawParticles(dt) {
  particles = particles.filter(pt => {
    pt.life -= dt;
    if (pt.life <= 0) return false;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 700 * DPR() * dt;
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, 3.5 * DPR(), 3.5 * DPR());
    ctx.globalAlpha = 1;
    return true;
  });
}

function drawNitroFX(perfect) {
  const a = perfect ? 0.22 : 0.12;
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.85);
  g.addColorStop(0, 'rgba(0,190,255,0)');
  g.addColorStop(1, perfect ? `rgba(255,200,60,${a})` : `rgba(0,180,255,${a + Math.random() * 0.06})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawShockwave(t) {
  const r = t * H * 0.9;
  ctx.strokeStyle = `rgba(120,230,255,${(1 - t) * 0.9})`;
  ctx.lineWidth = 26 * DPR() * (1 - t) + 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.55, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.5})`;
  ctx.lineWidth = 8 * DPR() * (1 - t);
  ctx.beginPath(); ctx.arc(W / 2, H * 0.55, r * 0.86, 0, Math.PI * 2); ctx.stroke();
}
function drawSpeedLines(alpha) {
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2 * DPR();
  for (let i = 0; i < 15; i++) {
    const a = Math.random() * Math.PI * 2;
    const r1 = W * 0.24 + Math.random() * W * 0.22;
    const r2 = r1 + 70 * DPR() * (0.5 + alpha);
    const cx = W / 2, cy = H * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.7);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.7);
    ctx.stroke();
  }
}

/* ---------------- MENU ---------------- */
function renderCarPreview() {
  const preset = CARS[carIdx];
  localStorage.setItem('al_car', carIdx);
  const c = $('car-canvas'), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  drawSideCar(g, 170, 128, 260, preset.body, preset.accent);
  $('car-name').textContent = preset.name;
  $('car-class').textContent = preset.cls;
  $('car-class').style.background =
    preset.cls === 'S' ? 'linear-gradient(180deg,#ff4081,#c2185b)' :
    preset.cls === 'A' ? 'linear-gradient(180deg,#b06cff,#7c3ad8)' :
    preset.cls === 'B' ? 'linear-gradient(180deg,#ffb400,#e06a00)' :
                          'linear-gradient(180deg,#4dc8ff,#0078e0)';
  $('stat-speed').style.width = Math.min(100, preset.top / 1.15 * 100) + '%';
  $('stat-accel').style.width = Math.min(100, preset.accel / 1.1 * 100) + '%';
  $('stat-nitro').style.width = Math.min(100, preset.nitroStat / 1.1 * 100) + '%';
  $('credits-value').textContent = (+(localStorage.getItem('al_credits') || 0)).toLocaleString();
}

function drawSideCar(g, x, y, w, color, accent) {
  const h = w * 0.26;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath(); g.ellipse(x, y + 3, w * 0.52, 7, 0, 0, Math.PI * 2); g.fill();
  // low wide body
  const grad = g.createLinearGradient(x, y - h * 1.4, x, y);
  grad.addColorStop(0, shade(color, 35)); grad.addColorStop(0.7, color); grad.addColorStop(1, shade(color, -55));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x - w * 0.5, y - h * 0.1);
  g.lineTo(x - w * 0.5, y - h * 0.75);
  g.quadraticCurveTo(x - w * 0.48, y - h * 0.95, x - w * 0.28, y - h * 0.95);
  g.lineTo(x + w * 0.2, y - h * 0.9);
  g.quadraticCurveTo(x + w * 0.42, y - h * 0.85, x + w * 0.5, y - h * 0.6);
  g.lineTo(x + w * 0.5, y - h * 0.05);
  g.lineTo(x - w * 0.5, y - h * 0.05);
  g.closePath(); g.fill();
  // cabin (sleek)
  g.fillStyle = '#0c1522';
  g.beginPath();
  g.moveTo(x - w * 0.2, y - h * 0.93);
  g.quadraticCurveTo(x - w * 0.05, y - h * 1.55, x + w * 0.12, y - h * 1.5);
  g.quadraticCurveTo(x + w * 0.24, y - h * 1.45, x + w * 0.3, y - h * 0.92);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(170,215,255,.35)';
  g.beginPath();
  g.moveTo(x - w * 0.13, y - h * 1.0);
  g.quadraticCurveTo(x - w * 0.02, y - h * 1.42, x + w * 0.1, y - h * 1.38);
  g.lineTo(x + w * 0.12, y - h * 1.0);
  g.closePath(); g.fill();
  // accent stripe
  g.fillStyle = accent;
  g.fillRect(x - w * 0.46, y - h * 0.55, w * 0.92, h * 0.12);
  // spoiler
  g.fillStyle = shade(color, -65);
  g.fillRect(x - w * 0.42, y - h * 1.15, w * 0.24, h * 0.08);
  g.fillRect(x - w * 0.36, y - h * 1.12, w * 0.04, h * 0.2);
  // wheels
  for (const wx of [x - w * 0.31, x + w * 0.3]) {
    g.fillStyle = '#14161c';
    g.beginPath(); g.arc(wx, y - h * 0.15, h * 0.42, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#454d59';
    g.beginPath(); g.arc(wx, y - h * 0.15, h * 0.18, 0, Math.PI * 2); g.fill();
  }
  // lights
  g.fillStyle = '#fff3b0'; g.fillRect(x + w * 0.47, y - h * 0.55, w * 0.035, h * 0.14);
  g.fillStyle = '#ff2e2e'; g.fillRect(x - w * 0.5, y - h * 0.55, w * 0.03, h * 0.12);
}

$('car-prev').onclick = () => { AudioSys.init(); carIdx = (carIdx + CARS.length - 1) % CARS.length; AudioSys.beep(700, 0.06, 0.15); renderCarPreview(); };
$('car-next').onclick = () => { AudioSys.init(); carIdx = (carIdx + 1) % CARS.length; AudioSys.beep(900, 0.06, 0.15); renderCarPreview(); };
$('btn-play').onclick = () => { AudioSys.init(); startRace(); };
$('btn-again').onclick = () => { startRace(); };
$('btn-garage').onclick = () => {
  $('results').classList.add('hidden');
  $('menu').classList.remove('hidden');
  state = 'menu'; resetStats(); renderCarPreview();
};
$('btn-mute').onclick = () => {
  AudioSys.init();
  AudioSys.setMuted(!AudioSys.muted);
  $('btn-mute').textContent = AudioSys.muted ? '🔇' : '🔊';
};

/* ---------------- RACE FLOW ---------------- */
let countdownT = 0, lastCount = -1;

function startRace() {
  buildTrack(); addTraffic(); spawnRacers();
  player = makePlayer();
  resetStats();
  for (const c of cars) c.wasAhead = relZ(c.z, playerWorldZ()) > 0;
  for (const r of racers) r.wasAhead = true;
  particles = [];

  $('menu').classList.add('hidden');
  $('results').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('touch-controls').classList.remove('hidden');
  hudTick = 1; // force HUD refresh on first frame (timer shows 00:00 during countdown)
  state = 'countdown';
  countdownT = 3.6; lastCount = -1;
}

function updateCountdown(dt) {
  countdownT -= dt;
  const n = Math.ceil(countdownT - 0.6);
  const el = $('countdown');
  if (countdownT <= 0.6 && lastCount !== 0) {
    lastCount = 0;
    el.textContent = 'GO!'; el.className = 'go';
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    AudioSys.beep(1180, 0.5, 0.4, 'sawtooth');
    setTimeout(() => el.classList.add('hidden'), 900);
    state = 'race';
  } else if (countdownT > 0.6 && n >= 1 && n <= 3 && n !== lastCount) {
    lastCount = n;
    el.textContent = n; el.className = '';
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    el.classList.remove('hidden');
    AudioSys.beep(660, 0.18, 0.4);
  }
}

/* ---------------- MAIN LOOP ---------------- */
let lastTime = performance.now(), accum = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  skyOffset += dt * (0.2 + player.speed / CFG.maxSpeed * 2);

  switch (state) {
    case 'menu':
      attract(dt);
      break;
    case 'countdown':
      updateCountdown(dt);
      for (const r of racers) updateRacer(r, dt * 0.2); // idle creep
      break;
    case 'race':
      accum += dt;
      while (accum >= STEP) { update(STEP); accum -= STEP; if (state !== 'race') { accum = 0; break; } }
      updateHUD(dt);
      break;
    case 'finish':
      update(dt); // player cruises, no input
      updateHUD(dt);
      break;
    case 'results':
      attractSlow(dt);
      break;
  }
  if (segments.length) render(dt);
}

function attract(dt) {
  if (!segments.length) { buildTrack(); addTraffic(); }
  if (!racers.length) spawnRacers();
  player.speed = lerp(player.speed, CFG.maxSpeed * 0.4, 1 - Math.exp(-dt));
  player.z = (player.z + player.speed * dt) % trackLength;
  player.offset = Math.sin(performance.now() / 2600) * 0.35;
  updateTraffic(dt);
  for (const r of racers) updateRacer(r, dt);
  AudioSys.engine(0.4, false, false);
}
function attractSlow(dt) {
  player.speed = lerp(player.speed, CFG.maxSpeed * 0.25, 1 - Math.exp(-dt));
  player.z = (player.z + player.speed * dt) % trackLength;
  player.offset = lerp(player.offset, 0, 1 - Math.exp(-dt * 2));
  updateTraffic(dt);
  for (const r of racers) updateRacer(r, dt);
}

/* ---------------- INIT ---------------- */
buildTrack(); addTraffic(); spawnRacers();
player = makePlayer();
renderCarPreview();
requestAnimationFrame(frame);
