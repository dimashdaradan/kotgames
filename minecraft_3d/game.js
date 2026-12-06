/* =========================================================
   MINECRAFT JS — a voxel sandbox in vanilla JS + three.js
   - Main menu: Survival / Creative / LAN Multiplayer
   - Biomes (plains/desert/snow+birch), caves with glowstone,
     deep obsidian, sandstone deserts, mountains
   - 37 blocks + 12 items: torches, glass, TNT with explosions,
     bookshelf, wool, metal blocks, diamond tools...
   - Inventory + crafting at workbench; survival mining with
     tool tiers; item drops fly to you
   - Day/night cycle; zombies, skeletons & spiders attack at night
   - Passive pigs & sheep (drop wool); LAN multiplayer over server.rb
   ========================================================= */
'use strict';

/* ---------------- constants ---------------- */
const CHUNK = 16, WORLD_H = 96, SEA = 24, RDIST = 4;
const MAX_HP = 20, DAY_LEN = 480, HB_LEN = 9;

const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, LOG = 5,
      LEAVES = 6, WATER = 7, PLANKS = 8, COBBLE = 9, BRICK = 10, BEDROCK = 11,
      ORE_COAL = 12, ORE_IRON = 13, ORE_GOLD = 14, ORE_DIAMOND = 15,
      SNOW = 16, CACTUS = 17, TALLGRASS = 18, FLOWER_RED = 19,
      FLOWER_YELLOW = 20, GRAVEL = 21, WORKBENCH = 22,
      GLASS = 23, TNT = 24, BOOKSHELF = 25, SANDSTONE = 26, MOSSY = 27,
      OBSIDIAN = 28, STONEBRICK = 29, GLOWSTONE = 30, TORCH = 31,
      BIRCH_LOG = 32, BIRCH_LEAVES = 33, WOOL = 34,
      IRON_BLOCK = 35, GOLD_BLOCK = 36, DIAMOND_BLOCK = 37,
      FURNACE = 38, BED = 39,
      DOOR_LOWER = 40, DOOR_UPPER = 41, DOOR_LOWER_OPEN = 42, DOOR_UPPER_OPEN = 43;

const BLOCKS = {
  [GRASS]:       { name: 'Grass Block', tiles: { top: 0, side: 1, bottom: 2 }, color: 0x79b74a, solid: true },
  [DIRT]:        { name: 'Dirt',         tiles: 2,  color: 0x8a5f33, solid: true },
  [STONE]:       { name: 'Stone',        tiles: 3,  color: 0x8f8f8f, solid: true },
  [SAND]:        { name: 'Sand',         tiles: 4,  color: 0xdccf9c, solid: true },
  [LOG]:         { name: 'Oak Log',      tiles: { top: 6, side: 5, bottom: 6 }, color: 0x6d5230, solid: true },
  [LEAVES]:      { name: 'Oak Leaves',   tiles: 7,  color: 0x3f7d26, solid: true },
  [WATER]:       { name: 'Water',        tiles: 12, color: 0x3a6fd8, solid: false },
  [PLANKS]:      { name: 'Oak Planks',   tiles: 8,  color: 0xb1904f, solid: true },
  [COBBLE]:      { name: 'Cobblestone',  tiles: 9,  color: 0x868686, solid: true },
  [BRICK]:       { name: 'Bricks',       tiles: 10, color: 0x9d5b4b, solid: true },
  [BEDROCK]:     { name: 'Bedrock',      tiles: 11, color: 0x3c3c3c, solid: true },
  [ORE_COAL]:    { name: 'Coal Ore',     tiles: 16, color: 0x4c4c4c, solid: true },
  [ORE_IRON]:    { name: 'Iron Ore',     tiles: 17, color: 0xd8af93, solid: true },
  [ORE_GOLD]:    { name: 'Gold Ore',     tiles: 18, color: 0xf2cf46, solid: true },
  [ORE_DIAMOND]: { name: 'Diamond Ore',  tiles: 19, color: 0x4aedd9, solid: true },
  [SNOW]:        { name: 'Snow Block',   tiles: 20, color: 0xf0f6ff, solid: true },
  [CACTUS]:      { name: 'Cactus',       tiles: { top: 23, side: 22, bottom: 23 }, color: 0x5a8f3c, solid: true },
  [TALLGRASS]:   { name: 'Tall Grass',   tiles: 24, color: 0x5fa53c, solid: false, plant: true },
  [FLOWER_RED]:  { name: 'Poppy',        tiles: 25, color: 0xd43b3b, solid: false, plant: true },
  [FLOWER_YELLOW]: { name: 'Dandelion',  tiles: 26, color: 0xf5d33c, solid: false, plant: true },
  [GRAVEL]:      { name: 'Gravel',       tiles: 27, color: 0x8a8078, solid: true },
  [WORKBENCH]:   { name: 'Workbench',    tiles: { top: 28, side: 29, bottom: 8 }, color: 0x9a6b3f, solid: true },
  [GLASS]:       { name: 'Glass',        tiles: 37, color: 0xc8e4ef, solid: true, opaque: false },
  [TNT]:         { name: 'TNT',          tiles: { top: 39, side: 38, bottom: 39 }, color: 0xc73b31, solid: true },
  [BOOKSHELF]:   { name: 'Bookshelf',    tiles: { top: 8, side: 40, bottom: 8 }, color: 0x9a6b3f, solid: true },
  [SANDSTONE]:   { name: 'Sandstone',    tiles: { top: 42, side: 41, bottom: 42 }, color: 0xd6c68a, solid: true },
  [MOSSY]:       { name: 'Mossy Cobblestone', tiles: 43, color: 0x6f8358, solid: true },
  [OBSIDIAN]:    { name: 'Obsidian',     tiles: 44, color: 0x1a1226, solid: true },
  [STONEBRICK]:  { name: 'Stone Bricks', tiles: 45, color: 0x7d7d7d, solid: true },
  [GLOWSTONE]:   { name: 'Glowstone',    tiles: 46, color: 0xf7d68a, solid: true, glow: true },
  [TORCH]:       { name: 'Torch',        tiles: 47, color: 0xffd75e, solid: false, plant: true, glow: true },
  [BIRCH_LOG]:   { name: 'Birch Log',    tiles: { top: 6, side: 48, bottom: 6 }, color: 0xd8d3c4, solid: true },
  [BIRCH_LEAVES]: { name: 'Birch Leaves', tiles: 49, color: 0x74a846, solid: true },
  [WOOL]:        { name: 'Wool',         tiles: 50, color: 0xe8e8e8, solid: true },
  [IRON_BLOCK]:  { name: 'Block of Iron', tiles: 51, color: 0xd8d8d8, solid: true },
  [GOLD_BLOCK]:  { name: 'Block of Gold', tiles: 52, color: 0xf5d03c, solid: true },
  [DIAMOND_BLOCK]: { name: 'Block of Diamond', tiles: 53, color: 0x62e6dc, solid: true },
  [FURNACE]:     { name: 'Furnace',      tiles: { top: 45, side: 61, bottom: 45 }, color: 0x6e6e6e, solid: true },
  [BED]:         { name: 'Bed',          tiles: { top: 62, side: 63, bottom: 8 }, color: 0xb03030, solid: false, opaque: false },
  [DOOR_LOWER]:  { name: 'Wooden Door',  tiles: 75, color: 0xa87c46, solid: true, opaque: false },
  [DOOR_UPPER]:  { name: 'Wooden Door',  tiles: 75, color: 0xa87c46, solid: true, opaque: false },
  [DOOR_LOWER_OPEN]: { name: 'Wooden Door', tiles: 75, color: 0xa87c46, solid: false, opaque: false },
  [DOOR_UPPER_OPEN]: { name: 'Wooden Door', tiles: 75, color: 0xa87c46, solid: false, opaque: false },
};

/* ---------------- items & crafting ---------------- */
const ITEMS = {
  stick:         { name: 'Stick',           tile: 30 },
  coal:          { name: 'Coal',            tile: 54 },
  string:        { name: 'String',          tile: 55 },
  iron_ingot:    { name: 'Iron Ingot',      tile: 56 },
  gold_ingot:    { name: 'Gold Ingot',      tile: 57 },
  diamond:       { name: 'Diamond',         tile: 58 },
  pick_wood:     { name: 'Wooden Pickaxe',  tile: 31, pick: 1 },
  pick_stone:    { name: 'Stone Pickaxe',   tile: 32, pick: 2 },
  pick_iron:     { name: 'Iron Pickaxe',    tile: 33, pick: 3 },
  pick_diamond:  { name: 'Diamond Pickaxe', tile: 59, pick: 4 },
  sword_wood:    { name: 'Wooden Sword',    tile: 34, sword: 3 },
  sword_stone:   { name: 'Stone Sword',     tile: 35, sword: 4 },
  sword_iron:    { name: 'Iron Sword',      tile: 36, sword: 5 },
  sword_diamond: { name: 'Diamond Sword',   tile: 60, sword: 6 },
  porkchop:      { name: 'Raw Porkchop',    tile: 64, food: 5 },
  cooked_porkchop: { name: 'Cooked Porkchop', tile: 65, food: 9 },
  apple:         { name: 'Apple',           tile: 66, food: 4 },
  rotten_flesh:  { name: 'Rotten Flesh',    tile: 67, food: 3 },
  bow:           { name: 'Bow',             tile: 68 },
  arrows:        { name: 'Arrow',           tile: 69 },
  raw_beef:      { name: 'Raw Beef',        tile: 70, food: 4 },
  steak:         { name: 'Steak',           tile: 71, food: 8 },
  raw_chicken:   { name: 'Raw Chicken',     tile: 72, food: 3 },
  cooked_chicken: { name: 'Cooked Chicken', tile: 73, food: 7 },
  feather:       { name: 'Feather',         tile: 74 },
  iron_chestplate:   { name: 'Iron Chestplate',   tile: 76 },
  diamond_chestplate: { name: 'Diamond Chestplate', tile: 77 },
};
function itemName(id) { return BLOCKS[id] ? BLOCKS[id].name : (ITEMS[id] ? ITEMS[id].name : '?'); }

// solid = collides; opaque = hides neighboring faces; plant = crossed-quads rendering
const isPlant = b => !!(BLOCKS[b] && BLOCKS[b].plant);
const isSolid = b => !!(BLOCKS[b] && BLOCKS[b].solid);
const occludes = b => !!(BLOCKS[b] && BLOCKS[b].solid && BLOCKS[b].opaque !== false);
function iconTile(id) {
  const t = BLOCKS[id] ? BLOCKS[id].tiles : ITEMS[id].tile;
  return typeof t === 'number' ? t : t.side;
}

// craftable by hand: planks, sticks, torches, wool, workbench. Others need a workbench nearby.
const RECIPES = [
  { out: PLANKS,      n: 4, need: [[LOG, 1]] },
  { out: 'stick',     n: 4, need: [[PLANKS, 2]] },
  { out: WORKBENCH,   n: 1, need: [[PLANKS, 4]] },
  { out: TORCH,       n: 4, need: [['coal', 1], ['stick', 1]] },
  { out: WOOL,        n: 1, need: [['string', 4]] },
  { out: 'iron_ingot', n: 1, need: [[ORE_IRON, 1]], wb: true },
  { out: 'gold_ingot', n: 1, need: [[ORE_GOLD, 1]], wb: true },
  { out: GLASS,       n: 1, need: [[SAND, 1]], wb: true },
  { out: SANDSTONE,   n: 1, need: [[SAND, 4]], wb: true },
  { out: STONEBRICK,  n: 4, need: [[COBBLE, 4]], wb: true },
  { out: BOOKSHELF,   n: 1, need: [[PLANKS, 6]], wb: true },
  { out: TNT,         n: 1, need: [[SAND, 4], ['coal', 2]], wb: true },
  { out: 'pick_wood', n: 1, need: [[PLANKS, 3], ['stick', 2]], wb: true },
  { out: 'sword_wood', n: 1, need: [[PLANKS, 2], ['stick', 1]], wb: true },
  { out: 'pick_stone', n: 1, need: [[COBBLE, 3], ['stick', 2]], wb: true },
  { out: 'sword_stone', n: 1, need: [[COBBLE, 2], ['stick', 1]], wb: true },
  { out: 'pick_iron', n: 1, need: [['iron_ingot', 3], ['stick', 2]], wb: true },
  { out: 'sword_iron', n: 1, need: [['iron_ingot', 2], ['stick', 1]], wb: true },
  { out: 'pick_diamond', n: 1, need: [['diamond', 3], ['stick', 2]], wb: true },
  { out: 'sword_diamond', n: 1, need: [['diamond', 2], ['stick', 1]], wb: true },
  { out: IRON_BLOCK, n: 1, need: [['iron_ingot', 9]], wb: true },
  { out: GOLD_BLOCK, n: 1, need: [['gold_ingot', 9]], wb: true },
  { out: DIAMOND_BLOCK, n: 1, need: [['diamond', 9]], wb: true },
  { out: FURNACE,    n: 1, need: [[COBBLE, 8]], wb: true },
  { out: BED,        n: 1, need: [[WOOL, 3], [PLANKS, 3]], wb: true },
  { out: DOOR_LOWER, n: 3, need: [[PLANKS, 6]], wb: true },
  { out: 'iron_chestplate', n: 1, need: [['iron_ingot', 8]], wb: true },
  { out: 'diamond_chestplate', n: 1, need: [['diamond', 8]], wb: true },
  { out: 'bow',      n: 1, need: [['stick', 3], ['string', 3]], wb: true },
  { out: 'arrows',   n: 4, need: [[COBBLE, 1], ['stick', 1], ['string', 1]], wb: true },
];

// creative catalog: every placeable block + every item
const CATALOG = [
  GRASS, DIRT, STONE, SAND, SANDSTONE, LOG, BIRCH_LOG, LEAVES, BIRCH_LEAVES,
  PLANKS, COBBLE, MOSSY, STONEBRICK, BRICK, GLASS, SNOW, GRAVEL, CACTUS,
  TALLGRASS, FLOWER_RED, FLOWER_YELLOW, WOOL, BOOKSHELF, WORKBENCH, TORCH,
  GLOWSTONE, TNT, ORE_COAL, ORE_IRON, ORE_GOLD, ORE_DIAMOND, OBSIDIAN,
  IRON_BLOCK, GOLD_BLOCK, DIAMOND_BLOCK, FURNACE, BED, DOOR_LOWER, WATER, BEDROCK,
  'stick', 'coal', 'string', 'iron_ingot', 'gold_ingot', 'diamond',
  'porkchop', 'cooked_porkchop', 'apple', 'rotten_flesh',
  'raw_beef', 'steak', 'raw_chicken', 'cooked_chicken', 'feather',
  'pick_wood', 'pick_stone', 'pick_iron', 'pick_diamond',
  'sword_wood', 'sword_stone', 'sword_iron', 'sword_diamond',
  'iron_chestplate', 'diamond_chestplate', 'bow', 'arrows',
];

/* ---------------- mining rules ---------------- */
// tier = pickaxe tier required to harvest; times = seconds with wood/stone/iron/diamond pick
function mineInfo(b) {
  if (isPlant(b)) return { time: 0.05, tier: 0, drop: true };
  switch (b) {
    case DIRT: case SAND: case GRAVEL: case SNOW:
      return { time: 0.75, tier: 0, drop: true };
    case GRASS: return { time: 0.8, tier: 0, drop: true, becomes: DIRT };
    case CACTUS: return { time: 0.45, tier: 0, drop: true };
    case LOG: case BIRCH_LOG: case PLANKS: case WORKBENCH: case BOOKSHELF:
      return { time: 2.2, tier: 0, pickHelps: true, drop: true };
    case LEAVES: case BIRCH_LEAVES: return { time: 0.3, tier: 0, drop: false };
    case GLASS: return { time: 0.5, tier: 0, drop: true };
    case TORCH: case GLOWSTONE: return { time: 0.3, tier: 0, drop: true };
    case WOOL: return { time: 0.8, tier: 0, drop: true };
    case SANDSTONE: return { time: 2.2, tier: 0, pickHelps: true, drop: true };
    case STONE: case COBBLE: case MOSSY: case BRICK: case STONEBRICK:
      return { time: 5.5, tier: 1, times: [1.4, 0.9, 0.6, 0.45], drop: true };
    case ORE_COAL: return { time: 6, tier: 1, times: [1.7, 1.1, 0.75, 0.55], drop: true };
    case ORE_IRON: case IRON_BLOCK:
      return { time: 6.5, tier: 2, times: [2, 1.3, 0.9, 0.65], drop: true };
    case ORE_GOLD: case GOLD_BLOCK: case ORE_DIAMOND: case DIAMOND_BLOCK:
      return { time: 7, tier: 3, times: [2.3, 1.5, 1, 0.75], drop: true };
    case OBSIDIAN: return { time: 14, tier: 3, times: [7, 4, 2.5, 1.8], drop: true };
    case FURNACE: return { time: 5.3, tier: 1, times: [1.3, 0.85, 0.55, 0.4], drop: true };
    case BED: return { time: 0.6, tier: 0, drop: true };
    case REDSTONE_WIRE: case REDSTONE_TORCH: return { time: 0.05, tier: 0, drop: true };
    case VINE: return { time: 0.05, tier: 0, drop: false };
    case LEVER_OFF: case LEVER_ON: return { time: 0.1, tier: 0, drop: true };
    case LAMP: case LAMP_ON: return { time: 0.4, tier: 0, drop: true };
    case DOOR_LOWER: case DOOR_UPPER: case DOOR_LOWER_OPEN: case DOOR_UPPER_OPEN:
      return { time: 1.5, tier: 0, pickHelps: true, drop: true };
    case BEDROCK: return { time: Infinity, tier: 0, drop: false };
    default: return { time: 1, tier: 0, drop: true };
  }
}
function dropFor(b) {
  if (b === GRASS) return DIRT;
  if (b === STONE) return COBBLE;
  if (b === ORE_COAL) return 'coal';
  if (b === ORE_DIAMOND) return 'diamond';
  if (b === ORE_REDSTONE) return 'redstone';
  if (b === REDSTONE_WIRE) return 'redstone';
  if (b === LEVER_ON || b === LEVER_OFF) return LEVER_OFF;
  if (b === LAMP_ON) return LAMP;
  if (b === VINE) return null;
  if (b >= DOOR_LOWER && b <= DOOR_UPPER_OPEN) return DOOR_LOWER;
  if (b === LEAVES || b === BIRCH_LEAVES || b === TALLGRASS) return null;
  return b;
}

/* ---------------- game state ---------------- */
let SEED = 0;
let MODE = 'survival';
let started = false, dead = false, invOpen = false;
let hp = MAX_HP;
let worldTime = DAY_LEN * 0.22;
let dayLight = 1, lastDayLight = 1;

let inv = new Array(36).fill(null);
let creativeHotbar = new Array(HB_LEN).fill(null);
let selected = 0;

function getSlot(i) { return MODE === 'creative' ? creativeHotbar[i] : inv[i]; }
function heldTier() {
  const st = getSlot(selected);
  return st && ITEMS[st.id] && ITEMS[st.id].pick ? ITEMS[st.id].pick : 0;
}
function heldSword() {
  const st = getSlot(selected);
  return st && ITEMS[st.id] && ITEMS[st.id].sword ? ITEMS[st.id].sword : 1;
}
function countItem(id) {
  let n = 0;
  for (const st of inv) if (st && st.id === id) n += st.count;
  return n;
}
function addItem(id, n) {
  n = n || 1;
  for (let i = 0; i < 36 && n > 0; i++) {
    const st = inv[i];
    if (st && st.id === id && st.count < 64) {
      const add = Math.min(64 - st.count, n);
      st.count += add; n -= add;
    }
  }
  for (let i = 0; i < 36 && n > 0; i++) {
    if (!inv[i]) {
      const put = Math.min(64, n);
      inv[i] = { id, count: put }; n -= put;
    }
  }
  if (n > 0) showToast('Inventory full!');
  renderHotbar();
}
function consume(id, n) {
  for (let i = 35; i >= 0 && n > 0; i--) {
    const st = inv[i];
    if (st && st.id === id) {
      const take = Math.min(st.count, n);
      st.count -= take; n -= take;
      if (st.count <= 0) inv[i] = null;
    }
  }
  renderHotbar();
}

/* ---------------- deterministic noise ---------------- */
function hash2(x, z) {
  let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + SEED) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function hashT(x, z, s) {
  let n = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(s || 0, 83492791) ^ SEED) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function hash3(x, y, z) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 2246822519) + Math.imul(z, 668265263) + SEED) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }

function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = smooth(x - xi), v = smooth(z - zi);
  const a = hash2(xi, zi),     b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
function fbm(x, z, oct) {
  let sum = 0, amp = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += valueNoise(x, z) * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 31.7; z = z * 2.03 + 17.3;
  }
  return sum / norm;
}
function valueNoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi);
  const c000 = hash3(xi, yi, zi),     c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi), c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1), c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1), c111 = hash3(xi + 1, yi + 1, zi + 1);
  const x00 = c000 + (c100 - c000) * u, x10 = c010 + (c110 - c010) * u;
  const x01 = c001 + (c101 - c001) * u, x11 = c011 + (c111 - c011) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
function heightAt(x, z) {
  const cont = fbm(x * 0.0022, z * 0.0022, 4);            // continents
  const hills = fbm(x * 0.014 + 100, z * 0.014 + 100, 3);
  const detail = fbm(x * 0.055 + 200, z * 0.055 + 200, 2);
  // ridged fractal — sharp alpine peaks
  const ridge = 1 - Math.abs(fbm(x * 0.009 + 300, z * 0.009 + 300, 4) * 2 - 1);
  const maskRaw = fbm(x * 0.0035 + 500, z * 0.0035 + 500, 3);
  const mMask = Math.max(0, maskRaw - 0.45) / 0.55;
  let y = 20 + cont * 12 + hills * 8 + detail * 2;
  const m = mMask * mMask * (0.35 + ridge * 0.85);
  y += m * 55;                                            // big mountain ranges
  return Math.max(3, Math.min(WORLD_H - 14, Math.floor(y)));
}
function biomeAt(x, z) {
  const temp = fbm(x * 0.0025 + 900, z * 0.0025 + 900, 3);
  const moist = fbm(x * 0.0035 + 1700, z * 0.0035 + 1700, 3);
  const h = heightAt(x, z);
  if (h > 50) return 'mountain';
  if (temp < 0.36) return 'snow';
  if (temp > 0.63) return 'desert';
  if (moist > 0.58) return 'sakura';
  return 'plains';
}
function treeInfoAt(x, z) {
  const h = heightAt(x, z);
  if (h <= SEA + 1) return null;
  const biome = biomeAt(x, z);
  const spaced = (t, s) => {
    if (hashT(x, z, s) >= t) return false;
    if (hashT(x + 1, z, s) < t || hashT(x - 1, z, s) < t ||
        hashT(x, z + 1, s) < t || hashT(x, z - 1, s) < t) return false;
    return true;
  };
  if (biome === 'plains' && spaced(0.009, 1)) {
    const birch = hashT(x, z, 27) < 0.22;
    return { type: birch ? 'birch' : 'oak', th: 4 + Math.floor(hashT(x, z, 2) * 3) };
  }
  if (biome === 'snow' && spaced(0.012, 21)) return { type: 'spruce', th: 6 + Math.floor(hashT(x, z, 22) * 2) };
  if (biome === 'sakura' && spaced(0.011, 23)) return { type: 'cherry', th: 4 + Math.floor(hashT(x, z, 24) * 2) };
  if (biome === 'mountain' && h < 44 && spaced(0.005, 25)) return { type: 'spruce', th: 5 + Math.floor(hashT(x, z, 26) * 2) };
  return null;
}

/* ---------------- texture atlas (procedural pixels) ---------------- */
const T = 16, ACROSS = 8;
let ROWS = 9;                  // grows automatically to fit every registered tile
const ATLAS_PX = T * ACROSS;   // atlas width in px
const TILE_FNS = [];           // tile index -> painter(x, y) -> [r, g, b, a?]
function tile(ti, fn) { TILE_FNS[ti] = fn; }

