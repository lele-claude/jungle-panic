/** CRYSTAL CAVES: seven chambers around a chasm, threaded by a river that glows. */
import { Kit, fbm, noise, ss, clamp, rgb, mixc, spline, vec } from '../kit.js';
import { surfaceNets } from '../nets.js';

// name, centre, radii, floor height, crystal colour
const ROOMS = [
  ['Entry Hall', [0, 4, 36], [13, 9, 12], 0, 0x5ee6ff], ['The Great Chasm', [0, 3, 0], [22, 19, 20], -12, 0x7a7bff], ['Ember Vault', [-34, 4, 14], [12, 9, 11], -1, 0xff8a3c], ['Rose Gallery', [34, 6, 12], [12, 10, 12], 1, 0xff6ad5],
  ['Drowned Hall', [-28, -7, -22], [14, 9, 12], -13, 0x3cf0c0], ['Emerald Loft', [28, 10, -24], [12, 8, 11], 5, 0x7dff5a], ['Heart of the Mountain', [0, 8, -42], [12, 11, 9], 2, 0xffe27a],
];
// from, to, radius, via
const TUNNELS = [[0, 1, 3.4], [0, 2, 2.7, [-20, 2, 32]], [0, 3, 2.7, [20, 4, 32]], [2, 1, 2.6], [3, 1, 2.8], [2, 4, 2.4, [-40, -4, -4]], [4, 1, 3.6], [3, 5, 2.4, [40, 9, -6]], [5, 1, 2.6], [5, 6, 2.4, [18, 12, -40]], [4, 6, 2.0, [-20, 0, -40]], [6, 1, 2.2]];

import { geodeLobby } from './lobbies.js';

