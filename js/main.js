/* ============ VoxelCraft main: renderer, sky, interaction, loop ============ */
'use strict';

(function () {

  /* ---------- constants ---------- */
  const RENDER_DIST = 4;          // final chunk radius
  const START_DIST = 2;           // small radius while loading (fast start), expands to RENDER_DIST
  const REACH = 5.5;
  const DAY_LEN = 480;            // seconds per full day cycle
  const MINE_COOLDOWN = 0.22;

  /* ---------- dom ---------- */
  const hotbarEl = document.getElementById('hotbar');
  const debugEl = document.getElementById('debug');
  const tintEl = document.getElementById('tint');
  const toastEl = document.getElementById('toast');
  const blockNameEl = document.createElement('div');
  blockNameEl.id = 'block-name';
  document.getElementById('hud').appendChild(blockNameEl);

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 700);
  camera.rotation.order = 'YXZ';
  const SKY_DAY = new THREE.Color(0x8fc4e8), SKY_NIGHT = new THREE.Color(0x070b18);
  const SKY_SUNSET = new THREE.Color(0xff8a4a);
  const skyCol = new THREE.Color();
  scene.fog = new THREE.Fog(0x8fc4e8, 24, RENDER_DIST * CS - 4);
  renderer.setClearColor(SKY_DAY);

  /* ---------- textures & materials (catalog tiles already registered) ---------- */
  const atlas = VCTextures.finalize();
  const tex = new THREE.CanvasTexture(atlas.canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  const uvTable = atlas.uvTable;

  const mats = {
    solid: new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5 }),
    water: new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    glass: new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true }),
  };
  mats.water.renderOrder = 2;

  /* ---------- world & player ---------- */
  const world = new World(scene, mats, 1337);
  world.setAtlasUVs(uvTable);
  VCInventory.init(atlas);
  const player = new Player(world);
  player.hp = 20;

  /* find a dry spawn column */
  function findSpawn() {
    for (let r = 0; r < 64; r++) {
      const x = r * 7, z = (r * 13) % 29;
      const h = world.heightAt(x, z);
      if (h > WATER_Y + 1 && h < 44) {
        return new THREE.Vector3(x + 0.5, h + 2.5, z + 0.5);
      }
    }
    return new THREE.Vector3(8.5, world.heightAt(8, 8) + 3, 8.5);
  }
  let spawnPoint = findSpawn();
  player.pos.copy(spawnPoint);

  /* ---------- hotbar ---------- */
  const HOTBAR = [B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.PLANKS, B.LOG, B.LEAVES, B.GLASS, B.BRICKS];
  const CREATIVE_HOTBAR = HOTBAR.slice();
  let gameMode = 'creative';                 // 'creative' | 'survival'
  const stock = {};                          // survival: blockId -> count
  let survivalHotbar = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  function syncHotbar() {
    for (let i = 0; i < 9; i++) HOTBAR[i] = gameMode === 'survival' ? survivalHotbar[i] : CREATIVE_HOTBAR[i];
  }
  function updateSlotBadges() {
    for (let i = 0; i < 9; i++) {
      const el = slotEls[i] && slotEls[i].querySelector('.cnt');
      if (!el) continue;
      const id = HOTBAR[i];
      const n = gameMode === 'survival' ? (stock[id] || 0) : 0;
      el.textContent = gameMode === 'survival' && n > 0 ? n : '';
      slotEls[i].classList.toggle('empty', gameMode === 'survival' && n === 0);
    }
  }
  function addSurvivalItem(id) {
    if (!id) return;
    stock[id] = (stock[id] || 0) + 1;
    if (!survivalHotbar.includes(id)) {
      const free = survivalHotbar.indexOf(0);
      if (free >= 0) survivalHotbar[free] = id;
    }
    syncHotbar();
    for (let i = 0; i < 9; i++) drawSlotIcon(i);
    updateSlotBadges();
  }
  let selected = 0;
  const slotEls = [];
  function drawSlotIcon(i) {
    const id = HOTBAR[i];
    const icon = slotEls[i].querySelector('canvas');
    const ictx = icon.getContext('2d');
    ictx.imageSmoothingEnabled = false;
    ictx.clearRect(0, 0, icon.width, icon.height);
    if (!id) return;
    const fromCatalog = VCInvData.entries.find(e => e.blockId === id);
    if (fromCatalog) {
      VCInventory.paintIcon(ictx, icon.width, id);
    } else {
      const tile = defOf(id).tiles[0];
      ictx.drawImage(atlas.canvas, (tile % atlas.COLS) * 16, ((tile / atlas.COLS) | 0) * 16, 16, 16, 0, 0, icon.width, icon.height);
    }
  }
  HOTBAR.forEach((id, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot' + (i === 0 ? ' sel' : '');
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = i + 1;
    const icon = document.createElement('canvas');
    icon.width = 32; icon.height = 32;
    const cnt = document.createElement('span');
    cnt.className = 'cnt';
    slot.appendChild(num); slot.appendChild(icon); slot.appendChild(cnt);
    hotbarEl.appendChild(slot);
    slotEls.push(slot);
    drawSlotIcon(i);
  });
  function selectSlot(i) {
    selected = (i + HOTBAR.length) % HOTBAR.length;
    slotEls.forEach((s, j) => s.classList.toggle('sel', j === selected));
    blockNameEl.textContent = defOf(HOTBAR[selected]).name;
    blockNameEl.style.opacity = 1;
    clearTimeout(selectSlot._t);
    selectSlot._t = setTimeout(() => blockNameEl.style.opacity = 0, 1200);
    updateHandUV();
  }

  /* ---------- held block ---------- */
  const handGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  const handMat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 });
  const hand = new THREE.Mesh(handGeo, handMat);
  camera.add(hand);
  scene.add(camera);
  function updateHandUV() {
    const tiles = defOf(HOTBAR[selected]).tiles;
    const uv = handGeo.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const [u0, v0, u1, v1] = uvTable[tiles[f]];
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
      }
    }
    uv.needsUpdate = true;
  }
  updateHandUV();

  /* ---------- selection wireframe ---------- */
  const selBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
    new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 })
  );
  selBox.visible = false;
  scene.add(selBox);

  /* ---------- sky: sun, moon, stars, clouds ---------- */
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshBasicMaterial({ color: 0xfff3a0, fog: false })
  );
  const moon = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({ color: 0xd8e0ea, fog: false })
  );
  sun.renderOrder = -2; moon.renderOrder = -2;
  scene.add(sun); scene.add(moon);

  const starGeo = new THREE.BufferGeometry();
  {
    const pos = [];
    const srnd = mulberry32(42);
    for (let i = 0; i < 350; i++) {
      const th = srnd() * Math.PI * 2, ph = Math.acos(srnd() * 0.95);
      const R = 430;
      pos.push(R * Math.sin(ph) * Math.cos(th), R * Math.cos(ph), R * Math.sin(ph) * Math.sin(th));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  scene.add(stars);

  /* clouds */
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = cloudCanvas.height = 256;
  {
    const cctx = cloudCanvas.getContext('2d');
    const cnoise = new Perlin(777);
    const img = cctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const v = cnoise.fbm2(x * 0.03, y * 0.03, 3);
      const a = v > 0.18 ? Math.min(1, (v - 0.18) * 4) * 230 : 0;
      const k = (y * 256 + x) * 4;
      img.data[k] = 255; img.data[k + 1] = 255; img.data[k + 2] = 255; img.data[k + 3] = a;
    }
    cctx.putImageData(img, 0, 0);
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(2, 2);
  cloudTex.magFilter = THREE.LinearFilter;
  const clouds = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide })
  );
  clouds.rotation.x = -Math.PI / 2;
  clouds.renderOrder = -1;
  scene.add(clouds);

  /* ---------- sound ---------- */
  let actx = null;
  function initAudio() { if (!actx) try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
  const SOUND_FREQ = { stone: 480, dirt: 900, sand: 1300, wood: 640, leaf: 1800, glass: 2600 };
  function sfx(kind, blockId) {
    if (!actx) return;
    const freqBase = SOUND_FREQ[defOf(blockId).sound] || 700;
    let freq = freqBase, dur = 0.14, vol = 0.28;
    if (kind === 'place') { dur = 0.07; vol = 0.22; freq = freqBase * 1.35; }
    if (kind === 'step') { dur = 0.06; vol = 0.07; freq = freqBase * 1.1; }
    const n = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, n, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const src = actx.createBufferSource(); src.buffer = buf;
    const flt = actx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = freq;
    const g = actx.createGain(); g.gain.value = vol * (window.VcMenu ? VcMenu.settings.sound : 0.8);
    src.connect(flt); flt.connect(g); g.connect(actx.destination);
    src.start();
  }

  /* ---------- break particles ---------- */
  const bursts = [];
  function spawnBurst(x, y, z, blockId) {
    const tile = defOf(blockId).tiles[0];
    const [r, g, b] = atlas.avgColors[tile] || [0.5, 0.5, 0.5];
    const N = 14;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const vel = [];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = x + 0.15 + Math.random() * 0.7;
      pos[i * 3 + 1] = y + 0.15 + Math.random() * 0.7;
      pos[i * 3 + 2] = z + 0.15 + Math.random() * 0.7;
      vel.push((Math.random() - 0.5) * 3.2, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3.2);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: new THREE.Color(r, g, b), size: 0.13, transparent: true });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    bursts.push({ pts, vel, life: 0.55 });
  }
  function updateBursts(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const bu = bursts[i];
      bu.life -= dt;
      if (bu.life <= 0) {
        scene.remove(bu.pts); bu.pts.geometry.dispose(); bu.pts.material.dispose();
        bursts.splice(i, 1); continue;
      }
      const p = bu.pts.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) {
        bu.vel[j * 3 + 1] -= 12 * dt;
        let nx = p.getX(j) + bu.vel[j * 3] * dt;
        let ny = p.getY(j) + bu.vel[j * 3 + 1] * dt;
        let nz = p.getZ(j) + bu.vel[j * 3 + 2] * dt;
        if (defOf(world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz))).solid) {
          bu.vel[j * 3] *= 0.4; bu.vel[j * 3 + 1] *= -0.3; bu.vel[j * 3 + 2] *= 0.4;
          ny = p.getY(j);
        }
        p.setXYZ(j, nx, ny, nz);
      }
      p.needsUpdate = true;
      bu.pts.material.opacity = Math.min(1, bu.life * 3);
    }
  }

  /* ---------- input state ---------- */
  const keys = {};
  let locked = false;
  let mouseLeft = false, mouseRight = false;
  let placeQueued = false;      // set by Q key, consumed by the game loop
  let mineTimer = 0;
  let swingT = 1;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.style.opacity = 1;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.style.opacity = 0, 1400);
  }

  /* ---------- inventory (E key) — opens WITHOUT leaving pointer lock ---------- */
  let invOpen = false;
  let cursorX = 0, cursorY = 0;
  const vcCursor = document.createElement('div');
  vcCursor.id = 'vc-cursor';
  document.body.appendChild(vcCursor);
  function updateVcCursor() {
    vcCursor.style.left = cursorX + 'px';
    vcCursor.style.top = cursorY + 'px';
    if (VCInventory.hoverAt) VCInventory.hoverAt(cursorX, cursorY);
  }
  function openInventory() {
    if (invOpen || !worldReady) return;
    invOpen = true;
    VCInventory.show();
    VcMenu.hideOverlay();
    if (locked) {
      /* keep pointer lock — move a virtual cursor with the mouse instead */
      cursorX = window.innerWidth / 2;
      cursorY = window.innerHeight / 2;
      vcCursor.style.display = 'block';
      updateVcCursor();
    }
  }
  function closeInventory() {
    if (!invOpen) return;
    invOpen = false;
    VCInventory.hide();
    vcCursor.style.display = 'none';
    if (!locked) requestLock();
    /* if the browser refuses to re-lock, fall back to the pause menu */
    setTimeout(() => { if (!locked && !invOpen) VcMenu.showPause(); }, 450);
  }
  document.addEventListener('pointerlockerror', () => {
    locked = false;
    if (invOpen) { invOpen = false; VCInventory.hide(); vcCursor.style.display = 'none'; }
    VcMenu.showPause();
  });
  VCInventory.onAssign(entry => {
    HOTBAR[selected] = entry.blockId;
    drawSlotIcon(selected);
    updateHandUV();
    blockNameEl.textContent = entry.name;
    blockNameEl.style.opacity = 1;
    clearTimeout(selectSlot._t);
    selectSlot._t = setTimeout(() => blockNameEl.style.opacity = 0, 1200);
  });
  VCInventory.onDeny(() => showToast('Это предмет — его нельзя поставить'));
  VCInventory.onClose(() => closeInventory());

  /* ---------- redstone ---------- */
  let daylightNow = 1;
  function tone(freq) {
    if (!actx) return;
    const o = actx.createOscillator();
    o.type = 'square'; o.frequency.value = freq;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.14 * (window.VcMenu ? VcMenu.settings.sound : 0.8), actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.35);
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + 0.35);
  }
  function boom() {
    if (!actx) return;
    const dur = 0.8;
    const n = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, n, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
    const src = actx.createBufferSource(); src.buffer = buf;
    const flt = actx.createBiquadFilter(); flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, actx.currentTime);
    flt.frequency.exponentialRampToValueAtTime(80, actx.currentTime + dur);
    const g = actx.createGain(); g.gain.value = 0.75 * (window.VcMenu ? VcMenu.settings.sound : 0.8);
    src.connect(flt); flt.connect(g); g.connect(actx.destination);
    src.start();
    const o = actx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(90, actx.currentTime);
    o.frequency.exponentialRampToValueAtTime(30, actx.currentTime + 0.5);
    const g2 = actx.createGain();
    g2.gain.setValueAtTime(0.7 * (window.VcMenu ? VcMenu.settings.sound : 0.8), actx.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.5);
    o.connect(g2); g2.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + 0.5);
  }
  function makeBlockMesh(id) {
    const g = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const def = defOf(id);
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const [u0, v0, u1, v1] = uvTable[def.tiles[f]];
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
      }
    }
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex }));
  }
  Redstone.init({
    world, player,
    fx: {
      ready: () => worldReady,
      rebuild: rebuildChunks,
      burst: spawnBurst,
      sfx, note: tone, boom,
      daylight: () => daylightNow,
      scene, makeBlockMesh
    }
  });
  world.setPowerQuery(Redstone.powerQuery);

  /* ---------- pointer lock ---------- */
  function requestLock() {
    initAudio();
    try { renderer.domElement.requestPointerLock(); } catch (err) { }
  }
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === renderer.domElement;
    if (locked) {
      invOpen = false;
      VCInventory.hide();
      VcMenu.hideOverlay();
      dead = false;
    } else if (invOpen) {
      /* inventory panel takes over */
    } else {
      VcMenu.showPause();
      VcMenu.setResumeTitle(gameStarted ? 'Пауза' : 'Готово!');
    }
    if (!locked) {
      mouseLeft = mouseRight = false;
      placeQueued = false;
      for (const k in keys) keys[k] = false;
    }
  });

  document.addEventListener('mousemove', (e) => {
    /* inventory open with pointer lock: mouse moves the virtual cursor */
    if (invOpen && locked) {
      cursorX = Math.max(0, Math.min(window.innerWidth - 1, cursorX + e.movementX));
      cursorY = Math.max(0, Math.min(window.innerHeight - 1, cursorY + e.movementY));
      updateVcCursor();
      return;
    }
    if (!locked) return;
    const mx = Math.max(-60, Math.min(60, e.movementX));
    const my = Math.max(-60, Math.min(60, e.movementY));
    player.yaw -= mx * 0.0022;
    player.pitch -= my * 0.0022;
    const lim = Math.PI / 2 - 0.01;
    player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
  });

  document.addEventListener('mousedown', (e) => {
    /* inventory open: click through the virtual cursor, never mine */
    if (invOpen) {
      if (locked && e.button === 0) {
        const el = document.elementFromPoint(cursorX, cursorY);
        if (el) {
          const item = el.closest('.inv-item');
          if (item) item.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          else {
            const btn = el.closest('button');
            if (btn) btn.click();
          }
        }
      }
      return;
    }
    if (!locked) return;
    /* left click: attack a mob if it is in the crosshair, else mine */
    if (e.button === 0) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      const mob = Mobs.raycastHit(camera.position, dir, 3.6);
      if (mob) {
        Mobs.hit(mob, 4, dir.x, dir.z);
        swingT = 0;
        sfx('hit', 0);
        return;
      }
      mouseLeft = true; mineTimer = 0;
    }
    if (e.button === 2) { mouseRight = true; mineTimer = 0; }
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseLeft = false;
    if (e.button === 2) mouseRight = false;
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('wheel', (e) => {
    /* inventory open: wheel scrolls the item list */
    if (invOpen) {
      const grid = document.getElementById('inv-grid');
      if (grid) grid.scrollTop += e.deltaY;
      return;
    }
    if (!locked) return;
    selectSlot(selected + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });

  let debugOn = false;
  document.addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); debugOn = !debugOn; debugEl.classList.toggle('hidden', !debugOn); }
    /* E toggles the inventory — works from the game AND from the pause menu */
    if (e.code === 'KeyE' && !e.repeat && e.target.tagName !== 'INPUT' && worldReady) {
      e.preventDefault();
      if (invOpen) closeInventory(); else openInventory();
      return;
    }
    if (!locked) return;
    if (invOpen) return;   // no game keys while browsing the inventory
    if (e.code === 'Space') e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;   // ignore auto-repeat for action keys
    if (e.code === 'KeyF') {
      player.fly = !player.fly;
      player.vel.y = 0;
      showToast(player.fly ? 'Fly mode ON (Space up / Ctrl down)' : 'Fly mode OFF');
    }
    if (e.code === 'KeyQ') placeQueued = true;   // place block
    if (e.code === 'KeyR') { player.pos.copy(spawnPoint); player.vel.set(0, 0, 0); showToast('Teleported to spawn'); }
    if (/^Digit[1-9]$/.test(e.code)) selectSlot(parseInt(e.code[5]) - 1);
  });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- voxel raycast (Amanatides & Woo DDA) ---------- */
  function raycastVoxel(ox, oy, oz, dx, dy, dz, maxDist) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDx = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tX = dx !== 0 ? (dx > 0 ? (x + 1 - ox) : (ox - x)) * tDx : Infinity;
    let tY = dy !== 0 ? (dy > 0 ? (y + 1 - oy) : (oy - y)) * tDy : Infinity;
    let tZ = dz !== 0 ? (dz > 0 ? (z + 1 - oz) : (oz - z)) * tDz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 128; i++) {
      const id = world.getBlock(x, y, z);
      if (id !== B.AIR && id !== B.WATER) return { x, y, z, nx, ny, nz, id };
      if (tX < tY && tX < tZ) { x += stepX; t = tX; tX += tDx; nx = -stepX; ny = 0; nz = 0; }
      else if (tY < tZ) { y += stepY; t = tY; tY += tDy; nx = 0; ny = -stepY; nz = 0; }
      else { z += stepZ; t = tZ; tZ += tDz; nx = 0; ny = 0; nz = -stepZ; }
      if (t > maxDist) return null;
    }
    return null;
  }

  /* ---------- block edit ---------- */
  function rebuildChunks(list) {
    for (const [cx, cz] of list) world.buildChunkMesh(cx, cz);
  }
  function doBreak(hit) {
    if (!hit || hit.id === B.BEDROCK) return;
    const list = world.setBlock(hit.x, hit.y, hit.z, B.AIR);
    rebuildChunks(list);
    Redstone.onBreak(hit.x, hit.y, hit.z);
    spawnBurst(hit.x, hit.y, hit.z, hit.id);
    sfx('break', hit.id);
    swingT = 0;
    /* survival: mined blocks go to your inventory (creative: they don't) */
    if (gameMode === 'survival') addSurvivalItem(hit.id);
  }
  function doPlace(hit) {
    if (!hit) return;
    /* right-click on redstone mechanisms = use them */
    if (Redstone.isInteractive(hit.x, hit.y, hit.z)) {
      Redstone.interact(hit.x, hit.y, hit.z);
      swingT = 0;
      return;
    }
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    const cur = world.getBlock(px, py, pz);
    if (cur !== B.AIR && cur !== B.WATER) return;
    /* don't place inside the player */
    const p = player.pos, HALF = player.HALF, H = player.HEIGHT;
    if (px + 1 > p.x - HALF && px < p.x + HALF &&
        py + 1 > p.y && py < p.y + H &&
        pz + 1 > p.z - HALF && pz < p.z + HALF) return;
    const id = HOTBAR[selected];
    if (!id) { if (gameMode === 'survival') showToast('Нет блоков — добудь их!'); return; }
    if (gameMode === 'survival') {
      if (!(stock[id] > 0)) { showToast('Нет блоков — добудь их!'); return; }
      stock[id]--;
      updateSlotBadges();
    }
    const list = world.setBlock(px, py, pz, id);
    rebuildChunks(list);
    Redstone.onPlace(px, py, pz, id, [-hit.nx, -hit.ny, -hit.nz]);
    sfx('place', id);
    swingT = 0;
  }

  /* ---------- chunk streaming ---------- */
  /* Loading runs on a setInterval (not rAF) so it keeps working even when
     the window is in the background — rAF is paused by browsers there. */
  let buildQueue = [];
  let lastPcx = null, lastPcz = null;
  let renderDist = START_DIST;
  let worldReady = false;
  let totalToBuild = 1;

  function refreshQueue(force) {
    const pcx = Math.floor(player.pos.x / CS), pcz = Math.floor(player.pos.z / CS);
    if (!force && pcx === lastPcx && pcz === lastPcz) return;
    lastPcx = pcx; lastPcz = pcz;
    buildQueue = [];
    for (let dx = -renderDist; dx <= renderDist; dx++) {
      for (let dz = -renderDist; dz <= renderDist; dz++) {
        const cx = pcx + dx, cz = pcz + dz;
        if (!world.isMeshed(cx, cz)) buildQueue.push([cx, cz, dx * dx + dz * dz]);
      }
    }
    buildQueue.sort((a, b) => a[2] - b[2]);
    world.unloadMeshesAround(pcx, pcz, renderDist + 1);
  }

  function loaderTick() {
    if (!gameStarted) return;   // world generates only after START in the menu
    if (!worldReady) {
      processQueue(120);
      const done = totalToBuild - buildQueue.length;
      VcMenu.setProgress(done / totalToBuild);
      if (buildQueue.length === 0) {
        worldReady = true;
        renderDist = RENDER_DIST;   // expand view distance once the game starts
        refreshQueue(true);
        VcMenu.setResumeTitle('Готово!');
        VcMenu.showResume();
        /* keep the interval running — it streams new chunks while playing */
      }
    } else {
      processQueue(8);   // stream new chunks while playing (also works in background)
      refreshQueue(false);
    }
  }
  let loaderTimer = setInterval(loaderTick, 30);

  function processQueue(budgetMs) {
    const t0 = performance.now();
    while (buildQueue.length && performance.now() - t0 < budgetMs) {
      const [cx, cz] = buildQueue.shift();
      if (!world.isMeshed(cx, cz)) world.buildChunkMesh(cx, cz);
    }
  }

  /* ---------- day / night sky ---------- */
  let tDay = 0.06;   // start just after dawn
  function updateSky(dt) {
    tDay = (tDay + dt / DAY_LEN) % 1;
    const ang = tDay * Math.PI * 2;
    const elev = Math.sin(ang);
    const daylight = smoothstep(-0.1, 0.25, elev);
    daylightNow = daylight;

    skyCol.lerpColors(SKY_NIGHT, SKY_DAY, daylight);
    const sunsetAmt = Math.max(0, 1 - Math.abs(elev) / 0.16) * 0.5;
    skyCol.lerp(SKY_SUNSET, sunsetAmt);
    renderer.setClearColor(skyCol);
    scene.fog.color.copy(skyCol);
    scene.fog.near = 20;
    scene.fog.far = RENDER_DIST * CS - 4;

    const bright = 0.28 + 0.72 * daylight;
    mats.solid.color.setScalar(bright);
    mats.water.color.setScalar(bright);
    mats.glass.color.setScalar(bright);
    handMat.color.setScalar(bright);

    const cam = camera.position;
    const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.3).normalize();
    sun.position.set(cam.x + sunDir.x * 400, cam.y + sunDir.y * 400, cam.z + sunDir.z * 400);
    moon.position.set(cam.x - sunDir.x * 400, cam.y - sunDir.y * 400, cam.z - sunDir.z * 400);
    sun.lookAt(cam); moon.lookAt(cam);
    sun.material.color.setRGB(1, 0.95, 0.65 * bright + 0.2);

    stars.material.opacity = (1 - daylight) * 0.9;
    stars.position.set(cam.x, 0, cam.z);
    stars.rotation.y = tDay * Math.PI * 0.5;

    clouds.position.set(cam.x, 93, cam.z);
    cloudTex.offset.x += dt * 0.0015;
    clouds.material.color.setScalar(0.35 + 0.65 * daylight);
  }

  /* ---------- underwater fog ---------- */
  function updateWaterFX() {
    const eyeId = world.getBlock(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
    const uw = eyeId === B.WATER;
    tintEl.style.opacity = uw ? 1 : 0;
    if (uw) {
      scene.fog.near = 0;
      scene.fog.far = 22;
      scene.fog.color.setRGB(0.08, 0.22, 0.5).multiplyScalar(mats.solid.color.r);
      renderer.setClearColor(scene.fog.color);
    }
  }

  /* ---------- debug ---------- */
  let fps = 0, fpsAcc = 0, fpsN = 0;
  const CARDINALS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
  function updateDebug(hit) {
    if (!debugOn) return;
    const p = player.pos;
    let facing = Math.round(((player.yaw / (Math.PI * 2)) % 1 + 1) % 1 * 8) % 8;
    const target = hit ? `${defOf(hit.id).name} (${hit.x},${hit.y},${hit.z})` : '—';
    debugEl.textContent =
      `VoxelCraft  |  ${fps} fps\n` +
      `XYZ: ${p.x.toFixed(2)} / ${p.y.toFixed(2)} / ${p.z.toFixed(2)}\n` +
      `Chunk: ${Math.floor(p.x / CS)}, ${Math.floor(p.z / CS)}  |  Facing: ${CARDINALS[facing]}\n` +
      `Target: ${target}\n` +
      `Time: ${(tDay * 24).toFixed(1)}h  |  Fly: ${player.fly ? 'on' : 'off'}  |  Chunks: ${world.chunks.size}`;
  }

  /* ---------- main loop ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

    /* player (no movement while the inventory is open; touch joystick feeds input) */
    if (invOpen) player.touchInput = null;
    else if (isTouchPlay()) {
      player.touchInput = VcMenu.touch.move;
      if (VcMenu.touch.jump) keys.Space = true;
    } else player.touchInput = null;
    const fallV = player.vel.y;
    const stepEvt = player.update(dt, invOpen ? {} : keys);
    if (isTouchPlay() && !VcMenu.touch.jump) delete keys.Space;
    if (stepEvt === 'step') {
      const groundId = world.getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.5), Math.floor(player.pos.z));
      sfx('step', groundId || B.DIRT);
    }
    if (player.pos.y < -12) { player.pos.copy(spawnPoint); player.vel.set(0, 0, 0); showToast('You fell out of the world!'); }
    /* fall damage */
    if (player.onGround && fallV < -12 && !player.fly && !player.inWater) {
      damagePlayer(Math.min(19, Math.floor((-fallV - 12) / 2.5) + 1));
    }
    /* mobs + regen */
    Mobs.update(dt, daylightNow);
    regenT += dt;
    if (regenT > 4 && hp < 20 && !dead && gameStarted) { regenT = 0; hp = Math.min(20, hp + 1); updateHearts(); }

    /* camera */
    camera.position.set(player.pos.x, player.eyeY(), player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    const bob = Math.sin(player.bobPhase * 2) * 0.05 * player.bobAmt;
    camera.position.y += bob;
    const targetFov = player.sprint && !player.fly ? 82 : (player.fly && player.sprint ? 88 : 75);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, 8 * dt);
      camera.updateProjectionMatrix();
    }

    /* sky & fx */
    updateSky(dt);
    updateWaterFX();
    updateBursts(dt);

    /* targeting */
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const eye = camera.position;
    const hit = raycastVoxel(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, REACH);
    /* mob in crosshair hides the block outline (click = attack) */
    const mobHit = Mobs.raycastHit(eye, dir, 3.6);
    selBox.visible = !!hit && !mobHit;
    if (hit && selBox.visible) selBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

    /* mining / placing (mouse or touch buttons) */
    if (locked || (isTouchPlay() && gameStarted)) {
      mineTimer -= dt;
      const mining = mouseLeft || (isTouchPlay() && VcMenu.touch.mine && !invOpen);
      if (mineTimer <= 0) {
        if (mining) { doBreak(hit); mineTimer = MINE_COOLDOWN; }
        else if (mouseRight || placeQueued) { doPlace(hit); mineTimer = MINE_COOLDOWN; }
      }
      if (!mining) placeQueued = false;
    }

    /* hand animation */
    swingT = Math.min(1, swingT + dt * 4.5);
    const swing = Math.sin(swingT * Math.PI);
    hand.position.set(0.5, -0.35 + Math.sin(player.bobPhase * 2) * 0.02 * player.bobAmt - swing * 0.14, -1.15);
    hand.rotation.set(-0.35 - swing * 0.7, 0.65, 0.15);

    updateDebug(hit);
    renderer.render(scene, camera);
  }

  /* ---------- world save / load (like real Minecraft) ---------- */
  let saveId = null;
  function getSavedWorlds() {
    const worlds = JSON.parse(localStorage.getItem('vcWorlds') || '{}');
    return Object.entries(worlds).map(([id, w]) => ({ id, name: w.name, mode: w.mode, biome: w.opts && w.opts.biome, ts: w.ts }))
      .sort((a, b) => b.ts - a.ts);
  }
  function saveWorld() {
    if (!gameStarted) { showToast('Сначала начни игру'); return; }
    const worlds = JSON.parse(localStorage.getItem('vcWorlds') || '{}');
    if (!saveId) saveId = 'w' + Date.now();
    worlds[saveId] = {
      name: 'Мир ' + Object.keys(worlds).length,
      seed: world.seed,
      opts: JSON.parse(JSON.stringify(opts)),
      mode: gameMode,
      edits: world.getEdits(),
      player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, fly: player.fly },
      hp, stock: JSON.parse(JSON.stringify(stock)),
      survivalHotbar: survivalHotbar.slice(),
      time: tDay,
      ts: Date.now()
    };
    localStorage.setItem('vcWorlds', JSON.stringify(worlds));
    showToast('Мир сохранён 💾');
    saveId = saveId;
  }
  function deleteWorld(id) {
    const worlds = JSON.parse(localStorage.getItem('vcWorlds') || '{}');
    delete worlds[id];
    localStorage.setItem('vcWorlds', JSON.stringify(worlds));
    if (saveId === id) saveId = null;
    showToast('Мир удалён');
  }
  function loadWorld(id) {
    const worlds = JSON.parse(localStorage.getItem('vcWorlds') || '{}');
    const w = worlds[id];
    if (!w) return;
    opts = w.opts; gameMode = w.mode || 'creative'; gameStarted = true;
    saveId = id;
    dead = false; hp = w.hp != null ? w.hp : 20; updateHearts();
    for (const k in stock) delete stock[k];
    Object.assign(stock, w.stock || {});
    survivalHotbar = (w.survivalHotbar || [0,0,0,0,0,0,0,0,0]).slice();
    syncHotbar();
    VCInventory.setSurvival(gameMode === 'survival' ? (bid) => (stock[bid] || 0) : null);
    world.reseed(w.seed, w.opts);
    world.setEdits(w.edits || {});
    for (const c of world.chunks.values()) world.disposeMeshes(c);
    world.chunks.clear();
    Mobs.reset();
    Mobs.setDifficulty(w.opts.difficulty, w.opts.difficulty === 'hardcore', gameMode);
    tDay = w.time != null ? w.time : 0.1;
    player.pos.set(w.player.x, w.player.y, w.player.z);
    player.vel.set(0, 0, 0);
    player.fly = !!w.player.fly;
    spawnPoint = player.pos.clone();
    worldReady = false;
    renderDist = START_DIST;
    lastPcx = null; lastPcz = null;
    refreshQueue(true);
    totalToBuild = buildQueue.length || 1;
    for (let i = 0; i < 9; i++) drawSlotIcon(i);
    updateSlotBadges();
    updateFlyBtn();
    VcMenu.showScreen('loading');
  }
  function updateFlyBtn() {
    const el = document.getElementById('tc-fly');
    if (el) el.style.display = (gameMode === 'creative' && (S2_device() === 'phone' || S2_device() === 'tablet')) ? 'block' : 'none';
  }
  function S2_device() { return window.VcMenu ? VcMenu.settings.device : 'computer'; }

  /* ---------- health / damage / death ---------- */
  const $ = id => document.getElementById(id);
  let hp = 20, invulnUntil = 0, regenT = 0, dead = false, gameStarted = false;
  const heartsEl = document.getElementById('hearts');
  const dmgFlash = document.getElementById('dmg-flash');
  function updateHearts() {
    let s = '';
    for (let i = 0; i < 10; i++) {
      if (hp >= (i + 1) * 2) s += '<span class="heart full">❤</span>';
      else if (hp === i * 2 + 1) s += '<span class="heart half">❤</span>';
      else s += '<span class="heart empty">❤</span>';
    }
    heartsEl.innerHTML = s;
  }
  function damagePlayer(n) {
    if (dead || !gameStarted || gameMode === 'creative') return;
    if (performance.now() < invulnUntil) return;
    invulnUntil = performance.now() + 700;
    hp = Math.max(0, hp - n);
    updateHearts();
    dmgFlash.style.opacity = 0.55;
    setTimeout(() => dmgFlash.style.opacity = 0, 180);
    sfx('hit', 0);
    if (hp <= 0) die();
  }
  function die() {
    dead = true;
    locked = false;
    try { document.exitPointerLock(); } catch (e) { }
    VCInventory.hide(); VcMenu.hideOverlay();
    $('respawn-btn').style.display = opts ? (opts.difficulty === 'hardcore' ? 'none' : 'inline-block') : 'inline-block';
    $('death-screen').classList.remove('hidden');
    sfx('hit', 0);
  }
  function respawn() {
    if (opts && opts.difficulty === 'hardcore') { backToMenu(); return; }
    dead = false;
    hp = 20; updateHearts();
    player.pos.copy(spawnPoint); player.vel.set(0, 0, 0);
    $('death-screen').classList.add('hidden');
    requestLock();
  }
  $('respawn-btn').onclick = respawn;
  $('death-menu').onclick = () => {
    $('death-screen').classList.add('hidden');
    dead = false;
    if (opts && opts.difficulty === 'hardcore') { backToMenu(); }
    else { hp = 20; updateHearts(); player.pos.copy(spawnPoint); player.vel.set(0, 0, 0); VcMenu.showMain(); }
  };
  function backToMenu() {
    gameStarted = false;
    dead = false;
    hp = 20; updateHearts();
    Mobs.reset();
    VcMenu.showMain();
    showToast('Хардкор: мир удалён');
  }

  /* ---------- mobs ---------- */
  Mobs.init({
    world, player,
    fx: {
      ready: () => worldReady && gameStarted && !dead,
      scene, burst: spawnBurst, sfx, note: tone,
      damagePlayer,
      explode: (x, y, z, r) => Redstone.explode(x, y, z, r)
    }
  });

  /* ---------- menu ---------- */
  let opts = null;
  VcMenu.init({
    onStart: (o, isLobby) => {
      opts = o;
      gameStarted = true;
      gameMode = o.mode || 'creative';
      dead = false; hp = 20; updateHearts();
      /* survival starts with an EMPTY inventory; creative has everything */
      for (const k in stock) delete stock[k];
      survivalHotbar = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      syncHotbar();
      VCInventory.setSurvival(gameMode === 'survival' ? (id) => (stock[id] || 0) : null);
      /* reseed world with chosen settings */
      world.reseed(o.seed || 1337, { biome: o.biome, mountains: o.mountains, caves: o.caves });
      for (const c of world.chunks.values()) world.disposeMeshes(c);
      world.chunks.clear();
      Mobs.reset();
      Mobs.setDifficulty(o.difficulty, o.difficulty === 'hardcore', gameMode);
      spawnPoint = findSpawn();
      player.pos.copy(spawnPoint); player.vel.set(0, 0, 0);
      player.fly = false;
      worldReady = false;
      renderDist = START_DIST;
      lastPcx = null; lastPcz = null;
      refreshQueue(true);
      totalToBuild = buildQueue.length || 1;
      for (let i = 0; i < 9; i++) drawSlotIcon(i);
      updateSlotBadges();
      updateFlyBtn();
      VcMenu.showScreen('loading');
      if (isLobby) showToast('Лобби: ' + (window.__lobbyCode || ''));
    },
    requestLock,
    onLook: (dx, dy) => {
      if (!locked && !isTouchPlay()) return;
      player.yaw -= dx * 0.0035;
      player.pitch -= dy * 0.0035;
      const lim = Math.PI / 2 - 0.01;
      player.pitch = Math.max(-lim, Math.min(lim, player.pitch));
    },
    onPlace: () => { placeQueued = true; },
    onInv: () => {
      if (invOpen) closeInventory(); else if (worldReady) openInventory();
    },
    onPause: () => {
      if (dead || !gameStarted) return;
      VcMenu.setResumeTitle('Пауза');
      VcMenu.showPause();
    },
    onFly: () => {
      if (!gameStarted) return;
      if (gameMode !== 'creative') { showToast('Полёт только в креативе'); return; }
      player.fly = !player.fly;
      player.vel.y = 0;
      showToast(player.fly ? 'Полёт ВКЛ' : 'Полёт ВЫКЛ');
    },
    onSaveWorld: () => saveWorld(),
    getSavedWorlds: () => getSavedWorlds(),
    onLoadWorld: (id) => loadWorld(id),
    onDeleteWorld: (id) => deleteWorld(id),
    getOpts: () => opts,
    onExitToMenu: () => { gameStarted = false; Mobs.reset(); dead = false; hp = 20; updateHearts(); }
  });
  function isTouchPlay() {
    return VcMenu.settings.device === 'phone' || VcMenu.settings.device === 'tablet';
  }

  /* ---------- boot ---------- */
  selectSlot(0);
  updateHearts();
  requestAnimationFrame(frame);

  /* debug hook (used for automated testing) */
  window.VC = { world, player, camera, doBreak, doPlace, raycastVoxel, HOTBAR, selectSlot, pressPlace: () => { placeQueued = true; },
                damagePlayer, respawn: () => { dead = false; hp = 20; updateHearts(); player.pos.copy(spawnPoint); } };

})();
;try{console.log('VCMARK:main');}catch(e){}