function buildAtlas() {
  ROWS = Math.max(9, Math.ceil(TILE_FNS.length / ACROSS));
  const H = ROWS * T;
  const cnv = document.createElement('canvas');
  cnv.width = ATLAS_PX;
  cnv.height = H;
  const g = cnv.getContext('2d');
  const img = g.createImageData(ATLAS_PX, H);
  const D = img.data;
  const clamp255 = v => Math.max(0, Math.min(255, v | 0));

  for (let ti = 0; ti < TILE_FNS.length; ti++) {
    const fn = TILE_FNS[ti];
    if (!fn) continue;
    const ox = (ti % ACROSS) * T, oy = ((ti / ACROSS) | 0) * T;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const c = fn(x, y);
        const i = ((oy + y) * ATLAS_PX + ox + x) * 4;
        D[i] = clamp255(c[0]); D[i + 1] = clamp255(c[1]);
        D[i + 2] = clamp255(c[2]);
        D[i + 3] = c.length > 3 ? clamp255(c[3]) : 255;
      }
    }
  }

  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cnv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return { tex, url: cnv.toDataURL() };
}

  // pixel noise helper: deterministic per (tile, x, y)

  const n = (t, x, y) => hashT(x + t * 61, y + t * 127, 7);

  tile(0, (x, y) => {
    const v = n(0, x, y), w = n(0, x * 3 + 5, y * 3 + 9);
    const l = 34 + v * 16 + (w > 0.8 ? 10 : 0);
    return [l * 0.55, l * 1.35 + 20, l * 0.6];
  });
  const dirtPix = (x, y, t) => {
    const v = n(t, x, y);
    const l = 30 + v * 18;
    return [l * 1.9, l * 1.3, l * 0.75];
  };
  tile(2, (x, y) => dirtPix(x, y, 2));
  tile(1, (x, y) => {
    if (y < 3 || (y === 3 && n(1, x, 99) > 0.45)) {
      const v = n(1, x, y);
      const l = 32 + v * 15;
      return [l * 0.55, l * 1.35 + 20, l * 0.6];
    }
    return dirtPix(x, y, 1);
  });
  const stonePix = (x, y, t) => {
    const v = n(t, x, y), w = n(t, x + 40, y + 7);
    let l = 46 + v * 14;
    if (w > 0.93) l -= 14;
    if (w < 0.06) l += 8;
    return [l, l, l + 2];
  };
  tile(3, (x, y) => stonePix(x, y, 3));
  tile(4, (x, y) => {
    const v = n(4, x, y);
    const l = 66 + v * 14;
    return [l * 1.15, l * 1.05, l * 0.7];
  });
  tile(5, (x, y) => {
    const stripe = hashT(x, 3, 11) * 12;
    const v = n(5, x, y) * 8;
    const l = 24 + stripe + v;
    return [l * 1.45, l, l * 0.55];
  });
  tile(6, (x, y) => {
    const dx = x - 7.5, dy = y - 7.5;
    const d = Math.sqrt(dx * dx + dy * dy);
    const ring = (Math.sin(d * 2.2) * 0.5 + 0.5) * 10;
    const l = d > 7 ? 26 : 34 + ring + n(6, x, y) * 6;
    return [l * 1.5, l * 1.05, l * 0.6];
  });
  tile(7, (x, y) => {
    const v = n(7, x, y), w = n(7, x + 13, y + 71);
    if (w > 0.9) return [10, 18, 8];
    const l = 20 + v * 22 + (w > 0.75 ? 14 : 0);
    return [l * 0.5, l * 1.25 + 18, l * 0.4];
  });
  tile(8, (x, y) => {
    const board = (y / 4) | 0;
    const seam = (y % 4 === 3) || (x === ((board * 7) % 15) && y % 4 < 3);
    const grain = hashT(x + board * 31, y, 13) * 8;
    let l = 40 + grain;
    if (seam) l = 22;
    return [l * 1.7, l * 1.25, l * 0.65];
  });
  tile(9, (x, y) => {
    const cx = ((x + 2) / 5) | 0, cy = ((y + ((cx * 3) % 5)) / 5) | 0;
    const mortar = (x + 2) % 5 === 0 || (y + ((cx * 3) % 5)) % 5 === 0;
    const v = hashT(cx, cy, 15) * 16 + n(9, x, y) * 8;
    const l = mortar ? 30 : 44 + v;
    return [l, l, l + 3];
  });
  tile(10, (x, y) => {
    const row = (y / 4) | 0;
    const shift = (row % 2) * 4;
    const mortar = y % 4 === 3 || (x + shift) % 8 === 7;
    const v = n(10, x, y) * 12;
    const l = mortar ? 62 : 34 + v;
    return mortar ? [l, l, l] : [l * 1.65, l * 0.75, l * 0.55];
  });
  tile(11, (x, y) => {
    const v = n(11, x, y), w = n(11, x + 5, y + 3);
    const l = 14 + v * 20 + (w > 0.7 ? 16 : 0);
    return [l, l, l];
  });
  tile(12, (x, y) => {
    const wave = Math.sin((x + y * 1.7) * 0.9) * 7;
    const v = n(12, x, y) * 6;
    return [26 + v, 58 + wave * 0.7 + v, 150 + wave + v];
  });
  const oreTile = (ti, cr, cg, cb) => tile(ti, (x, y) => {
    const s = hashT(((x / 2) | 0) + ti * 31, ((y / 2) | 0) + ti * 57, ti);
    if (s < 0.34) {
      const v = n(ti, x, y) * 0.25 + 0.85;
      return [cr * v, cg * v, cb * v];
    }
    return stonePix(x, y, ti);
  });
  oreTile(16, 40, 40, 44);
  oreTile(17, 216, 168, 138);
  oreTile(18, 246, 208, 60);
  oreTile(19, 80, 236, 220);
  tile(20, (x, y) => {
    const v = n(20, x, y);
    const l = 200 + v * 40;
    return [l, l, Math.min(255, l + 12)];
  });
  tile(21, (x, y) => {
    if (y < 4 || (y === 4 && n(21, x, 99) > 0.5)) {
      const v = n(21, x, y);
      const l = 195 + v * 40;
      return [l, l, Math.min(255, l + 12)];
    }
    return dirtPix(x, y, 21);
  });
  tile(22, (x, y) => {
    const rib = (x % 4 === 0) ? -18 : 0;
    const spine = (x % 4 === 2 && y % 3 === 1) ? 70 : 0;
    const v = n(22, x, y) * 14;
    return [18 + v * 0.6, 96 + rib + v + spine, 40 + v * 0.5 + spine * 0.4];
  });
  tile(23, (x, y) => {
    const inner = x > 2 && x < 13 && y > 2 && y < 13;
    const v = n(23, x, y) * 12;
    return inner ? [40 + v, 120 + v, 58 + v * 0.5] : [24 + v, 92 + v, 44];
  });
  tile(24, (x, y) => {
    const blade = hashT(x, 1, 24);
    if (blade < 0.42) return [0, 0, 0, 0];
    const h = 5 + blade * 10;
    if (y < T - h) return [0, 0, 0, 0];
    const v = n(24, x, y) * 20;
    return [30 + v * 0.5, 110 + v, 40 + v * 0.4, 255];
  });
  const flowerTile = (ti, pr, pg, pb) => tile(ti, (x, y) => {
    const dx = x - 8, dy = y - 5;
    const d = Math.abs(dx) + Math.abs(dy);
    if (d <= 2 && n(ti, x, y) > 0.15) {
      if (d === 0) return [250, 220, 90, 255];
      return [pr, pg, pb, 255];
    }
    if ((x === 8 || x === 7) && y > 6 && y < 15 && n(ti, x, y) > 0.2) return [40, 120, 40, 255];
    if (x === 6 && y === 10) return [40, 130, 40, 255];
    return [0, 0, 0, 0];
  });
  flowerTile(25, 214, 48, 48);
  flowerTile(26, 244, 210, 60);
  tile(27, (x, y) => {
    const v = n(27, x, y), w = n(27, x + 9, y + 17);
    let l = 60 + v * 30;
    if (w > 0.85) l -= 18;
    return [l * 1.08, l, l * 0.94];
  });
  tile(28, (x, y) => {
    const seam = y % 5 === 4 || x % 8 === 7;
    const v = n(28, x, y) * 10;
    if (seam) return [30 + v, 20 + v, 10];
    return [120 + v, 82 + v, 42 + v];
  });
  tile(29, (x, y) => {
    const saw = (y > 3 && y < 7 && x > 2 && x < 13);
    const v = n(29, x, y) * 10;
    if (saw) return [140 + v, 96 + v, 50 + v];
    return [104 + v, 70 + v, 36 + v];
  });
  tile(30, (x, y) => {
    const onStick = Math.abs(x - y) < 2 && x > 2 && y < 14;
    if (!onStick) return [0, 0, 0, 0];
    const v = n(30, x, y) * 14;
    return [120 + v, 84 + v, 44 + v, 255];
  });
  const pickTile = (ti, hr, hg, hb) => tile(ti, (x, y) => {
    const handle = Math.abs(x - (15 - y)) < 2 && x > 3 && y > 1;
    const head = (y < 5 && x > 2 && x < 13 && Math.abs(x - 7.5) < 6 - y);
    if (handle) {
      const v = n(ti, x, y) * 14;
      return [120 + v, 84 + v, 44 + v, 255];
    }
    if (head) {
      const v = n(ti, x, y) * 0.25 + 0.85;
      return [hr * v, hg * v, hb * v, 255];
    }
    return [0, 0, 0, 0];
  });
  pickTile(31, 150, 105, 55);
  pickTile(32, 130, 130, 132);
  pickTile(33, 222, 222, 228);
  const swordTile = (ti, br, bg, bb) => tile(ti, (x, y) => {
    const blade = Math.abs(x - y) < 2 && x > 4 && y < 12;
    const guard = x + y === 12 && x > 2 && x < 7;
    const handle = Math.abs(x - y) < 2 && x >= 2 && x <= 4;
    if (blade) {
      const v = n(ti, x, y) * 0.3 + 0.8;
      return [br * v, bg * v, bb * v, 255];
    }
    if (guard) return [70, 50, 30, 255];
    if (handle) return [90, 62, 34, 255];
    return [0, 0, 0, 0];
  });
  swordTile(34, 160, 115, 60);
  swordTile(35, 135, 135, 138);
  swordTile(36, 225, 225, 232);
  // 37 glass: transparent with a pale frame + streaks
  tile(37, (x, y) => {
    const frame = x === 0 || y === 0 || x === 15 || y === 15;
    const streak = (x + y) % 9 === 3 && x > 2 && x < 12;
    if (frame) return [225, 240, 248, 255];
    if (streak) return [235, 248, 252, 160];
    return [0, 0, 0, 0];
  });
  // 38/39 TNT
  tile(38, (x, y) => {
    const band = y > 5 && y < 10;
    if (band) {
      const v = n(38, x, y) * 20;
      return [235 - v, 225 - v, 215 - v];
    }
    const v = n(38, x, y) * 24;
    return [180 - v * 0.5, 42 + v * 0.3, 36];
  });
  tile(39, (x, y) => {
    const dx = x - 7.5, dy = y - 7.5;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 2.4) return [60, 52, 48];               // fuse hole
    const v = n(39, x, y) * 24;
    return [170 - v * 0.4, 40 + v * 0.3, 34];
  });
  // 40 bookshelf: planks frame + book spines
  tile(40, (x, y) => {
    const shelfRow = (y > 2 && y < 7) || (y > 9 && y < 14);
    const frame = y <= 2 || y === 7 || y === 8 || y === 9 || y >= 14;
    if (frame) {
      const v = n(40, x, y) * 10;
      return [110 + v, 76 + v, 38 + v];
    }
    const book = ((x / 2) | 0) % 4;
    const cols = [[168, 52, 48], [62, 96, 160], [214, 178, 70], [74, 132, 74]];
    const c = cols[book];
    const v = n(40, x, y) * 0.25 + 0.85;
    return [c[0] * v, c[1] * v, c[2] * v];
  });
  // 41/42 sandstone
  tile(41, (x, y) => {
    const band = (y % 8 === 0) ? -14 : 0;
    const v = n(41, x, y) * 12;
    return [176 + v + band, 156 + v + band, 100 + v * 0.7 + band];
  });
  tile(42, (x, y) => {
    const v = n(42, x, y) * 10;
    return [186 + v, 166 + v, 108 + v * 0.7];
  });
  // 43 mossy cobble
  tile(43, (x, y) => {
    const cx = ((x + 2) / 5) | 0, cy = ((y + ((cx * 3) % 5)) / 5) | 0;
    const mortar = (x + 2) % 5 === 0 || (y + ((cx * 3) % 5)) % 5 === 0;
    const moss = hashT(cx, cy, 43) < 0.4;
    const v = hashT(cx, cy, 15) * 16 + n(43, x, y) * 8;
    if (moss && !mortar) return [58 + v * 0.4, 96 + v * 0.5, 48];
    const l = mortar ? 30 : 44 + v;
    return [l, l, l + 3];
  });
  // 44 obsidian
  tile(44, (x, y) => {
    const v = n(44, x, y);
    const w = n(44, x + 3, y + 11);
    let l = 14 + v * 10;
    if (w > 0.85) l += 16;
    return [l * 0.9, l * 0.7, l * 1.6 + 8];
  });
  // 45 stone bricks
  tile(45, (x, y) => {
    const row = (y / 4) | 0;
    const shift = (row % 2) * 4;
    const mortar = y % 4 === 3 || (x + shift) % 8 === 7;
    const v = n(45, x, y) * 10;
    const l = mortar ? 36 : 52 + v;
    return [l, l, l + 2];
  });
  // 46 glowstone
  tile(46, (x, y) => {
    const v = n(46, x, y), w = n(46, x + 7, y + 3);
    let l = 150 + v * 50;
    if (w > 0.6) l = 230 + v * 25;
    return [Math.min(255, l), Math.min(255, l * 0.85 + 30), l * 0.45 + 40];
  });
  // 47 torch (transparent bg)
  tile(47, (x, y) => {
    if (y > 5 && y < 16 && (x === 7 || x === 8)) {
      const v = n(47, x, y) * 14;
      return [116 + v, 80 + v, 42 + v, 255];
    }
    const dx = x - 7.5, dy = y - 4;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1.2) return [255, 250, 220, 255];
    if (d < 2.6) return [255, 190, 60, 255];
    if (d < 3.6) return [240, 120, 30, 180];
    return [0, 0, 0, 0];
  });
  // 48 birch log
  tile(48, (x, y) => {
    const dash = hashT(x, ((y / 3) | 0), 48) < 0.3 && y % 3 === 1;
    const v = n(48, x, y) * 12;
    if (dash) return [50 + v, 48 + v, 46];
    return [214 + v, 210 + v, 198 + v];
  });
  // 49 birch leaves
  tile(49, (x, y) => {
    const v = n(49, x, y), w = n(49, x + 13, y + 71);
    if (w > 0.9) return [14, 22, 10];
    const l = 26 + v * 24 + (w > 0.75 ? 14 : 0);
    return [l * 0.75, l * 1.25 + 26, l * 0.5];
  });
  // 50 wool
  tile(50, (x, y) => {
    const weave = (x + y) % 4 === 0 ? -8 : 0;
    const v = n(50, x, y) * 18;
    return [222 + v + weave, 220 + v + weave, 216 + v + weave];
  });
  // 51/52/53 metal blocks
  const metalTile = (ti, cr, cg, cb, hi) => tile(ti, (x, y) => {
    const edge = x === 0 || y === 0 || x === 15 || y === 15;
    const shine = (x + y * 2) % 11 < 2;
    const v = n(ti, x, y) * 0.2 + 0.9;
    let l = v;
    if (edge) l *= 0.75;
    if (shine) l *= 1.15;
    return [cr * l, cg * l, cb * l];
  });
  metalTile(51, 200, 200, 206);
  metalTile(52, 240, 196, 48);
  metalTile(53, 96, 228, 218);
  // 54 coal lump
  tile(54, (x, y) => {
    const dx = x - 8, dy = y - 8;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 5.2) return [0, 0, 0, 0];
    const v = n(54, x, y) * 30;
    return [28 + v * 0.4, 28 + v * 0.4, 30 + v * 0.5, 255];
  });
  // 55 string
  tile(55, (x, y) => {
    const line = Math.abs(Math.sin((x + y * 0.4) * 0.8) * 3 + 7.5 - y) < 1.1;
    if (!line) return [0, 0, 0, 0];
    const v = n(55, x, y) * 20;
    return [225 - v, 222 - v, 214 - v, 255];
  });
  // 56/57 ingots
  const ingotTile = (ti, cr, cg, cb) => tile(ti, (x, y) => {
    const inBar = y > 5 && y < 12 && x > 1 && x < 14 && !((x === 2 || x === 13) && (y === 6 || y === 11));
    if (!inBar) return [0, 0, 0, 0];
    const shine = y === 6 || y === 7 ? 1.18 : 1;
    const v = n(ti, x, y) * 0.2 + 0.85;
    return [cr * v * shine, cg * v * shine, cb * v * shine, 255];
  });
  ingotTile(56, 208, 208, 214);
  ingotTile(57, 244, 200, 52);
  // 58 diamond gem
  tile(58, (x, y) => {
    const d = Math.abs(x - 8) + Math.abs(y - 8);
    if (d > 5) return [0, 0, 0, 0];
    const v = n(58, x, y) * 0.25 + 0.85;
    const hi = (x + y) % 7 < 2 ? 1.25 : 1;
    return [100 * v * hi, 240 * v * hi, 225 * v * hi, 255];
  });
  pickTile(59, 110, 236, 226);
  swordTile(60, 120, 240, 230);
  // 70 raw beef / 71 steak / 72 raw chicken / 73 cooked chicken
  tile(70, (x, y) => {
    const dx = (x - 8) * 1.2, dy = y - 8;
    if (Math.sqrt(dx * dx + dy * dy) > 4.6) return [0, 0, 0, 0];
    const bone = x > 10 && y < 10;
    const v = hashT(x + 311, y + 173, 7) * 20;
    return bone ? [238 - v, 226 - v, 210] : [232 - v, 118 - v * 0.4, 124 - v * 0.3, 255];
  });
  tile(71, (x, y) => {
    const dx = (x - 8) * 1.2, dy = y - 8;
    if (Math.sqrt(dx * dx + dy * dy) > 4.6) return [0, 0, 0, 0];
    const v = hashT(x + 321, y + 183, 7) * 20;
    return [158 - v, 92 - v * 0.5, 52, 255];
  });
  tile(72, (x, y) => {
    const dx = (x - 8) * 1.3, dy = y - 8;
    if (Math.sqrt(dx * dx + dy * dy) > 4.2) return [0, 0, 0, 0];
    const v = hashT(x + 331, y + 193, 7) * 18;
    return [238 - v, 214 - v, 196 - v, 255];
  });
  tile(73, (x, y) => {
    const dx = (x - 8) * 1.3, dy = y - 8;
    if (Math.sqrt(dx * dx + dy * dy) > 4.2) return [0, 0, 0, 0];
    const v = hashT(x + 341, y + 203, 7) * 18;
    return [190 - v, 128 - v * 0.5, 68, 255];
  });
  // 74 feather
  tile(74, (x, y) => {
    const line = Math.abs(x - (15 - y) * 0.7 - 2) < 1.6 && y > 2 && y < 14;
    if (!line) return [0, 0, 0, 0];
    const v = hashT(x + 351, y + 213, 7) * 20;
    return [240 - v, 240 - v, 235 - v, 255];
  });
  // 75 wooden door panel
  tile(75, (x, y) => {
    const frame = x < 2 || x > 13 || y < 2 || y > 13;
    const panel = !frame && (y < 7 || y > 9);
    const knob = x > 11 && x < 14 && y > 7 && y < 10;
    if (knob) return [70, 50, 28, 255];
    const v = hashT(x + 361, y + 223, 7) * 12;
    if (frame) return [88 + v, 60 + v, 32 + v, 255];
    return panel ? [160 + v, 112 + v, 58 + v, 255] : [132 + v, 92 + v, 48 + v, 255];
  });
  // 76 iron / 77 diamond chestplate
  tile(76, (x, y) => {
    const torso = x > 3 && x < 12 && y > 3 && y < 14;
    const straps = (x === 4 || x === 11) && y > 3 && y < 10;
    if (!torso && !straps) return [0, 0, 0, 0];
    const shine = y < 6 ? 1.2 : 1;
    const v = hashT(x + 371, y + 233, 7) * 0.2 + 0.85;
    return [208 * v * shine, 208 * v * shine, 214 * v * shine, 255];
  });
  tile(77, (x, y) => {
    const torso = x > 3 && x < 12 && y > 3 && y < 14;
    const straps = (x === 4 || x === 11) && y > 3 && y < 10;
    if (!torso && !straps) return [0, 0, 0, 0];
    const shine = y < 6 ? 1.25 : 1;
    const v = hashT(x + 381, y + 243, 7) * 0.2 + 0.85;
    return [96 * v * shine, 232 * v * shine, 220 * v * shine, 255];
  });
  // 61 furnace: stone with a dark fire opening
  tile(61, (x, y) => {
    const v = n(61, x, y) * 10;
    const opening = x > 4 && x < 11 && y > 8 && y < 14;
    if (opening) {
      const fire = y > 11 && (x + y) % 3 < 2;
      return fire ? [240 - v, 140 + v, 40] : [26, 22, 20];
    }
    return [70 + v, 70 + v, 72 + v];
  });
  // 62 bed top: pillow + red blanket
  tile(62, (x, y) => {
    if (y < 5) {
      const v = n(62, x, y) * 12;
      return [235 + v, 235 + v, 228 + v];
    }
    if (y > 13) return [140, 104, 60];
    const v = n(62, x, y) * 14;
    return [168 - v * 0.4, 40 + v * 0.2, 44];
  });
  // 63 bed side: wood base + red top
  tile(63, (x, y) => {
    if (y < 8) {
      const v = n(63, x, y) * 12;
      return [150 - v * 0.4, 36, 40];
    }
    const v = n(63, x, y) * 10;
    return [110 + v, 76 + v, 40 + v];
  });
  // 64-67 foods
  tile(64, (x, y) => {
    const dx = (x - 8) * 1.2, dy = y - 8;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 4.6) return [0, 0, 0, 0];
    const bone = x > 10 && y < 10;
    const v = n(64, x, y) * 20;
    return bone ? [238 - v, 226 - v, 210] : [232 - v, 118 - v * 0.4, 124 - v * 0.3, 255];
  });
  tile(65, (x, y) => {
    const dx = (x - 8) * 1.2, dy = y - 8;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 4.6) return [0, 0, 0, 0];
    const v = n(65, x, y) * 20;
    return [158 - v, 92 - v * 0.5, 52, 255];
  });
  tile(66, (x, y) => {
    const dx = x - 8, dy = y - 9;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4.4) {
      const v = n(66, x, y) * 24;
      const shine = (x - y + 8) % 7 < 2 ? 1.2 : 1;
      return [206 * shine, 38 * shine, 44 * shine, 255];
    }
    if (x === 8 && y > 3 && y < 6) return [92, 62, 34, 255];
    if ((x === 10 || x === 9) && y === 4) return [80, 150, 60, 255];
    return [0, 0, 0, 0];
  });
  tile(67, (x, y) => {
    const blob = hashT(((x / 2) | 0) + 67, ((y / 2) | 0), 67) < 0.5;
    if (!blob) return [0, 0, 0, 0];
    const v = n(67, x, y) * 24;
    return [118 - v, 96 - v * 0.6, 58, 255];
  });
  // 68 bow: curved wood limb + string
  tile(68, (x, y) => {
    const bow = Math.abs(Math.sqrt((x - 4) * (x - 4) + (y - 8) * (y - 8)) - 6.4) < 1.3 && x < 12;
    const str = x === 12 && y > 2 && y < 14;
    if (bow) {
      const v = n(68, x, y) * 14;
      return [116 + v, 78 + v, 40 + v, 255];
    }
    if (str) return [228, 226, 218, 255];
    return [0, 0, 0, 0];
  });
  // 69 arrow
  tile(69, (x, y) => {
    const shaft = Math.abs(x - (15 - y)) < 1.2 && x > 3 && y < 13;
    const head = (15 - y) - x >= -1 && (15 - y) - x <= 3 && x >= 12 && y < 5;
    const fletch = Math.abs(x - (15 - y)) < 2 && x <= 4 && y > 11;
    if (head) return [176, 178, 182, 255];
    if (shaft) {
      const v = n(69, x, y) * 12;
      return [116 + v, 80 + v, 42 + v, 255];
    }
    if (fletch) return [230, 228, 220, 255];
    return [0, 0, 0, 0];
  });

/* =========================================================
   CREATIVE CATALOG EXPANSION — the full-cube families from the
   Minecraft creative inventory (stones, woods, ores, wool,
   concrete, terracotta, stained glass, coral, misc)
   ========================================================= */
let nextBlockId = 44;
const NEW_BLOCKS = [];
const FLAT_RENDER = new Set();     // blocks drawn as a flat ground quad
const GRAVITY_BLOCKS = new Set([SAND, GRAVEL]); // fall when unsupported
const WOOD_SET = new Set([LOG, PLANKS, BOOKSHELF, WORKBENCH]);
const DIRT_FAMILY = new Set([DIRT, GRASS, SAND, GRAVEL, SNOW]);
function hexRGB(hex) { return [hex >> 16 & 255, hex >> 8 & 255, hex & 255]; }
function mixHex(a, b, t) {
  const A = hexRGB(a), B = hexRGB(b);
  return ((Math.round(A[0] + (B[0] - A[0]) * t) << 16) |
          (Math.round(A[1] + (B[1] - A[1]) * t) << 8) |
           Math.round(A[2] + (B[2] - A[2]) * t));
}
function makePainter(style, hex, opts) {
  opts = opts || {};
  const R = hex >> 16 & 255, G = hex >> 8 & 255, B = hex & 255;
  const v = opts.v !== undefined ? opts.v : 14;
  const seed = (hex & 0xffff) ^ 0x5f3a;
  const nz = (x, y) => (hashT(x + seed, y + seed * 3, 7) - 0.5) * 2;
  return (x, y) => {
    let r = R, g = G, b = B;
    const t = nz(x, y) * v;
    if (style === 'stone' || style === 'mottle') {
      const cell = (hashT((x >> 1) + seed, y >> 1, seed) - 0.5) * 2;
      const c2 = cell * v * (style === 'mottle' ? 1.6 : 0.7);
      r += t + c2; g += t + c2; b += t + c2;
      if (nz(x + 40, y + 7) > 0.85) { r -= v; g -= v; b -= v; }
    } else if (style === 'smooth') {
      r += t * 0.35; g += t * 0.35; b += t * 0.35;
      if (x === 0 || y === 0 || x === 15 || y === 15) { r *= 0.92; g *= 0.92; b *= 0.92; }
    } else if (style === 'wool') {
      const weave = (x + y) % 4 === 0 ? -9 : 0;
      r += t + weave; g += t + weave; b += t + weave;
    } else if (style === 'concrete') {
      r += t * 0.3; g += t * 0.3; b += t * 0.3;
    } else if (style === 'terracotta') {
      const band = y % 4 === 0 ? -7 : 0;
      r += t * 0.4 + band; g += t * 0.4 + band; b += t * 0.4 + band;
    } else if (style === 'planks') {
      const board = (y / 4) | 0;
      if (y % 4 === 3) return [58, 42, 24];
      const grain = 0.85 + hashT(x + board * 31, y, seed) * 0.3;
      r *= grain; g *= grain; b *= grain;
    } else if (style === 'log') {
      const stripe = 0.8 + hashT(x, 3, seed) * 0.3;
      const dark = x % 4 === 1 ? 0.72 : 1;
      r *= stripe * dark; g *= stripe * dark; b *= stripe * dark;
    } else if (style === 'leaves') {
      const w = hashT(x + 13, y + 71, seed);
      if (w > 0.9) return [10, 18, 8];
      const l = 0.8 + nz(x, y) * 0.3 + (w > 0.75 ? 0.2 : 0);
      r *= l; g *= l; b *= l;
    } else if (style === 'bricks') {
      const row = (y / 4) | 0;
      const shift = (row % 2) * 4;
      if (y % 4 === 3 || (x + shift) % 8 === 7) return [30, 30, 32];
      const grain = 0.85 + hashT(x, y, seed) * 0.3;
      r *= grain; g *= grain; b *= grain;
    } else if (style === 'glass') {
      if (x === 0 || y === 0 || x === 15 || y === 15)
        return [Math.min(255, r + 60), Math.min(255, g + 60), Math.min(255, b + 60), 255];
      if ((x + y) % 9 === 3) return [Math.min(255, r + 40), Math.min(255, g + 40), Math.min(255, b + 40), 150];
      return [r, g, b, 30];
    } else if (style === 'ore') {
      const sp = hexRGB(opts.sp || 0xffffff);
      if (hashT((x >> 1) + seed, (y >> 1) + seed, 5) < 0.34) {
        const k = 0.85 + nz(x, y) * 0.25;
        return [sp[0] * k, sp[1] * k, sp[2] * k];
      }
      const br = hexRGB(opts.base || 0x8a8a8a);
      const k = 0.9 + nz(x, y) * 0.3;
      return [br[0] * k, br[1] * k, br[2] * k];
    } else if (style === 'crystal') {
      const facet = 0.8 + hashT(x, y, seed) * 0.35;
      const hi = (x * 3 + y) % 9 < 2 ? 1.3 : 1;
      r *= facet * hi; g *= facet * hi; b *= facet * hi;
    } else if (style === 'hay') {
      const band = y % 4 === 0 ? -26 : 0;
      const grain = x % 3 === 1 ? 12 : 0;
      r += band + grain; g += band * 0.8; b += band * 0.5;
    } else if (style === 'melon') {
      const stripe = x % 4 === 0 ? 0.55 : 1;
      r *= stripe; g *= stripe; b *= stripe;
    } else if (style === 'glow') {
      const l = hashT(x + 7, y + 3, seed) > 0.6 ? 1.15 : 0.9;
      r = Math.min(255, r * l); g = Math.min(255, g * l); b *= l;
    } else if (style === 'wire') {
      // flat redstone dust cross, transparent elsewhere
      if (x === 7 || x === 8 || y === 7 || y === 8) return [r, g, b, 255];
      if (Math.abs(x - 7.5) < 2.6 && Math.abs(y - 7.5) < 2.6) return [r * 0.8, g * 0.2, b * 0.2, 255];
      return [0, 0, 0, 0];
    } else if (style === 'torchR') {
      if (y > 5 && y < 16 && (x === 7 || x === 8)) return [96, 66, 36, 255];
      const dx = x - 7.5, dy = y - 4;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1.2) return [255, 120, 120, 255];
      if (d < 2.6) return [230, 40, 30, 255];
      if (d < 3.6) return [150, 20, 15, 180];
      return [0, 0, 0, 0];
    } else if (style === 'lever' || style === 'leverOn') {
      if (y > 12) { // cobble base
        const v = hashT(x + seed, y, 7) * 16;
        return [96 + v, 96 + v, 98 + v, 255];
      }
      const hx = style === 'leverOn' ? 8 - (y - 3) * 0.6 : 8 + (y - 3) * 0.6;
      if (y > 3 && y < 13 && Math.abs(x - hx) < 1.4) {
        const v = hashT(x + seed, y, 7) * 14;
        return style === 'leverOn' && y < 6 ? [220, 60, 50, 255] : [126 + v, 88 + v, 44 + v, 255];
      }
      return [0, 0, 0, 0];
    } else if (style === 'lampOff' || style === 'lampOn') {
      const on = style === 'lampOn';
      const frame = x < 2 || x > 13 || y < 2 || y > 13 || (x % 5 === 0 && y % 5 === 0);
      const v = hashT(x + seed, y, 7) * (on ? 30 : 10);
      if (frame) return on ? [120, 78, 30, 255] : [46, 30, 14, 255];
      return on ? [255, 200 + v * 0.4, 110 + v] : [96 + v, 58 + v * 0.4, 24];
    } else if (style === 'dustIcon') {
      const dx = x - 8, dy = (y - 10) * 1.4;
      if (Math.sqrt(dx * dx + dy * dy) > 4.6) return [0, 0, 0, 0];
      const v = hashT(x + seed, y, 7) * 30;
      return [150 + v, 26 + v * 0.3, 22, 255];
    } else if (style === 'wheat') {
      const stalk = x === 2 || x === 5 || x === 8 || x === 11 || x === 13;
      if (!stalk) return [0, 0, 0, 0];
      const k = hashT(x + seed, y, 7) * 0.25 + 0.85;
      if (y < 5) return [205 * k, 168 * k, 60, 255];
      if (y < 12) return [122 * k, 148 * k, 52, 255];
      return [0, 0, 0, 0];
    } else if (style === 'vine') {
      for (const sx of [2, 5, 8, 11, 13]) {
        const wobble = Math.round(Math.sin(y * 0.9 + sx) * 1.4);
        if (Math.abs(x - (sx + wobble)) < 1.1 && y > 2) {
          const k = 0.75 + hashT(x + seed, y, 7) * 0.5;
          return [40 * k, 110 * k, 45 * k, 255];
        }
      }
      return [0, 0, 0, 0];
    } else if (style === 'egg') {
      const dx = (x - 8) * 0.85, dy = y - 8;
      if (Math.sqrt(dx * dx + dy * dy) > 5) return [0, 0, 0, 0];
      const spot = hashT((x >> 1) + seed, (y >> 1), 9) > 0.78;
      const k = 0.85 + hashT(x + seed, y, 7) * 0.25;
      if (spot) return [r * k * 0.6, g * k * 0.6, b * k * 0.6, 255];
      return [r * k, g * k, b * k, 255];
    } else if (style === 'shovel') {
      const handle = Math.abs(x - (15 - y)) < 1.6 && x > 2 && y > 3;
      const head = Math.abs(x - 11) < 3 && Math.abs(y - 3.5) < 3.2;
      if (head) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.25;
        return [r * k, g * k, b * k, 255];
      }
      if (handle) return [116, 80, 42, 255];
      return [0, 0, 0, 0];
    } else if (style === 'axe') {
      const handle = Math.abs(x - (15 - y)) < 1.6 && x > 2 && y > 2;
      const head = y < 8 && x > 5 && x < 13 && Math.abs(x - 9) < y - 1;
      if (head) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.25;
        return [r * k, g * k, b * k, 255];
      }
      if (handle) return [116, 80, 42, 255];
      return [0, 0, 0, 0];
    } else if (style === 'hoe') {
      const handle = Math.abs(x - (15 - y)) < 1.6 && x > 2 && y > 2;
      const head = y < 5 && Math.abs(x - 9) < 3.5;
      if (head) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.25;
        return [r * k, g * k, b * k, 255];
      }
      if (handle) return [116, 80, 42, 255];
      return [0, 0, 0, 0];
    } else if (style === 'glazed') {
      const q = (x >> 2) + (y >> 2) * 4;
      const k = 0.8 + hashT(q + seed, 3, 7) * 0.4;
      const hi = (x + y) % 8 < 2 ? 1.2 : 1;
      return [Math.min(255, r * k * hi), Math.min(255, g * k * hi), Math.min(255, b * k * hi), 255];
    } else if (style === 'powder') {
      const v = hashT(x + seed, y + seed, 7) * 0.35 + 0.8;
      return [r * v, g * v, b * v, 255];
    } else if (style === 'path') {
      const edge = x === 0 || x === 15;
      const k = 0.9 + hashT(x + seed, y, 7) * 0.2;
      return edge ? [r * 0.7, g * 0.7, b * 0.7, 255] : [r * k, g * k, b * k, 255];
    } else if (style === 'pile') {
      const dx = x - 8, dy = (y - 10) * 1.4;
      if (Math.sqrt(dx * dx + dy * dy) > 4.6) return [0, 0, 0, 0];
      const v = hashT(x + seed, y, 7) * 30;
      return [r + v, g + v * 0.8, b + v * 0.8, 255];
    } else if (style === 'button') {
      if (y > 6 && y < 11 && x > 4 && x < 12) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.3;
        return [r * k, g * k, b * k, 255];
      }
      return [0, 0, 0, 0];
    } else if (style === 'plate') {
      if (x > 1 && x < 14 && y > 1 && y < 14) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.3;
        return [r * k, g * k, b * k, 255];
      }
      return [0, 0, 0, 0];
    } else if (style === 'repeater') {
      if (x < 1 || x > 14 || y < 1 || y > 14) return [0, 0, 0, 0];
      if (y > 4 && y < 7 && (x === 4 || x === 11)) return [200, 55, 45, 255];
      const k = 0.8 + hashT(x + seed, y, 7) * 0.3;
      return [r * k, g * k, b * k, 255];
    } else if (style === 'piston') {
      if (x > 3 && x < 12 && y > 3 && y < 12) {
        const k = 0.85 + hashT(x + seed, y, 7) * 0.3;
        return [108 * k, 108 * k, 114 * k, 255];
      }
      const grain = 0.85 + hashT(x + 31, y, 7) * 0.3;
      return [r * grain, g * grain, b * grain, 255];
    } else if (style === 'observer') {
      if (y > 5 && y < 11 && x > 4 && x < 11) {
        if (x > 6 && x < 9) return [205, 40, 40, 255];
        return [28, 28, 32, 255];
      }
      const k = 0.85 + hashT(x + seed, y, 7) * 0.3;
      return [r * k, g * k, b * k, 255];
    } else if (style === 'sculk') {
      const cell = hashT((x >> 1) + seed, y >> 1, 7);
      const l = 0.7 + cell * 0.6;
      if (hashT(x, y, seed) > 0.93) return [46, 170, 165, 255];
      r *= l; g *= l; b *= l;
    } else if (style === 'daylight') {
      const grid = (x % 5 === 0 || y % 5 === 0) ? 1.18 : 1;
      const k = 0.9 + hashT(x + seed, y, 7) * 0.2;
      r *= k * grid; g *= k * grid; b *= k * grid;
    } else if (style === 'target') {
      const dx = x - 8, dy = y - 8;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 2.4) return [214, 58, 48, 255];
      if (d < 5) return [236, 230, 220, 255];
      return [r, g, b];
    } else {
      r += t; g += t; b += t;
    }
    return [r, g, b];
  };
}
function regBlock(name, hex, style, opts) {
  const ti = TILE_FNS.length;
  TILE_FNS.push(makePainter(style, hex, opts));
  const id = nextBlockId++;
  BLOCKS[id] = Object.assign({ name, tiles: ti, color: hex, solid: true }, opts || {});
  NEW_BLOCKS.push(id);
  return id;
}

