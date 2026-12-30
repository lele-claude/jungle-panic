/**
 * The four meeting places. Each map has its own, but they share one plan so the boards are always
 * where you expect: What shall we play straight ahead, Wardrobe left, Settings right, way out behind.
 * Three gates stand between the boards, one to each of the other maps.
 *
 * Every lobby stands clear of the ground: maps call pad() in their height function to press the
 * terrain down beneath it. tests/lobby.test.js checks nothing pokes through.
 */
import { noise, rgb, mixc, spline, ss } from '../kit.js';

/** Level the ground around a lobby: exactly `y` inside r0, natural again by r1. */
export const pad = (h, x, z, cx, cz, y, r0 = 7.5, r1 = 13) => { const t = 1 - ss(r0, r1, Math.hypot(x - cx, z - cz)); return h * (1 - t) + y * t; };
export const LOBBY_R = 5.2;

/** Shared plan. Returns W(right, up, out) -> world, where `out` points at the way out. */
function plan(k, x, y, z, yaw, name, here) {
  const c = Math.cos(yaw), n = Math.sin(yaw), W = (a, b, d) => [x + a * c + d * n, y + b, z - a * n + d * c];
  k.nestInfo = {
    x, y, z, yaw, r: 5.8, name, boards: { play: W(0, 1.42, -4.35), wardrobe: W(-4.35, 1.42, -0.1), settings: W(4.35, 1.42, -0.1) }, yaws: { play: yaw, wardrobe: yaw + Math.PI / 2, settings: yaw - Math.PI / 2 }, mirror: W(-1.95, 0.5, -3.35),
    spawns: [[0, 1.2], [1.1, 1.5], [-1.1, 1.5], [0.6, 2.3], [-0.6, 2.3], [1.8, 0.6], [-1.8, 0.6], [1.6, 2.6], [-1.6, 2.6], [0, 0.2]].map(([a, b]) => W(a, 0.9, b)),
  };
  for (const [a, b] of [[0, 1.5], [0, 4.4], [2, 3], [-2, 3]]) k.perch(...W(a, 0, b));
  k.portals = []; ALL.filter((m) => m !== here).forEach((m, i) => gate(k, W, yaw, [-0.9, 0.9, 2.36][i], m)); computer(k, W, yaw, here); return W;
}

