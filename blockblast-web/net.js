/* =========================================================
   Block Blast — networking & lobby
   Two transports, one game protocol:
   - Android: native bridge (UDP broadcast discovery + TCP),
     exposed as window.BlockBlastBridge (see MainActivity.java)
   - Browser: WebRTC DataChannel with manual offer/answer codes
   Game protocol (JSON objects):
     {t:"welcome", seedA, seedB, name}  host -> client, starts duel
     {t:"start", seedA, seedB}          host -> client, rematch
     {t:"move", slot, x, y}             a played move
     {t:"bye"}                          leaving
   ========================================================= */
"use strict";

const Net = (() => {
  const hasBridge = () => typeof window.BlockBlastBridge !== "undefined";

  const lan = {
    myRole: null,     // "A" on host, "B" on client
    peerName: "",
    active: false,
  };

  /* ---------- WebRTC (browser) ---------- */
  const wr = { pc: null, dc: null, onopen: null };

  function wrCleanup() {
    if (wr.dc) { try { wr.dc.close(); } catch (_) {} }
    if (wr.pc) { try { wr.pc.close(); } catch (_) {} }
    wr.pc = null; wr.dc = null;
  }

  function waitIce(pc) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === "complete") return resolve();
      const t = setTimeout(() => resolve(), 2500); // fallback timeout
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState === "complete") { clearTimeout(t); resolve(); }
      });
    });
  }

  function wrSetupChannel(dc, onOpen) {
    wr.dc = dc;
    dc.onopen = () => { lan.active = true; onOpen && onOpen(); };
    dc.onclose = () => { if (lan.active) Net.onDisconnected("Соединение закрыто"); };
    dc.onmessage = (e) => {
      try { Net.handleMessage(JSON.parse(e.data)); }
      catch (_) { console.warn("bad msg", e.data); }
    };
  }

  /* Create offer code (host step 1) */
  async function wrCreateOffer(onOpen) {
    wrCleanup();
    lan.active = false;
    const pc = new RTCPeerConnection(); // no STUN — LAN candidates
    wr.pc = pc;
    wrSetupChannel(pc.createDataChannel("bb"), onOpen);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIce(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }

  /* Accept the client's answer code (host step 2) */
  async function wrAcceptAnswer(code) {
    const desc = JSON.parse(atob(code.trim()));
    await wr.pc.setRemoteDescription(desc);
  }

  /* Join: paste host code, get answer code back */
  async function wrAcceptOffer(code, onOpen) {
    wrCleanup();
    lan.active = false;
    const pc = new RTCPeerConnection();
    wr.pc = pc;
    pc.ondatachannel = (e) => wrSetupChannel(e.channel, onOpen);
    const desc = JSON.parse(atob(code.trim()));
    await pc.setRemoteDescription(desc);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitIce(pc);
    return btoa(JSON.stringify(pc.localDescription));
  }

  /* ---------- unified send ---------- */
  function send(obj) {
    if (!lan.active) return;
    const s = JSON.stringify(obj);
    if (hasBridge()) window.BlockBlastBridge.send(s);
    else if (wr.dc && wr.dc.readyState === "open") wr.dc.send(s);
  }

  /* ---------- incoming message routing ---------- */
  function handleMessage(msg) {
    const G = window.__game;
    switch (msg.t) {
      case "welcome": {
        lan.peerName = msg.name || "Соперник";
        lan.myRole = "B"; // only the host sends "welcome"
        lan.active = true;
        Lobby.onConnected(true);
        G.startLan("B", { seedA: msg.seedA, seedB: msg.seedB }, lan.peerName);
        break;
      }
      case "start": {
        G.startLan("B", { seedA: msg.seedA, seedB: msg.seedB }, lan.peerName);
        break;
      }
      case "move": {
        if (!G.duel || G.mode !== "lan") break;
        const opp = G.duel.oppRole();
        G.duel.applyRemoteMove(opp, msg.slot, msg.x, msg.y);
        break;
      }
      case "bye": {
        Net.onDisconnected("Соперник вышел");
        break;
      }
    }
  }

  function onDisconnected(reason) {
    lan.active = false;
    lan.myRole = null;
    if (hasBridge()) window.BlockBlastBridge.stopAll();
    wrCleanup();
    const G = window.__game;
    if (G && G.mode === "lan") {
      G.duel = null;
      showScreen("menu");
    }
    toast(reason || "Соединение потеряно");
    Lobby.onDisconnected();
  }

  /* ---------- bridge event entry point (called from Java) ---------- */
  function bridgeEvent(json) {
    console.log("[bb] net event: " + json);
    let ev;
    try { ev = JSON.parse(json); } catch (_) { return; }
    switch (ev.ev) {
      case "host_started":
        Lobby.onHostStarted();
        break;
      case "discovered":
        Lobby.onDiscovered(ev.hosts || []);
        break;
      case "connected": {
        // we are host (someone joined us) or client (we joined host)
        lan.active = true;
        if (ev.role === "host") {
          lan.myRole = "A";
          lan.peerName = ev.peer || "Игрок";
          Lobby.onConnected(false);
          const seeds = {
            seedA: (Math.random() * 0xffffffff) >>> 0,
            seedB: (Math.random() * 0xffffffff) >>> 0,
          };
          send({ t: "welcome", seedA: seeds.seedA, seedB: seeds.seedB, name: Lobby.myName() });
          window.__game.startLan("A", seeds, lan.peerName);
        } else {
          Lobby.setStatus("Подключено! Ждём настройки игры…");
          // game starts when "welcome" arrives
        }
        break;
      }
      case "disconnected":
        onDisconnected(ev.message || "Соединение потеряно");
        break;
      case "error":
        Lobby.setStatus("Ошибка: " + (ev.message || "неизвестно"));
        break;
      case "message":
        try {
          const data = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
          handleMessage(data);
        } catch (e) { console.warn("[bb] bad message: " + e); }
        break;
    }
  }

  function lanStop() {
    if (hasBridge()) window.BlockBlastBridge.stopAll();
    wrCleanup();
    lan.active = false;
    lan.myRole = null;
  }

  /* global hook for Java bridge */
  window.bbNetEvent = bridgeEvent;

  return {
    hasBridge, lan, send, handleMessage, onDisconnected, lanStop,
    wrCreateOffer, wrAcceptAnswer, wrAcceptOffer,
  };
})();