// --- stone & rock family ---
regBlock('Granite', 0x9a6a5a, 'mottle');
regBlock('Polished Granite', 0xa67666, 'smooth');
regBlock('Diorite', 0xc4c4c6, 'mottle', { v: 22 });
regBlock('Polished Diorite', 0xd2d2d4, 'smooth');
regBlock('Andesite', 0x848686, 'mottle', { v: 10 });
regBlock('Polished Andesite', 0x909292, 'smooth');
regBlock('Deepslate', 0x4c4c52, 'mottle', { v: 10 });
regBlock('Cobbled Deepslate', 0x3f3f44, 'mottle', { v: 16 });
regBlock('Polished Deepslate', 0x58585e, 'smooth');
regBlock('Calcite', 0xdcdcd2, 'smooth', { v: 6 });
regBlock('Tuff', 0x6d6e66, 'mottle', { v: 10 });
regBlock('Dripstone Block', 0x8a7460, 'mottle');
regBlock('Blackstone', 0x2a2428, 'mottle', { v: 8 });
regBlock('Polished Blackstone', 0x35303a, 'smooth');
regBlock('Basalt', 0x4a4a52, 'log');
regBlock('Polished Basalt', 0x565660, 'log');
regBlock('Netherrack', 0x7a3535, 'mottle', { v: 18 });
regBlock('Magma Block', 0xd8641e, 'glow');
regBlock('End Stone', 0xdbde9f, 'mottle', { v: 9 });
regBlock('End Stone Bricks', 0xd2d593, 'bricks');
regBlock('Purpur Block', 0xa878a8, 'mottle');
regBlock('Quartz Block', 0xe8e5de, 'smooth', { v: 6 });
regBlock('Quartz Bricks', 0xe4e1da, 'bricks');
regBlock('Red Sandstone', 0xb06a34, 'mottle');
regBlock('Mud Bricks', 0x8a6247, 'bricks');
regBlock('Mossy Stone Bricks', 0x5a6e4e, 'bricks');
// --- ores (incl. deepslate variants) ---
regBlock('Copper Ore', 0, 'ore', { base: 0x8a8a8a, sp: 0xd88a5a });
const ORE_REDSTONE = regBlock('Redstone Ore', 0, 'ore', { base: 0x8a8a8a, sp: 0xff3020 });
regBlock('Lapis Ore', 0, 'ore', { base: 0x8a8a8a, sp: 0x2a4dc2 });
regBlock('Emerald Ore', 0, 'ore', { base: 0x8a8a8a, sp: 0x41c74a });
regBlock('Deepslate Coal Ore', 0, 'ore', { base: 0x404046, sp: 0x2a2a2e });
regBlock('Deepslate Iron Ore', 0, 'ore', { base: 0x404046, sp: 0xd8af93 });
regBlock('Deepslate Copper Ore', 0, 'ore', { base: 0x404046, sp: 0xd88a5a });
regBlock('Deepslate Gold Ore', 0, 'ore', { base: 0x404046, sp: 0xf2cf46 });
regBlock('Deepslate Redstone Ore', 0, 'ore', { base: 0x404046, sp: 0xff3020 });
regBlock('Deepslate Lapis Ore', 0, 'ore', { base: 0x404046, sp: 0x2a4dc2 });
regBlock('Deepslate Diamond Ore', 0, 'ore', { base: 0x404046, sp: 0x4aedd9 });
// --- metal & mineral blocks ---
regBlock('Block of Coal', 0x191919, 'smooth', { v: 8 });
regBlock('Block of Raw Iron', 0xa37b60, 'mottle');
regBlock('Block of Raw Copper', 0x9a5b3a, 'mottle');
regBlock('Block of Raw Gold', 0xd8a83c, 'mottle');
regBlock('Lapis Block', 0x2a4dc2, 'mottle');
regBlock('Emerald Block', 0x2fc65a, 'crystal');
regBlock('Netherite Block', 0x3e3432, 'smooth', { v: 8 });
regBlock('Amethyst Block', 0x8a63c9, 'crystal');
regBlock('Block of Copper', 0xc06843, 'smooth');
regBlock('Exposed Copper', 0xa37765, 'smooth');
regBlock('Weathered Copper', 0x6e9d72, 'smooth');
regBlock('Oxidized Copper', 0x4fab91, 'smooth');
// --- wood family ---
const WOOD_FAMILIES = [
  ['Spruce', 0x5a452c, 0x8a6a3f, 0x4a6b3a],
  ['Jungle', 0x8a6a3a, 0xa87b4c, 0x4a8f2a],
  ['Acacia', 0x8a5232, 0xba6337, 0x6a9a3a],
  ['Dark Oak', 0x3f2c18, 0x5c4426, 0x3f6d1e],
  ['Cherry', 0x5c3a2e, 0xd9b8a8, 0xe8a7b8],
  ['Mangrove', 0x6e3a24, 0x8a5a3a, 0x5a8a3a],
];
for (const [nm, logC, plankC, leafC] of WOOD_FAMILIES) {
  regBlock(nm + ' Log', logC, 'log');
  regBlock(nm + ' Planks', plankC, 'planks');
  regBlock(nm + ' Leaves', leafC, 'leaves');
}
regBlock('Bamboo Planks', 0xc8b268, 'planks');
// --- colored families (16 MC colors) ---
const MC_COLORS = [
  ['White', 0xe9ecec], ['Orange', 0xf07613], ['Magenta', 0xbd44b3], ['Light Blue', 0x3aafd9],
  ['Yellow', 0xf8c627], ['Lime', 0x70b919], ['Pink', 0xed8dac], ['Gray', 0x3e4447],
  ['Light Gray', 0x8e8e86], ['Cyan', 0x158991], ['Purple', 0x792aac], ['Blue', 0x35399d],
  ['Brown', 0x724728], ['Green', 0x546d1b], ['Red', 0xa12722], ['Black', 0x141519],
];
for (const [nm, c] of MC_COLORS) regBlock(nm + ' Wool', c, 'wool', { v: 8 });
for (const [nm, c] of MC_COLORS) regBlock(nm + ' Concrete', c, 'concrete', { v: 5 });
for (const [nm, c] of MC_COLORS) regBlock(nm + ' Terracotta', mixHex(0x8f5a3f, c, 0.45), 'terracotta', { v: 7 });
regBlock('Terracotta', 0x985e43, 'terracotta', { v: 7 });
for (const [nm, c] of MC_COLORS) regBlock(nm + ' Stained Glass', c, 'glass', { opaque: false });
// --- coral ---
regBlock('Tube Coral Block', 0x2f5bd9, 'mottle');
regBlock('Brain Coral Block', 0xd367c8, 'mottle');
regBlock('Bubble Coral Block', 0x9a5bd3, 'mottle');
regBlock('Fire Coral Block', 0xd34a3a, 'mottle');
regBlock('Horn Coral Block', 0xd3c34a, 'mottle');
// --- misc ---
regBlock('Hay Bale', 0xc8a828, 'hay');
regBlock('Melon', 0x9ac04a, 'melon');
regBlock('Pumpkin', 0xd1782c, 'mottle', { v: 10 });
regBlock('Clay', 0x9aa3b3, 'smooth', { v: 6 });
regBlock('Mud', 0x3c3a3f, 'smooth', { v: 6 });
regBlock('Moss Block', 0x5a8a34, 'mottle');
regBlock('Bone Block', 0xd9d6c3, 'planks');
regBlock('Sponge', 0xc8c862, 'mottle', { v: 16 });
regBlock('Ice', 0x7da2f0, 'smooth', { v: 5 });
regBlock('Packed Ice', 0x7ea3e8, 'smooth', { v: 8 });
regBlock('Slime Block', 0x6ec24a, 'smooth', { v: 6 });
regBlock('Honey Block', 0xefa028, 'smooth', { v: 6 });
regBlock('Brown Mushroom Block', 0x8a6a4a, 'mottle');
regBlock('Red Mushroom Block', 0xb43a3a, 'mottle');
regBlock('Mushroom Stem', 0xd8d2c8, 'smooth');
const FARMLAND = regBlock('Farmland', 0x54331e, 'smooth', { v: 5 });
const WHEAT_CROP = regBlock('Wheat', 0xc8b838, 'wheat', { solid: false, opaque: false, plant: true });
const VINE = regBlock('Vine', 0x3a8a3a, 'vine', { solid: false, opaque: false });
const PINK_PETALS = regBlock('Pink Petals', 0xe8a7c8, 'plate', { solid: false, opaque: false });
const DEAD_BUSH = regBlock('Dead Bush', 0x9a6a30, 'twigs', { solid: false, opaque: false, plant: true });
DIRT_FAMILY.add(FARMLAND);
CATALOG.push(FARMLAND, WHEAT_CROP, VINE, PINK_PETALS, DEAD_BUSH);
function blockByName(name) {
  for (const k in BLOCKS) if (BLOCKS[k].name === name) return +k;
  return 0;
}
for (const [nm, logC, plankC, leafC] of WOOD_FAMILIES) {
}
for (const k in BLOCKS) {
  const nm = BLOCKS[k].name;
  if (nm.includes(' Log') || nm.includes(' Planks') || nm === 'Bookshelf' || nm === 'Workbench' || nm.includes('Wooden Door')) WOOD_SET.add(+k);
}
CATALOG.push(...NEW_BLOCKS);

/* =========================================================
   CREATIVE CATALOG EXPANSION 2 — remaining families, spawn
   eggs, shovels/axes/hoes, more foods
   ========================================================= */
// --- sulfur & cinnabar stone families ---
regBlock('Sulfur', 0xd8c838, 'stone', { v: 10 });
regBlock('Polished Sulfur', 0xe0d24a, 'smooth', { v: 8 });
regBlock('Sulfur Bricks', 0xd0c030, 'bricks');
regBlock('Chiseled Sulfur', 0xd8c838, 'mottle', { v: 8 });
regBlock('Cinnabar', 0xa83228, 'stone', { v: 10 });
regBlock('Polished Cinnabar', 0xb83a2e, 'smooth', { v: 8 });
regBlock('Cinnabar Bricks', 0xa02e24, 'bricks');
regBlock('Chiseled Cinnabar', 0xa83228, 'mottle', { v: 8 });
// --- tuff family additions ---
regBlock('Polished Tuff', 0x787a70, 'smooth');
regBlock('Tuff Bricks', 0x6d6e64, 'bricks');
regBlock('Chiseled Tuff', 0x6d6e66, 'mottle', { v: 8 });
regBlock('Chiseled Tuff Bricks', 0x6d6e64, 'mottle', { v: 6 });
// --- dirt & ground family ---
regBlock('Podzol', 0x6e4a1e, 'mottle');
regBlock('Coarse Dirt', 0x74563a, 'mottle', { v: 16 });
regBlock('Rooted Dirt', 0x8a6a44, 'mottle', { v: 12 });
regBlock('Mycelium', 0x8a7a8a, 'mottle', { v: 14 });
regBlock('Red Sand', 0xb06a34, 'stone', { v: 12 });
regBlock('Soul Soil', 0x4a3828, 'mottle', { v: 14 });
regBlock('Dirt Path', 0x9a8449, 'path', { solid: false, opaque: false });
const DIRT_PATH = Number(Object.keys(BLOCKS).find(k => BLOCKS[k].name === 'Dirt Path'));
FLAT_RENDER.add(DIRT_PATH);
// --- nether family ---
regBlock('Crimson Nylium', 0x8a2a3a, 'mottle', { v: 14 });
regBlock('Warped Nylium', 0x2a6a6a, 'mottle', { v: 14 });
regBlock('Nether Gold Ore', 0, 'ore', { base: 0x5a2525, sp: 0xf2cf46 });
regBlock('Nether Quartz Ore', 0, 'ore', { base: 0x5a2525, sp: 0xe8e5de });
regBlock('Ancient Debris', 0x5a4238, 'mottle', { v: 10 });
regBlock('Nether Bricks', 0x2c1618, 'bricks');
regBlock('Red Nether Bricks', 0x4f0d16, 'bricks');
// --- copper cut & chiseled (4 oxidation states each) ---
const COPPER_STATES = [['', 0xc06843], ['Exposed', 0xa37765], ['Weathered', 0x6e9d72], ['Oxidized', 0x4fab91]];
for (const [st, c] of COPPER_STATES) {
  regBlock('Cut ' + (st ? st + ' ' : '') + 'Copper', c, 'smooth', { v: 6 });
  regBlock('Chiseled ' + (st ? st + ' ' : '') + 'Copper', c, 'mottle', { v: 8 });
}
// --- prismarine + sea lantern ---
regBlock('Prismarine', 0x63a588, 'mottle', { v: 12 });
regBlock('Prismarine Bricks', 0x6cb08f, 'bricks');
regBlock('Dark Prismarine', 0x2f5b47, 'bricks');
regBlock('Sea Lantern', 0xa4d8d0, 'glow');
// --- quartz & purpur & deepslate variants ---
regBlock('Chiseled Quartz Block', 0xe8e5de, 'mottle', { v: 6 });
regBlock('Quartz Pillar', 0xe8e5de, 'log');
regBlock('Purpur Pillar', 0xa878a8, 'log');
regBlock('Deepslate Bricks', 0x404046, 'bricks');
regBlock('Deepslate Tiles', 0x38383e, 'bricks');
regBlock('Chiseled Deepslate', 0x4c4c52, 'mottle', { v: 8 });
regBlock('Reinforced Deepslate', 0x454550, 'mottle', { v: 8 });
// --- misc ---
regBlock('Dragon Egg', 0x1a0d26, 'crystal');
regBlock('Decorated Pot', 0x9a6b45, 'mottle', { v: 10 });
regBlock('Respawn Anchor', 0x3a2a5a, 'crystal');
regBlock('Lodestone', 0x8a8a92, 'bricks');
regBlock('Jack o\'Lantern', 0xd1782c, 'glow');
regBlock('Carved Pumpkin', 0xd1782c, 'mottle', { v: 10 });
regBlock('Wet Sponge', 0xa8a848, 'mottle', { v: 14 });
regBlock('Tinted Glass', 0x2a2a34, 'glass', { opaque: false });
regBlock('Blue Ice', 0x5a9ce8, 'smooth', { v: 6 });
// --- carpets (16 colors, flat ground render) ---
for (const [nm, c] of MC_COLORS) {
  const id = regBlock(nm + ' Carpet', c, 'plate', { solid: false, opaque: false });
  FLAT_RENDER.add(id);
}
// --- concrete powder (16 colors, falls like sand) ---
for (const [nm, c] of MC_COLORS) {
  const id = regBlock(nm + ' Concrete Powder', c, 'powder', { v: 8 });
  GRAVITY_BLOCKS.add(id);
}
// --- glazed terracotta (16 colors) ---
for (const [nm, c] of MC_COLORS) regBlock(nm + ' Glazed Terracotta', c, 'glazed');
// --- stripped logs for the main woods ---
for (const [nm, , , ] of WOOD_FAMILIES) regBlock('Stripped ' + nm + ' Log', 0xc8a874, 'log');
// --- spawn eggs (right-click the ground to spawn the mob) ---
const SPAWN_EGGS = {};
const EGG_MOBS = [
  ['Pig', 'pig', 0xf0a5a2, 0xd87474], ['Sheep', 'sheep', 0xe8e6e3, 0x8a8a8a],
  ['Cow', 'cow', 0x6b4429, 0xe8e4dc], ['Chicken', 'chicken', 0xeeeae2, 0xd8b23a],
  ['Zombie', 'zombie', 0x4e7a3a, 0x2f6e4f], ['Skeleton', 'skeleton', 0xdcdcdc, 0x8a8a8a],
  ['Spider', 'spider', 0x2c2430, 0xc83232], ['Creeper', 'creeper', 0x4fae4f, 0x0c1e0c],
  ['Villager', 'villager', 0x6b4a2f, 0xc8a06a],
];
for (const [nm, type, base, spot] of EGG_MOBS) {
  const key = 'egg_' + type;
  ITEMS[key] = { name: nm + ' Spawn Egg', tile: TILE_FNS.length };
  TILE_FNS.push(makePainter('egg', base, { spot }));
  SPAWN_EGGS[key] = type;
  CATALOG.push(key);
}
// --- shovels, axes, hoes (4 tiers) ---
const TOOL_TIERS = [['Wooden', 0xa87b4c, 1], ['Stone', 0x9a9a9a, 2], ['Iron', 0xd8d8d8, 3], ['Diamond', 0x4aedd9, 4]];
for (const [nm, c, tier] of TOOL_TIERS) {
  const key = nm.toLowerCase().replace(' ', '_');
  ITEMS[key + '_shovel'] = { name: nm + ' Shovel', tile: TILE_FNS.length, tool: 'shovel', tier };
  TILE_FNS.push(makePainter('shovel', c));
  ITEMS[key + '_axe'] = { name: nm + ' Axe', tile: TILE_FNS.length, tool: 'axe', tier };
  TILE_FNS.push(makePainter('axe', c));
  ITEMS[key + '_hoe'] = { name: nm + ' Hoe', tile: TILE_FNS.length, tool: 'hoe', tier };
  TILE_FNS.push(makePainter('hoe', c));
  CATALOG.push(key + '_shovel', key + '_axe', key + '_hoe');
}
// --- more food ---
ITEMS.wheat = { name: 'Wheat', tile: TILE_FNS.length };
TILE_FNS.push(makePainter('wheat', 0xc8b838));
ITEMS.bread = { name: 'Bread', tile: TILE_FNS.length, food: 6 };
TILE_FNS.push(makePainter('pile', 0xb8863a));
ITEMS.golden_apple = { name: 'Golden Apple', tile: TILE_FNS.length, food: 10 };
TILE_FNS.push(makePainter('pile', 0xf5d03c));
CATALOG.push('wheat', 'bread', 'golden_apple');
// crafting for the new items
RECIPES.push(
  { out: 'bread', n: 1, need: [['wheat', 3]] },
  { out: 'golden_apple', n: 1, need: [['gold_ingot', 8], ['apple', 1]], wb: true },
  { out: 'wooden_shovel', n: 1, need: [[PLANKS, 1], ['stick', 2]], wb: true },
  { out: 'wooden_axe', n: 1, need: [[PLANKS, 3], ['stick', 2]], wb: true },
  { out: 'wooden_hoe', n: 1, need: [[PLANKS, 2], ['stick', 2]], wb: true },
  { out: 'stone_shovel', n: 1, need: [[COBBLE, 1], ['stick', 2]], wb: true },
  { out: 'stone_axe', n: 1, need: [[COBBLE, 3], ['stick', 2]], wb: true },
  { out: 'stone_hoe', n: 1, need: [[COBBLE, 2], ['stick', 2]], wb: true },
  { out: 'iron_shovel', n: 1, need: [['iron_ingot', 1], ['stick', 2]], wb: true },
  { out: 'iron_axe', n: 1, need: [['iron_ingot', 3], ['stick', 2]], wb: true },
  { out: 'iron_hoe', n: 1, need: [['iron_ingot', 2], ['stick', 2]], wb: true },
  { out: 'diamond_shovel', n: 1, need: [['diamond', 1], ['stick', 2]], wb: true },
  { out: 'diamond_axe', n: 1, need: [['diamond', 3], ['stick', 2]], wb: true },
  { out: 'diamond_hoe', n: 1, need: [['diamond', 2], ['stick', 2]], wb: true },
);
const REDSTONE_WIRE = regBlock('Redstone Dust', 0x9b1a12, 'wire', { solid: false, opaque: false });
const REDSTONE_TORCH = regBlock('Redstone Torch', 0x8a2418, 'torchR', { solid: false, opaque: false, glow: true, plant: true });
const LEVER_OFF = regBlock('Lever', 0x9a9a9c, 'lever', { solid: false, opaque: false, plant: true });
const LEVER_ON = regBlock('Lever (On)', 0x9a9a9c, 'leverOn', { solid: false, opaque: false, plant: true });
const REDSTONE_BLOCK = regBlock('Block of Redstone', 0xa81a12, 'mottle', { v: 10 });
const LAMP = regBlock('Redstone Lamp', 0x6b3d14, 'lampOff');
const LAMP_ON = regBlock('Redstone Lamp (On)', 0xffb347, 'lampOn', { glow: true });
ITEMS.redstone = { name: 'Redstone', tile: TILE_FNS.length };
TILE_FNS.push(makePainter('dustIcon', 0x9b1a12));
CATALOG.push(REDSTONE_WIRE, REDSTONE_TORCH, LEVER_OFF, REDSTONE_BLOCK, LAMP, 'redstone');
RECIPES.push(
  { out: REDSTONE_TORCH, n: 1, need: [['stick', 1], ['redstone', 1]] },
  { out: REDSTONE_BLOCK, n: 1, need: [['redstone', 9]], wb: true },
  { out: LEVER_OFF, n: 1, need: [[COBBLE, 1], ['stick', 1]], wb: true },
  { out: LAMP, n: 1, need: [[GLOWSTONE, 1], ['redstone', 4]], wb: true },
);

const isRedstoneFamily = b => b === REDSTONE_WIRE || b === REDSTONE_TORCH ||
  b === REDSTONE_BLOCK || b === LEVER_OFF || b === LEVER_ON || b === LAMP || b === LAMP_ON;
const isPowerSource = b => b === REDSTONE_TORCH || b === REDSTONE_BLOCK || b === LEVER_ON;
const poweredWires = new Map(); // "x,y,z" -> signal strength 1..15

/* ---- redstone inventory expansion: sensors, buttons, plates, pistons ---- */
const REDSTONE_EXTRAS = new Set();
const BUTTON_TYPES = [
  ['Stone', 0x8a8a8a], ['Polished Blackstone', 0x35303a], ['Oak', 0xb1904f],
  ['Spruce', 0x8a6a3f], ['Birch', 0xd9c9a8], ['Jungle', 0xa87b4c],
  ['Acacia', 0xba6337], ['Cherry', 0xd9b8a8], ['Dark Oak', 0x5c4426],
  ['Pale Oak', 0xd8d2c8], ['Mangrove', 0x8a5a3a], ['Bamboo', 0xc8b268],
  ['Crimson', 0x8a3a4a], ['Warped', 0x3a6a6a],
];
const BUTTON_IDS = BUTTON_TYPES.map(([nm, c]) => {
  const id = regBlock(nm + ' Button', c, 'button', { solid: false, opaque: false, plant: true });
  REDSTONE_EXTRAS.add(id);
  return id;
});
const PLATE_TYPES = [
  ['Stone', 0x8a8a8a], ['Polished Blackstone', 0x35303a],
  ['Light Weighted', 0xf2cf46], ['Heavy Weighted', 0xd8d8d8],
  ['Oak', 0xb1904f], ['Spruce', 0x8a6a3f], ['Birch', 0xd9c9a8],
  ['Jungle', 0xa87b4c], ['Acacia', 0xba6337], ['Cherry', 0xd9b8a8],
  ['Dark Oak', 0x5c4426], ['Pale Oak', 0xd8d2c8], ['Mangrove', 0x8a5a3a],
  ['Poplar', 0xc8b268], ['Bamboo', 0xc8b268], ['Crimson', 0x8a3a4a], ['Warped', 0x3a6a6a],
];
const PLATE_IDS = PLATE_TYPES.map(([nm, c]) => {
  const id = regBlock(nm + ' Pressure Plate', c, 'plate', { solid: false, opaque: false });
  REDSTONE_EXTRAS.add(id);
  return id;
});
const REPEATER = regBlock('Redstone Repeater', 0x9a9a9c, 'repeater', { solid: false, opaque: false });
REDSTONE_EXTRAS.add(REPEATER);
FLAT_RENDER.add(REDSTONE_WIRE);
FLAT_RENDER.add(REPEATER);
PLATE_IDS.forEach(id => FLAT_RENDER.add(id));
FLAT_RENDER.add(PINK_PETALS);const DAYLIGHT_DETECTOR = regBlock('Daylight Detector', 0x5a7a9a, 'daylight');
REDSTONE_EXTRAS.add(DAYLIGHT_DETECTOR);
const SCULK_SENSOR = regBlock('Sculk Sensor', 0x1e3a4a, 'sculk');
REDSTONE_EXTRAS.add(SCULK_SENSOR);
const TRIPWIRE_HOOK = regBlock('Tripwire Hook', 0x8a8a8a, 'tripwire', { solid: false, opaque: false, plant: true });
const TRAPPED_CHEST = regBlock('Trapped Chest', 0xa87c46, 'trappedchest');
const NOTE_BLOCK = regBlock('Note Block', 0x5c4426, 'planks', { v: 10 });
REDSTONE_EXTRAS.add(NOTE_BLOCK);
const TARGET = regBlock('Target', 0xe8e2d8, 'target');
REDSTONE_EXTRAS.add(TARGET);
const OBSERVER = regBlock('Observer', 0x56565c, 'observer');
REDSTONE_EXTRAS.add(OBSERVER);
const HOPPER = regBlock('Hopper', 0x3e3e44, 'smooth', { v: 6 });
const DISPENSER = regBlock('Dispenser', 0x8a8a8a, 'mottle', { v: 10 });
const DROPPER = regBlock('Dropper', 0x8a8a8a, 'smooth');
const LECTERN = regBlock('Lectern', 0xb1904f, 'planks');
// pistons: one id per horizontal facing, regular + sticky, plus arm blocks
const FACING_DEFS = [['N', 0, 0, -1], ['S', 0, 0, 1], ['E', 1, 0, 0], ['W', -1, 0, 0]];
const blockFacing = new Map(); // block id -> [fx, fy, fz]
const PISTON_IDS = [];
const STICKY_IDS = [];
for (const [fn, fx, fy, fz] of FACING_DEFS) {
  const p = regBlock('Piston', 0x9a7d4a, 'piston');
  const s = regBlock('Sticky Piston', 0x9a7d4a, 'piston');
  blockFacing.set(p, [fx, fy, fz]); blockFacing.set(s, [fx, fy, fz]);
  PISTON_IDS.push(p); STICKY_IDS.push(s);
  REDSTONE_EXTRAS.add(p); REDSTONE_EXTRAS.add(s);
  const arm = regBlock('Piston Arm', 0x9a7d4a, 'planks', { solid: false, opaque: false });
  blockFacing.set(arm, [fx, fy, fz]);
  REDSTONE_EXTRAS.add(arm);
}
const extendedPistons = new Map(); // "x,y,z" -> {arm:[x,y,z], pushed:[x,y,z]|null, pushedBlock, sticky}
const ARM_IDS = new Set();
for (const k in BLOCKS) if (BLOCKS[k].name === 'Piston Arm') ARM_IDS.add(+k);
function armIdForFacing(f) {
  for (const id of ARM_IDS) {
    const v = blockFacing.get(id);
    if (v && v[0] === f[0] && v[1] === f[1] && v[2] === f[2]) return id;
  }
  return ARM_IDS.values().next().value;
}
const plateCells = new Set(), sculkCells = new Set(), daylightCells = new Set();
const activeSources = new Map(); // "x,y,z" -> expiry (perf seconds)
CATALOG.push(
  DAYLIGHT_DETECTOR, SCULK_SENSOR, TRIPWIRE_HOOK, TRAPPED_CHEST, NOTE_BLOCK,
  TARGET, OBSERVER, HOPPER, DISPENSER, DROPPER, LECTERN, ...BUTTON_IDS, ...PLATE_IDS,
  ...PISTON_IDS, ...STICKY_IDS
);
RECIPES.push(
  { out: BUTTON_IDS[0], n: 1, need: [[STONE, 1]] },
  { out: PLATE_IDS[0], n: 1, need: [[STONE, 2]], wb: true },
  { out: NOTE_BLOCK, n: 1, need: [[PLANKS, 8]], wb: true },
  { out: DAYLIGHT_DETECTOR, n: 1, need: [[GLASS, 3], ['redstone', 2]], wb: true },
);

