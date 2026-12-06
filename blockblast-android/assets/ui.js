/* =========================================================
   Block Blast — UI layer (browser + Android WebView)
   Screens: menu / game (solo, vs bot, LAN) / lobby.
   Uses BB core (core.js) and Net transports (net.js).
   ========================================================= */
"use strict";

/* ---------------- helpers ---------------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function showScreen(name) {
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === "screen-" + name));
}

function toast(msg, ms = 2200) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), ms);
}

/* ---------------- audio ---------------- */
let actx = null;
let soundOn = true;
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
  } catch (_) {}
}
const sfx = {
  pick:  () => beep(500, 0.06, "sine", 0.06),
  place: () => beep(320, 0.09, "square", 0.06),
  bad:   () => beep(140, 0.15, "sawtooth", 0.05),
  click: () => beep(700, 0.05, "sine", 0.05),
  clear: (n) => { for (let i = 0; i < Math.min(n, 4); i++) setTimeout(() => beep(520 + i * 160, 0.1, "sine", 0.07), i * 70); },
  win:   () => { [520, 660, 780, 990].forEach((f, i) => setTimeout(() => beep(f, 0.15, "sine", 0.07), i * 130)); },
  lose:  () => { [400, 300, 220, 150].forEach((f, i) => setTimeout(() => beep(f, 0.2, "sawtooth", 0.06), i * 160)); },
};

/* ---------------- rendering ---------------- */
function buildBoardDOM(el, mini) {
  el.innerHTML = "";
  for (let i = 0; i < BB.GRID * BB.GRID; i++) {
    const cell = document.createElement("div");
    cell.className = mini ? "mini-cell" : "cell";
    el.appendChild(cell);
  }
}

function paintBoard(el, st) {
  const children = el.children;
  for (let y = 0; y < BB.GRID; y++) {
    for (let x = 0; x < BB.GRID; x++) {
      const c = st.grid[y][x];
      const el2 = children[y * BB.GRID + x];
      if (c) {
        el2.classList.add("filled");
        el2.style.setProperty("--block-color", BB.COLORS[c]);
      } else {
        el2.classList.remove("filled", "preview", "preview-bad");
        el2.style.removeProperty("--block-color");
      }
    }
  }
}

function paintTray(trayEl, st, interactive) {
  trayEl.innerHTML = "";
  st.tray.forEach((p, i) => {
    const slot = document.createElement("div");
    slot.className = "slot" + (p && interactive ? "" : " dim");
    if (!p) { trayEl.appendChild(slot); return; }
    const { w, h } = BB.shapeSize(p.m);
    const piece = document.createElement("div");
    piece.className = "piece";
    piece.style.gridTemplateColumns = `repeat(${w}, 26px)`;
    piece.style.gridTemplateRows = `repeat(${h}, 26px)`;
    piece.style.setProperty("--block-color", BB.COLORS[p.color]);
    const filled = new Set(BB.shapeCells(p.m).map(([x, y]) => `${x},${y}`));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = document.createElement("div");
        if (filled.has(`${x},${y}`)) d.className = "mini";
        piece.appendChild(d);
      }
    if (interactive) piece.addEventListener("pointerdown", (e) => startDrag(e, i));
    slot.appendChild(piece);
    trayEl.appendChild(slot);
  });
}

/* mini tray for the opponent board */
function paintMiniTray(el, st) {
  el.innerHTML = "";
  st.tray.forEach((p) => {
    const d = document.createElement("div");
    d.className = "mini-tray-slot";
    if (p) {
      const { w, h } = BB.shapeSize(p.m);
      const piece = document.createElement("div");
      piece.className = "piece tiny";
      piece.style.gridTemplateColumns = `repeat(${w}, 7px)`;
      piece.style.gridTemplateRows = `repeat(${h}, 7px)`;
      piece.style.setProperty("--block-color", BB.COLORS[p.color]);
      const filled = new Set(BB.shapeCells(p.m).map(([x, y]) => `${x},${y}`));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const c = document.createElement("div");
          if (filled.has(`${x},${y}`)) c.className = "mini";
          piece.appendChild(c);
        }
      d.appendChild(piece);
    }
    el.appendChild(d);
  });
}

/* ---------------- drag & drop ---------------- */
let drag = null;
const ghostEl = $("#drag-ghost");

