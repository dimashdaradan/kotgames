/* ============ Player: physics, movement, collision ============ */
'use strict';

class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();     // feet position (center of base)
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.HALF = 0.3;                    // AABB half width
    this.HEIGHT = 1.8;
    this.EYE = 1.62;
    this.onGround = false;
    this.fly = false;
    this.sprint = false;
    this.inWater = false;
    this.headInWater = false;
    this.bobPhase = 0;
    this.bobAmt = 0;
    this.stepDist = 0;                  // accumulated distance for footsteps
  }

  eyeY() { return this.pos.y + this.EYE; }

  /* movement input -> velocity -> collision */
  update(dt, keys) {
    const w = this.world;

    /* --- environment state --- */
    const feetId = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.25), Math.floor(this.pos.z));
    const headId = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + 1.55), Math.floor(this.pos.z));
    this.inWater = feetId === B.WATER;
    this.headInWater = headId === B.WATER;

    /* --- input direction (camera-relative) --- */
    let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    this.sprint = !!keys.ShiftLeft || !!keys.ShiftRight;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let dx = f * -sin + s * cos;
    let dz = f * -cos + s * -sin;
    /* touch joystick input (mobile) */
    if (this.touchInput) {
      f += this.touchInput.y || 0;
      s += this.touchInput.x || 0;
    }
    const len = Math.hypot(dx, dz);
    if (len > 0) { dx /= len; dz /= len; }

    /* --- speed --- */
    let speed;
    if (this.fly) speed = this.sprint ? 24 : 11;
    else if (this.inWater) speed = 2.6;
    else speed = this.sprint ? 5.6 : 4.3;
    /* honey block slows you down */
    if (!this.fly && defOf(w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.05), Math.floor(this.pos.z))).honey) speed *= 0.35;

    /* --- horizontal velocity (smooth accel) --- */
    const ctrl = this.fly ? 8 : (this.onGround ? 14 : (this.inWater ? 5 : 3.2));
    const a = 1 - Math.exp(-ctrl * dt);
    this.vel.x += (dx * speed - this.vel.x) * a;
    this.vel.z += (dz * speed - this.vel.z) * a;

    /* --- vertical --- */
    /* climbable blocks (scaffolding / ladder) */
    const clx = Math.floor(this.pos.x), clz = Math.floor(this.pos.z);
    const inClimb = !this.fly &&
      (defOf(w.getBlock(clx, Math.floor(this.pos.y + 0.4), clz)).climbable ||
       defOf(w.getBlock(clx, Math.floor(this.pos.y + 1.4), clz)).climbable);
    if (inClimb) {
      this.vel.y = keys.Space ? 3.4 : (keys.ControlLeft || keys.KeyC ? -3.4 : -1.7);
      this.vel.x *= 0.7; this.vel.z *= 0.7;
    } else if (this.fly) {
      const up = (keys.Space ? 1 : 0) - (keys.ControlLeft || keys.KeyC ? 1 : 0);
      this.vel.y += (up * speed - this.vel.y) * a;
    } else if (this.inWater) {
      this.vel.y -= 9 * dt;                       // light gravity
      this.vel.y *= Math.exp(-2.2 * dt);          // drag
      if (keys.Space) this.vel.y = Math.min(this.vel.y + 30 * dt, 4.2);
      this.vel.y = Math.max(this.vel.y, -5);
    } else {
      this.vel.y -= 30 * dt;                      // gravity
      if (this.vel.y < -55) this.vel.y = -55;
      if (keys.Space && this.onGround) {
        this.vel.y = 8.7;
        this.onGround = false;
      }
    }

    /* --- integrate with sub-steps --- */
    const wasOnGround = this.onGround;
    this.onGround = false;
    const maxMove = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    const steps = Math.max(1, Math.ceil(maxMove / 0.45));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.moveAxis(0, this.vel.x * sdt);
      this.moveAxis(2, this.vel.z * sdt);
      this.moveAxis(1, this.vel.y * sdt);
    }

    /* slime block bounce */
    if (this.onGround && this.landSpeed < -7) {
      const below = w.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.01), Math.floor(this.pos.z));
      if (defOf(below).slime) {
        this.vel.y = -this.landSpeed * 0.62;
        this.onGround = false;
      }
    }
    this.landSpeed = 0;
    void wasOnGround;

    /* --- view bobbing & footsteps --- */
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    const moving = hSpeed > 0.5 && (this.onGround || (this.inWater && !this.fly));
    this.bobAmt += ((moving ? 1 : 0) - this.bobAmt) * Math.min(1, 10 * dt);
    if (moving) this.bobPhase += hSpeed * dt * 2.2;
    if (this.onGround && hSpeed > 1) {
      this.stepDist += hSpeed * dt;
      if (this.stepDist > 2.1) { this.stepDist = 0; return 'step'; }
    }
    return null;
  }

  blockBoxes(bx, by, bz) {
    const def = defOf(this.world.getBlock(bx, by, bz));
    if (!def.solid) return null;
    const coll = SHAPE_COLLIDE[def.shape || 'cube'];
    if (!coll) return null;                       // decorative: no collision
    return coll.map(([mn, mx]) => [bx + mn[0], by + mn[1], bz + mn[2], bx + mx[0], by + mx[1], bz + mx[2]]);
  }

  moveAxis(axis, dist) {
    if (dist === 0) return;
    const p = this.pos, HALF = this.HALF, H = this.HEIGHT;
    const EPS = 1e-4, GAP = 0.001;
    const comp = axis === 0 ? 'x' : axis === 1 ? 'y' : 'z';
    p[comp] += dist;

    const minX = p.x - HALF + EPS, maxX = p.x + HALF - EPS;
    const minY = p.y + EPS,        maxY = p.y + H - EPS;
    const minZ = p.z - HALF + EPS, maxZ = p.z + HALF - EPS;
    const x0 = Math.floor(minX), x1 = Math.floor(maxX);
    const y0 = Math.floor(minY), y1 = Math.floor(maxY);
    const z0 = Math.floor(minZ), z1 = Math.floor(maxZ);

    let hit = false;
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          const boxes = this.blockBoxes(bx, by, bz);
          if (!boxes) continue;
          for (const [bx0, by0, bz0, bx1, by1, bz1] of boxes) {
            /* strict overlap test against this block's collision box */
            if (bx0 >= maxX || bx1 <= minX) continue;
            if (by0 >= maxY || by1 <= minY) continue;
            if (bz0 >= maxZ || bz1 <= minZ) continue;
            hit = true;
            if (axis === 1) {
              if (dist < 0) this.landSpeed = this.vel.y;   // remember fall speed for slime bounce
              if (dist > 0) p.y = Math.min(p.y, by0 - H - GAP);
              else { p.y = Math.max(p.y, by1 + GAP); this.onGround = true; }
            } else if (axis === 0) {
              if (dist > 0) p.x = Math.min(p.x, bx0 - HALF - GAP);
              else p.x = Math.max(p.x, bx1 + HALF + GAP);
            } else {
              if (dist > 0) p.z = Math.min(p.z, bz0 - HALF - GAP);
              else p.z = Math.max(p.z, bz1 + HALF + GAP);
            }
          }
        }
      }
    }
    if (hit) this.vel[comp] = 0;
  }
}
;try{console.log('VCMARK:player');}catch(e){}