const NB6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function recomputePower(cx, cy, cz) {
  cy = Math.max(1, Math.min(WORLD_H - 1, cy));
  const R = 17;
  const y0 = Math.max(1, cy - R), y1 = Math.min(WORLD_H - 1, cy + R);
  const wires = [], sources = [], lamps = [], pistons = [], plates = [], sculks = [], daylights = [];
  for (let x = cx - R; x <= cx + R; x++)
    for (let z = cz - R; z <= cz + R; z++)
      for (let y = y0; y <= y1; y++) {
        const b = getBlock(x, y, z);
        if (b === REDSTONE_WIRE) wires.push([x, y, z]);
        else if (isPowerSource(b)) sources.push([x, y, z]);
        else if (b === LAMP || b === LAMP_ON) lamps.push([x, y, z]);
        else if (PISTON_IDS.includes(b) || STICKY_IDS.includes(b)) pistons.push([x, y, z, b]);
        else if (PLATE_IDS.includes(b)) plates.push([x, y, z, b]);
        else if (b === SCULK_SENSOR) sculks.push([x, y, z]);
        else if (b === DAYLIGHT_DETECTOR) daylights.push([x, y, z]);
      }
  // keep the cell registries in sync with the scanned area
  for (const [x, y, z, b] of plates) plateCells.add(x + ',' + y + ',' + z);
  for (const [x, y, z] of sculks) sculkCells.add(x + ',' + y + ',' + z);
  for (const [x, y, z] of daylights) daylightCells.add(x + ',' + y + ',' + z);
  // flood-fill signal strength from every source through the wire network
  const power = new Map();
  const queue = [];
  const addInput = (x, y, z, strength) => {
    const b = getBlock(x, y, z);
    const k = x + ',' + y + ',' + z;
    if (b === REDSTONE_WIRE && !power.has(k)) { power.set(k, strength); queue.push([x, y, z, strength]); }
    else if (b === REPEATER && !power.has(k)) { power.set(k, 15); queue.push([x, y, z, 15]); }
  };
  const srcCells = new Set(sources.map(([x, y, z]) => x + ',' + y + ',' + z));
  for (const k of activeSources.keys()) srcCells.add(k);
  for (const [x, y, z] of daylights) if (dayLight > 0.4) srcCells.add(x + ',' + y + ',' + z);
  for (const k of srcCells) {
    const [sx, sy, sz] = k.split(',').map(Number);
    for (const [dx, dy, dz] of NB6) addInput(sx + dx, sy + dy, sz + dz, 15);
  }
  while (queue.length) {
    const [x, y, z, p] = queue.shift();
    const out = getBlock(x, y, z) === REPEATER ? 15 : p - 1; // repeaters refresh the signal
    if (out <= 0) continue;
    for (const [dx, dy, dz] of NB6) {
      const x2 = x + dx, y2 = y + dy, z2 = z + dz;
      const nb = getBlock(x2, y2, z2);
      if (nb !== REDSTONE_WIRE && nb !== REPEATER) continue;
      const k = x2 + ',' + y2 + ',' + z2;
      if (!power.has(k) || power.get(k) < out) { power.set(k, out); queue.push([x2, y2, z2, out]); }
    }
  }
  // update wire brightness cache + lamps + pistons
  const touched = new Set();
  const cellPowered = (x, y, z) => {
    for (const [dx, dy, dz] of NB6) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      const nb = getBlock(nx, ny, nz);
      if (isPowerSource(nb) || activeSources.has(nx + ',' + ny + ',' + nz)) return true;
      if ((nb === REDSTONE_WIRE || nb === REPEATER) &&
          poweredWires.has(nx + ',' + ny + ',' + nz)) return true;
    }
    return false;
  };
  for (const [x, y, z] of wires) {
    const k = x + ',' + y + ',' + z;
    const p = power.get(k) || 0;
    const lit = p > 0, was = poweredWires.has(k);
    if (lit !== was) {
      if (lit) poweredWires.set(k, p); else poweredWires.delete(k);
      touched.add(ckey(x >> 4, z >> 4));
    }
  }
  for (const [x, y, z] of lamps) {
    const powered = cellPowered(x, y, z);
    const cur = getBlock(x, y, z);
    const want = powered ? LAMP_ON : LAMP;
    if (cur !== want) {
      const c = chunks.get(ckey(x >> 4, z >> 4));
      c.data[bidx(x & 15, y, z & 15)] = want;
      editLog.push([x, y, z, want]);
      sendWS({ t: 'b', i: MY_ID, x, y, z, b: want });
      touched.add(ckey(x >> 4, z >> 4));
    }
  }
  // pistons extend when powered, retract when not (sticky ones pull the block back)
  for (const [x, y, z, b] of pistons) {
    const k = x + ',' + y + ',' + z;
    const facing = blockFacing.get(b) || [0, 0, -1];
    const sticky = STICKY_IDS.includes(b);
    const powered = cellPowered(x, y, z);
    const ext = extendedPistons.get(k);
    if (powered && !ext) {
      const ax = x + facing[0], ay = y + facing[1], az = z + facing[2];
      const front = getBlock(ax, ay, az);
      let pushed = null;
      if (isSolid(front) && front !== BEDROCK && front !== OBSIDIAN) {
        const bx = ax + facing[0], by = ay + facing[1], bz = az + facing[2];
        if (getBlock(bx, by, bz) !== AIR) continue; // no room to push
        const c1 = chunks.get(ckey(ax >> 4, az >> 4));
        c1.data[bidx(ax & 15, ay, az & 15)] = AIR;
        const c2 = chunks.get(ckey(bx >> 4, bz >> 4));
        c2.data[bidx(bx & 15, by, bz & 15)] = front;
        editLog.push([ax, ay, az, AIR], [bx, by, bz, front]);
        touched.add(ckey(ax >> 4, az >> 4)); touched.add(ckey(bx >> 4, bz >> 4));
        pushed = [bx, by, bz, front];
      } else if (front !== AIR) continue;
      const armId = armIdForFacing(facing);
      const c3 = chunks.get(ckey(ax >> 4, az >> 4));
      c3.data[bidx(ax & 15, ay, az & 15)] = armId;
      touched.add(ckey(ax >> 4, az >> 4));
      extendedPistons.set(k, { arm: [ax, ay, az], pushed, sticky });
    } else if (!powered && ext) {
      const [ax, ay, az] = ext.arm;
      const c = chunks.get(ckey(ax >> 4, az >> 4));
      c.data[bidx(ax & 15, ay, az & 15)] = AIR;
      touched.add(ckey(ax >> 4, az >> 4));
      if (ext.sticky && ext.pushed) {
        const [bx, by, bz, bl] = ext.pushed;
        const fxx = x + facing[0], fyy = y + facing[1], fzz = z + facing[2];
        if (getBlock(fxx, fyy, fzz) === AIR) {
          const c2 = chunks.get(ckey(fxx >> 4, fzz >> 4));
          c2.data[bidx(fxx & 15, fyy, fzz & 15)] = bl;
          touched.add(ckey(fxx >> 4, fzz >> 4));
        }
      }
      extendedPistons.delete(k);
    }
  }
  for (const k of touched) { const [a, b] = k.split(',').map(Number); rebuildChunk(a, b); }
}

// finalize the dirt-family list after every block is registered
for (const k in BLOCKS) {
  const nm = BLOCKS[k].name;
  if (nm === 'Clay' || nm === 'Mud' || nm === 'Farmland' || (nm.includes('Dirt') && nm !== 'Dirt Path')) DIRT_FAMILY.add(+k);
}

const atlas = buildAtlas();

function tileUV(ti) {
  const col = ti % ACROSS, row = (ti / ACROSS) | 0;
  const su = 1 / ACROSS, sv = 1 / ROWS;
  const iu = 0.5 / ATLAS_PX, iv = 0.5 / (ROWS * T);
  return {
    u0: col * su + iu, u1: (col + 1) * su - iu,
    v1: 1 - row * sv - iv, v0: 1 - (row + 1) * sv + iv,
  };
}

/* ---------------- world storage ---------------- */
const chunks = new Map();
const ckey = (cx, cz) => cx + ',' + cz;
const bidx = (lx, y, lz) => ((lx << 4) + lz) * WORLD_H + y;

function ensureData(cx, cz) {
  const k = ckey(cx, cz);
  let c = chunks.get(k);
  if (c) return c;
  c = { data: generateChunkData(cx, cz), solid: null, water: null, glow: null, meshed: false };
  chunks.set(k, c);
  return c;
}

function getBlock(wx, wy, wz) {
  if (wy < 0) return BEDROCK;
  if (wy >= WORLD_H) return AIR;
  const cx = wx >> 4, cz = wz >> 4;
  const c = chunks.get(ckey(cx, cz));
  if (!c) return AIR;
  return c.data[bidx(wx & 15, wy, wz & 15)];
}

/* ---------------- world generation ---------------- */
function caveAt(x, y, z) {
  const a = valueNoise3(x * 0.055, y * 0.09, z * 0.055);
  if (a > 0.76) return true;
  const b = valueNoise3(x * 0.045 + 77, y * 0.07 + 77, z * 0.045 + 77);
  return Math.abs(a - 0.5) < 0.05 && Math.abs(b - 0.5) < 0.05;
}
function oreAt(x, y, z, h) {
  const v = hash3(x + 11, y + 29, z + 47);
  if (v >= 0.026) return AIR;
  if (valueNoise3(x * 0.31, y * 0.31, z * 0.31) < 0.6) return AIR;
  if (v < 0.0028 && y < 13) return ORE_DIAMOND;
  if (v < 0.008 && y < 18) return ORE_GOLD;
  if (v < 0.017 && y < 30) return ORE_IRON;
  if (v < 0.026 && y < h - 3) return ORE_COAL;
  return AIR;
}

/* ---------------- villages ---------------- */
const VILLAGE_REGION = 192; // one potential village per 12×12 chunks
const knownVillages = new Map(); // "x,z" -> { x, z, y, populated }
function villageAtRegion(rx, rz) {
  if (hashT(rx, rz, 777) >= 0.22) return null;
  const cx = Math.round(rx * VILLAGE_REGION + VILLAGE_REGION / 2 + (hashT(rx, rz, 778) - 0.5) * 100);
  const cz = Math.round(rz * VILLAGE_REGION + VILLAGE_REGION / 2 + (hashT(rx, rz, 779) - 0.5) * 100);
  if (biomeAt(cx, cz) !== 'plains') return null;
  const y = heightAt(cx, cz);
  if (y <= SEA + 1 || y > 40) return null;
  return { x: cx, z: cz, y };
}
function villagesNearChunk(cx, cz) {
  const out = [];
  const rx = Math.floor(cx * CHUNK / VILLAGE_REGION), rz = Math.floor(cz * CHUNK / VILLAGE_REGION);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const v = villageAtRegion(rx + dx, rz + dz);
      if (v) out.push(v);
    }
  return out;
}
// stamp a whole village; only the parts inside this chunk are written
function stampVillage(v, put) {
  const vx = v.x, vz = v.z, vy = v.y;
  // flatten the village ground (grass at one level, clear trees, fill dips)
  for (let dx = -22; dx <= 22; dx++)
    for (let dz = -22; dz <= 22; dz++) {
      put(vx + dx, vy, vz + dz, GRASS, false);
      for (let dy = 1; dy <= 8; dy++) put(vx + dx, vy + dy, vz + dz, AIR, false);
      for (let dy = 1; dy <= 4; dy++) put(vx + dx, vy - dy, vz + dz, DIRT, true);
    }
  // streets: 3-wide dirt paths in a cross from the well
  for (let w = -1; w <= 1; w++)
    for (let d = 2; d <= 17; d++) {
      put(vx + w, vy, vz - d, DIRT, false);
      put(vx + w, vy, vz + d, DIRT, false);
      put(vx - d, vy, vz + w, DIRT, false);
      put(vx + d, vy, vz + w, DIRT, false);
    }
  // the classic well: 2×2 water in a cobble frame with corner pillars + roof
  for (let dx = -1; dx <= 2; dx++)
    for (let dz = -1; dz <= 2; dz++)
      put(vx + dx, vy, vz + dz, (dx === -1 || dx === 2 || dz === -1 || dz === 2) ? COBBLE : WATER, false);
  for (const [px, pz] of [[-1, -1], [2, -1], [-1, 2], [2, 2]])
    for (let dy = 1; dy <= 2; dy++) put(vx + px, vy + dy, vz + pz, COBBLE, false);
  for (let dx = -1; dx <= 2; dx++)
    for (let dz = -1; dz <= 2; dz++) put(vx + dx, vy + 3, vz + dz, COBBLE, false);
  // farms: farmland rows with a water channel, wheat growing
  const stampFarm = (fx, fz) => {
    for (let dx = 0; dx < 7; dx++)
      for (let dz = 0; dz < 5; dz++) {
        if (dz === 2) { put(fx + dx, vy, fz + dz, WATER, false); continue; }
        put(fx + dx, vy, fz + dz, FARMLAND, false);
        put(fx + dx, vy + 1, fz + dz, WHEAT_CROP, false);
      }
  };
  stampFarm(vx - 16, vz - 14);
  stampFarm(vx + 9, vz + 9);
  // houses with doors facing the well
  stampHouse(v, put, vx - 4, vz - 21, 2);
  stampHouse(v, put, vx - 3, vz + 17, 0);
  stampHouse(v, put, vx + 19, vz - 3, 3);
  stampHouse(v, put, vx - 20, vz - 1, 1);
  stampHouse(v, put, vx - 19, vz + 13, 1);
  stampHouse(v, put, vx + 16, vz + 13, 0);
  // lamp posts at the street ends and near the well (built last so houses don't clear them)
  for (const [lx, lz] of [[-2, -18], [2, 18], [-18, 2], [18, -2], [-3, 2], [3, -2]]) {
    put(vx + lx, vy + 1, vz + lz, LOG, false);
    put(vx + lx, vy + 2, vz + lz, LOG, false);
    put(vx + lx, vy + 3, vz + lz, TORCH, false);
  }
}

// small house: cobble base, plank walls, log corners, glass windows,
// wooden door, bed + torch inside, flat plank roof. dir = which side the door faces
function stampHouse(v, put, hx, hz, dir) {
  const vy = v.y;
  const W = 6, D = 5;
  const rot = (u, vv) => {
    if (dir === 0) return [u, vv];
    if (dir === 1) return [D - 1 - vv, u];
    if (dir === 2) return [W - 1 - u, D - 1 - vv];
    return [vv, W - 1 - u];
  };
  const putL = (u, vv, dy, b, onlyAir) => {
    const [ox, oz] = rot(u, vv);
    put(hx + ox, vy + dy, hz + oz, b, onlyAir);
  };
  // floor, roof, clear space, dirt fill under
  for (let u = 0; u < W; u++)
    for (let vv = 0; vv < D; vv++) {
      putL(u, vv, 0, PLANKS, false);
      for (let dy = 1; dy <= 3; dy++) putL(u, vv, dy, AIR, false);
      for (let dy = 1; dy <= 3; dy++) putL(u, vv, -dy, DIRT, true);
    }
  // walls: cobble bottom row, planks above, log corners
  for (let dy = 1; dy <= 3; dy++) {
    for (let u = 0; u < W; u++) { putL(u, 0, dy, dy === 1 ? COBBLE : PLANKS, false); putL(u, D - 1, dy, dy === 1 ? COBBLE : PLANKS, false); }
    for (let vv = 0; vv < D; vv++) { putL(0, vv, dy, dy === 1 ? COBBLE : PLANKS, false); putL(W - 1, vv, dy, dy === 1 ? COBBLE : PLANKS, false); }
    for (const [u, vv] of [[0, 0], [W - 1, 0], [0, D - 1], [W - 1, D - 1]]) putL(u, vv, dy, LOG, false);
  }
  // door (front center) + windows (front sides, side walls)
  putL(2, 0, 1, DOOR_LOWER, false);
  putL(2, 0, 2, DOOR_UPPER, false);
  putL(1, 0, 2, GLASS, false);
  putL(4, 0, 2, GLASS, false);
  putL(0, 2, 2, GLASS, false);
  putL(5, 2, 2, GLASS, false);
  // bed + torch inside
  putL(W - 2, D - 2, 1, BED, false);
  putL(1, D - 2, 1, TORCH, false);
  // flat plank roof with overhang
  for (let u = -1; u <= W; u++)
    for (let vv = -1; vv <= D; vv++) putL(u, vv, 4, PLANKS, false);
}

/* ---------------- floating sky islands ---------------- */
const ISLAND_REGION = 128; // one potential island per 8×8 chunks
function islandAtRegion(rx, rz) {
  if (hashT(rx, rz, 999) >= 0.3) return null;
  const cx = Math.round(rx * ISLAND_REGION + ISLAND_REGION / 2 + (hashT(rx, rz, 998) - 0.5) * 80);
  const cz = Math.round(rz * ISLAND_REGION + ISLAND_REGION / 2 + (hashT(rx, rz, 997) - 0.5) * 80);
  if (heightAt(cx, cz) > 45) return null; // stay in the open sky
  return {
    x: cx, z: cz,
    y: 47 + Math.floor(hashT(rx, rz, 996) * 8),
    r: 4 + Math.floor(hashT(rx, rz, 995) * 4),
    waterfall: hashT(rx, rz, 994) < 0.45,
  };
}
function islandsNearChunk(cx, cz) {
  const out = [];
  const rx = Math.floor(cx * CHUNK / ISLAND_REGION), rz = Math.floor(cz * CHUNK / ISLAND_REGION);
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      const isl = islandAtRegion(rx + dx, rz + dz);
      if (isl) out.push(isl);
    }
  return out;
}
function stampIsland(isl, put) {
  const ix = isl.x, iz = isl.z, iy = isl.y, r = isl.r;
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > r) continue;
      const top = Math.round((r - d) * 0.7);
      const bot = Math.round((r - d) * 0.55 + 1);
      for (let dy = -bot; dy <= top; dy++) {
        let b = STONE;
        if (dy === top) b = GRASS;
        else if (dy >= top - 1) b = DIRT;
        put(ix + dx, iy + dy, iz + dz, b, false);
      }
      // vines dangle from the underside
      if (d > r * 0.55 && hashT(ix + dx, iz + dz, 60) < 0.3) {
        const vl = 1 + Math.floor(hashT(ix + dx, iz + dz, 61) * 3);
        for (let dy = 1; dy <= vl; dy++) put(ix + dx, iy - bot - dy, iz + dz, VINE, true);
      }
    }
  // a small oak on top
  const top0 = Math.round(r * 0.7);
  if (r >= 5) {
    for (let dy = 1; dy <= 3; dy++) put(ix, iy + top0 + dy, iz, LOG, false);
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dy = 3; dy <= 4; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy - 3) > 3.6) continue;
          if (dx === 0 && dz === 0 && dy === 3) continue;
          put(ix + dx, iy + top0 + dy, iz + dz, LEAVES, true);
        }
  }
  // a waterfall pouring off the rim (skipped above villages)
  if (isl.waterfall) {
    const wx = ix + r, wz = iz;
    let nearVillage = false;
    const rx = Math.floor(wx / VILLAGE_REGION), rz = Math.floor(wz / VILLAGE_REGION);
    for (let dx2 = -1; dx2 <= 1; dx2++)
      for (let dz2 = -1; dz2 <= 1; dz2++) {
        const v = villageAtRegion(rx + dx2, rz + dz2);
        if (v && Math.hypot(v.x - wx, v.z - wz) < 25) nearVillage = true;
      }
    if (!nearVillage) {
      const ground = heightAt(wx, wz);
      for (let y = iy - 1; y >= Math.max(ground + 1, iy - 28); y--) put(wx, y, wz, WATER, false);
    }
  }
}

function generateChunkData(cx, cz) {
  const data = new Uint8Array(CHUNK * CHUNK * WORLD_H);
  const bx0 = cx * CHUNK, bz0 = cz * CHUNK;

  for (let lx = 0; lx < CHUNK; lx++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      const wx = bx0 + lx, wz = bz0 + lz;
      const h = heightAt(wx, wz);
      const biome = biomeAt(wx, wz);
      const desert = biome === 'desert';
      const alpine = biome === 'mountain';
      const snowy = biome === 'snow' || (alpine && h > 52);
      const beach = h <= SEA + 1;

      for (let y = 0; y <= h; y++) {
        let b;
        if (y === 0) b = BEDROCK;
        else if (y === h) b = beach ? SAND : desert ? SAND : snowy ? SNOW : alpine ? (h > 52 ? SNOW : STONE) : GRASS;
        else if (y >= h - 3) b = beach ? SAND : desert ? SAND : alpine && h > 44 ? STONE : snowy ? SNOW : DIRT;
        else if (desert && y >= h - 7) b = SANDSTONE;
        else b = STONE;
        if (b === STONE) {
          const ore = oreAt(wx, y, wz, h);
          if (ore !== AIR) b = ore;
          else if (y < 9 && hash3(wx + 5, y, wz + 9) < 0.05 &&
                   valueNoise3(wx * 0.3, y * 0.3, wz * 0.3) > 0.6) b = OBSIDIAN;
        }

        if (b !== BEDROCK && h > SEA + 1 && y > 2 && caveAt(wx, y, wz)) b = AIR;
        data[bidx(lx, y, lz)] = b;
      }
      // glowstone sprinkled on cave walls (deep only)
      for (let y = 3; y < 22; y++) {
        if (data[bidx(lx, y, lz)] !== STONE) continue;
        const below = y > 0 ? data[bidx(lx, y - 1, lz)] : STONE;
        const above = y < WORLD_H - 1 ? data[bidx(lx, y + 1, lz)] : STONE;
        if ((below === AIR || above === AIR) && hash3(wx, y + 71, wz) < 0.03) {
          data[bidx(lx, y, lz)] = GLOWSTONE;
        }
      }
      for (let y = h + 1; y <= SEA; y++) data[bidx(lx, y, lz)] = WATER;
      // freeze the water surface in snowy biomes
      if (biome === 'snow' && h < SEA && data[bidx(lx, SEA, lz)] === WATER) data[bidx(lx, SEA, lz)] = ICE;
      if (h <= SEA + 1 && hashT(wx, wz, 31) < 0.18) data[bidx(lx, h, lz)] = GRAVEL;
    }
  }

  const put = (wx, wy, wz, b, onlyAir) => {
    const lx = wx - bx0, lz = wz - bz0;
    if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || wy < 1 || wy >= WORLD_H) return;
    const i = bidx(lx, wy, lz);
    if (onlyAir && data[i] !== AIR) return;
    data[i] = b;
  };
  for (let tx = -3; tx < CHUNK + 3; tx++) {
    for (let tz = -3; tz < CHUNK + 3; tz++) {
      const wx = bx0 + tx, wz = bz0 + tz;
      const ti = treeInfoAt(wx, wz);
      if (!ti) continue;
      const base = heightAt(wx, wz) + 1;
      if (ti.type === 'spruce') {
        // conical spruce: narrow tip, wide skirt
        const LG = blockByName('Spruce Log'), LV = blockByName('Spruce Leaves');
        for (let i = 0; i < ti.th; i++) put(wx, base + i, wz, LG, false);
        const top = base + ti.th;
        put(wx, top, wz, LV, false);
        for (let dy = 0; dy < 4; dy++) {
          const r2 = dy < 2 ? 1 : 2;
          for (let dx = -r2; dx <= r2; dx++)
            for (let dz = -r2; dz <= r2; dz++) {
              if (dx === 0 && dz === 0 && dy < 4) continue;
              if (Math.abs(dx) === r2 && Math.abs(dz) === r2) continue;
              put(wx + dx, top - 1 - dy, wz + dz, LV, true);
            }
        }
      } else if (ti.type === 'cherry') {
        // round pink sakura canopy
        const LG = blockByName('Cherry Log'), LV = blockByName('Cherry Leaves');
        for (let i = 0; i < ti.th; i++) put(wx, base + i, wz, LG, false);
        const top = base + ti.th;
        for (let dx = -3; dx <= 3; dx++)
          for (let dz = -3; dz <= 3; dz++)
            for (let dy = -1; dy <= 2; dy++) {
              const d2 = dx * dx + dz * dz + (dy - 1) * (dy - 1) * 1.4;
              if (d2 > 8.5) continue;
              if (hashT(wx + dx, wz + dz, dy + 40) < 0.12 && d2 > 3) continue;
              if (dx === 0 && dz === 0 && dy <= 0) continue;
              put(wx + dx, top + dy, wz + dz, LV, true);
            }
      } else {
        // oak / birch blob
        const birch = ti.type === 'birch';
        const logB = birch ? BIRCH_LOG : LOG;
        const leafB = birch ? BIRCH_LEAVES : LEAVES;
        for (let i = 0; i < ti.th; i++) put(wx, base + i, wz, logB, false);
        for (let dy = ti.th - 2; dy <= ti.th + 1; dy++) {
          const r = dy >= ti.th ? 1 : 2;
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (dx === 0 && dz === 0 && dy < ti.th) continue;
              const corner = Math.abs(dx) === r && Math.abs(dz) === r;
              if (corner && (dy === ti.th + 1 || hashT(wx + dx, wz + dz, dy) < 0.5)) continue;
              put(wx + dx, base + dy, wz + dz, leafB, true);
            }
          }
        }
      }
    }
  }
  for (let lx = 0; lx < CHUNK; lx++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      const wx = bx0 + lx, wz = bz0 + lz;
      if (biomeAt(wx, wz) !== 'desert') continue;
      const h = heightAt(wx, wz);
      if (h <= SEA + 1) continue;
      if (hashT(wx, wz, 21) >= 0.006) continue;
      const ch = 1 + Math.floor(hashT(wx, wz, 22) * 3);
      for (let i = 1; i <= ch; i++) {
        if (data[bidx(lx, h + i, lz)] === AIR) data[bidx(lx, h + i, lz)] = CACTUS;
      }
    }
  }
  // flowers, petals & bushes on the surface
  for (let lx = 0; lx < CHUNK; lx++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      const wx = bx0 + lx, wz = bz0 + lz;
      const biome = biomeAt(wx, wz);
      const h = heightAt(wx, wz);
      if (h <= SEA + 1 || h + 1 >= WORLD_H) continue;
      const top = data[bidx(lx, h, lz)];
      if (data[bidx(lx, h + 1, lz)] !== AIR) continue;
      if (biome === 'desert') {
        // dead bushes in the sand
        if (top === SAND && hashT(wx, wz, 35) < 0.004) data[bidx(lx, h + 1, lz)] = DEAD_BUSH;
        continue;
      }
      if (top !== GRASS) continue;
      const r = hashT(wx, wz, 5);
      if (biome === 'sakura') {
        // pink petals dust the ground under the sakura
        if (r < 0.07) data[bidx(lx, h + 1, lz)] = PINK_PETALS;
        else if (r < 0.11) data[bidx(lx, h + 1, lz)] = TALLGRASS;
        else if (r < 0.122) data[bidx(lx, h + 1, lz)] = FLOWER_RED;
      } else {
        const chance = biome === 'snow' ? 0.04 : 0.14;
        if (r < chance) data[bidx(lx, h + 1, lz)] = TALLGRASS;
        else if (r < chance + 0.012) data[bidx(lx, h + 1, lz)] = FLOWER_RED;
        else if (r < chance + 0.024) data[bidx(lx, h + 1, lz)] = FLOWER_YELLOW;
      }
    }
  }
  // villages (houses, well, paths) — registered so villagers can spawn later
  for (const v of villagesNearChunk(cx, cz)) {
    stampVillage(v, put);
    knownVillages.set(v.x + ',' + v.z, { x: v.x, z: v.z, y: v.y, populated: false });
  }
  // floating sky islands with trees, hanging vines and waterfalls
  for (const isl of islandsNearChunk(cx, cz)) stampIsland(isl, put);
  return data;
}

/* ---------------- chunk meshing ---------------- */
const FACES = [
  { dir: [ 1, 0, 0], axis: 0, shade: 0.65, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], axis: 0, shade: 0.65, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [ 0, 1, 0], axis: 1, shade: 1.00, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [ 0,-1, 0], axis: 1, shade: 0.50, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [ 0, 0, 1], axis: 2, shade: 0.82, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [ 0, 0,-1], axis: 2, shade: 0.82, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [0.42, 0.62, 0.82, 1.0];

function tileFor(block, face) {
  const t = BLOCKS[block].tiles;
  if (typeof t === 'number') return t;
  if (face.dir[1] === 1) return t.top;
  if (face.dir[1] === -1) return t.bottom;
  return t.side;
}
function calcAO(face, wx, wy, wz, corner) {
  const t1 = (face.axis + 1) % 3, t2 = (face.axis + 2) % 3;
  const d1 = corner[t1] === 1 ? 1 : -1, d2 = corner[t2] === 1 ? 1 : -1;
  const p = [wx + face.dir[0], wy + face.dir[1], wz + face.dir[2]];
  const s1p = p.slice(); s1p[t1] += d1;
  const s2p = p.slice(); s2p[t2] += d2;
  const cp = p.slice();  cp[t1] += d1;  cp[t2] += d2;
  const s1 = occludes(getBlock(s1p[0], s1p[1], s1p[2])) ? 1 : 0;
  const s2 = occludes(getBlock(s2p[0], s2p[1], s2p[2])) ? 1 : 0;
  const cc = occludes(getBlock(cp[0], cp[1], cp[2])) ? 1 : 0;
  return (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
}

function buildChunkMesh(cx, cz) {
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) ensureData(cx + dx, cz + dz);

  const data = chunks.get(ckey(cx, cz)).data;
  const bx0 = cx * CHUNK, bz0 = cz * CHUNK;
  const S = { pos: [], uv: [], col: [], idx: [] };   // solid
  const W = { pos: [], uv: [], col: [], idx: [] };   // water
  const G = { pos: [], uv: [], col: [], idx: [] };   // glow (never dimmed at night)

  for (let lx = 0; lx < CHUNK; lx++) {
    for (let lz = 0; lz < CHUNK; lz++) {
      const colBase = ((lx << 4) + lz) * WORLD_H;
      for (let y = 0; y < WORLD_H; y++) {
        const b = data[colBase + y];
        if (b === AIR) continue;
        const wx = bx0 + lx, wz = bz0 + lz;
        const glow = BLOCKS[b].glow;
        const buf = glow ? G : S;
        if (b === REDSTONE_WIRE || b === REPEATER) {
          pushWire(S, wx, y, wz, poweredWires.has(wx + ',' + y + ',' + wz));
        } else if (b === VINE) {
          pushCross(S, wx, y, wz, BLOCKS[b].tiles);
        } else if (ARM_IDS.has(b)) {
          pushArmPanel(S, wx, y, wz, blockFacing.get(b) || [0, 0, -1]);
        } else if (PLATE_IDS.includes(b)) {
          pushWire(S, wx, y, wz, false); // flat plate on the ground
        } else if (isPlant(b)) {
          pushCross(buf, wx, y, wz, BLOCKS[b].tiles);
        } else if (b === BED) {
          pushBed(buf, wx, y, wz);
        } else if (b >= DOOR_LOWER && b <= DOOR_UPPER_OPEN) {
          pushDoor(buf, wx, y, wz, b === DOOR_LOWER_OPEN || b === DOOR_UPPER_OPEN);
        } else if (b === WATER) {
          for (const f of FACES) {
            const nb = getBlock(wx + f.dir[0], y + f.dir[1], wz + f.dir[2]);
            if (!(nb === AIR || isPlant(nb))) continue;
            pushFace(W, wx, y, wz, f, tileFor(b, f), true);
          }
        } else {
          for (const f of FACES) {
            const nb = getBlock(wx + f.dir[0], y + f.dir[1], wz + f.dir[2]);
            if (b === GLASS && nb === GLASS) continue;  // merge glass panes
            if (occludes(nb)) continue;
            pushFace(buf, wx, y, wz, f, tileFor(b, f), false);
          }
        }
      }
    }
  }

  const c = chunks.get(ckey(cx, cz));
  disposeChunkMeshes(c);
  c.solid = makeMesh(S, solidMat);
  c.water = makeMesh(W, waterMat);
  c.glow = makeMesh(G, glowMat);
  c.meshed = true;
}

function pushFace(A, wx, y, wz, f, ti, isWater) {
  const base = A.pos.length / 3;
  const r = tileUV(ti);
  const ao = [3, 3, 3, 3];
  for (let i = 0; i < 4; i++) {
    const c = f.corners[i];
    let py = y + c[1];
    if (isWater && c[1] === 1) py -= 0.12;
    A.pos.push(wx + c[0], py, wz + c[2]);
    A.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
    let br = f.shade;
    if (!isWater) {
      ao[i] = calcAO(f, wx, y, wz, c);
      br *= AO_CURVE[ao[i]];
    }
    A.col.push(br, br, br);
  }
  if (ao[0] + ao[2] >= ao[1] + ao[3]) {
    A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    A.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  }
}
// thin piston-arm panel at the leading edge of the cell
function pushArmPanel(A, wx, y, wz, f) {
  const r = tileUV(BLOCKS[LEVER_OFF].tiles); // reuse neutral stone-ish tone
  const t = 0.3;
  let quad;
  if (f[0] === 1) quad = [[1 - t, 0, 0], [1 - t, 0, 1], [1 - t, 1, 1], [1 - t, 1, 0]];
  else if (f[0] === -1) quad = [[t, 0, 0], [t, 0, 1], [t, 1, 1], [t, 1, 0]];
  else if (f[2] === 1) quad = [[0, 0, 1 - t], [1, 0, 1 - t], [1, 1, 1 - t], [0, 1, 1 - t]];
  else quad = [[0, 0, t], [1, 0, t], [1, 1, t], [0, 1, t]];
  const base = A.pos.length / 3;
  for (let i = 0; i < 4; i++) {
    A.pos.push(wx + quad[i][0], y + quad[i][1], wz + quad[i][2]);
    A.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
    A.col.push(0.9, 0.9, 0.9);
  }
  A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  A.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

// flat redstone dust quad on the ground; brightness follows the signal
function pushWire(A, wx, y, wz, lit) {
  const r = tileUV(BLOCKS[REDSTONE_WIRE].tiles);
  const br = lit ? 1 : 0.4;
  const base = A.pos.length / 3;
  const q = [[0, 0.04, 1], [1, 0.04, 1], [1, 0.04, 0], [0, 0.04, 0]];
  for (let i = 0; i < 4; i++) {
    A.pos.push(wx + q[i][0], y + q[i][1], wz + q[i][2]);
    A.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
    A.col.push(br, br, br);
  }
  A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  A.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

// half-height slab for the bed
function pushBed(A, wx, y, wz) {
  const H = 0.5;
  const rt = tileUV(62), rs = tileUV(63);
  // top
  let base = A.pos.length / 3;
  const topC = [[0, H, 1], [1, H, 1], [1, H, 0], [0, H, 0]];
  for (let i = 0; i < 4; i++) {
    A.pos.push(wx + topC[i][0], y + topC[i][1], wz + topC[i][2]);
    A.uv.push(rt.u0 + (rt.u1 - rt.u0) * UVC[i][0], rt.v0 + (rt.v1 - rt.v0) * UVC[i][1]);
    A.col.push(1, 1, 1);
  }
  A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  // four sides
  const sides = [
    [[0, 0, 1], [1, 0, 1], [1, H, 1], [0, H, 1]],
    [[1, 0, 0], [0, 0, 0], [0, H, 0], [1, H, 0]],
    [[1, 0, 1], [1, 0, 0], [1, H, 0], [1, H, 1]],
    [[0, 0, 0], [0, 0, 1], [0, H, 1], [0, H, 0]],
  ];
  for (const q of sides) {
    base = A.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      A.pos.push(wx + q[i][0], y + q[i][1], wz + q[i][2]);
      A.uv.push(rs.u0 + (rs.u1 - rs.u0) * UVC[i][0], rs.v0 + (rs.v1 - rs.v0) * UVC[i][1]);
      A.col.push(0.8, 0.8, 0.8);
    }
    A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

// thin swinging panel for the wooden door (closed = against -z, open = against -x)
function pushDoor(A, wx, y, wz, open) {
  const r = tileUV(75);
  const th = 0.16;
  const quad = open
    ? [[th, 0, 0], [th, 0, 1], [th, 1, 1], [th, 1, 0]]
    : [[0, 0, th], [1, 0, th], [1, 1, th], [0, 1, th]];
  const base = A.pos.length / 3;
  for (let i = 0; i < 4; i++) {
    A.pos.push(wx + quad[i][0], y + quad[i][1], wz + quad[i][2]);
    A.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
    A.col.push(0.9, 0.9, 0.9);
  }
  A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  A.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); // both sides
}

function pushCross(A, wx, y, wz, ti) {  const r = tileUV(ti);
  const quads = [
    [[0, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 0]],
    [[0, 0, 1], [1, 0, 0], [1, 1, 0], [0, 1, 1]],
  ];
  for (const q of quads) {
    const base = A.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      A.pos.push(wx + q[i][0], y + q[i][1], wz + q[i][2]);
      A.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
      A.col.push(0.95, 0.95, 0.95);
    }
    A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    A.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}
function makeMesh(A, mat) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
}
function disposeChunkMeshes(c) {
  for (const key of ['solid', 'water', 'glow']) {
    if (c[key]) { scene.remove(c[key]); c[key].geometry.dispose(); c[key] = null; }
  }
}
function rebuildChunk(cx, cz) {
  const c = chunks.get(ckey(cx, cz));
  if (!c || !c.meshed) return;
  buildChunkMesh(cx, cz);
}
function setBlock(wx, wy, wz, b) {
  if (wy < 1 || wy >= WORLD_H) return;
  const cx = wx >> 4, cz = wz >> 4, lx = wx & 15, lz = wz & 15;
  const c = chunks.get(ckey(cx, cz));
  if (!c) return;
  c.data[bidx(lx, wy, lz)] = b;
  rebuildChunk(cx, cz);
  if (lx === 0)  rebuildChunk(cx - 1, cz);
  if (lx === 15) rebuildChunk(cx + 1, cz);
  if (lz === 0)  rebuildChunk(cx, cz - 1);
  if (lz === 15) rebuildChunk(cx, cz + 1);
  if (lx === 0 && lz === 0)   rebuildChunk(cx - 1, cz - 1);
  if (lx === 0 && lz === 15)  rebuildChunk(cx - 1, cz + 1);
  if (lx === 15 && lz === 0)  rebuildChunk(cx + 1, cz - 1);
  if (lx === 15 && lz === 15) rebuildChunk(cx + 1, cz + 1);
}

/* ---------------- three.js setup ---------------- */
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const SKY_DAY = new THREE.Color(0x9fc7ee), SKY_NIGHT = new THREE.Color(0x0a0f22);
scene.background = SKY_DAY.clone();
scene.fog = new THREE.Fog(SKY_DAY.clone(), 30, RDIST * CHUNK - 4);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 700);
camera.rotation.order = 'YXZ';
scene.add(camera);

const solidMat = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, alphaTest: 0.5 });
const waterMat = new THREE.MeshBasicMaterial({
  map: atlas.tex, vertexColors: true, transparent: true, opacity: 0.72,
  depthWrite: false, side: THREE.DoubleSide,
});
const glowMat = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, alphaTest: 0.5 });

