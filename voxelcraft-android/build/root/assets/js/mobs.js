/* ============ Mobs: zombie, skeleton, spider, creeper (night) ============ */
'use strict';

const Mobs = (() => {

  let world = null, player = null, fx = null;
  let opts = { dmgMult: 1, cap: 6, interval: 4, hardcore: false };
  const mobs = [];      // {type,x,y,z,vy,hp,mesh,t,shootCd,fuse,dirT,dirX,dirZ,onGround}
  const arrows = [];
  let spawnT = 0;
  const TYPES = {
    zombie:  { w: 0.6, h: 1.85, hp: 10, speed: 2.3, dmg: 3, melee: true },
    skeleton:{ w: 0.55, h: 1.85, hp: 8,  speed: 2.0, dmg: 3, ranged: true },
    spider:  { w: 1.1, h: 0.8,  hp: 8,  speed: 3.4, dmg: 2, melee: true },
    creeper: { w: 0.6, h: 1.7,  hp: 10, speed: 2.5, dmg: 0, melee: false, fuse: true },
    /* passive animals (day) */
    cow:     { w: 0.9, h: 1.3,  hp: 8,  speed: 1.5, passive: true },
    pig:     { w: 0.8, h: 0.9,  hp: 8,  speed: 1.7, passive: true },
    sheep:   { w: 0.8, h: 1.2,  hp: 8,  speed: 1.6, passive: true },
    chicken: { w: 0.4, h: 0.7,  hp: 4,  speed: 1.8, passive: true },
    /* water */
    fish:    { w: 0.4, h: 0.3,  hp: 3,  speed: 1.8, passive: true, swim: true },
    drowned: { w: 0.6, h: 1.85, hp: 10, speed: 1.7, dmg: 3, melee: true, swim: true },
    bot:     { w: 0.6, h: 1.8,  hp: 20, speed: 2.2, friendly: true, humanoid: true },
  };

  /* ---- generated skins ---- */
  /* ---- hand-drawn Minecraft-style skins: face + body + side ---- */
  function draw16(fn) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const x = c.getContext('2d');
    const px = (a, b, r, g, bl, a2 = 255) => {
      x.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${a2 / 255})`;
      x.fillRect(a, b, 1, 1);
    };
    fn(px, x);
    return c;
  }
  const faceMakers = {
    zombie(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.8 + Math.random() * 0.3;
        px(xx, y, 62 * v, 128 * v, 62 * v);
      }
      px(2, 0, 30, 70, 30); px(13, 0, 30, 70, 30);                       // ears
      for (let yy = 3; yy < 5; yy++) { px(3, yy, 10, 16, 10); px(4, yy, 10, 16, 10); px(11, yy, 10, 16, 10); px(12, yy, 10, 16, 10); }
      px(6, 6, 22, 52, 22); px(7, 6, 22, 52, 22); px(8, 6, 22, 52, 22); px(9, 6, 22, 52, 22);
      px(6, 7, 30, 66, 30); px(9, 7, 30, 66, 30);
    },
    skeleton(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.85 + Math.random() * 0.25;
        px(xx, y, 198 * v, 200 * v, 206 * v);
      }
      for (let yy = 3; yy < 6; yy++) { px(3, yy, 40, 40, 46); px(4, yy, 40, 40, 46); px(11, yy, 40, 40, 46); px(12, yy, 40, 40, 46); }
      px(7, 6, 60, 60, 66); px(8, 6, 60, 60, 66);
      for (let xx = 3; xx < 13; xx += 2) { px(xx, 9, 60, 60, 66); px(xx, 10, 60, 60, 66); }
    },
    creeper(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const r = Math.random();
        const g = r < 0.3 ? 44 : r < 0.6 ? 100 : 148;
        const v = 0.8 + Math.random() * 0.3;
        px(xx, y, 42 * v, g * v, 42 * v);
      }
      for (let yy = 4; yy < 6; yy++) for (let xx = 3; xx < 6; xx++) px(xx, yy, 12, 12, 12);
      for (let yy = 4; yy < 6; yy++) for (let xx = 10; xx < 13; xx++) px(xx, yy, 12, 12, 12);
      for (let yy = 6; yy < 9; yy++) for (let xx = 6; xx < 10; xx++) px(xx, yy, 12, 12, 12);
      for (let yy = 9; yy < 13; yy++) { px(5, yy, 12, 12, 12); px(10, yy, 12, 12, 12); }
      px(6, 9, 12, 12, 12); px(9, 9, 12, 12, 12);
    },
    drowned(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.8 + Math.random() * 0.3;
        px(xx, y, 46 * v, 108 * v, 118 * v);
      }
      for (let yy = 3; yy < 5; yy++) { px(3, yy, 8, 24, 26); px(4, yy, 8, 24, 26); px(11, yy, 8, 24, 26); px(12, yy, 8, 24, 26); }
      for (let xx = 2; xx < 14; xx += 3) { px(xx, 8, 24, 60, 60); px(xx, 9, 24, 60, 60); }
    },
    spider(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.65 + Math.random() * 0.45;
        px(xx, y, 36 * v, 32 * v, 40 * v);
      }
      for (const [a, b] of [[4, 5], [11, 5]]) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) px(a + dx, b + dy, 210, 30, 30);
      for (const [a, b] of [[2, 8], [6, 8], [9, 8], [13, 8]]) px(a, b, 180, 20, 20);
    },
    pig(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.9 + Math.random() * 0.2;
        px(xx, y, 236 * v, 154 * v, 154 * v);
      }
      for (let yy = 5; yy < 7; yy++) { px(3, yy, 30, 30, 34); px(4, yy, 240, 240, 240); px(11, yy, 30, 30, 34); px(12, yy, 240, 240, 240); }
      for (let yy = 9; yy < 13; yy++) for (let xx = 5; xx < 11; xx++) px(xx, yy, 216, 120, 120);
      px(6, 10, 120, 60, 60); px(9, 10, 120, 60, 60);
    },
    cow(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const patch = (xx < 5 && y < 6) || (xx > 10 && y > 9);
        const v = 0.85 + Math.random() * 0.25;
        px(xx, y, (patch ? 226 : 106) * v, (patch ? 222 : 72) * v, (patch ? 214 : 52) * v);
      }
      px(0, 0, 226, 222, 214); px(1, 0, 226, 222, 214); px(14, 0, 226, 222, 214); px(15, 0, 226, 222, 214);
      for (let yy = 5; yy < 7; yy++) { px(3, yy, 24, 24, 28); px(4, yy, 24, 24, 28); px(11, yy, 24, 24, 28); px(12, yy, 24, 24, 28); }
      for (let yy = 10; yy < 14; yy++) for (let xx = 4; xx < 12; xx++) px(xx, yy, 226, 214, 200);
      px(6, 12, 110, 60, 60); px(9, 12, 110, 60, 60);
    },
    sheep(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.9 + Math.random() * 0.2;
        const face = xx >= 4 && xx <= 11 && y >= 6;
        if (face) px(xx, y, 214 * v, 178 * v, 138 * v);
        else px(xx, y, 238 * v, 238 * v, 234 * v);
      }
      for (let yy = 8; yy < 10; yy++) { px(5, yy, 30, 30, 34); px(6, yy, 30, 30, 34); px(9, yy, 30, 30, 34); px(10, yy, 30, 30, 34); }
    },
    chicken(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const v = 0.9 + Math.random() * 0.2;
        px(xx, y, 242 * v, 240 * v, 234 * v);
      }
      for (let yy = 5; yy < 7; yy++) { px(4, yy, 28, 28, 32); px(5, yy, 28, 28, 32); px(11, yy, 28, 28, 32); px(12, yy, 28, 28, 32); }
      for (let yy = 7; yy < 9; yy++) for (let xx = 6; xx < 10; xx++) px(xx, yy, 236, 150, 50);
      for (let yy = 9; yy < 11; yy++) for (let xx = 7; xx < 9; xx++) px(xx, yy, 210, 50, 40);
    },
    bot(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        let r = 214, g = 164, b = 124;                      // skin
        if (y >= 6 && y < 12) { r = 60; g = 90; b = 200; }  // blue shirt
        if (y >= 12) { r = 46; g = 52; b = 96; }            // dark pants
        const v = 0.9 + Math.random() * 0.2;
        px(xx, y, r * v, g * v, b * v);
      }
      for (let yy = 4; yy < 6; yy++) { px(3, yy, 40, 40, 60); px(4, yy, 40, 40, 60); px(11, yy, 40, 40, 60); px(12, yy, 40, 40, 60); }
      for (let xx = 5; xx < 11; xx++) px(xx, 7, 90, 60, 40);
    },
    fish(px) {
      for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
        const belly = y > 10;
        const v = 0.85 + Math.random() * 0.25;
        px(xx, y, (belly ? 160 : 60) * v, (belly ? 190 : 130) * v, (belly ? 210 : 190) * v);
      }
      for (let xx = 0; xx < 5; xx++) for (let y = 4; y < 12; y++) px(xx, y, 30, 70, 110);
      for (let yy = 5; yy < 7; yy++) { px(10, yy, 250, 250, 250); px(11, yy, 12, 12, 16); }
    },
    drowned: null,
  };

  function drawBody(type) {
    return draw16((px) => {
      if (type === 'zombie') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const shirt = y < 10;
          const v = 0.85 + Math.random() * 0.25;
          px(xx, y, (shirt ? 42 : 62) * v, (shirt ? 110 : 128) * v, (shirt ? 128 : 62) * v);
        }
      } else if (type === 'skeleton') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const v = 0.85 + Math.random() * 0.25;
          px(xx, y, 196 * v, 198 * v, 204 * v);
        }
        for (let y = 1; y < 16; y += 3) for (let xx = 0; xx < 16; xx++) px(xx, y, 90, 90, 96);
      } else if (type === 'drowned') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const v = 0.85 + Math.random() * 0.25;
          px(xx, y, 34 * v, 96 * v, 104 * v);
        }
        for (let y = 1; y < 16; y += 3) for (let xx = 0; xx < 16; xx++) px(xx, y, 24, 60, 60);
      } else if (type === 'creeper' || type === 'spider' || type === 'fish') {
        const maker = faceMakers[type];
        maker(px);
      } else if (type === 'cow') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const patch = (xx < 6 && y < 6) || (xx > 9 && y > 10);
          const v = 0.85 + Math.random() * 0.25;
          px(xx, y, (patch ? 226 : 106) * v, (patch ? 222 : 72) * v, (patch ? 214 : 52) * v);
        }
      } else if (type === 'pig') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const v = 0.9 + Math.random() * 0.2;
          px(xx, y, 236 * v, 154 * v, 154 * v);
        }
      } else if (type === 'sheep') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const v = 0.9 + Math.random() * 0.2;
          px(xx, y, 238 * v, 238 * v, 234 * v);
        }
      } else if (type === 'bot') {
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          let r = 214, g = 164, b = 124;
          if (y >= 6 && y < 12) { r = 60; g = 90; b = 200; }
          if (y >= 12) { r = 46; g = 52; b = 96; }
          const v = 0.9 + Math.random() * 0.2;
          px(xx, y, r * v, g * v, b * v);
        }
      } else { /* chicken */
        for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) {
          const v = 0.9 + Math.random() * 0.2;
          px(xx, y, 242 * v, 240 * v, 234 * v);
        }
        for (let y = 10; y < 16; y++) for (let xx = 5; xx < 11; xx++) px(xx, y, 210, 50, 40);
      }
    });
  }

  function makeSkinTex(type, kind) {
    const t = new THREE.CanvasTexture(draw16(kind === 'face' ? faceMakers[type] : () => drawBody(type)));
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const skins = {};
  function skin(type, kind) {
    const k = type + kind;
    if (!skins[k]) skins[k] = makeSkinTex(type, kind);
    return skins[k];
  }

  function createMobMesh(type) {
    const T = TYPES[type];
    const faceM = new THREE.MeshBasicMaterial({ map: skin(type, 'face') });
    const sideM = new THREE.MeshBasicMaterial({ map: skin(type, 'side') });
    const bodyM = new THREE.MeshBasicMaterial({ map: skin(type, 'body') });
    const g = new THREE.Group();
    const humanoid = ['zombie', 'skeleton', 'creeper', 'drowned', 'cow', 'pig', 'sheep', 'chicken', 'bot'].includes(type);
    if (humanoid) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5),
        [sideM, sideM, sideM, sideM, faceM, sideM]);
      head.position.y = T.h - 0.27;
      const body = new THREE.Mesh(new THREE.BoxGeometry(T.w, T.h - 0.5, T.w * 0.6), bodyM);
      body.position.y = (T.h - 0.5) / 2;
      g.add(head); g.add(body);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(T.w, T.h, T.w), faceM);
      body.position.y = T.h / 2;
      g.add(body);
    }
    return g;
  }
  function setMobColor(m, scalar) {
    for (const ch of m.mesh.children) {
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mm of mats) mm.color.setScalar(scalar);
    }
  }

  function init(deps) {
    world = deps.world; player = deps.player; fx = deps.fx;
  }
  function setDifficulty(diff, hardcore, mode) {
    /* creative: no hostile mobs at all */
    if (mode === 'creative') { opts = { dmgMult: 0, cap: 0, interval: 999, hardcore: false }; return; }
    const mult = { easy: 0.7, medium: 1, hardcore: 1.35 }[diff] || 1;
    opts = { dmgMult: mult, cap: { easy: 3, medium: 6, hardcore: 10 }[diff] || 6,
             interval: { easy: 6, medium: 4, hardcore: 3 }[diff] || 4, hardcore: !!hardcore };
  }
  function reset() {
    for (const m of mobs) { fx.scene.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
    mobs.length = 0;
    for (const a of arrows) { fx.scene.remove(a.mesh); a.mesh.geometry.dispose(); a.mesh.material.dispose(); }
    arrows.length = 0;
    spawnT = 0;
  }

  function spawn(type, x, y, z) {
    const T = TYPES[type];
    const mesh = createMobMesh(type);
    mesh.position.set(x, y + T.h / 2, z);
    fx.scene.add(mesh);
    mobs.push({ type, x, y, z, vy: 0, hp: T.hp, mesh, t: 0, shootCd: 1 + Math.random() * 2,
                fuse: -1, dirT: 0, dirX: 0, dirZ: 0, onGround: false, hurt: 0 });
  }

  function trySpawn() {
    if (!player) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 14 + Math.random() * 10;
    const x = Math.floor(player.pos.x + Math.cos(ang) * dist);
    const z = Math.floor(player.pos.z + Math.sin(ang) * dist);
    const y = world.heightAt(x, z) + 1;
    if (y <= 1 || world.getBlock(x, y, z) !== 0) return;
    const r = Math.random();
    const type = r < 0.35 ? 'zombie' : r < 0.6 ? 'skeleton' : r < 0.8 ? 'spider' : 'creeper';
    spawn(type, x + 0.5, y, z + 0.5);
  }

  function spawnBots(n) {
    if (!player) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = player.pos.x + Math.cos(a) * 3, z = player.pos.z + Math.sin(a) * 3;
      const y = world.heightAt(Math.floor(x), Math.floor(z)) + 1;
      spawn('bot', x + 0.5, y, z + 0.5);
    }
  }

  /* passive animals spawn during the day */
  let animalT = 0, fishT = 0, drownedT = 0;
  function trySpawnAnimal() {
    if (!player) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 14;
    const x = Math.floor(player.pos.x + Math.cos(ang) * dist);
    const z = Math.floor(player.pos.z + Math.sin(ang) * dist);
    const y = world.heightAt(x, z) + 1;
    if (y <= WATER_Y + 1 || world.getBlock(x, y, z) !== 0) return;
    if (world.getBlock(x, y - 1, z) !== 1) return;   // needs grass
    const r = Math.random();
    const type = r < 0.3 ? 'cow' : r < 0.55 ? 'pig' : r < 0.8 ? 'sheep' : 'chicken';
    spawn(type, x + 0.5, y, z + 0.5);
  }
  function findWaterSpot() {
    for (let a = 0; a < 10; a++) {
      const x = Math.floor(player.pos.x + (Math.random() * 40 - 20));
      const z = Math.floor(player.pos.z + (Math.random() * 40 - 20));
      for (let y = WATER_Y; y >= 6; y--) {
        if (world.getBlock(x, y, z) === B.WATER && world.getBlock(x, y + 1, z) === B.WATER &&
            world.getBlock(x, y - 1, z) === B.WATER) return { x: x + 0.5, y: y + 0.5, z: z + 0.5 };
      }
    }
    return null;
  }
  function trySpawnFish() {
    if (!player) return;
    const spot = findWaterSpot();
    if (spot) spawn(Math.random() < 0.7 ? 'fish' : 'drowned', spot.x, spot.y, spot.z);
  }
  function trySpawnDrowned() {
    if (!player) return;
    const spot = findWaterSpot();
    if (spot) spawn('drowned', spot.x, spot.y, spot.z);
  }

  function hit(mob, dmg, dirX, dirZ) {
    mob.hp -= dmg;
    mob.hurt = 0.25;
    if (TYPES[mob.type].passive) mob.fleeT = 4;   // animals run away
    mob.vy = 4;
    mob.x += dirX * 0.6; mob.z += dirZ * 0.6;
    fx.sfx('hit', 0);
    if (mob.hp <= 0) kill(mob);
  }
  function kill(mob) {
    const i = mobs.indexOf(mob);
    if (i < 0) return;
    fx.burst(Math.floor(mob.x), Math.floor(mob.y), Math.floor(mob.z), 2);
    fx.scene.remove(mob.mesh);
    for (const ch of mob.mesh.children) {
      ch.geometry.dispose();
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mm of mats) mm.dispose();
    }
    mobs.splice(i, 1);
  }

  /* ray-sphere test for player attacks */
  function raycastHit(origin, dir, maxDist) {
    let best = null, bestT = maxDist;
    for (const m of mobs) {
      const T = TYPES[m.type];
      const cx = m.x - origin.x, cy = (m.y + T.h / 2) - origin.y, cz = m.z - origin.z;
      const t = cx * dir.x + cy * dir.y + cz * dir.z;
      if (t < 0 || t > bestT) continue;
      const dx = cx - dir.x * t, dy = cy - dir.y * t, dz = cz - dir.z * t;
      if (dx * dx + dy * dy + dz * dz < 0.55) { best = m; bestT = t; }
    }
    return best;
  }

  function damagePlayer(n) { if (fx.damagePlayer) fx.damagePlayer(n); }

  function update(dt, dayl) {
    if (!world || !fx || !fx.ready()) return;

    /* spawn hostile mobs at night */
    spawnT -= dt;
    if (dayl < 0.25 && spawnT <= 0 && mobs.length < opts.cap) {
      spawnT = opts.interval;
      trySpawn();
    }
    /* animals during the day */
    animalT -= dt;
    const animalCount = mobs.filter(m => TYPES[m.type] && TYPES[m.type].passive && !TYPES[m.type].swim).length;
    if (dayl > 0.5 && animalT <= 0 && animalCount < 6) {
      animalT = 8;
      trySpawnAnimal();
    }
    /* fish in water */
    fishT -= dt;
    const fishCount = mobs.filter(m => m.type === 'fish').length;
    if (fishT <= 0 && fishCount < 6) {
      fishT = 6;
      trySpawnFish();
    }
    /* drowned at night in water */
    drownedT -= dt;
    const drownedCount = mobs.filter(m => m.type === 'drowned').length;
    if (dayl < 0.25 && drownedT <= 0 && drownedCount < 3) {
      drownedT = 7;
      trySpawnDrowned();
    }
    /* burn / despawn hostile mobs at day */
    if (dayl > 0.5) {
      for (let i = mobs.length - 1; i >= 0; i--) {
        const m = mobs[i];
        if (TYPES[m.type] && (TYPES[m.type].passive || m.type === 'fish' || m.type === 'drowned' || m.type === 'bot')) continue;
        m.hp -= 2 * dt;
        if (m.hp <= 0) kill(m);
      }
    }
    /* despawn far away */
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (Math.hypot(m.x - player.pos.x, m.z - player.pos.z) > 60) kill(m);
    }

    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      const T = TYPES[m.type];
      m.t -= dt; m.shootCd -= dt; m.hurt = Math.max(0, m.hurt - dt);

      const dx = player.pos.x - m.x, dz = player.pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const inWater = world.getBlock(Math.floor(m.x), Math.floor(m.y + 0.3), Math.floor(m.z)) === B.WATER;

      /* animals flee when hurt */
      if (m.fleeT > 0) {
        m.fleeT -= dt;
        m.dirX = -dx / (dist || 1); m.dirZ = -dz / (dist || 1);
      }

      /* fish & drowned swim (no gravity in water) */
      if (T.swim && inWater) {
        m.dirT -= dt;
        if (m.type === 'drowned' && dist < 16) {
          m.dirX = dx / (dist || 1); m.dirZ = dz / (dist || 1);
        } else if (m.dirT <= 0 || Math.random() < 0.02) {
          const a = Math.random() * Math.PI * 2;
          m.dirX = Math.cos(a); m.dirZ = Math.sin(a);
          m.dirY = Math.sin(a * 3) * 0.5;
        }
        const sp = T.speed;
        const nx = m.x + m.dirX * sp * dt, ny = m.y + (m.dirY || 0) * sp * dt, nz = m.z + m.dirZ * sp * dt;
        if (world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)) === B.WATER) {
          m.x = nx; m.y = ny; m.z = nz;
        } else { m.dirT = 0; }
        m.mesh.position.set(m.x, m.y, m.z);
        if (dist > 0.3) m.mesh.rotation.y = Math.atan2(m.dirX, m.dirZ);
        setMobColor(m, m.hurt > 0 ? 2.2 : 1);
        if (m.type === 'drowned' && dist < 1 && m.t <= 0) {
          damagePlayer(Math.round(T.dmg * opts.dmgMult));
          m.t = 1;
        }
        continue;   // skip walking/gravity logic for swimmers
      }

      /* creeper fuse */
      if (m.fuse >= 0) {
        m.fuse -= dt;
        setMobColor(m, Math.sin(m.fuse * 22) > 0 ? 2.2 : 0.8);
        if (m.fuse <= 0) {
          const d = Math.hypot(player.pos.x - m.x, player.pos.y - m.y, player.pos.z - m.z);
          if (d < 5) damagePlayer(Math.round((1 - d / 5) * 16 * opts.dmgMult) + 1);
          fx.scene.remove(m.mesh);
          for (const ch of m.mesh.children) {
            ch.geometry.dispose();
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            for (const mm of mats) mm.dispose();
          }
          mobs.splice(i, 1);
          fx.explode(m.x, m.y + 0.5, m.z, 2.8);
          continue;
        }
      } else {
        /* chase the player (hostiles), flee when hurt (animals), else wander */
        if (m.fleeT > 0) {
          m.dirX = -dx / (dist || 1); m.dirZ = -dz / (dist || 1);
        } else if (m.type === 'bot') {
          /* bots stay near the player */
          if (dist > 6) { m.dirX = dx / (dist || 1); m.dirZ = dz / (dist || 1); }
          else if (m.dirT <= 0) {
            const a = Math.random() * Math.PI * 2;
            m.dirX = Math.cos(a); m.dirZ = Math.sin(a);
          }
        } else if (!T.passive && dist < 18 && dist > 0.4) {
          m.dirX = dx / dist; m.dirZ = dz / dist;
        } else if (m.dirT <= 0) {
          const a = Math.random() * Math.PI * 2;
          m.dirX = Math.cos(a); m.dirZ = Math.sin(a);
        }
        m.dirT -= dt;
        const moving = dist < 18 || m.dirT > 0;

        /* horizontal movement with simple collision */
        const sp = T.speed * (m.type === 'spider' && dist < 6 ? 1.25 : 1);
        const nx = m.x + m.dirX * sp * dt * (moving ? 1 : 0);
        const nz = m.z + m.dirZ * sp * dt * (moving ? 1 : 0);
        const feetSolid = defOf(world.getBlock(Math.floor(nx), Math.floor(m.y + 0.1), Math.floor(nz))).solid;
        const headSolid = defOf(world.getBlock(Math.floor(nx), Math.floor(m.y + T.h - 0.2), Math.floor(nz))).solid;
        if (!feetSolid && !headSolid) { m.x = nx; m.z = nz; }
        else if (m.onGround && !headSolid) m.vy = 7.4;      // jump over obstacle

        /* melee attack (not bots) */
        if (T.melee && !T.friendly && dist < 0.5 + T.w * 0.5 && m.t <= 0) {
          damagePlayer(Math.round(T.dmg * opts.dmgMult));
          m.t = 1;
        }
        /* creeper starts fuse */
        if (m.type === 'creeper' && dist < 2.6 && m.fuse < 0) {
          m.fuse = 1.3;
          fx.note(90);
        }
        /* skeleton shoots */
        if (T.ranged && dist < 13 && dist > 2 && m.shootCd <= 0) {
          m.shootCd = 2.2;
          const dy = (player.pos.y + 1.2) - (m.y + T.h * 0.75);
          const d3 = Math.hypot(dx, dy, dz) || 1;
          const sp2 = 15;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.5),
            new THREE.MeshBasicMaterial({ color: 0xd8d8d8 }));
          mesh.position.set(m.x, m.y + T.h * 0.75, m.z);
          fx.scene.add(mesh);
          arrows.push({ x: m.x, y: m.y + T.h * 0.75, z: m.z,
                        vx: dx / d3 * sp2, vy: dy / d3 * sp2 + d3 * 0.6, vz: dz / d3 * sp2,
                        mesh, t: 3000 });
        }
      }

      /* gravity + vertical */
      m.vy -= 24 * dt;
      let ny = m.y + m.vy * dt;
      m.onGround = false;
      if (m.vy < 0 && defOf(world.getBlock(Math.floor(m.x), Math.floor(ny), Math.floor(m.z))).solid) {
        ny = Math.floor(ny) + 1.001;
        m.vy = 0; m.onGround = true;
      }
      m.y = ny;
      if (m.y < -5) { kill(m); continue; }

      m.mesh.position.set(m.x, m.y, m.z);
      if (dist > 0.3) m.mesh.rotation.y = Math.atan2(m.dirX, m.dirZ);
      setMobColor(m, m.hurt > 0 ? 2.2 : 1);
    }

    /* skeleton arrows */
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      a.t -= dt * 1000;
      a.vy -= 7 * dt;
      const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt, nz = a.z + a.vz * dt;
      const dpx = nx - player.pos.x, dpy = ny - (player.pos.y + 1), dpz = nz - player.pos.z;
      if (dpx * dpx + dpy * dpy + dpz * dpz < 0.8) {
        damagePlayer(Math.round(3 * opts.dmgMult));
        fx.scene.remove(a.mesh); a.mesh.geometry.dispose(); a.mesh.material.dispose();
        arrows.splice(i, 1); continue;
      }
      if (defOf(world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz))).solid || a.t <= 0) {
        fx.scene.remove(a.mesh); a.mesh.geometry.dispose(); a.mesh.material.dispose();
        arrows.splice(i, 1); continue;
      }
      a.x = nx; a.y = ny; a.z = nz;
      a.mesh.position.set(nx, ny, nz);
    }
  }

  const api = {
    init, update, hit, raycastHit, reset, setDifficulty, spawn,
    get count() { return mobs.length; },
    get list() { return mobs; },
    spawnBots,
  };
  window.Mobs = api;   // exposed for testing
  return api;
})();
;try{console.log('VCMARK:mobs');}catch(e){}
