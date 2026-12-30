import test from 'node:test';
import assert from 'node:assert/strict';
import { TriWorld, SURF } from '../src/shared/collide.js';
import { Movement, vinePoint } from '../src/client/player/movement.js';

/** Little test course built from boxes: [x0,y0,z0,x1,y1,z1,surface] */
function course(boxes, extra = {}) {
  const p = [], i = [], s = [], g = [];
  for (const [x0, y0, z0, x1, y1, z1, k = 'wood'] of boxes) { const b = p.length / 3; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) p.push(x, y, z); for (const [a, c, d, e] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) { i.push(b + a, b + c, b + d, b + a, b + d, b + e); s.push(SURF[k], SURF[k]); g.push(0, 0); } }
  return { tri: new TriWorld(p, i, s, g), ...extra };
}
const FLOOR = [-40, -1, -40, 40, 0, 40, 'grass'];
function player(w, x, y, z, ev) { const m = new Movement(w, ev); m.H = { x: 0, y: 1.6, z: 0 }; m.L = [{ x: -0.25, y: 1.2, z: -0.3 }, { x: 0.25, y: 1.2, z: -0.3 }]; m.G = [0, 0]; m.teleport(x, y, z, m.H); return m; }
const run = (m, t, f, hz = 72) => { for (let k = 0; k < t * hz; k++) { f?.(k / hz); m.update(1 / hz, m.H, m.L, m.G); } };
/** Knuckle-running: both hands reach forward, press down, sweep back, lift. */
const gallop = (m, T = 0.5) => (t) => { const p = (t % T) / T, on = p < 0.42, s = on ? p / 0.42 : 1 - (p - 0.42) / 0.58; for (const [i, h] of m.L.entries()) { h.x = i ? 0.26 : -0.26; h.z = -0.55 + s * 1.0; h.y = 1.6 - (on ? 0.68 : 0.32); } };