let skyMat;
(function makeSky() {
  const g = new THREE.SphereGeometry(500, 24, 12);
  const posA = g.attributes.position, colors = [];
  const top = new THREE.Color(0x3a76d2), horizon = new THREE.Color(0xbdd9f0),
        below = new THREE.Color(0x6d86a8);
  for (let i = 0; i < posA.count; i++) {
    const t = THREE.MathUtils.clamp(posA.getY(i) / 500, -1, 1);
    const c = t >= 0
      ? horizon.clone().lerp(top, Math.pow(t, 0.55))
      : horizon.clone().lerp(below, Math.min(1, -t * 3));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false,
  });
  const sky = new THREE.Mesh(g, skyMat);
  sky.renderOrder = -3;
  scene.add(sky);
})();

const stars = (function makeStars() {
  const pts = [];
  for (let i = 0; i < 350; i++) {
    const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.2 - 0.1, Math.random() * 2 - 1);
    if (v.lengthSq() < 0.05) continue;
    v.normalize().multiplyScalar(470);
    pts.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.PointsMaterial({
    color: 0xffffff, size: 2, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false,
  });
  const p = new THREE.Points(g, m);
  p.renderOrder = -2;
  scene.add(p);
  return p;
})();

const sunDir = new THREE.Vector3(0, 1, 0.3).normalize();
const sun = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 34),
  new THREE.MeshBasicMaterial({ color: 0xfff3c0, fog: false, transparent: true, opacity: 1, depthWrite: false })
);
sun.renderOrder = -1;
scene.add(sun);
const moon = new THREE.Mesh(
  new THREE.PlaneGeometry(22, 22),
  new THREE.MeshBasicMaterial({ color: 0xd8dee8, fog: false, transparent: true, opacity: 0, depthWrite: false })
);
moon.renderOrder = -1;
scene.add(moon);

const cloudMat = new THREE.MeshBasicMaterial({
  color: 0xffffff, transparent: true, opacity: 0.85, fog: false, depthWrite: false,
});
const clouds = [];
(function makeClouds() {
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(10 + hashT(i, 1, 3) * 16, 1.6, 6 + hashT(i, 2, 3) * 10), cloudMat);
    m.position.set((hashT(i, 3, 3) - 0.5) * 500, 76 + hashT(i, 4, 3) * 8, (hashT(i, 5, 3) - 0.5) * 500);
    scene.add(m);
    clouds.push(m);
  }
})();

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65 })
);
highlight.visible = false;
scene.add(highlight);

// mining crack overlay (5 stages, like Minecraft's breaking animation)
const crackTexs = [];
const crackMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1.008, 1.008, 1.008),
  new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
);
crackMesh.visible = false;
scene.add(crackMesh);
(function makeCracks() {
  for (let s = 0; s < 5; s++) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    const lines = 3 + s * 3;
    for (let i = 0; i < lines; i++) {
      let x = 8 + ((hashT(i, s, 1) - 0.5) * 6) | 0;
      let y = 8 + ((hashT(i, s, 2) - 0.5) * 6) | 0;
      const dx = (hashT(i, s, 3) - 0.5) * 3, dy = (hashT(i, s, 4) - 0.5) * 3;
      for (let step = 0; step < 5 + s * 2; step++) {
        g.fillStyle = 'rgba(10,10,10,0.55)';
        g.fillRect(x & 15, y & 15, 1, 1);
        x += dx; y += dy;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    crackTexs.push(t);
  }
})();

/* ---------------- particles ---------------- */
const particles = [];
(function makeParticles() {
  const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.visible = false;
    scene.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
  }
})();
let particleCursor = 0;
function spawnBurst(x, y, z, color) {
  for (let i = 0; i < 10; i++) {
    const p = particles[particleCursor++ % particles.length];
    p.mesh.visible = true;
    p.mesh.material.color.setHex(color).multiplyScalar(0.6 + Math.random() * 0.5);
    p.mesh.position.set(x + 0.15 + Math.random() * 0.7, y + 0.15 + Math.random() * 0.7, z + 0.15 + Math.random() * 0.7);
    p.mesh.scale.setScalar(1);
    p.vel.set((Math.random() - 0.5) * 4.5, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 4.5);
    p.life = 0.55 + Math.random() * 0.3;
  }
}
function bigBurst(x, y, z, color, count) {
  for (let i = 0; i < count; i++) {
    const p = particles[particleCursor++ % particles.length];
    p.mesh.visible = true;
    p.mesh.material.color.setHex(color).multiplyScalar(0.7 + Math.random() * 0.6);
    p.mesh.position.set(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, z + (Math.random() - 0.5) * 2);
    p.mesh.scale.setScalar(1.6);
    p.vel.set((Math.random() - 0.5) * 10, Math.random() * 9, (Math.random() - 0.5) * 10);
    p.life = 0.8 + Math.random() * 0.5;
  }
}
function updateParticles(dt) {
  for (const p of particles) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.mesh.visible = false; continue; }
    p.vel.y -= 20 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.8));
  }
}

/* ---------------- audio ---------------- */
let actx = null, noiseBuf = null;
function audio() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const len = actx.sampleRate * 0.6;
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return actx;
}
function sfx(type) {
  if (type === 'pop') {
    try {
      const a = audio();
      if (a.state === 'suspended') a.resume();
      const t = a.currentTime;
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(500, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.08);
      gn.gain.setValueAtTime(0.15, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.12);
    } catch (e) {}
    return;
  }  try {
    const a = audio();
    if (a.state === 'suspended') a.resume();
    const t = a.currentTime;
    if (type === 'break' || type === 'place') {
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(type === 'break' ? 1400 : 700, t);
      f.frequency.exponentialRampToValueAtTime(150, t + 0.12);
      const gn = a.createGain();
      gn.gain.setValueAtTime(type === 'break' ? 0.35 : 0.3, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + (type === 'break' ? 0.16 : 0.1));
      src.connect(f).connect(gn).connect(a.destination);
      src.start(t); src.stop(t + 0.2);
    } else if (type === 'boom') {
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(60, t + 0.7);
      const gn = a.createGain();
      gn.gain.setValueAtTime(0.8, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      src.connect(f).connect(gn).connect(a.destination);
      src.start(t); src.stop(t + 0.85);
      const o = a.createOscillator(), gn2 = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
      gn2.gain.setValueAtTime(0.5, t);
      gn2.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(gn2).connect(a.destination);
      o.start(t); o.stop(t + 0.6);
    } else if (type === 'fuse') {
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const f = a.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(3000, t);
      const gn = a.createGain();
      gn.gain.setValueAtTime(0.12, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      src.connect(f).connect(gn).connect(a.destination);
      src.start(t); src.stop(t + 0.3);
    } else if (type === 'pick') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(600, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.07);
      gn.gain.setValueAtTime(0.15, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.1);
    } else if (type === 'hurt') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(80, t + 0.18);
      gn.gain.setValueAtTime(0.2, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.22);
    } else if (type === 'step') {
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(400 + Math.random() * 150, t);
      const gn = a.createGain();
      gn.gain.setValueAtTime(0.07, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      src.connect(f).connect(gn).connect(a.destination);
      src.start(t); src.stop(t + 0.1);
    } else if (type === 'thud') {
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(250, t);
      const gn = a.createGain();
      gn.gain.setValueAtTime(0.25, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(f).connect(gn).connect(a.destination);
      src.start(t); src.stop(t + 0.15);
    } else if (type === 'bow') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(900, t);
      o.frequency.exponentialRampToValueAtTime(300, t + 0.08);
      gn.gain.setValueAtTime(0.08, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.12);
    } else if (type === 'door') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(170, t);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.12);
      gn.gain.setValueAtTime(0.12, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.17);
    } else if (type === 'moo') {
      const o = a.createOscillator(), gn = a.createGain(), f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(300, t);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(165, t);
      o.frequency.exponentialRampToValueAtTime(105, t + 0.45);
      gn.gain.setValueAtTime(0.16, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(f).connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.55);
    } else if (type === 'cluck') {
      for (let k = 0; k < 2; k++) {
        const o = a.createOscillator(), gn = a.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(620 + k * 180, t + k * 0.12);
        o.frequency.exponentialRampToValueAtTime(880 + k * 200, t + k * 0.12 + 0.06);
        gn.gain.setValueAtTime(0.1, t + k * 0.12);
        gn.gain.exponentialRampToValueAtTime(0.001, t + k * 0.12 + 0.08);
        o.connect(gn).connect(a.destination);
        o.start(t + k * 0.12); o.stop(t + k * 0.12 + 0.1);
      }
    } else if (type === 'villager') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(95, t);
      o.frequency.setValueAtTime(85, t + 0.1);
      o.frequency.setValueAtTime(95, t + 0.2);
      gn.gain.setValueAtTime(0.09, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.32);
    } else if (type === 'eat') {
      for (let k = 0; k < 2; k++) {
        const src = a.createBufferSource();
        src.buffer = noiseBuf;
        const f = a.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(700 + k * 250, t + k * 0.14);
        const gn = a.createGain();
        gn.gain.setValueAtTime(0.18, t + k * 0.14);
        gn.gain.exponentialRampToValueAtTime(0.001, t + k * 0.14 + 0.09);
        src.connect(f).connect(gn).connect(a.destination);
        src.start(t + k * 0.14); src.stop(t + k * 0.14 + 0.1);
      }
    } else if (type === 'oink') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(310, t);
      o.frequency.exponentialRampToValueAtTime(190, t + 0.09);
      gn.gain.setValueAtTime(0.14, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.14);
    } else if (type === 'baa') {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(420, t);
      o.frequency.setValueAtTime(360, t + 0.08);
      o.frequency.setValueAtTime(420, t + 0.16);
      gn.gain.setValueAtTime(0.12, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.32);
    } else if (type === 'groan') {
      const o = a.createOscillator(), gn = a.createGain(), f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(400, t);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(65, t + 0.45);
      gn.gain.setValueAtTime(0.13, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(f).connect(gn).connect(a.destination);
      o.start(t); o.stop(t + 0.55);
    }
  } catch (e) { /* audio unavailable */ }
}

/* ---------------- weather: rain ---------------- */
let raining = false, weatherTimer = 50 + Math.random() * 60;
let rainGainNode = null, rainSrcNode = null, rainLines = null, coveredTimer = 0, rainCovered = false;
const RAIN_DROPS = 140;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_DROPS * 6);
const rainDrops = [];
for (let i = 0; i < RAIN_DROPS; i++) rainDrops.push({ x: 0, y: -100, z: 0 });
(function initRain() {
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0x9db8d8, transparent: true, opacity: 0.45, fog: false });
  rainLines = new THREE.LineSegments(rainGeo, mat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);
})();
function startRainSound() {
  try {
    const a = audio();
    if (a.state === 'suspended') a.resume();
    if (rainSrcNode) return;
    rainSrcNode = a.createBufferSource();
    rainSrcNode.buffer = noiseBuf;
    rainSrcNode.loop = true;
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, a.currentTime);
    rainGainNode = a.createGain();
    rainGainNode.gain.setValueAtTime(0.0001, a.currentTime);
    rainGainNode.gain.exponentialRampToValueAtTime(0.06, a.currentTime + 1.5);
    rainSrcNode.connect(f).connect(rainGainNode).connect(a.destination);
    rainSrcNode.start();
  } catch (e) {}
}
function stopRainSound() {
  try {
    if (!rainGainNode) return;
    rainGainNode.gain.exponentialRampToValueAtTime(0.0001, audio().currentTime + 1);
    const src = rainSrcNode;
    setTimeout(() => { try { src.stop(); } catch (e) {} }, 1200);
    rainSrcNode = null;
  } catch (e) {}
}
function updateWeather(dt) {
  if (started && !dead) {
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      raining = !raining;
      weatherTimer = raining ? 35 + Math.random() * 55 : 80 + Math.random() * 100;
      showToast(raining ? 'It starts to rain...' : 'The rain stopped');
      if (raining) startRainSound(); else stopRainSound();
    }
  }
  if (!started || !raining) { if (rainLines) rainLines.visible = false; return; }
  // hidden under a roof (solid blocks above the head)
  coveredTimer -= dt;
  if (coveredTimer <= 0) {
    coveredTimer = 0.5;
    rainCovered = false;
    const hx = Math.floor(player.pos.x), hz = Math.floor(player.pos.z);
    for (let y = Math.floor(player.pos.y) + 2; y <= Math.floor(player.pos.y) + 7; y++) {
      if (isSolid(getBlock(hx, y, hz))) { rainCovered = true; break; }
    }
  }
  rainLines.visible = !rainCovered;
  if (rainCovered) return;
  for (let i = 0; i < RAIN_DROPS; i++) {
    const d = rainDrops[i];
    d.y -= 26 * dt;
    if (d.y < player.pos.y - 10) {
      d.x = player.pos.x + (Math.random() - 0.5) * 30;
      d.z = player.pos.z + (Math.random() - 0.5) * 30;
      d.y = player.pos.y + 10 + Math.random() * 8;
    }
    const o = i * 6;
    rainPos[o] = d.x; rainPos[o + 1] = d.y; rainPos[o + 2] = d.z;
    rainPos[o + 3] = d.x; rainPos[o + 4] = d.y + 0.5; rainPos[o + 5] = d.z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

/* ---------------- ambient music (calm, like the trailer) ---------------- */
let musicOn = true, musicTimer = 4;
const MUSIC_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
function playAmbientNote() {
  try {
    const a = audio();
    if (a.state === 'suspended') a.resume();
    const t = a.currentTime + 0.05;
    const f = MUSIC_SCALE[(Math.random() * MUSIC_SCALE.length) | 0];
    const play = (freq, when, dur) => {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      gn.gain.setValueAtTime(0.0001, when);
      gn.gain.exponentialRampToValueAtTime(0.04, when + 0.08);
      gn.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(gn).connect(a.destination);
      o.start(when); o.stop(when + dur + 0.05);
    };
    play(f, t, 1.8);
    if (Math.random() < 0.35) play(f * 1.5, t + 0.15, 1.4); // fifth harmony
  } catch (e) {}
}

/* ---------------- player ---------------- */
const EYE = 1.62, PH = 1.8, PW = 0.3;
const player = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(),
  onGround: false, flying: false, inWater: false, eyeInWater: false,
  bobPhase: 0, spawn: new THREE.Vector3(),
};
let sprintHeld = false, lastWTap = 0;
let fallPeak = 0, wasAirborne = false, air = 10, drownAcc = 0, regenAcc = 0, prevStep = 0;
let hunger = 20, starveAcc = 0, lastHungerShown = -1;
// armor: null | {id, name, points (0-20), reduction}
let armor = null;

const ARMORS = {
  iron_chestplate: { name: 'Iron Armor', points: 6, reduction: 0.3 },
  diamond_chestplate: { name: 'Diamond Armor', points: 8, reduction: 0.5 },
};
const armorEl = document.getElementById('armor');
function buildArmorBar() {
  armorEl.innerHTML = '';
  for (let i = 0; i < MAX_HP / 2; i++) {
    const s = document.createElement('span');
    s.textContent = '🛡';
    armorEl.appendChild(s);
  }
}
function updateArmorBar() {
  const pts = armor ? ARMORS[armor].points : 0;
  const full = Math.ceil(pts / 2);
  [...armorEl.children].forEach((el, i) => el.classList.toggle('empty', i >= full));
  armorEl.style.display = armor ? 'flex' : 'none';
}
function equipArmor(st) {
  const id = st.id;
  if (!ARMORS[id]) return false;
  const old = armor;
  armor = id;
  updateArmorBar();
  if (MODE !== 'creative') {
    st.count--;
    if (st.count <= 0) inv[selected] = null;
    if (old) addItem(old, 1); // swap out the old chestplate
    renderHotbar(); updateHand();
  }
  showToast('Equipped ' + ARMORS[id].name + ' (−' + Math.round(ARMORS[id].reduction * 100) + '% damage)');
  sfx('pick');
  swing = 1;
  return true;
}

const hungerEl = document.getElementById('hunger');
function buildHunger() {
  hungerEl.innerHTML = '';
  for (let i = 0; i < MAX_HP / 2; i++) {
    const s = document.createElement('span');
    s.textContent = '🍗';
    hungerEl.appendChild(s);
  }
}
function updateHunger() {
  const hi = Math.round(hunger);
  if (hi === lastHungerShown) return;
  lastHungerShown = hi;
  const full = Math.ceil(hi / 2);
  [...hungerEl.children].forEach((el, i) => el.classList.toggle('empty', i >= full));
}
function eatFood(st) {
  const def = ITEMS[st.id];
  if (!def || !def.food) return false;
  if (hunger >= MAX_HP - 0.5) { showToast('You are not hungry'); return true; }
  if (MODE !== 'creative') {
    st.count--;
    if (st.count <= 0) inv[selected] = null;
    renderHotbar(); updateHand();
  }
  hunger = Math.min(MAX_HP, hunger + def.food);
  updateHunger();
  sfx('eat');
  showToast('Mmm — ' + def.name);
  swing = 1;
  return true;
}

function findSpawn() {
  let sx = 8, sz = 8;
  for (let i = 0; i < 60; i++) {
    if (heightAt(sx, sz) > SEA + 1) break;
    sx += 8;
  }
  player.spawn.set(sx + 0.5, heightAt(sx, sz) + 1.05, sz + 0.5);
  player.pos.copy(player.spawn);
}

function playerBoxHits(px, py, pz) {
  const minX = Math.floor(px - PW), maxX = Math.floor(px + PW);
  const minY = Math.floor(py), maxY = Math.floor(py + PH);
  const minZ = Math.floor(pz - PW), maxZ = Math.floor(pz + PW);
  const hits = [];
  for (let bx = minX; bx <= maxX; bx++)
    for (let by = minY; by <= maxY; by++)
      for (let bz = minZ; bz <= maxZ; bz++)
        if (isSolid(getBlock(bx, by, bz))) hits.push([bx, by, bz]);
  return hits;
}

function hasSupport() {
  const by = Math.floor(player.pos.y - 0.06);
  for (let bx = Math.floor(player.pos.x - PW); bx <= Math.floor(player.pos.x + PW); bx++)
    for (let bz = Math.floor(player.pos.z - PW); bz <= Math.floor(player.pos.z + PW); bz++)
      if (isSolid(getBlock(bx, by, bz))) return true;
  return false;
}

function moveAxis(axis, delta) {
  if (delta === 0) return;
  const p = player.pos;
  p[axis] += delta;
  const hits = playerBoxHits(p.x, p.y, p.z);
  if (!hits.length) return;
  if (axis === 'y') {
    if (delta < 0) {
      let top = -Infinity;
      for (const h of hits) top = Math.max(top, h[1] + 1);
      p.y = top + 0.001;
      player.onGround = true;
    } else {
      let bot = Infinity;
      for (const h of hits) bot = Math.min(bot, h[1]);
      p.y = bot - PH - 0.001;
    }
    player.vel.y = 0;
  } else if (axis === 'x') {
    if (delta > 0) { let m = Infinity; for (const h of hits) m = Math.min(m, h[0]); p.x = m - PW - 0.001; }
    else { let m = -Infinity; for (const h of hits) m = Math.max(m, h[0] + 1); p.x = m + PW + 0.001; }
    player.vel.x = 0;
  } else {
    if (delta > 0) { let m = Infinity; for (const h of hits) m = Math.min(m, h[2]); p.z = m - PW - 0.001; }
    else { let m = -Infinity; for (const h of hits) m = Math.max(m, h[2] + 1); p.z = m + PW + 0.001; }
    player.vel.z = 0;
  }
}

function updatePlayer(dt) {
  const pc = chunks.get(ckey(player.pos.x >> 4, player.pos.z >> 4));
  if (!pc) return;

  const feet = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.4), Math.floor(player.pos.z));
  const eyeB = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + EYE), Math.floor(player.pos.z));
  player.inWater = feet === WATER;
  player.eyeInWater = eyeB === WATER;

  let ix = 0, iz = 0;
  if (keys['KeyW']) iz -= 1;
  if (keys['KeyS']) iz += 1;
  if (keys['KeyA']) ix -= 1;
  if (keys['KeyD']) ix += 1;
  const moving = ix !== 0 || iz !== 0;
  const yaw = camera.rotation.y;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let tx = (ix * cos - iz * sin), tz = (ix * sin + iz * cos);
  if (moving) { const l = Math.hypot(tx, tz); tx /= l; tz /= l; }

  // Shift = sneak (not while flying, where Shift descends); Ctrl or double-tapped W = sprint
  const sneaking = !player.flying && (keys['ShiftLeft'] || keys['ShiftRight']);
  const sprint = !sneaking && (keys['ControlLeft'] || keys['ControlRight'] || sprintHeld) &&
    (MODE === 'creative' || hunger > 6);
  let speed = player.flying ? (keys['ShiftLeft'] || keys['ShiftRight'] ? 9 : (sprint ? 22 : 11))
    : sneaking ? 1.4 : sprint ? 7.0 : 4.4;
  if (player.inWater && !player.flying) speed *= 0.55;

  const accel = (player.onGround || player.flying || player.inWater) ? 11 : 3.5;
  const k = Math.min(1, accel * dt);
  player.vel.x += (tx * speed - player.vel.x) * k;
  player.vel.z += (tz * speed - player.vel.z) * k;

  if (player.flying) {
    const vt = keys['Space'] ? 9 : (sprint ? -9 : 0);
    player.vel.y += (vt - player.vel.y) * Math.min(1, 12 * dt);
  } else if (player.inWater) {
    player.vel.y -= 10 * dt;
    if (keys['Space']) player.vel.y += 26 * dt;
    player.vel.y = THREE.MathUtils.clamp(player.vel.y, -2.6, 3.2);
  } else {
    player.vel.y -= 27 * dt;
    if (keys['Space'] && player.onGround) { player.vel.y = 8.7; player.onGround = false; }
    player.vel.y = Math.max(player.vel.y, -50);
  }

  player.onGround = false;
  moveAxis('y', player.vel.y * dt);
  // sneak edge-protection: don't walk off blocks while sneaking
  const prevX = player.pos.x, prevZ = player.pos.z;
  moveAxis('x', player.vel.x * dt);
  if (sneaking && player.onGround && !hasSupport()) { player.pos.x = prevX; player.vel.x = 0; }
  moveAxis('z', player.vel.z * dt);
  if (sneaking && player.onGround && !hasSupport()) { player.pos.z = prevZ; player.vel.z = 0; }

  if (player.onGround || player.inWater || player.flying) {
    if (wasAirborne && player.onGround && !player.inWater && MODE !== 'creative') {
      const fallDist = fallPeak - player.pos.y;
      const dmg = Math.floor(fallDist - 3.2);
      if (dmg > 0) damage(dmg, 'fell from a high place');
      else if (fallDist > 1.2) sfx('thud');
    }
    fallPeak = player.pos.y;
    wasAirborne = false;
  } else {
    fallPeak = Math.max(fallPeak, player.pos.y);
    wasAirborne = true;
  }

  if (player.eyeInWater && MODE !== 'creative') {
    air -= dt;
    if (air <= 0) {
      drownAcc += dt;
      if (drownAcc >= 1) { drownAcc = 0; damage(1, 'drowned'); }
    }
  } else { air = 10; drownAcc = 0; }

  // --- hunger: drains with activity; regen requires food; starvation hurts ---
  if (MODE !== 'creative' && !dead) {
    const drain = moving ? (sprint ? 0.10 : 0.03) : 0.008;
    hunger = Math.max(0, hunger - drain * dt);
    if (hunger >= 18 && hp > 0 && hp < MAX_HP && player.onGround) {
      regenAcc += dt;
      if (regenAcc >= 4) { regenAcc = 0; hp = Math.min(MAX_HP, hp + 1); hunger = Math.max(0, hunger - 0.6); updateHearts(); }
    } else regenAcc = 0;
    if (hunger <= 0) {
      starveAcc += dt;
      if (starveAcc >= 4) {
        starveAcc = 0;
        if (hp > 1) damage(1, 'starved to death');
      }
    }
    updateHunger();
  }

  if (playerBoxHits(player.pos.x, player.pos.y, player.pos.z).length) {
    for (let i = 0; i < 40; i++) {
      player.pos.y += 1;
      if (!playerBoxHits(player.pos.x, player.pos.y, player.pos.z).length) break;
    }
  }

  if (player.pos.y < -12) {
    if (MODE === 'creative') { player.pos.copy(player.spawn); player.vel.set(0, 0, 0); fallPeak = player.pos.y; }
    else damage(MAX_HP, 'fell out of the world');
  }

  if (moving && player.onGround) player.bobPhase += dt * speed * 1.7;
  playerMovedDist = Math.hypot(player.vel.x, player.vel.z) * dt; // for sculk sensors
  const bob = moving && player.onGround ? Math.sin(player.bobPhase * 2) * 0.045 : 0;
  const eyeH = sneaking ? 1.45 : EYE;
  camera.position.set(player.pos.x, player.pos.y + eyeH + bob, player.pos.z);
  const stepIdx = Math.floor(player.bobPhase / Math.PI);
  if (moving && player.onGround && stepIdx !== prevStep && stepIdx > 0) sfx('step');
  prevStep = stepIdx;

  const targetFov = (sprint && moving && !player.flying) ? 80 : 72;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, 8 * dt);
    camera.updateProjectionMatrix();
  }
}

