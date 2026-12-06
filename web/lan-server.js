#!/usr/bin/env node
/* ============================================================
   SHERIFGUN1 — tiny LAN relay server
   Run:  node lan-server.js [port]
   Then open index.html on any device on the same network and use
   the LAN MULTIPLAYER screen with:
     Server URL : ws://<this-computer-IP>:8787
     Room code  : SHERIFGUN1
   No dependencies. Node 16+.
   ============================================================ */
'use strict';
const http = require('http');
const crypto = require('crypto');

const PORT = parseInt(process.argv[2], 10) || 8787;

/* --- minimal WebSocket handshake + framing (no deps) --- */
function wsAccept(key) {
  return crypto.createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
}

function frame(payload) {
  const data = Buffer.from(payload);
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  header[0] = 0x81;                     // FIN + text
  return Buffer.concat([header, data]);
}

const rooms = new Map();               // room -> Set(client)
function broadcast(room, msg, except) {
  const set = rooms.get(room);
  if (!set) return;
  const buf = frame(JSON.stringify(msg));
  for (const c of set) {
    if (c === except) continue;
    try { c.socket.write(buf); } catch (e) {}
  }
}
function roomPlayers(room) {
  const out = {};
  for (const c of rooms.get(room) || []) out[c.id] = { name: c.name, host: !!c.host };
  return out;
}
function broadcastPlayers(room) { broadcast(room, { t: 'players', players: roomPlayers(room) }); }

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('SHERIFGUN1 LAN relay is running on port ' + PORT + '\n');
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + wsAccept(key) + '\r\n\r\n'
  );
  socket.setNoDelay(true);

  const client = { socket, id: null, room: null, name: 'Player', host: false };
  let buf = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      if (buf.length < 2) break;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) break;

      const mask = masked ? buf.slice(off, off + 4) : null;
      const payload = buf.slice(off + (masked ? 4 : 0), need);
      buf = buf.slice(need);

      if (opcode === 0x8) { socket.end(); return; }         // close
      if (opcode === 0x9) {                                  // ping
        socket.write(Buffer.from([0x8a, 0x00]));
        continue;
      }
      if (opcode !== 0x1) continue;                          // only text

      let str = '';
      for (let i = 0; i < payload.length; i++) {
        str += String.fromCharCode(payload[i] ^ (mask ? mask[i % 4] : 0));
      }
      let msg; try { msg = JSON.parse(Buffer.from(str, 'binary').toString('utf8')); } catch (e) { continue; }

      if (msg.t === 'join') {
        client.id = String(msg.id || Math.random().toString(36).slice(2));
        client.name = String(msg.name || 'Player').slice(0, 16);
        client.room = String(msg.room || 'SHERIFGUN1').slice(0, 24);
        client.host = !!msg.host;
        if (!rooms.has(client.room)) rooms.set(client.room, new Set());
        rooms.get(client.room).add(client);
        client.socket.write(frame(JSON.stringify({ t: 'welcome', room: client.room })));
        broadcastPlayers(client.room);
        console.log('[join]', client.name, '->', client.room, '(' + rooms.get(client.room).size + ' players)');
      } else if (msg.t === 'start' && client.room) {
        broadcast(client.room, { t: 'start', map: msg.map });
      } else if (msg.t === 'state' && client.room) {
        broadcast(client.room, { t: 'state', id: client.id,
          x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw, role: msg.role, alive: msg.alive }, client);
      }
    }
  });

  socket.on('close', () => {
    if (client.room && rooms.has(client.room)) {
      rooms.get(client.room).delete(client);
      if (rooms.get(client.room).size === 0) rooms.delete(client.room);
      else broadcastPlayers(client.room);
    }
    console.log('[left]', client.name);
  });
  socket.on('error', () => {});
});

server.listen(PORT, () => {
  const nets = require('os').networkInterfaces();
  const addrs = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) addrs.push(net.address);
    }
  }
  console.log('');
  console.log('  SHERIFGUN1 LAN relay');
  console.log('  -------------------------');
  console.log('  local : ws://localhost:' + PORT);
  addrs.forEach(a => console.log('  LAN   : ws://' + a + ':' + PORT));
  console.log('');
  console.log('  Open the game, press LAN MULTIPLAYER and use one of');
  console.log('  the URLs above as the Server URL.');
  console.log('');
});
