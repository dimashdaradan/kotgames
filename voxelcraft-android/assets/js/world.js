/* ============ Voxel world: chunks, terrain gen, meshing ============ */
'use strict';

const CS = 16;      // chunk size (x,z)
const CH = 64;      // world height
const WATER_Y = 28; // sea level

const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, LOG: 6, LEAVES: 7,
  PLANKS: 8, GLASS: 9, WATER: 10, BEDROCK: 11, BRICKS: 12, SNOW: 13
};

/* tiles order matches face order: [+x, -x, +y, -y, +z, -z] */
const BLOCK_DEF = {
  [B.GRASS]:   { name: 'Grass Block', tiles: [1, 1, 0, 2, 1, 1],       solid: true,  opaque: true,  ao: true, sound: 'dirt' },
  [B.DIRT]:    { name: 'Dirt',        tiles: [2, 2, 2, 2, 2, 2],       solid: true,  opaque: true,  ao: true, sound: 'dirt' },
  [B.STONE]:   { name: 'Stone',       tiles: [3, 3, 3, 3, 3, 3],       solid: true,  opaque: true,  ao: true, sound: 'stone' },
  [B.COBBLE]:  { name: 'Cobblestone', tiles: [4, 4, 4, 4, 4, 4],       solid: true,  opaque: true,  ao: true, sound: 'stone' },
  [B.SAND]:    { name: 'Sand',        tiles: [5, 5, 5, 5, 5, 5],       solid: true,  opaque: true,  ao: true, sound: 'sand' },
  [B.LOG]:     { name: 'Oak Log',     tiles: [6, 6, 7, 7, 6, 6],       solid: true,  opaque: true,  ao: true, sound: 'wood' },
  [B.LEAVES]:  { name: 'Oak Leaves',  tiles: [8, 8, 8, 8, 8, 8],       solid: true,  opaque: false, ao: true, sound: 'leaf' },
  [B.PLANKS]:  { name: 'Oak Planks',  tiles: [9, 9, 9, 9, 9, 9],       solid: true,  opaque: true,  ao: true, sound: 'wood' },
  [B.GLASS]:   { name: 'Glass',       tiles: [10, 10, 10, 10, 10, 10], solid: true,  opaque: false, ao: false, sound: 'glass' },
  [B.WATER]:   { name: 'Water',       tiles: [11, 11, 11, 11, 11, 11], solid: false, opaque: false, ao: false, sound: 'dirt' },
  [B.BEDROCK]: { name: 'Bedrock',     tiles: [12, 12, 12, 12, 12, 12], solid: true,  opaque: true,  ao: true, sound: 'stone' },
  [B.BRICKS]:  { name: 'Bricks',      tiles: [13, 13, 13, 13, 13, 13], solid: true,  opaque: true,  ao: true, sound: 'stone' },
  [B.SNOW]:    { name: 'Snow Block',  tiles: [14, 14, 14, 14, 14, 14], solid: true,  opaque: true,  ao: true, sound: 'sand' },
};
const AIR_DEF = { name: 'Air', opaque: false, ao: false };
const defOf = id => BLOCK_DEF[id] || AIR_DEF;

/* Cube faces: [+x, -x, +y, -y, +z, -z].
   Corners are wound CCW seen from outside; uv per corner: [uSel, vSel] (v=1 is tile top). */
const FACES = [
  { n: [ 1, 0, 0], c: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]], uv: [[0,0],[0,1],[1,1],[1,0]], shade: 0.62 },
  { n: [-1, 0, 0], c: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]], uv: [[0,0],[0,1],[1,1],[1,0]], shade: 0.62 },
  { n: [ 0, 1, 0], c: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], uv: [[0,0],[1,0],[1,1],[0,1]], shade: 1.00 },
  { n: [ 0,-1, 0], c: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], uv: [[0,0],[1,0],[1,1],[0,1]], shade: 0.50 },
  { n: [ 0, 0, 1], c: [[1,0,1],[1,1,1],[0,1,1],[0,0,1]], uv: [[0,0],[0,1],[1,1],[1,0]], shade: 0.82 },
  { n: [ 0, 0,-1], c: [[0,0,0],[0,1,0],[1,1,0],[1,0,0]], uv: [[0,0],[0,1],[1,1],[1,0]], shade: 0.82 },
];

