/**
 * JUNGLE PANIC movement. Nothing here moves you except your own arms, gravity and the jungle.
 *
 *   push     a hand that meets a surface stays where it landed; the body takes up the difference
 *   launch   when the hands leave, the body keeps the average velocity of the push
 *   climb    hold grip on bark, rock or leaves to hang; alternate hands to climb
 *   swing    grip a vine: you become the weight on a pendulum, and tucking or reaching pumps it
 *   bounce   mushroom caps throw you back; pushing off one throws you harder
 *   swim     in water, strokes push against the water itself
 *   glide    updrafts carry you while your arms are out
 *
 * Runs at a fixed 144 Hz internally so 72, 90 and 120 Hz headsets feel identical.
 */
import { SURFACES } from '../../shared/collide.js';

export const HAND_R = 0.058, HEAD_R = 0.15, BODY_R = 0.17, TORSO = 0.29;
const STEP = 1 / 144, HIST = 12;
export const TUNE = { arm: 1.05, gravity: 9.8, jump: 1.18, maxSpeed: 7.2, launch: 0.4, terminal: 22, vineBoost: 1.18, unstick: 1.0 };
const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const set = (a, b) => { a.x = b.x; a.y = b.y; a.z = b.z; return a; };
const len = (a) => Math.hypot(a.x, a.y, a.z);
const lerp = (a, b, t) => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);

export class Movement {
  /** events: touch(hand, speed, surface), bounce(speed), vine(hand, id), splash(speed), land(speed) */
  constructor(world, events = {}) {
    this.ev = events; this.rig = v3(); this.vel = v3(); this.head = v3(); this.lastHead = v3(); this.hist = Array.from({ length: HIST }, () => v3()); this.hi = 0; this.avg = v3();
    this.hands = [0, 1].map((i) => ({ i, pos: v3(), last: v3(), was: false, touching: false, grip: false, anchor: null, vine: null, surf: 0, hit: {}, free: 0 }));
    this.power = { jump: 1, speed: 1, swing: 1, glide: 0 }; this.frozen = false; this.acc = 0; this.ready = false; this.inWater = 0; this.sinceBounce = 9; this.air = 0; this.setWorld(world);
  }
  setWorld(w) { this.w = w; this.tri = w.tri; this.ready = false; for (const h of this.hands) { h.anchor = h.vine = null; } }

  teleport(x, y, z, headL) { this.rig = v3(x - headL.x, y - headL.y, z - headL.z); this.vel = v3(); this.avg = v3(); for (const h of this.hist) set(h, v3()); this.hi = 0; this.ready = false; this.head = v3(x, y, z); for (const h of this.hands) { h.anchor = h.vine = null; h.free = 1; } }

  /** Offsets are from the rig origin and already include any snap turn. */
  update(dt, headL, handL, grips) {
    this.acc = Math.min(this.acc + dt, 0.07);
    if (!this.ready) { this.pH = { ...headL }; this.pL = handL.map((h) => ({ ...h })); this.reset(headL, handL); this.ready = true; }
    const n = Math.floor(this.acc / STEP); this.acc -= n * STEP;
    for (let i = 1; i <= n; i++) this.step(lerp(this.pH, headL, i / n), [lerp(this.pL[0], handL[0], i / n), lerp(this.pL[1], handL[1], i / n)], grips); // controller motion is spread across substeps
    if (n) { this.pH = { ...headL }; this.pL = handL.map((h) => ({ ...h })); }
  }
  reset(headL, handL) { set(this.lastHead, this.at(headL)); set(this.head, this.lastHead); for (const h of this.hands) { const p = this.reach(headL, handL[h.i]); if (this.tri.ray(this.head.x, this.head.y, this.head.z, p.x, p.y, p.z) < Infinity) set(p, this.head); this.tri.resolve(p, HAND_R); set(h.last, p); set(h.pos, p); h.was = false; } }
  at(l) { return v3(this.rig.x + l.x, this.rig.y + l.y, this.rig.z + l.z); }
  reach(H, h) { const d = v3(h.x - H.x, h.y - H.y, h.z - H.z), l = len(d), k = l > TUNE.arm ? TUNE.arm / l : 1; return v3(this.rig.x + H.x + d.x * k, this.rig.y + H.y + d.y * k, this.rig.z + H.z + d.z * k); }

