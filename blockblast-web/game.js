/* =========================================================
   Block Blast — game logic
   8x8 grid, 3 tray pieces, drag & drop, line clearing,
   combos, score + persistent best score.
   ========================================================= */
"use strict";

/* ---------------- Constants ---------------- */
const GRID = 8;
const TRAY_SIZE = 3;
const BEST_KEY = "blockblast.best";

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

/* Shape catalogue. Each: id, matrix (array of row-strings), weight */
const SHAPES = [
  { m: ["1"],                       w: 2 },   // single
  { m: ["11"],                      w: 3 },   // 2 horizontal
  { m: ["1", "1"],                  w: 3 },   // 2 vertical
  { m: ["111"],                     w: 3 },   // 3 horizontal
  { m: ["1", "1", "1"],             w: 3 },   // 3 vertical
  { m: ["1111"],                    w: 2 },   // 4 horizontal
  { m: ["1", "1", "1", "1"],        w: 2 },   // 4 vertical
  { m: ["11111"],                   w: 1 },   // 5 horizontal
  { m: ["1", "1", "1", "1", "1"],   w: 1 },   // 5 vertical
  { m: ["11", "11"],                w: 3 },   // 2x2
  { m: ["111", "111", "111"],       w: 1 },   // 3x3
  { m: ["111", "111"],              w: 1 },   // 2x3
  { m: ["11", "1"],                 w: 2 },   // small L
  { m: ["11", "01"],                w: 2 },
  { m: ["1", "11"],                 w: 2 },
  { m: ["01", "11"],                w: 2 },
  { m: ["100", "111"],              w: 2 },   // big L
  { m: ["001", "111"],              w: 2 },
  { m: ["111", "100"],              w: 2 },
  { m: ["111", "001"],              w: 2 },
  { m: ["10", "11", "01"],          w: 2 },   // S / Z
  { m: ["01", "11", "10"],          w: 2 },
  { m: ["111", "010"],              w: 2 },   // T
  { m: ["010", "111"],              w: 2 },
  { m: ["10", "11", "10"],          w: 2 },
  { m: ["01", "11", "01"],          w: 2 },
];

/* ---------------- DOM ---------------- */
const boardEl = document.getElementById("board");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const comboEl = document.getElementById("combo-banner");
const slots = [...document.querySelectorAll(".slot")];
const ghostEl = document.getElementById("drag-ghost");
const gameOverEl = document.getElementById("game-over");
const finalScoreEl = document.getElementById("final-score");
const finalBestEl = document.getElementById("final-best");
const restartBtn = document.getElementById("restart-btn");
const playAgainBtn = document.getElementById("play-again-btn");
const soundBtn = document.getElementById("sound-btn");

/* ---------------- State ---------------- */
let grid;            // 8x8 array of null or color key
let pieces;          // array of length 3: {shape, color} or null
let score = 0;
let best = Number(localStorage.getItem(BEST_KEY) || 0);
let combo = 0;
let soundOn = true;
let busy = false;    // block input during clear animation

/* Drag state */
let drag = null;     // {slotIndex, piece, cells, grabX, grabY, w, h}

/* ---------------- Audio (WebAudio beeps) ---------------- */
let actx = null;
function beep(freq, dur = 0.08, type = "square", vol = 0.05) {
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + dur);
  } catch (_) { /* audio unavailable */ }
}

const sfx = {
  pick:   () => beep(500, 0.06, "sine", 0.06),
  place:  () => beep(320, 0.09, "square", 0.06),
  bad:    () => beep(140, 0.15, "sawtooth", 0.05),
  clear:  (n) => { for (let i = 0; i < n; i++) setTimeout(() => beep(520 + i * 160, 0.1, "sine", 0.07), i * 70); },
  over:   () => { [400, 300, 220, 150].forEach((f, i) => setTimeout(() => beep(f, 0.2, "sawtooth", 0.06), i * 160)); },
};

/* ---------------- Helpers ---------------- */
function randColor() {
  return COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];
}

function randShape() {
  const total = SHAPES.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const s of SHAPES) {
    r -= s.w;
    if (r <= 0) return s.m;
  }
  return SHAPES[0].m;
}

function shapeCells(m) {
  const cells = [];
  m.forEach((row, y) => [...row].forEach((c, x) => { if (c === "1") cells.push([x, y]); }));
  return cells;
}

function shapeSize(m) {
  return { w: Math.max(...m.map((r) => r.length)), h: m.length };
}

function canPlace(m, ox, oy) {
  for (const [x, y] of shapeCells(m)) {
    const gx = ox + x, gy = oy + y;
    if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) return false;
    if (grid[gy][gx]) return false;
  }
  return true;
}

function hasAnyMove() {
  return pieces.some((p) => {
    if (!p) return false;
    for (let y = 0; y < GRID; y++)
      for (let x = 0; x < GRID; x++)
        if (canPlace(p.shape, x, y)) return true;
    return false;
  });
}