/* Per-face per-corner AO sample offsets (side1, side2, corner), relative to block pos */
const AO_OFFSETS = FACES.map(f => {
  const a = f.n[0] !== 0 ? 0 : (f.n[1] !== 0 ? 1 : 2);
  const t1 = a === 0 ? 1 : 0, t2 = a === 2 ? 1 : 2;
  return f.c.map(corner => {
    const o1 = [0, 0, 0], o2 = [0, 0, 0], oc = [0, 0, 0];
    o1[t1] = corner[t1] === 0 ? -1 : 1;
    o2[t2] = corner[t2] === 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      oc[i] = o1[i] + o2[i];
      o1[i] += f.n[i]; o2[i] += f.n[i]; oc[i] += f.n[i];
    }
    return [o1, o2, oc];
  });
});

const AO_F = [0.45, 0.66, 0.82, 1.0];

/* ---- non-cube shapes: mesh boxes [min,max] relative to block + collision boxes ---- */
const SHAPE_BOXES = {
  slab: [[[0, 0, 0], [1, 0.5, 1]]],
  carpet: [[[0, 0, 0], [1, 0.0625, 1]]],
  plate: [[[0, 0, 0], [1, 0.0625, 1]]],
  trapdoor: [[[0, 0, 0], [1, 0.1875, 1]]],
  stairs: [[[0, 0, 0], [1, 0.5, 1]], [[0, 0.5, 0], [1, 1, 0.5]]],
  wall: [[[0.375, 0, 0.375], [0.625, 1, 0.625]], [[0, 0.3125, 0.375], [1, 0.5625, 0.625]], [[0.375, 0.3125, 0], [0.625, 0.5625, 1]]],
  fence: [[[0.4375, 0, 0.4375], [0.5625, 1, 0.5625]], [[0, 0.375, 0.4375], [1, 0.625, 0.5625]], [[0.4375, 0.375, 0], [0.5625, 0.625, 1]]],
  pane: [[[0, 0, 0.4375], [1, 1, 0.5625]]],
  torch: [[[0.4375, 0, 0.4375], [0.5625, 0.625, 0.5625]]],
  candle: [[[0.4375, 0, 0.4375], [0.5625, 0.375, 0.5625]]],
  lantern: [[[0.25, 0, 0.25], [0.75, 0.5625, 0.75]]],
  bed: [[[0, 0, 0], [1, 0.5625, 1]]],
  arm: [[[0, 0.375, 0], [1, 0.625, 1]]],
};
const SHAPE_COLLIDE = {
  cube: [[[0, 0, 0], [1, 1, 1]]],
  slab: SHAPE_BOXES.slab, carpet: SHAPE_BOXES.carpet, trapdoor: SHAPE_BOXES.trapdoor,
  stairs: SHAPE_BOXES.stairs, wall: SHAPE_BOXES.wall, fence: SHAPE_BOXES.fence,
  pane: SHAPE_BOXES.pane, lantern: SHAPE_BOXES.lantern, bed: SHAPE_BOXES.bed,
};

class World {
  constructor(scene, materials, seed, opts = {}) {
    this.scene = scene;
    this.mats = materials;
    this.seed = seed;
    this.opts = Object.assign({ biome: 'normal', mountains: true, caves: true }, opts);
    this.noise = new Perlin(seed);
    this.chunks = new Map();   // "cx,cz" -> {data: Uint16Array, maxY, meshes: []}
    this.uvTable = null;       // set via setAtlasUVs()
    this._cat = {};            // catalog id cache (cherry wood etc.)
    this.edits = new Map();    // "x,y,z" -> id (player modifications, saved with world)
  }

