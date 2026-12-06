/* =========================================================
   THE BUTTON ROOM — walk around, press buttons, get chaos.
   Every button gives something random: cash, boosts, events,
   or disasters. Spend cash in the shop. Progress auto-saves.
   ========================================================= */
(() => {
  "use strict";

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const pick = arr => arr[randi(0, arr.length - 1)];
  const pickWeighted = arr => {
    let total = 0;
    for (const [, w] of arr) total += w;
    let r = Math.random() * total;
    for (const [v, w] of arr) { if ((r -= w) <= 0) return v; }
    return arr[0][0];
  };
  const fmt = n => {
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    return "$" + Math.floor(n).toLocaleString("en-US");
  };

  // ---------- audio ----------
  const AudioSys = {
    ctx: null, muted: false,
    ensure() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    },
    beep(freq, dur = 0.12, type = "square", vol = 0.15, slide = 0) {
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
    press()   { this.beep(220, 0.08, "square", 0.2, -60); },
    cash()    { this.beep(880, 0.09, "triangle", 0.18); setTimeout(() => this.beep(1320, 0.12, "triangle", 0.15), 70); },
    bigCash() { [660, 880, 1100, 1320, 1760].forEach((f, i) => setTimeout(() => this.beep(f, 0.12, "triangle", 0.16), i * 80)); },
    bad()     { this.beep(160, 0.35, "sawtooth", 0.22, -110); },
    boom()    { this.beep(90, 0.5, "sawtooth", 0.3, -60); this.beep(50, 0.6, "square", 0.2, -20); },
    jackpot() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => setTimeout(() => this.beep(f, 0.16, "square", 0.15), i * 90)); },
    event()   { this.beep(520, 0.1, "triangle", 0.15); setTimeout(() => this.beep(780, 0.15, "triangle", 0.13), 90); },
  };

  // ---------- persistent meta ----------
  const SAVE_KEY = "button_room_save";
  const DEFAULT_UPS = { buttons: 0, luck: 0, fortune: 0, shield: 0, boots: 0, robot: 0 };
  let meta = { money: 0, presses: 0, ups: { ...DEFAULT_UPS } };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      meta = { ...meta, ...d, ups: { ...DEFAULT_UPS, ...(d.ups || {}) } };
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch (e) {} }
  setInterval(save, 5000);

  // ---------- shop config ----------
  const UPGRADES = [
    { id: "buttons", name: "More Buttons",  icon: "🔴", desc: "Adds another button pad to the room. More buttons = more chaos.", max: 16, base: 150, mult: 1.75 },
    { id: "luck",    name: "Lucky Charm",   icon: "🍀", desc: "Rare, Epic & Legendary buttons appear much more often.", max: 10, base: 200, mult: 2.0 },
    { id: "fortune", name: "Fortune",       icon: "💰", desc: "All cash rewards +25% per level.", max: 10, base: 250, mult: 2.2 },
    { id: "shield",  name: "Shield",        icon: "🛡️", desc: "Blocks one disaster. Recharges every 45s.", max: 5, base: 120, mult: 1.6 },
    { id: "boots",   name: "Sneakers",      icon: "👟", desc: "Move 8% faster per level.", max: 8, base: 120, mult: 1.9 },
    { id: "robot",   name: "Auto-Presser",  icon: "🤖", desc: "A robot presses a random button for you every few seconds.", max: 3, base: 600, mult: 2.5 },
  ];
  const upCost = u => Math.floor(u.base * Math.pow(u.mult, meta.ups[u.id]));

  // ---------- rarities ----------
  const RARITIES = {
    common:    { name: "Common",    color: "#35d158", glow: "rgba(53,209,88,.55)",  respawn: [2, 3.5],  cash: [6, 20] },
    rare:      { name: "Rare",      color: "#3aa0ff", glow: "rgba(58,160,255,.6)",  respawn: [4, 6],    cash: [25, 80] },
    epic:      { name: "Epic",      color: "#b45cff", glow: "rgba(180,92,255,.6)",  respawn: [6.5, 10], cash: [80, 260] },
    legendary: { name: "Legendary", color: "#ffd23e", glow: "rgba(255,210,62,.65)", respawn: [10, 16],  cash: [300, 850] },
    cursed:    { name: "CURSED",    color: "#ff4040", glow: "rgba(255,64,64,.6)",   respawn: [8, 12],   cash: [400, 1200] },
  };

  function rollRarity() {
    const luckF = 1 + 0.3 * meta.ups.luck;
    return pickWeighted([
      ["common",    55],
      ["rare",      25],
      ["epic",      13 * luckF],
      ["legendary", 5 * luckF],
      ["cursed",    7],
    ]);
  }

  // ---------- world ----------
  const ROOM_W = 1700, ROOM_H = 1150, WALL = 42;
  const canvas = $("game");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, DPR = 1;

  const player = {
    x: ROOM_W / 2, y: ROOM_H / 2, vx: 0, vy: 0,
    r: 21, speed: 260, face: { x: 0, y: 1 },
    stunT: 0, speedBoostT: 0, magnetT: 0, golden: 0,
  };

  let buttons = [];
  let particles = [], floats = [], coins = [];
  let cam = { x: 0, y: 0 };
  let shake = 0;
  let lavaT = 0, blackoutT = 0, frenzyT = 0;
  let shieldCharges = meta.ups.shield;
  let shieldRegenT = 45;
  let robotT = 8;
  const keys = {};
  let started = false, paused = false;

  function spawnButton(safe) {
    for (let tries = 0; tries < 250; tries++) {
      const x = rand(80, ROOM_W - 80);
      const y = rand(120, ROOM_H - 90);
      let ok = dist(x, y, player.x, player.y) > 120;
      for (const b of buttons) if (dist(x, y, b.x, b.y) < 120) { ok = false; break; }
      if (ok) {
        buttons.push({
          x, y, rarity: safe ? "common" : rollRarity(),
          pressAnim: 0, cool: 0, coolMax: 1, hue: rand(0, 360),
        });
        return;
      }
    }
  }

  function targetButtonCount() { return 8 + meta.ups.buttons; }

  function refreshButtons() {
    // add/remove pads to match owned count, keeping positions of existing ones
    while (buttons.length < targetButtonCount()) spawnButton(buttons.length === 0);
    while (buttons.length > targetButtonCount()) buttons.pop();
  }

  // ---------- outcome engine ----------
  function gainCash(base) {
    const mult = (1 + 0.25 * meta.ups.fortune) * (player.golden > 0 ? 2 : 1);
    if (player.golden > 0) player.golden = 0;
    return Math.floor(base * mult);
  }

  function addFloat(x, y, txt, color, size = 20) {
    floats.push({ x, y, txt, color, size, life: 1.3, vy: -46 });
  }
  function addParticles(x, y, color, n = 14, spd = 200, grav = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(spd * 0.3, spd);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), color, r: rand(2, 5), grav });
    }
  }
  function banner(txt) {
    const b = $("banner");
    b.textContent = txt;
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
  }
  const tickerMsgs = [];
  function ticker(txt) {
    tickerMsgs.unshift(txt);
    if (tickerMsgs.length > 3) tickerMsgs.pop();
    $("ticker").innerHTML = tickerMsgs.join("<br>");
  }

  function shieldBlocks() {
    if (shieldCharges > 0) {
      shieldCharges--;
      return true;
    }
    return false;
  }

  const GOOD_EVENTS = [
    () => { // money rain
      banner("💸 MONEY RAIN! Grab the coins!");
      AudioSys.event();
      for (let i = 0; i < 16; i++) {
        coins.push({
          x: player.x + rand(-320, 320), y: player.y - rand(200, 480),
          vy: rand(160, 320), val: randi(5, 18), life: 4,
        });
      }
      return "💸 Money rain! Grab the coins!";
    },
    () => { // frenzy
      banner("🔥 BUTTON FRENZY! Everything is ready!");
      frenzyT = 10;
      for (const b of buttons) b.cool = 0;
      AudioSys.event();
      return "🔥 Button frenzy for 10s!";
    },
    () => { // magnet
      player.magnetT = 12;
      AudioSys.event();
      addFloat(player.x, player.y - 40, "🧲 MAGNET!", "#3aa0ff");
      return "🧲 Auto-press magnet for 12s!";
    },
    () => { // golden touch
      player.golden = 20;
      AudioSys.event();
      addFloat(player.x, player.y - 40, "✨ GOLDEN TOUCH! x2 next press", "#ffd23e");
      return "✨ Golden touch! Next press = x2 cash!";
    },
    () => { // teleport to a lucky spot + instant cash
      const b = pick(buttons.filter(x => x.cool <= 0)) || buttons[0];
      player.x = b.x + rand(-70, 70);
      player.y = b.y + rand(-70, 70);
      AudioSys.event();
      return "🌀 Lucky teleport next to a button!";
    },
  ];

  const DISASTERS = [
    () => { // explosion
      banner("💥 BOOOOM!");
      AudioSys.boom();
      shake = 26;
      const b = lastPressed;
      addParticles(b.x, b.y, "#ff7a3a", 40, 420);
      addParticles(b.x, b.y, "#ffd23e", 20, 300);
      const a = Math.atan2(player.y - b.y, player.x - b.x);
      player.vx += Math.cos(a) * 900;
      player.vy += Math.sin(a) * 900;
      return "💥 Explosion! You flew away!";
    },
    () => { // money drain
      const steal = Math.floor(meta.money * rand(0.08, 0.25));
      if (steal > 0) {
        meta.money -= steal;
        addFloat(player.x, player.y - 40, "-" + fmt(steal), "#ff5555", 26);
      }
      AudioSys.bad();
      addFloat(player.x, player.y - 70, "😱", "#fff", 26);
      return steal > 0 ? `😱 The button stole ${fmt(steal)}!` : "😱 The button tried to steal… nothing!";
    },
    () => { // lava floor
      banner("🌋 LAVA FLOOR! MOVE!");
      lavaT = 6;
      AudioSys.bad();
      return "🌋 Lava floor for 6s — it burns your cash!";
    },
    () => { // blackout
      banner("🌑 BLACKOUT!");
      blackoutT = 6;
      AudioSys.bad();
      return "🌑 Blackout for 6s!";
    },
    () => { // stun
      player.stunT = 1.6;
      AudioSys.bad();
      addFloat(player.x, player.y - 40, "😵 DIZZY", "#ffd23e");
      return "😵 You got dizzy for 1.6s!";
    },
    () => { // teleport somewhere random
      player.x = rand(100, ROOM_W - 100);
      player.y = rand(140, ROOM_H - 100);
      AudioSys.bad();
      addFloat(player.x, player.y - 40, "🌀", "#b45cff", 30);
      return "🌀 The button teleported you across the room!";
    },
    () => { // swap all button rarities
      for (const b of buttons) { b.rarity = rollRarity(); b.cool = 0; }
      AudioSys.bad();
      addFloat(player.x, player.y - 40, "🔀 RARITY SCRAMBLE!", "#b45cff", 22);
      return "🔀 Every button's rarity got scrambled!";
    },
  ];

  let lastPressed = null;

  function applyOutcome(b) {
    lastPressed = b;
    const r = RARITIES[b.rarity];
    const badF = 1 / (1 + 0.12 * meta.ups.luck); // luck softens disasters

    const outcome = pickWeighted({
      common: [["cash", 58], ["dud", 16], ["boost", 16], ["bad", 10 * badF]],
      rare: [["cash", 52], ["boost", 20], ["dud", 10], ["event", 8], ["bad", 10 * badF]],
      epic: [["cash", 42], ["boost", 18], ["event", 20], ["bad", 20 * badF]],
      legendary: [["jackpot", 42], ["cash", 24], ["event", 24], ["bad", 10 * badF]],
      cursed: [["disaster", 46], ["cash", 24], ["dud", 10], ["event", 20]],
    }[b.rarity]);

    const [cMin, cMax] = r.cash;

    switch (outcome) {
      case "cash": {
        const g = gainCash(randi(cMin, cMax));
        meta.money += g;
        AudioSys.cash();
        addFloat(b.x, b.y - 30, "+" + fmt(g), "#7CFC9A", b.rarity === "common" ? 20 : 24);
        addParticles(b.x, b.y, r.color, 12, 220);
        ticker(`💵 ${r.name} button → +${fmt(g)}`);
        break;
      }
      case "jackpot": {
        const g = gainCash(randi(cMin, cMax) * 2);
        meta.money += g;
        banner(b.rarity === "cursed" ? `🎲 CURSED JACKPOT! +${fmt(g)}` : `🌟 JACKPOT! +${fmt(g)}`);
        AudioSys.jackpot();
        shake = 12;
        addFloat(b.x, b.y - 30, "+" + fmt(g), "#ffd23e", 32);
        addParticles(b.x, b.y, "#ffd23e", 50, 380);
        addParticles(b.x, b.y, "#fff", 20, 260);
        ticker(`🌟 JACKPOT → +${fmt(g)}`);
        break;
      }
      case "dud": {
        AudioSys.press();
        addFloat(b.x, b.y - 30, pick(["…nothing", "click.", "bzzt…", "dud 💤", "nope"]), "#9aa4c4", 18);
        ticker("💤 Dud button… nothing happened.");
        break;
      }
      case "boost": {
        AudioSys.event();
        const boost = pickWeighted([
          ["speed", 30], ["shield", 22], ["magnet", 16], ["golden", 16], ["cashb", 16],
        ]);
        if (boost === "speed") { player.speedBoostT = 8; addFloat(b.x, b.y - 30, "👟 SPEED!", "#3aa0ff", 22); ticker("👟 Speed boost for 8s!"); }
        if (boost === "shield") { shieldCharges++; addFloat(b.x, b.y - 30, "🛡️ +1 SHIELD", "#8fd0ff", 22); ticker("🛡️ Shield charge +1!"); }
        if (boost === "magnet") { player.magnetT = 12; addFloat(b.x, b.y - 30, "🧲 MAGNET!", "#3aa0ff", 22); ticker("🧲 Magnet for 12s!"); }
        if (boost === "golden") { player.golden = 20; addFloat(b.x, b.y - 30, "✨ GOLDEN TOUCH", "#ffd23e", 22); ticker("✨ Next press = x2 cash!"); }
        if (boost === "cashb") { const g = gainCash(randi(cMin, cMax)); meta.money += g; addFloat(b.x, b.y - 30, "+" + fmt(g), "#7CFC9A", 22); ticker(`💵 Small bonus +${fmt(g)}`); }
        addParticles(b.x, b.y, r.color, 16, 240);
        break;
      }
      case "event": {
        const msg = pick(GOOD_EVENTS)();
        ticker(msg);
        break;
      }
      case "bad":
      case "disaster": {
        if (shieldBlocks()) {
          AudioSys.event();
          addFloat(b.x, b.y - 30, "🛡️ SHIELD BLOCKED!", "#8fd0ff", 22);
          ticker("🛡️ Your shield blocked a disaster!");
          addParticles(b.x, b.y, "#8fd0ff", 20, 240);
          break;
        }
        const msg = pick(DISASTERS)();
        ticker(msg);
        break;
      }
    }
    updateHUD();
  }

  function pressButton(b) {
    if (b.cool > 0) return;
    b.cool = rand(...RARITIES[b.rarity].respawn) * (frenzyT > 0 ? 0.4 : 1);
    b.coolMax = b.cool;
    b.pressAnim = 1;
    meta.presses++;
    AudioSys.press();
    addParticles(b.x, b.y, "#ffffff", 6, 120);
    applyOutcome(b);
  }

  // ---------- input ----------
  // layout-independent key names: physical W is always "w", even on
  // Russian/Kazakh layouts where e.key would be "ц".
  function keyName(e) {
    const c = e.code || "";
    if (c.startsWith("Key") && c.length === 4) return c[3].toLowerCase();
    if (c.startsWith("Digit") && c.length === 6) return c.slice(5);
    return (e.key || "").toLowerCase();
  }

  addEventListener("keydown", e => {
    const k = keyName(e);
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!started) return;
    if (k === "e" || k === " ") tryPressNearest();
    if (k === "b") toggleShop();
    if (k === "h") toggleHelp();
    if (k === "m") toggleMute();
  });
  addEventListener("keyup", e => keys[keyName(e)] = false);

  function screenToWorld(sx, sy) {
    return { x: sx + cam.x, y: sy + cam.y };
  }
  canvas.addEventListener("pointerdown", e => {
    if (!started || paused) return;
    const rect = canvas.getBoundingClientRect();
    const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    for (const b of buttons) {
      if (dist(w.x, w.y, b.x, b.y) < 40 && dist(player.x, player.y, b.x, b.y) < 140) {
        pressButton(b);
        return;
      }
    }
  });

  function tryPressNearest() {
    let best = null, bd = 95;
    for (const b of buttons) {
      if (b.cool > 0) continue;
      const d = dist(player.x, player.y, b.x, b.y);
      if (d < bd) { bd = d; best = b; }
    }
    if (best) pressButton(best);
  }

  // ---------- shop ----------
  function toggleShop(force) {
    const ov = $("shopOverlay");
    const show = force !== undefined ? force : ov.classList.contains("hidden");
    ov.classList.toggle("hidden", !show);
    paused = show || !$("helpOverlay").classList.contains("hidden");
    if (show) renderShop();
  }
  function toggleHelp() {
    const ov = $("helpOverlay");
    ov.classList.toggle("hidden");
    paused = !ov.classList.contains("hidden") || !$("shopOverlay").classList.contains("hidden");
  }
  function toggleMute() {
    AudioSys.muted = !AudioSys.muted;
    $("muteBtn").textContent = AudioSys.muted ? "🔇" : "🔊";
  }

  function renderShop() {
    $("shopMoneyVal").textContent = Math.floor(meta.money).toLocaleString("en-US");
    const grid = $("shopGrid");
    grid.innerHTML = "";
    for (const u of UPGRADES) {
      const lvl = meta.ups[u.id];
      const maxed = lvl >= u.max;
      const cost = upCost(u);
      const item = document.createElement("div");
      item.className = "shopItem";
      item.innerHTML = `
        <h3>${u.icon} ${u.name}</h3>
        <p>${u.desc}</p>
        <div class="lvl">Level ${lvl} / ${u.max}</div>
        <button ${maxed || meta.money < cost ? "disabled" : ""}>
          ${maxed ? "MAXED ✅" : "BUY — " + fmt(cost)}
        </button>`;
      const btn = item.querySelector("button");
      if (!maxed) btn.onclick = () => {
        if (meta.money < cost) return;
        meta.money -= cost;
        meta.ups[u.id]++;
        if (u.id === "shield") shieldCharges = meta.ups.shield;
        if (u.id === "buttons") refreshButtons();
        AudioSys.cash();
        ticker(`🏪 Bought ${u.name} (Lv ${meta.ups[u.id]})`);
        save();
        updateHUD();
        renderShop();
      };
      grid.appendChild(item);
    }
  }

  $("shopBtn").onclick = () => toggleShop();
  $("shopCloseBtn").onclick = () => toggleShop(false);
  $("helpBtn").onclick = toggleHelp;
  $("helpCloseBtn").onclick = toggleHelp;
  $("muteBtn").onclick = toggleMute;

  // ---------- HUD ----------
  function updateHUD() {
    $("moneyVal").textContent = Math.floor(meta.money).toLocaleString("en-US");
    $("luckVal").textContent = 1 + meta.ups.luck;
    $("fortuneVal").textContent = "x" + (1 + 0.25 * meta.ups.fortune).toFixed(2).replace(/\.?0+$/, "");
    $("shieldVal").textContent = "x" + shieldCharges;
    $("buttonCount").textContent = buttons.length;
  }

  // ---------- update ----------
  function update(dt) {
    // movement
    let mx = 0, my = 0;
    if (keys["w"] || keys["arrowup"]) my -= 1;
    if (keys["s"] || keys["arrowdown"]) my += 1;
    if (keys["a"] || keys["arrowleft"]) mx -= 1;
    if (keys["d"] || keys["arrowright"]) mx += 1;
    if (mx || my) {
      const l = Math.hypot(mx, my);
      mx /= l; my /= l;
      player.face.x = mx; player.face.y = my;
    }
    const canMove = player.stunT <= 0;
    let spd = player.speed * (1 + 0.08 * meta.ups.boots) * (player.speedBoostT > 0 ? 1.7 : 1) * (lavaT > 0 ? 0.7 : 1);
    player.vx += (canMove ? mx * spd : 0) * dt * 10;
    player.vy += (canMove ? my * spd : 0) * dt * 10;
    player.vx *= Math.pow(0.0001, dt);
    player.vy *= Math.pow(0.0001, dt);
    player.x = clamp(player.x + player.vx * dt, WALL + player.r, ROOM_W - WALL - player.r);
    player.y = clamp(player.y + player.vy * dt, WALL + player.r, ROOM_H - WALL - player.r);

    // timers
    if (player.stunT > 0) player.stunT -= dt;
    if (player.speedBoostT > 0) player.speedBoostT -= dt;
    if (player.magnetT > 0) player.magnetT -= dt;
    if (player.golden > 0) player.golden -= dt;
    if (lavaT > 0) {
      lavaT -= dt;
      const drain = Math.min(meta.money, Math.floor(4 * dt * 60 * dt)); // ~$4/s
      if (drain > 0 && Math.random() < dt * 3) {
        meta.money -= drain;
        addFloat(player.x + rand(-14, 14), player.y - 30, "-" + fmt(drain), "#ff7a3a", 15);
      }
      if (Math.random() < dt * 6) addParticles(rand(WALL, ROOM_W - WALL), rand(WALL, ROOM_H - WALL), pick(["#ff7a3a", "#ffb03a"]), 1, 60, -60);
    }
    if (blackoutT > 0) blackoutT -= dt;
    if (frenzyT > 0) frenzyT -= dt;

    // shield regen
    if (meta.ups.shield > 0 && shieldCharges < meta.ups.shield) {
      shieldRegenT -= dt;
      if (shieldRegenT <= 0) { shieldCharges++; shieldRegenT = 45; ticker("🛡️ Shield recharged!"); updateHUD(); }
    }

    // robot auto-presser
    if (meta.ups.robot > 0) {
      robotT -= dt;
      const interval = [8, 6, 4][meta.ups.robot - 1] || 8;
      if (robotT <= 0) {
        robotT = interval;
        const ready = buttons.filter(b => b.cool <= 0);
        if (ready.length) {
          const b = pick(ready);
          pressButton(b);
          ticker("🤖 Auto-Presser pressed a button!");
        }
      }
    }

    // magnet auto-press
    if (player.magnetT > 0) {
      for (const b of buttons) {
        if (b.cool <= 0 && dist(player.x, player.y, b.x, b.y) < 120) {
          b._magT = (b._magT || 0) + dt;
          if (b._magT > 0.4) { b._magT = 0; pressButton(b); }
        } else b._magT = 0;
      }
    }

    // buttons cooldown
    for (const b of buttons) {
      if (b.cool > 0) b.cool -= dt;
      if (b.pressAnim > 0) b.pressAnim -= dt * 4;
    }

    // coins fall
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.y += c.vy * dt;
      c.life -= dt;
      const landed = c.y >= c.landY || c.life <= 0;
      if (!c.landSet) { c.landY = player.y + rand(-60, 90); c.landSet = true; }
      if (c.y >= c.landY) {
        meta.money += c.val * (1 + 0.25 * meta.ups.fortune);
        addFloat(c.x, c.y, "+" + fmt(c.val), "#ffd23e", 14);
        addParticles(c.x, c.y, "#ffd23e", 4, 100);
        coins.splice(i, 1);
        updateHUD();
      }
    }

    // particles & floats
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.grav || 0) * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) floats.splice(i, 1);
    }

    if (shake > 0) shake = Math.max(0, shake - dt * 60);

    // camera
    cam.x = clamp(player.x - W / 2, 0, Math.max(0, ROOM_W - W));
    cam.y = clamp(player.y - H / 2, 0, Math.max(0, ROOM_H - H));
    if (W >= ROOM_W) cam.x = (ROOM_W - W) / 2;
    if (H >= ROOM_H) cam.y = (ROOM_H - H) / 2;
  }

  // ---------- render ----------
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = "#0d0d12";
    ctx.fillRect(0, 0, W, H);

    const sx = shake > 0 ? rand(-shake, shake) * 0.5 : 0;
    const sy = shake > 0 ? rand(-shake, shake) * 0.5 : 0;

    ctx.save();
    ctx.translate(-cam.x + sx, -cam.y + sy);

    drawFloor();
    drawPads();
    drawCoins();
    drawPlayer();
    drawWalls();
    drawParticles();
    drawFloats();

    ctx.restore();

    if (blackoutT > 0) drawBlackout(sx, sy);
    drawPrompt(sx, sy);
  }

  function drawFloor() {
    // base
    ctx.fillStyle = "#1b1e2a";
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    // tiles
    const T = 64;
    for (let x = 0; x < ROOM_W; x += T) {
      for (let y = 0; y < ROOM_H; y += T) {
        if (((x / T) + (y / T)) % 2 === 0) {
          ctx.fillStyle = "#1f2331";
          ctx.fillRect(x, y, T, T);
        }
      }
    }
    // lava overlay
    if (lavaT > 0) {
      ctx.fillStyle = `rgba(255,80,20,${0.25 + 0.12 * Math.sin(performance.now() / 120)})`;
      ctx.fillRect(WALL, WALL, ROOM_W - WALL * 2, ROOM_H - WALL * 2);
    }
    // center logo
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#fff";
    ctx.font = "bold 120px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("THE BUTTON ROOM", ROOM_W / 2, ROOM_H / 2);
    ctx.restore();
  }

  function drawPads() {
    const t = performance.now() / 1000;
    for (const b of buttons) {
      const r = RARITIES[b.rarity];
      const ready = b.cool <= 0;
      const press = Math.max(0, b.pressAnim);
      const padR = 34 - press * 8;

      // shadow / base
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 8, padR + 4, (padR + 4) * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ready) {
        // glow pulse
        const pulse = 1 + 0.08 * Math.sin(t * 4 + b.hue);
        ctx.save();
        ctx.shadowColor = r.glow;
        ctx.shadowBlur = 22 * pulse;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, padR * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // rim
        ctx.strokeStyle = "rgba(255,255,255,.65)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, padR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // symbol
        ctx.font = "bold 20px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const sym = { common: "💵", rare: "💵", epic: "💰", legendary: "🌟", cursed: "💀" }[b.rarity];
        ctx.fillText(sym, b.x, b.y + 1);
      } else {
        // cooling pad
        ctx.fillStyle = "#33384a";
        ctx.beginPath();
        ctx.arc(b.x, b.y, padR * 0.72, 0, Math.PI * 2);
        ctx.fill();
        // cooldown ring
        const p = 1 - b.cool / b.coolMax;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, padR * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // rarity label
      ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = ready ? r.color : "rgba(255,255,255,.35)";
      ctx.fillText(r.name.toUpperCase(), b.x, b.y + padR * 0.72 + 16);
    }
  }

  function drawPlayer() {
    const t = performance.now() / 1000;
    const bob = Math.sin(t * 10) * 2 * (Math.abs(player.vx) + Math.abs(player.vy) > 20 ? 1 : 0);

    // shadow
    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 16, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // golden aura
    if (player.golden > 0) {
      ctx.save();
      ctx.shadowColor = "rgba(255,210,62,.9)";
      ctx.shadowBlur = 25;
    }

    // body
    ctx.fillStyle = player.golden > 0 ? "#ffcf3e" : "#3a7bd5";
    ctx.strokeStyle = "rgba(0,0,0,.5)";
    ctx.lineWidth = 2;
    const bw = 30, bh = 30;
    ctx.beginPath();
    ctx.roundRect(player.x - bw / 2, player.y - 14 + bob, bw, bh, 7);
    ctx.fill();
    ctx.stroke();

    // head
    ctx.fillStyle = player.golden > 0 ? "#ffe9a3" : "#ffcf9e";
    ctx.beginPath();
    ctx.arc(player.x, player.y - 22 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // face direction
    ctx.fillStyle = "#222";
    const fx = player.face.x * 4, fy = player.face.y * 3;
    ctx.beginPath();
    ctx.arc(player.x - 4 + fx, player.y - 24 + fy + bob, 2, 0, Math.PI * 2);
    ctx.arc(player.x + 4 + fx, player.y - 24 + fy + bob, 2, 0, Math.PI * 2);
    ctx.fill();

    if (player.golden > 0) ctx.restore();

    // stun stars
    if (player.stunT > 0) {
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * 2.1;
        ctx.fillText("💫", player.x + Math.cos(a) * 20, player.y - 40 + Math.sin(a) * 6);
      }
    }
    // magnet aura
    if (player.magnetT > 0) {
      ctx.strokeStyle = `rgba(58,160,255,${0.35 + 0.2 * Math.sin(t * 6)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 120, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawCoins() {
    for (const c of coins) {
      const wob = Math.abs(Math.sin(performance.now() / 120 + c.x)) * 6 + 4;
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#a8781a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, wob * 0.7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawWalls() {
    const th = WALL;
    // top face (lighter for 3D feel)
    ctx.fillStyle = "#2e3348";
    ctx.fillRect(0, 0, ROOM_W, th);
    ctx.fillRect(0, 0, th, ROOM_H);
    ctx.fillRect(ROOM_W - th, 0, th, ROOM_H);
    ctx.fillRect(0, ROOM_H - th, ROOM_W, th);
    // inner edge
    ctx.strokeStyle = "rgba(0,0,0,.5)";
    ctx.lineWidth = 4;
    ctx.strokeRect(th, th, ROOM_W - th * 2, ROOM_H - th * 2);
    // caution stripes on top wall
    ctx.save();
    ctx.beginPath();
    ctx.rect(th, 0, ROOM_W - th * 2, th);
    ctx.clip();
    for (let x = -th; x < ROOM_W + th; x += 40) {
      ctx.fillStyle = (x / 40) % 2 === 0 ? "#e8b53a" : "#2b2f3f";
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x + 20 + th, th); ctx.lineTo(x + th, th);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    ctx.textAlign = "center";
    for (const f of floats) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.font = `bold ${f.size}px 'Trebuchet MS', sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,.75)";
      ctx.strokeText(f.txt, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBlackout(sx, sy) {
    const px = player.x - cam.x + sx, py = player.y - cam.y + sy;
    const a = clamp(blackoutT / 1.5, 0, 1) * 0.94;
    const g = ctx.createRadialGradient(px, py, 40, px, py, 320);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(0,0,0,${a * 0.55})`;
    ctx.fillRect(0, 0, W, H);
    // faint red glow during blackout
    ctx.fillStyle = `rgba(255,40,40,${0.05 * Math.sin(performance.now() / 200) * a})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawPrompt(sx, sy) {
    let best = null, bd = 95;
    for (const b of buttons) {
      if (b.cool > 0) continue;
      const d = dist(player.x, player.y, b.x, b.y);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return;
    const x = best.x - cam.x + sx, y = best.y - cam.y + sy - 66 + Math.sin(performance.now() / 250) * 4;
    ctx.font = "bold 15px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    const txt = "PRESS E";
    const w = ctx.measureText(txt).width + 24;
    ctx.fillStyle = "rgba(10,12,20,.85)";
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 16, w, 28, 14);
    ctx.fill();
    ctx.strokeStyle = RARITIES[best.rarity].color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillText(txt, x, y + 4);
  }

  // ---------- loop ----------
  let last = performance.now();
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (started && !paused) update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // ---------- resize ----------
  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = innerWidth; H = innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
  }
  addEventListener("resize", resize);

  // ---------- start ----------
  $("startBtn").onclick = () => {
    AudioSys.ensure();
    $("startOverlay").classList.add("hidden");
    started = true;
    banner("🔘 Welcome to THE BUTTON ROOM!");
    ticker("Walk to a button and press E (or click it).");
    AudioSys.event();
  };

  resize();
  refreshButtons();
  updateHUD();
  requestAnimationFrame(loop);
})();