/** The room computer: a rattling old terminal, cased in whatever the locals had to hand. */
function computer(k, W, yaw, here) {
  const a = -2.42, c = W(Math.sin(a) * 4.55, 0, Math.cos(a) * 4.55), Y = yaw + a + Math.PI, s = Math.sin(Y), q = Math.cos(Y), L = (u, h, f = 0) => [c[0] + u * q + f * s, c[1] + h, c[2] - u * s + f * q], T = k.tint; k.tint = null;
  const [layer, hex, dark] = { jungle: ['plank', 0xb98550, 0x5f3f26], caves: ['rock', 0x6a78b8, 0x3a3f78], temple: ['brick', 0xd8b880, 0x8a6a44], swamp: ['moss', 0x7fa05a, 0x4a5a3a] }[here], B = (u, h, f, x, y, z, o = {}) => k.box(...L(u, h, f), x, y, z, { yaw: Y, bevel: 0.05, ...o }); k.solid = 'wood';
  k.mat(layer, dark); B(0, 0.2, 0.05, 0.72, 0.2, 0.36); k.mat(layer, hex); B(0, 0.43, 0.08, 0.8, 0.05, 0.44); B(0, 1.12, -0.2, 0.66, 0.5, 0.26, { bevel: 0.1 }); B(0, 1.08, -0.52, 0.46, 0.36, 0.14, { bevel: 0.09 }); B(0, 0.55, 0.0, 0.3, 0.09, 0.2);
  k.mat('plain', 0x20242a, { gloss: 0.6 }); B(0, 1.14, 0.052, 0.58, 0.4, 0.02, { bevel: 0.015 }); k.mat(layer, hex); B(0, 0.53, 0.42, 0.72, 0.045, 0.3, { pitch: 0.6, bevel: 0.03 }); k.solid = null;
  for (const e of [-1, 1]) { k.mat('gold', 0xc9a24a, { gloss: 0.8 }); k.tube(spline([L(e * 0.2, 1.6, -0.22), L(e * 0.42, 1.95, -0.25), L(e * 0.62, 2.3, -0.2)], 6), 0.014, 5); k.mat('plain', e > 0 ? 0xff5a4a : 0x7dff9a, { em: 1.4 }); k.blob(...L(e * 0.62, 2.33, -0.2), 0.045, 0.045, 0.045, { seg: 8, rough: 0 }); }
  for (const [u, col] of [[0.44, 0x7dff9a], [0.5, 0xffc93c]]) { k.mat('plain', col, { em: 1.2 }); k.blob(...L(u, 0.69, 0.08), 0.018, 0.018, 0.018, { seg: 6, rough: 0 }); } for (let i = 0; i < 4; i++) { k.mat('leaf', mixc(rgb(0x3f8f3a), rgb(0xa8d050), k.rng.next())); k.leaf(L(-0.55 + i * 0.14, 1.6, -0.2 + (i % 2) * 0.12), [q * (i - 1.5) * 0.4, 0.8, -s * (i - 1.5) * 0.4], [0, 1, 0], 0.24, 0.07, { n: 3, sway: 0.2 }); }
  k.light(...L(0, 1.1, 0.6), 0x7dffb0, 2.6, 0.5); k.nestInfo.computer = { yaw: Y, screen: L(0, 1.14, 0.08), keys: L(0, 0.575, 0.455), pitch: 0.6 - Math.PI / 2 }; k.tint = T;
}
const ALL = ['jungle', 'caves', 'temple', 'swamp'];
/** A doorway to another map, built out of the place it leads to. Walk your hands through it. */
function gate(k, W, yaw, a, to) {
  const c = W(Math.sin(a) * 4.72, 0, Math.cos(a) * 4.72), Y = yaw + a + Math.PI, s = Math.sin(Y), q = Math.cos(Y), L = (u, h, f = 0) => [c[0] + u * q + f * s, c[1] + h, c[2] - u * s + f * q], o = k.solid, R = k.rng, np = k.perches.length; k.portals.push({ to, x: c[0], y: c[1], z: c[2], yaw: Y, sign: to === 'swamp' ? [2.98, 0.2] : [2.52, 0.42] }); // the swamp gate's cap is wide, so its sign stands on top
  if (to === 'jungle') { k.solid = 'wood'; for (const e of [-1, 1]) { k.mat('bark', 0x7a5236); k.tube(spline([L(e * 1.0, -0.2, -0.05), L(e * 0.94, 1.0), L(e * 0.82, 1.85), L(0, 2.22)], 9), [0.17, 0.1], 7, { rough: 0.15 }); k.tube(spline([L(e * 1.08, -0.1, 0.1), L(e * 0.86, 0.9, 0.1), L(e * 1.0, 1.7, 0.05), L(e * 0.3, 2.3, 0.05)], 8), [0.07, 0.04], 5); } k.solid = null; for (let i = 0; i < 26; i++) { const t = (i / 25) * Math.PI, u = Math.cos(t) * 0.98, h = 1.35 + Math.sin(t) * 0.95; k.mat('leaf', mixc(rgb(0x3c9a30), rgb(0xb4e04a), R.next() * 0.8)); k.leaf(L(u, h, 0.05), [u * q + s * 0.5, 0.35, -u * s + q * 0.5], [0, 1, 0], R.range(0.3, 0.45), 0.11, { n: 3, droop: 1, sway: 0.3 }); } for (const e of [-1, 1]) k.flower(...L(e * 1.0, 0, 0.3), 0.9, 0xff5a7a); }
  if (to === 'caves') { k.solid = 'crystal'; const C = [0x5ee6ff, 0x9a7bff, 0xff6ad5]; for (let i = 0; i < 13; i++) { const t = (i / 12) * Math.PI, u = Math.cos(t) * 1.0, h = 1.15 + Math.sin(t) * 1.02, low = i < 2 || i > 10; k.crystal(...L(u, low ? h - 1.0 : h, 0), [u * q, low ? 1.4 : Math.sin(t) * 1.2, -u * s], low ? 1.25 : 0.6 + (i % 3) * 0.14, low ? 0.2 : 0.15, C[i % 3], 0.75); } for (const e of [-1, 1]) k.crystal(...L(e * 1.0, -0.05, 0), [0, 1, 0], 1.6, 0.17, C[1], 0.5); k.solid = null; k.light(...L(0, 1.6, 0.7), 0x5ee6ff, 3.5, 0.6); }
  if (to === 'temple') { k.solid = 'stone'; for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { k.mat('brick', mixc(rgb(0xdcc08c), rgb(0xb0885a), R.next() * 0.6)); k.box(...L(e * 1.02, 0.27 + i * 0.52), 0.21, 0.25, 0.22, { yaw: Y, bevel: 0.04, wear: 0.05 }); } k.mat('brick', 0xdcc08c); k.box(...L(0, 2.24), 1.32, 0.17, 0.26, { yaw: Y, bevel: 0.05 }); k.solid = null; k.mat('gold', 0xf0b83a, { gloss: 0.9, em: 0.2 }); for (const e of [-1, 1]) k.blob(...L(e * 1.02, 2.5), 0.14, 0.14, 0.14, { seg: 9, rough: 0 }); for (const e of [-1, 1]) k.box(...L(e * 1.02, 1.3, 0.23), 0.09, 0.09, 0.015, { yaw: Y, roll: 0.785, bevel: 0.01 }); }
  if (to === 'swamp') { k.solid = 'wood'; for (const e of [-1, 1]) { k.mat('cap', 0xf0dfc0); k.lathe(...L(e * 1.0, -0.1), [[0.24, 0], [0.16, 0.5], [0.14, 1.6], [0.2, 2.15]], 10); } k.solid = 'cap'; k.mat('cap', 0xd9409f, { gloss: 0.35, em: 0.08 }); k.lathe(...L(0, 2.08), [[0.001, 0.02], [0.9, 0.0], [1.42, -0.06], [1.47, 0.02], [1.2, 0.24], [0.65, 0.4], [0.001, 0.45]], 22); k.solid = null; k.mat('cap', 0xfff2d0, { em: 0.1 }); for (let i = 0; i < 6; i++) { const b = i * 1.047; k.blob(...L(Math.sin(b) * 0.95, 2.38, Math.cos(b) * 0.95), 0.13, 0.05, 0.13, { seg: 8, rough: 0 }); } for (const e of [-1, 1]) k.mushroom(...L(e * 1.32, 0, 0.18), 0.32, 0.26, e > 0 ? 0xf2b32e : 0x23b0b8, { lean: 0, glow: 0.2 }); }
  k.perches.length = np; k.solid = o;
}
/** Two posts holding a board up, in whatever material suits the place. */
function stand(k, W, post) { for (const [a, d, sx, sz] of [[0, -4.45, 1, 0], [-4.45, -0.1, 0, 1], [4.45, -0.1, 0, 1]]) for (const e of [-1, 1]) post(W(a + sx * e * 1.78, 0, d + sz * e * 1.78)); }
const ring = (n, f, from = 0, to = 6.2832) => { for (let i = 0; i < n; i++) f(from + ((to - from) * i) / n, i); };
const FLAGS = [0xff5a4a, 0xffd23c, 0x2fb7b0, 0x9b4fd8, 0x86d42c];

