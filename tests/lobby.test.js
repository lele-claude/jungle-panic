import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, getMap } from '../src/shared/maps/index.js';
import { Movement } from '../src/client/player/movement.js';

const names = new Set();
for (const { id } of MAPS) {
  test(`${id}: the lobby floor is clear, roomy, readable, and you can leave it`, () => {
    const m = getMap(id), n = m.nest, T = m.tri, c = Math.cos(n.yaw), s = Math.sin(n.yaw), W = (a, b, d) => ({ x: n.x + a * c + d * s, y: n.y + b, z: n.z - a * s + d * c }); names.add(n.name);
    // Nothing between ankle and head height over the middle of the floor, and the floor is where it says
    for (let r = 0.1; r <= 3.1; r += 0.31) for (let a = 0; a < 6.28; a += 0.2) { const p = W(Math.sin(a) * r, 0, Math.cos(a) * r), d = Math.min(...[[0.013, 0.007], [0.041, -0.03], [-0.037, 0.029]].map(([i, j]) => T.ray(p.x + i, n.y + 1.6, p.z + j, p.x + i, n.y - 1, p.z + j))); assert.ok(Math.abs(d - 1.6) < 0.07, `floor at r=${r.toFixed(1)} a=${a.toFixed(1)} is ${(1.6 - d).toFixed(2)} m high`); }
    // The ground itself stays below the floor everywhere around it
    const h = m.kit.height; if (h) for (let r = 0; r <= 6.2; r += 0.5) for (let a = 0; a < 6.28; a += 0.15) { const p = W(Math.sin(a) * r, 0, Math.cos(a) * r); assert.ok(h(p.x, p.z) < n.y - 0.2, `ground at r=${r}: ${(h(p.x, p.z) - n.y).toFixed(2)}`); }
    // Every board is unobstructed from every spawn point
    for (const p of [n.computer.screen, n.computer.keys]) for (const q of n.spawns) assert.ok(T.clear({ x: q[0], y: n.y + 1, z: q[2] }, { x: p[0] + Math.sin(n.computer.yaw) * 0.12, y: p[1] + 0.1, z: p[2] + Math.cos(n.computer.yaw) * 0.12 }), 'computer hidden');
    for (const [k, b] of Object.entries(n.boards)) { const f = { x: Math.sin(n.yaws[k]), z: Math.cos(n.yaws[k]) }; for (const e of [-1.45, 0, 1.45]) for (const u of [-0.9, 0, 0.9]) { const p = { x: b[0] + f.x * 0.06 + f.z * e, y: b[1] + u, z: b[2] + f.z * 0.06 - f.x * e }; for (const q of n.spawns) assert.ok(T.clear({ x: q[0], y: n.y + 1, z: q[2] }, p), `${k} board hidden`); } }
    assert.ok(T.clear(W(0, 1, 0), { x: n.mirror[0], y: n.mirror[1] + 0.5, z: n.mirror[2] }));
    // Walk out on your hands
    const b = new Movement(m), H = { x: 0, y: 1.6, z: 0 }, L = [{}, {}], q = n.spawns[0]; b.teleport(q[0], q[1], q[2], H); for (let k = 0; k < 72 * 6; k++) { const t = k / 72; for (const i of [0, 1]) { const g = (t / 0.46 + i * 0.5) % 1, on = g < 0.5, v = on ? g / 0.5 : 1 - (g - 0.5) / 0.5, d = 0.5 - v, a = i ? 0.23 : -0.23; L[i] = { x: a * c + d * s, y: on ? 0.95 : 1.3, z: -a * s + d * c }; } b.update(1 / 72, H, L, [0, 0]); }
    const out = Math.hypot(b.head.x - n.x, b.head.z - n.z); assert.ok(out > 7, `only got ${out.toFixed(1)} m from the middle`);
  });
}
test('each map has its own lobby', () => assert.equal(names.size, MAPS.length));
