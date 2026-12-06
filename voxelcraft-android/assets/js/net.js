/* ============ LAN multiplayer sync (WebSocket) ============ */
'use strict';

const Net = (() => {
  let ws = null;
  let world = null, player = null, fx = {};
  let myName = 'Игрок';
  let myId = Math.random().toString(36).slice(2, 8);
  let connected = false;
  let sendT = 0;
  const remote = new Map();   // name -> {x,y,z,yaw,mesh,mats,tx}
  let scene = null;

  function connectedNow() { return connected; }

  function connect(url, name) {
    disconnect();
    myName = name || 'Игрок';
    try {
      ws = new WebSocket(url);
    } catch (e) { return false; }
    ws.onopen = () => {
      connected = true;
      ws.send(JSON.stringify({ t: 'name', name: myName, id: myId }));
      if (fx.onNetStatus) fx.onNetStatus(true);
    };
    ws.onclose = () => { connected = false; clearRemotes(); if (fx.onNetStatus) fx.onNetStatus(false); };
    ws.onerror = () => { connected = false; };
    ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.id === myId) return;                      // own echo
      if (m.t === 'pos') updateRemote(m);
      else if (m.t === 'edit' && world) {
        const [x, y, z] = m.k.split(',').map(Number);
        const list = world.setBlock(x, y, z, m.id);
        if (fx.rebuild) fx.rebuild(list);
      }
    };
    return true;
  }
  function disconnect() {
    if (ws) { try { ws.close(); } catch (e) { } }
    ws = null; connected = false;
    clearRemotes();
  }
  function clearRemotes() {
    for (const [, r] of remote) {
      fx.scene.remove(r.mesh);
      r.mesh.traverse ? null : 0;
      for (const ch of r.mesh.children) { ch.geometry.dispose(); const ms = Array.isArray(ch.material) ? ch.material : [ch.material]; for (const mm of ms) if (mm.map) mm.map.dispose(); mm.dispose(); }
    }
    remote.clear();
  }

  /* remote player model: head + body (Steve-style) */
  function drawPlayerTex(kind, name) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const x = c.getContext('2d');
    for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
      let r = 214, g = 164, b = 124;
      if (kind === 'body') {
        if (y < 10) { r = 60; g = 90; b = 200; } else { r = 46; g = 52; b = 96; }
      } else {
        if (y >= 12) { r = 90; g = 62; b = 40; }        // hair
      }
      const v = 0.9 + Math.random() * 0.2;
      x.fillStyle = `rgb(${r * v | 0},${g * v | 0},${b * v | 0})`;
      x.fillRect(xx, y, 1, 1);
    }
    if (kind === 'face') {
      x.fillStyle = '#ffffff'; x.fillRect(3, 6, 3, 3); x.fillRect(10, 6, 3, 3);
      x.fillStyle = '#3a5ac8'; x.fillRect(4, 7, 2, 2); x.fillRect(11, 7, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function updateRemote(m) {
    let r = remote.get(m.name);
    if (!r) {
      /* build humanoid remote player */
      const g = new THREE.Group();
      const faceT = drawPlayerTex('face'), bodyT = drawPlayerTex('body'), sideT = drawPlayerTex('side');
      const faceM = new THREE.MeshBasicMaterial({ map: faceT });
      const sideM = new THREE.MeshBasicMaterial({ map: sideT });
      const bodyM = new THREE.MeshBasicMaterial({ map: bodyT });
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5),
        [sideM, sideM, sideM, sideM, faceM, sideM]);
      head.position.y = 1.55;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 0.36), bodyM);
      body.position.y = 0.65;
      g.add(head); g.add(body);
      /* name tag sprite */
      const nc = document.createElement('canvas');
      nc.width = 256; nc.height = 64;
      const nx = nc.getContext('2d');
      nx.font = '44px monospace'; nx.textAlign = 'center';
      nx.fillStyle = 'rgba(0,0,0,0.45)'; nx.fillRect(0, 0, 256, 64);
      nx.fillStyle = '#fff'; nx.fillText(m.name, 128, 46);
      const nt = new THREE.CanvasTexture(nc);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: nt, transparent: true }));
      sprite.scale.set(1.6, 0.4, 1);
      sprite.position.y = 2.15;
      g.add(sprite);
      fx.scene.add(g);
      r = { mesh: g, x: m.x, y: m.y, z: m.z, yaw: m.yaw || 0 };
      remote.set(m.name, r);
    }
    r.tx = m.x; r.ty = m.y; r.tz = m.z; r.yaw = m.yaw || 0;
  }

  function send(t, extra) {
    if (!connected || !ws || ws.readyState !== 1) return;
    try { ws.send(JSON.stringify(Object.assign({ t, id: myId, name: myName }, extra))); } catch (e) { }
  }
  function sendPos(x, y, z, yaw) { send('pos', { x, y, z, yaw }); }
  function sendEdit(k, id) { send('edit', { k, id }); }

  function update(dt) {
    if (!connected || !fx.scene) return;
    /* send own position 10x/sec */
    sendT -= dt;
    if (sendT <= 0) {
      sendT = 0.1;
      sendPos(player.pos.x, player.pos.y, player.pos.z, player.yaw);
    }
    /* interpolate remotes */
    for (const [, r] of remote) {
      r.x += (r.tx - r.x) * Math.min(1, 10 * dt);
      r.y += (r.ty - r.y) * Math.min(1, 10 * dt);
      r.z += (r.tz - r.z) * Math.min(1, 10 * dt);
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.rotation.y = r.yaw;
    }
  }

  function init(deps) {
    world = deps.world; player = deps.player; fx = deps.fx; scene = deps.scene;
  }

  return { init, connect, disconnect, update, sendPos, sendEdit, connectedNow, get remoteCount() { return remote.size; } };
})();