export function buildCaves() {
  const k = new Kit(77), r = k.rng, { nrm } = vec, tubes = TUNNELS.map(([a, b, R, via]) => { const A = ROOMS[a], B = ROOMS[b], pa = [A[1][0], A[3] + R * 0.8 + 0.4, A[1][2]], pb = [B[1][0], Math.max(B[3] + R * 0.8 + 0.4, b === 1 ? A[3] - 2 : -99), B[1][2]]; return { R, p: spline(via ? [pa, via, pb] : [pa, [(pa[0] + pb[0]) / 2 + (a * 7 % 5) - 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2], pb], 12) }; });
  for (const t of tubes) t.b = [0, 1, 2].flatMap((q) => [Math.min(...t.p.map((p) => p[q])) - t.R, Math.max(...t.p.map((p) => p[q])) + t.R]);
  const riverX = (z) => 5.5 * Math.sin(z * 0.12), segD = (x, y, z, a, b, R) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * t, (y - a[1] - dy * t) * 1.05, z - a[2] - dz * t) - R; };
  const smin = (a, b, q) => { const h = Math.max(q - Math.abs(a - b), 0) / q; return Math.min(a, b) - h * h * q * 0.25; };
  const PILLARS = [[-9, 5, 2.2, -1], [-3, -4, 2.0, 1.6], [6, 4, 2.4, -3], [10, -6, 1.9, 3.2], [-12, -8, 2.1, -4], [2, 10, 1.8, 0.4], [4, -13, 2.2, 0.2], [-7, 13, 1.7, -2.2], [13, 7, 1.8, 1.2]];
  /** Negative inside open air. */
  const open = (x, y, z) => {
    let d = 1e3; for (const [, c, R, fl] of ROOMS) { const a = (x - c[0]) / R[0], b = (y - c[1]) / R[1], e = (z - c[2]) / R[2], q = Math.sqrt(a * a + b * b + e * e), s = (q - 1) * Math.min(R[0], R[1], R[2]); if (s > 14) { d = Math.min(d, s); continue; } d = smin(d, Math.max(s, fl - y + 0.7 * (fbm(x * 0.16, 2, z * 0.16, 2) - 0.5)), 2.2); }
    for (const t of tubes) { const B = t.b, far = Math.max(B[0] - x, x - B[1], B[2] - y, y - B[3], B[4] - z, z - B[5]); if (far > d + 2 || far > 9) { if (far > 0) d = Math.min(d, Math.max(far, 1)); continue; } for (let i = 0; i < 12; i++) { const s = segD(x, y, z, t.p[i], t.p[i + 1], t.R); if (s < d + 2) d = smin(d, s, 1.6); } }
    if (d < 6 && Math.abs(z) < 21) { const e = Math.max(Math.abs(x - riverX(z)) - 4.2, Math.abs(y + 13.4) - 2.2); d = smin(d, e, 1.8); }
    if (d < 4) for (const [px, pz, R, top] of PILLARS) { const q = Math.hypot(x - px, z - pz), rr = R * (0.72 + 0.42 * ss(top - 5, top, y)) + 0.5 * (noise(x * 0.7, y * 0.5, z * 0.7) - 0.5); d = -smin(-d, Math.max(q - rr, y - top), 0.7); }
    if (Math.abs(d) < 4) d += (fbm(x * 0.24, y * 0.3, z * 0.24, 3) - 0.5) * 2.1 + (Math.abs(((y * 0.55 + noise(x * 0.1, 0, z * 0.1) * 3) % 1) - 0.5) - 0.25) * 0.5;
    const e = Math.hypot(x, z - 38); if (e < 12) { d = Math.min(d, Math.max(e - 8, y - 7.5)); d = Math.max(d, Math.min(0.55 - y, 9.5 - e)); } // a clean hall for the lobby: open above, level below
    return d;
  };
  const m = surfaceNets((x, y, z) => -open(x, y, z), [-52, -18, -56], [52, 26, 54], 0.92), A = rgb(0x5a4a86), B = rgb(0x2f5f7a), C = rgb(0x8a6aa0), base = k.P.length / 3; k.solid = 'rock';
  const near = (x, y, z) => { let b = null, bd = 1e9; for (const R of ROOMS) { const d = Math.hypot(x - R[1][0], (y - R[1][1]) * 0.8, z - R[1][2]); if (d < bd) { bd = d; b = R; } } return b; };
  for (let i = 0; i < m.p.length; i += 3) { const x = m.p[i], y = m.p[i + 1], z = m.p[i + 2], n = [m.n[i], m.n[i + 1], m.n[i + 2]], q = fbm(x * 0.12, y * 0.2, z * 0.12, 3), up = ss(0.55, 0.9, n[1]); k.mat(up > 0.5 ? 'moss' : 'rock', mixc(mixc(mixc(A, B, ss(0.35, 0.65, q)), C, ss(0.58, 0.75, fbm(x * 0.3, y * 0.3, z * 0.3, 2))), mixc(rgb(near(x, y, z)[4]), [0.1, 0.12, 0.14], 0.72), up * 0.55), {}); const an = n.map(Math.abs); k.v([x, y, z], n, (an[0] > an[2] && an[1] < 0.6 ? z : x) * 0.3, (an[1] < 0.6 ? y : z) * 0.3); }
  for (let i = 0; i < m.i.length; i += 3) k.tri(base + m.i[i], base + m.i[i + 1], base + m.i[i + 2]); k.solid = null; k.height = null;
  const hitFrom = (c, d, max = 40) => { let t = 0; for (let i = 0; i < 70 && t < max; i++) { const p = [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t], s = open(...p); if (s > -0.05) { const e = 0.3, n = nrm([open(p[0] - e, p[1], p[2]) - open(p[0] + e, p[1], p[2]), open(p[0], p[1] - e, p[2]) - open(p[0], p[1] + e, p[2]), open(p[0], p[1], p[2] - e) - open(p[0], p[1], p[2] + e)]); return { p, n }; } t += Math.max(0.12, -s * 0.6); } return null; };
  const floorAt = (x, y, z) => hitFrom([x, y, z], [0, -1, 0])?.p[1] ?? y;

  geodeLobby(k, 0, 0.95, 38, Math.PI);
  for (const [, c, R, fl, hex] of ROOMS) {
    const big = R[0] > 15, n = big ? 48 : 24; for (let i = 0; i < n; i++) { const d = nrm([r.range(-1, 1), r.range(-0.75, 0.9), r.range(-1, 1)]), h = hitFrom([c[0], Math.max(c[1], fl + 3), c[2]], d); if (!h || Math.hypot(h.p[0], h.p[2] - 38) < 9.5) continue; const s = r.range(0.9, big ? 4.6 : 3.2); k.geode(h.p, h.n, s, i % 4 === 3 ? r.pick(ROOMS)[4] : hex, { glow: r.range(0.35, 0.8), lit: s > 1.0 }); }
    for (let i = 0; i < (big ? 26 : 13); i++) { const x = c[0] + r.range(-0.75, 0.75) * R[0], z = c[2] + r.range(-0.75, 0.75) * R[2], t = hitFrom([x, c[1], z], [0, 1, 0]), f = hitFrom([x, c[1], z], [0, -1, 0]); k.solid = 'rock'; k.mat('rock', mixc(A, C, r.next())); if (t && t.p[1] - c[1] < 24 && Math.hypot(x, z - 38) > 7) { const L = r.range(1, 3.6); k.lathe(x, t.p[1] + 0.4 - L, z, [[0.001, 0], [0.1, L * 0.35], [0.24, L * 0.7], [0.6, L]], 8, { wob: 0.1 }); } if (f && r.chance(0.5) && Math.hypot(x, z - 38) > 8.5) { const L = r.range(0.6, 2.2); k.lathe(x, f.p[1] - 0.3, z, [[0.6, 0], [0.28, L * 0.45], [0.11, L * 0.85], [0.001, L]], 8, { wob: 0.1 }); } k.solid = null; }
    for (let i = 0; i < 9; i++) { const x = c[0] + r.range(-0.7, 0.7) * R[0], z = c[2] + r.range(-0.7, 0.7) * R[2], y = floorAt(x, c[1], z); if (y < fl - 1.5 || Math.hypot(x, z - 38) < 9) continue; k.mushroom(x, y - 0.1, z, r.range(0.5, 1.7), r.range(0.6, 1.5), hex, { spots: 0xffffff, glow: 0.38 }); }
    k.light(c[0], c[1] + R[1] * 0.4, c[2], hex, R[0] * 1.9, 0.75);
  }
  // Floating ledges and swinging roots across the chasm
  k.solid = 'rock'; const led = [[-16, 4.5, 2], [-13, 7, -5], [-8, 9, -11], [0, 10.4, -14.5], [8, 9.2, -12], [14.5, 7.4, -4], [16, 5, 4], [0, 6.2, 3], [-5, 3.6, 8.5], [7, 3.4, 12]]; led.forEach(([x, y, z], i) => { k.mat('rock', mixc(C, B, i / 10)); k.blob(x, y, z, 1.7, 0.75, 1.5, { seg: 11, rough: 0.3, flat: 0.45, yaw: i }); k.perch(x, y + 0.5, z); const o = k.solid; k.geode([x, y - 0.55, z], [0, -1, 0], 0.9, ROOMS[i % 7][4], { lit: i % 2 === 0 }); k.solid = o; }); k.solid = null;
  for (let i = 0; i < 26; i++) { const a = r.range(0, 6.283), d = r.range(2, 17), x = Math.sin(a) * d, z = Math.cos(a) * d, t = hitFrom([x, 6, z], [0, 1, 0]); if (t) k.vine(x, t.p[1] + 0.1, z, r.range(7, 14)); }
  for (const [, c, R] of ROOMS.slice(2)) for (let i = 0; i < 5; i++) { const x = c[0] + r.range(-0.6, 0.6) * R[0], z = c[2] + r.range(-0.6, 0.6) * R[2], t = hitFrom([x, c[1], z], [0, 1, 0]); if (t) k.vine(x, t.p[1] + 0.1, z, Math.max(3, (t.p[1] - c[1]) * r.range(0.8, 1.3) + 1)); }
  k.water(-26, -21, 26, 21, -12.4, { a: 0x35e6e0, b: 0x0a3a78, flow: [0, 0.8], glow: 0.7 }); k.water(-44, -36, -12, -9, -11.6, { a: 0x3cf0b0, b: 0x0a5a5a, flow: [0.2, 0], glow: 0.5 }); k.light(0, -10, 0, 0x35e6e0, 24, 0.8);
  k.lift(0, -13, -2, 2.0, 21, 8.5); k.lift(-28, -13, -24, 1.7, 14, 7);
  k.totem(0, floorAt(0, 8, -46), -46, 1.9, 0, { hex: 0x8a7ab0, glow: 0xffe27a }); k.secret('Heart of the Mountain', 0, 4, -43, 5); k.secret('Under the river', -28, -12, -28, 4); k.secret('The high ledge', 0, 11, -14.5, 2.4); [0, 2, 4, 7, 9, 12].forEach((n, i) => { const x = -4.6 + i * 1.85, z = -36.8, y = floorAt(x, 6, z); k.crystal(x, y - 0.2, z, [0, 1, 0], 1.7 - i * 0.16, 0.24, ROOMS[i % 7][4], 0.9); k.drums.push({ id: k.drums.length, x, y: y + 1.0, z, r: 0.42, note: n + 12, bell: 1 }); });
  for (const [, c, R, fl] of ROOMS) for (let i = 0; i < (R[0] > 15 ? 0 : 7); i++) { const x = c[0] + r.range(-0.65, 0.65) * R[0], z = c[2] + r.range(-0.65, 0.65) * R[2], y = floorAt(x, Math.max(c[1], fl + 2), z); k.perch(x, y, z); if (i < 3) k.beetle(x, y + 0.25, z); } for (const [x, z, , t] of PILLARS) { k.perch(x, t, z); k.beetle(x, t + 0.4, z); } for (const t of tubes) for (const i of [2, 4, 6, 8, 10]) { const p = t.p[i], y = floorAt(...p); if (p[1] - y < 6) k.perch(p[0], y, p[2]); }
  const F = (i, dx, dz, t) => { const [, c, , fl] = ROOMS[i]; k.fruit(c[0] + dx, floorAt(c[0] + dx, Math.max(c[1], fl + 2), c[2] + dz) + 0.8, c[2] + dz, t); }; F(2, 2, 2, 'spring'); F(3, -1, 0, 'zip'); F(4, 5, -3, 'glide'); F(5, 1, 0, 'swing'); F(6, 4, 2, 'glide'); F(0, 5, -10, 'swing'); k.fruit(0, 7.8, 3, 'spring'); k.fruit(-13, 8.2, -5, 'zip');
  k.course('Chasm Crossing', [[2, 1.4, 10], [7, 4.8, 12], [0, 7.4, 3], [-5, 4.9, 8.5], [-16, 5.8, 2], [-13, 8.3, -5], [-8, 10.3, -11], [0, 11.7, -14.5], [8, 10.5, -12], [14.5, 8.7, -4]]);
  k.sounds.push({ k: 'stream', x: 0, y: -12, z: 0 }, { k: 'drips', x: 0, y: 4, z: 34 }, { k: 'drips', x: -28, y: -6, z: -22 });
  return k.finish({ id: 'caves', name: 'Crystal Caves', bounds: { x0: -51, z0: -55, x1: 51, z1: 53, y0: -30 }, indoor: true, sky: { top: 0x1a1440, mid: 0x2a2a6a, low: 0x1f3f6a, sun: 0x8090ff, dir: [0.1, 1, 0.1], fog: 0x241f5a, fogNear: 14, fogFar: 110, amb: 0x5a5ab0, ground: 0x2a3a6a, sunI: 0, ambI: 0.95 }, motes: { n: 320, hex: 0x9ff0ff, kind: 'dust' }, amb: 'cave' });
}