  reseed(seed, opts = {}) {
    this.seed = seed;
    this.noise = new Perlin(seed);
    this.chunks.clear();
    this.opts = Object.assign({ biome: 'normal', mountains: true, caves: true }, opts);
  }

  catalogId(bare) {
    if (!(bare in this._cat)) {
      let found = 0;
      if (typeof VCInvData !== 'undefined') {
        const e = VCInvData.entries.find(en => en.id === 'minecraft:' + bare);
        if (e) found = e.blockId;
      }
      this._cat[bare] = found;
    }
    return this._cat[bare];
  }

  key(cx, cz) { return cx + ',' + cz; }

  /* ---------------- terrain shape ---------------- */

  heightAt(x, z) {
    const p = this.noise;
    const cont = p.fbm2(x * 0.0016, z * 0.0016, 3);           // continents / oceans
    const hills = p.fbm2(x * 0.009 + 500, z * 0.009 - 500, 4); // mountains
    const detail = p.fbm2(x * 0.05 - 250, z * 0.05 + 250, 2);  // small bumps
    const mMul = this.opts.mountains ? 1 : 0.35;
    let h = 30 + cont * 13 + Math.max(0, hills) * hills * 30 * mMul + detail * 2.2;
    return Math.max(6, Math.min(CH - 9, Math.floor(h)));
  }

  isDesert(x, z) {
    if (this.opts.biome === 'sandy') return true;
    if (this.opts.biome === 'sakura') return false;
    return this.noise.fbm2(x * 0.0035 + 900, z * 0.0035 + 900, 2) > 0.38;
  }

  caveAt(x, y, z) {
    const n = this.noise;
    const c = n.noise3(x * 0.09, y * 0.11, z * 0.09) + 0.5 * n.noise3(x * 0.18 + 100, y * 0.2, z * 0.18);
    return c > 0.62;
  }

  /* ---------------- chunk data generation ---------------- */