/** THE JUNGLE: a hollowed stump with a living roof beam. Pegs go up to the rim; vines hang from the beam. */
export function stumpLobby(k, x, y, z, yaw) {
  const W = plan(k, x, y, z, yaw, 'The Stump', 'jungle'), r = LOBBY_R, seg = 24, R = k.rng, gap = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.46, ht = (a) => 2.95 + 0.7 * noise(Math.sin(a) * 2.2 + 7, Math.cos(a) * 2.2); k.solid = 'wood';
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832; if (gap((a + b) / 2)) continue; const Q = (q, rad, h) => W(Math.sin(q) * rad, h, Math.cos(q) * rad), f = (rad, out) => { const g = (h) => rad * (out && h < 0.1 ? 1.2 : 1); return [Q(a, g(-1.6), -1.6), Q(b, g(-1.6), -1.6), Q(b, rad, 0.9), Q(a, rad, 0.9), Q(a, rad, ht(a)), Q(b, rad, ht(b))]; }, o = f(r + 0.9, 1), n = f(r, 0);
    k.mat('bark', 0x7a5236); k.face([o[0], o[1], o[2], o[3]], 0.8); k.face([o[3], o[2], o[5], o[4]]); k.mat('plank', 0xc98f5a, { scale: 2.4, em: 0.07 }); k.face([n[1], n[0], n[3], n[2]], 0.8); k.face([n[2], n[3], n[4], n[5]]); k.mat('plank', 0xe8c088); k.face([o[4], o[5], n[5], n[4]]);
    if (gap(b + 0.13)) k.face([o[1], n[1], n[2], n[5], o[5], o[2]], 0.85); if (gap(a - 0.13)) k.face([n[0], o[0], o[3], o[4], n[4], n[3]], 0.85);
  }
  k.solid = null; k.deck(x, y, z, r + 0.1, { rail: false, hex: 0xc99a62 }); for (let i = 0; i < 3; i++) k.perches.pop();
  // Pegs either side of the way out, up to the rim
  k.solid = 'wood'; for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const a = e * (0.68 + (i % 2) * 0.09), P = (d) => W(Math.sin(a) * d, 0.1 + i * 0.45, Math.cos(a) * d); k.mat('bark', 0x5f3f26); k.tube([P(r + 0.8), P(r + 1.2)], 0.055, 6); }
  // A fallen limb across the top, with vines to practise on
  k.mat('bark', 0x74502f); k.tube(spline([W(-6.6, 3.1, 1.9), W(-2.5, 4.5, 2.1), W(2.5, 4.6, 1.9), W(6.6, 3.2, 2.1)], 12), [0.34, 0.26], 9, { rough: 0.12 }); k.solid = null; for (const a of [-1.7, 1.7]) { const p = W(a, 4.35, 2.05); k.vine(p[0], p[1], p[2], 3.1); }
  for (const a of [-4.6, 4.7]) k.crown(...W(a, 4.1, 2), 1.5, { n: 16, solid: false });
  ring(30, (a, i) => { const P = (q, h) => W(Math.sin(q) * (r - 0.08), h, Math.cos(q) * (r - 0.08)); k.mat('plain', FLAGS[i % 5], { sway: 0.02 }); k.face([P(a, 2.86), P(a + 0.12, 2.86), P(a + 0.06, 2.58)]); }, 0.62, 5.66);
  for (const e of [-1, 1]) k.lantern(...W(e * 2.75, 2.6, 4.7)); k.lantern(...W(0, 3.6, -4.2), 0xffd27a); for (const [a, b] of [[-3, -1], [3, -1], [0, 1.5]]) k.light(...W(a, 2.2, b), 0xffc88a, 7, 0.8);
  for (let i = 0; i < 12; i++) { const a = 0.75 + (i / 12) * 4.8, p = W(Math.sin(a) * (r + 2.2), -0.5, Math.cos(a) * (r + 2.2)); i % 2 ? k.fern(...p, R.range(1.2, 1.7)) : k.broad(...p, R.range(1.1, 1.6)); }
}