  step(H, L, grips) {
    const dt = STEP, { rig, vel, hands, tri, power } = this, start = { ...rig }; this.sinceBounce += dt;
    const moves = []; let launchMul = 1, vine = null;
    for (const h of hands) {
      h.grip = !!grips[h.i]; const want = this.reach(H, L[h.i]); h.touching = false; h.free += dt;
      if (h.vine && !h.grip) { this.letGo(h); }
      if (h.anchor && !h.grip) { h.anchor = null; h.free = 0; }
      if (this.frozen) continue;
      if (h.grip && !h.vine && !h.anchor && h.free > 0.09) this.tryVine(h, want);
      if (h.vine) { if (!vine || h.vine.at > vine.at) vine = h.vine; vine.want = h.vine === vine ? want : vine.want; h.touching = true; continue; }
      if (h.anchor) { moves.push(v3(h.anchor.x - want.x, h.anchor.y - want.y, h.anchor.z - want.z)); h.touching = true; continue; }
      const p = { ...h.last }, dx = want.x - p.x, dy = want.y - p.y - (h.was ? 2 * TUNE.gravity * dt * dt : 0), dz = want.z - p.z;
      if (tri.sweep(p, dx, dy, dz, HAND_R, h.hit)) {
        const s = SURFACES[h.hit.s], sp = Math.hypot(dx, dy, dz) / dt; h.surf = h.hit.s; h.touching = true; if (!h.was) this.ev.touch?.(h, Math.min(sp, 12), s);
        if (s.bounce) launchMul = Math.max(launchMul, 1 + s.bounce * 0.4);
        if (h.grip && s.climb && h.free > 0.05) h.anchor = { ...p };
        // Friction: the palm holds where it landed and slides only as much as the surface lets it.
        const k = h.was ? s.slip : 1, q = v3(h.last.x + (p.x - h.last.x) * k, h.last.y + (p.y - h.last.y) * k, h.last.z + (p.z - h.last.z) * k); moves.push(v3(q.x - want.x, q.y - want.y, q.z - want.z));
      } else if (h.grip && h.free > 0.09) { const q = { ...want }, hit = {}; if (tri.resolve(q, HAND_R + 0.05, hit) && SURFACES[hit.s].climb) { h.anchor = { ...want }; h.surf = hit.s; h.touching = true; this.ev.touch?.(h, 1, SURFACES[hit.s]); moves.push(v3()); } }
    }

    const water = this.w.waterAt ? this.w.waterAt(this.head.x, this.head.z, this.head.y) : -1e9, sub = Math.max(0, Math.min(1, (water - (this.head.y - TORSO - 0.1)) / 0.55)); if (sub > 0.25 && this.inWater <= 0.25 && vel.y < -1.5) this.ev.splash?.(-vel.y); this.inWater = sub;
    const pushing = moves.length > 0; let mx = 0, my = 0, mz = 0;
    if (pushing) { for (const m of moves) { mx += m.x / moves.length; my += m.y / moves.length; mz += m.z / moves.length; } }
    else {
      vel.y -= TUNE.gravity * dt * (1 - sub * 1.6); const up = this.w.liftAt ? this.w.liftAt(this.head) : 0;
      const spread = Math.hypot(hands[0].pos.x - hands[1].pos.x, hands[0].pos.z - hands[1].pos.z), wings = Math.max(0, Math.min(1, (spread - 0.6) / 0.6));
      if (up) vel.y += (up * (0.55 + 0.45 * wings) - vel.y) * Math.min(1, dt * 3.2);
      if (power.glide && vel.y < -1.6 && wings > 0.2) { vel.y += (-1.6 - vel.y) * Math.min(1, dt * 5 * wings); const f = this.forward || v3(); vel.x += f.x * dt * 3.2 * wings; vel.z += f.z * dt * 3.2 * wings; }
      if (sub > 0.05) { const d = Math.exp(-dt * 1.9 * sub); vel.x *= d; vel.y *= Math.exp(-dt * 2.4 * sub); vel.z *= d; for (const h of hands) { const w = this.reach(H, L[h.i]); if (w.y > water + 0.05) continue; const hx = (w.x - h.last.x) / dt, hy = (w.y - h.last.y) / dt, hz = (w.z - h.last.z) / dt, s = Math.hypot(hx, hy, hz); if (s > 0.9) { const k = Math.min(s, 5) / s * dt * 2.3; vel.x -= hx * k; vel.y -= hy * k; vel.z -= hz * k; } } }
      const s = len(vel); if (s > TUNE.terminal) { const k = TUNE.terminal / s; vel.x *= k; vel.y *= k; vel.z *= k; } mx = vel.x * dt; my = vel.y * dt; mz = vel.z * dt;
    }

    if (vine) { // position-based pendulum: rope length is a hard limit on how far the hand can be from the branch
      const V = vine.v, want = vine.want; if (moves.length) { mx = my = mz = 0; }
      if (pushing) { vel.y -= TUNE.gravity * dt; mx = vel.x * dt; my = vel.y * dt; mz = vel.z * dt; }
      const hx = want.x + mx - V.x, hy = want.y + my - V.y, hz = want.z + mz - V.z, d = Math.hypot(hx, hy, hz) || 1e-6, over = d - vine.len; if (over > 0) { mx -= (hx / d) * over; my -= (hy / d) * over; mz -= (hz / d) * over; }
    }

    // Body against the world
    const from = this.lastHead, h1 = this.at(H), P = { ...from }, hit = {}; const touched = this.body(P, h1.x + mx - from.x, h1.y + my - from.y, h1.z + mz - from.z, hit); rig.x += P.x - h1.x; rig.y += P.y - h1.y; rig.z += P.z - h1.z; set(this.lastHead, P); set(this.head, P);
    const b = this.w.bounds; if (b) { const ox = Math.max(b.x0, Math.min(b.x1, P.x)) - P.x, oz = Math.max(b.z0, Math.min(b.z1, P.z)) - P.z; if (ox || oz) { rig.x += ox; rig.z += oz; P.x += ox; P.z += oz; set(this.lastHead, P); set(this.head, P); if (ox) vel.x = 0; if (oz) vel.z = 0; } }

    const S = touched ? SURFACES[hit.s] : null, ground = touched && hit.ny > 0.45;
    if (vine) { vel.x = (rig.x - start.x) / dt; vel.y = (rig.y - start.y) / dt; vel.z = (rig.z - start.z) / dt; const s = len(vel), cap = 13 * power.speed; if (s > cap) { vel.x *= cap / s; vel.y *= cap / s; vel.z *= cap / s; } const drag = Math.exp(-dt * 0.05); vel.x *= drag; vel.z *= drag; }
    else if (!pushing && touched) {
      const vn = vel.x * hit.nx + vel.y * hit.ny + vel.z * hit.nz;
      if (vn < 0) {
        if (S.bounce && vn < -0.8 && this.sinceBounce > 0.12) { const out = Math.min(12.5, Math.max(6.2 * S.bounce, -vn * (0.72 + 0.3 * S.bounce))) * (power.jump > 1 ? 1.15 : 1); vel.x += hit.nx * (out - vn); vel.y += hit.ny * (out - vn); vel.z += hit.nz * (out - vn); this.sinceBounce = 0; this.ev.bounce?.(out, { ...P }); }
        else { if (vn < -3 && ground) this.ev.land?.(-vn); vel.x -= vn * hit.nx; vel.y -= vn * hit.ny; vel.z -= vn * hit.nz; }
      }
      if (ground && !S.bounce) { const f = Math.exp(-dt * (5.5 * (1 - S.slip) + 0.15)); vel.x *= f; vel.z *= f; }
    }
    this.grounded = ground; this.air = pushing || ground || vine ? 0 : this.air + dt; this.swinging = !!vine; if (P.y < (b?.y0 ?? -40)) this.ev.fell?.();

    // Velocity memory: the launch is the mean of the last 1/12 s of rig travel, not one noisy frame.
    const old = this.hist[this.hi], nv = v3((rig.x - start.x) / dt, (rig.y - start.y) / dt, (rig.z - start.z) / dt); this.avg.x += (nv.x - old.x) / HIST; this.avg.y += (nv.y - old.y) / HIST; this.avg.z += (nv.z - old.z) / HIST; this.hist[this.hi] = nv; this.hi = (this.hi + 1) % HIST;
    if (pushing && !vine) { const s = len(this.avg); if (s > TUNE.launch) { const cap = TUNE.maxSpeed * power.speed * (launchMul > 1 ? 1.25 : 1) * (power.jump > 1 ? 1.12 : 1), k = Math.min(cap, s * TUNE.jump * power.jump * launchMul * (1 + (power.speed - 1) * 0.6)) / s; vel.x = this.avg.x * k; vel.y = this.avg.y * k; vel.z = this.avg.z * k; } else set(vel, v3()); }

    // Hands: shown where they really are, never inside anything
    for (const h of hands) {
      const w = this.reach(H, L[h.i]);
      if (h.vine) { set(h.pos, w); if (h.vine !== vine) h.vine.len = this.ropeTo(h.vine.v, w); }
      else if (h.anchor) { set(h.pos, h.anchor); if (Math.hypot(w.x - h.anchor.x, w.y - h.anchor.y, w.z - h.anchor.z) > 0.6) { h.anchor = null; h.free = 0; } }
      else { const q = { ...h.last }; tri.sweep(q, w.x - q.x, w.y - q.y, w.z - q.z, HAND_R); if (Math.hypot(w.x - q.x, w.y - q.y, w.z - q.z) > TUNE.unstick && tri.clear(this.head, w)) set(q, w); set(h.pos, q); }
      set(h.last, h.pos); h.was = h.touching && !h.vine;
    }
  }
  ropeTo(V, p) { return Math.min(V.len, Math.hypot(p.x - V.x, p.y - V.y, p.z - V.z)); }

