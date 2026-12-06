/* ============ Creative inventory UI (E key) ============ */
'use strict';

const VCInventory = (() => {

  const D = VCInvData;
  const CELL = 32, COLS = 64;

  let atlas = null;          // finalized atlas {canvas, COLS, ROWS, ...}
  let sheetURL = null;       // dataURL of icon sheet
  const cellOf = new Map();  // entry index -> [col, row]
  let ui = null;             // dom refs
  let visible = false;
  let filter = 'all';        // all | block | item
  let query = '';

  /* ---------- color for item icons ---------- */
  const MAT_COLORS = {
    wooden: '#a8834a', stone: '#8a8a8a', copper: '#c96f45', iron: '#d8d8d8',
    golden: '#f5d84a', diamond: '#5fe0da', netherite: '#4a4245', leather: '#a06a3a',
    chainmail: '#9a9aa2', chain: '#9a9aa2', lapis: '#3355b5', quartz: '#e8e0d5',
    emerald: '#30c860', amethyst: '#8a5fd8', coal: '#2a2a2a', charcoal: '#38302a',
    clay: '#a0a5ab', brick: '#96403a', resin: '#e8802a', nether_brick: '#3b1f28',
    prismarine: '#5f9d8a', slime: '#79c05a', magma: '#e07b28', blaze: '#f0a02a',
    phantom: '#3a4a5a', breeze: '#8ad0e0', honey: '#f0a03a', bone: '#e8e4d4',
    flint: '#3a3a3e', gunpowder: '#5a5a5a', string: '#e8e8e8', feather: '#f0f0f0',
    wheat: '#d8b84a', sugar: '#f0f0f0', ink: '#1a1a2a', glow_ink: '#4ad0c0',
    cocoa: '#8a5a2a', honeycomb: '#e8a83c', echo: '#2ad0c0', nautilus: '#e8c84a',
    ender: '#2a8a7a', experience: '#8ae03a', firework: '#d84a4a', nether_star: '#f0e8d8',
    water: '#3a6ad0', lava: '#e07020', milk: '#f0f0f0', powder_snow: '#eef6ff',
    axolotl: '#7ab8e0', sulfur: '#d9c53e', tadpole: '#5a9a5a', cod: '#8a9a6a',
    salmon: '#c07070', tropical_fish: '#e8a03a', pufferfish: '#c8a83a',
    arrow: '#d8d8d8', saddle: '#8a5a3a', name_tag: '#c8a870', lead: '#c8a8a8',
    elytra: '#4a5a6a', trident: '#5a8a8a', mace: '#7a4a3a', totem_of_undying: '#4ac08a',
    shield: '#8a6a4a', map: '#d8d0a8', compass: '#c8c8cc', clock: '#d8c84a',
    spyglass: '#8a6a4a', painting: '#a86a32', item_frame: '#a86a32',
    flower_pot: '#a86a3a', armor_stand: '#a8a8a8', end_crystal: '#d8d0e8',
    goat_horn: '#c8b890', brush: '#a88a4a', shears: '#b8b8c0',
    flint_and_steel: '#8a8a8e', bowl: '#8a6a3a', paper: '#f0f0e8',
    raw_iron: '#b08b60', raw_copper: '#a96f4a', raw_gold: '#d4a03f',
    netherite_scrap: '#5a4436', stick: '#8a6a3a', glass_bottle: '#c8d8e0',
    minecart: '#8a8a8e', disc_fragment: '#3a3a3a', nether_wart: '#a03a3a',
    spider_eye: '#8a3a3a', fermented_spider_eye: '#8a5a3a',
    wheat_seeds: '#7a9a3a', pumpkin_seeds: '#c8a83a', melon_seeds: '#8a9a3a',
    beetroot_seeds: '#8a4a3a', beetroot: '#a03a4a', torchflower_seeds: '#e88a2a',
    pitcher_pod: '#8a5fd0'
  };
  function itemColor(entry) {
    const bare = D.bareOf(entry.id);
    for (const k in MAT_COLORS) if (bare.includes(k)) return MAT_COLORS[k];
    const col = D.colorOf(bare);
    if (col) return col;
    if (/potion/.test(bare)) return ['#c84ad0', '#3a6ad0', '#3ad090'][bare.length % 3];
    if (/_spawn_egg$/.test(bare)) {
      let h = 0; for (let i = 0; i < bare.length; i++) h = (h * 31 + bare.charCodeAt(i)) | 0;
      return `hsl(${(h >>> 0) % 360} 55% 55%)`;
    }
    if (/apple|beetroot|berries|cherry/.test(bare)) return '#d84a4a';
    if (/porkchop|meat|beef|mutton/.test(bare)) return '#d88a7a';
    if (/cod|salmon|fish|kelp/.test(bare)) return '#5a9ac0';
    if (/bread|cookie|cake|pumpkin_pie/.test(bare)) return '#c8a05a';
    if (/stew|soup/.test(bare)) return '#8a6a3a';
    let h = 0; for (let i = 0; i < bare.length; i++) h = (h * 31 + bare.charCodeAt(i)) | 0;
    return `hsl(${(h >>> 0) % 360} 40% 58%)`;
  }

  /* ---------- icon painters ---------- */
  function drawIsoCube(ctx, tiles, x, y, S) {
    const A = atlas.canvas, AC = atlas.COLS;
    const src = t => [(t % AC) * 16, ((t / AC) | 0) * 16];
    ctx.imageSmoothingEnabled = false;
    const k = S / 32;
    const face = (tile, m, shade) => {
      const [sx, sy] = src(tile);
      ctx.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, x + m[4] * k, y + m[5] * k);
      ctx.drawImage(A, sx, sy, 16, 16, 0, 0, 16, 16);
      if (shade > 0) {
        ctx.globalAlpha = shade;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 16, 16);
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
    const top = tiles[2], side = tiles[0];
    face(top, [15 / 16, 0.5, -15 / 16, 0.5, 16, 0], 0);        // top
    face(side, [15 / 16, 0.5, 0, 1, 1, 8], 0.22);              // left
    face(side, [15 / 16, -0.5, 0, 1, 16, 16], 0.4);            // right
  }

  function drawFlat(ctx, tile, x, y, S) {
    const A = atlas.canvas, AC = atlas.COLS;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(A, (tile % AC) * 16, ((tile / AC) | 0) * 16, 16, 16, x + 3, y + 3, S - 6, S - 6);
  }

  /* ---- Minecraft-style pixel-art item icons (8x8 grids) ---- */
  const GRIDS = {
    sword: ['......PP', '.....PPW', '....PPW.', '...PPW..', '..PPW...', '.SP.....', 'SS......', 'S.......'],
    pickaxe: ['.PPPPP..', 'PP...PP.', 'P....SS.', '....SS..', '...SS...', '..SS....', '.SS.....', 'SS......'],
    axe: ['..PPP...', '.PPPPP..', '.PP.SS..', '....SS..', '...SS...', '..SS....', '.SS.....', 'SS......'],
    shovel: ['.....PP.', '....PPP.', '....PP..', '...SS...', '..SS....', '.SS.....', 'SS......', 'S.......'],
    hoe: ['...PPPP.', '.....PP.', '....SS..', '...SS...', '..SS....', '.SS.....', 'SS......', 'S.......'],
    ingot: ['........', '........', '...PPPP.', '..PWWPP.', '.PPPPPP.', '.PPPPP..', '........', '........'],
    gem: ['........', '...PP...', '..PWWP..', '.PPWWPP.', '.PPPPPP.', '..PPPP..', '...PP...', '........'],
    food: ['...SS...', '..PP.P..', '.PPPPPP.', '.PWPPPP.', '.PPPPPP.', '.PPPP...', '..PPP...', '........'],
    potion: ['...SS...', '...SS...', '..GGGG..', '.G....G.', 'G..CC..G', 'G..CC..G', '.GCCCC.G', '..GGGG..'],
    egg: ['........', '...PP...', '..PPPP..', '.PWPPPP.', '.PPPPPP.', '.PPPPPP.', '..PPPP..', '........'],
    disc: ['........', '..PPPP..', '.PPPPPP.', 'PPPDDPPP', 'PPPDDPPP', '.PPPPPP.', '..PPPP..', '........'],
    bucket: ['........', '.G....G.', 'G.GGGG.G', '.GPPPPG.', '.GCCCCG.', '.GCCCCG.', '..GGGG..', '........'],
    meat: ['........', '..PPPP..', '.PWWPPP.', '.PPPPPP.', '.PPPP...', '..PPP...', '........', '........'],
    stew: ['........', '........', '.GGGGGG.', 'G.CCCC.G', 'G......G', '.GGGGGG.', '..GGGG..', '........'],
    cart: ['........', '.PPPPPP.', 'P......P', 'P......P', '.PPPPPP.', '..D..D..', '........', '........'],
    book: ['.PPPPPP.', '.PWWWWW.', '.PWWWWW.', '.PWWWWW.', '.PWWWWW.', '.PPPPPP.', '........', '........'],
    dust: ['..P..P..', '.P.PP.P.', '..PPPP..', '.PPPPPP.', '..PPPP..', '.P.PP.P.', '..P..P..', '........'],
    bow: ['..PPP...', '.P...P..', 'P.....P.', 'P.....S.', 'P.....S.', 'P.....P.', '.P...P..', '..PPP...'],
    arrow: ['......PP', '.....PPP', '....SS..', '...SS...', '..SS....', '.SS.....', 'SSS.....', 'SS......'],
    helm: ['........', '..PPPP..', '.PPPPPP.', '.PP..PP.', '.PPPPPP.', '.PP..PP.', '........', '........'],
    chest: ['.PP..PP.', '.PPPPPP.', '.PPPPPP.', '.PPPPPP.', '.PPPPPP.', '..PPPP..', '........', '........'],
    legs: ['.PPPPPP.', '.PPPPPP.', '.PP..PP.', '.PP..PP.', '.PP..PP.', '.PP..PP.', '........', '........'],
    boots: ['........', '........', '..PP....', '..PP....', '..PPPP..', '.PPPPPP.', '.PPPPPP.', '........'],
    pouch: ['........', '...PP...', '..PPPP..', '.PPPPPP.', '.PPPPPP.', '.PPPPPP.', '..PPPP..', '........'],
    cakeI: ['........', '.WWWWWW.', '.PCPCPC.', '.PPPPPP.', '.PCPCPC.', '.PPPPPP.', '.WWWWWW.', '........'],
  };

  function drawItem(ctx, kind, color, x, y, S) {
    const grid = GRIDS[kind] || GRIDS.pouch;
    /* char colors depend on the item kind */
    const cols = { W: 'rgba(255,255,255,0.85)', D: '#16161a' };
    if (kind === 'potion') { cols.P = '#9aa8b4'; cols.G = '#9aa8b4'; cols.S = '#b98a4a'; cols.C = color; }
    else if (kind === 'bucket') { cols.P = '#9aa8b4'; cols.G = '#9aa8b4'; cols.C = color; }
    else if (kind === 'stew') { cols.G = '#8a6a3a'; cols.C = color; }
    else if (kind === 'cart') { cols.P = color; cols.S = color; }
    else if (kind === 'food' || kind === 'meat') { cols.S = '#4a8a2a'; cols.P = color; }
    else if (['sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'arrow', 'bow'].includes(kind)) { cols.S = '#6a4a20'; cols.P = color; }
    else { cols.P = color; cols.S = '#3a3a3e'; }
    if (kind === 'egg') cols.W = 'rgba(255,255,255,0.7)';

    const cell = (S - 4) / 8;
    ctx.imageSmoothingEnabled = false;
    for (let gy = 0; gy < 8; gy++) {
      const row = grid[gy];
      for (let gx = 0; gx < 8; gx++) {
        const ch = row[gx];
        if (ch === '.' || ch === undefined) continue;
        const col = cols[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x + 2 + gx * cell, y + 2 + gy * cell, cell + 0.35, cell + 0.35);
      }
    }
  }

  /* ---------- icon sheet build ---------- */
  function buildSheet() {
    const rows = Math.ceil(D.entries.length / COLS);
    const canvas = document.createElement('canvas');
    canvas.width = COLS * CELL; canvas.height = rows * CELL;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    D.entries.forEach((e, i) => {
      const col = i % COLS, row = (i / COLS) | 0;
      cellOf.set(i, [col, row]);
      const x = col * CELL, y = row * CELL;
      if (e.blockId != null) {
        const def = BLOCK_DEF[e.blockId];
        if (['cross', 'torch', 'plate', 'carpet', 'candle', 'trapdoor'].includes(def.shape)) drawFlat(ctx, def.tiles[0], x, y, CELL);
        else drawIsoCube(ctx, def.tiles, x, y, CELL);
      } else {
        drawItem(ctx, e.kind || D.itemKind(e.id), itemColor(e), x, y, CELL);
      }
    });
    sheetURL = canvas.toDataURL();
  }

  /* ---------- UI ---------- */
  function buildUI() {
    const root = document.createElement('div');
    root.id = 'inventory-panel';
    root.innerHTML = `
      <div class="inv-head">
        <span class="inv-title">Инвентарь</span>
        <input id="inv-search" type="text" placeholder="Поиск… (имя или id)" autocomplete="off">
        <div class="inv-tabs">
          <button data-f="all" class="on">Все</button>
          <button data-f="block">Блоки</button>
          <button data-f="redstone">Редстоун</button>
          <button data-f="item">Предметы</button>
        </div>
        <span id="inv-count"></span>
      </div>
      <div id="inv-grid"></div>
      <div class="inv-foot">Клик — положить блок в выбранный слот хотбара (нельзя поставить — предмет) &nbsp;•&nbsp; E / Esc — закрыть</div>
      <div id="inv-tip" class="hidden"></div>
    `;
    document.getElementById('inventory').appendChild(root);

    const grid = root.querySelector('#inv-grid');
    const frag = document.createDocumentFragment();
    D.entries.forEach((e, i) => {
      const [col, row] = cellOf.get(i);
      const d = document.createElement('div');
      d.className = 'inv-item';
      d.dataset.i = i;
      d.style.backgroundImage = `url(${sheetURL})`;
      d.style.backgroundPosition = `${-col * CELL}px ${-row * CELL}px`;
      d.style.backgroundSize = `${COLS * CELL}px auto`;
      frag.appendChild(d);
    });
    grid.appendChild(frag);

    /* interactions */
    grid.addEventListener('click', ev => {
      const t = ev.target.closest('.inv-item');
      if (!t) return;
      const e = D.entries[+t.dataset.i];
      if (e.blockId != null) {
        if (opts.onAssign) opts.onAssign(e);
      } else if (opts.onDeny) opts.onDeny(e);
    });
    root.querySelector('#inv-search').addEventListener('input', ev => {
      query = ev.target.value.trim().toLowerCase();
      applyFilter();
    });
    root.querySelector('.inv-tabs').addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      filter = b.dataset.f;
      root.querySelectorAll('.inv-tabs button').forEach(x => x.classList.toggle('on', x === b));
      applyFilter();
    });
    const tip = root.querySelector('#inv-tip');
    grid.addEventListener('mousemove', ev => {
      showTip(ev.clientX - root.getBoundingClientRect().left, ev.clientY - root.getBoundingClientRect().top, ev.target);
    });
    grid.addEventListener('mouseleave', () => tip.classList.add('hidden'));

    /* hover from the virtual cursor (pointer-lock inventory) */
    VCInventory.hoverAt = (cx, cy) => {
      const el = document.elementFromPoint(cx, cy);
      const r = root.getBoundingClientRect();
      showTip(cx - r.left, cy - r.top, el);
    };
    function showTip(px, py, target) {
      const t = target && target.closest ? target.closest('.inv-item') : null;
      if (!t) { tip.classList.add('hidden'); return; }
      const e = D.entries[+t.dataset.i];
      tip.textContent = e.name + '\n' + e.id + (e.blockId == null ? '\n(предмет — нельзя поставить)' : '');
      tip.style.left = Math.min(px + 14, root.clientWidth - 230) + 'px';
      tip.style.top = py + 14 + 'px';
      tip.classList.remove('hidden');
    }

    /* close keys */
    document.addEventListener('keydown', ev => {
      if (!visible || ev.repeat) return;
      if (ev.code === 'Escape' || (ev.code === 'Enter' && ev.target.tagName !== 'INPUT')) {
        ev.preventDefault();
        opts.onClose && opts.onClose();
      }
    });

    ui = { root, grid };
    applyFilter();
  }

  /* redstone family for the dedicated tab */
  const RS_EXACT = new Set([
    'scaffolding', 'redstone', 'redstone_torch', 'redstone_block', 'repeater', 'comparator',
    'piston', 'sticky_piston', 'slime_block', 'honey_block', 'observer', 'hopper',
    'dispenser', 'dropper', 'lectern', 'target', 'lever', 'daylight_detector',
    'sculk_sensor', 'calibrated_sculk_sensor', 'tripwire_hook', 'trapped_chest',
    'tnt', 'redstone_lamp', 'note_block'
  ]);
  const RS_RE = /lightning_rod$|_button$|_pressure_plate$|(^|_)rail$/;
  function isRedstone(e) {
    const bare = D.bareOf(e.id);
    return RS_EXACT.has(bare) || RS_RE.test(bare);
  }

  /* survival mode: show only owned blocks */
  let survivalGet = null;
  function applyFilter() {
    if (!ui) return;
    let n = 0;
    ui.grid.querySelectorAll('.inv-item').forEach(el => {
      const e = D.entries[+el.dataset.i];
      const kind = e.blockId != null ? 'block' : 'item';
      let ok;
      if (filter === 'all') ok = true;
      else if (filter === 'redstone') ok = isRedstone(e);
      else ok = (filter === kind);
      if (ok && survivalGet && !(e.blockId != null && survivalGet(e.blockId) > 0)) ok = false;
      if (ok && survivalGet && e.blockId == null) ok = false;
      if (ok && query && !(e.name.toLowerCase().includes(query) || e.id.toLowerCase().includes(query))) ok = false;
      el.style.display = ok ? '' : 'none';
      if (ok) n++;
    });
    const cnt = document.getElementById('inv-count');
    if (cnt) cnt.textContent = n + ' / ' + D.entries.length;
  }

  /* ---------- public API ---------- */
  const opts = {};
  function init(atlasCanvasInfo) {
    atlas = atlasCanvasInfo;
    buildSheet();
    buildUI();
  }
  function show() {
    if (!ui) return;
    visible = true;
    ui.root.style.display = 'flex';
    const s = document.getElementById('inv-search');
    if (s) { s.value = ''; query = ''; applyFilter(); setTimeout(() => s.focus(), 50); }
  }
  function hide() {
    if (!ui) return;
    visible = false;
    ui.root.style.display = 'none';
    document.getElementById('inv-tip').classList.add('hidden');
  }
  function paintIcon(ctx, size, blockId) {
    /* draw an entry's sheet icon into a context (for the hotbar) */
    const idx = D.entries.findIndex(e => e.blockId === blockId);
    const img = new Image();
    img.onload = () => {
      if (idx < 0) return;
      const [col, row] = cellOf.get(idx);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, col * CELL + 1, row * CELL + 1, CELL - 2, CELL - 2, 0, 0, size, size);
    };
    img.src = sheetURL;
  }

  return {
    init, show, hide, paintIcon,
    setSurvival: (fn) => { survivalGet = fn; applyFilter(); },
    /* assigned inside buildUI: hover tooltip from the virtual cursor */
    hoverAt: null,
    get visible() { return visible; },
    onAssign: f => opts.onAssign = f,
    onDeny: f => opts.onDeny = f,
    onClose: f => opts.onClose = f
  };
})();
;try{console.log('VCMARK:invui');}catch(e){}
