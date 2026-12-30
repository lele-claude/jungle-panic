import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../src/shared/room.js';
import { MAPS, getMap } from '../src/shared/maps/index.js';
getMap.keep = 4;
const room = (o) => { const ev = []; const r = new Room((to, e, d) => ev.push([to, e, d]), { code: 'TEST', ...o }); return { r, ev, last: (to, e) => ev.filter((q) => q[0] === to && q[1] === e).at(-1)?.[2] }; };

test('friends can be on different maps and meet again', () => {
  const { r, ev, last } = room(); r.join('a', { name: 'Ana' }); r.join('b', { name: 'Ben' }); assert.equal(last('a', 'welcome').map, 'jungle'); r.tick(2); r.input('b', { t: 'travel', v: 'caves' });
  assert.equal(last('b', 'travel').from, 'jungle'); assert.deepEqual(last('b', 'travel').players.map((p) => p.id), ['b']); assert.ok(ev.some((e) => e[0] === 'a' && e[1] === 'leave' && e[2].id === 'b')); assert.equal(last('a', 'roster').list.find((p) => p.id === 'b').map, 'caves');
  r.tick(0.05); const S = r.snapshots(); assert.equal(S.length, 2); for (const s of S) assert.deepEqual(s.s.p.map((p) => p.id), s.ids);
  const n = ev.length; r.input('b', { t: 'mode', v: 'tag' }); assert.ok(!ev.slice(n).some((e) => e[0] === 'a'), 'maps do not hear each other'); r.tick(2); r.input('a', { t: 'travel', v: 'caves' }); assert.deepEqual(last('a', 'travel').players.map((p) => p.id).sort(), ['a', 'b']);
  r.tick(26); assert.equal(r.zones.size, 1, 'empty maps are put away');
});
test('voice introductions reach only people in the room; bad trips are refused; rooms fill at ten', () => { const { r, last } = room(); for (let i = 0; i < 10; i++) assert.equal(r.join('p' + i, { name: 'P' }), null); assert.match(r.join('p10', {}), /full/); r.input('p1', { t: 'sig', to: 'p2', d: 5 }); assert.equal(last('p2', 'sig').from, 'p1'); r.input('p1', { t: 'sig', to: 'zz', d: 5 }); r.tick(2); r.input('p1', { t: 'travel', v: '../etc' }); assert.equal(r.people.get('p1').map, 'jungle'); r.leave('p1'); assert.equal(r.size, 9); });
for (const { id } of MAPS) test(`${id}: gates to the other three maps are open and easy to reach`, () => {
  const m = getMap(id), n = m.nest; assert.deepEqual(m.portals.map((p) => p.to).sort(), MAPS.map((q) => q.id).filter((q) => q !== id).sort());
  for (const g of m.portals) { const s = Math.sin(g.yaw), c = Math.cos(g.yaw), P = (u, h, f) => ({ x: g.x + u * c + f * s, y: g.y + h, z: g.z - u * s + f * c }); for (const u of [-0.5, 0, 0.5]) for (let f = 2; f >= 0.1; f -= 0.1) assert.ok(!m.tri.resolve(P(u, 0.5, f), 0.17), `${g.to} gate blocked at ${u},${f.toFixed(1)}`); assert.ok(!m.tri.resolve(P(0, 0.9, 1.5), 0.2), 'arrival spot'); assert.ok(m.tri.clear({ x: n.x, y: n.y + 1, z: n.z }, P(0, 1, 0.1)), 'visible'); assert.ok(s * (n.x - g.x) + c * (n.z - g.z) > 0, 'faces in'); }
});