  /** Vines hang from (x,y,z); their live shape is in v.tip (a point at distance v.s from the top). */
  tryVine(h, want) {
    let best = null, bd = 0.24; for (const V of this.w.vines || []) { const dx = want.x - V.x, dz = want.z - V.z, dy = V.y - want.y; if (dy < 0.15 || dy > V.len + 0.4 || dx * dx + dz * dz > (V.len * 0.9) ** 2) continue; const q = vinePoint(V, Math.min(V.len, Math.hypot(dx, dy, dz))), d = Math.hypot(want.x - q.x, want.y - q.y, want.z - q.z); if (d < bd) { bd = d; best = V; } }
    if (!best) return; const at = performance.now() + h.i * 0.001; h.vine = { v: best, len: Math.min(best.len, Math.hypot(want.x - best.x, want.y - best.y, want.z - best.z)), at, want }; this.ev.vine?.(h, best);
  }
  letGo(h) { h.vine = null; h.free = 0; const other = this.hands[1 - h.i]; if (!other.vine && !other.anchor) { const k = TUNE.vineBoost * this.power.swing, s = len(this.vel); if (s > 1.2) { const m = Math.min(14 * this.power.speed, s * k) / s; this.vel.x *= m; this.vel.y = this.vel.y * m + 0.6 * this.power.swing; this.vel.z *= m; } } }