/** CRYSTAL CAVES: a polished dais inside a cracked-open geode. The small crystals ring like bells. */
export function geodeLobby(k, x, y, z, yaw) {
  const W = plan(k, x, y, z, yaw, 'The Geode', 'caves'), C = [0x5ee6ff, 0xff6ad5, 0x9a7bff, 0x7dff9a]; k.solid = 'stone'; k.mat('rock', 0x4d5a8c, { gloss: 0.5 }); k.lathe(x, y, z, [[6.3, -1.4], [6.1, -0.35], [5.75, -0.02], [0.001, 0]], 40);
  k.solid = null; for (const [r, c, w] of [[5.2, 0x5ee6ff, 0.09], [3.2, 0x9a7bff, 0.06], [1.2, 0xff6ad5, 0.05]]) { k.mat('crystal', c, { em: 1.3, gloss: 1 }); k.lathe(x, y, z, [[r + w, 0.004], [r + w * 0.6, 0.018], [r - w * 0.6, 0.018], [r - w, 0.004]], 48); } ring(8, (a) => { const s = Math.sin(a), c = Math.cos(a); k.mat('crystal', 0x9a7bff, { em: 0.9 }); k.tube([[x + s * 1.35, y + 0.006, z + c * 1.35], [x + s * 5.05, y + 0.006, z + c * 5.05]], 0.022, 4, { cap: false }); });
  // Shell of tall crystals leaning outward, open at the way out and at the back corners
  k.solid = 'crystal'; ring(22, (a, i) => { const m = Math.atan2(Math.sin(a), Math.cos(a)), A = Math.abs(m); if (A < 0.62 || Math.abs(A - 2.3) < 0.2) return; const s = Math.sin(a), c = Math.cos(a), h = 2.7 + ((i * 7) % 5) * 0.42, o = W(s, 0, c), d = [o[0] - x, 0, o[2] - z]; k.crystal(...W(s * 5.75, -0.4, c * 5.75), [d[0] * 0.3, 1, d[2] * 0.3], h, 0.46, C[i % 4], 0.42); k.crystal(...W(s * 6.35 + c * 0.35, -0.6, c * 6.35 - s * 0.35), [d[0] * 0.5, 1, d[2] * 0.5], h * 0.62, 0.32, C[(i + 1) % 4], 0.6); });
  stand(k, W, (p) => k.crystal(p[0], p[1] - 0.1, p[2], [0, 1, 0], 2.85, 0.13, 0x5ee6ff, 0.8)); k.solid = null;
  // Floating chandelier with vines to swing from
  k.solid = 'rock'; k.mat('rock', 0x5a4a86); k.blob(...W(0, 5.1, 1.6), 1.5, 0.5, 1.3, { seg: 12, rough: 0.25, flat: 0.5 }); k.solid = null; for (let i = 0; i < 9; i++) { const a = i * 0.698, p = W(Math.sin(a) * 0.85, 4.75, 1.6 + Math.cos(a) * 0.7); k.crystal(...p, [0, -1, 0], 0.55 + (i % 3) * 0.22, 0.1, C[i % 4], 0.9); } k.light(...W(0, 3.9, 1.6), 0xb9a8ff, 11, 1.4); for (const a of [-1.6, 1.6]) { const p = W(a * 0.72, 4.75, 1.6); k.vine(p[0], p[1], p[2], 3.4); }
  for (const e of [-1, 1]) { k.light(...W(e * 4.2, 1.6, -1), C[e > 0 ? 1 : 0], 8, 1.1); }
  [0, 4, 7, 12].forEach((n, i) => { const e = i < 2 ? -1 : 1, p = W(e * (2.05 + (i % 2) * 0.38), 0, 5.05 - (i % 2) * 0.2); k.crystal(p[0], p[1] - 0.05, p[2], [0, 1, 0], 1.0 - i * 0.13, 0.11, C[i], 1.0); k.drums.push({ id: k.drums.length, x: p[0], y: p[1] + 0.6, z: p[2], r: 0.17, note: n + 12, bell: 1 }); });
}

