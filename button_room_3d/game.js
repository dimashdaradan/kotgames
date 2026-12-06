/* =========================================================
   THE BUTTON ROOM 3D — Roblox-style survival escape
   50 identical SECRET RED BUTTONS. You never know what a
   press gives: items, coins, duds… or a trap. Press enough
   buttons to unlock the escape door — and get out alive.
   ========================================================= */
(() => {
  "use strict";

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = arr => arr[randi(0, arr.length - 1)];
  const pickWeighted = arr => {
    let total = 0;
    for (const [, w] of arr) total += w;
    let r = Math.random() * total;
    for (const [v, w] of arr) { if ((r -= w) <= 0) return v; }
    return arr[0][0];
  };

  // ---------- audio ----------
  const AudioSys = {
    ctx: null, muted: false,
    ensure() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    },
    beep(freq, dur = 0.12, type = "square", vol = 0.14, slide = 0) {
      if (this.muted || !this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    },
    press()  { this.beep(240, 0.08, "square", 0.2, -80); },
    item()   { this.beep(660, 0.09, "triangle", 0.16); setTimeout(() => this.beep(990, 0.12, "triangle", 0.14), 80); },
    legend() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.beep(f, 0.14, "triangle", 0.15), i * 85)); },
    coins()  { this.beep(1100, 0.06, "triangle", 0.12); setTimeout(() => this.beep(1500, 0.08, "triangle", 0.1), 55); setTimeout(() => this.beep(1800, 0.1, "triangle", 0.09), 110); },
    bad()    { this.beep(150, 0.3, "sawtooth", 0.2, -90); },
    boom()   { this.beep(80, 0.5, "sawtooth", 0.3, -40); this.beep(45, 0.6, "square", 0.22, -15); },
    shot()   { this.beep(320, 0.07, "square", 0.14, -180); },
    laser()  { this.beep(880, 0.06, "sawtooth", 0.1, -400); },
    swing()  { this.beep(180, 0.09, "triangle", 0.15, 120); },
    hurt()   { this.beep(110, 0.18, "sawtooth", 0.25, -50); },
    door()   { this.beep(400, 0.2, "triangle", 0.16, 200); setTimeout(() => this.beep(600, 0.3, "triangle", 0.15, 150), 180); },
    drink()  { this.beep(500, 0.08, "triangle", 0.14, 200); setTimeout(() => this.beep(700, 0.1, "triangle", 0.12, 150), 90); },
    freeze() { this.beep(1400, 0.25, "sine", 0.14, -900); },
  };

  // ---------- persistent meta ----------
  const SAVE_KEY = "button_room_3d_save";
  let meta = { coins: 0, luck: 0, slots: 3, armor: 0, revives: 0, bestPresses: 0, escapes: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d.bestWave && !d.bestPresses) d.bestPresses = d.bestWave; // migrate old saves
      meta = Object.assign(meta, d);
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch (e) {} }
  setInterval(save, 5000);

  // ---------- items ----------
  const ITEMS = {
    fists:      { name: "Fists",            emoji: "👊", type: "melee",   dmg: 12, rate: 2.5, range: 2.4, uses: Infinity, color: 0xffcf9e },
    pistol:     { name: "Pistol",           emoji: "🔫", type: "gun",     dmg: 14, rate: 3,   range: 40,  uses: 30,  color: 0x9aa7b8 },
    soup:       { name: "Golden Soup",      emoji: "🍲", type: "heal",    heal: 60, uses: 1,  color: 0xffd23e },
    soda:       { name: "Speed Soda",       emoji: "🥤", type: "speed",   dur: 12, uses: 1,  color: 0x7cf0ff },
    laser:      { name: "Laser Gun",        emoji: "🔫", type: "gun",     dmg: 10, rate: 7,   range: 45,  uses: 60,  color: 0x3aa0ff },
    mace:       { name: "Chain Mace",       emoji: "🔨", type: "melee",   dmg: 45, rate: 1.2, range: 3.4, uses: 25,  color: 0x8d99a8 },
    freezeG:    { name: "Freeze Grenade",   emoji: "🧊", type: "grenade", fx: "freeze", uses: 1, color: 0x9fe8ff },
    superPot:   { name: "Super Potion",     emoji: "🧪", type: "dmgBuff", mult: 1.5, dur: 25, uses: 1, color: 0xff5577 },
    flame:      { name: "Flamethrower",     emoji: "🔥", type: "flame",   dmg: 9, rate: 10,  range: 9,  uses: 100, color: 0xff7a3a },
    ironSkin:   { name: "Iron Skin Potion", emoji: "🛡️", type: "armorBuff", mult: 0.5, dur: 25, uses: 1, color: 0x8fd0ff },
    laserRifle: { name: "Laser Rifle",      emoji: "⚡", type: "gun",     dmg: 40, rate: 4,   range: 60, uses: 25,  color: 0xffd23e },
    holyG:      { name: "Holy Grenade",     emoji: "💥", type: "grenade", fx: "boom", dmg: 150, uses: 1, color: 0xffe9a3 },
    timeG:      { name: "Time-Stop Grenade", emoji: "⏳", type: "grenade", fx: "time", uses: 1, color: 0xb45cff },
    camera:     { name: "Camera",           emoji: "📷", type: "camera",  uses: Infinity, color: 0x555f6e },
    photo:      { name: "Photo",            emoji: "🖼️", type: "photo",   uses: Infinity, color: 0xd9d9e4 },
  };
  const POOLS = {
    common:    ["pistol", "soup", "soda"],
    rare:      ["laser", "mace", "freezeG", "superPot"],
    epic:      ["flame", "ironSkin", "freezeG"],
    legendary: ["holyG", "timeG", "laserRifle"],
  };
  const RARITIES = {
    common:    { name: "Common",    color: "#35d158" },
    rare:      { name: "Rare",      color: "#3aa0ff" },
    epic:      { name: "Epic",      color: "#b45cff" },
    legendary: { name: "Legendary", color: "#ffd23e" },
  };
  function rollItemRarity() {
    const lf = 1 + 0.3 * meta.luck;
    return pickWeighted([
      ["common", 45], ["rare", 27], ["epic", 16 * lf], ["legendary", 7 * lf],
    ]);
  }

  // ---------- three.js setup ----------
  const canvas = $("game");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d14);
  scene.fog = new THREE.Fog(0x0b0d14, 30, 85);
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 200);

  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x1a1c28, 0.85);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(12, 30, 8);
  scene.add(dir);
  const muzzleLight = new THREE.PointLight(0xffdd88, 0, 14);
  camera.add(muzzleLight);
  muzzleLight.position.set(0.3, -0.2, -0.8);
  scene.add(camera);

  const ROOM = 22; // half-size => 44x44 small room packed with 50 red buttons
  const WALL_H = 11;

  // floor
  {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#232633";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#262a3a";
    g.fillRect(0, 0, 128, 128);
    g.fillRect(128, 128, 128, 128);
    g.strokeStyle = "#323852";
    g.lineWidth = 6;
    g.strokeRect(0, 0, 256, 256);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = `rgba(255,255,255,${rand(0.015, 0.05)})`;
      g.fillRect(rand(0, 240), rand(0, 240), rand(4, 26), rand(2, 5));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM * 2, ROOM * 2),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
  }

  // walls + neon strips
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x2a2e42 });
  const wallGeo = new THREE.PlaneGeometry(ROOM * 2, WALL_H);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0x39e6ff });
  [[0, -ROOM, 0], [0, ROOM, Math.PI], [-ROOM, 0, Math.PI / 2], [ROOM, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const w = new THREE.Mesh(wallGeo, wallMat);
    w.position.set(x, WALL_H / 2, z);
    w.rotation.y = ry;
    scene.add(w);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, 0.35), neonMat);
    strip.position.set(x, WALL_H - 0.9, z);
    strip.rotation.y = ry;
    scene.add(strip);
  });
  // ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM * 2, ROOM * 2), new THREE.MeshLambertMaterial({ color: 0x1a1d2a }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = WALL_H;
  scene.add(ceil);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ color: 0xdff3ff }));
    p.rotation.x = Math.PI / 2;
    p.position.set(i * 9, WALL_H - 0.05, j * 9);
    scene.add(p);
  }

  // escape door (north wall)
  const doorGroup = new THREE.Group();
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x3a2030, emissive: 0xff2020, emissiveIntensity: 0.7 });
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5, 0.4), doorMat);
  doorMesh.position.y = 2.5;
  doorGroup.add(doorMesh);
  doorGroup.position.set(0, 0, -ROOM + 0.3);
  scene.add(doorGroup);
  let doorOpen = false;

  // ---------- hidden word wall (TOP SECRET #2 target) ----------
  const PANEL_POS = new THREE.Vector3(ROOM - 0.32, 2.6, 0);
  let panelMat;
  {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#101218";
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 40; i++) { // grime
      g.fillStyle = `rgba(255,255,255,${rand(0.01, 0.04)})`;
      g.fillRect(rand(0, 500), rand(0, 250), rand(4, 30), rand(2, 5));
    }
    g.save();
    g.translate(256, 128);
    g.rotate(-0.06);
    g.font = "bold 110px 'Courier New', monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255,60,60,.9)";
    g.shadowBlur = 26;
    g.fillStyle = "#ff3030";
    g.fillText("HACK", 0, 0);
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    panelMat = new THREE.MeshBasicMaterial({ map: tex, color: 0x2a2a30 }); // dim until revealed
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), panelMat);
    panel.position.copy(PANEL_POS);
    panel.rotation.y = -Math.PI / 2;
    scene.add(panel);
  }

  // ---------- the safe (TOP SECRET #3 target) ----------
  const SAFE_POS = { x: -12, z: -ROOM + 1.5 };
  {
    const safeMat = new THREE.MeshStandardMaterial({ color: 0x3a4152, metalness: 0.85, roughness: 0.4 });
    const safe = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 1.5), safeMat);
    safe.position.set(SAFE_POS.x, 0.9, SAFE_POS.z);
    scene.add(safe);
    // front face details: handle + hinge strips + tiny status light
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x9aa7b8, metalness: 0.9, roughness: 0.3 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), handleMat);
    handle.position.set(SAFE_POS.x + 0.3, 0.9, SAFE_POS.z - 0.78);
    scene.add(handle);
    for (const hy of [0.35, 1.45]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.08), handleMat);
      hinge.position.set(SAFE_POS.x - 0.6, hy, SAFE_POS.z - 0.78);
      scene.add(hinge);
    }
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    light.position.set(SAFE_POS.x - 0.25, 1.55, SAFE_POS.z - 0.78);
    scene.add(light);
  }

  // ---------- particles (single Points cloud) ----------
  const P_MAX = 700;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(P_MAX * 3);
  const pCol = new Float32Array(P_MAX * 3);
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const pPoints = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(pPoints);
  const parts = [];
  function addParticles(x, y, z, colorHex, n = 12, spd = 5, life = 0.7, grav = -6) {
    const c = new THREE.Color(colorHex);
    for (let i = 0; i < n; i++) {
      if (parts.length >= P_MAX) parts.shift();
      const a = rand(0, Math.PI * 2), b = rand(-1, 1), s = rand(spd * 0.3, spd);
      parts.push({
        x, y, z,
        vx: Math.cos(a) * s * Math.sqrt(1 - b * b), vy: b * s + spd * 0.35, vz: Math.sin(a) * s * Math.sqrt(1 - b * b),
        life: rand(life * 0.6, life), r: c.r, g: c.g, b: c.b, grav,
      });
    }
  }

  // ---------- 50 secret red buttons ----------
  const buttons = [];
  const buttonsGroup = new THREE.Group();
  scene.add(buttonsGroup);
  const RED = 0xe03030;

  function makeButton(x, z, onWall, wallRy, gold, yOff) {
    const grp = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1b1d26, metalness: 0.85, roughness: 0.35 });
    // every button is the SAME glossy red — the outcome is the secret
    const capMat = new THREE.MeshStandardMaterial({
      color: RED, emissive: RED, emissiveIntensity: 0.8,
      metalness: 0.2, roughness: 0.12,
    });
    let cap, housing = null;
    if (onWall) {
      housing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.35), metalMat);
      housing.position.z = 0.02;
      grp.add(housing);
      cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.2, 18), capMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.z = 0.26;
      grp.add(cap);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      dome.scale.y = 0.5;
      dome.position.y = 0.1;
      cap.add(dome);
      grp.position.set(x, 1.7, z);
      grp.rotation.y = wallRy;
    } else {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.1, 12), new THREE.MeshLambertMaterial({ color: 0x2a2e44 }));
      ped.position.y = 0.55;
      grp.add(ped);
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.42, 16), metalMat);
      housing.position.y = 1.28;
      grp.add(housing);
      cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.2, 18), capMat);
      cap.position.y = 1.58;
      grp.add(cap);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      dome.scale.y = 0.5;
      dome.position.y = 0.1;
      cap.add(dome);
      grp.position.set(x, yOff || 0, z);
    }
    if (gold) {
      // TOP SECRET: gold ring + gold pin lights around the dome
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd23e, emissive: 0x9a7508, metalness: 0.9, roughness: 0.25 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(onWall ? 0.47 : 0.39, 0.045, 8, 24), goldMat);
      if (onWall) { ring.rotation.y = Math.PI / 2; ring.position.z = 0.26; }
      else ring.position.y = 0.1;
      cap.add(ring);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd23e }));
      beacon.position.set(onWall ? 0 : 0.5, onWall ? 0.5 : 0, onWall ? 0.55 : 0.1);
      (onWall ? housing : cap).add(beacon);
    }
    const b = {
      grp, cap, capMat, x: grp.position.x, z: grp.position.z, onWall: !!onWall,
      baseY: cap.position.y, cool: 0, coolMax: 1, pulse: rand(0, 6), pressAnim: 0,
      secret: gold ? null : null, // set by caller
    };
    b.grp.traverse(o => o.userData.button = b);
    buttonsGroup.add(grp);
    buttons.push(b);
    return b;
  }

  function spawnButtons() {
    buttonsGroup.clear();
    buttons.length = 0;
    // 42 floor pedestals on a jittered grid
    const cells = [];
    const colX = 8, rowZ = 6;
    const xStep = (2 * (ROOM - 6)) / (colX - 1);
    const zStep = (2 * (ROOM - 7)) / (rowZ - 1);
    for (let i = 0; i < colX; i++) {
      for (let j = 0; j < rowZ; j++) {
        const x = -(ROOM - 6) + i * xStep + rand(-1.1, 1.1);
        const z = -(ROOM - 7) + j * zStep + rand(-1.3, 1.3);
        if (Math.hypot(x - 0, z - 4) < 4.5) continue; // keep spawn clear
        cells.push([x, z]);
      }
    }
    for (let i = 0; i < 42 && cells.length; i++) {
      const [x, z] = cells.shift();
      makeButton(x, z, false);
    }
    // 8 wall buttons (2 per wall) = 50 total
    const w = ROOM - 0.25;
    makeButton(-9, -w, true, 0); makeButton(9, -w, true, 0);
    makeButton(-9, w, true, Math.PI); makeButton(9, w, true, Math.PI);
    makeButton(-w, -9, true, Math.PI / 2); makeButton(-w, 9, true, Math.PI / 2);
    makeButton(w, -9, true, -Math.PI / 2); makeButton(w, 9, true, -Math.PI / 2);

    // --- 3 TOP SECRET buttons (gold ring) ---
    // #1 CAMERA — a floor pedestal among the others
    const camCell = cells.pop();
    if (camCell) {
      const b = makeButton(camCell[0], camCell[1], false, 0, true);
      b.secret = "camera";
    }
    // #2 WALL CODE — mounted on the wall right beside the hidden word
    const wb = makeButton(w, -4.2, true, -Math.PI / 2, true);
    wb.secret = "wallcode";
    // #3 SAFE — on top of the safe
    const sb = makeButton(SAFE_POS.x + 0.35, SAFE_POS.z, false, 0, true, 1.8);
    sb.secret = "safe";
  }

  // ---------- player ----------
  const player = {
    pos: new THREE.Vector3(0, 0, 4),
    vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, // facing the door (-Z)
    radius: 0.45, onGround: true,
    hp: 100, maxHp: 100,
    speedT: 0, dmgBuffT: 0, armorBuffT: 0,
    kills: 0, presses: 0,
  };
  function recalcMaxHp() { player.maxHp = 100 + 25 * meta.armor; }

  // viewmodel weapon
  const viewGroup = new THREE.Group();
  camera.add(viewGroup);
  viewGroup.position.set(0.38, -0.34, -0.65);
  const gunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.8), new THREE.MeshLambertMaterial({ color: 0x9aa7b8, emissive: 0x222222 }));
  const handMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshLambertMaterial({ color: 0xffcf9e }));
  handMesh.position.z = 0.45;
  viewGroup.add(gunMesh, handMesh);
  let recoil = 0, swingT = 0;

  // ---------- inventory ----------
  let inv = [], sel = 0, invDirty = true;
  function resetInventory() {
    inv = new Array(meta.slots).fill(null);
    inv[0] = { id: "fists", uses: Infinity };
    sel = 0;
    invDirty = true;
  }
  function addSlot() {
    while (inv.length < meta.slots) inv.push(null);
    invDirty = true;
  }
  function giveItem(id, rarity) {
    const def = ITEMS[id];
    let idx = inv.findIndex(s => !s);
    if (idx === -1) {
      idx = sel === 0 ? 1 : sel;
      ticker(`🎒 Inventory full — replaced ${inv[idx] ? ITEMS[inv[idx].id].name : "slot"} with ${def.name}!`);
    }
    inv[idx] = { id, uses: def.uses, rarity };
    sel = idx;
    invDirty = true;
    const r = RARITIES[rarity];
    if (rarity === "legendary") {
      banner(`🌟 LEGENDARY ${def.emoji} ${def.name}!`);
      AudioSys.legend();
    } else {
      banner(`🎁 Got ${def.emoji} ${def.name} <span style="color:${r.color}">(${r.name})</span>`);
      AudioSys.item();
    }
  }
  function consumeSelected() {
    const it = inv[sel];
    if (!it) return;
    it.uses--;
    if (it.uses <= 0 && it.id !== "fists") {
      ticker(`💔 ${ITEMS[it.id].name} broke! Press more buttons for loot.`);
      inv[sel] = null;
    }
    invDirty = true;
  }

  // ---------- grenades ----------
  const grenades = [];
  const grenGeo = new THREE.SphereGeometry(0.22, 8, 8);

  // ---------- run state ----------
  const run = { active: false, over: false, code: "0000" };
  const progress = { camera: false, wallActive: false, photo: false, safeOpen: false };

  function startRun() {
    grenades.forEach(g => scene.remove(g.m)); grenades.length = 0;
    run.active = true; run.over = false;
    run.code = String(randi(1000, 9999));
    progress.camera = false; progress.wallActive = false; progress.photo = false; progress.safeOpen = false;
    panelMat.color.setHex(0x2a2a30); // hidden word dim until the wall button is pressed
    player.pos.set(0, 0, 4);
    player.vel.set(0, 0, 0);
    player.yaw = 0; player.pitch = 0;
    recalcMaxHp();
    player.hp = player.maxHp;
    player.kills = 0; player.presses = 0;
    player.speedT = player.dmgBuffT = player.armorBuffT = 0;
    resetInventory();
    spawnButtons();
    doorOpen = false;
    doorMat.emissive.setHex(0xff2020);
    blackoutT = 0; gravityT = 0;
    updateHUD();
    ticker("50 secret red buttons. Press them all… if you dare.");
  }

  // ---------- input ----------
  const keys = {};
  let mouseDown = false, locked = false;
  let lastShot = -1;

  function keyName(e) {
    const c = e.code || "";
    if (c.startsWith("Key") && c.length === 4) return c[3].toLowerCase();
    if (c.startsWith("Digit") && c.length === 6) return c.slice(5);
    return (e.key || "").toLowerCase();
  }

  document.addEventListener("pointerlockchange", () => {
    locked = document.pointerLockElement === canvas;
    $("pausedHint").classList.toggle("hidden", locked || !run.active || isOverlayOpen() || run.over);
  });
  canvas.addEventListener("mousedown", e => {
    if (!run.active || run.over || isOverlayOpen()) return;
    if (e.button === 0) {
      const it = inv[sel];
      if (it && it.id === "camera") { photograph(); return; }
      if (it && it.id === "photo") { openPhoto(); return; }
      const ray = new THREE.Raycaster();
      ray.setFromCamera({ x: 0, y: 0 }, camera);
      const hits = ray.intersectObjects(buttonsGroup.children, true);
      if (hits.length && hits[0].distance < 6 && hits[0].object.userData.button.cool <= 0) {
        pressButton(hits[0].object.userData.button);
        return;
      }
      mouseDown = true;
    }
    if (!locked) tryLock();
  });
  addEventListener("mouseup", () => mouseDown = false);
  addEventListener("mousemove", e => {
    if (!locked) return;
    player.yaw -= e.movementX * 0.0023;
    player.pitch = clamp(player.pitch - e.movementY * 0.0023, -1.45, 1.45);
  });
  addEventListener("wheel", e => {
    if (!run.active) return;
    sel = (sel + (e.deltaY > 0 ? 1 : -1) + inv.length) % inv.length;
    invDirty = true;
  });
  addEventListener("keydown", e => {
    const k = keyName(e);
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!run.active) return;
    if (k === "e") tryPressNearest();
    if (k === "f") photograph();
    if (k === "p") { $("photoOverlay").classList.contains("hidden") ? openPhoto() : closePhoto(); }
    if (k === "b") toggleShop();
    if (k === "h") toggleHelp();
    if (k === "m") toggleMute();
    const n = parseInt(k);
    if (n >= 1 && n <= 8 && n <= inv.length) { sel = n - 1; invDirty = true; }
  });
  addEventListener("keyup", e => keys[keyName(e)] = false);

  // ---------- press & outcomes ----------
  function tryPressNearest() {
    let best = null, bd = 2.6;
    for (const b of buttons) {
      if (b.cool > 0) continue;
      const d = Math.hypot(player.pos.x - b.x, player.pos.z - b.z);
      if (d < bd) { bd = d; best = b; }
    }
    if (best) pressButton(best);
  }
  function pressButton(b) {
    b.cool = b.secret ? 2 : rand(2.5, 5);
    b.coolMax = b.cool;
    b.pressAnim = 1;
    player.presses++;
    AudioSys.press();
    addParticles(b.x, b.onWall ? 1.7 : (b.secret === "safe" ? 2.4 : 1.6), b.z, b.secret ? 0xffd23e : 0xff4040, 14, 4, 0.7);
    if (b.secret) handleSecret(b.secret);
    else applyOutcome();
    updateHUD();
  }

  function handleSecret(kind) {
    if (kind === "camera") {
      if (!progress.camera) {
        progress.camera = true;
        giveItem("camera", "rare");
        banner("📷 TOP SECRET #1 — CAMERA acquired!");
        ticker("📷 Camera in inventory. Now find the hidden word on a wall…");
        AudioSys.item();
      } else {
        banner("📷 Camera already yours!");
      }
    } else if (kind === "wallcode") {
      if (!progress.camera) {
        banner("🧪 A hidden word projector… but you have nothing to capture it with!");
        ticker("🧪 Find the CAMERA secret button first!");
        AudioSys.bad();
        return;
      }
      progress.wallActive = true;
      panelMat.color.setHex(0xffffff); // the word HACK lights up
      banner('🧪 TOP SECRET #2 — the wall shows "HACK"… photograph it! (F)');
      AudioSys.event ? AudioSys.item() : null;
      ticker('📸 Aim at the glowing word and press F.');
    } else if (kind === "safe") {
      openKeypad();
    }
  }

  // ---------- photograph the hidden word ----------
  function photograph() {
    if (!run.active || run.over || isOverlayOpen()) return;
    if (!progress.camera) { ticker("📷 You need to find the CAMERA secret button first."); return; }
    if (!progress.wallActive) { ticker("🧱 Nothing to photograph yet… find the wall secret button."); return; }
    const toP = new THREE.Vector3().subVectors(PANEL_POS, camera.position);
    const d = toP.length();
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    if (d > 14 || fwd.dot(toP.normalize()) < 0.78) {
      ticker("📷 Aim the camera at the glowing word on the wall (get closer).");
      return;
    }
    // shutter!
    const f = $("flash");
    f.classList.remove("go");
    void f.offsetWidth;
    f.classList.add("go");
    AudioSys.beep(1600, 0.05, "square", 0.2);
    setTimeout(() => AudioSys.beep(900, 0.08, "square", 0.15), 60);
    if (!progress.photo) {
      progress.photo = true;
      giveItem("photo", "epic");
      banner("📸 PHOTO ACQUIRED! Press P to view it.");
    } else {
      ticker("📸 Photo retaken. Press P to view.");
    }
  }

  function openPhoto() {
    if (!progress.photo) { ticker("🖼️ You don't have a photo yet. Photograph the wall word! (F)"); return; }
    $("photoCode").innerHTML = "CODE: <b>" + run.code + "</b>";
    $("photoOverlay").classList.remove("hidden");
    if (locked) document.exitPointerLock();
  }
  function closePhoto() { $("photoOverlay").classList.add("hidden"); }
  $("photoCloseBtn").onclick = closePhoto;

  // ---------- safe keypad ----------
  let keypadEntry = "";
  function openKeypad() {
    keypadEntry = "";
    renderKeypad();
    $("keypadMsg").innerHTML = "&nbsp;";
    $("keypadOverlay").classList.remove("hidden");
    if (locked) document.exitPointerLock();
  }
  function closeKeypad() { $("keypadOverlay").classList.add("hidden"); }
  function renderKeypad() {
    const disp = keypadEntry.padEnd(4, "·").split("").join(" ");
    $("keypadDisplay").textContent = disp;
    const grid = $("keypadGrid");
    if (!grid.childElementCount) {
      const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "ok"];
      for (const k of keys) {
        const btn = document.createElement("button");
        if (k === "ok") { btn.textContent = "✅"; btn.className = "ok"; btn.onclick = submitCode; }
        else if (k === "clear") { btn.textContent = "⌫"; btn.className = "clear"; btn.onclick = () => { keypadEntry = keypadEntry.slice(0, -1); renderKeypad(); }; }
        else { btn.textContent = k; btn.onclick = () => { if (keypadEntry.length < 4) { keypadEntry += k; AudioSys.beep(700, 0.05, "square", 0.1); renderKeypad(); } }; }
        grid.appendChild(btn);
      }
    } else {
      // refresh display only
    }
  }
  function submitCode() {
    if (keypadEntry.length < 4) return;
    if (keypadEntry === run.code) {
      progress.safeOpen = true;
      AudioSys.legend();
      closeKeypad();
      banner("🔓 SAFE CRACKED — THE ESCAPE DOOR IS OPEN!");
      doorOpen = true;
      doorMat.emissive.setHex(0x20ff50);
      ticker("🔓 Correct code! RUN to the door!");
      updateHUD();
    } else {
      AudioSys.bad();
      const disp = $("keypadDisplay");
      disp.classList.add("denied");
      $("keypadMsg").textContent = "⛔ ACCESS DENIED";
      setTimeout(() => { disp.classList.remove("denied"); keypadEntry = ""; renderKeypad(); $("keypadMsg").innerHTML = "&nbsp;"; }, 700);
    }
  }
  $("keypadCloseBtn").onclick = closeKeypad;

  function applyOutcome() {
    const badF = 1 / (1 + 0.12 * meta.luck); // luck softens traps
    const outcome = pickWeighted([
      ["item", 50], ["trap", 18 * badF], ["dud", 10], ["coins", 10], ["double", 6], ["jackpot", 6],
    ]);

    switch (outcome) {
      case "dud": {
        AudioSys.press();
        addFloatLike(pick(["…nothing happened.", "click. click.", "bzzt… dud 💤", "the button hums softly.", "nope."]));
        ticker("💤 Dud button… nothing happened.");
        break;
      }
      case "item": {
        const rarity = rollItemRarity();
        giveItem(pick(POOLS[rarity]), rarity);
        break;
      }
      case "double": {
        const r1 = rollItemRarity();
        giveItem(pick(POOLS[r1]), r1);
        const r2 = rollItemRarity();
        giveItem(pick(POOLS[r2]), r2);
        banner("🎲 DOUBLE DROP!");
        break;
      }
      case "coins": {
        const c = randi(5, 15) + meta.luck * 2;
        meta.coins += c;
        AudioSys.coins();
        banner(`🪙 +${c} SLOT COINS!`);
        addParticles(player.pos.x, 1.2, player.pos.z, 0xffd23e, 20, 4, 0.8);
        ticker(`🪙 Found ${c} slot coins!`);
        break;
      }
      case "jackpot": {
        const rarity = rollItemRarity();
        const legendary = Math.random() < 0.5 || rarity === "legendary";
        const useR = legendary ? "legendary" : rarity;
        giveItem(pick(POOLS[useR]), useR);
        const c = randi(15, 40);
        meta.coins += c;
        banner(`🌟 SECRET JACKPOT! +🪙${c}`);
        AudioSys.legend();
        shake = 0.7;
        addParticles(player.pos.x, 1.4, player.pos.z, 0xffd23e, 45, 6, 1);
        addParticles(player.pos.x, 1.4, player.pos.z, 0xff4040, 20, 5, 0.9);
        ticker(`🌟 Jackpot! Legendary loot + ${c} coins!`);
        break;
      }
      case "trap": {
        AudioSys.bad();
        const trap = pickWeighted([
          ["explosion", 30], ["blackout", 22], ["gravity", 22], ["teleport", 26],
        ]);
        switch (trap) {
          case "explosion": {
            banner("💥 TRAP! EXPLOSION!");
            AudioSys.boom();
            shake = 1;
            addParticles(player.pos.x, 1, player.pos.z, 0xff7a3a, 40, 8, 0.9);
            hurtPlayer(15, true);
            break;
          }
          case "blackout":
            banner("🌑 BLACKOUT! The lights are gone…");
            blackoutT = 6;
            break;
          case "gravity":
            banner("🌀 GRAVITY SURGE! Everything floats!");
            gravityT = 8;
            break;
          case "teleport":
            banner("🌀 The button teleported you!");
            addParticles(player.pos.x, 1.2, player.pos.z, 0xb45cff, 20, 4, 0.7);
            player.pos.set(rand(-ROOM + 4, ROOM - 4), 0, rand(-ROOM + 5, ROOM - 4));
            addParticles(player.pos.x, 1.2, player.pos.z, 0xb45cff, 20, 4, 0.7);
            AudioSys.freeze();
            break;
        }
        ticker(`⚠️ Trap: ${trap}`);
        break;
      }
    }
  }
  function addFloatLike(txt) { banner(txt); }

  // ---------- shooting (visual fun — nothing to fight, but it feels great) ----------
  function tryShoot(now) {
    const it = inv[sel];
    const defId = it ? it.id : "fists";
    const def = ITEMS[defId];
    const rate = def.rate || 2.5;
    if (now - lastShot < 1 / rate) return;
    lastShot = now;
    recoil = 1;
    if (def.type === "camera") { photograph(); return; }
    if (def.type === "photo") { openPhoto(); return; }

    if (def.type === "gun") {
      defId === "laser" || defId === "laserRifle" ? AudioSys.laser() : AudioSys.shot();
      muzzleLight.color.setHex(defId === "laser" || defId === "laserRifle" ? 0x66ccff : 0xffdd88);
      muzzleLight.intensity = 2.2;
      // tracer puff downrange
      const dirV = new THREE.Vector3();
      camera.getWorldDirection(dirV);
      const far = player.pos.clone().add(new THREE.Vector3(dirV.x, 0, dirV.z).multiplyScalar(Math.min(def.range, 30)));
      addParticles(far.x, 1.6, far.z, defId === "laser" || defId === "laserRifle" ? 0x66ccff : 0xffee99, 4, 2, 0.3);
      if (it) consumeSelected();
    } else if (def.type === "melee") {
      AudioSys.swing();
      swingT = 1;
      if (it && it.id !== "fists") consumeSelected();
    } else if (def.type === "flame") {
      AudioSys.beep(90 + rand(-20, 20), 0.1, "sawtooth", 0.08);
      const dirV = new THREE.Vector3();
      camera.getWorldDirection(dirV);
      const d = rand(2, def.range);
      addParticles(player.pos.x + dirV.x * d, 1.2 + rand(0, 0.8), player.pos.z + dirV.z * d, pick([0xff7a3a, 0xffb03a, 0xffe066]), 3, 2, 0.5, 1);
      muzzleLight.color.setHex(0xff7a3a);
      muzzleLight.intensity = 1.6;
      if (it) { it.uses -= 1; if (it.uses <= 0) { ticker("🔥 Flamethrower out of fuel!"); inv[sel] = null; } invDirty = true; }
    } else if (def.type === "grenade") {
      AudioSys.swing();
      const dirV = new THREE.Vector3();
      camera.getWorldDirection(dirV);
      const m = new THREE.Mesh(grenGeo, new THREE.MeshLambertMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.5 }));
      m.position.copy(player.pos).add(new THREE.Vector3(0, 1.5, 0));
      scene.add(m);
      grenades.push({ m, fx: def.fx, dmg: def.dmg || 0, vel: dirV.clone().multiplyScalar(14).add(new THREE.Vector3(0, 4, 0)), t: 1.7 });
      consumeSelected();
    } else {
      // consumables
      if (!it) return;
      AudioSys.drink();
      const d = ITEMS[it.id];
      if (d.type === "heal") { player.hp = clamp(player.hp + d.heal, 0, player.maxHp); ticker(`🍲 +${d.heal} HP!`); }
      if (d.type === "speed") { player.speedT = d.dur; ticker("🥤 Speed boost!"); }
      if (d.type === "dmgBuff") { player.dmgBuffT = d.dur; ticker("🧪 Damage x1.5!"); }
      if (d.type === "armorBuff") { player.armorBuffT = d.dur; ticker("🛡️ Iron skin! -50% damage"); }
      addParticles(player.pos.x, 1.2, player.pos.z, d.color, 12, 3, 0.6);
      consumeSelected();
    }
  }

  function hurtPlayer(dmg, noArmor) {
    if (!run.active || run.over) return;
    const real = Math.round(dmg * (player.armorBuffT > 0 && !noArmor ? 0.5 : 1));
    player.hp -= real;
    AudioSys.hurt();
    $("vignette").style.opacity = 0.9;
    setTimeout(() => $("vignette").style.opacity = clamp((1 - player.hp / player.maxHp) * 0.55, 0, 0.55), 140);
    if (player.hp <= 0) {
      if (meta.revives > 0) {
        meta.revives--;
        player.hp = Math.round(player.maxHp * 0.6);
        banner("💛 REVIVE CARD USED!");
        save();
      } else {
        die();
      }
    }
    updateHUD();
  }

  function die() {
    run.over = true;
    player.hp = 0;
    AudioSys.boom();
    document.exitPointerLock();
    meta.bestPresses = meta.bestPresses || player.presses;
    save();
    $("endTitle").textContent = "YOU DIED";
    $("endTitle").style.color = "#ff5555";
    $("endStats").innerHTML =
      `Pressed <b>${player.presses}</b> secret buttons before the room got you<br>` +
      `🪙 Coins kept: <b>${meta.coins}</b> · Fastest escape ever: <b>${meta.bestPresses ? meta.bestPresses + " presses" : "not yet"}</b>`;
    $("retryBtn").textContent = "NEW RUN";
    $("continueBtn").classList.add("hidden");
    $("endOverlay").classList.remove("hidden");
  }

  function escapeWin() {
    run.over = true;
    AudioSys.legend();
    document.exitPointerLock();
    meta.bestPresses = meta.bestPresses ? Math.min(meta.bestPresses, player.presses) : player.presses;
    meta.escapes++;
    save();
    $("endTitle").textContent = "🚪 YOU ESCAPED!";
    $("endTitle").style.color = "#7CFC9A";
    $("endStats").innerHTML =
      `Escaped with <b>${player.presses}</b> button presses · Coins kept: <b>${meta.coins}</b><br>` +
      `Fastest escape ever: <b>${meta.bestPresses} presses</b> · Escapes: <b>${meta.escapes}</b>`;    $("retryBtn").textContent = "NEW RUN";
    $("continueBtn").classList.remove("hidden");
    $("endOverlay").classList.remove("hidden");
  }

  // ---------- escape door (opens only via the safe) ----------
  function updateDoor() {
    if (doorOpen && Math.abs(player.pos.z - (-ROOM + 1.6)) < 2.2 && Math.abs(player.pos.x) < 2.4) {
      escapeWin();
    }
  }

  // ---------- effects ----------
  let shake = 0, blackoutT = 0, gravityT = 0;

  // ---------- update ----------
  function update(dt, now) {
    // movement
    let mx = 0, mz = 0;
    if (keys["w"] || keys["arrowup"]) mz -= 1;
    if (keys["s"] || keys["arrowdown"]) mz += 1;
    if (keys["a"] || keys["arrowleft"]) mx -= 1;
    if (keys["d"] || keys["arrowright"]) mx += 1;
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    let wx = -sy * -mz + cy * mx;
    let wz = -cy * -mz - sy * mx;
    const l = Math.hypot(wx, wz);
    if (l > 0) { wx /= l; wz /= l; }
    const speed = 6.2 * (player.speedT > 0 ? 1.5 : 1);
    const accel = player.onGround ? 42 : 14;
    player.vel.x += wx * speed * accel * dt * 0.2;
    player.vel.z += wz * speed * accel * dt * 0.2;
    const fr = Math.pow(0.0002, dt);
    player.vel.x *= fr; player.vel.z *= fr;
    const hv = Math.hypot(player.vel.x, player.vel.z);
    if (hv > speed) { player.vel.x *= speed / hv; player.vel.z *= speed / hv; }

    // jump & gravity
    const grav = gravityT > 0 ? 8 : 26;
    if (keys[" "] && player.onGround) {
      player.vel.y = gravityT > 0 ? 9 : 8.4;
      player.onGround = false;
    }
    player.vel.y -= grav * dt;
    player.pos.y += player.vel.y * dt;
    if (player.pos.y <= 0) { player.pos.y = 0; player.vel.y = 0; player.onGround = true; }

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;

    const lim = ROOM - 0.7;
    player.pos.x = clamp(player.pos.x, -lim, lim);
    player.pos.z = clamp(player.pos.z, -lim, lim);
    // pedestal collision + safe collision
    for (const b of buttons) {
      if (b.onWall) continue;
      const dx = player.pos.x - b.x, dz = player.pos.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < 1 && d > 0.001) {
        player.pos.x = b.x + dx / d;
        player.pos.z = b.z + dz / d;
      }
    }
    {
      const sdx = player.pos.x - SAFE_POS.x, sdz = player.pos.z - SAFE_POS.z;
      const sd = Math.hypot(sdx, sdz);
      if (sd < 1.45 && sd > 0.001) {
        player.pos.x = SAFE_POS.x + sdx / sd * 1.45;
        player.pos.z = SAFE_POS.z + sdz / sd * 1.45;
      }
    }

    // timers
    if (player.speedT > 0) player.speedT -= dt;
    if (player.dmgBuffT > 0) player.dmgBuffT -= dt;
    if (player.armorBuffT > 0) player.armorBuffT -= dt;
    if (blackoutT > 0) blackoutT -= dt;
    if (gravityT > 0) gravityT -= dt;

    // lights dim during blackout
    const targetInt = blackoutT > 0 ? 0.12 : 0.85;
    hemi.intensity += (targetInt - hemi.intensity) * dt * 4;
    dir.intensity += ((blackoutT > 0 ? 0.05 : 0.7) - dir.intensity) * dt * 4;
    scene.fog.near = blackoutT > 0 ? 4 : 30;
    scene.fog.far = blackoutT > 0 ? 14 : 85;

    // shooting
    if (mouseDown && !run.over) tryShoot(now);
    muzzleLight.intensity *= Math.pow(0.001, dt);

    // buttons cooldown & pulse — every button stays RED at all times
    for (const b of buttons) {
      if (b.cool > 0) b.cool -= dt;
      if (b.pressAnim > 0) b.pressAnim -= dt * 4;
      const ready = b.cool <= 0;
      const t = now + b.pulse;
      if (ready) {
        b.capMat.color.setHex(RED);
        b.capMat.emissive.setHex(RED);
        b.capMat.emissiveIntensity = 0.65 + 0.35 * Math.sin(t * 5);
      } else {
        // pressed / cooling: deep dark red, clearly still a red button
        b.capMat.color.setHex(0x9c1a1a);
        b.capMat.emissive.setHex(0x5a0d0d);
        b.capMat.emissiveIntensity = 0.35;
      }
      const press = Math.max(0, b.pressAnim);
      b.cap.position.y = b.baseY - press * 0.1;
    }

    // grenades
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i];
      g.vel.y -= 20 * dt;
      g.m.position.addScaledVector(g.vel, dt);
      g.t -= dt;
      if (g.t <= 0 || g.m.position.y <= 0.2) {
        const p = g.m.position;
        scene.remove(g.m);
        grenades.splice(i, 1);
        if (g.fx === "boom") {
          AudioSys.boom(); shake = 1.2;
          addParticles(p.x, 0.8, p.z, 0xffd23e, 50, 10, 1);
          addParticles(p.x, 0.8, p.z, 0xff5522, 30, 7, 0.9);
          if (player.pos.distanceTo(p) < 5) hurtPlayer(25);
        } else if (g.fx === "time") {
          AudioSys.freeze();
          addParticles(p.x, 1, p.z, 0xb45cff, 60, 9, 1.2, -1);
          banner("⏳ TIME STOPPED! (for the vibes)");
        } else if (g.fx === "freeze") {
          AudioSys.freeze();
          addParticles(p.x, 1, p.z, 0x9fe8ff, 45, 7, 1);
          banner("🧊 Everything is frosty!");
        }
      }
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; }
    }
    const n = Math.min(parts.length, P_MAX);
    for (let i = 0; i < n; i++) {
      const p = parts[i];
      pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
      const f = clamp(p.life * 1.8, 0, 1);
      pCol[i * 3] = p.r * f; pCol[i * 3 + 1] = p.g * f; pCol[i * 3 + 2] = p.b * f;
    }
    pGeo.setDrawRange(0, n);
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;

    // door
    if (!run.over) updateDoor();

    if (shake > 0) shake = Math.max(0, shake - dt * 2);

    // camera
    const bob = Math.abs(Math.sin(now * 9)) * 0.05 * (hv > 1 ? 1 : 0);
    const shx = shake > 0 ? rand(-1, 1) * shake * 0.12 : 0;
    const shy = shake > 0 ? rand(-1, 1) * shake * 0.12 : 0;
    camera.position.set(player.pos.x + shx, player.pos.y + 1.65 + bob + shy, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    scene.updateMatrixWorld();

    // viewmodel
    recoil *= Math.pow(0.0005, dt);
    if (swingT > 0) swingT -= dt * 6;
    viewGroup.position.z = -0.65 + recoil * 0.18;
    viewGroup.rotation.x = -swingT * 1.2 + recoil * 0.12;
    const held = inv[sel];
    const heldDef = held ? ITEMS[held.id] : ITEMS.fists;
    gunMesh.material.color.setHex(heldDef.color || 0x9aa7b8);
    gunMesh.material.emissive.setHex(heldDef.color ? Math.min(0x333333, heldDef.color) : 0x111111);
    gunMesh.scale.z = heldDef.type !== "melee" ? 1 : 0.4;

    updateHUD();
  }

  // ---------- HUD ----------
  function updateHUD() {
    const hpPct = clamp(player.hp / player.maxHp, 0, 1);
    $("hpFill").style.width = (hpPct * 100) + "%";
    $("hpFill").classList.toggle("low", hpPct < 0.35);
    $("hpVal").textContent = Math.max(0, Math.round(player.hp)) + "/" + player.maxHp;
    $("doorLabel").textContent = progress.safeOpen ? "🚪 DOOR OPEN — ESCAPE!" : "🔒 DOOR LOCKED";
    $("objective").textContent =
      !progress.camera ? "🎯 1/3 Find the 📷 CAMERA secret button (gold ring)" :
      !progress.wallActive ? "🎯 2/3 Find the wall secret button — hidden word" :
      !progress.photo ? "🎯 2/3 Photograph the glowing word (aim + F)" :
      !progress.safeOpen ? "🎯 3/3 Enter the code at the 🔒 SAFE" :
      "🚪 ESCAPE THROUGH THE DOOR!";
    $("coinVal").textContent = meta.coins;
    $("luckVal").textContent = 1 + meta.luck;
    $("pressVal").textContent = player.presses;
    if (invDirty) { renderHotbar(); invDirty = false; }
  }
  function renderHotbar() {
    const hb = $("hotbar");
    hb.innerHTML = "";
    inv.forEach((it, i) => {
      const div = document.createElement("div");
      div.className = "slot" + (i === sel ? " sel" : "") + (it ? " " + it.rarity : " empty");
      div.innerHTML = it
        ? `<span class="num">${i + 1}</span><span class="ico">${ITEMS[it.id].emoji}</span><span class="uses">${it.uses === Infinity ? "∞" : "x" + it.uses}</span>`
        : `<span class="num">${i + 1}</span><span class="ico">·</span><span class="uses">empty</span>`;
      hb.appendChild(div);
    });
  }

  // prompt + ticker + banner
  const tickerMsgs = [];
  function ticker(txt) {
    tickerMsgs.unshift(txt);
    if (tickerMsgs.length > 3) tickerMsgs.pop();
    $("ticker").innerHTML = tickerMsgs.join("<br>");
  }
  function banner(txt) {
    const b = $("banner");
    b.innerHTML = txt;
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
  }
  function updatePrompt() {
    let best = null, bd = 2.6;
    for (const b of buttons) {
      if (b.cool > 0) continue;
      const d = Math.hypot(player.pos.x - b.x, player.pos.z - b.z);
      if (d < bd) { bd = d; best = b; }
    }
    const el = $("prompt");
    if (best) {
      el.innerHTML = best.secret
        ? `PRESS <b style="color:#ffd23e">E</b> — 🟡 <span style="color:#ffd23e">TOP SECRET</span> <span style="color:#ffd23e">BUTTON</span>`
        : `PRESS <b style="color:#ff5555">E</b> — 🔴 <span style="color:#ff8080">SECRET</span> <span style="color:#ff5555">RED</span> <span style="color:#ff8080">BUTTON</span>`;
      el.style.display = "block";
    } else if (doorOpen && Math.abs(player.pos.z + ROOM) < 6) {
      el.innerHTML = `🚪 WALK INTO THE DOOR TO <b style="color:#7CFC9A">ESCAPE</b>`;
      el.style.display = "block";
    } else {
      el.style.display = "none";
    }
  }

  // ---------- shop ----------
  const UPGRADES = [
    { id: "slots",  name: "Extra Slot",   icon: "🎒", desc: "+1 inventory slot (max 8). Carry more loot.", max: 5, base: 40, mult: 1.7, lvlKey: "slots", lvlOffset: 3 },
    { id: "luck",   name: "Lucky Charm",  icon: "🍀", desc: "Better loot & fewer traps from the red buttons.", max: 10, base: 80, mult: 2.0, lvlKey: "luck", lvlOffset: 0 },
    { id: "armor",  name: "Armor Plating", icon: "🛡️", desc: "+25 max HP per level. Permanent.", max: 8, base: 70, mult: 1.8, lvlKey: "armor", lvlOffset: 0 },
    { id: "revive", name: "Revive Card",  icon: "💛", desc: "Auto-revive with 60% HP when you die. Consumable (max 3).", max: 3, base: 60, mult: 1.0, lvlKey: "revives", lvlOffset: 0, fixed: true },
  ];
  function upCost(u) {
    const lvl = meta[u.lvlKey] - (u.lvlOffset || 0);
    return Math.floor(u.base * Math.pow(u.mult, lvl));
  }
  function toggleShop(force) {
    const ov = $("shopOverlay");
    const show = force !== undefined ? force : ov.classList.contains("hidden");
    ov.classList.toggle("hidden", !show);
    $("pausedHint").classList.add("hidden");
    if (locked) document.exitPointerLock();
    if (show) renderShop();
  }
  function toggleHelp() {
    const ov = $("helpOverlay");
    ov.classList.toggle("hidden");
    if (!ov.classList.contains("hidden") && locked) document.exitPointerLock();
  }
  function toggleMute() {
    AudioSys.muted = !AudioSys.muted;
    $("muteBtn").textContent = AudioSys.muted ? "🔇" : "🔊";
  }
  function isOverlayOpen() {
    return !$("shopOverlay").classList.contains("hidden") ||
           !$("helpOverlay").classList.contains("hidden") ||
           !$("endOverlay").classList.contains("hidden") ||
           !$("photoOverlay").classList.contains("hidden") ||
           !$("keypadOverlay").classList.contains("hidden") ||
           !$("startOverlay").classList.contains("hidden");
  }
  function renderShop() {
    $("shopCoinVal").textContent = meta.coins;
    const grid = $("shopGrid");
    grid.innerHTML = "";
    for (const u of UPGRADES) {
      const lvl = meta[u.lvlKey] - (u.lvlOffset || 0);
      const maxed = u.fixed ? meta[u.lvlKey] >= u.max : lvl >= u.max;
      const cost = upCost(u);
      const item = document.createElement("div");
      item.className = "shopItem";
      item.innerHTML = `
        <h3>${u.icon} ${u.name}</h3>
        <p>${u.desc}</p>
        <div class="lvl">${u.fixed ? "Owned" : "Level"} ${lvl} / ${u.max}</div>
        <button ${maxed || meta.coins < cost ? "disabled" : ""}>
          ${maxed ? "MAXED ✅" : "BUY — 🪙 " + cost}
        </button>`;
      const btn = item.querySelector("button");
      if (!maxed) btn.onclick = () => {
        if (meta.coins < cost) return;
        meta.coins -= cost;
        meta[u.lvlKey]++;
        if (u.id === "slots") addSlot();
        if (u.id === "armor") { recalcMaxHp(); player.hp = Math.min(player.hp + 25, player.maxHp); }
        AudioSys.item();
        ticker(`🏪 Bought ${u.name}!`);
        save(); updateHUD(); renderShop();
      };
      grid.appendChild(item);
    }
  }
  $("shopBtn").onclick = () => toggleShop();
  $("shopCloseBtn").onclick = () => toggleShop(false);
  $("helpBtn").onclick = toggleHelp;
  $("helpCloseBtn").onclick = toggleHelp;
  $("muteBtn").onclick = toggleMute;

  // ---------- start / retry ----------
  function tryLock() {
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (err) {}
  }
  $("startBtn").onclick = () => {
    AudioSys.ensure();
    $("startOverlay").classList.add("hidden");
    startRun();
    banner("🔴 50 SECRET BUTTONS. GOOD LUCK.");
    tryLock();
  };
  $("retryBtn").onclick = () => {
    $("endOverlay").classList.add("hidden");
    startRun();
    tryLock();
  };
  $("continueBtn").onclick = () => {
    $("endOverlay").classList.add("hidden");
    run.over = false;
    run.active = true;
    doorOpen = false;
    doorMat.emissive.setHex(0xff2020);
    banner("🔴 FREE PLAY — press every button!");
    tryLock();
  };

  // ---------- resize ----------
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  // ---------- loop ----------
  let last = performance.now();
  function loop(nowMs) {
    requestAnimationFrame(loop);
    const dt = clamp((nowMs - last) / 1000, 0, 0.05);
    last = nowMs;
    const playing = run.active && !run.over && !isOverlayOpen();
    if (playing) update(dt, nowMs / 1000);
    updatePrompt();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  // ---------- debug hook (handy for testing) ----------
  window.__BR = {
    get player() { return { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, hp: player.hp, presses: player.presses, vel: { x: player.vel.x, z: player.vel.z } }; },
    get buttons() { return buttons.map(b => ({ x: b.x, z: b.z, cool: Math.round(b.cool * 10) / 10 })); },
    get run() { return { active: run.active, over: run.over, doorOpen }; },
    get inv() { return inv.map(s => s ? s.id : null); },
    get progress() { return { ...progress, code: run.code }; },
    press: tryPressNearest,
    give: (id, r) => giveItem(id, r || "rare"),
    tp: (x, z) => { player.pos.x = x; player.pos.z = z; },
    aim: (y, p = 0) => { player.yaw = y; player.pitch = clamp(p || 0, -1.45, 1.45); },
    fire: v => { mouseDown = v; },
    get isDown() { return mouseDown; },
    shoot: () => tryShoot(performance.now() / 1000),
    step: (n = 60) => { for (let i = 0; i < n; i++) update(1 / 60, performance.now() / 1000); return "stepped x" + n; },
    setMeta: (k, v) => { meta[k] = v; },
    get grenades() { return grenades.length; },
    capColors: () => buttons.map(b => '#' + b.capMat.color.getHexString()),
  };
})();