test('idle body settles and never drifts', () => { const m = player(course([FLOOR]), 0, 1, 0); run(m, 2); const x = m.head.x; run(m, 2); assert.ok(Math.abs(m.head.x - x) < 1e-6 && m.head.y > 0.4 && m.head.y < 0.5, 'y ' + m.head.y); });
test('galloping on the hands covers ground', () => { const m = player(course([FLOOR]), 0, 0.6, 20); run(m, 0.5); const z = m.head.z; run(m, 4, gallop(m)); assert.ok(z - m.head.z > 8, `went ${(z - m.head.z).toFixed(1)} m`); });
test('feels the same at 72, 90 and 120 Hz', () => { const d = [72, 90, 120].map((hz) => { const m = player(course([FLOOR]), 0, 0.6, 20); run(m, 0.5, null, hz); const z = m.head.z; run(m, 4, gallop(m), hz); return z - m.head.z; }); assert.ok(Math.max(...d) / Math.min(...d) < 1.2, d.map((v) => v.toFixed(2)).join()); });
const jump = (m) => { run(m, 0.5); for (const h of m.L) h.y = 1.25; run(m, 0.25); let top = 0; run(m, 1.2, (t) => { for (const h of m.L) h.y = t < 0.14 ? 1.25 - 0.62 * (t / 0.14) : 1.35; top = Math.max(top, m.head.y); }); return top; };
test('a two-handed shove jumps; spring fruit jumps higher', () => { const a = jump(player(course([FLOOR]), 0, 0.6, 0)), m = player(course([FLOOR]), 0, 0.6, 0); m.power.jump = 1.45; const b = jump(m); assert.ok(a > 1.2 && b > a * 1.2, `${a.toFixed(2)} ${b.toFixed(2)}`); });
test('hands cannot tunnel through a thin wall at any speed', () => { const m = player(course([FLOOR, [0.6, 0, -9, 0.64, 5, 9]]), 0, 0.6, 0); run(m, 0.3); run(m, 3, (t) => { m.L[1].x = Math.sin(t * 70); m.L[1].y = 1.5; }); assert.ok(m.hands[1].pos.x < 0.6 && m.head.x < 0.6); });
test('grip climbing a trunk hand over hand', () => {
  const m = player(course([FLOOR, [-0.5, 0, -1.5, 0.5, 20, -0.5]]), 0, 0.6, 0); run(m, 0.4); const T = 0.45; let max = 0;
  run(m, 8, (t) => { const ph = Math.floor(t / T) % 2, p = (t % T) / T; for (const i of [0, 1]) { const pull = i === ph; m.G[i] = pull && p > 0.04 ? 1 : 0; m.L[i].z = pull ? -0.47 : -0.4; m.L[i].x = i ? 0.15 : -0.15; m.L[i].y = pull ? 2.05 - p * 0.75 : 1.3 + p * 0.75; } max = Math.max(max, m.head.y); }); assert.ok(max > 5, `climbed to ${max.toFixed(1)}`);
});
const vine = () => [{ id: 0, x: 0, y: 8, z: 0, len: 7 }];
test('vines swing, keep their length and conserve momentum', () => {
  const w = course([FLOOR], { vines: vine() }), m = player(w, 0, 2.4, 0.05); m.L[1] = { x: 0.0, y: 2.1, z: -0.05 }; m.G[1] = 1; run(m, 0.03); assert.ok(m.hands[1].vine, 'grabbed'); m.vel.z = 5; let far = 0, L = m.hands[1].vine.len; run(m, 3, () => { far = Math.max(far, Math.abs(m.head.z)); const h = m.hands[1].pos; assert.ok(Math.hypot(h.x, h.y - 8, h.z) < L + 0.03); }); assert.ok(far > 2.5, 'swung ' + far.toFixed(1));
});
test('letting go of a vine flings you, further with swing fruit', () => {
  const go = (k) => { const w = course([FLOOR], { vines: vine() }), m = player(w, 0, 3.4, 0.05); m.power.swing = k; m.L[1] = { x: 0, y: 2.1, z: -0.05 }; m.G[1] = 1; run(m, 0.03); m.vel.z = 6; run(m, 0.35); const v0 = Math.hypot(m.vel.x, m.vel.y, m.vel.z); m.G[1] = 0; run(m, 0.02); return Math.hypot(m.vel.x, m.vel.y, m.vel.z) / v0; }; const a = go(1), b = go(1.4); assert.ok(a > 1.05 && b > a * 1.2, `${a} ${b}`);
});
test('mushroom caps bounce you repeatedly', () => { let n = 0; const m = player(course([[-9, -1, -9, 9, 0, 9, 'cap']]), 0, 3, 0, { bounce: () => n++ }); let top = 0; run(m, 5, (t) => { if (t > 1) top = Math.max(top, m.head.y); }); assert.ok(n >= 3 && top > 1.8 && top < 9, `${n} ${top}`); });
test('water floats you and strokes swim', () => { const w = course([[-40, -9, -40, 40, -8, 40, 'mud']], { waterAt: () => 0 }), m = player(w, 0, 0.5, 0); run(m, 4); assert.ok(m.head.y > -0.4 && m.head.y < 0.5, 'floats ' + m.head.y); const z = m.head.z; run(m, 5, (t) => { const p = (t % 1), on = p < 0.35; for (const h of m.L) { h.y = on ? 1.25 : 1.95; h.z = on ? -0.6 + p / 0.35 * 1.0 : 0.4 - (p - 0.35) / 0.65; } }); assert.ok(z - m.head.z > 2, 'swam ' + (z - m.head.z)); });
test('updrafts lift', () => { const m = player(course([FLOOR], { liftAt: () => 6 }), 0, 0.6, 0); m.L[0].x = -0.9; m.L[1].x = 0.9; run(m, 2); assert.ok(m.head.y > 5); });
test('vinePoint follows the bend', () => { const V = { x: 0, y: 10, z: 0, len: 8, tip: { x: 3, y: 6, z: 0 }, s: 5 }; assert.deepEqual(vinePoint(V, 5), { x: 3, y: 6, z: 0 }); assert.equal(vinePoint(V, 7).y, 4); });