/* ---------------- health ---------------- */
const heartsEl = document.getElementById('hearts');
const statsEl = document.getElementById('stats');
const damageOverlay = document.getElementById('damage-overlay');
function buildHearts() {
  heartsEl.innerHTML = '';
  for (let i = 0; i < MAX_HP / 2; i++) {
    const s = document.createElement('span');
    s.textContent = '❤';
    heartsEl.appendChild(s);
  }
}
function updateHearts() {
  const full = Math.ceil(hp / 2);
  [...heartsEl.children].forEach((el, i) => el.classList.toggle('empty', i >= full));
}
let flashTimer = 0;
function damage(n, cause) {
  if (MODE === 'creative' || dead || n <= 0) return;
  if (armor) n = Math.max(1, Math.round(n * (1 - ARMORS[armor].reduction)));
  hp = Math.max(0, hp - n);
  updateHearts();
  sfx('hurt');
  damageOverlay.style.opacity = 1;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { damageOverlay.style.opacity = 0; }, 120);
  if (hp <= 0) die(cause);
}
function die(cause) {
  dead = true;
  if (invOpen) closeInv();
  document.exitPointerLock();
  document.getElementById('death-cause').textContent =
    cause ? ('You ' + cause) : 'Better luck next time!';
  syncScreens();
}

/* ---------------- raycast ---------------- */
function raycast(maxDist) {
  const o = camera.position;
  const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const stepX = d.x > 0 ? 1 : -1, stepY = d.y > 0 ? 1 : -1, stepZ = d.z > 0 ? 1 : -1;
  const tDx = Math.abs(1 / d.x), tDy = Math.abs(1 / d.y), tDz = Math.abs(1 / d.z);
  let tMx = tDx * (d.x > 0 ? (x + 1 - o.x) : (o.x - x));
  let tMy = tDy * (d.y > 0 ? (y + 1 - o.y) : (o.y - y));
  let tMz = tDz * (d.z > 0 ? (z + 1 - o.z) : (o.z - z));
  let nx = 0, ny = 0, nz = 0, t = 0;
  while (t <= maxDist) {
    const b = getBlock(x, y, z);
    if (b !== AIR && b !== WATER) return { x, y, z, nx, ny, nz, block: b };
    if (tMx < tMy && tMx < tMz) { x += stepX; t = tMx; tMx += tDx; nx = -stepX; ny = 0; nz = 0; }
    else if (tMy < tMz) { y += stepY; t = tMy; tMy += tDy; nx = 0; ny = -stepY; nz = 0; }
    else { z += stepZ; t = tMz; tMz += tDz; nx = 0; ny = 0; nz = -stepZ; }
  }
  return null;
}

/* ---------------- mining / breaking / placing ---------------- */
let actionCooldown = 0;
let swing = 0;
let mineTarget = null, mineProgress = 0;

function applyEdit(x, y, z, b, broadcast) {
  setBlock(x, y, z, b);
  editLog.push([x, y, z, b]);
  if (editLog.length > 9000) editLog.splice(0, 3000);
  if (b === AIR) {
    const ab = getBlock(x, y + 1, z);
    if (isPlant(ab)) {
      setBlock(x, y + 1, z, AIR);
      editLog.push([x, y + 1, z, AIR]);
      spawnBurst(x, y + 1, z, BLOCKS[ab].color);
      if (broadcast) sendWS({ t: 'b', i: MY_ID, x, y: y + 1, z, b: AIR });
    }
    // dust wire pops off when its support is mined
    if (ab === REDSTONE_WIRE) {
      setBlock(x, y + 1, z, AIR);
      editLog.push([x, y + 1, z, AIR]);
      spawnItemDrop('redstone', x + 0.5, y + 1.3, z + 0.5, 1);
      if (broadcast) sendWS({ t: 'b', i: MY_ID, x, y: y + 1, z, b: AIR });
    }
    // hanging vines pop when the block above is removed (chain upward)
    let vy2 = y + 1;
    while (vy2 < WORLD_H - 1 && getBlock(x, vy2, z) === VINE) {
      setBlock(x, vy2, z, AIR);
      editLog.push([x, vy2, z, AIR]);
      spawnBurst(x, vy2, z, 0x3a8a3a);
      if (broadcast) sendWS({ t: 'b', i: MY_ID, x, y: vy2, z, b: AIR });
      vy2++;
    }
    // sand & gravel fall like in Minecraft
    applyGravity(x, z, y, broadcast);
  }
  // redstone edits re-run the power simulation nearby
  if (isRedstoneFamily(b) ||
      NB6.some(([dx, dy, dz]) => isRedstoneFamily(getBlock(x + dx, y + dy, z + dz)))) {
    recomputePower(x, y, z);
  }
  // observers emit a short pulse when a neighbor block changes
  for (const [dx, dy, dz] of NB6) {
    if (getBlock(x + dx, y + dy, z + dz) === OBSERVER) {
      const ok = (x + dx) + ',' + (y + dy) + ',' + (z + dz);
      activeSources.set(ok, performance.now() / 1000 + 0.6);
      recomputePower(x + dx, y + dy, z + dz);
      break;
    }
  }
  if (broadcast) sendWS({ t: 'b', i: MY_ID, x, y, z, b });
}
function applyGravity(x, z, yAir, broadcast) {
  let moved = true;
  while (moved) {
    moved = false;
    for (let y = 1; y < WORLD_H - 1; y++) {
      const ab = getBlock(x, y + 1, z);
      if (GRAVITY_BLOCKS.has(ab) && getBlock(x, y, z) === AIR) {
        setBlock(x, y, z, ab);
        setBlock(x, y + 1, z, AIR);
        editLog.push([x, y, z, ab], [x, y + 1, z, AIR]);
        if (broadcast) {
          sendWS({ t: 'b', i: MY_ID, x, y, z, b: ab });
          sendWS({ t: 'b', i: MY_ID, x, y: y + 1, z, b: AIR });
        }
        moved = true;
      }
    }
  }
}

function doBreak(hit, harvest) {
  const b = hit.block;
  // breaking one half of a door removes the whole door
  if (isDoor(b)) {
    const isLower = b === DOOR_LOWER || b === DOOR_LOWER_OPEN;
    const ly = isLower ? hit.y : hit.y - 1;
    applyEdit(hit.x, ly, hit.z, AIR, true);
    applyEdit(hit.x, ly + 1, hit.z, AIR, true);
    spawnBurst(hit.x, hit.y, hit.z, BLOCKS[b].color);
    sfx('break');
    if (harvest && MODE !== 'creative') spawnItemDrop(DOOR_LOWER, hit.x + 0.5, hit.y + 0.3, hit.z + 0.5, 1);
    return;
  }
  applyEdit(hit.x, hit.y, hit.z, AIR, true);
  spawnBurst(hit.x, hit.y, hit.z, BLOCKS[b].color);
  sfx('break');
  if (harvest && MODE !== 'creative') {
    // oak/birch leaves rarely drop an apple (food source, like Minecraft)
    if ((b === LEAVES || b === BIRCH_LEAVES) && Math.random() < 0.09) {
      spawnItemDrop('apple', hit.x + 0.5, hit.y + 0.3, hit.z + 0.5, 1);
      return;
    }
    // wheat crops drop wheat
    if (b === WHEAT_CROP) {
      spawnItemDrop('wheat', hit.x + 0.5, hit.y + 0.3, hit.z + 0.5, 1);
      return;
    }
    const d = dropFor(b) || (mineInfo(b).becomes || null);
    if (d !== null && d !== undefined) spawnItemDrop(d, hit.x + 0.5, hit.y + 0.3, hit.z + 0.5, 1);
  }
}

function attackOrMine() {
  const mh = pickMobRay(4.5);
  const bh = raycast(6);
  const bd = bh ? camera.position.distanceTo(new THREE.Vector3(bh.x + 0.5, bh.y + 0.5, bh.z + 0.5)) : Infinity;
  if (mh && mh.dist < bd) {
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    hitMob(mh.mob, d, heldSword());
    swing = 1;
    return;
  }
  if (bh && bh.block === TARGET) { // target blocks pulse when hit
    const k = bh.x + ',' + bh.y + ',' + bh.z;
    activeSources.set(k, performance.now() / 1000 + 1);
    recomputePower(bh.x, bh.y, bh.z);
    sfx('pick');
    swing = 1;
    showToast('Target hit — signal!');
    return;
  }
  if (!bh) return;
  if (bh.block === TNT) { primeTNT(bh.x, bh.y, bh.z); swing = 1; return; }
  if (MODE === 'creative') {
    if (bh.block === BEDROCK) return;
    doBreak(bh, false);
    swing = 1;
  } else {
    mineTarget = { x: bh.x, y: bh.y, z: bh.z };
    mineProgress = 0;
  }
}

function updateMining(dt) {
  const bar = document.getElementById('mine-progress');
  if (!locked || dead || !mouseL || MODE === 'creative') {
    mineProgress = 0; mineTarget = null;
    bar.style.display = 'none';
    crackMesh.visible = false;
    return;
  }
  const hit = raycast(6);
  if (!hit || hit.block === TNT) { mineTarget = null; mineProgress = 0; bar.style.display = 'none'; crackMesh.visible = false; return; }
  if (!mineTarget || mineTarget.x !== hit.x || mineTarget.y !== hit.y || mineTarget.z !== hit.z) {
    mineTarget = { x: hit.x, y: hit.y, z: hit.z };
    mineProgress = 0;
  }
  const mi = mineInfo(hit.block);
  const tier = heldTier();
  if (mi.time === Infinity) { bar.style.display = 'none'; return; }
  let t = mi.time;
  if (mi.times && tier >= 1) t = mi.times[Math.min(tier, mi.times.length) - 1];
  else if (mi.pickHelps && tier > 0) t = mi.time / 2.2;
  // shovels speed up dirt-family blocks, axes speed up wood-family blocks
  const st = getSlot(selected);
  if (st && ITEMS[st.id] && ITEMS[st.id].tool) {
    const tool = ITEMS[st.id].tool, tt = ITEMS[st.id].tier || 1;
    if (tool === 'shovel' && DIRT_FAMILY.has(hit.block)) t = mi.time / (tt + 1);
    if (tool === 'axe' && WOOD_SET.has(hit.block)) t = mi.time / (tt + 1);
  }
  mineProgress += dt / t;
  const canHarvest = tier >= (mi.tier || 0);
  bar.style.display = 'block';
  document.getElementById('mine-bar').style.width = Math.min(100, mineProgress * 100) + '%';
  crackMesh.visible = true;
  crackMesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  crackMesh.material.map = crackTexs[Math.min(4, (mineProgress * 5) | 0)];
  if (mineProgress >= 1) {
    doBreak(hit, canHarvest);
    mineProgress = 0;
    mineTarget = null;
    bar.style.display = 'none';
  }
}

function trySleep(hit) {
  if (dayLight >= 0.35) { showToast('You can only sleep at night'); return; }
  if (hostiles.some(m => m.pos.distanceTo(player.pos) < 9)) {
    showToast('You may not rest now — there are monsters nearby');
    return;
  }
  const ov = document.getElementById('sleep-overlay');
  ov.style.opacity = 1;
  showToast('Sleeping...');
  setTimeout(() => {
    worldTime = DAY_LEN * 0.03; // wake at sunrise
    updateDayNight(0);
    player.spawn.set(hit.x + 0.5, hit.y + 1.05, hit.z + 0.5); // bed sets spawn point
    ov.style.opacity = 0;
    showToast('You slept through the night — spawn point set');
  }, 1000);
}

// doors: two cell ids, right-click toggles open/closed (both halves together)
const isDoor = b => b >= DOOR_LOWER && b <= DOOR_UPPER_OPEN;
const doorClosed = b => b === DOOR_LOWER || b === DOOR_UPPER;
function toggleDoor(hit) {
  const isLower = hit.block === DOOR_LOWER || hit.block === DOOR_LOWER_OPEN;
  const ly = isLower ? hit.y : hit.y - 1;
  if (ly < 1 || ly + 1 >= WORLD_H) return;
  const closed = doorClosed(hit.block);
  const nl = closed ? DOOR_LOWER_OPEN : DOOR_LOWER;
  const nu = closed ? DOOR_UPPER_OPEN : DOOR_UPPER;
  applyEdit(hit.x, ly, hit.z, nl, true);
  applyEdit(hit.x, ly + 1, hit.z, nu, true);
  sfx('door');
  showToast(closed ? 'Door opened' : 'Door closed');
}

function toggleLever(hit) {
  const on = hit.block === LEVER_ON;
  applyEdit(hit.x, hit.y, hit.z, on ? LEVER_OFF : LEVER_ON, true);
  sfx('door');
  showToast(on ? 'Lever OFF' : 'Lever ON — power flows');
}

function tryPlace() {
  const st = getSlot(selected);
  const bh = raycast(6);
  const bd = bh ? camera.position.distanceTo(new THREE.Vector3(bh.x + 0.5, bh.y + 0.5, bh.z + 0.5)) : Infinity;
  // villagers are greeted before anything else (entity interaction first)
  const mh = pickMobRay(4);
  if (mh && mh.mob.type === 'villager' && mh.dist < bd) {
    const lines = ['Hrm.', 'Welcome, traveler!', 'Beware of creepers at night...', 'Nice weather today.', 'The well water is fresh!'];
    showToast('Villager: "' + lines[(Math.random() * lines.length) | 0] + '"');
    sfx('villager');
    swing = 1;
    return;
  }
  const hit = bh;
  if (!hit) {
    // no block in reach: eating food still works
    if (st && ITEMS[st.id] && ITEMS[st.id].food) eatFood(st);
    else if (st) showToast('Too far away to place');
    return;
  }
  // right-clicking functional blocks uses them (like Minecraft)
  if (hit.block === WORKBENCH) {
    openInv(); setInvTab('craft');
    showToast(nearWorkbench() ? 'Workbench ✓ — craft away!' : 'Workbench');
    return;
  }
  if (hit.block === FURNACE) {
    openInv(); setInvTab('furnace');
    return;
  }
  if (hit.block === BED) { trySleep(hit); return; }
  if (isDoor(hit.block)) { toggleDoor(hit); return; }
  // hoe tills the dirt/grass block it hits
  if (st && ITEMS[st.id] && ITEMS[st.id].tool === 'hoe') {
    if ((hit.block === DIRT || hit.block === GRASS) && getBlock(hit.x, hit.y + 1, hit.z) === AIR) {
      applyEdit(hit.x, hit.y, hit.z, FARMLAND, true);
      sfx('place');
      swing = 1;
      return;
    }
    showToast('Hoe tills dirt & grass');
    return;
  }
  if (hit.block === LEVER_OFF || hit.block === LEVER_ON) { toggleLever(hit); return; }
  if (BUTTON_IDS.includes(hit.block)) { // press → 1 second of power
    const k = hit.x + ',' + hit.y + ',' + hit.z;
    activeSources.set(k, performance.now() / 1000 + 1);
    sfx('door');
    recomputePower(hit.x, hit.y, hit.z);
    showToast('Click!');
    swing = 1;
    return;
  }
  if (hit.block === NOTE_BLOCK) { playAmbientNote(); sfx('pick'); swing = 1; return; }
  if (hit.block === TRAPPED_CHEST) {
    const k = hit.x + ',' + hit.y + ',' + hit.z;
    activeSources.set(k, performance.now() / 1000 + 1.5);
    recomputePower(hit.x, hit.y, hit.z);
    showToast('Trapped chest opened! (signal sent)');
    sfx('door');
    swing = 1;
    return;
  }
  // food & armor in hand: eat / equip instead of placing
  if (st && ITEMS[st.id] && ITEMS[st.id].food) { eatFood(st); return; }
  if (st && ARMORS[st.id]) { equipArmor(st); return; }
  if (hit.block === TNT) { primeTNT(hit.x, hit.y, hit.z); swing = 1; return; }
  if (!st) { showToast('Nothing selected — press E for inventory'); return; }
  if (isPlant(hit.block)) {
    placeAt(hit.x, hit.y, hit.z, st);
    return;
  }
  placeAt(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz, st);
}
function placeAt(px, py, pz, st) {
  const target = getBlock(px, py, pz);
  const p = player.pos;
  const b = st.id;
  // vines need something above them to hang from
  if (b === VINE) {
    const above = getBlock(px, py + 1, pz);
    if (!isSolid(above) && above !== VINE) { showToast('Vines need a ceiling to hang from'); return false; }
    if (target !== AIR) return false;
    applyEdit(px, py, pz, VINE, true);
    sfx('place');
    swing = 1;
    if (MODE !== 'creative') {
      st.count--;
      if (st.count <= 0) inv[selected] = null;
      renderHotbar(); updateHand();
    }
    return true;
  }
  // spawn eggs: right-click the ground to spawn the mob
  if (typeof b === 'string' && SPAWN_EGGS[b]) {
    if (target !== AIR) return false;
    spawnMob(SPAWN_EGGS[b], px + 0.5, py + 0.05, pz + 0.5);
    sfx('pop');
    swing = 1;
    if (MODE !== 'creative') {
      st.count--;
      if (st.count <= 0) inv[selected] = null;
      renderHotbar(); updateHand();
    }
    return true;
  }
  // redstone dust places a wire (needs solid ground under it)
  if (b === 'redstone') {
    if (target !== AIR && target !== WATER) return false;
    if (!isSolid(getBlock(px, py - 1, pz))) { showToast('Dust needs solid ground'); return false; }
    const overlap = px + 1 > p.x - PW && px < p.x + PW &&
                    py + 1 > p.y && py < p.y + PH &&
                    pz + 1 > p.z - PW && pz < p.z + PW;
    if (overlap) return false;
    applyEdit(px, py, pz, REDSTONE_WIRE, true);
    sfx('place');
    swing = 1;
    if (MODE !== 'creative') {
      st.count--;
      if (st.count <= 0) inv[selected] = null;
      renderHotbar(); updateHand();
    }
    return true;
  }
  // doors occupy two cells (needs solid ground + free space above)
  if (b === DOOR_LOWER) {
    if (target !== AIR) return false;
    if (getBlock(px, py + 1, pz) !== AIR) return false;
    if (!isSolid(getBlock(px, py - 1, pz))) { showToast('Doors need solid ground'); return false; }
    const overlap = px + 1 > p.x - PW && px < p.x + PW &&
                    py + 1 > p.y && py < p.y + PH &&
                    pz + 1 > p.z - PW && pz < p.z + PW;
    if (overlap) return false;
    applyEdit(px, py, pz, DOOR_LOWER, true);
    applyEdit(px, py + 1, pz, DOOR_UPPER, true);
    sfx('place');
    swing = 1;
    if (MODE !== 'creative') {
      st.count--;
      if (st.count <= 0) inv[selected] = null;
      renderHotbar(); updateHand();
    }
    return true;
  }
  if (target !== AIR && target !== WATER) return false;
  const overlap = px + 1 > p.x - PW && px < p.x + PW &&
                  py + 1 > p.y && py < p.y + PH &&
                  pz + 1 > p.z - PW && pz < p.z + PW;
  if (overlap) return false;
  if (typeof b !== 'number') return false;
  if (isPlant(b) && !isSolid(getBlock(px, py - 1, pz))) return false;
  applyEdit(px, py, pz, b, true);
  sfx('place');
  swing = 1;
  if (MODE !== 'creative') {
    st.count--;
    if (st.count <= 0) inv[selected] = null;
    renderHotbar();
    updateHand();
  }
  return true;
}
function pickBlock() {
  const hit = raycast(6);
  if (!hit) return;
  const pid = isDoor(hit.block) ? DOOR_LOWER : hit.block;
  if (MODE === 'creative') {
    creativeHotbar[selected] = { id: pid, count: Infinity };
    renderHotbar(); updateHand();
    showToast(itemName(pid));
    sfx('pick');
  } else {
    for (let i = 0; i < 36; i++) {
      if (inv[i] && inv[i].id === pid) {
        if (i < HB_LEN) selected = i;
        else { const tmp = inv[selected]; inv[selected] = inv[i]; inv[i] = tmp; }
        renderHotbar(); updateHand();
        showToast(itemName(pid));
        sfx('pick');
        return;
      }
    }
    showToast('You don\'t have ' + itemName(pid));
  }
}
function selectSlot(i) {
  selected = ((i % HB_LEN) + HB_LEN) % HB_LEN;
  renderHotbar();
  const st = getSlot(selected);
  showToast(st ? itemName(st.id) : '(empty slot)');
  updateHand();
}

/* ---------------- TNT ---------------- */
const tnts = [];
let tntGeoCache = null;
function primeTNT(x, y, z) {
  applyEdit(x, y, z, AIR, true);
  if (!tntGeoCache) tntGeoCache = blockGeometry(TNT);
  const mesh = new THREE.Mesh(tntGeoCache, solidMat);
  mesh.scale.setScalar(0.98);
  mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
  scene.add(mesh);
  tnts.push({ mesh, fuse: 1.8, x: x + 0.5, y: y + 0.5, z: z + 0.5 });
  sfx('fuse');
  showToast('TNT primed — run!');
}
function explode(cx, cy, cz, broadcast) {
  const R = 3.2;
  const touched = new Set();
  const chain = [];
  for (let dx = -4; dx <= 4; dx++)
    for (let dy = -4; dy <= 4; dy++)
      for (let dz = -4; dz <= 4; dz++) {
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > R) continue;
        const x = Math.round(cx - 0.5) + dx, y = Math.round(cy - 0.5) + dy, z = Math.round(cz - 0.5) + dz;
        if (y < 1 || y >= WORLD_H) continue;
        const b = getBlock(x, y, z);
        if (b === AIR || b === BEDROCK || b === OBSIDIAN) continue;
        const c = chunks.get(ckey(x >> 4, z >> 4));
        if (!c) continue;
        if (b === TNT) chain.push([x, y, z]);
        c.data[bidx(x & 15, y, z & 15)] = AIR;
        editLog.push([x, y, z, AIR]);
        touched.add(ckey(x >> 4, z >> 4));
        const lx = x & 15, lz = z & 15;
        if (lx === 0) touched.add(ckey((x >> 4) - 1, z >> 4));
        if (lx === 15) touched.add(ckey((x >> 4) + 1, z >> 4));
        if (lz === 0) touched.add(ckey(x >> 4, (z >> 4) - 1));
        if (lz === 15) touched.add(ckey(x >> 4, (z >> 4) + 1));
      }
  for (const k of touched) {
    const [tx, tz] = k.split(',').map(Number);
    rebuildChunk(tx, tz);
  }
  if (editLog.length > 9000) editLog.splice(0, 3000);
  bigBurst(cx, cy, cz, 0xff9a30, 22);
  bigBurst(cx, cy, cz, 0x555555, 12);
  sfx('boom');
  // damage + knockback
  const pd = Math.hypot(player.pos.x - cx, player.pos.y + 0.9 - cy, player.pos.z - cz);
  if (pd < 5) {
    const kb = new THREE.Vector3(player.pos.x - cx, 0, player.pos.z - cz).normalize();
    player.vel.x += kb.x * 9 * (1 - pd / 5);
    player.vel.z += kb.z * 9 * (1 - pd / 5);
    player.vel.y = Math.max(player.vel.y, 6 * (1 - pd / 5) + 2);
    damage(Math.ceil(8 * (1 - pd / 5)), 'were blown up by TNT');
  }
  for (const m of allMobs()) {
    const md = Math.hypot(m.pos.x - cx, m.pos.y + 0.6 - cy, m.pos.z - cz);
    if (md < 5) {
      const kb = new THREE.Vector3(m.pos.x - cx, 0, m.pos.z - cz).normalize();
      hitMob(m, kb, Math.ceil(10 * (1 - md / 5)));
    }
  }
  if (broadcast) sendWS({ t: 'boom', i: MY_ID, x: cx, y: cy, z: cz });
  recomputePower(Math.round(cx), Math.round(cy), Math.round(cz));
  // chain reactions
  for (const [x, y, z] of chain) primeTNT(x, y, z);
}
function updateTNT(dt) {
  for (let i = tnts.length - 1; i >= 0; i--) {
    const t = tnts[i];
    t.fuse -= dt;
    const blink = Math.sin(t.fuse * 25) > 0 ? 1.25 : 0.95;
    t.mesh.scale.setScalar(blink);
    if (t.fuse <= 0) {
      scene.remove(t.mesh);
      tnts.splice(i, 1);
      explode(t.x, t.y, t.z, true);
    }
  }
}
function clearTNT() {
  for (const t of tnts) scene.remove(t.mesh);
  tnts.length = 0;
}