  /** Head sphere over a short torso. Small enough for hollow logs and secret tunnels. */
  body(P, dx, dy, dz, hit) {
    const n = Math.min(40, Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.08))); let any = false;
    for (let i = 0; i < n; i++) { P.x += dx / n; P.y += dy / n; P.z += dz / n; for (let k = 0; k < 2; k++) { const t = v3(P.x, P.y - TORSO, P.z); if (this.tri.resolve(t, BODY_R, hit)) { any = true; set(P, v3(t.x, t.y + TORSO, t.z)); } const h = {}; if (this.tri.resolve(P, HEAD_R, h)) { any = true; if (hit.s === undefined) Object.assign(hit, h); } } }
    return any;
  }
}

/** Point a given distance down a vine, following its current bend. */
export function vinePoint(V, s) {
  const t = V.tip; if (!t) return v3(V.x, V.y - s, V.z); const L = V.s || V.len; if (s <= L) return v3(V.x + (t.x - V.x) * s / L, V.y + (t.y - V.y) * s / L, V.z + (t.z - V.z) * s / L); return v3(t.x, t.y - (s - L), t.z);
}

/** Free vines swing back to rest; held vines follow the hand. Shared by local and remote players. */
export function updateVines(vines, held, dt) {
  for (const V of vines) {
    const h = held.get(V.id); V.vx ??= 0; V.vz ??= 0; if (h) { const px = V.tip?.x ?? V.x, pz = V.tip?.z ?? V.z; V.tip = { ...h }; V.s = Math.max(0.3, Math.hypot(h.x - V.x, h.y - V.y, h.z - V.z)); V.vx += ((h.x - px) / dt - V.vx) * 0.3; V.vz += ((h.z - pz) / dt - V.vz) * 0.3; V.idle = 0; continue; }
    if (!V.tip) continue; const L = V.s, ax = V.tip.x - V.x, az = V.tip.z - V.z; V.vx += (-9.8 / L * ax - V.vx * 0.7) * dt; V.vz += (-9.8 / L * az - V.vz * 0.7) * dt; const nx = ax + V.vx * dt, nz = az + V.vz * dt, r = Math.min(L * 0.98, Math.hypot(nx, nz)), k = r / (Math.hypot(nx, nz) || 1); V.tip = v3(V.x + nx * k, V.y - Math.sqrt(L * L - r * r), V.z + nz * k); V.idle = (V.idle || 0) + dt; if (r < 0.03 && Math.hypot(V.vx, V.vz) < 0.05) V.tip = null;
  }
}