/* ---------------- Board rendering ---------------- */
function buildBoard() {
  boardEl.innerHTML = "";
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = x;
      cell.dataset.y = y;
      boardEl.appendChild(cell);
    }
  }
}

function cellAt(x, y) {
  return boardEl.children[y * GRID + x];
}

function paintBoard() {
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const c = grid[y][x];
      const el = cellAt(x, y);
      if (c) {
        el.classList.add("filled");
        el.style.setProperty("--block-color", COLORS[c]);
      } else {
        el.classList.remove("filled", "preview", "preview-bad");
        el.style.removeProperty("--block-color");
      }
    }
  }
}

function paintTray() {
  slots.forEach((slot, i) => {
    slot.innerHTML = "";
    const p = pieces[i];
    if (!p) return;
    const { w, h } = shapeSize(p.shape);
    const piece = document.createElement("div");
    piece.className = "piece";
    piece.style.gridTemplateColumns = `repeat(${w}, 26px)`;
    piece.style.gridTemplateRows = `repeat(${h}, 26px)`;
    piece.style.setProperty("--block-color", COLORS[p.color]);

    // dense grid so gaps between cells show as empty space
    const filled = new Set(shapeCells(p.shape).map(([x, y]) => `${x},${y}`));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (filled.has(`${x},${y}`)) {
          const b = document.createElement("div");
          b.className = "mini";
          piece.appendChild(b);
        } else {
          const sp = document.createElement("div");
          piece.appendChild(sp);
        }
      }
    }
    piece.addEventListener("pointerdown", (e) => startDrag(e, i));
    slot.appendChild(piece);
  });
}

/* ---------------- Drag & drop ---------------- */
function startDrag(e, slotIndex) {
  if (busy) return;
  const p = pieces[slotIndex];
  if (!p) return;

  const pieceEl = e.currentTarget;
  const { w, h } = shapeSize(p.shape);

  // measure real board cell size + gap so the ghost matches the grid exactly
  const c0 = cellAt(0, 0).getBoundingClientRect();
  const c1 = cellAt(1, 0).getBoundingClientRect();
  const CELL = Math.round(c0.width);
  const GAP = Math.round(c1.left - c0.left - c0.width);

  drag = {
    slotIndex,
    shape: p.shape,
    color: p.color,
    el: pieceEl,
    w, h,
    CELL: CELL + GAP,
    grabFracX: 0, // where inside the piece the pointer is (0..1)
    grabFracY: 0,
  };

  const r = pieceEl.getBoundingClientRect();
  drag.grabFracX = (e.clientX - r.left) / r.width;
  drag.grabFracY = (e.clientY - r.top) / r.height;

  // build ghost
  ghostEl.innerHTML = "";
  ghostEl.style.gridTemplateColumns = `repeat(${w}, ${CELL}px)`;
  ghostEl.style.gridTemplateRows = `repeat(${h}, ${CELL}px)`;
  ghostEl.style.setProperty("--block-color", COLORS[p.color]);
  const filled = new Set(shapeCells(p.shape).map(([x, y]) => `${x},${y}`));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = document.createElement("div");
      if (filled.has(`${x},${y}`)) d.className = "mini";
      ghostEl.appendChild(d);
    }
  ghostEl.classList.add("active");

  pieceEl.classList.add("dragging");
  sfx.pick();
  moveGhost(e.clientX, e.clientY);
  window.addEventListener("pointermove", onDragMove);
  window.addEventListener("pointerup", onDragEnd);
}

function moveGhost(cx, cy) {
  const gw = drag.w * drag.CELL;
  const gh = drag.h * drag.CELL;
  // pointer stays where it was inside the piece
  ghostEl.style.left = `${cx - drag.grabFracX * gw}px`;
  ghostEl.style.top = `${cy - drag.grabFracY * gh}px`;

  // target grid cell = board cell under the ghost's top-left corner cell
  const first = cellAt(0, 0).getBoundingClientRect();
  const second = cellAt(1, 0).getBoundingClientRect();
  const pitch = second.left - first.left; // cell width + gap, in real pixels
  const topLeftX = cx - drag.grabFracX * gw;
  const topLeftY = cy - drag.grabFracY * gh;

  drag.tx = Math.round((topLeftX - first.left) / pitch);
  drag.ty = Math.round((topLeftY - first.top) / pitch);

  showPreview();
}

function onDragMove(e) {
  e.preventDefault();
  moveGhost(e.clientX, e.clientY);
}

function showPreview() {
  // clear previous preview
  boardEl.querySelectorAll(".preview, .preview-bad").forEach((el) =>
    el.classList.remove("preview", "preview-bad")
  );
  if (drag.ty === undefined) return;
  const ok = canPlace(drag.shape, drag.tx, drag.ty);
  for (const [x, y] of shapeCells(drag.shape)) {
    const gx = drag.tx + x, gy = drag.ty + y;
    if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) continue;
    cellAt(gx, gy).classList.add(ok ? "preview" : "preview-bad");
  }
}