function startDrag(e, slotIndex) {
  console.log("[drag-start] slot=" + slotIndex);
  const G = window.__game;
  if (!G || G.busy || !G.canAct()) return;
  const st = G.myState();
  const p = st.tray[slotIndex];
  if (!p) return;

  const pieceEl = e.currentTarget;
  const { w, h } = BB.shapeSize(p.m);

  const c0 = G.boardEl.children[0].getBoundingClientRect();
  const c1 = G.boardEl.children[1].getBoundingClientRect();
  const CELL = Math.round(c0.width);
  const GAP = Math.round(c1.left - c0.left - c0.width);

  drag = {
    slotIndex, m: p.m, color: p.color, el: pieceEl, w, h,
    CELL: CELL + GAP,
    grabFracX: 0, grabFracY: 0,
  };

  const r = pieceEl.getBoundingClientRect();
  drag.grabFracX = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  drag.grabFracY = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));

  ghostEl.innerHTML = "";
  ghostEl.style.gridTemplateColumns = `repeat(${w}, ${CELL}px)`;
  ghostEl.style.gridTemplateRows = `repeat(${h}, ${CELL}px)`;
  ghostEl.style.setProperty("--block-color", BB.COLORS[p.color]);
  const filled = new Set(BB.shapeCells(p.m).map(([x, y]) => `${x},${y}`));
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
  window.addEventListener("pointercancel", onDragCancel);
}

function onDragCancel() {
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", onDragEnd);
  window.removeEventListener("pointercancel", onDragCancel);
  ghostEl.classList.remove("active");
  if (drag) {
    drag.el.classList.remove("dragging");
    drag = null;
  }
  // restore tray rendering
  const G = window.__game;
  if (G) G.refresh();
  sfx.bad();
}

function moveGhost(cx, cy) {
  const G = window.__game;
  const gw = drag.w * drag.CELL;
  const gh = drag.h * drag.CELL;
  ghostEl.style.left = `${cx - drag.grabFracX * gw}px`;
  ghostEl.style.top = `${cy - drag.grabFracY * gh}px`;

  const first = G.boardEl.children[0].getBoundingClientRect();
  const second = G.boardEl.children[1].getBoundingClientRect();
  const pitch = second.left - first.left;
  const topLeftX = cx - drag.grabFracX * gw;
  const topLeftY = cy - drag.grabFracY * gh;
  drag.tx = Math.round((topLeftX - first.left) / pitch);
  drag.ty = Math.round((topLeftY - first.top) / pitch);

  G.boardEl.querySelectorAll(".preview, .preview-bad").forEach((el) =>
    el.classList.remove("preview", "preview-bad"));
  for (const [x, y] of BB.shapeCells(drag.m)) {
    const gx = drag.tx + x, gy = drag.ty + y;
    if (gx < 0 || gy < 0 || gx >= BB.GRID || gy >= BB.GRID) continue;
    const ok = BB.canPlace(G.myState().grid, drag.m, drag.tx, drag.ty);
    G.boardEl.children[gy * BB.GRID + gx].classList.add(ok ? "preview" : "preview-bad");
  }
}

function onDragMove(e) {
  e.preventDefault();
  moveGhost(e.clientX, e.clientY);
}

function onDragEnd() {
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", onDragEnd);
  window.removeEventListener("pointercancel", onDragCancel);
  ghostEl.classList.remove("active");
  const G = window.__game;
  if (!drag) return;
  drag.el.classList.remove("dragging");
  G.boardEl.querySelectorAll(".preview, .preview-bad").forEach((el) =>
    el.classList.remove("preview", "preview-bad"));
  const d = drag;
  const firstRect = G.boardEl.children[0].getBoundingClientRect();
  const secondRect = G.boardEl.children[1].getBoundingClientRect();
  window.__cellInfo = { left: firstRect.left, top: firstRect.top, pitch: secondRect.left - firstRect.left };
  const drag2cellInfo = JSON.stringify(window.__cellInfo);
  drag = null;

  console.log("[drag-end] slot=" + d.slotIndex + " tx=" + d.tx + " ty=" + d.ty +
    " grab=" + d.grabFracX.toFixed(2) + "," + d.grabFracY.toFixed(2) +
    " cell=" + drag2cellInfo);
  if (d.tx === undefined) return;
  G.playerMove(d.slotIndex, d.tx, d.ty);
}

/* =========================================================
   GAME controller (all modes)
   ========================================================= */
class GameController {
  constructor() {
    this.boardEl = $("#board");
    this.oppBoardEl = $("#opp-board");
    this.oppWrap = $("#opp-wrap");
    this.trayEl = $("#tray");
    this.oppTrayEl = $("#opp-tray");
    this.best = Number(localStorage.getItem("blockblast.best") || 0);
  }

  canAct() {
    if (!this.duel) return true;               // solo
    return !this.duel.over && this.duel.turn === this.duel.myRole;
  }
  myState() {
    if (!this.duel) return this.solo;
    return this.duel.myState();
  }

  /* ---------- start modes ---------- */
  startSolo() {
    this.mode = "solo";
    this.duel = null;
    this.solo = BB.createState((Math.random() * 0xffffffff) >>> 0);
    this.enterGame({ duel: false, oppName: null });
  }

