/* =========================================================
   Block Blast — game CORE (platform-independent)
   Shared by the browser game and the Android app.
   No DOM access here. Deterministic (seeded RNG) so that
   two devices simulate identical boards for LAN duels.
   ========================================================= */
"use strict";

const BB = (() => {

  /* ---------------- constants ---------------- */
  const GRID = 8;
  const TRAY = 3;

  const COLORS = {
    red:    "#f4506a",
    orange: "#ff9f43",
    yellow: "#ffd93d",
    green:  "#3ddc84",
    cyan:   "#35c3f3",
    blue:   "#5b7cfa",
    purple: "#b06af5",
    pink:   "#f368b3",
  };
  const COLOR_KEYS = Object.keys(COLORS);

  /* weighted shape catalogue: matrix rows of "1"/"0" */
  const SHAPES = [
    { m: ["1"],                       w: 2 },
    { m: ["11"],                      w: 3 },
    { m: ["1", "1"],                  w: 3 },
    { m: ["111"],                     w: 3 },
    { m: ["1", "1", "1"],             w: 3 },
    { m: ["1111"],                    w: 2 },
    { m: ["1", "1", "1", "1"],        w: 2 },
    { m: ["11111"],                   w: 1 },
    { m: ["1", "1", "1", "1", "1"],   w: 1 },
    { m: ["11", "11"],                w: 3 },
    { m: ["111", "111", "111"],       w: 1 },
    { m: ["111", "111"],              w: 1 },
    { m: ["11", "1"],                 w: 2 },
    { m: ["11", "01"],                w: 2 },
    { m: ["1", "11"],                 w: 2 },
    { m: ["01", "11"],                w: 2 },
    { m: ["100", "111"],              w: 2 },
    { m: ["001", "111"],              w: 2 },
    { m: ["111", "100"],              w: 2 },
    { m: ["111", "001"],              w: 2 },
    { m: ["10", "11", "01"],          w: 2 },
    { m: ["01", "11", "10"],          w: 2 },
    { m: ["111", "010"],              w: 2 },
    { m: ["010", "111"],              w: 2 },
    { m: ["10", "11", "10"],          w: 2 },
    { m: ["01", "11", "01"],          w: 2 },
  ];
  const SHAPE_TOTAL_WEIGHT = SHAPES.reduce((s, x) => s + x.w, 0);

  /* ---------------- seeded RNG (mulberry32) ---------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- state ---------------- */
  function emptyGrid() {
    return Array.from({ length: GRID }, () => Array(GRID).fill(null));
  }

  /* Draw one piece: consumes RNG in a FIXED order (shape roll, color roll)
     so every device simulating this state draws the same pieces. */
  function drawPiece(rng) {
    let r = rng() * SHAPE_TOTAL_WEIGHT;
    let shape = SHAPES[0].m;
    for (const s of SHAPES) {
      r -= s.w;
      if (r <= 0) { shape = s.m; break; }
    }
    const color = COLOR_KEYS[Math.floor(rng() * COLOR_KEYS.length)];
    return { m: shape, color };
  }

  function createState(seed) {
    const st = {
      seed: seed >>> 0,
      rng: null,
      grid: emptyGrid(),
      tray: [null, null, null],
      score: 0,
      combo: 0,
    };
    st.rng = mulberry32(seed);
    refillTray(st);
    return st;
  }

  function refillTray(st) {
    for (let i = 0; i < TRAY; i++) st.tray[i] = drawPiece(st.rng);
    st.combo = 0;
  }

  /* ---------------- grid ops ---------------- */
  function shapeCells(m) {
    const cells = [];
    m.forEach((row, y) => [...row].forEach((c, x) => { if (c === "1") cells.push([x, y]); }));
    return cells;
  }

  function shapeSize(m) {
    return { w: Math.max(...m.map((r) => r.length)), h: m.length };
  }

  function canPlace(grid, m, ox, oy) {
    for (const [x, y] of shapeCells(m)) {
      const gx = ox + x, gy = oy + y;
      if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) return false;
      if (grid[gy][gx]) return false;
    }
    return true;
  }

  function findFullLines(grid) {
    const rows = [], cols = [];
    for (let y = 0; y < GRID; y++) if (grid[y].every((c) => c)) rows.push(y);
    for (let x = 0; x < GRID; x++) {
      let full = true;
      for (let y = 0; y < GRID; y++) if (!grid[y][x]) { full = false; break; }
      if (full) cols.push(x);
    }
    return { rows, cols };
  }

  /* Place + score + clear. Returns summary. */
  function applyMove(st, slot, ox, oy) {
    const piece = st.tray[slot];
    if (!piece) return { ok: false, reason: "empty-slot" };
    if (!canPlace(st.grid, piece.m, ox, oy)) return { ok: false, reason: "cant-place" };

    const cells = shapeCells(piece.m);
    for (const [x, y] of cells) st.grid[oy + y][ox + x] = piece.color;
    st.tray[slot] = null;

    st.score += cells.length;

    const { rows, cols } = findFullLines(st.grid);
    const cleared = rows.length + cols.length;
    let pts = 0;
    if (cleared > 0) {
      st.combo++;
      const base = cleared * 10 * GRID;
      pts = base * (st.combo > 1 ? st.combo : 1);
      st.score += pts;
      const toClear = new Set();
      rows.forEach((y) => { for (let x = 0; x < GRID; x++) toClear.add(x + "," + y); });
      cols.forEach((x) => { for (let y = 0; y < GRID; y++) toClear.add(x + "," + y); });
      toClear.forEach((k) => {
        const [x, y] = k.split(",").map(Number);
        st.grid[y][x] = null;
      });
    } else {
      st.combo = 0;
    }

    if (st.tray.every((p) => p === null)) refillTray(st);

    return { ok: true, cells: cells.length, cleared, pts };
  }

  function hasAnyMove(st) {
    for (let slot = 0; slot < TRAY; slot++) {
      const p = st.tray[slot];
      if (!p) continue;
      for (let y = 0; y < GRID; y++)
        for (let x = 0; x < GRID; x++)
          if (canPlace(st.grid, p.m, x, y)) return true;
    }
    return false;
  }

  /* ---------------- bot AI ---------------- */
  /* Simulates a placement on a COPY of the grid and evaluates the result. */
  function simulate(grid, m, ox, oy, color) {
    const g = grid.map((row) => row.slice());
    const cells = shapeCells(m);
    for (const [x, y] of cells) g[oy + y][ox + x] = color;
    const { rows, cols } = findFullLines(g);
    const cleared = rows.length + cols.length;
    if (cleared > 0) {
      const toClear = new Set();
      rows.forEach((y) => { for (let x = 0; x < GRID; x++) toClear.add(x + "," + y); });
      cols.forEach((x) => { for (let y = 0; y < GRID; y++) toClear.add(x + "," + y); });
      toClear.forEach((k) => {
        const [x, y] = k.split(",").map(Number);
        g[y][x] = null;
      });
    }
    return { grid: g, cleared };
  }

  function evaluateGrid(g, cleared) {
    const heights = [];
    for (let x = 0; x < GRID; x++) {
      let h = 0;
      for (let y = 0; y < GRID; y++) if (g[y][x]) { h = GRID - y; break; }
      heights.push(h);
    }
    const maxHeight = Math.max(...heights);

    let holes = 0;
    for (let x = 0; x < GRID; x++) {
      let filled = false;
      for (let y = 0; y < GRID; y++) {
        if (g[y][x]) filled = true;
        else if (filled) holes++;
      }
    }

    let bumpiness = 0;
    for (let x = 0; x < GRID - 1; x++) bumpiness += Math.abs(heights[x] - heights[x + 1]);

    // compactness: filled cells that touch another filled cell
    let contacts = 0;
    for (let y = 0; y < GRID; y++)
      for (let x = 0; x < GRID; x++) {
        if (!g[y][x]) continue;
        if (x + 1 < GRID && g[y][x + 1]) contacts++;
        if (y + 1 < GRID && g[y + 1][x]) contacts++;
      }

    return (
      cleared * 1000 +
      contacts * 7 -
      holes * 60 -
      bumpiness * 8 -
      maxHeight * 6
    );
  }

  /* Pick the best move for a state. Returns {slot,x,y} or null. */
  function botChooseMove(st) {
    const candidates = [];
    for (let slot = 0; slot < TRAY; slot++) {
      const p = st.tray[slot];
      if (!p) continue;
      for (let y = 0; y < GRID; y++)
        for (let x = 0; x < GRID; x++) {
          if (!canPlace(st.grid, p.m, x, y)) continue;
          const sim = simulate(st.grid, p.m, x, y, p.color);
          candidates.push({ slot, x, y, score: evaluateGrid(sim.grid, sim.cleared) });
        }
    }
    if (!candidates.length) return null;
    candidates.sort((a, b) => b.score - a.score);
    const topCount = Math.min(3, candidates.length);
    const top = candidates.slice(0, topCount);
    // slight randomness among the top-3 so games differ
    return top[Math.floor(Math.random() * top.length)];
  }

  /* ---------------- duel controller ----------------
     roles: "A" (host / local player) and "B" (client / bot).
     Both devices simulate both boards from the same seeds, so
     states stay in sync as long as moves are broadcast.
     ------------------------------------------------- */
  function createDuel(opts) {
    const seedA = (opts.seedA >>> 0), seedB = (opts.seedB >>> 0);
    const d = {
      mode: opts.mode,                 // "bot" | "lan"
      myRole: opts.myRole || "A",      // who THIS device controls
      states: { A: createState(seedA), B: createState(seedB) },
      turn: "A",
      over: false,
      listeners: [],
    };
    d.state = (role) => d.states[role];
    d.myState = () => d.states[d.myRole];
    d.oppRole = () => (d.myRole === "A" ? "B" : "A");
    d.onChange = (fn) => d.listeners.push(fn);
    d.emit = (ev) => d.listeners.forEach((fn) => fn(ev));

    /* local player's move; returns {ok, applied} */
    d.tryMove = (slot, x, y) => {
      if (d.over || d.turn !== d.myRole) return { ok: false, reason: "not-your-turn" };
      const res = applyMove(d.states[d.myRole], slot, x, y);
      if (!res.ok) return res;
      d.endTurnChecks();
      d.emit({ type: "applied", role: d.myRole, slot, x, y, res });
      return res;
    };

    /* apply a remote move (from network); validates turn */
    d.applyRemoteMove = (role, slot, x, y) => {
      if (d.over) return { ok: false, reason: "over" };
      if (d.turn !== role) return { ok: false, reason: "out-of-turn" };
      const res = applyMove(d.states[role], slot, x, y);
      if (!res.ok) return res;
      d.endTurnChecks();
      d.emit({ type: "applied", role, slot, x, y, res, remote: true });
      return res;
    };

    /* pass turn if current player is stuck; detect game over.
       Emits: "pass" (per skipped player), then "turn" (next player)
       or "over" when nobody can move. */
    d.endTurnChecks = () => {
      d.turn = d.turn === "A" ? "B" : "A";
      let passes = 0;
      while (passes < 2 && !hasAnyMove(d.states[d.turn])) {
        d.emit({ type: "pass", role: d.turn });
        d.turn = d.turn === "A" ? "B" : "A";
        passes++;
      }
      if (passes >= 2) {
        d.over = true;
        d.emit({ type: "over" });
      } else {
        d.emit({ type: "turn", role: d.turn });
      }
    };

    /* summary for game-over screen */
    d.result = () => ({
      over: d.over,
      you: d.states[d.myRole].score,
      opp: d.states[d.oppRole()].score,
      winner:
        d.states[d.myRole].score > d.states[d.oppRole()].score ? "you" :
        d.states[d.myRole].score < d.states[d.oppRole()].score ? "opp" : "tie",
    });

    return d;
  }

  return {
    GRID, TRAY, COLORS, COLOR_KEYS, SHAPES,
    mulberry32, createState, refillTray,
    shapeCells, shapeSize, canPlace, findFullLines,
    applyMove, hasAnyMove,
    botChooseMove,
    createDuel,
  };
})();