/* =========================================================
   Lobby UI
   ========================================================= */
const Lobby = (() => {
  let myName = localStorage.getItem("blockblast.name") ||
    ("Игрок" + Math.floor(1000 + Math.random() * 9000));
  let discoveryOn = false;
  let hostCode = null;
  let pendingAnswerResolve = null;

  const el = (id) => document.getElementById(id);

  function myNameStr() { return myName; }

  function open() {
    el("lobby-name").value = myName;
    el("lan-android").classList.toggle("hidden", !Net.hasBridge());
    el("lan-browser").classList.toggle("hidden", Net.hasBridge());
    resetLobbyUi();
  }

  function resetLobbyUi() {
    el("lobby-status").textContent = "";
    el("host-list").innerHTML = "";
    el("wr-offer-out").value = "";
    el("wr-answer-in").value = "";
    el("wr-offer-in").value = "";
    el("wr-answer-out").value = "";
    discoveryOn = false;
    hostCode = null;
  }

  function setStatus(s) { el("lobby-status").textContent = s || ""; }

  /* ---------- Android LAN ---------- */
  function startHost() {
    saveName();
    if (Net.hasBridge()) {
      window.BlockBlastBridge.startHost(myName);
      setStatus("Создаём игру…");
    }
  }

  function onHostStarted() {
    setStatus("Игра создана. Ожидаем игрока… (друг должен быть в той же Wi-Fi сети)");
  }

  function toggleDiscovery(on) {
    discoveryOn = on;
    if (Net.hasBridge()) {
      if (on) window.BlockBlastBridge.startDiscovery();
      else window.BlockBlastBridge.stopDiscovery();
    }
    if (!on) el("host-list").innerHTML = "";
  }

  function onDiscovered(hosts) {
    if (!discoveryOn) return;
    const list = el("host-list");
    list.innerHTML = "";
    if (!hosts.length) {
      list.innerHTML = '<div class="host-item empty">Хосты не найдены…</div>';
      return;
    }
    hosts.forEach((h) => {
      const b = document.createElement("button");
      b.className = "host-item";
      b.innerHTML = `🎮 ${h.name} <span class="host-ip">${h.ip}</span>`;
      b.addEventListener("click", () => {
        saveName();
        setStatus("Подключаемся к " + h.name + "…");
        window.BlockBlastBridge.connect(h.ip, h.port, myName);
      });
      list.appendChild(b);
    });
  }

  function connectByIp() {
    saveName();
    let ip = el("manual-ip").value.trim();
    if (!ip) { setStatus("Введите IP адрес"); return; }
    let port = 47477;
    const m = ip.match(/^(.+):(\d+)$/);
    if (m) { ip = m[1]; port = Number(m[2]); }
    setStatus("Подключаемся к " + ip + ":" + port + "…");
    if (Net.hasBridge()) window.BlockBlastBridge.connect(ip, port, myName);
    else setStatus("Прямое подключение доступно в Android-приложении");
  }

  function onConnected(isClient) {
    setStatus(isClient ? "Подключено!" : "Игрок подключился!");
  }

  function onDisconnected() {
    setStatus("");
    resetLobbyUi();
  }

  /* ---------- Browser WebRTC ---------- */
  async function wrHost() {
    saveName();
    setStatus("Создаём код приглашения…");
    hostCode = await Net.wrCreateOffer(() => {
      // data channel open
      Lobby.onConnected(false);
      lan.peerName = "Друг";
      lan.myRole = "A";
      const seeds = {
        seedA: (Math.random() * 0xffffffff) >>> 0,
        seedB: (Math.random() * 0xffffffff) >>> 0,
      };
      Net.send({ t: "welcome", seedA: seeds.seedA, seedB: seeds.seedB, name: myName });
      window.__game.startLan("A", seeds, lan.peerName);
    });
    el("wr-offer-out").value = hostCode;
    setStatus("Отправьте код другу (любым мессенджером), затем вставьте его ответ ниже:");
  }

  async function wrAcceptAnswerCode() {
    const code = el("wr-answer-in").value;
    if (!code.trim()) { setStatus("Вставьте ответ друга"); return; }
    try {
      await Net.wrAcceptAnswer(code);
      setStatus("Ответ принят. Устанавливаем соединение…");
    } catch (e) {
      setStatus("Неверный код ответа");
    }
  }

  async function wrJoin() {
    saveName();
    const code = el("wr-offer-in").value;
    if (!code.trim()) { setStatus("Вставьте код приглашения"); return; }
    setStatus("Подключаемся…");
    try {
      const answer = await Net.wrAcceptOffer(code, () => {
        Lobby.onConnected(true);
        // game starts on "welcome" from host
      });
      el("wr-answer-out").value = answer;
      setStatus("Отправьте этот код обратно другу:");
    } catch (e) {
      setStatus("Неверный код приглашения");
    }
  }

  function saveName() {
    myName = el("lobby-name").value.trim() || myName;
    localStorage.setItem("blockblast.name", myName);
  }

  /* ---------- wire buttons ---------- */
  el("btn-host").addEventListener("click", startHost);
  el("btn-discover").addEventListener("click", () => {
    saveName();
    discoveryOn = true;
    toggleDiscovery(true);
    setStatus("Ищем игры в вашей сети…");
    el("host-list").innerHTML = '<div class="host-item empty">Поиск…</div>';
  });
  el("btn-manual").addEventListener("click", connectByIp);
  el("btn-lan-back").addEventListener("click", () => {
    toggleDiscovery(false);
    Net.lanStop();
    showScreen("menu");
  });
  el("btn-wr-host").addEventListener("click", wrHost);
  el("btn-wr-accept").addEventListener("click", wrAcceptAnswerCode);
  el("btn-wr-join").addEventListener("click", wrJoin);
  el("lobby-name").addEventListener("change", saveName);

  return {
    open, setStatus, onHostStarted, onDiscovered, onConnected, onDisconnected,
    myName: myNameStr,
  };
})();