  startBot() {
    this.mode = "bot";
    this.duel = BB.createDuel({
      mode: "bot", myRole: "A",
      seedA: (Math.random() * 0xffffffff) >>> 0,
      seedB: (Math.random() * 0xffffffff) >>> 0,
    });
    this.duel.onChange((ev) => this.onDuelEvent(ev));
    this.enterGame({ duel: true, oppName: "Бот" });
    this.kickBotIfTurn();
  }

  startLan(role, seeds, oppName) {
    this.mode = "lan";
    this.duel = BB.createDuel({
      mode: "lan", myRole: role,
      seedA: seeds.seedA, seedB: seeds.seedB,
    });
    this.duel.onChange((ev) => this.onDuelEvent(ev));
    this.enterGame({ duel: true, oppName: oppName || "Соперник" });
  }

  enterGame({ duel, oppName }) {
    this.busy = false;
    this.over = false;
    $("#screen-game").classList.toggle("duel", !!duel);
    this.oppWrap.classList.toggle("hidden", !duel);
    $("#opp-name").textContent = oppName || "";
    $("#game-title").textContent =
      this.mode === "solo" ? "Одиночная игра" :
      this.mode === "bot" ? "Против бота" : "Игра по сети";
    buildBoardDOM(this.boardEl, false);
    buildBoardDOM(this.oppBoardEl, true);
    this.refresh();
    showScreen("game");
  }

  refresh() {
    const st = this.myState();
    paintBoard(this.boardEl, st);
    paintTray(this.trayEl, st, this.canAct());
    $("#score").textContent = st.score;
    if (this.mode === "solo") {
      if (st.score > this.best) {
        this.best = st.score;
        localStorage.setItem("blockblast.best", this.best);
      }
      $("#best").textContent = this.best;
    }
    if (this.duel) {
      const opp = this.duel.states[this.duel.oppRole()];
      paintBoard(this.oppBoardEl, opp);
      paintMiniTray(this.oppTrayEl, opp);
      $("#opp-score").textContent = opp.score;
      const turnEl = $("#turn-banner");
      if (this.duel.over) turnEl.textContent = "Игра окончена";
      else if (this.canAct()) turnEl.textContent = "Ваш ход";
      else turnEl.textContent = this.mode === "bot" ? "Бот думает…" : "Ход соперника…";
      turnEl.classList.toggle("my-turn", this.canAct());
    }
  }

  /* ---------- moves ---------- */
  playerMove(slot, x, y) {
    console.log("[playerMove] slot=" + slot + " x=" + x + " y=" + y + " mode=" + this.mode);
    if (this.over) return;
    if (this.duel) {
      const res = this.duel.tryMove(slot, x, y);
      if (!res.ok) { sfx.bad(); return; }
      if (this.mode === "lan") Net.send({ t: "move", slot, x, y });
    } else {
      const piece = this.solo.tray[slot];
      const cells = piece ? BB.shapeCells(piece.m).map(([dx, dy]) => [x + dx, y + dy]) : [];
      const res = BB.applyMove(this.solo, slot, x, y);
      if (!res.ok) { sfx.bad(); return; }
      this.repaintSolo(res, cells);
      if (res.cleared > 0) { sfx.clear(res.cleared); this.showCombo(res); }
      else sfx.place();
      this.refresh();
    }
  }

  /* repaint the board after a solo move, pulse the fresh cells */
  repaintSolo(res, cells) {
    const st = this.solo;
    paintBoard(this.boardEl, st);
    if (res.cleared === 0) {
      cells.forEach(([gx, gy]) => {
        const el = this.boardEl.children[gy * BB.GRID + gx];
        if (el && el.classList.contains("filled")) {
          el.classList.add("landed");
          setTimeout(() => el.classList.remove("landed"), 220);
        }
      });
    }
  }

  showCombo(res) {
    if (res.cleared > 0) {
      const c = $("#combo-banner");
      c.textContent = res.pts ? `+${res.pts}` : "ЛИНИЯ!";
      c.classList.remove("show");
      void c.offsetWidth;
      c.classList.add("show");
      setTimeout(() => c.classList.remove("show"), 1000);
    }
  }