/** THE LOST TEMPLE: a round sun court. Climb the notched columns to run along the ring above. */
export function sunCourtLobby(k, x, y, z, yaw) {
  const W = plan(k, x, y, z, yaw, 'The Sun Court', 'temple'), R = k.rng, T = k.tint, st = (h = 0xd8b47a) => { k.solid = 'stone'; k.mat('brick', mixc(rgb(h), rgb(0xa9865a), R.next() * 0.35)); }; k.tint = null; st(0xc9a873); k.lathe(x, y, z, [[7.1, -1.2], [7.1, -0.36], [6.45, -0.34], [6.4, -0.02], [6.3, 0], [0.001, 0]], 44);
  // Sun mosaic
  k.solid = null; k.mat('gold', 0xf0b83a, { gloss: 0.8, em: 0.12 }); k.lathe(x, y, z, [[1.25, 0.004], [1.2, 0.016], [0.001, 0.016]], 32); k.lathe(x, y, z, [[3.35, 0.004], [3.3, 0.014], [3.12, 0.014], [3.07, 0.004]], 44); ring(16, (a, i) => { const L = i % 2 ? 2.35 : 2.95, p = (q, r) => W(Math.sin(q) * r, 0.012, Math.cos(q) * r); k.mat(i % 2 ? 'cap' : 'gold', i % 2 ? 0xc4542e : 0xf0b83a, { gloss: 0.5 }); k.face([p(a - 0.13, 1.4), p(a + 0.13, 1.4), p(a, L)]); });
  // Columns and lintel ring; the way out and both back corners stay open below
  const cols = [0.5, 1.02, 2.12, 2.62, 3.66, 4.16, 5.26, 5.78], H = 3.3; for (const a of cols) { const p = W(Math.sin(a) * 5.65, 0, Math.cos(a) * 5.65); st(); k.lathe(...p, [[0.52, 0], [0.52, 0.2], [0.36, 0.34], [0.33, H - 0.4], [0.5, H - 0.12], [0.5, H]], 12); for (let i = 0; i < 6; i++) { const b = a + Math.PI + (i % 2 ? 0.5 : -0.5), q = W(Math.sin(a) * 5.65 + Math.sin(b) * 0.38, 0.5 + i * 0.46, Math.cos(a) * 5.65 + Math.cos(b) * 0.38); st(0xe0c48e); k.box(...q, 0.13, 0.06, 0.13, { yaw: yaw + b, bevel: 0.03 }); } }
  for (let i = 0; i < 20; i++) { const a = (i + 0.5) * 0.31416, p = W(Math.sin(a) * 5.65, H + 0.2, Math.cos(a) * 5.65); st(0xdcc08c); k.box(...p, 0.92, 0.2, 0.52, { yaw: yaw + a, bevel: 0.07 }); if (i % 3 === 0) k.perch(p[0], p[1] + 0.2, p[2]); } stand(k, W, (p) => { st(0xb8945f); k.box(p[0], p[1] + 1.3, p[2], 0.13, 1.35, 0.13, { yaw, bevel: 0.04 }); }); k.solid = null;
  for (const a of [1.02, 2.62, 3.66, 5.26]) k.torch(...W(Math.sin(a) * 5.05, 2.35, Math.cos(a) * 5.05)); for (const e of [-1, 1]) k.torch(...W(e * 2.35, 2.35, 4.45)); k.light(...W(0, 2.6, 0), 0xffd9a0, 8, 0.6);
  for (const e of [-1, 1]) k.totem(...W(e * 3.9, -0.6, 7.6), 1.05, yaw + e * -0.25, { hex: 0xd8b070, glow: 0x5effc0 }); [0, 4, 7].forEach((n, i) => k.drum(...W([-2.2, 2.2, 2.75][i], 0, [5.15, 5.15, 5.0][i]), 0.24, n, 0xb5472a));
  for (let i = 0; i < 26; i++) { const a = R.range(0, 6.283), p = W(Math.sin(a) * 6.15, H + 0.35, Math.cos(a) * 6.15), o = W(Math.sin(a), 0, Math.cos(a)); for (let j = 0; j < 3; j++) { k.mat('leaf', mixc(rgb(0x3f8f3a), rgb(0xa8d050), R.next() * 0.7)); k.leaf([p[0], p[1] - j * 0.42, p[2]], [(o[0] - x) * 0.8, -0.8, (o[2] - z) * 0.8], [0, 1, 0], 0.5, 0.15, { droop: 0.5, n: 2, sway: 0.25 }); } } k.tint = T;
}

