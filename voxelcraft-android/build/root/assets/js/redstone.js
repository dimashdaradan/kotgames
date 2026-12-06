/* ============ Redstone: signal, levers, TNT, pistons, lamps ============ */
'use strict';

const Redstone = (() => {

  const P = VCTextures.P;

  /* ---- extra tiles & block defs (registered at load, before atlas finalize) ---- */
  const findEntry = id => VCInvData.entries.find(e => e.id === 'minecraft:' + id);
  const idOf = id => { const e = findEntry(id); return e ? e.blockId : null; };
  const IDS = {
    dust: idOf('redstone'), torch: idOf('redstone_torch'), lever: idOf('lever'),
    lamp: idOf('redstone_lamp'), tnt: idOf('tnt'), piston: idOf('piston'),
    sticky: idOf('sticky_piston'), note: idOf('note_block'),
    day: idOf('daylight_detector'), target: idOf('target'),
    lampOn: 900, head: 901
  };
  if (IDS.lamp != null) {
    const t = VCTextures.addTile('rs:lamp_on', P.noise('#ffd873', 0.08));
    BLOCK_DEF[IDS.lampOn] = { name: 'Redstone Lamp (вкл)', tiles: [t, t, t, t, t, t], solid: true, opaque: true, ao: true, sound: 'stone' };
  }
  if (IDS.piston != null) {
    const pt = BLOCK_DEF[IDS.piston].tiles;
    BLOCK_DEF[IDS.head] = { name: 'Поршень (рука)', tiles: pt, solid: false, opaque: false, ao: false, shape: 'arm', sound: 'stone' };
  }

  /* mark redstone behaviour on defs */
  const mark = (id, type) => { if (id != null && BLOCK_DEF[id]) BLOCK_DEF[id].rs = type; };
  mark(IDS.dust, 'dust'); mark(IDS.torch, 'torch'); mark(IDS.lever, 'lever');
  mark(IDS.lamp, 'lamp'); mark(IDS.lampOn, 'lampOn'); mark(IDS.tnt, 'tnt');
  mark(IDS.piston, 'piston'); mark(IDS.sticky, 'piston'); mark(IDS.note, 'note');
  mark(IDS.day, 'day'); mark(IDS.target, 'target');
  IDS.repeater = idOf('repeater'); mark(IDS.repeater, 'repeater');
  IDS.comparator = idOf('comparator'); mark(IDS.comparator, 'comparator');
  IDS.observer = idOf('observer'); mark(IDS.observer, 'observer');
  IDS.lrod = idOf('lightning_rod'); mark(IDS.lrod, 'lightning_rod');
  IDS.dispenser = idOf('dispenser'); mark(IDS.dispenser, 'dispenser');
  IDS.dropper = idOf('dropper'); mark(IDS.dropper, 'dropper');
  IDS.sculkS = idOf('sculk_sensor'); mark(IDS.sculkS, 'sculkSensor');
  IDS.calibS = idOf('calibrated_sculk_sensor'); mark(IDS.calibS, 'sculkSensor');
  IDS.trapped = idOf('trapped_chest'); mark(IDS.trapped, 'trapped');
  for (const e of VCInvData.entries) {
    if (e.blockId == null) continue;
    const bare = VCInvData.bareOf(e.id);
    if (/_button$/.test(bare)) mark(e.blockId, 'button');
    else if (/_pressure_plate$/.test(bare) || /weighted_pressure_plate$/.test(bare)) mark(e.blockId, 'plate');
  }

  /* ---- state ---- */
  let world = null, player = null, fx = null;
  const S = new Map();          // "x,y,z" -> {type, on, until, facing, lit, pw}
  const power = new Map();      // dust key -> 0..15
  const primed = [];            // flying TNT entities
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const parseKey = k => k.split(',').map(Number);
  const now = () => performance.now();

  function init(deps) {
    world = deps.world; player = deps.player; fx = deps.fx;
    setInterval(tick, 150);
  }

  /* ---- registry hooks (called by main on place/break) ---- */
  function typeOfId(id) { const d = BLOCK_DEF[id]; return d && d.rs ? d.rs : null; }

  function onPlace(x, y, z, id, facing) {
    const type = typeOfId(id);
    if (!type) return;
    const st = { type, on: false, lit: false, pw: 0 };
    if (['piston', 'repeater', 'comparator', 'observer', 'dispenser', 'dropper'].includes(type)) {
      st.facing = (facing && facing.length === 3) ? facing.slice() : [0, 0, 1];
      st.sticky = (id === IDS.sticky);
    }
    if (type === 'torch') st.on = true;                       // redstone torch always powered
    if (type === 'observer' && st.facing) {
      st.lastFront = world ? world.getBlock(x + st.facing[0], y + st.facing[1], z + st.facing[2]) : 0;
    }
    S.set(key(x, y, z), st);
    tick();
  }

  function onBreak(x, y, z) {
    const k = key(x, y, z);
    const st = S.get(k);
    if (!st) return;
    if (st.type === 'piston') {                               // remove extended arm
      const f = st.facing || [0, 1, 0];
      const hk = key(x + f[0], y + f[1], z + f[2]);
      if (S.get(hk) && S.get(hk).type === 'head') {
        S.delete(hk);
        const list = world.setBlock(x + f[0], y + f[1], z + f[2], 0);
        if (fx.rebuild) fx.rebuild(list);
      }
    }
    S.delete(k);
  }

  function interact(x, y, z) {
    const st = S.get(key(x, y, z));
    if (!st) return false;
    if (st.type === 'lever') { st.on = !st.on; tick(); return true; }
    if (st.type === 'button' || st.type === 'target' || st.type === 'trapped') { st.on = true; st.until = now() + 1000; tick(); return true; }
    if (st.type === 'note') { fx.note(220 * Math.pow(2, ((x * 7 + z * 13) % 12) / 12)); return true; }
    return false;
  }

  /* ---- power simulation ---- */
  function isSourceOn(st) {
    switch (st.type) {
      case 'torch': return true;
      case 'lever': case 'plate': return !!st.on;
      case 'button': case 'target': return !!st.on && now() < (st.until || 0);
      case 'day': return fx.daylight() > 0.45;
      case 'repeater': case 'comparator': return !!st.on;
      case 'observer': case 'trapped': case 'sculkSensor': return !!st.on && now() < (st.until || 0);
      default: return false;
    }
  }

  function computeDust() {
    power.clear();
    const q = [];
    for (const [k, st] of S) if (isSourceOn(st)) q.push([k, 15]);
    while (q.length) {
      const [k, lvl] = q.pop();
      const [x, y, z] = parseKey(k);
      /* directional components emit only from their face */
      const cst = S.get(k);
      let dirs = DIRS;
      if (cst) {
        if (cst.type === 'repeater' || cst.type === 'comparator') {
          const f = cst.facing || [0, 0, 1];
          dirs = [f];
        } else if (cst.type === 'observer') {
          const f = cst.facing || [0, 0, 1];
          dirs = [[-f[0], -f[1], -f[2]]];
        }
      }
      for (const [dx, dy, dz] of dirs) {
        const nk = key(x + dx, y + dy, z + dz);
        const ns = S.get(nk);
        if (ns && ns.type === 'dust') {
          const cur = power.get(nk) || 0;
          if (lvl > cur) {
            power.set(nk, lvl);
            if (lvl > 1) q.push([nk, lvl - 1]);
          }
        }
      }
    }
  }

  function isPowered(x, y, z) {
    for (const [dx, dy, dz] of DIRS) {
      const nk = key(x + dx, y + dy, z + dz);
      const st = S.get(nk);
      if (st && isSourceOn(st)) return true;
      if ((power.get(nk) || 0) > 0) return true;
    }
    return false;
  }

  /* ---- TNT ---- */
  function prime(x, y, z, fuseMs = 1800) {
    const id = world.getBlock(x, y, z);
    if (!id) return;
    world.setBlock(x, y, z, 0);
    S.delete(key(x, y, z));
    const mesh = fx.makeBlockMesh(id);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    fx.scene.add(mesh);
    primed.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, vy: 1.6, t: fuseMs, mesh });
  }

  function explode(cx, cy, cz, R = 3.4) {
    const rebuild = new Set();
    for (let x = Math.floor(cx - R); x <= Math.floor(cx + R); x++) {
      for (let y = Math.max(1, Math.floor(cy - R)); y <= Math.min(CH - 1, cy + R); y++) {
        for (let z = Math.floor(cz - R); z <= Math.floor(cz + R); z++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
          if (Math.sqrt(dx * dx + dy * dy + dz * dz) > R - Math.random() * 0.8) continue;
          const id = world.getBlock(x, y, z);
          if (!id || id === B.BEDROCK || id === B.WATER) continue;
          if (BLOCK_DEF[id] && BLOCK_DEF[id].rs === 'tnt') { prime(x, y, z, 150 + Math.random() * 350); continue; }  // chain reaction
          const list = world.setBlock(x, y, z, 0);
          for (const c of list) rebuild.add(c[0] + ',' + c[1]);
          onBreak(x, y, z);
          if (Math.random() < 0.12) fx.burst(x, y, z, id);
        }
      }
    }
    if (rebuild.size) fx.rebuild([...rebuild].map(parseKey));
    fx.boom();
    /* knockback */
    const d = new THREE.Vector3(player.pos.x - cx, player.pos.y + 0.9 - cy, player.pos.z - cz);
    const len = d.length();
    if (len < R + 4) {
      d.normalize().multiplyScalar((1 - len / (R + 4)) * 20);
      d.y += (1 - len / (R + 4)) * 9;
      player.vel.add(d);
    }
  }

  /* ---- pistons ---- */
  function pistonUpdate(x, y, z, st, powered, rebuild) {
    const f = st.facing || [0, 1, 0];
    const fx2 = x + f[0], fy2 = y + f[1], fz2 = z + f[2];
    const fk = key(fx2, fy2, fz2);
    const headSt = S.get(fk);
    const headThere = headSt && headSt.type === 'head';
    const addC = (ax, az) => rebuild.add(Math.floor(ax / CS) + ',' + Math.floor(az / CS));

    if (powered && !headThere) {
      const bid = world.getBlock(fx2, fy2, fz2);
      if (bid === 0 || bid === B.WATER) {
        world.setBlock(fx2, fy2, fz2, IDS.head);
        S.set(fk, { type: 'head' });
        addC(fx2, fz2);
      } else if (defOf(bid).solid && bid !== B.BEDROCK) {
        const bx = fx2 + f[0], by = fy2 + f[1], bz = fz2 + f[2];
        const beyond = world.getBlock(bx, by, bz);
        if (!beyond || beyond === B.WATER) {           // push one block
          const st2 = S.get(fk);
          world.setBlock(bx, by, bz, bid);
          world.setBlock(fx2, fy2, fz2, IDS.head);
          S.delete(fk);
          if (st2) S.set(key(bx, by, bz), st2);
          S.set(fk, { type: 'head' });
          addC(fx2, fz2); addC(bx, bz);
        }
      }
    } else if (!powered && headThere) {
      const bx = fx2 + f[0], by = fy2 + f[1], bz = fz2 + f[2];
      const beyondBid = world.getBlock(bx, by, bz);
      if (st.sticky && beyondBid && defOf(beyondBid).solid && beyondBid !== B.BEDROCK) {
        const st2 = S.get(key(bx, by, bz));
        world.setBlock(fx2, fy2, fz2, beyondBid);      // pull back
        world.setBlock(bx, by, bz, 0);
        S.delete(fk);
        if (st2) { S.set(fk, st2); S.delete(key(bx, by, bz)); }
      } else {
        world.setBlock(fx2, fy2, fz2, 0);
        S.delete(fk);
      }
      addC(fx2, fz2);
    }
  }

  /* ---- main tick ---- */
  const projectiles = [];
  function tick() {
    if (!world || !fx || !fx.ready()) return;

    /* pressure plates under the player */
    const pbx = Math.floor(player.pos.x), pbz = Math.floor(player.pos.z);
    for (const [k, st] of S) {
      if (st.type !== 'plate') continue;
      const [x, y, z] = parseKey(k);
      st.on = (pbx === x && pbz === z && player.pos.y > y - 0.6 && player.pos.y < y + 1.7);
    }

    /* repeaters / comparators / lightning rods evaluate their inputs
       (several passes so chains of repeaters propagate) */
    for (let pass = 0; pass < 4; pass++) {
      computeDust();
      let changed = false;
      for (const [k, st] of S) {
        if (st.type !== 'repeater' && st.type !== 'comparator' && st.type !== 'lightning_rod') continue;
        const [x, y, z] = parseKey(k);
        let ix = x, iy = y, iz = z;
        if (st.type === 'lightning_rod') iy = y - 1;              // conducts bottom -> top
        else { const f = st.facing || [0, 0, 1]; ix = x - f[0]; iy = y - f[1]; iz = z - f[2]; }
        const ik = key(ix, iy, iz);
        const stIn = S.get(ik);
        const powered = (power.get(ik) || 0) > 0 || (stIn && isSourceOn(stIn));
        if (powered !== !!st.on) { st.on = powered; changed = true; }
      }
      if (!changed) break;
    }

    /* observers: pulse when the watched block changes */
    for (const [k, st] of S) {
      if (st.type !== 'observer') continue;
      const [x, y, z] = parseKey(k);
      const f = st.facing || [0, 0, 1];
      const cur = world.getBlock(x + f[0], y + f[1], z + f[2]);
      if (st.lastFront === undefined) st.lastFront = cur;
      if (cur !== st.lastFront) { st.lastFront = cur; st.on = true; st.until = now() + 250; }
      else if (st.on && now() >= (st.until || 0)) st.on = false;
    }

    /* sculk sensors: detect the player moving nearby */
    for (const [k, st] of S) {
      if (st.type !== 'sculkSensor') continue;
      const [x, y, z] = parseKey(k);
      const dx = player.pos.x - (x + 0.5), dy = player.pos.y - (y + 0.5), dz = player.pos.z - (z + 0.5);
      const near = (dx * dx + dy * dy + dz * dz) < 64 &&
                   Math.hypot(player.vel.x, player.vel.z) > 0.6 && !player.fly;
      if (near) { st.on = true; st.until = now() + 400; }
      else if (st.on && now() >= (st.until || 0)) st.on = false;
    }

    computeDust();

    const rebuild = new Set();
    for (const [k, st] of S) {
      const [x, y, z] = parseKey(k);
      switch (st.type) {
        case 'dust': {
          const pw = power.get(k) | 0;
          if (pw !== (st.pw || 0)) { st.pw = pw; rebuild.add(Math.floor(x / CS) + ',' + Math.floor(z / CS)); }
          break;
        }
        case 'lever': case 'button': case 'target': case 'torch': {
          const lit = isSourceOn(st) ? 1 : 0;
          if (lit !== (st.lit | 0)) { st.lit = lit; rebuild.add(Math.floor(x / CS) + ',' + Math.floor(z / CS)); }
          break;
        }
        case 'lamp': {
          const powered = isPowered(x, y, z);
          if (powered !== !!st.lit) {
            st.lit = powered;
            const list = world.setBlock(x, y, z, powered ? IDS.lampOn : IDS.lamp);
            for (const c of list) rebuild.add(c[0] + ',' + c[1]);
          }
          break;
        }
        case 'piston': {
          pistonUpdate(x, y, z, st, isPowered(x, y, z), rebuild);
          break;
        }
        case 'note': {
          const powered = isPowered(x, y, z);
          if (powered && !st.lit) fx.note(220 * Math.pow(2, ((x * 7 + z * 13) % 12) / 12));
          st.lit = powered;
          break;
        }
        case 'dispenser': case 'dropper': {
          const powered = isPowered(x, y, z);
          if (powered && !st.lit) {
            st.lit = true;
            const f = st.facing || [0, 0, 1];
            const fx3 = x + f[0], fy3 = y + f[1], fz3 = z + f[2];
            if (IDS.tnt != null && world.getBlock(fx3, fy3, fz3) === IDS.tnt) {
              prime(fx3, fy3, fz3, 100);                     // dispenses TNT!
            } else {
              /* fireball projectile */
              const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.35, 0.35, 0.35),
                new THREE.MeshBasicMaterial({ color: 0xff8830 }));
              mesh.position.set(x + 0.5 + f[0] * 0.7, y + 0.5 + f[1] * 0.7, z + 0.5 + f[2] * 0.7);
              fx.scene.add(mesh);
              projectiles.push({
                x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
                vx: f[0] * 14, vy: f[1] * 14 - 2, vz: f[2] * 14, mesh, t: 1600
              });
              fx.note(160);
            }
          } else if (!powered) st.lit = false;
          break;
        }
        case 'tnt': {
          const powered = isPowered(x, y, z);
          if (powered && !st.lit) { st.lit = true; prime(x, y, z, 1800); }
          break;
        }
      }
    }
    if (rebuild.size) fx.rebuild([...rebuild].map(parseKey));

    /* flying TNT */
    const dt = 0.15;
    for (let i = primed.length - 1; i >= 0; i--) {
      const e = primed[i];
      e.t -= dt * 1000;
      e.vy -= 22 * dt;
      let ny = e.y + e.vy * dt;
      if (defOf(world.getBlock(Math.floor(e.x), Math.floor(ny - 0.5), Math.floor(e.z))).solid) {
        ny = Math.floor(ny - 0.5) + 1.51;
        e.vy = 0;
      }
      e.y = ny;
      e.mesh.position.set(e.x, e.y, e.z);
      e.mesh.material.color.setScalar(Math.sin(e.t / 70) > 0 ? 2.2 : 0.7);
      if (e.t <= 0) {
        fx.scene.remove(e.mesh);
        e.mesh.geometry.dispose(); e.mesh.material.dispose();
        primed.splice(i, 1);
        explode(e.x, e.y, e.z);
      }
    }

    /* dispenser fireballs */
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.t -= dt * 1000;
      pr.vy -= 9 * dt;
      const nx = pr.x + pr.vx * dt, ny = pr.y + pr.vy * dt, nz = pr.z + pr.vz * dt;
      const hitBlock = defOf(world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz))).solid;
      if (hitBlock || pr.t <= 0) {
        fx.scene.remove(pr.mesh);
        pr.mesh.geometry.dispose(); pr.mesh.material.dispose();
        projectiles.splice(i, 1);
        explode(nx, ny, nz, 2.2);                          // fireball explosion
        continue;
      }
      pr.x = nx; pr.y = ny; pr.z = nz;
      pr.mesh.position.set(nx, ny, nz);
    }
  }

  /* query used by the mesher for dust/lever brightness */
  function powerQuery(x, y, z) {
    const k = key(x, y, z);
    const st = S.get(k);
    if (!st) return 0;
    if (st.type === 'dust') return power.get(k) | 0;
    return (st.type === 'torch' || st.lit || st.on) ? 15 : 0;
  }

  return {
    init, onPlace, onBreak, interact, powerQuery,
    isInteractive: (x, y, z) => { const st = S.get(key(x, y, z)); return !!st && ['lever', 'button', 'target', 'note', 'trapped'].includes(st.type); },
    explode,
    state: S
  };
})();
;try{console.log('VCMARK:redstone');}catch(e){}