/* ---------------- item drops ---------------- */
const drops = [];
const dropMat = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, alphaTest: 0.5 });
function spawnItemDrop(id, x, y, z, count) {
  if (drops.length > 80) return;
  let mesh;
  if (typeof id === 'number' && !isPlant(id)) {
    mesh = new THREE.Mesh(blockGeometry(id), dropMat);
    mesh.scale.setScalar(0.25);
  } else {
    const ti = iconTile(id);
    const r = tileUV(ti);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(
      [-0.2, -0.2, 0, 0.2, -0.2, 0, 0.2, 0.2, 0, -0.2, 0.2, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([
      r.u0, r.v0, r.u1, r.v0, r.u1, r.v1, r.u0, r.v1], 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
    mesh = new THREE.Mesh(g, dropMat);
  }
  mesh.position.set(x, y, z);
  scene.add(mesh);
  drops.push({ mesh, item: { id, count }, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2), age: 0 });
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    const p = d.mesh.position;
    if (d.age < 0.45) {
      d.vel.y -= 18 * dt;
      p.addScaledVector(d.vel, dt);
      if (isSolid(getBlock(Math.floor(p.x), Math.floor(p.y - 0.15), Math.floor(p.z)))) {
        p.y = Math.floor(p.y - 0.15) + 1.15;
        d.vel.set(0, 0, 0);
      }
    } else {
      const to = new THREE.Vector3(player.pos.x, player.pos.y + 0.9, player.pos.z).sub(p);
      const dist = to.length();
      if (dist < 0.8) {
        addItem(d.item.id, d.item.count);
        showToast('+' + d.item.count + ' ' + itemName(d.item.id));
        sfx('pick');
        scene.remove(d.mesh);
        drops.splice(i, 1);
        continue;
      }
      p.addScaledVector(to.normalize(), Math.min(dist, (5 + d.age * 6) * dt));
    }
    d.mesh.rotation.y += dt * 3;
    d.mesh.position.y += Math.sin(d.age * 4) * 0.003;
  }
}
function clearDrops() {
  for (const d of drops) scene.remove(d.mesh);
  drops.length = 0;
}

/* ---------------- hand ---------------- */
const handMat = new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, fog: false, alphaTest: 0.5 });
let handMesh = null;
function blockGeometry(id) {
  const S = { pos: [], uv: [], col: [], idx: [] };
  if (isPlant(id)) {
    const r = tileUV(BLOCKS[id].tiles);
    const quads = [
      [[0, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 0]],
      [[0, 0, 1], [1, 0, 0], [1, 1, 0], [0, 1, 1]],
    ];
    for (const q of quads) {
      const base = S.pos.length / 3;
      for (let i = 0; i < 4; i++) {
        S.pos.push(q[i][0] - 0.5, q[i][1] - 0.5, q[i][2] - 0.5);
        S.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
        S.col.push(0.95, 0.95, 0.95);
      }
      S.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      S.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  } else {
    for (const f of FACES) {
      const base = S.pos.length / 3;
      const r = tileUV(tileFor(id, f));
      for (let i = 0; i < 4; i++) {
        const c = f.corners[i];
        S.pos.push(c[0] - 0.5, c[1] - 0.5, c[2] - 0.5);
        S.uv.push(r.u0 + (r.u1 - r.u0) * UVC[i][0], r.v0 + (r.v1 - r.v0) * UVC[i][1]);
        S.col.push(f.shade, f.shade, f.shade);
      }
      S.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(S.col, 3));
  g.setIndex(S.idx);
  return g;
}
function itemGeometry(ti) {
  const r = tileUV(ti);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([
    r.u0, r.v0, r.u1, r.v0, r.u1, r.v1, r.u0, r.v1], 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  return g;
}
function updateHand() {
  if (handMesh) { camera.remove(handMesh); handMesh.geometry.dispose(); handMesh = null; }
  const st = getSlot(selected);
  if (!st) return;
  const isItem = typeof st.id === 'string';
  const def = isItem ? ITEMS[st.id] : null;
  if (isItem && !def) return;
  handMesh = new THREE.Mesh(isItem ? itemGeometry(def.tile) : blockGeometry(st.id), handMat);
  handMesh.scale.setScalar(isItem ? 0.42 : 0.34);
  if (isItem) handMesh.rotation.set(0, -0.7, 0.25);
  else handMesh.rotation.set(0.12, Math.PI / 5, 0);
  handMesh.position.set(0.52, -0.42, -0.85);
  camera.add(handMesh);
}
function updateHandAnim(dt) {
  if (!handMesh) return;
  swing = Math.max(0, swing - dt * 5);
  const s = Math.sin(swing * Math.PI);
  const bob = player.onGround ? Math.sin(player.bobPhase * 2) * 0.02 : 0;
  handMesh.position.set(0.52 - s * 0.12, -0.42 - s * 0.18 + bob, -0.85 + s * 0.1);
  const isItem = typeof (getSlot(selected) || {}).id === 'string';
  if (isItem) handMesh.rotation.set(-s * 0.8, -0.7, 0.25);
  else handMesh.rotation.x = 0.12 - s * 0.9;
}

/* ---------------- chunk streaming ---------------- */
function updateChunks() {
  const pcx = Math.floor(player.pos.x) >> 4;
  const pcz = Math.floor(player.pos.z) >> 4;
  let best = null, bestD = Infinity;
  for (let dx = -RDIST; dx <= RDIST; dx++) {
    for (let dz = -RDIST; dz <= RDIST; dz++) {
      const d = dx * dx + dz * dz;
      if (d > RDIST * RDIST + 1) continue;
      const c = chunks.get(ckey(pcx + dx, pcz + dz));
      if (!c || !c.meshed) { if (d < bestD) { bestD = d; best = [pcx + dx, pcz + dz]; } }
    }
  }
  if (best) buildChunkMesh(best[0], best[1]);
  for (const [k, c] of chunks) {
    if (!c.meshed) continue;
    const [cx, cz] = k.split(',').map(Number);
    if (Math.abs(cx - pcx) > RDIST + 1 || Math.abs(cz - pcz) > RDIST + 1) {
      disposeChunkMeshes(c);
      c.meshed = false;
    }
  }
}

/* =========================================================
   MOBS — passive (pig, sheep) and hostile (zombie, skeleton, spider)
   ========================================================= */
const mobs = [];
const hostiles = [];
const arrows = [];
const MOB_TYPES = {
  pig:   { body: 0xec9d9d, head: 0xec9d9d, extra: 0xd98a8a, hp: 3 },
  sheep: { body: 0xe8e6e3, head: 0xc9b8a8, extra: 0xb5b5b5, hp: 3 },
  cow:   { body: 0x6b4429, head: 0x5d3a22, extra: 0x3d2717, hp: 6 },
  chicken: { body: 0xeeeae2, head: 0xeeeae2, extra: 0xe8b23a, hp: 4 },
  villager: { hp: 10 },
  zombie:  { hp: 10 },
  skeleton: { hp: 8 },
  spider:  { hp: 8 },
  creeper: { hp: 8 },
};
let mobSpawnTimer = 0, hostileSpawnTimer = 0, mobSoundTimer = 4, plateTimer = 0;
let playerMovedDist = 0;

function makeMobMesh(type) {
  const group = new THREE.Group();
  const mats = [];
  const legs = [];
  const mat = col => { const m = new THREE.MeshBasicMaterial({ color: col }); mats.push(m); return m; };
  let arms = null;

  if (type === 'pig' || type === 'sheep') {
    const c = MOB_TYPES[type];
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.95), mat(c.body));
    body.position.set(0, 0.68, 0);
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.42), mat(c.head));
    head.position.set(0, 0.85, -0.62);
    group.add(head);
    if (type === 'pig') {
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.08), mat(c.extra));
      snout.position.set(0, 0.78, -0.86);
      group.add(snout);
    } else {
      const wool = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.7), mat(0xf5f3ef));
      wool.position.set(0, 0.74, 0.18);
      group.add(wool);
    }
    for (const [lx, lz] of [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]]) {
      const g = new THREE.BoxGeometry(0.18, 0.42, 0.18);
      g.translate(0, -0.21, 0);
      const leg = new THREE.Mesh(g, mat(c.extra));
      leg.position.set(lx, 0.42, lz);
      group.add(leg);
      legs.push(leg);
    }
  } else if (type === 'villager') {
    const mk = (w, h, d, c, ox, oy, oz, pivotY) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (pivotY !== undefined) g.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(g, mat(c));
      m.position.set(ox, pivotY !== undefined ? pivotY : oy, oz);
      group.add(m);
      return m;
    };
    // robe body
    const robe = mk(0.5, 0.95, 0.3, 0x6b4a2f, 0, 0, 0, 1.05);
    const legs = [
      mk(0.2, 0.4, 0.2, 0x4d3626, -0.12, 0, 0.42),
      mk(0.2, 0.4, 0.2, 0x4d3626, 0.12, 0, 0.42),
    ];
    // crossed arms (a single bar across the front)
    const arms = mk(0.52, 0.16, 0.18, 0x7a5636, 0, 0, 0, 1.0);
    arms.position.z = 0.18;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), mat(0xc8a06a));
    head.position.y = 1.62;
    group.add(head);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), mat(0x9a7448));
    nose.position.set(0, 1.55, -0.28);
    group.add(nose);
    // unibrow hat band
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.48), mat(0x4d3626));
    brow.position.y = 1.78;
    group.add(brow);
    return { group, mats, legs, arms: null };
  } else if (type === 'cow') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.65, 1.15), mat(0x6b4429));
    body.position.set(0, 0.85, 0);
    group.add(body);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.3, 0.5), mat(0xe8e4dc));
    patch.position.set(0.05, 0.95, 0.2);
    group.add(patch);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.4), mat(0x5d3a22));
    head.position.set(0, 1.1, -0.72);
    group.add(head);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.08), mat(0xe8e4dc));
    muzzle.position.set(0, 1.0, -0.94);
    group.add(muzzle);
    for (const hx of [-0.24, 0.24]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), mat(0xd8d2c4));
      horn.position.set(hx, 1.3, -0.66);
      group.add(horn);
    }
    for (const [lx, lz] of [[-0.24, -0.38], [0.24, -0.38], [-0.24, 0.38], [0.24, 0.38]]) {
      const g = new THREE.BoxGeometry(0.2, 0.55, 0.2);
      g.translate(0, -0.275, 0);
      const leg = new THREE.Mesh(g, mat(0x4d3320));
      leg.position.set(lx, 0.55, lz);
      group.add(leg);
      legs.push(leg);
    }
  } else if (type === 'chicken') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.55), mat(0xeeeae2));
    body.position.set(0, 0.42, 0.02);
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.24), mat(0xeeeae2));
    head.position.set(0, 0.72, -0.26);
    group.add(head);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), mat(0xe8b23a));
    beak.position.set(0, 0.7, -0.42);
    group.add(beak);
    const wattle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.06), mat(0xc43434));
    wattle.position.set(0, 0.58, -0.36);
    group.add(wattle);
    for (const wx of [-0.2, 0.2]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.42), mat(0xded9d0));
      wing.position.set(wx, 0.45, 0.05);
      group.add(wing);
    }
    for (const lx of [-0.09, 0.09]) {
      const g = new THREE.BoxGeometry(0.07, 0.26, 0.07);
      g.translate(0, -0.13, 0);
      const leg = new THREE.Mesh(g, mat(0xe8b23a));
      leg.position.set(lx, 0.26, 0.02);
      group.add(leg);
      legs.push(leg);
    }
  } else if (type === 'zombie' || type === 'skeleton') {
    const bone = type === 'skeleton';
    const SKIN = bone ? 0xdcdcdc : 0x4e7a3a;
    const SHIRT = bone ? 0xcfcfcf : 0x2f6e4f;
    const PANTS = bone ? 0xbfbfbf : 0x35354d;
    const lw = bone ? 0.14 : 0.24;
    const mk = (w, h, d, c, ox, oy, pivotY) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(g, mat(c));
      m.position.set(ox, pivotY, 0);
      group.add(m);
      return m;
    };
    legs.push(mk(lw, 0.75, lw, PANTS, -0.13, 0, 0.75));
    legs.push(mk(lw, 0.75, lw, PANTS, 0.13, 0, 0.75));
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.26), mat(SHIRT));
    body.position.y = 1.125;
    group.add(body);
    arms = [mk(lw, 0.72, lw, SKIN, -0.37, 0, 1.48), mk(lw, 0.72, lw, SKIN, 0.37, 0, 1.48)];
    if (type === 'zombie') arms.forEach(a => { a.rotation.x = -Math.PI / 2; });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(SKIN));
    head.position.y = 1.75;
    group.add(head);
  } else if (type === 'creeper') {
    const mk = (w, h, d, c, ox, oy, pivotY) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(g, mat(c));
      m.position.set(ox, pivotY, 0);
      group.add(m);
      return m;
    };
    legs.push(mk(0.22, 0.35, 0.24, 0x3a8a3a, -0.14, 0, 0.35));
    legs.push(mk(0.22, 0.35, 0.24, 0x3a8a3a, 0.14, 0, 0.35));
    legs.push(mk(0.22, 0.35, 0.24, 0x2f7a2f, -0.14, 0.25, 0.35));
    legs.push(mk(0.22, 0.35, 0.24, 0x2f7a2f, 0.14, 0.25, 0.35));
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, 0.3), mat(0x4fae4f));
    body.position.y = 0.78;
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(0x54b454));
    head.position.y = 1.45;
    group.add(head);
    // sad creeper face
    for (const [ex, ey] of [[-0.12, 1.5], [0.12, 1.5]]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), mat(0x0c1e0c));
      eye.position.set(ex, ey, -0.27);
      group.add(eye);
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.05), mat(0x0c1e0c));
    mouth.position.set(0, 1.32, -0.27);
    group.add(mouth);
  } else if (type === 'spider') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 1.1), mat(0x2c2430));
    body.position.set(0, 0.5, 0.1);
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.4), mat(0x382e3e));
    head.position.set(0, 0.5, -0.62);
    group.add(head);
    for (const ex of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.05), mat(0xff2222));
      eye.position.set(ex, 0.56, -0.84);
      group.add(eye);
    }
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.09, 0.5, 0.09);
        g.translate(0, -0.25, 0);
        const leg = new THREE.Mesh(g, mat(0x241d29));
        leg.position.set(s * 0.5, 0.55, -0.4 + i * 0.27);
        leg.rotation.z = s * 0.55;
        group.add(leg);
        legs.push(leg);
      }
    }
  }
  return { group, mats, legs, arms };
}

function spawnMob(type, x, y, z) {
  const { group, mats, legs, arms } = makeMobMesh(type);
  group.position.set(x, y, z);
  scene.add(group);
  mobs.push({
    type, group, mats, legs, arms,
    pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(),
    yaw: Math.random() * Math.PI * 2, onGround: false,
    hp: MOB_TYPES[type].hp, aiTimer: 0, mode: 'idle', speed: 0, phase: 0, flee: 0,
    attackCd: 0, kind: 'passive',
  });
}
function spawnHostile(type, x, y, z) {
  const { group, mats, legs, arms } = makeMobMesh(type);
  group.position.set(x, y, z);
  scene.add(group);
  hostiles.push({
    type, group, mats, legs, arms,
    pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(),
    yaw: 0, onGround: false, hp: MOB_TYPES[type].hp,
    phase: 0, attackCd: 1, shootCd: 2, jumpCd: 0, burn: 0, kind: 'hostile',
    fuse: null, flashT: 0,
  });
}

function allMobs() { return mobs.concat(hostiles); }

function pickMobRay(maxDist) {
  const o = camera.position;
  const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  let best = null;
  for (const m of allMobs()) {
    const c = new THREE.Vector3(m.pos.x, m.pos.y + 0.6, m.pos.z).sub(o);
    const t = c.dot(d);
    if (t < 0 || t > maxDist) continue;
    const perp = c.addScaledVector(d, -t).length();
    if (perp < 0.65 && (!best || t < best.dist)) best = { mob: m, dist: t };
  }
  return best;
}

function hitMob(m, dir, dmg) {
  m.hp -= dmg;
  m.vel.x += dir.x * 6; m.vel.z += dir.z * 6; m.vel.y = Math.max(m.vel.y, 3.5);
  const orig = m.mats.map(mm => mm.color.getHex());
  m.mats.forEach(mm => mm.color.setHex(0xff5544));
  setTimeout(() => { try { m.mats.forEach((mm, i) => mm.color.setHex(orig[i])); } catch (e) {} }, 130);
  spawnBurst(m.pos.x - 0.5, m.pos.y + 0.4, m.pos.z - 0.5,
    m.kind === 'passive' ? MOB_TYPES[m.type].body : 0x8a4a4a);
  sfx('hurt');
  if (m.hp <= 0) killMob(m);
}
function killMob(m) {
  spawnBurst(m.pos.x - 0.5, m.pos.y + 0.3, m.pos.z - 0.5,
    m.kind === 'passive' ? MOB_TYPES[m.type].body : 0x8a4a4a);
  // mob loot (like Minecraft)
  const dropLoot = (id, n) => spawnItemDrop(id, m.pos.x, m.pos.y + 0.3, m.pos.z, n);
  if (m.type === 'sheep') dropLoot(WOOL, 1 + (Math.random() < 0.5 ? 1 : 0));
  if (m.type === 'pig') dropLoot('porkchop', 1 + (Math.random() < 0.5 ? 1 : 0));
  if (m.type === 'cow') dropLoot('raw_beef', 1 + (Math.random() < 0.5 ? 1 : 0));
  if (m.type === 'chicken') {
    dropLoot('raw_chicken', 1);
    dropLoot('feather', 1 + (Math.random() < 0.6 ? 1 : 0));
  }
  if (m.type === 'zombie') dropLoot('rotten_flesh', Math.random() < 0.7 ? 1 : 0);
  if (m.type === 'skeleton') dropLoot('arrows', Math.random() < 0.6 ? 1 + (Math.random() < 0.5 ? 1 : 0) : 0);
  if (m.type === 'spider') dropLoot('string', 1 + (Math.random() < 0.5 ? 1 : 0));
  scene.remove(m.group);
  m.mats.forEach(mm => mm.dispose());
  const arr = m.kind === 'passive' ? mobs : hostiles;
  const i = arr.indexOf(m);
  if (i >= 0) arr.splice(i, 1);
  sfx('break');
}

function mobCollide(e, axis, delta, w, h) {
  if (delta === 0) return false;
  const p = e.pos;
  p[axis] += delta;
  const minX = Math.floor(p.x - w), maxX = Math.floor(p.x + w);
  const minY = Math.floor(p.y), maxY = Math.floor(p.y + h);
  const minZ = Math.floor(p.z - w), maxZ = Math.floor(p.z + w);
  let hit = false;
  for (let bx = minX; bx <= maxX && !hit; bx++)
    for (let by = minY; by <= maxY && !hit; by++)
      for (let bz = minZ; bz <= maxZ && !hit; bz++) {
        if (!isSolid(getBlock(bx, by, bz))) continue;
        hit = true;
        if (axis === 'y') {
          if (delta < 0) { p.y = by + 1 + 0.001; e.onGround = true; }
          else p.y = by - h - 0.001;
          e.vel.y = 0;
        } else if (axis === 'x') {
          p.x = delta > 0 ? bx - w - 0.001 : bx + 1 + w + 0.001;
          e.vel.x = 0;
        } else {
          p.z = delta > 0 ? bz - w - 0.001 : bz + 1 + w + 0.001;
          e.vel.z = 0;
        }
      }
  return hit;
}
function mobPhysics(e, dt, w, h) {
  const inW = getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y + 0.2), Math.floor(e.pos.z)) === WATER;
  if (inW) e.vel.y = Math.max(e.vel.y + 24 * dt, 2.2);
  else e.vel.y = Math.max(e.vel.y - 27 * dt, -40);
  // chickens flutter down slowly (like Minecraft)
  if (e.type === 'chicken') e.vel.y = Math.max(e.vel.y, -2.2);
  e.onGround = false;
  mobCollide(e, 'y', e.vel.y * dt, w, h);
  const hx = mobCollide(e, 'x', e.vel.x * dt, w, h);
  const hz = mobCollide(e, 'z', e.vel.z * dt, w, h);
  return [hx || hz, inW];
}
function mobWalkAnim(m, dt, spd) {
  m.phase += spd * dt * 2.4;
  const sw = Math.sin(m.phase) * Math.min(1, spd / 2) * 0.6;
  if (m.arms) {
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw;
    if (m.type !== 'zombie') { m.arms[0].rotation.x = -sw * 0.8; m.arms[1].rotation.x = sw * 0.8; }
  } else if (m.legs.length >= 4) {
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw;
    m.legs[2].rotation.x = -sw; m.legs[3].rotation.x = sw;
  } else {
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw;
  }
}

function updateMobs(dt) {
  mobSpawnTimer -= dt;
  if (mobSpawnTimer <= 0) {
    mobSpawnTimer = 2;
    // populate villages with residents (and re-populate if they wandered off)
    for (const v of knownVillages.values()) {
      const vd = Math.hypot(v.x - player.pos.x, v.z - player.pos.z);
      if (vd > 70) continue;
      const alive = mobs.some(m => m.type === 'villager' && m.home && m.home.x === v.x && m.home.z === v.z);
      if (!v.populated || !alive) {
        if (!alive) {
          v.populated = true;
          const n = 2 + (Math.random() * 2 | 0);
          for (let i = 0; i < n; i++) {
            const sx = v.x + (Math.random() - 0.5) * 14;
            const sz = v.z + (Math.random() - 0.5) * 14;
            const h = heightAt(Math.floor(sx), Math.floor(sz));
            if (h <= SEA) continue;
            spawnMob('villager', sx, h + 1.01, sz);
            const vm = mobs[mobs.length - 1];
            if (vm) { vm.home = { x: v.x, z: v.z }; vm.speed = 1.0; }
          }
          showToast('You hear villagers...');
        }
      }
    }
    if (mobs.length < 10) {
      const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 26;
      const wx = Math.floor(player.pos.x + Math.cos(a) * r);
      const wz = Math.floor(player.pos.z + Math.sin(a) * r);
      const h = heightAt(wx, wz);
      if (h > SEA + 1) {
        const top = getBlock(wx, h, wz);
        if ((top === GRASS || top === SNOW) && getBlock(wx, h + 1, wz) === AIR) {
          const rr = Math.random();
          spawnMob(rr < 0.3 ? 'pig' : rr < 0.55 ? 'sheep' : rr < 0.75 ? 'cow' : 'chicken', wx + 0.5, h + 1.01, wz + 0.5);
        }
      }
    }
  }

  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    if (m.pos.distanceTo(player.pos) > (m.type === 'villager' ? 90 : 70)) {
      scene.remove(m.group); m.mats.forEach(mm => mm.dispose()); mobs.splice(i, 1); continue;
    }
    if (m.flee > 0) {
      m.flee -= dt;
      const away = new THREE.Vector3(m.pos.x - player.pos.x, 0, m.pos.z - player.pos.z).normalize();
      m.vel.x += (away.x * 4.2 - m.vel.x) * Math.min(1, 8 * dt);
      m.vel.z += (away.z * 4.2 - m.vel.z) * Math.min(1, 8 * dt);
      m.yaw = Math.atan2(away.x, away.z);
    } else {
      m.aiTimer -= dt;
      if (m.aiTimer <= 0) {
        m.aiTimer = 1.5 + Math.random() * 3.5;
        if (Math.random() < 0.55) { m.mode = 'idle'; m.speed = 0; }
        else { m.mode = 'walk'; m.speed = 1.3; m.yaw = Math.random() * Math.PI * 2; }
      }
      const dx = Math.sin(m.yaw) * m.speed, dz = Math.cos(m.yaw) * m.speed;
      m.vel.x += (dx - m.vel.x) * Math.min(1, 6 * dt);
      m.vel.z += (dz - m.vel.z) * Math.min(1, 6 * dt);
      // villagers stay around their village
      if (m.type === 'villager' && m.home) {
        const hd = Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z);
        if (hd > 14) {
          const back = new THREE.Vector3(m.home.x - m.pos.x, 0, m.home.z - m.pos.z).normalize();
          m.vel.x += (back.x * 1.5 - m.vel.x) * Math.min(1, 6 * dt);
          m.vel.z += (back.z * 1.5 - m.vel.z) * Math.min(1, 6 * dt);
          m.yaw = Math.atan2(back.x, back.z);
        }
      }
    }
    const [blocked] = mobPhysics(m, dt, 0.3, 0.9);
    if (blocked && m.onGround) m.vel.y = 7.2;
    const spd = Math.hypot(m.vel.x, m.vel.z);
    mobWalkAnim(m, dt, spd);
    m.group.position.copy(m.pos);
    m.group.rotation.y = m.yaw + Math.PI;
  }
}

/* ---------------- hostile monsters ---------------- */
function updateHostiles(dt) {
  const isNight = dayLight < 0.3;
  const canSpawn = (MODE === 'survival' || MODE === 'multi') && isNight && !dead;

  if (dayLight > 0.45) {
    for (let i = hostiles.length - 1; i >= 0; i--) {
      const m = hostiles[i];
      m.burn += dt;
      if (m.burn > 0.4) {
        spawnBurst(m.pos.x - 0.5, m.pos.y + 1, m.pos.z - 0.5, 0xff8830);
        scene.remove(m.group); m.mats.forEach(mm => mm.dispose());
        hostiles.splice(i, 1);
      }
    }
  }

  hostileSpawnTimer -= dt;
  if (canSpawn && hostileSpawnTimer <= 0 && hostiles.length < 6) {
    hostileSpawnTimer = 3;
    const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 20;
    const wx = Math.floor(player.pos.x + Math.cos(a) * r);
    const wz = Math.floor(player.pos.z + Math.sin(a) * r);
    const h = heightAt(wx, wz);
    if (h > SEA + 1 && isSolid(getBlock(wx, h, wz)) && getBlock(wx, h + 1, wz) === AIR) {
      const roll = Math.random();
      spawnHostile(roll < 0.35 ? 'zombie' : roll < 0.6 ? 'spider' : roll < 0.8 ? 'skeleton' : 'creeper', wx + 0.5, h + 1.01, wz + 0.5);
      showToast('You hear something in the dark...');
    }
  }

  for (let i = hostiles.length - 1; i >= 0; i--) {
    const m = hostiles[i];
    if (m.pos.distanceTo(player.pos) > 60) {
      scene.remove(m.group); m.mats.forEach(mm => mm.dispose()); hostiles.splice(i, 1); continue;
    }
    const to = new THREE.Vector3(player.pos.x - m.pos.x, 0, player.pos.z - m.pos.z);
    const dist = to.length();
    to.normalize();
    let spd = 0;

    if (!dead) {
      if (m.type === 'zombie') {
        if (dist < 22) {
          spd = 2.3;
          m.vel.x += (to.x * spd - m.vel.x) * Math.min(1, 6 * dt);
          m.vel.z += (to.z * spd - m.vel.z) * Math.min(1, 6 * dt);
          m.yaw = Math.atan2(to.x, to.z);
          m.attackCd -= dt;
          if (dist < 1.3 && m.attackCd <= 0) {
            m.attackCd = 1.2;
            damage(2, 'were slain by a Zombie');
            player.vel.x += to.x * 5; player.vel.z += to.z * 5; player.vel.y = Math.max(player.vel.y, 3);
          }
        }
      } else if (m.type === 'spider') {
        if (dist < 18) {
          spd = 3.4;
          m.vel.x += (to.x * spd - m.vel.x) * Math.min(1, 7 * dt);
          m.vel.z += (to.z * spd - m.vel.z) * Math.min(1, 7 * dt);
          m.yaw = Math.atan2(to.x, to.z);
          m.jumpCd -= dt;
          if (dist < 3.2 && m.jumpCd <= 0 && m.onGround) {
            m.jumpCd = 1.6;
            m.vel.x = to.x * 6.5; m.vel.z = to.z * 6.5; m.vel.y = 6;
          }
          m.attackCd -= dt;
          if (dist < 1.4 && m.attackCd <= 0) {
            m.attackCd = 1;
            damage(1.5, 'were bitten by a Spider');
          }
        }
      } else if (m.type === 'creeper') {
        if (dist < 20) {
          spd = 2.1;
          m.vel.x += (to.x * spd - m.vel.x) * Math.min(1, 6 * dt);
          m.vel.z += (to.z * spd - m.vel.z) * Math.min(1, 6 * dt);
          m.yaw = Math.atan2(to.x, to.z);
        }
        // start hissing when close; run away > 5 blocks to make it give up
        if (m.fuse === null && dist < 2.9) {
          m.fuse = 1.5;
          sfx('fuse');
        }
        if (m.fuse !== null) {
          if (dist > 5.5) {
            m.fuse = null; // you escaped — defused
            m.mats.forEach(mm => mm.color.setHex(0x4fae4f));
          } else {
            m.fuse -= dt;
            m.flashT += dt;
            const flash = Math.sin(m.flashT * 22) > 0;
            m.mats.forEach(mm => mm.color.setHex(flash ? 0xeaffea : 0x4fae4f));
            if (m.fuse <= 0) {
              const px = m.pos.x, py = m.pos.y + 0.6, pz = m.pos.z;
              scene.remove(m.group); m.mats.forEach(mm => mm.dispose());
              hostiles.splice(i, 1);
              explode(px, py, pz, true);
              continue;
            }
          }
        }
      } else if (m.type === 'skeleton') {
        if (dist < 18) {
          m.yaw = Math.atan2(to.x, to.z);
          if (dist > 13) spd = 2;
          else if (dist < 7) { spd = 2; to.multiplyScalar(-1); }
          m.vel.x += (to.x * spd - m.vel.x) * Math.min(1, 6 * dt);
          m.vel.z += (to.z * spd - m.vel.z) * Math.min(1, 6 * dt);
          m.shootCd -= dt;
          if (dist < 16 && m.shootCd <= 0) {
            m.shootCd = 2.2;
            shootArrow(m);
          }
        }
      }
    }

    const [blocked] = mobPhysics(m, dt, m.type === 'spider' ? 0.45 : 0.3, m.type === 'spider' ? 0.85 : 1.75);
    if (blocked && m.onGround && spd > 0) m.vel.y = 7.5;
    const realSpd = Math.hypot(m.vel.x, m.vel.z);
    mobWalkAnim(m, dt, realSpd);
    m.group.position.copy(m.pos);
    m.group.rotation.y = m.yaw + Math.PI;
  }

  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    a.life -= dt;
    a.vel.y -= 9 * dt;
    a.mesh.position.addScaledVector(a.vel, dt);
    a.mesh.lookAt(a.mesh.position.clone().add(a.vel));
    const hitP = !a.playerOwned && new THREE.Vector3(player.pos.x, player.pos.y + 1.0, player.pos.z)
      .distanceTo(a.mesh.position) < 0.75;
    const inBlock = isSolid(getBlock(Math.floor(a.mesh.position.x), Math.floor(a.mesh.position.y), Math.floor(a.mesh.position.z)));
    if (hitP && !dead) { damage(2, 'were shot by a Skeleton'); }
    // player arrows hit mobs
    let hitMobNow = false;
    if (a.playerOwned && !inBlock) {
      for (const m of allMobs()) {
        if (new THREE.Vector3(m.pos.x, m.pos.y + 0.6, m.pos.z).distanceTo(a.mesh.position) < 0.8) {
          hitMob(m, a.vel.clone().normalize(), 5);
          hitMobNow = true;
          break;
        }
      }
    }
    if (hitP || hitMobNow || inBlock || a.life <= 0) {
      scene.remove(a.mesh); a.mesh.geometry.dispose();
      arrows.splice(i, 1);
    }
  }
}

function shootArrow(m) {
  const origin = new THREE.Vector3(m.pos.x, m.pos.y + 1.5, m.pos.z);
  const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
  const vel = target.sub(origin).normalize().multiplyScalar(15);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.07, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xd8d0c0 })
  );
  mesh.position.copy(origin);
  scene.add(mesh);
  arrows.push({ mesh, vel, life: 3 });
  sfx('bow');
}

function clearAllMobs() {
  for (const m of mobs) { scene.remove(m.group); m.mats.forEach(mm => mm.dispose()); }
  mobs.length = 0;
  for (const m of hostiles) { scene.remove(m.group); m.mats.forEach(mm => mm.dispose()); }
  hostiles.length = 0;
  for (const a of arrows) { scene.remove(a.mesh); a.mesh.geometry.dispose(); }
  arrows.length = 0;
}

/* =========================================================
   LAN MULTIPLAYER (relayed by server.rb websocket rooms)
   ========================================================= */
let ws = null, wsOpen = false;
const MY_ID = 'p' + Math.random().toString(36).slice(2, 8);
let myName = 'Steve';
let pendingSeed = null, editsApplied = false, mpReadySent = false;
let seedAskTimer = null;
const editLog = [];
const avatars = new Map();
let posSendTimer = 0;

function sendWS(obj) {
  if (ws && wsOpen) { try { ws.send(JSON.stringify(obj)); } catch (e) {} }
}
function lockPointer() {
  try { canvas.requestPointerLock(); } catch (e) {}
}

function makeNameTag(name) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Courier New';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.45)';
  const w = g.measureText(name).width + 30;
  g.fillRect(128 - w / 2, 6, w, 52);
  g.fillStyle = '#fff';
  g.fillText(name, 128, 34);
  const t = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  sp.scale.set(2.2, 0.55, 1);
  return sp;
}
function makeAvatar(name) {
  const group = new THREE.Group();
  const parts = {};
  const mat = c => new THREE.MeshBasicMaterial({ color: c });
  const box = (w, h, d, c, ox, oy, oz, pivotY) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, -h / 2, 0);
    const m = new THREE.Mesh(g, mat(c));
    m.position.set(ox, pivotY, oz);
    group.add(m);
    return m;
  };
  const SKIN = 0xd8a06a, SHIRT = 0x2fa3a8, PANTS = 0x3949ab;
  parts.leftLeg  = box(0.24, 0.75, 0.24, PANTS, -0.13, 0.75, 0, 0.75);
  parts.rightLeg = box(0.24, 0.75, 0.24, PANTS,  0.13, 0.75, 0, 0.75);
  parts.leftArm  = box(0.22, 0.72, 0.22, SKIN,  -0.37, 1.48, 0, 1.48);
  parts.rightArm = box(0.22, 0.72, 0.22, SKIN,   0.37, 1.48, 0, 1.48);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.26), mat(SHIRT));
  body.position.y = 1.125;
  group.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(SKIN));
  head.position.y = 1.75;
  group.add(head);
  const tag = makeNameTag(name);
  tag.position.y = 2.35;
  group.add(tag);
  return {
    group, parts, tag,
    target: new THREE.Vector3(), yaw: 0, name,
    lastPos: new THREE.Vector3(), phase: 0, hasPos: false,
  };
}
function updateAvatar(msg) {
  let a = avatars.get(msg.i);
  if (!a) {
    a = makeAvatar(String(msg.n || 'Player').slice(0, 16));
    avatars.set(msg.i, a);
    scene.add(a.group);
    showToast(a.name + ' joined');
  }
  a.target.set(+msg.x || 0, +msg.y || 0, +msg.z || 0);
  a.yaw = +msg.ry || 0;
  if (!a.hasPos) { a.group.position.copy(a.target); a.lastPos.copy(a.target); a.hasPos = true; }
}
function removeAvatar(id) {
  const a = avatars.get(id);
  if (!a) return;
  scene.remove(a.group);
  a.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
  avatars.delete(id);
  showToast(a.name + ' left');
}
function updateAvatars(dt) {
  for (const a of avatars.values()) {
    a.group.position.lerp(a.target, Math.min(1, 10 * dt));
    let dy = a.yaw - a.group.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    a.group.rotation.y += dy * Math.min(1, 10 * dt);
    const flat = new THREE.Vector3(a.target.x - a.lastPos.x, 0, a.target.z - a.lastPos.z);
    const spd = flat.length() / Math.max(dt, 0.001);
    a.lastPos.copy(a.target);
    a.phase += spd * dt * 2.2;
    const sw = Math.sin(a.phase) * Math.min(1, spd / 4) * 0.7;
    a.parts.leftLeg.rotation.x = sw;
    a.parts.rightLeg.rotation.x = -sw;
    a.parts.leftArm.rotation.x = -sw * 0.8;
    a.parts.rightArm.rotation.x = sw * 0.8;
  }
}
function remoteEdit(msg) {
  const x = msg.x | 0, y = msg.y | 0, z = msg.z | 0, b = msg.b | 0;
  if (y < 1 || y >= WORLD_H) return;
  const old = getBlock(x, y, z);
  applyEdit(x, y, z, b, false);
  if (old !== AIR && old !== b) spawnBurst(x, y, z, BLOCKS[old] ? BLOCKS[old].color : 0x888888);
  sfx(b === AIR ? 'break' : 'place');
}
function applyEdits(list) {
  if (!Array.isArray(list)) return;
  const touched = new Set();
  for (const e of list) {
    const x = e[0] | 0, y = e[1] | 0, z = e[2] | 0, b = e[3] | 0;
    if (y < 1 || y >= WORLD_H) continue;
    const cx = x >> 4, cz = z >> 4;
    const c = chunks.get(ckey(cx, cz));
    if (!c) continue;
    c.data[bidx(x & 15, y, z & 15)] = b;
    touched.add(ckey(cx, cz));
    const lx = x & 15, lz = z & 15;
    if (lx === 0)  touched.add(ckey(cx - 1, cz));
    if (lx === 15) touched.add(ckey(cx + 1, cz));
    if (lz === 0)  touched.add(ckey(cx, cz - 1));
    if (lz === 15) touched.add(ckey(cx, cz + 1));
  }
  for (const k of touched) {
    const [cx, cz] = k.split(',').map(Number);
    rebuildChunk(cx, cz);
  }
  for (const e of list) editLog.push([e[0] | 0, e[1] | 0, e[2] | 0, e[3] | 0]);
}
function handleMP(raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch (e) { return; }
  if (!msg || typeof msg !== 'object') return;
  if (msg.i === MY_ID) return;
  switch (msg.t) {
    case 'seed':
      if (typeof msg.s === 'number') pendingSeed = msg.s | 0;
      break;
    case 'hi':
      if (started) sendWS({ t: 'seed', i: MY_ID, s: SEED });
      else if (pendingSeed !== null) sendWS({ t: 'seed', i: MY_ID, s: pendingSeed });
      else if (String(msg.i) > MY_ID) becomeHost();
      break;
    case 'm': updateAvatar(msg); break;
    case 'b': remoteEdit(msg); break;
    case 'boom': explode(+msg.x || 0, +msg.y || 0, +msg.z || 0, false); break;
    case 'ready':
      if (started) sendWS({ t: 'edits', i: MY_ID, l: editLog.slice(-4000) });
      break;
    case 'edits':
      if (!editsApplied) { editsApplied = true; applyEdits(msg.l || []); }
      break;
    case 'left': removeAvatar(String(msg.id || '')); break;
  }
}
function connectLAN() {
  const nameEl = document.getElementById('lan-name');
  const roomEl = document.getElementById('lan-room');
  const hostEl = document.getElementById('lan-host');
  const statusEl = document.getElementById('lan-status');
  myName = (nameEl.value.trim() || 'Steve').slice(0, 16);
  const room = (roomEl.value.trim() || 'world').slice(0, 24);
  let host = hostEl.value.trim() || window.APP_DEFAULT_HOST ||
             (location.protocol.startsWith('http') ? location.host : '') || 'localhost:8765';
  if (!/:\d+$/.test(host)) host += ':8765';

  statusEl.textContent = 'Connecting to ' + host + '…';
  try { ws = new WebSocket('ws://' + host + '/'); }
  catch (e) { statusEl.textContent = 'Bad address: ' + e.message; return; }

  let attempts = 0;
  const askForSeed = () => {
    if (started || pendingSeed !== null) { clearInterval(seedAskTimer); return; }
    sendWS({ t: 'hi', i: MY_ID });
    if (++attempts >= 15) { clearInterval(seedAskTimer); becomeHost(); }
  };
  ws.onopen = () => {
    wsOpen = true;
    sendWS({ r: room, i: MY_ID, n: myName, m: 'minecraft' });
    seedAskTimer = setInterval(askForSeed, 650);
    askForSeed();
    statusEl.textContent = 'Finding world…';
  };
  ws.onmessage = e => {
    if (typeof e.data === 'string' && e.data !== 'hb') handleMP(e.data);
    if (pendingSeed !== null && !started) {
      clearInterval(seedAskTimer);
      startGame('multi', pendingSeed);
    }
  };
  ws.onerror = () => {
    if (!started) statusEl.textContent = 'Could not connect — is "ruby server.rb" running?';
  };
  ws.onclose = () => {
    wsOpen = false;
    clearInterval(seedAskTimer);
    if (!started) statusEl.textContent = 'Disconnected.';
    else { showToast('LAN disconnected — playing solo'); for (const id of [...avatars.keys()]) removeAvatar(id); }
  };
}
function becomeHost() {
  if (started || pendingSeed !== null) return;
  clearInterval(seedAskTimer);
  startGame('multi', (Math.random() * 2 ** 31) | 0);
}