function onDragEnd(e) {
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", onDragEnd);
  ghostEl.classList.remove("active");
  boardEl.querySelectorAll(".preview, .preview-bad").forEach((el) =>
    el.classList.remove("preview", "preview-bad")
  );

  if (!drag) return;
  const { slotIndex, shape, tx, ty } = drag;
  drag.el.classList.remove("dragging");
  const d = drag;
  drag = null;

  if (tx !== undefined && canPlace(shape, tx, ty)) {
    placePiece(shape, tx, ty, d.color);
    pieces[slotIndex] = null;
    // animate: hide the tray piece
    const pieceEl = slots[slotIndex].querySelector(".piece");
    if (pieceEl) pieceEl.classList.add("used");

    setTimeout(() => {
      if (pieces.every((p) => p === null)) refillTray();
    }, 150);
  } else {
    sfx.bad();
    paintTray(); // restore
  }
}

/* ---------------- Placing & clearing ---------------- */
function placePiece(shape, ox, oy, color) {
  for (const [x, y] of shapeCells(shape)) {
    grid[oy + y][ox + x] = color;
  }
  sfx.place();
  for (const [x, y] of shapeCells(shape)) {
    const el = cellAt(ox + x, oy + y);
    el.classList.add("landed");
    setTimeout(() => el.classList.remove("landed"), 220);
  }
  paintBoard();
  updateScore(shapeCells(shape).length);

  const cleared = clearLines();
  if (cleared > 0) handleClear(cleared);
  else combo = 0;

  if (!hasAnyMove()) setTimeout(gameOver, cleared ? 700 : 350);
}

function findFullLines() {
  const rows = [], cols = [];
  for (let y = 0; y < GRID; y++)
    if (grid[y].every((c) => c)) rows.push(y);
  for (let x = 0; x < GRID; x++) {
    let full = true;
    for (let y = 0; y < GRID; y++) if (!grid[y][x]) { full = false; break; }
    if (full) cols.push(x);
  }
  return { rows, cols };
}

function clearLines() {
  const { rows, cols } = findFullLines();
  const n = rows.length + cols.length;
  if (n === 0) return 0;

  const toClear = new Set();
  rows.forEach((y) => { for (let x = 0; x < GRID; x++) toClear.add(`${x},${y}`); });
  cols.forEach((x) => { for (let y = 0; y < GRID; y++) toClear.add(`${x},${y}`); });

  busy = true;
  toClear.forEach((key) => {
    const [x, y] = key.split(",").map(Number);
    const el = cellAt(x, y);
    el.classList.add("clearing");
  });

  sfx.clear(Math.min(n, 4));

  setTimeout(() => {
    toClear.forEach((key) => {
      const [x, y] = key.split(",").map(Number);
      grid[y][x] = null;
      const el = cellAt(x, y);
      el.classList.remove("clearing", "filled");
      el.style.removeProperty("--block-color");
    });
    busy = false;
  }, 300);

  return n;
}

function handleClear(lines) {
  combo++;
  const base = lines * 10 * GRID; // each line = 80 pts
  const comboMult = combo > 1 ? combo : 1;
  const pts = base * comboMult;
  score += pts;
  updateScore(0);

  if (combo > 1) {
    comboEl.textContent = `COMBO x${combo}!  +${pts}`;
    comboEl.classList.remove("show");
    void comboEl.offsetWidth; // restart animation
    comboEl.classList.add("show");
    setTimeout(() => comboEl.classList.remove("show"), 1200);
  }
}

function updateScore(placedCells) {
  if (placedCells) score += placedCells;
  score = Math.max(0, score);
  scoreEl.textContent = score;
  scoreEl.classList.remove("bump");
  void scoreEl.offsetWidth;
  scoreEl.classList.add("bump");
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, best);
    bestEl.textContent = best;
  }
}

/* ---------------- Tray management ---------------- */
function refillTray() {
  pieces = Array.from({ length: TRAY_SIZE }, () => ({
    shape: randShape(),
    color: randColor(),
  }));
  combo = 0;
  paintTray();
}

/* ---------------- Game over / restart ---------------- */
function gameOver() {
  sfx.over();
  finalScoreEl.textContent = score;
  finalBestEl.textContent = `Best: ${best}`;
  gameOverEl.classList.remove("hidden");
}

function restart() {
  gameOverEl.classList.add("hidden");
  score = 0;
  combo = 0;
  busy = false;
  scoreEl.textContent = "0";
  bestEl.textContent = best;
  grid = Array.from({ length: GRID }, () => Array(GRID).fill(null));
  buildBoard();
  paintBoard();
  refillTray();
}

/* ---------------- Init ---------------- */
soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? "🔊 Sound" : "🔇 Muted";
});
restartBtn.addEventListener("click", restart);
playAgainBtn.addEventListener("click", restart);

bestEl.textContent = best;
restart();