/** THE SWAMP: a deck on stilts over open water, roofed by three giant caps, with bouncy pads all round. */
export function toadstoolLobby(k, x, y, z, yaw) {
  const W = plan(k, x, y, z, yaw, 'Toadstool Landing', 'swamp'), R = k.rng, floor = (p) => k.height(p[0], p[2]) - 0.4; k.deck(x, y, z, 5.9, { rail: true, gap: [yaw], hex: 0xb98a55 }); for (let i = 0; i < 3; i++) k.perches.pop();
  k.solid = 'wood'; ring(10, (a) => { const p = W(Math.sin(a) * 5.2, -0.1, Math.cos(a) * 5.2); k.mat('bark', 0x5b4632); k.tube([[p[0], floor(p), p[2]], p], 0.17, 7); }); stand(k, W, (p) => { k.mat('bark', 0x6d5a4a); k.tube([[p[0], p[1], p[2]], [p[0], p[1] + 2.75, p[2]]], 0.1, 7); });
  // Roof caps grow up out of the water, outside the rail
  k.solid = null; for (const [a, d, h, r, c] of [[0, -7.6, 4.4, 4.4, 0x8a4be0], [-7.7, 1.6, 3.9, 3.7, 0xe23f6b], [7.7, 1.6, 4.1, 3.9, 0xf0762b]]) { const p = W(a, 0, d), g = floor(p); k.mushroom(p[0], g, p[2], y + h - g, r, c, { lean: 0, glow: 0.08 }); }
  // Low caps to bounce on and a ramp off the deck
  for (const [a, d, h, r, c] of [[-3.6, 7.2, -0.55, 1.15, 0x23b0b8], [3.6, 7.2, -0.35, 1.25, 0xf2b32e], [6.6, 6.4, 0.6, 1.2, 0xd9409f], [-6.9, 6.2, 0.4, 1.1, 0x8a4be0]]) { const p = W(a, 0, d), g = floor(p); k.mushroom(p[0], g, p[2], y + h - g, r, c, { lean: 0, glow: 0.12 }); }
  k.solid = 'wood'; for (const b of [0]) { const s = Math.sin(b), c = Math.cos(b); for (let i = 0; i < 9; i++) { const d = 6.05 + i * 0.42, p = W(s * d, -0.09 - i * 0.12, c * d); k.mat('plank', mixc(rgb(0xb98a55), rgb(0x7a5230), R.next() * 0.6)); k.box(...p, 0.85, 0.045, 0.2, { yaw: yaw + b, bevel: 0.015 }); if (i % 3 === 1) for (const e of [-1, 1]) { const q = [p[0] + Math.cos(yaw + b) * 0.8 * e, p[1], p[2] - Math.sin(yaw + b) * 0.8 * e]; k.mat('bark', 0x5b4632); k.tube([[q[0], floor(q), q[2]], [q[0], q[1] + 0.12, q[2]]], 0.07, 5); } } k.perch(...W(s * 8.8, -0.9, c * 8.8)); } k.solid = null;
  for (const e of [-1, 1]) { k.lantern(...W(e * 2.4, 2.35, 5.3), 0xffc25a); k.solid = 'wood'; k.mat('bark', 0x5b4632); k.tube([W(e * 2.4, -0.1, 5.5), W(e * 2.4, 2.75, 5.5), W(e * 2.4, 2.72, 5.25)], 0.07, 6); k.solid = null; } k.light(...W(0, 2.6, 0), 0xffd9a0, 9, 0.9); for (const [a, c] of [[-3.8, 0xe23f6b], [3.8, 0xf0762b]]) k.light(...W(a, 2.4, -1.5), c, 6, 0.6); for (const e of [-1, 1]) { const p = W(e * 1.9, 4.1, -3.2); k.vine(p[0], p[1], p[2], 2.6); }
  [0, 3, 7].forEach((n, i) => k.drum(...W([-1.75, 1.75, -2.3][i], 0, [5.2, 5.2, 5.05][i]), 0.24, n, 0x5a9a6a));
}