  genChunkData(cx, cz) {
    const data = new Uint16Array(CS * CS * CH);
    const x0 = cx * CS, z0 = cz * CS;

    /* cache heights once for the extended area (columns + trees reuse them) */
    const EH = CS + 4;
    const heights = new Int16Array(EH * EH);
    for (let lz = 0; lz < EH; lz++) {
      for (let lx = 0; lx < EH; lx++) {
        heights[lz * EH + lx] = this.heightAt(x0 - 2 + lx, z0 - 2 + lz);
      }
    }
    const hAt = (tx, tz) => heights[(tz - z0 + 2) * EH + (tx - x0 + 2)];

    let maxY = 0;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const wx = x0 + lx, wz = z0 + lz;
        const h = hAt(wx, wz);
        const desert = this.isDesert(wx, wz);
        const beach = h <= WATER_Y + 1;
        const snowy = h >= 48;

        for (let y = 0; y < CH; y++) {
          let id = B.AIR;
          if (y === 0) id = B.BEDROCK;
          else if (y < h - 3) id = B.STONE;
          else if (y < h) id = (desert || beach) ? B.SAND : B.DIRT;
          else if (y === h) {
            if (snowy) id = B.SNOW;
            else if (desert || beach) id = B.SAND;
            else if (h >= 44) id = B.STONE;
            else id = B.GRASS;
          } else if (y <= WATER_Y) id = B.WATER;

          /* caves — never carve near the surface of ocean floors */
          if (id !== B.AIR && id !== B.WATER && id !== B.BEDROCK &&
              y < h - 4 && y > 2 && h > WATER_Y + 1 && this.opts.caves !== false && this.caveAt(wx, y, wz)) {
            id = B.AIR;
          }
          if (id !== B.AIR) {
            data[(y << 8) | (lz << 4) | lx] = id;
            if (y > maxY) maxY = y;
          }
        }
        /* column top: water surface or terrain */
        maxY = Math.max(maxY, Math.min(CH - 1, Math.max(h, WATER_Y)));
      }
    }

    /* ---- trees (deterministic; also from neighbours reaching into this chunk) ---- */
    const biome = this.opts.biome || 'normal';
    const treeLog = biome === 'sakura' ? (this.catalogId('cherry_log') || B.LOG) : B.LOG;
    const treeLeaf = biome === 'sakura' ? (this.catalogId('cherry_leaves') || B.LEAVES) : B.LEAVES;
    const cactusId = biome === 'sandy' ? this.catalogId('cactus') : 0;
    const petalId = biome === 'sakura' ? this.catalogId('pink_petals') : 0;

    for (let tz = z0 - 2; tz < z0 + CS + 2; tz++) {
      for (let tx = x0 - 2; tx < x0 + CS + 2; tx++) {
        /* cacti in the sandy biome */
        if (cactusId && hash2(tx, tz, this.seed + 31) < 0.004) {
          const hc = hAt(tx, tz);
          if (hc > WATER_Y + 1 && hc < 44) {
            const ch = 1 + ((hash2(tx, tz, this.seed + 32) * 3) | 0);
            maxY = Math.max(maxY, Math.min(CH - 1, hc + ch));
            this.placeInChunk(data, cx, cz, tx, hc + 1, tz, cactusId, ch, 0, 0, true);
          }
          continue;
        }
        /* sakura petals on the grass */
        if (petalId && hash2(tx, tz, this.seed + 41) < 0.02) {
          const hp = hAt(tx, tz);
          if (hp > WATER_Y + 1 && hp < 44) {
            this.placeInChunk(data, cx, cz, tx, hp + 1, tz, petalId, 0, 0, 0, false);
          }
        }
        const r = hash2(tx, tz, this.seed);
        if (r >= (biome === 'sakura' ? 0.010 : 0.006)) continue;
        const h = hAt(tx, tz);
        if (h <= WATER_Y + 1 || h >= 44 || this.isDesert(tx, tz)) continue;
        if (this.caveAt(tx, h, tz)) continue;   // surface carved away — no tree

        const trunkH = 4 + ((hash2(tx, tz, this.seed + 77) * 3) | 0);
        maxY = Math.max(maxY, Math.min(CH - 1, h + trunkH + 1));
        this.placeInChunk(data, cx, cz, tx, h + 1, tz, treeLog, trunkH - 1, 0, 0, true);

        /* canopy */
        for (let ly = trunkH - 2; ly <= trunkH + 1; ly++) {
          const rad = ly >= trunkH ? 1 : 2;
          for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
            if (dx === 0 && dz === 0 && ly < trunkH) continue;      // trunk
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2 &&
                hash2(tx + dx * 7 + ly, tz + dz * 7, this.seed) < 0.6) continue; // rounded corners
            this.placeInChunk(data, cx, cz, tx + dx, h + ly, tz + dz, treeLeaf, 0, 0, 0, false);
          }
        }
        /* tip */
        this.placeInChunk(data, cx, cz, tx, h + trunkH + 1, tz, treeLeaf, 0, 0, 0, false);
      }
    }
    /* ---- player edits (saved world changes) ---- */
    for (const [k, eid] of this.edits) {
      const [ex, ey, ez] = k.split(',').map(Number);
      const lx = ex - x0, lz = ez - z0;
      if (lx >= 0 && lx < CS && lz >= 0 && lz < CS && ey >= 0 && ey < CH) {
        data[(ey << 8) | (lz << 4) | lx] = eid;
        maxY = Math.max(maxY, ey);
      }
    }

    /* ---- villages: wooden huts, one per region with some chance ---- */
    if (this.opts.biome !== 'sandy') {
      const REG = 6;
      for (let rcx = Math.floor((cx - 1) / REG); rcx <= Math.floor((cx + 1) / REG); rcx++) {
        for (let rcz = Math.floor((cz - 1) / REG); rcz <= Math.floor((cz + 1) / REG); rcz++) {
          if (hash2(rcx, rcz, this.seed + 71) > 0.22) continue;
          const vcx = rcx * REG + ((hash2(rcx, rcz, this.seed + 72) * REG) | 0);
          const vcz = rcz * REG + ((hash2(rcx, rcz, this.seed + 73) * REG) | 0);
          const vx = vcx * CS + 8, vz = vcz * CS + 8;
          const h0 = this.heightAt(vx - 2, vz - 2), h1 = this.heightAt(vx + 2, vz - 2);
          const h2 = this.heightAt(vx - 2, vz + 2), h3 = this.heightAt(vx + 2, vz + 2);
          const base = Math.min(h0, h1, h2, h3);
          if (base < WATER_Y || base > 42 || Math.max(h0, h1, h2, h3) - base > 2) continue;
          const torchId = this.catalogId('torch');

          for (let dx = -3; dx <= 2; dx++) for (let dz = -3; dz <= 2; dz++) {
            const wx = vx + dx, wz = vz + dz;
            const lx = wx - x0, lz = wz - z0;
            if (lx < 0 || lx >= CS || lz < 0 || lz >= CS) continue;
            for (let fy = base - 2; fy <= base; fy++) if (fy > 0) data[(fy << 8) | (lz << 4) | lx] = B.COBBLE;
            const edge = dx === -3 || dx === 2 || dz === -3 || dz === 2;
            if (edge) {
              for (let fy = 1; fy <= 3; fy++) {
                const wy = base + fy;
                if (wy >= CH) continue;
                let wall = B.PLANKS;
                if (fy === 2 && ((dx === -3 && dz === -3) || (dx === 2 && dz === -3) ||
                                 (dx === -3 && dz === 2) || (dx === 2 && dz === 2))) wall = B.LOG;
                if (dz === 2 && (dx === 0 || dx === 1) && fy <= 2) wall = 0;
                if (fy === 2 && dz === -3 && dx >= -2 && dx <= -1) wall = B.GLASS;
                data[(wy << 8) | (lz << 4) | lx] = wall;
              }
            } else {
              for (let fy = 1; fy <= 3; fy++) data[((base + fy) << 8) | (lz << 4) | lx] = 0;
              if (dx === -1 && dz === -1 && torchId) data[((base + 1) << 8) | (lz << 4) | lx] = torchId;
            }
            const ry = base + 4;
            if (ry < CH) data[(ry << 8) | (lz << 4) | lx] = B.PLANKS;
            maxY = Math.max(maxY, Math.min(CH - 1, ry));
          }
        }
      }
    }

    return { data, maxY };
  }

  /* write a vertical column or single block into a chunk's data (clipped to chunk) */
  placeInChunk(data, cx, cz, x, y, z, id, count, dx, dz, column) {
    for (let i = 0; i < Math.max(1, count); i++) {
      const wx = x + (column ? 0 : dx), wy = y + (column ? i : 0), wz = z + (column ? 0 : dz);
      if (wy < 0 || wy >= CH) continue;
      const lx = wx - cx * CS, lz = wz - cz * CS;
      if (lx < 0 || lx >= CS || lz < 0 || lz >= CS) continue;
      const idx = (wy << 8) | (lz << 4) | lx;
      if (data[idx] === B.AIR || column) data[idx] = id;
    }
  }

  ensureData(cx, cz) {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c) {
      const g = this.genChunkData(cx, cz);
      c = { data: g.data, maxY: g.maxY, meshes: [], cx, cz };
      this.chunks.set(k, c);
    } else if (!c.data) {
      const g = this.genChunkData(cx, cz);
      c.data = g.data; c.maxY = g.maxY;
    }
    return c;
  }

  getChunk(cx, cz) { return this.chunks.get(this.key(cx, cz)); }

  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= CH) return B.AIR;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    const c = this.ensureData(cx, cz);
    return c.data[(y << 8) | ((z - cz * CS) << 4) | (x - cx * CS)];
  }

  /* returns list of chunk coords whose meshes must be rebuilt */
  setBlock(x, y, z, id) {
    if (y < 1 || y >= CH) return [];
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    const c = this.ensureData(cx, cz);
    const lx = x - cx * CS, lz = z - cz * CS;
    c.data[(y << 8) | (lz << 4) | lx] = id;
    if (id && y > (c.maxY || 0)) c.maxY = y;
    if (defOf(id).shape !== 'arm') this.edits.set(x + ',' + y + ',' + z, id);   // remember for save

    const xs = [cx], zs = [cz];
    if (lx === 0) xs.push(cx - 1); else if (lx === CS - 1) xs.push(cx + 1);
    if (lz === 0) zs.push(cz - 1); else if (lz === CS - 1) zs.push(cz + 1);
    const out = [];
    for (const ax of xs) for (const az of zs) out.push([ax, az]);
    return out;
  }

  setAtlasUVs(table) { this.uvTable = table; }
  setPowerQuery(fn) { this.powerQuery = fn; }
  setEdits(obj) {
    this.edits = new Map();
    for (const k in obj) this.edits.set(k, +obj[k]);
  }
  getEdits() {
    const o = {};
    for (const [k, v] of this.edits) o[k] = v;
    return o;
  }

  /* ---------------- meshing ---------------- */

  buildChunkMesh(cx, cz) {
    /* make sure self + all 8 neighbours have data (needed for culling & AO) */
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.ensureData(cx + dx, cz + dz);

    const c = this.chunks.get(this.key(cx, cz));
    const uvTable = this.uvTable;
    const yMax = Math.min(CH, (c.maxY != null ? c.maxY : CH - 1) + 2);
    const grid = [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      grid[(dx + 1) * 3 + (dz + 1)] = this.chunks.get(this.key(cx + dx, cz + dz)).data;
    }
    const lget = (lx, y, lz) => {
      if (y < 0) return B.BEDROCK;
      if (y >= CH) return B.AIR;
      return grid[((lx + CS) >> 4) * 3 + ((lz + CS) >> 4)][(y << 8) | ((lz & 15) << 4) | (lx & 15)];
    };
    const occ = id => { const d = defOf(id); return d.opaque || d.ao; };

    const S = { pos: [], col: [], uv: [], idx: [] };  // solid + cutout leaves
    const Wt = { pos: [], col: [], uv: [], idx: [] }; // water
    const G = { pos: [], col: [], uv: [], idx: [] };  // glass

    for (let y = 0; y < yMax; y++) {
      for (let lz = 0; lz < CS; lz++) {
        for (let lx = 0; lx < CS; lx++) {
          const id = c.data[(y << 8) | (lz << 4) | lx];
          if (!id) continue;
          const def = defOf(id);
          const buf = def.water ? Wt : (def.glass ? G : S);
          const waterTop = def.water && lget(lx, y + 1, lz) !== B.WATER;

          /* redstone glow: dust & switches brighten when powered */
          let rf = 1;
          if (def.rs && this.powerQuery) {
            const pw = this.powerQuery(cx * CS + lx, y, cz * CS + lz);
            rf = def.rs === 'dust' ? (pw > 0 ? 1 : 0.3) : (pw > 0 ? 1.25 : 0.6);
          }

          /* non-cube shapes: emit boxes / cross quads without neighbour culling */
          if (def.shape && def.shape !== 'cube') {
            emitShape(buf, lx, y, lz, def, rf);
            continue;
          }

          for (let f = 0; f < 6; f++) {
            const face = FACES[f], n = face.n;
            const nb = lget(lx + n[0], y + n[1], lz + n[2]);
            if (nb === id) continue;                       // same block type: cull
            const nd = defOf(nb);
            if (nd.opaque) continue;                       // hidden by solid block
            if (def.water && nb === B.GLASS) { /* draw */ }

            /* emit quad */
            const tile = def.tiles[f];
            const [u0, v0, u1, v1] = uvTable[tile];
            const base = buf.pos.length / 3;
            const aoVals = [];

            for (let i = 0; i < 4; i++) {
              const cn = face.c[i];
              let vy = y + cn[1];
              if (waterTop && cn[1] === 1) vy = y + 0.88;  // lowered water surface
              buf.pos.push(lx + cn[0], vy, lz + cn[2]);

              /* ambient occlusion */
              let aoLvl = 3;
              if (def.ao) {
                const offs = AO_OFFSETS[f][i];
                const s1 = occ(lget(lx + offs[0][0], y + offs[0][1], lz + offs[0][2]));
                const s2 = occ(lget(lx + offs[1][0], y + offs[1][1], lz + offs[1][2]));
                const cc = occ(lget(lx + offs[2][0], y + offs[2][1], lz + offs[2][2]));
                aoLvl = (s1 && s2) ? 0 : 3 - ((s1 ? 1 : 0) + (s2 ? 1 : 0) + (cc ? 1 : 0));
              }
              aoVals.push(aoLvl);
              const shade = face.shade * AO_F[aoLvl] * rf;
              buf.col.push(shade, shade, shade);

              const uu = face.uv[i][0], vv = face.uv[i][1];
              buf.uv.push(u0 + uu * (u1 - u0), v0 + vv * (v1 - v0));
            }

            /* flip quad diagonal to avoid AO interpolation artifacts */
            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            } else {
              buf.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
            }
          }
        }
      }
    }

    /* ---- helper for non-cube shapes ---- */
    function emitShape(buf, lx, y, lz, def, rf = 1) {
      const uvT = def.tiles;
      if (def.shape === 'cross') {
        /* two diagonal quads, drawn on both sides */
        const t = uvT[0], [u0, v0, u1, v1] = uvTable[t];
        const l1 = 0.15, l2 = 0.85;
        for (const [ax, az, bx, bz] of [[l1, l1, l2, l2], [l1, l2, l2, l1]]) {
          const pts = [[ax, 0, az], [bx, 0, bz], [bx, 1, bz], [ax, 1, az]];
          const base = buf.pos.length / 3;
          for (const [px, py, pz] of pts) {
            buf.pos.push(lx + px, y + py, lz + pz);
            buf.col.push(0.95 * rf, 0.95 * rf, 0.95 * rf);
          }
          buf.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
          buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          buf.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        }
        return;
      }
      const boxes = SHAPE_BOXES[def.shape] || SHAPE_BOXES.cube;
      for (const [mn, mx] of boxes) {
        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const [u0, v0, u1, v1] = uvTable[uvT[f]];
          const base = buf.pos.length / 3;
          const dy = mx[1] - mn[1];
          for (let i = 0; i < 4; i++) {
            const cn = face.c[i];
            buf.pos.push(
              lx + mn[0] + cn[0] * (mx[0] - mn[0]),
              y + mn[1] + cn[1] * dy,
              lz + mn[2] + cn[2] * (mx[2] - mn[2])
            );
            const shade = face.shade * rf;
            buf.col.push(shade, shade, shade);
            let us = face.uv[i][0], vs = face.uv[i][1];
            if (f !== 2 && f !== 3) vs *= dy;      // stretch side uv by box height
            buf.uv.push(u0 + us * (u1 - u0), v0 + vs * (v1 - v0));
          }
          buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }

    /* replace old meshes */
    this.disposeMeshes(c);
    const mk = (buf, mat, order) => {
      if (!buf.idx.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
      g.setIndex(buf.idx);
      const m = new THREE.Mesh(g, mat);
      m.position.set(cx * CS, 0, cz * CS);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      m.renderOrder = order;
      this.scene.add(m);
      c.meshes.push(m);
    };
    mk(S, this.mats.solid, 0);
    mk(G, this.mats.glass, 1);
    mk(Wt, this.mats.water, 2);
  }

  disposeMeshes(c) {
    for (const m of c.meshes) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    c.meshes.length = 0;
  }

  unloadMeshesAround(pcx, pcz, radius) {
    for (const c of this.chunks.values()) {
      if (!c.meshes.length) continue;
      if (Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) > radius) this.disposeMeshes(c);
    }
  }

  isMeshed(cx, cz) {
    const c = this.chunks.get(this.key(cx, cz));
    return c && c.meshes.length > 0;
  }
}
;try{console.log('VCMARK:world');}catch(e){}
