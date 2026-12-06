/* ============ Procedural pixel-art texture atlas (dynamic tiles) ============ */
'use strict';

const VCTextures = (() => {

  const TILE = 16;
  const COLS = 16;                 // atlas columns (rows grow as needed)

  let tilePainters = [];           // draw functions per tile index
  const tileCache = new Map();     // cache key -> tile index
  const avgColors = [];            // average RGB per tile (for particles)

  const hexToRgb = h => {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mix = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];

  /* ---- generic painters: return a draw(set, rnd) function ---- */

  const noise = (hex, amt = 0.12, darkChance = 0.06, darkAmt = 0.75) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 1 - amt + rnd() * amt * 2;
        if (rnd() < darkChance) v *= darkAmt;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const speckle = (baseHex, spotHex) => {
    const [r, g, b] = hexToRgb(baseHex);
    const [sr, sg, sb] = hexToRgb(spotHex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 0.88 + rnd() * 0.24;
        set(x, y, r * v, g * v, b * v);
      }
      for (let k = 0; k < 9; k++) {
        const x = (rnd() * 14) | 0, y = (rnd() * 14) | 0;
        const w = 1 + ((rnd() * 2) | 0), h = 1 + ((rnd() * 2) | 0);
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
          const v = 0.8 + rnd() * 0.4;
          set(x + dx, y + dy, sr * v, sg * v, sb * v);
        }
      }
    };
  };

  const metal = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 0.9 + rnd() * 0.14;
        const edge = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
        if (edge) v *= 0.72;
        const shine = (x + y >= 12 && x + y <= 16 && !edge) ? 1.12 : 1;
        set(x, y, r * v * shine, g * v * shine, b * v * shine);
      }
    };
  };

  const bricks = (hex, mortarHex) => {
    const [r, g, b] = hexToRgb(hex);
    const [mr, mg, mb] = mortarHex ? hexToRgb(mortarHex) : mix(hexToRgb(hex), [80, 80, 80], 0.45);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const row = (y / 4) | 0;
        const off = (row % 2) * 4;
        const mortar = (y % 4 === 3) || ((x + off) % 8 === 7);
        const v = 1 - 0.1 + rnd() * 0.2;
        if (mortar) set(x, y, mr * v, mg * v, mb * v);
        else set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const planks = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 1 - 0.09 + rnd() * 0.18;
        if (y % 4 === 3) v *= 0.62;
        if ((x * 13 + y * 5) % 16 === 0) v *= 0.85;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const logSide = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      const colV = [];
      for (let x = 0; x < TILE; x++) colV[x] = 0.78 + ((x * 53 + 11) % 7) / 20;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = colV[x] * (1 - 0.08 + rnd() * 0.16);
        if (rnd() < 0.03) v *= 0.7;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const logTop = (hex, barkHex) => {
    const [r, g, b] = hexToRgb(hex);
    const [br, bg, bb] = hexToRgb(barkHex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        const ring = (d | 0) % 2 === 0;
        const bark = d > 6.5;
        const v = 1 - 0.08 + rnd() * 0.16;
        const cc = bark ? [br, bg, bb] : ring ? [r, g, b] : mix([r, g, b], [br, bg, bb], 0.35);
        set(x, y, cc[0] * v, cc[1] * v, cc[2] * v);
      }
    };
  };

  const polished = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 0.95 + rnd() * 0.08;
        const border = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
        const inner = x === 1 || y === 1 || x === TILE - 2 || y === TILE - 2;
        if (border) v *= 0.78;
        else if (inner) v *= 1.05;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const chiseled = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 0.95 + rnd() * 0.08;
        const border = x < 2 || y < 2 || x > 13 || y > 13;
        const mid = x >= 4 && x <= 11 && y >= 4 && y <= 11;
        if (border) v *= 0.8;
        else if (mid) v *= (x === 4 || x === 11 || y === 4 || y === 11) ? 0.85 : 1.06;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const tilesPattern = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 0.92 + rnd() * 0.12;
        if (x === 7 || x === 15 || y === 7 || y === 15) v *= 0.7;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  const glassy = (hex, alpha = 150) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 1 - 0.06 + rnd() * 0.1;
        const edge = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
        set(x, y, r * v, g * v, b * v, edge ? 255 : alpha);
      }
      for (let i = 2; i < 7; i++) set(i, i, 255, 255, 255, Math.min(255, alpha + 60));
      for (let i = 9; i < 13; i++) set(i, i, 255, 255, 255, alpha);
    };
  };

  const leavesP = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const r2 = rnd();
        if (r2 < 0.13) { set(x, y, 0, 0, 0, 0); continue; }
        const v = 0.62 + rnd() * 0.55;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  /* ---- cross-plant painters (transparent background) ---- */

  const flower = (petalHex) => {
    const [pr, pg, pb] = hexToRgb(petalHex);
    return (set, rnd) => {
      for (let y = 8; y < 16; y++) set(7 + (y % 2 === 0 ? 1 : 0) * 0, y, 42, 104, 36);
      set(6, 10, 42, 104, 36); set(9, 12, 42, 104, 36);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 2) {
          const v = 0.8 + rnd() * 0.35;
          set(7 + dx, 5 + dy, pr * v, pg * v, pb * v);
        }
      }
      set(7, 5, 250, 240, 120); set(8, 5, 250, 240, 120);
    };
  };

  const sapling = () => (set, rnd) => {
    for (let y = 9; y < 16; y++) set(7, y, 92, 62, 34);
    for (let dy = 0; dy < 7; dy++) {
      const w = Math.max(1, 3 - Math.abs(3 - dy));
      for (let dx = -w; dx <= w; dx++) {
        if (rnd() < 0.85) {
          const v = 0.7 + rnd() * 0.5;
          set(7 + dx, 3 + dy, 40 * v, 108 * v, 34 * v);
        }
      }
    }
  };

  const tallGrass = (hex = '#5d9a3a') => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let i = 0; i < 9; i++) {
        const x = 1 + ((rnd() * 14) | 0);
        const h = 6 + ((rnd() * 8) | 0);
        for (let y = 15; y > 15 - h; y--) {
          const v = 0.7 + rnd() * 0.5;
          set(x + ((15 - y) > h * 0.6 && rnd() < 0.2 ? 1 : 0), y, r * v, g * v, b * v);
        }
      }
    };
  };

  const mushroomP = (capHex) => {
    const [cr, cg, cb] = hexToRgb(capHex);
    return (set, rnd) => {
      for (let y = 10; y < 16; y++) { set(7, y, 222, 214, 200); set(8, y, 205, 196, 182); }
      for (let dy = -2; dy <= 0; dy++) for (let dx = -4; dx <= 4; dx++) {
        const v = 0.85 + rnd() * 0.3;
        set(7 + dx, 8 + dy, cr * v, cg * v, cb * v);
      }
      for (const [dx, dy] of [[-3, -1], [0, -2], [3, -1], [1, 0], [-1, 0]]) set(7 + dx, 8 + dy, 240, 235, 225);
    };
  };

  const deadBushP = () => (set, rnd) => {
    for (let y = 9; y < 16; y++) set(7, y, 115, 84, 48);
    for (let i = 0; i < 7; i++) {
      let x = 7, y = 9 + ((rnd() * 3) | 0);
      const dx = rnd() < 0.5 ? -1 : 1;
      for (let k = 0; k < 4 + ((rnd() * 3) | 0); k++) {
        x += dx; y -= 1;
        if (x < 0 || x > 15 || y < 0) break;
        set(x, y, 115, 84, 48);
        if (rnd() < 0.4) set(x + dx, y, 96, 70, 40);
      }
    }
  };

  const vineP = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let i = 0; i < 7; i++) {
        const x = 1 + ((rnd() * 14) | 0);
        const h = 5 + ((rnd() * 9) | 0);
        for (let y = 15; y > 15 - h; y--) {
          const v = 0.7 + rnd() * 0.5;
          set(x, y, r * v, g * v, b * v);
          if (rnd() < 0.5) set(x + (rnd() < 0.5 ? -1 : 1), y, r * v * 0.9, g * v * 0.9, b * v * 0.9);
        }
      }
    };
  };

  /* ---- Minecraft-accurate painters (v2) ---- */

  /* ore: stone base + gem clusters (like MC ore texture) */
  const ore = (baseHex, spotHex) => {
    const [r, g, b] = hexToRgb(baseHex);
    const [sr, sg, sb] = hexToRgb(spotHex);
    const spots = [[3, 3, 2], [10, 4, 2], [5, 10, 1], [11, 11, 2]];
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 0.88 + rnd() * 0.24;
        set(x, y, r * v, g * v, b * v);
      }
      for (const [cx, cy, rad] of spots) {
        for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > rad) continue;
          const x = cx + dx, y = cy + dy;
          if (x < 0 || x >= TILE || y < 0 || y >= TILE) continue;
          const v = 0.85 + rnd() * 0.3;
          set(x, y, sr * v, sg * v, sb * v);
        }
        set(cx, Math.max(0, cy - rad - 1), Math.min(255, sr * 1.35), Math.min(255, sg * 1.35), Math.min(255, sb * 1.35));
      }
    };
  };

  /* gem block: faceted crystal surface (diamond, emerald, amethyst) */
  const gemBlock = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        let v = 0.88 + rnd() * 0.18;
        if (x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1) v *= 0.78;
        if ((x + y) % 7 === 0) v *= 1.3;
        if ((x - y + 16) % 9 === 0) v *= 0.85;
        set(x, y, r * v, g * v, b * v);
      }
    };
  };

  /* TNT: red with white band and dark marks */
  const tntP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = 0.9 + rnd() * 0.18;
      if (y >= 5 && y <= 10) set(x, y, 226 * v, 224 * v, 218 * v);
      else set(x, y, 168 * v, 44 * v, 36 * v);
    }
    for (const [x0, y0] of [[2, 6], [9, 6], [4, 8], [11, 8]]) {
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 2; dx++) set(x0 + dx, y0 + dy, 40, 34, 30);
    }
  };

  const furnaceP = () => (set, rnd) => {
    noise('#7c7c80', 0.1)(set, rnd);
    for (let y = 8; y < 14; y++) for (let x = 4; x < 12; x++) set(x, y, 26, 22, 20);
    for (let x = 5; x < 11; x++) set(x, 3, 30, 26, 24);
    for (let y = 9; y < 13; y++) for (let x = 5; x < 11; x++) if (rnd() < 0.4) set(x, y, 88, 44, 20);
  };

  const craftingP = () => (set, rnd) => {
    planks('#a86a32')(set, rnd);
    for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) {
      if (x === 1 || x === 4 || x === 7 || y === 1 || y === 4 || y === 7) set(x, y, 74, 48, 22);
    }
    for (let x = 9; x < 14; x++) set(x, 3, 122, 122, 126);
    for (let y = 2; y < 6; y++) set(12, y, 74, 48, 22);
  };

  const pumpkinP = (carved, jack) => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = (x % 4 < 2 ? 1 : 0.86) * (0.92 + rnd() * 0.14);
      set(x, y, 214 * v, 122 * v, 26 * v);
    }
    if (carved) {
      for (const [ex, ey] of [[3, 4], [10, 4]]) {
        set(ex, ey, 30, 20, 12); set(ex + 1, ey, 30, 20, 12);
        set(ex, ey + 1, 30, 20, 12); set(ex + 1, ey + 1, 30, 20, 12);
      }
      for (let x = 3; x < 13; x++) set(x, 9, 30, 20, 12);
      set(4, 10, 30, 20, 12); set(7, 10, 30, 20, 12); set(10, 10, 30, 20, 12); set(12, 10, 30, 20, 12);
      if (jack) for (const [x, y] of [[3, 4], [10, 4], [4, 9], [7, 9], [10, 9]]) set(x, y, 255, 200, 70);
    }
  };

  const melonP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const stripe = ((x / 2) | 0) % 2 === 0;
      const v = (stripe ? 1 : 0.6) * (0.9 + rnd() * 0.18);
      set(x, y, 96 * v, 158 * v, 58 * v);
    }
  };

  const cactusP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let v = 0.9 + rnd() * 0.16;
      if (x === 0 || x === TILE - 1) v *= 0.8;
      if ((x + 1) % 4 === 0) v *= 0.82;
      set(x, y, 58 * v, 122 * v, 40 * v);
    }
    for (let i = 0; i < 5; i++) set(2 + ((rnd() * 12) | 0), (rnd() * 16) | 0, 220, 230, 200);
  };

  const hayP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let v = 0.88 + rnd() * 0.2;
      if (y % 5 === 4) v *= 0.72;
      if ((x + ((y / 5) | 0) * 3) % 8 === 0) v *= 0.85;
      set(x, y, 214 * v, 178 * v, 58 * v);
    }
  };

  const slimeP = (hex) => (set, rnd) => {
    glassy(hex, 170)(set, rnd);
    for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) set(x, y, 0, 0, 0, 40);
  };

  const streaksP = (hex, accent) => {
    const [r, g, b] = hexToRgb(hex);
    const [ar, ag, ab] = hexToRgb(accent || '#4a2a6a');
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 0.8 + rnd() * 0.3;
        set(x, y, r * v, g * v, b * v);
      }
      for (let i = 0; i < 9; i++) {
        const x = (rnd() * 15) | 0, y = (rnd() * 16) | 0;
        set(x, y, ar, ag, ab);
        if (rnd() < 0.5) set(x + 1, y, ar * 0.7, ag * 0.7, ab * 0.7);
      }
    };
  };

  const glowP = () => (set, rnd) => {
    noise('#7a5c34', 0.15)(set, rnd);
    for (const [cx, cy, rad] of [[4, 4, 2], [11, 5, 2], [5, 11, 2], [12, 12, 1]]) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > rad) continue;
        set(cx + dx, cy + dy, 250, 226, 138);
      }
    }
  };

  const gravelP = () => (set, rnd) => {
    noise('#86868a', 0.08)(set, rnd);
    for (let i = 0; i < 9; i++) {
      const cx = 1 + ((rnd() * 14) | 0), cy = 1 + ((rnd() * 14) | 0), rad = 1 + ((rnd() * 2) | 0);
      const tone = 90 + ((rnd() * 90) | 0);
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > rad) continue;
        const v = 0.85 + rnd() * 0.3;
        set(cx + dx, cy + dy, tone * v, tone * v, (tone + 4) * v);
      }
    }
  };

  const coalBlockP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = 0.8 + rnd() * 0.25;
      set(x, y, 28 * v, 28 * v, 30 * v);
    }
    for (let i = 0; i < 5; i++) set((rnd() * 16) | 0, (rnd() * 16) | 0, 70, 70, 74);
  };


  const rsRepeaterP = () => (set, rnd) => {
    polished('#9a9a9e')(set, rnd);
    for (const [cx, cy] of [[5, 6], [10, 10]]) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(cx + dx, cy + dy, 200, 30, 30);
      set(cx, cy - 1, 255, 90, 90);
    }
    for (let x = 4; x < 12; x++) set(x, 2, 60, 60, 64);
  };
  const rsComparatorP = () => (set, rnd) => {
    polished('#9a9a9e')(set, rnd);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(8 + dx, 6 + dy, 200, 30, 30);
    set(8, 4, 200, 30, 30); set(8, 3, 255, 90, 90);
    for (let y = 9; y < 13; y++) set(8, y, 70, 50, 30);
  };
  const rsObserverFaceP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) set(x, y, 30, 34, 40);
    for (let y = 5; y < 8; y++) {
      for (let x = 3; x < 6; x++) set(x, y, 224, 228, 236);
      for (let x = 10; x < 13; x++) set(x, y, 224, 228, 236);
    }
    for (let x = 5; x < 11; x++) for (let y = 10; y < 13; y++) set(x, y, 18, 20, 24);
  };
  const rsDispenserP = (small) => (set, rnd) => {
    noise('#8a8a8e', 0.1)(set, rnd);
    const r = small ? 2 : 3;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r) set(7 + dx, 7 + dy, 20, 18, 16);
      else if (dx * dx + dy * dy <= (r + 1) * (r + 1)) set(7 + dx, 7 + dy, 58, 58, 62);
    }
  };
  const rsHopperP = () => (set, rnd) => {
    noise('#5a5a5e', 0.1)(set, rnd);
    for (let y = 2; y < 14; y++) {
      const half = Math.max(1, Math.round((14 - y) / 2) + 1);
      set(8 - half, y, 24, 24, 28); set(7 + half, y, 24, 24, 28);
    }
    for (let x = 2; x < 14; x++) set(x, 2, 24, 24, 28);
  };
  const rsPistonTopP = (sticky) => (set, rnd) => {
    noise('#9a9a9e', 0.08)(set, rnd);
    for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) {
      const v = 0.88 + rnd() * 0.2;
      if (sticky) set(x, y, 96 * v, 178 * v, 78 * v);
      else set(x, y, 156 * v, 118 * v, 64 * v);
    }
    if (sticky) for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) set(x, y, 70, 140, 60);
  };
  const rsNoteP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = 0.88 + rnd() * 0.2;
      set(x, y, 86 * v, 52 * v, 28 * v);
    }
    for (let y = 5; y < 8; y++) for (let x = 5; x < 8; x++) set(x, y, 240, 236, 224);
    for (let y = 2; y < 6; y++) set(8, y, 240, 236, 224);
    set(9, 2, 240, 236, 224); set(10, 3, 240, 236, 224);
  };
  const rsTargetP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      const v = 0.92 + rnd() * 0.12;
      if (d < 2) set(x, y, 176 * v, 46 * v, 38 * v);
      else if (d < 3.5) set(x, y, 238 * v, 234 * v, 228 * v);
      else if (d < 5) set(x, y, 176 * v, 46 * v, 38 * v);
      else if (d < 6.5) set(x, y, 238 * v, 234 * v, 228 * v);
      else set(x, y, 176 * v, 46 * v, 38 * v);
    }
  };
  const rsDaylightP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = 0.9 + rnd() * 0.15;
      set(x, y, 108 * v, 116 * v, 130 * v);
    }
    for (let y = 3; y < 8; y++) for (let x = 5; x < 11; x++) set(x, y, 250, 214, 96);
    for (let y = 8; y < 12; y++) for (let x = 7; x < 9; x++) set(x, y, 250, 214, 96);
  };
  const rsSculkWaveP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = 0.85 + rnd() * 0.25;
      set(x, y, 16 * v, 48 * v, 58 * v);
    }
    for (let x = 1; x < 15; x++) {
      const y1 = 5 + Math.round(Math.sin(x / 2) * 2);
      const y2 = 10 + Math.round(Math.sin(x / 2) * 2);
      set(x, y1, 160, 230, 225); set(x, y2, 120, 200, 200);
    }
  };
  const rsLeverP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const base = y >= 9;
      const inBase = base && x >= 4 && x <= 11;
      const v = 0.85 + rnd() * 0.25;
      set(x, y, (inBase ? 122 : 80) * v, (inBase ? 122 : 80) * v, (inBase ? 126 : 84) * v);
    }
    for (let i = 0; i < 6; i++) set(8 - (i >> 1), 13 - i, 96, 70, 40);
    for (let i = 0; i < 3; i++) set(5, 2 + i, 220, 40, 40);
    set(6, 2, 255, 90, 90);
  };
  const rsButtonP = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) set(x, y, 0, 0, 0, 0);
      for (let y = 5; y < 11; y++) for (let x = 3; x < 13; x++) {
        const edge = (x === 3 || x === 12 || y === 5 || y === 10);
        const v = 0.9 + rnd() * 0.15;
        set(x, y, r * v * (edge ? 0.72 : 1), g * v * (edge ? 0.72 : 1), b * v * (edge ? 0.72 : 1));
      }
      for (let x = 4; x < 12; x++) set(x, 6, Math.min(255, r * 1.15), Math.min(255, g * 1.15), Math.min(255, b * 1.15));
    };
  };
  const rsPlateP = (hex) => {
    const [r, g, b] = hexToRgb(hex);
    return (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const border = x < 2 || x > 13 || y < 2 || y > 13;
        const v = 0.9 + rnd() * 0.15;
        set(x, y, r * v * (border ? 0.7 : 1.05), g * v * (border ? 0.7 : 1.05), b * v * (border ? 0.7 : 1.05));
      }
    };
  };
  const rsDustP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const onCross = (x >= 6 && x <= 9) || (y >= 6 && y <= 9);
      const v = 0.8 + rnd() * 0.3;
      if (onCross) set(x, y, 190 * v, 30 * v, 30 * v);
      else set(x, y, 120 * v, 18 * v, 18 * v);
    }
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) {
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) set(x + dx, y + dy, 190, 30, 30);
    }
  };
  const rsTorchP = (tip) => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) set(x, y, 0, 0, 0, 0);
    for (let y = 6; y < 16; y++) for (let x = 6; x < 10; x++) {
      const v = 0.85 + rnd() * 0.25;
      set(x, y, 96 * v, 70 * v, 40 * v);
    }
    let tr = 255, tg = 226, tb = 138;
    if (tip === 'red') { tr = 240; tg = 60; tb = 40; }
    if (tip === 'soul') { tr = 90; tg = 210; tb = 224; }
    if (tip === 'copper') { tr = 240; tg = 130; tb = 60; }
    for (let y = 2; y < 6; y++) for (let x = 6; x < 10; x++) set(x, y, tr, tg, tb);
    set(7, 1, 255, Math.min(255, tg + 60), tb);
    set(8, 1, 255, Math.min(255, tg + 60), tb);
  };

  const rsBlockP = () => (set, rnd) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let v = 0.85 + rnd() * 0.25;
      if ((x + y) % 4 === 0) v *= 0.78;
      set(x, y, 190 * v, 24 * v, 24 * v);
    }
  };

  /* ---- registry ---- */

  function addTile(key, painter) {
    if (tileCache.has(key)) return tileCache.get(key);
    const idx = tilePainters.length;
    tilePainters.push(painter);
    tileCache.set(key, idx);
    return idx;
  }

  function finalize() {
    const ROWS = Math.max(2, Math.ceil(tilePainters.length / COLS));
    const W = TILE * COLS, H = TILE * ROWS;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, W, H);

    tilePainters.forEach((draw, i) => {
      const ox = (i % COLS) * TILE, oy = ((i / COLS) | 0) * TILE;
      const rnd = mulberry32(9871 + i * 7919);
      const set = (x, y, r, g, b, a = 255) => {
        if (x < 0 || x >= TILE || y < 0 || y >= TILE) return;
        ctx.fillStyle = `rgba(${Math.min(255, Math.max(0, r | 0))},${Math.min(255, Math.max(0, g | 0))},${Math.min(255, Math.max(0, b | 0))},${(a / 255).toFixed(3)})`;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      };
      draw(set, rnd);
      const img = ctx.getImageData(ox, oy, TILE, TILE).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let k = 0; k < img.length; k += 4) {
        if (img[k + 3] > 40) { r += img[k]; g += img[k + 1]; b += img[k + 2]; n++; }
      }
      n = Math.max(1, n);
      avgColors[i] = [r / n / 255, g / n / 255, b / n / 255];
    });

    /* uv table with half-texel inset */
    const uvTable = [];
    for (let i = 0; i < tilePainters.length; i++) {
      const cx = i % COLS, cy = (i / COLS) | 0;
      const iu = 0.5 / W, iv = 0.5 / H;
      uvTable[i] = [
        cx / COLS + iu, 1 - (cy + 1) / ROWS + iv,
        (cx + 1) / COLS - iu, 1 - cy / ROWS - iv
      ];
    }

    return { canvas, TILE, COLS, ROWS, avgColors, uvTable, count: tilePainters.length };
  }

  /* ================= base block tiles ================= */

  function buildBase() {
    const T = {};
    const add = (key, painter) => addTile(key, painter);
    T.GRASS_TOP = add('grass_top', noise('#64a838', 0.14, 0.12, 0.72));
    T.GRASS_SIDE = add('grass_side', (set, rnd) => {
      const dirt = noise('#866040', 0.16);
      dirt(set, rnd);
      for (let x = 0; x < TILE; x++) {
        const depth = 2 + ((x * 31 + 7) % 3);
        for (let y = 0; y < depth; y++) {
          const v = 1 - 0.15 + rnd() * 0.3;
          const f = y === depth - 1 ? 0.8 : 1;
          set(x, y, 100 * v * f, 168 * v * f, 62 * v * f);
        }
      }
    });
    T.DIRT = add('dirt', noise('#866040', 0.18, 0.06, 1.25));
    T.STONE = add('stone', noise('#808084', 0.10, 0.05, 0.78));
    T.COBBLE = add('cobble', (set, rnd) => {
      const base = noise('#4a4a4c', 0.1);
      base(set, rnd);
      const spots = [[2, 2, 4, 3], [9, 1, 5, 3], [1, 7, 5, 4], [8, 6, 3, 3], [12, 7, 3, 4], [3, 12, 5, 3], [10, 12, 5, 3]];
      for (const [sx, sy, w, h] of spots) {
        for (let y = sy; y < sy + h && y < TILE; y++) for (let x = sx; x < sx + w && x < TILE; x++) {
          const edge = (x === sx || y === sy || x === sx + w - 1 || y === sy + h - 1);
          const v = (1 - 0.12 + rnd() * 0.24) * (edge ? 0.72 : 1.05);
          set(x, y, 132 * v, 132 * v, 136 * v);
        }
      }
    });
    T.SAND = add('sand', noise('#dbcfa0', 0.10, 0.05, 0.85));
    T.LOG_SIDE = add('log_side', logSide('#6d5432'));
    T.LOG_TOP = add('log_top', logTop('#b19056', '#5e482b'));
    T.LEAVES = add('leaves', leavesP('#3a7626'));
    T.PLANKS = add('planks', planks('#b08c56'));
    T.GLASS = add('glass', glassy('#e1f0fa', 60));
    T.WATER = add('water', (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 1 - 0.12 + rnd() * 0.24;
        const ripple = (x + y * 3) % 11 === 0 ? 1.25 : 1;
        set(x, y, 45 * v * ripple, 90 * v * ripple, 198 * v * ripple, 200);
      }
    });
    T.BEDROCK = add('bedrock', (set, rnd) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = 0.5 + ((rnd() * 3) | 0) * 0.35;
        set(x, y, 62 * v, 62 * v, 66 * v);
      }
    });
    T.BRICKS = add('bricks', bricks('#96403a'));
    T.SNOW = add('snow', noise('#eef4fa', 0.05));
    T.ICE = add('ice', glassy('#9ecbf5', 210));
    return T;
  }

  return {
    TILE, COLS, addTile, finalize, buildBase,
    P: { noise, speckle, metal, bricks, planks, logSide, logTop, polished, chiseled, tilesPattern, glassy, leavesP, flower, sapling, tallGrass, mushroomP, deadBushP, vineP, ore, gemBlock, tntP, furnaceP, craftingP, pumpkinP, melonP, cactusP, hayP, slimeP, streaksP, glowP, gravelP, coalBlockP, rsBlockP, rsRepeaterP, rsComparatorP, rsObserverFaceP, rsDispenserP, rsHopperP, rsPistonTopP, rsNoteP, rsTargetP, rsDaylightP, rsSculkWaveP, rsLeverP, rsButtonP, rsPlateP, rsDustP, rsTorchP, hexToRgb, mix }
  };
})();
;try{console.log('VCMARK:textures');}catch(e){}
