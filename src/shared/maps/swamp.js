/** THE SWAMP: warm shallow water under colossal mushrooms. Caps are trampolines; geysers are lifts. */
import { Kit, fbm, ss, clamp, rgb, mixc, spline } from '../kit.js';

import { pad, toadstoolLobby } from './lobbies.js';

export function buildSwamp() {
  const k = new Kit(811), r = k.rng, S = 56, CAPS = [0xe23f6b, 0xf0762b, 0x8a4be0, 0x23b0b8, 0xf2b32e, 0xd9409f];
  const isl = [[0, 38, 8], [-26, 20, 7], [24, 16, 8], [-30, -14, 8], [6, -8, 9], [30, -24, 8], [-6, -36, 8], [-44, 4, 6], [42, 2, 6]];
  const height = (x, z) => { let h = -1.7 + 1.3 * fbm(x * 0.07, 3, z * 0.07, 3); for (const [a, b, R] of isl) { const d = Math.hypot(x - a, z - b) + 2.5 * (fbm(x * 0.2, 0, z * 0.2, 2) - 0.5); h = Math.max(h, 0.95 - ss(R * 0.35, R * 1.15, d) * 3.1 + 0.3 * fbm(x * 0.3, 1, z * 0.3, 2)); } const d = Math.hypot(x, z); return pad(h + ss(45, 54, d + 4 * fbm(x * 0.09, 2, z * 0.09, 2)) * (9 + 6 * fbm(x * 0.09, 7, z * 0.09, 2)), x, z, 0, 38, -1.15, 9, 14); };
  const M = rgb(0x6b5a34), G = rgb(0x7f9a3a), G2 = rgb(0xb5c247), P = rgb(0x7a4a6a);
  k.terrain(-S, -S, S, S, 1.25, height, (x, z, h, s) => { const n = fbm(x * 0.18, 4, z * 0.18, 3); if (s > 0.45) return ['moss', mixc(G, P, n * 0.6)]; return h < 0.18 ? ['mud', mixc(M, P, clamp(n - 0.4))] : ['grass', mixc(G, G2, ss(0.35, 0.7, n))]; }, (x, z) => (height(x, z) < 0.15 ? 'mud' : height(x, z) > 3 ? 'rock' : 'grass'));
  k.water(-S, -S, S, S, 0, { a: 0x6fae5a, b: 0x2c4a3a, flow: [0.12, 0.08], murky: 1 });
  toadstoolLobby(k, 0, 1.25, 38, Math.PI);

  // The mushroom forest: tall ones to climb to, broad ones to bounce between
  const caps = [], ok = (x, z, R) => caps.every((c) => Math.hypot(c[0] - x, c[1] - z) > (c[2] + R) * 0.86) && Math.hypot(x, z - 38) > 11 + R;
  const giants = [[-14, 4, 9, 5], [14, 2, 11.5, 5.6], [-2, -22, 14, 6.2], [-34, -2, 7.5, 4.4], [33, -8, 8.5, 4.6], [-22, -30, 10, 4.8], [20, -36, 7, 4.2], [18, 24, 6.5, 4]]; giants.forEach(([x, z, h, R], i) => { caps.push([x, z, R, h]); k.mushroom(x, height(x, z) - 0.2, z, h, R, CAPS[i % 6], { lean: 0.05, glow: i % 3 === 0 ? 0.12 : 0.03 }); for (let j = 0; j < 6; j++) { const a = i + j * 0.95, hh = 1.4 + j * (h - 2) / 6, sr = Math.min(R * 0.3, 0.3 + h * 0.06); k.solid = 'wood'; k.mat('cap', 0xf6c36a); k.blob(x + Math.sin(a) * sr * 1.0, height(x, z) + hh, z + Math.cos(a) * sr * 1.0, 0.5, 0.13, 0.5, { seg: 9, rough: 0.05 }); k.solid = null; } });
  for (let i = 0; i < 700 && caps.length < 58; i++) { const a = r.range(0, 6.283), d = 44 * Math.sqrt(r.next()), x = Math.sin(a) * d, z = Math.cos(a) * d, R = r.range(0.8, 2.6); if (!ok(x, z, R)) continue; const h = R * r.range(0.8, 1.9) + 0.4; caps.push([x, z, R, h]); k.mushroom(x, height(x, z) - 0.15, z, h, R, r.pick(CAPS), { lean: 0.12, glow: r.chance(0.25) ? 0.3 : 0 }); }

  // Great mangroves standing on arched roots
  for (const [x, z, h, R] of [[-26, 20, 21, 1.5], [24, 16, 23, 1.7], [6, -8, 25, 1.8], [-30, -14, 20, 1.5], [30, -24, 22, 1.6], [-6, -36, 21, 1.5]]) {
    const g = height(x, z); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + x, L = r.range(4, 6.5), s = Math.sin(a), c = Math.cos(a), e = height(x + s * L, z + c * L); k.solid = 'wood'; k.mat('bark', 0x6d5a4a); k.tube(spline([[x + s * R * 0.4, g + 5.2, z + c * R * 0.4], [x + s * L * 0.45, g + 4.4, z + c * L * 0.45], [x + s * L * 0.86, g + 2, z + c * L * 0.86], [x + s * L, e - 0.4, z + c * L]], 8), [0.42, 0.2], 7, { rough: 0.12, cap: false }); k.perch(x + s * L * 0.45, g + 4.8, z + c * L * 0.45); }
    k.tree(x, z, { y: g + 3.6, h: h - 4, r: R * 0.72, limbs: 8, reach: 6.2, crown: 3.6, roots: 0, bark: 0x6d5a4a, leaf: 0x4f7a34, hi: 0xc9c653, vines: 0.75, first: 0.12 }); for (let i = 0; i < 14; i++) { const a = i * 0.45, q = [x + Math.sin(a) * 4.2, g + 9 + (i % 4) * 2.2, z + Math.cos(a) * 4.2]; k.mat('moss', 0xa3b86a); k.leaf(q, [0.1, -1, 0.1], [1, 0, 0], r.range(1.2, 2.6), 0.2, { droop: 0.2, n: 4, sway: 0.9, wide: 0.3 }); }
  }
  // Boardwalks and stilt village
  const post = (x, z, y) => { k.solid = 'wood'; k.mat('bark', 0x5b4632); k.tube([[x, height(x, z) - 0.4, z], [x, y - 0.05, z]], 0.12, 6); k.solid = null; }, decks = [[-12, 26, 1.6, 2.6], [10, 27, 2.2, 2.4], [-38, 14, 2.6, 2.8], [2, 10, 2.4, 3.2], [-20, -8, 3.2, 2.6], [18, -14, 3.6, 3], [38, 14, 2.4, 2.6], [-14, -44, 2.6, 2.6]];
  decks.forEach(([x, z, y, R], i) => { for (let j = 0; j < 5; j++) post(x + Math.sin(j * 1.257) * R * 0.8, z + Math.cos(j * 1.257) * R * 0.8, y); k.deck(x, y, z, R, { rail: false }); if (i % 2) k.hut(x, y, z - 0.2, i, 0.95); else { k.barrel(x + 1.2, y, z + 1, 0.9); k.barrel(x + 0.6, y, z + 1.5, 0.75); } k.lantern(x + R * 0.8, y + 1.9, z); post(x + R * 0.8, z, y + 2.3); });
  const br = (i, j, o) => { const [ax, az, ay, aR] = decks[i], [bx, bz, by, bR] = decks[j], a = Math.atan2(bx - ax, bz - az), s = Math.sin(a), c = Math.cos(a); k.bridge([ax + s * aR, ay, az + c * aR], [bx - s * bR, by, bz - c * bR], { sag: 0.05, ...o }); }; br(0, 3); br(1, 3); br(3, 4, { broken: 0.2 }); br(3, 5, { broken: 0.15 }); br(1, 6); br(0, 2, { broken: 0.12 }); br(4, 7);
  // Lily pads
  for (let i = 0; i < 60; i++) { const a = r.range(0, 6.283), d = r.range(4, 43), x = Math.sin(a) * d, z = Math.cos(a) * d; if (height(x, z) > -0.55 || Math.hypot(x, z - 38) < 10) continue; const R = r.range(0.5, 1.5); k.solid = 'leaf'; k.mat('leaf', mixc(rgb(0x4d9a45), rgb(0x9ccf5a), r.next())); k.lathe(x, 0.03, z, [[R * 0.98, -0.04], [R * 1.04, 0.09], [R * 0.94, 0.02], [0.001, 0.0]], 14); k.solid = null; if (r.chance(0.35)) k.flower(x + R * 0.3, 0.02, z, 1.1, r.pick([0xffb3e2, 0xffffff, 0xff7ab8])); if (R > 0.9) k.perch(x, 0.05, z); }
  // Geysers
  for (const [x, z] of [[-8, 18], [27, 4], [-20, -20], [12, -26], [-40, -6]]) { const g = Math.max(-0.2, height(x, z)); k.solid = 'rock'; k.mat('mud', 0x8a6a4a); k.lathe(x, g - 0.5, z, [[1.7, 0], [1.1, 0.75], [0.8, 0.95], [0.62, 0.85], [0.55, 0.3]], 14, { wob: 0.05 }); k.solid = null; k.lift(x, g, z, 1.35, 11, 7.5); k.light(x, g + 1, z, 0xbfffd0, 4, 0.4); }
  k.backdrop(48, 55, 78, [0x5a6a34, 0x6a4a6a, 0x4a7a4a]);
  k.undergrowth({ area: { x0: -46, z0: -46, x1: 46, z1: 46 }, broad: 0x4a8a5a, flowers: [0xffb3e2, 0xffe05a, 0xb07aff, 0xff7a4a] }, 0.5, (x, z, h) => h < 0.22 || h > 7 || Math.hypot(x, z - 38) < 8);
  for (let i = 0; i < 90; i++) { const a = r.range(0, 6.283), d = r.range(6, 46), x = Math.sin(a) * d, z = Math.cos(a) * d, h = height(x, z); if (h < -0.9 || h > 0.05) continue; for (let j = 0; j < 5; j++) { k.mat('leaf', mixc(rgb(0x7a9a3c), rgb(0xc2c258), r.next())); k.leaf([x + r.range(-0.3, 0.3), h, z + r.range(-0.3, 0.3)], [r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)], [0, 1, 0], r.range(1.1, 2), 0.035, { droop: 0.25, n: 3, sway: 0.4, fold: 0 }); } }
  // Frog-king's log: secret under the biggest cap
  k.totem(-2, height(-2, -25.5), -25.5, 1.4, 0, { hex: 0x7a8a6a, glow: 0xa6ff5c }); k.secret('The Mushroom King', -2, 14 + 3.8, -22, 3.5); k.secret('Village elder’s hut', 10, 3, 27, 1.8); [0, 3, 5, 7, 10].forEach((n, i) => k.drum(-13.2 + i * 0.72, 1.6, 27.6, 0.27, n, 0x5a9a6a)); k.beetle(-2, 18, -22);
  k.fruit(14, 11.5 + 3.7, 2, 'glide'); k.fruit(-14, 9 + 3.3, 4, 'swing'); k.fruit(2, 3.1, 10, 'zip'); k.fruit(-34, 10.2, -2, 'spring'); k.fruit(20, 9.6, -36, 'zip'); k.fruit(18, -0.1, 34, 'spring'); k.fruit(-14, 3.3, -44, 'glide'); k.fruit(38, 3.1, 14, 'swing');
  for (let i = 0; i < 16; i++) { const c = caps[(i * 3 + 1) % caps.length]; k.beetle(c[0], height(c[0], c[1]) + c[3] + c[2] * 0.53 + 0.15, c[1]); }
  k.course('Cap Hopper', [[-12, 3.3, 26.8], [-13.5, 13, 4], [2, 3.2, 10], [14, 16, 2], [18, 4.4, -14], [-2, 18.6, -22], [-20, 4, -8], [-34, 11, -2]]);
  k.sounds.push({ k: 'frogs', x: -18, y: 0, z: 12 }, { k: 'frogs', x: 22, y: 0, z: -16 }, { k: 'bubble', x: 27, y: 1, z: 4 }, { k: 'bubble', x: -20, y: 1, z: -20 });
  return k.finish({ id: 'swamp', name: 'The Swamp', bounds: { x0: -50, z0: -50, x1: 50, z1: 50, y0: -14 }, sky: { top: 0x6a5ac0, mid: 0xf0a58a, low: 0xffd98a, sun: 0xffc27a, dir: [-0.62, 0.55, 0.42], fog: 0xe0a08c, fogNear: 34, fogFar: 150, amb: 0xb89ad0, ground: 0x6a6a3a, sunI: 2.3, ambI: 0.95 }, motes: { n: 340, hex: 0xd6ff7a, kind: 'firefly' }, amb: 'swamp' });
}