  /* ---------- duel events ---------- */
  onDuelEvent(ev) {
    if (ev.type === "applied") {
      const board = ev.role === this.duel.myRole ? this.boardEl : this.oppBoardEl;
      paintBoard(board, this.duel.states[ev.role]);
      if (ev.role === this.duel.myRole) {
        paintTray(this.trayEl, this.duel.myState(), this.canAct());
        $("#score").textContent = this.duel.myState().score;
      } else {
        paintMiniTray(this.oppTrayEl, this.duel.states[this.duel.oppRole()]);
        $("#opp-score").textContent = this.duel.states[this.duel.oppRole()].score;
      }
      if (ev.res.cleared > 0) sfx.clear(ev.res.cleared);
      else sfx.place();
      if (ev.res.pts > 0 && ev.role === this.duel.myRole) this.showCombo(ev.res);
    } else if (ev.type === "turn") {
      this.refresh();
      if (this.mode === "bot" && ev.role === "B") this.kickBotIfTurn();
    } else if (ev.type === "pass") {
      if (ev.role === this.duel.myRole) toast("Нет ходов — пропуск");
      else toast("У соперника нет ходов — пропуск");
    } else if (ev.type === "over") {
      this.refresh();
      this.finishDuel();
    }
  }

  kickBotIfTurn() {
    if (this.mode !== "bot" || this.duel.over) return;
    if (this.duel.turn !== "B") return;
    this.busy = true;
    setTimeout(() => {
      this.busy = false;
      if (!this.duel || this.duel.over) return;
      const mv = BB.botChooseMove(this.duel.states.B);
      if (mv) this.duel.applyRemoteMove("B", mv.slot, mv.x, mv.y);
    }, 450 + Math.floor(Math.random() * 550));
  }

  finishDuel() {
    this.over = true;
    const r = this.duel.result();
    const panel = $("#over-panel");
    if (this.mode === "solo") {
      $("#over-title").textContent = "Игра окончена";
      $("#over-sub").textContent = "Ваш счёт";
      $("#over-score").textContent = this.solo.score;
      $("#over-detail").textContent = `Лучший: ${this.best}`;
      if (this.solo.score >= 10) sfx.lose();
    } else {
      $("#over-title").textContent =
        r.winner === "you" ? "Вы победили! 🎉" : r.winner === "opp" ? "Вы проиграли" : "Ничья";
      $("#over-sub").textContent = "Счёт";
      $("#over-score").textContent = `${r.you} : ${r.opp}`;
      $("#over-detail").textContent = `Вы ${r.you} — ${this.mode === "bot" ? "Бот" : "Соперник"} ${r.opp}`;
      r.winner === "you" ? sfx.win() : sfx.lose();
      if (this.mode === "lan") Net.send({ t: "bye" });
    }
    panel.classList.remove("hidden");
  }

  rematch() {
    $("#over-panel").classList.add("hidden");
    if (this.mode === "solo") this.startSolo();
    else if (this.mode === "bot") this.startBot();
    else if (this.mode === "lan") {
      if (Net.lan.myRole === "A") {
        const seeds = { seedA: (Math.random() * 0xffffffff) >>> 0, seedB: (Math.random() * 0xffffffff) >>> 0 };
        Net.send({ t: "start", seedA: seeds.seedA, seedB: seeds.seedB });
        this.startLan("A", seeds, Net.lan.peerName);
      } else toast("Ждём, когда хост начнёт заново…");
    }
  }
}

/* =========================================================
   App bootstrap
   ========================================================= */
window.__game = new GameController();
const G = window.__game;
console.log("[bb] ui loaded, bridge=" + (typeof window.BlockBlastBridge !== "undefined"));

/* hardware back button handling (Android) */
function goBackToMenu() {
  if (G.mode === "lan") { try { Net.send({ t: "bye" }); } catch (_) {} Net.lanStop(); }
  G.duel = null; G.solo = null;
  $("#over-panel").classList.add("hidden");
  showScreen("menu");
}
window.__onAndroidBack = function () {
  const gameActive = $("#screen-game").classList.contains("active");
  const lobbyActive = $("#screen-lobby").classList.contains("active");
  if (gameActive) { goBackToMenu(); return "true"; }
  if (lobbyActive) { Net.lanStop(); showScreen("menu"); return "true"; }
  return "false"; // menu — let Android finish the app
};

/* menu buttons */
$("#btn-solo").addEventListener("click", () => { sfx.click(); G.startSolo(); });
$("#btn-bot").addEventListener("click", () => { sfx.click(); G.startBot(); });
$("#btn-lan").addEventListener("click", () => { sfx.click(); showScreen("lobby"); Lobby.open(); });
$("#btn-menu-best").textContent = G.best;

/* game screen buttons */
$("#btn-back").addEventListener("click", () => { sfx.click(); goBackToMenu(); });
$("#btn-restart").addEventListener("click", () => { sfx.click(); G.rematch(); });
$("#btn-sound").addEventListener("click", () => {
  soundOn = !soundOn;
  $("#btn-sound").textContent = soundOn ? "🔊" : "🔇";
});
$("#btn-over-again").addEventListener("click", () => { sfx.click(); G.rematch(); });
$("#btn-over-menu").addEventListener("click", () => { sfx.click(); goBackToMenu(); });