/* ---------------- screens / menus ---------------- */
const menuEl = document.getElementById('menu');
const pauseEl = document.getElementById('pause');
const deathEl = document.getElementById('death');
const lanPanel = document.getElementById('lan-panel');
const invPanel = document.getElementById('inv-panel');

function syncScreens() {
  menuEl.classList.toggle('hidden', started);
  lanPanel.classList.toggle('hidden', started);
  pauseEl.classList.toggle('hidden', !started || locked || dead || invOpen);
  deathEl.classList.toggle('hidden', !dead);
  invPanel.classList.toggle('hidden', !invOpen);
  document.getElementById('crosshair').style.display = locked && !invOpen ? 'block' : 'none';
  document.getElementById('hotbar').style.display = started ? 'flex' : 'none';
  document.getElementById('info').style.display = locked && !invOpen ? 'block' : 'none';
  statsEl.style.visibility = started ? 'visible' : 'hidden';
}

document.getElementById('btn-survival').addEventListener('click', () => startGame('survival'));
document.getElementById('btn-creative').addEventListener('click', () => startGame('creative'));
document.getElementById('btn-lan').addEventListener('click', () => lanPanel.classList.toggle('hidden'));
document.getElementById('btn-lan-back').addEventListener('click', () => lanPanel.classList.add('hidden'));
document.getElementById('btn-lan-connect').addEventListener('click', connectLAN);
pauseEl.addEventListener('click', e => {
  if (e.target.id === 'btn-quit') { location.reload(); return; }
  lockPointer();
});
document.getElementById('btn-respawn').addEventListener('click', () => {
  dead = false; hp = MAX_HP; air = 10; hunger = 20; lastHungerShown = -1;
  updateHunger();
  player.pos.copy(player.spawn); player.vel.set(0, 0, 0);
  fallPeak = player.pos.y;
  updateHearts();
  syncScreens();
  lockPointer();
});
document.getElementById('btn-death-menu').addEventListener('click', () => location.reload());

const SPLASHES = [
  'Now with TNT & torches!', 'Craft at the workbench!', 'Watch out at night!',
  '100% JavaScript!', 'Zombies hate daylight!', 'Dig deep for diamonds!',
  'Made with three.js!', 'Press E for inventory!', 'Deserts have cacti!',
  'E, I or Tab opens inventory!', 'Light caves with torches!',
];
document.getElementById('splash').textContent = SPLASHES[(Math.random() * SPLASHES.length) | 0];

function startGame(mode, seed) {
  MODE = mode;
  SEED = (seed | 0) || ((Math.random() * 2 ** 31) | 0);
  editsApplied = false;
  mpReadySent = false;

  for (const [, c] of chunks) disposeChunkMeshes(c);
  chunks.clear();
  for (const id of [...avatars.keys()]) removeAvatar(id);
  clearAllMobs();
  clearDrops();
  clearTNT();
  editLog.length = 0;

  hp = MAX_HP; hunger = 20; air = 10; dead = false; invOpen = false;
  lastHungerShown = -1;
  armor = null; updateArmorBar();
  player.flying = false; player.vel.set(0, 0, 0);
  worldTime = DAY_LEN * 0.22;
  raining = false;
  weatherTimer = 50 + Math.random() * 60;
  stopRainSound();
  mineTarget = null; mineProgress = 0;

  inv = new Array(36).fill(null);
  creativeHotbar = [
    GRASS, DIRT, STONE, SAND, LOG, LEAVES, PLANKS, COBBLE, BRICK,
  ].map(id => ({ id, count: Infinity }));
  selected = 0;

  findSpawn();
  const pcx = player.pos.x >> 4, pcz = player.pos.z >> 4;
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      ensureData(pcx + dx, pcz + dz);
      buildChunkMesh(pcx + dx, pcz + dz);
    }
  while (playerBoxHits(player.pos.x, player.pos.y, player.pos.z).length && player.pos.y < WORLD_H) player.pos.y += 1;
  fallPeak = player.pos.y;

  buildHearts();
  buildHunger();
  buildArmorBar();
  updateHearts();
  updateHunger();
  updateArmorBar();
  statsEl.style.display = MODE === 'creative' ? 'none' : 'flex';
  renderHotbar();
  updateHand();
  camera.position.set(player.pos.x, player.pos.y + EYE, player.pos.z);

  started = true;
  syncScreens();
  lockPointer();
  setTimeout(() => { if (started && !locked && !dead && !invOpen) syncScreens(); }, 350);

  if (MODE === 'multi') {
    showToast('Joined LAN world — seed ' + SEED);
    if (!mpReadySent) { mpReadySent = true; sendWS({ t: 'ready', i: MY_ID }); }
  } else if (MODE === 'survival') {
    showToast('Punch trees for wood! Press E for inventory');
  } else {
    showToast('Creative — press E for all blocks, F to fly');
  }
}

/* ---------------- inventory UI ---------------- */
function nearWorkbench() {
  const px = Math.floor(player.pos.x), py = Math.floor(player.pos.y), pz = Math.floor(player.pos.z);
  for (let dx = -6; dx <= 6; dx++)
    for (let dy = -2; dy <= 3; dy++)
      for (let dz = -6; dz <= 6; dz++)
        if (getBlock(px + dx, py + dy, pz + dz) === WORKBENCH) return true;
  return false;
}
function canCraft(r) {
  return r.need.every(([id, c]) => countItem(id) >= c) && (!r.wb || nearWorkbench());
}
function craft(r) {
  // creative: no materials needed — the result goes straight into the selected slot
  if (MODE === 'creative') {
    creativeHotbar[selected] = { id: r.out, count: Infinity };
    renderHotbar(); updateHand();
    showToast('Crafted ' + itemName(r.out) + (r.n > 1 ? ' ×' + r.n : '') + ' → slot ' + (selected + 1));
    sfx('pick');
    buildInvBody();
    return;
  }
  if (r.wb && !nearWorkbench()) { showToast('You need a Workbench nearby'); return; }
  if (!canCraft(r)) { showToast('Not enough materials'); return; }
  for (const [id, c] of r.need) consume(id, c);
  addItem(r.out, r.n);
  showToast('Crafted ' + itemName(r.out) + (r.n > 1 ? ' ×' + r.n : ''));
  sfx('pick');
  buildInvBody();
}

let invTab = 'items';
function setInvTab(tab) {
  invTab = tab;
  document.getElementById('tab-items').classList.toggle('active', tab === 'items');
  document.getElementById('tab-craft').classList.toggle('active', tab === 'craft');
  buildInvBody();
}
// smelting: what each input becomes, and what fuels a smelt
const SMELTS = [
  [ORE_IRON, 'iron_ingot'],
  [ORE_GOLD, 'gold_ingot'],
  [SAND, GLASS],
  ['porkchop', 'cooked_porkchop'],
  [LOG, 'coal'], // charcoal
  ['raw_beef', 'steak'],
  ['raw_chicken', 'cooked_chicken'],
];
function furnaceFuel() {
  if (countItem('coal') > 0) return 'coal';
  if (countItem(PLANKS) > 0) return PLANKS;
  if (countItem(LOG) > 0) return LOG;
  if (countItem('stick') > 0) return 'stick';
  return null;
}
function slotIconHTML(id, size) {
  const ti = iconTile(id);
  const col = ti % ACROSS, row = (ti / ACROSS) | 0;
  const su = ACROSS * size, sv = ROWS * size;
  return `<div class="icon" style="width:${size}px;height:${size}px;background-image:url(${atlas.url});` +
    `background-size:${su}px ${sv}px;background-position:${-col * size}px ${-row * size}px"></div>`;
}

function renderHotbar() {
  const hotbarEl = document.getElementById('hotbar');
  hotbarEl.innerHTML = '';
  for (let i = 0; i < HB_LEN; i++) {
    const st = getSlot(i);
    const slot = document.createElement('div');
    slot.className = 'slot' + (i === selected ? ' selected' : '') + (st ? '' : ' empty');
    let inner = `<span class="num">${i + 1}</span>`;
    if (st) inner += slotIconHTML(st.id, 40);
    if (st && MODE !== 'creative' && st.count > 1) inner += `<span class="count">${st.count}</span>`;
    slot.innerHTML = inner;
    hotbarEl.appendChild(slot);
  }
  const btn = document.createElement('div');
  btn.className = 'slot';
  btn.id = 'inv-btn';
  btn.textContent = '🎒';
  btn.title = 'Inventory (E)';
  btn.addEventListener('click', () => { if (started && !dead && !invOpen) openInv(); });
  hotbarEl.appendChild(btn);
}

function buildInvBody() {
  const body = document.getElementById('inv-body');
  document.getElementById('inv-title').textContent =
    MODE === 'creative' ? 'All Blocks & Items'
      : invTab === 'items' ? 'Inventory'
      : invTab === 'craft' ? 'Crafting' : 'Furnace';
  document.getElementById('tab-craft').style.display = 'inline-block';

  if (invTab === 'furnace' && MODE !== 'creative') {
    const fuel = furnaceFuel();
    body.innerHTML = '<p class="craft-hint">' +
      (fuel ? '✓ Fuel: ' + countItem(fuel) + '× ' + itemName(fuel) + ' (1 per smelt)' : '⚠ No fuel! Burn coal, planks, logs or sticks') + '</p>';
    let any = false;
    for (const [inp, outp] of SMELTS) {
      const have = countItem(inp);
      if (have <= 0) continue;
      any = true;
      const row = document.createElement('div');
      row.className = 'recipe';
      row.innerHTML =
        `<div class="r-icon" style="background-image:url(${atlas.url});` +
        `background-size:${ACROSS * 40}px ${ROWS * 40}px;` +
        `background-position:${-(iconTile(inp) % ACROSS) * 40}px ${-((iconTile(inp) / ACROSS) | 0) * 40}px"></div>` +
        `<div class="r-main"><div class="r-name">${itemName(inp)} ×${have} → ${itemName(outp)}</div>` +
        `<div class="r-need">Uses 1 fuel per smelt</div></div>` +
        `<button ${fuel ? '' : 'disabled'}>Smelt</button>`;
      row.querySelector('button').addEventListener('click', () => {
        const f = furnaceFuel();
        if (!f || countItem(inp) <= 0) { showToast('Missing materials'); return; }
        consume(inp, 1);
        consume(f, 1);
        addItem(outp, 1);
        showToast('Smelted ' + itemName(outp));
        sfx('place');
        buildInvBody();
      });
      body.appendChild(row);
    }
    if (!any) {
      const p = document.createElement('p');
      p.className = 'craft-hint';
      p.textContent = 'Nothing to smelt — bring iron/gold ore, sand, logs or raw porkchop.';
      body.appendChild(p);
    }
    return;
  }

  if (invTab === 'craft') {
    const creative = MODE === 'creative';
    body.innerHTML = '<p class="craft-hint">' +
      (creative
        ? 'Creative crafting — results go to hotbar slot ' + (selected + 1)
        : (nearWorkbench() ? '✓ Workbench nearby — all recipes available' : 'Stand near a Workbench for advanced recipes')) +
      '</p>';
    for (const r of RECIPES) {
      const ok = creative ? true : canCraft(r);
      const needs = r.need.map(([id, c]) => {
        const have = creative ? '∞' : countItem(id);
        return `<span class="${creative || have >= c ? '' : 'missing'}">${c}× ${itemName(id)} (${have})</span>`;
      }).join(', ');
      const row = document.createElement('div');
      row.className = 'recipe';
      row.innerHTML =
        `<div class="r-icon" style="background-image:url(${atlas.url});` +
        `background-size:${ACROSS * 40}px ${ROWS * 40}px;` +
        `background-position:${-(iconTile(r.out) % ACROSS) * 40}px ${-((iconTile(r.out) / ACROSS) | 0) * 40}px"></div>` +
        `<div class="r-main"><div class="r-name">${itemName(r.out)}${r.n > 1 ? ' ×' + r.n : ''}</div>` +
        `<div class="r-need">Needs: ${needs}${r.wb ? ' • Workbench' : ''}</div></div>` +
        `<button ${ok ? '' : 'disabled'}>Craft</button>`;
      row.querySelector('button').addEventListener('click', () => craft(r));
      body.appendChild(row);
    }
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'inv-grid';
  const entries = [];
  if (MODE === 'creative') {
    for (const id of CATALOG) entries.push({ id, count: Infinity });
  } else {
    for (let i = 0; i < 36; i++) entries.push(inv[i] ? { ...inv[i], slot: i } : null);
  }
  body.innerHTML = '';
  // catalog summary line (blocks + items count)
  const info = document.createElement('p');
  info.className = 'craft-hint';
  info.textContent = MODE === 'creative'
    ? Object.keys(BLOCKS).length + ' blocks + ' + Object.keys(ITEMS).length + ' items — ' +
      CATALOG.length + ' catalog entries · ' + RECIPES.length + ' recipes'
    : 'Your items — hotbar is slots 1–9';
  body.appendChild(info);
  entries.forEach(e => {
    const slot = document.createElement('div');
    slot.className = 'slot' + (e ? '' : ' empty');
    if (e) {
      slot.innerHTML = slotIconHTML(e.id, 40) +
        (e.count !== Infinity ? `<span class="count">${e.count}</span>` : '');
      slot.addEventListener('click', () => {
        if (MODE === 'creative') {
          creativeHotbar[selected] = { id: e.id, count: Infinity };
          showToast(itemName(e.id) + ' → slot ' + (selected + 1));
        } else {
          const tmp = inv[selected];
          inv[selected] = inv[e.slot];
          inv[e.slot] = tmp;
          renderHotbar(); updateHand();
        }
        sfx('pick');
        buildInvBody();
      });
      slot.addEventListener('mouseenter', () => {
        const nm = document.querySelector('.inv-name');
        if (nm) nm.textContent = itemName(e.id);
      });
    }
    grid.appendChild(slot);
  });
  body.appendChild(grid);
  const nm = document.createElement('p');
  nm.className = 'inv-name';
  nm.textContent = MODE === 'creative'
    ? 'Click an item to put it in hotbar slot ' + (selected + 1)
    : 'Click a stack to swap it with hotbar slot ' + (selected + 1);
  body.appendChild(nm);
}

function openInv() {
  if (!started || dead) return;
  invOpen = true;
  invTab = 'items';
  document.exitPointerLock();
  buildInvBody();
  syncScreens();
}
function closeInv() {
  invOpen = false;
  syncScreens();
  lockPointer();
}
document.getElementById('tab-items').addEventListener('click', () => setInvTab('items'));
document.getElementById('tab-craft').addEventListener('click', () => setInvTab('craft'));
document.getElementById('inv-close').addEventListener('click', closeInv);

/* ---------------- input ---------------- */
const keys = {};
let locked = false;
let mouseL = false, mouseR = false;
let bowCharging = false, bowCharge = 0;

function shootPlayerArrow() {
  if (MODE !== 'creative' && countItem('arrows') <= 0) { showToast('No arrows! Craft some (C at a Workbench)'); return; }
  if (MODE !== 'creative') { consume('arrows', 1); renderHotbar(); }
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.07, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xe8e0d0 })
  );
  mesh.position.copy(camera.position).addScaledVector(dir, 0.4);
  scene.add(mesh);
  arrows.push({ mesh, vel: dir.clone().multiplyScalar(24), life: 3.5, playerOwned: true });
  sfx('bow');
  swing = 1;
}

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyW' && !e.repeat) {
    if (performance.now() - lastWTap < 300) sprintHeld = true; // double-tap W = sprint
    lastWTap = performance.now();
  }
  if (e.code === 'KeyE' || e.code === 'KeyI' || e.code === 'Tab') {
    if (started && !dead) {
      e.preventDefault();
      if (invOpen) closeInv();
      else if (locked) openInv();
    }
    return;
  }
  if (e.code === 'KeyC') {
    if (started && !dead) {
      e.preventDefault();
      if (invOpen) closeInv();
      else if (locked) {
        openInv();
        if (MODE !== 'creative') { setInvTab('craft'); showToast(nearWorkbench() ? '✓ Workbench nearby' : 'No Workbench nearby'); }
      }
    }
    return;
  }
  if (e.code === 'Escape' && invOpen) { closeInv(); return; }
  if (locked && !dead) {
    if (e.code === 'Space') e.preventDefault();
    if (e.code.startsWith('Digit')) {
      const n = +e.code.slice(5);
      if (n >= 1 && n <= HB_LEN) selectSlot(n - 1);
    }
    if (e.code === 'KeyF') {
      if (MODE === 'creative') {
        player.flying = !player.flying;
        player.vel.y = 0;
        fallPeak = player.pos.y;
        showToast(player.flying ? 'Fly mode ON' : 'Fly mode OFF');
      } else showToast('Flying is only available in Creative');
    }
    if (e.code === 'KeyM') {
      musicOn = !musicOn;
      showToast('Music ' + (musicOn ? 'ON' : 'OFF'));
      return;
    }
    if (e.code === 'KeyR') {
      player.pos.copy(player.spawn); player.vel.set(0, 0, 0);
      fallPeak = player.pos.y;
      showToast('Teleported to spawn');
    }
    if (e.code === 'KeyQ' && !e.repeat && actionCooldown <= 0) {
      tryPlace();
      actionCooldown = 0.24;
    }
  }
});
document.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyW') sprintHeld = false;
});

document.addEventListener('mousemove', e => {
  if (!locked) return;
  camera.rotation.y -= e.movementX * 0.0022;
  camera.rotation.x -= e.movementY * 0.0022;
  camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
});

document.addEventListener('mousedown', e => {
  if (!locked || dead || invOpen) return;
  e.preventDefault();
  actionCooldown = 0;
  if (e.button === 0) { mouseL = true; attackOrMine(); }
  else if (e.button === 1) pickBlock();
  else if (e.button === 2) {
    mouseR = true;
    const st = getSlot(selected);
    if (st && st.id === 'bow') { bowCharging = true; bowCharge = 0; } // draw the bow
    else tryPlace();
  }
});
document.addEventListener('mouseup', e => {
  if (e.button === 0) mouseL = false;
  if (e.button === 2) {
    if (bowCharging) {
      if (bowCharge >= 0.7) shootPlayerArrow();
      else showToast('Keep the right button held to draw the bow');
      bowCharging = false; bowCharge = 0;
      document.getElementById('mine-progress').style.display = 'none';
    }
    mouseR = false;
  }
});
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('wheel', e => {
  if (!locked || invOpen) return;
  selectSlot(selected + (e.deltaY > 0 ? 1 : -1));
}, { passive: true });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  syncScreens();
  if (!locked) {
    for (const k in keys) keys[k] = false;
    mouseL = mouseR = false;
    mineProgress = 0; mineTarget = null;
  }
});

/* ---------------- HUD ---------------- */
const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(text) {
  toastEl.textContent = text;
  toastEl.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, 1200);
}
const infoEl = document.getElementById('info');
const waterOverlay = document.getElementById('water-overlay');

/* ---------------- day / night ---------------- */
function updateDayNight(dt) {
  if (started && !dead) worldTime = (worldTime + dt) % DAY_LEN;
  const a = (worldTime / DAY_LEN) * Math.PI * 2;
  const sunH = Math.sin(a);
  const f = THREE.MathUtils.clamp((sunH + 0.12) / 0.35, 0.06, 1);
  dayLight = f;

  const sky = SKY_NIGHT.clone().lerp(SKY_DAY, f);
  // dawn / dusk orange tint
  const dusk = THREE.MathUtils.clamp(1 - Math.abs(sunH) * 4.5, 0, 1);
  sky.lerp(new THREE.Color(0xff8c3a), dusk * 0.5);
  // rain grays everything out
  if (raining) sky.lerp(new THREE.Color(0x76808f), 0.5);
  if (!player.eyeInWater) {
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
  }
  skyMat.color.setScalar(0.12 + 0.88 * f);

  let b = 0.22 + 0.78 * f;
  if (raining) b *= 0.78;
  solidMat.color.setScalar(b);
  waterMat.color.setScalar(b);
  handMat.color.setScalar(Math.max(0.55, b));
  dropMat.color.setScalar(Math.max(0.4, b));
  cloudMat.color.setScalar(0.3 + 0.7 * f);
  for (const m of allMobs()) for (const mm of m.mats) mm.color.setScalar(Math.max(0.4, b));

  // daylight detectors switch with the sun — re-run their power network
  if (Math.abs(dayLight - lastDayLight) > 0.2 && daylightCells.size) {
    for (const k of daylightCells) {
      const [x, y, z] = k.split(',').map(Number);
      recomputePower(x, y, z);
    }
  }
  lastDayLight = dayLight;

  stars.material.opacity = THREE.MathUtils.clamp(1 - f * 1.6, 0, 1);
  stars.position.copy(camera.position);
  stars.rotation.z = a * 0.5;

  sunDir.set(Math.cos(a), Math.sin(a), 0.3).normalize();
  sun.position.copy(camera.position).addScaledVector(sunDir, 420);
  sun.lookAt(camera.position);
  sun.material.opacity = THREE.MathUtils.clamp((sunH + 0.15) * 4, 0, 1);
  moon.position.copy(camera.position).addScaledVector(sunDir, -420);
  moon.lookAt(camera.position);
  moon.material.opacity = THREE.MathUtils.clamp((-sunH + 0.15) * 4, 0, 1);
}

/* ---------------- main loop ---------------- */
const clock = new THREE.Clock();
let fps = 0, fpsTime = 0, fpsCount = 0;

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (started) {
    updateChunks();
    updateChunks();

    if (!dead) {
      updatePlayer(dt);
      updateAvatars(dt);
      updateMobs(dt);
      updateHostiles(dt);
      updateDrops(dt);
      updateTNT(dt);
      updateHandAnim(dt);

      if (locked && !invOpen) {
        actionCooldown -= dt;
        if (MODE === 'creative') {
          if (mouseL && actionCooldown <= 0) {
            const bh = raycast(6);
            if (bh && bh.block !== BEDROCK && bh.block !== TNT) { doBreak(bh, false); swing = 1; }
            actionCooldown = 0.22;
          }
        } else {
          updateMining(dt);
        }
        // drawing the bow
        if (bowCharging) {
          bowCharge += dt;
          const bar = document.getElementById('mine-progress');
          bar.style.display = 'block';
          document.getElementById('mine-bar').style.width =
            Math.min(100, (bowCharge / 0.7) * 100) + '%';
        }
        if (mouseR && !bowCharging && actionCooldown <= 0) {
          tryPlace();
          actionCooldown = 0.24;
        }
      }

      posSendTimer -= dt;
      if (posSendTimer <= 0) {
        posSendTimer = 0.1;
        sendWS({
          t: 'm', i: MY_ID, n: myName,
          x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2),
          ry: +camera.rotation.y.toFixed(2),
        });
      }

      // ambient mob noises
      mobSoundTimer -= dt;
      if (mobSoundTimer <= 0) {
        mobSoundTimer = 3 + Math.random() * 5;
        const near = allMobs().filter(m => m.pos.distanceTo(player.pos) < 14);
        if (near.length) {
          const m = near[(Math.random() * near.length) | 0];
          if (m.type === 'pig') sfx('oink');
          else if (m.type === 'sheep') sfx('baa');
          else if (m.type === 'zombie') sfx('groan');
          else if (m.type === 'cow') sfx('moo');
          else if (m.type === 'chicken') sfx('cluck');
        }
      }

      // expire momentary sources (buttons, targets, observers, sculk pulses)
      const nowS = performance.now() / 1000;
      const expiredKeys = [];
      for (const [k, exp] of activeSources)
        if (exp !== Infinity && exp <= nowS) expiredKeys.push(k);
      for (const k of expiredKeys) {
        activeSources.delete(k);
        const [x, y, z] = k.split(',').map(Number);
        recomputePower(x, y, z);
      }

      // pressure plates (stand on them) & sculk sensors (vibrations)
      plateTimer -= dt;
      if (plateTimer <= 0) {
        plateTimer = 0.3;
        let recalc = null;
        const on = (x, y, z) => Math.floor(player.pos.x) === x && Math.floor(player.pos.y) === y &&
          Math.floor(player.pos.z) === z || allMobs().some(m =>
            Math.floor(m.pos.x) === x && Math.floor(m.pos.y) === y && Math.floor(m.pos.z) === z);
        for (const k of plateCells) {
          const [x, y, z] = k.split(',').map(Number);
          const occupied = on(x, y, z);
          const active = activeSources.has(k);
          if (occupied && !active) { activeSources.set(k, Infinity); recalc = recalc || [x, y, z]; sfx('pick'); }
          else if (!occupied && active && activeSources.get(k) === Infinity) {
            activeSources.delete(k); recalc = recalc || [x, y, z];
          }
        }
        if (playerMovedDist > 0.05) {
          for (const k of sculkCells) {
            const [x, y, z] = k.split(',').map(Number);
            const d = Math.hypot(player.pos.x - x - 0.5, player.pos.y - y - 0.5, player.pos.z - z - 0.5);
            if (d < 8 && !activeSources.has(k)) {
              activeSources.set(k, performance.now() / 1000 + 1);
              recalc = recalc || [x, y, z];
              sfx('pick');
            }
          }
        }
        if (recalc) recomputePower(recalc[0], recalc[1], recalc[2]);
      }
    }
  }

  updateParticles(dt);
  updateWeather(dt);
  updateDayNight(dt);

  // ambient music
  if (started && musicOn && !dead) {
    musicTimer -= dt;
    if (musicTimer <= 0) { playAmbientNote(); musicTimer = 2.5 + Math.random() * 3.5; }
  }

  if (locked && !dead && !invOpen) {
    const hit = raycast(6);
    if (hit) {
      highlight.visible = true;
      highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else highlight.visible = false;
  } else highlight.visible = false;

  for (const c of clouds) {
    c.position.x += dt * 1.2;
    if (c.position.x - camera.position.x > 280) c.position.x -= 560;
    if (camera.position.x - c.position.x > 280) c.position.x += 560;
    if (c.position.z - camera.position.z > 280) c.position.z -= 560;
    if (camera.position.z - c.position.z > 280) c.position.z += 560;
  }

  const uw = started && player.eyeInWater;
  waterOverlay.style.opacity = uw ? 1 : 0;
  if (uw) {
    scene.fog.color.setHex(0x2a5aa8);
    scene.fog.near = 2; scene.fog.far = 22;
    scene.background.setHex(0x2a5aa8);
  } else {
    scene.fog.near = raining ? 16 : 30;
    scene.fog.far = raining ? RDIST * CHUNK * 0.7 : RDIST * CHUNK - 4;
  }

  fpsCount++;
  fpsTime += dt;
  if (fpsTime >= 0.5) { fps = Math.round(fpsCount / fpsTime); fpsCount = 0; fpsTime = 0; }
  if (locked && !invOpen) {
    const biome = biomeAt(Math.floor(player.pos.x), Math.floor(player.pos.z));
    const st = getSlot(selected);
    infoEl.textContent =
      `FPS ${fps}\nXYZ ${player.pos.x.toFixed(1)} / ${player.pos.y.toFixed(1)} / ${player.pos.z.toFixed(1)}` +
      `\n${MODE[0].toUpperCase() + MODE.slice(1)}${player.flying ? ' (Fly)' : player.inWater ? ' (Swim)' : ''}` +
      `   ${biome[0].toUpperCase() + biome.slice(1)}` +
      `   ${dayLight < 0.3 ? '🌙 Night' : '☀ Day'}` +
      (st ? `   ✋ ${itemName(st.id)}` : '') +
      (MODE === 'multi' ? `   Players ${avatars.size + 1}` : '') +
      `   Seed ${SEED}`;
  }

  renderer.render(scene, camera);
}

/* ---------------- boot ---------------- */
buildHearts();
buildHunger();
buildArmorBar();
syncScreens();
loop();
