/** THE JUNGLE: a valley of giant trees, joined by bridges, with a river running down from the falls. */
import { Kit, fbm, ss, clamp, rgb, mixc, spline } from '../kit.js';

export function buildJungle() {
  const k = new Kit(4021), r = k.rng, S = 62;
  const river = (z) => 13 * Math.sin(z * 0.055 + 0.6) + 5 * Math.sin(z * 0.13) - 4;
  const height = (x, z) => {
    let h = 2.6 * fbm(x * 0.045 + 3, 0, z * 0.045, 4) + 0.5 * fbm(x * 0.2, 0, z * 0.2, 2) - 0.6; const d = Math.hypot(x, z * 0.98), rim = ss(48, 58, d + 4 * fbm(x * 0.09, 2, z * 0.09, 2)); h += rim * (13 + 6 * fbm(x * 0.07, 4, z * 0.07, 3));
    if (z < 46) { const e = Math.abs(x - river(z)), cut = 1 - ss(2.6, 8.5, e); if (z > -46) h = h * (1 - cut) + (-1.9) * cut; else { const c2 = 1 - ss(2, 5, e); h = h * (1 - c2) + (h - 1.6) * c2; } }
    const nest = Math.hypot(x - 6, z - 40); h = h * ss(6, 13, nest) + 1.5 * (1 - ss(6, 13, nest)); return h;
  };
  const G = rgb(0x55983c), G2 = rgb(0x92b84c), DIRT = rgb(0xa8763f), ROCK = rgb(0x8d8a7a), SAND = rgb(0xd9bd7c);
  k.terrain(-S, -S, S, S, 1.25, height, (x, z, h, s) => { const n = fbm(x * 0.16, 7, z * 0.16, 3); if (s > 0.42) return ['rock', mixc(ROCK, G, clamp(n - 0.35))]; if (h < -0.75) return ['dirt', mixc(SAND, DIRT, clamp(-h - 0.9))]; const path = 1 - ss(0.02, 0.07, Math.abs(fbm(x * 0.05 + 20, 1, z * 0.05, 2) - 0.5)); return path > 0.5 ? ['dirt', mixc(DIRT, G, 0.25)] : ['grass', mixc(G, G2, ss(0.35, 0.7, n))]; }, (x, z) => { const h = height(x, z), e = Math.abs(height(x + 0.6, z) - height(x - 0.6, z)) + Math.abs(height(x, z + 0.6) - height(x, z - 0.6)); return e > 1.7 ? 'rock' : h < -0.9 ? 'mud' : 'grass'; });
  k.water(-34, -46, 34, 62, -0.95, { flow: [0, 0.6] });

  // The falls, and the grotto behind them
  const fx = river(-46), top = height(fx, -53);
  k.solid = 'rock'; for (let i = 0; i < 13; i++) { const a = -1.75 + (i / 12) * 3.5, R = 6.6, x = fx + Math.sin(a) * R, z = -46.8 + Math.cos(a) * R * 0.62; if (Math.abs(a) < 0.45) continue; k.rock(x, 1.0, z, 2.5, { sq: 1.5, hex: 0x7c7a6c }); k.rock(x * 0.97 + fx * 0.03, 5.1, z - 0.7, 2.3, { sq: 1.1, hex: 0x86836f }); }
  for (let i = 0; i < 7; i++) k.rock(fx - 5.4 + i * 1.8, 7.7 + Math.sin(i) * 0.3, -45.2, 2.1, { sq: 0.6, hex: 0x86836f });
  k.solid = 'rock'; k.mat('rock', 0x6a685c); k.box(fx, 8.2, -47.5, 6.6, 0.8, 3.2, { wear: 0.05, bevel: 0.3 }); k.box(fx, -1.4, -47.6, 5.4, 0.9, 3.0, { bevel: 0.2 }); k.solid = null;
  k.falls.push({ x: fx, z: -42.9, w: 4.6, y0: -1, y1: 8.6 }, { x: fx, z: -51, w: 4.2, y0: 8.4, y1: Math.max(10, top + 0.3), top: 1 }); k.water(fx - 5.2, -50.9, fx + 5.2, -43.2, 8.72, { flow: [0, 1.6] });
  k.geode([fx - 3.4, -0.4, -48.6], [0.3, 1, 0.3], 1.3, 0x55e0ff); k.geode([fx + 3.7, 0, -48.2], [-0.3, 1, 0.2], 1.0, 0xff7be0); k.totem(fx, -0.5, -49.3, 1.0, 0, { glow: 0x7dffcf }); k.secret('Behind the falls', fx, 0.4, -47.6, 3.4); k.beetle(fx - 1.6, 0.2, -48.4); k.beetle(fx + 1.8, 0.2, -47.2); k.fruit(fx, 1.1, -46.2, 'spring');

  // Giants
  const giant = (x, z, R, H) => {
    const y = height(x, z) - 1, bark = 0x80583a; k.solid = 'wood'; k.mat('bark', bark); k.tint = (p, n, c) => mixc(c, rgb(0x6fa53a), clamp(ss(0.52, 0.72, fbm(p[0] * 0.5, p[1] * 0.3, p[2] * 0.5, 2)) * (1 - p[1] / 26)) * 0.75);
    const ax = spline([[x, y, z], [x + 0.6, y + H * 0.35, z - 0.4], [x - 0.5, y + H * 0.7, z + 0.5], [x, y + H, z]], 15); k.tube(ax, (t) => R * (1.05 - 0.55 * t + 0.55 * Math.exp(-t * 11)), 20, { rough: 0.09, flare: (a, t) => 1 + 0.2 * Math.exp(-t * 9) * Math.sin(a * 6 + x), shade: (t) => 0.66 + 0.4 * Math.min(1, t * 3) });
    const n = 7, a0 = r.range(0, 6); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283, L = R * r.range(2.1, 3), s = Math.sin(a), c = Math.cos(a), g = height(x + s * L, z + c * L); k.tube(spline([[x + s * R * 0.6, y + R * 2, z + c * R * 0.6], [x + s * R * 1.45, y + R * 0.9 + 0.6, z + c * R * 1.45], [x + s * L * 0.8, g + 0.45, z + c * L * 0.8], [x + s * L * 1.15, g - 0.5, z + c * L * 1.15]], 7), [R * 0.36, 0.2], 8, { rough: 0.08, cap: false }); k.perch(x + s * R * 1.45, y + R * 1.3 + 0.6, z + c * R * 1.45); }
    k.tint = null; const limbs = 11; for (let i = 0; i < limbs; i++) { const t = 0.17 + (i / limbs) * 0.78, a = a0 + i * 2.399, L = r.range(6, 9.5) * (1.1 - t * 0.35), p = ax[Math.round(t * 15)], s = Math.sin(a), c = Math.cos(a), e = [p[0] + s * L, p[1] + r.range(0.8, 2.6), p[2] + c * L], m = [p[0] + s * L * 0.55, p[1] + 0.35, p[2] + c * L * 0.55]; k.solid = 'wood'; k.mat('bark', bark); k.tube(spline([p, m, e], 7), [0.62 - t * 0.2, 0.2], 9, { rough: 0.1 }); k.perch(m[0], m[1] + 0.4, m[2]); k.crown(e[0], e[1] + 0.3, e[2], r.range(2.1, 3), { n: 24, leaf: 1.1 }); for (const f of [0.5, 0.8]) if (r.chance(0.62)) { const q = [p[0] + s * L * f, p[1] + (f > 0.6 ? 0.9 : 0.3), p[2] + c * L * f], g = height(q[0], q[2]); if (q[1] - g > 4) k.vine(q[0], q[1] - 0.3, q[2], Math.min(12, q[1] - g - r.range(0.8, 2.6))); } }
    k.crown(x, y + H + 0.6, z, 5.5, { n: 60, leaf: 1.2 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.crown(x + Math.sin(a) * 5, y + H - 1.6, z + Math.cos(a) * 5, 3.6, { n: 26, leaf: 1.15 }); }
    // Bracket fungus: a spiral stair for hands
    for (let i = 0; i < 9; i++) { const a = a0 + 1 + i * 0.72, h = 1.8 + i * 1.05, q = ax[Math.min(14, Math.round((h / H) * 15))], R2 = R * (1.05 - 0.55 * (h / H)) * 1.02; k.solid = 'wood'; k.mat('cap', i % 2 ? 0xf0914a : 0xf3b45c, { gloss: 0.2 }); k.blob(q[0] + Math.sin(a) * R2, y + h, q[2] + Math.cos(a) * R2, 0.72, 0.16, 0.72, { seg: 11, rough: 0.05 }); k.solid = null; } return { ax, y, R };
  };
  const A = giant(0, -4, 3.1, 31), B = giant(-30, 10, 2.5, 27), C = giant(30, -12, 2.6, 27), D = giant(26, 25, 2.2, 24), E = giant(-22, -26, 2.3, 25);
  const deckAt = (g, h, R, gaps, hut) => { const q = g.ax[Math.round((h / (g.ax[15][1] - g.y)) * 15)], y = g.y + h; k.deck(q[0], y, q[2], R, { hole: g.R * 0.95, gap: gaps }); if (hut !== undefined) k.hut(q[0] + Math.sin(hut) * (R - 1.9), y, q[2] + Math.cos(hut) * (R - 1.9), hut + Math.PI / 2, 0.92); return [q[0], y, q[2]]; };
  const ang = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), P = { a: [0, -4], b: [-30, 10], c: [30, -12], d: [26, 25], e: [-22, -26] };
  const da = deckAt(A, 10.5, 5.6, [ang(P.a, P.b), ang(P.a, P.c), ang(P.a, P.d)], 0.5), da2 = deckAt(A, 18.5, 4.6, [ang(P.a, P.e)], 2.6), db = deckAt(B, 9, 4.9, [ang(P.b, P.a), ang(P.b, P.e)], 3.6), dc = deckAt(C, 11.5, 5, [ang(P.c, P.a), ang(P.c, P.d)], 1.2), dd = deckAt(D, 8.5, 4.6, [ang(P.d, P.a), ang(P.d, P.c)], 2.2), de = deckAt(E, 13.5, 4.6, [ang(P.e, P.a), ang(P.e, P.b)], 4.4);
  const link = (p, q, rp, rq, o) => { const a = Math.atan2(q[0] - p[0], q[2] - p[2]), s = Math.sin(a), c = Math.cos(a); k.bridge([p[0] + s * rp, p[1], p[2] + c * rp], [q[0] - s * rq, q[1], q[2] - c * rq], o); }; link(da, db, 5.5, 4.8); link(da, dc, 5.5, 4.9); link(da, dd, 5.5, 4.5, { broken: 0.16 }); link(da2, de, 4.5, 4.5, { sag: 0.12 }); link(db, de, 4.8, 4.5, { broken: 0.2 }); link(dc, dd, 4.9, 4.5);
  for (const d of [da, da2, db, dc, dd, de]) { k.lantern(d[0] + 3.4, d[1] + 2.1, d[2] + 2.0); k.lantern(d[0] - 3.4, d[1] + 2.1, d[2] - 2.0); k.barrel(d[0] + 2.2, d[1], d[2] - 3.4, 0.9); } [0, 2, 4, 7, 9].forEach((n, i) => k.drum(da2[0] - 1.6 + i * 0.85, da2[1], da2[2] + 3.75 - Math.abs(i - 2) * 0.12, 0.32, n));
  k.secret('Crow’s nest', 0, A.y + 32, -4, 4.5); k.beetle(0, A.y + 33.6, -4);

  k.nest(6, 1.65, 40, Math.PI);
  k.rock(5.2, 0.05, 29, 2.1, { sq: 0.42, hex: 0x9a9c88, seg: 14 });
  // Hollow log tunnel
  k.solid = 'wood'; k.mat('bark', 0x74502f); const lz = 14, lx = -9, ly = height(lx, lz) + 0.75; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283, F = (q, R, x) => [x, ly + Math.cos(q) * R, lz + Math.sin(q) * R]; k.mat('bark', 0x74502f); k.face([F(b, 1.05, lx - 4), F(a, 1.05, lx - 4), F(a, 1.05, lx + 4), F(b, 1.05, lx + 4)]); k.mat('plank', 0x8a5f38); k.face([F(a, 0.82, lx - 4), F(b, 0.82, lx - 4), F(b, 0.82, lx + 4), F(a, 0.82, lx + 4)], 0.6); for (const e of [-4, 4]) k.face(e > 0 ? [F(a, 0.82, lx + e), F(b, 0.82, lx + e), F(b, 1.05, lx + e), F(a, 1.05, lx + e)] : [F(b, 0.82, lx + e), F(a, 0.82, lx + e), F(a, 1.05, lx + e), F(b, 1.05, lx + e)]); } k.solid = null; k.beetle(lx, ly - 0.5, lz);

  // Forest between the giants
  const spots = []; const far = (x, z, d) => spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > d) && Object.values(P).every((g) => Math.hypot(g[0] - x, g[1] - z) > 7.5) && Math.abs(x - river(z)) > 4 && Math.hypot(x - 6, z - 40) > 9 && Math.hypot(x - fx, z + 46) > 10;
  for (let i = 0; i < 900 && spots.length < 46; i++) { const a = r.range(0, 6.283), d = 49 * Math.sqrt(r.next()), x = Math.sin(a) * d, z = Math.cos(a) * d; if (!far(x, z, 6.2) || Math.hypot(x - lx, z - lz) < 5) continue; spots.push([x, z]); if (r.chance(0.2)) k.palm(x, z, { h: r.range(7, 11) }); else { const big = r.chance(0.4); k.tree(x, z, { h: big ? r.range(14, 19) : r.range(8, 12), r: big ? r.range(0.6, 0.85) : r.range(0.36, 0.5), limbs: big ? 7 : 4, reach: big ? 4.6 : 3.2, crown: big ? 3.1 : 2.2, leaf: r.pick([0x2f8f3a, 0x3c9a30, 0x23823f, 0x4aa02c]), hi: r.pick([0x9fd84a, 0xc6e24e, 0x7fd05a]), bark: r.pick([0x7a5236, 0x8a6242, 0x6b4a36]), vines: 0.42 }); } }
  for (let i = 0; i < 40; i++) { const z = r.range(-40, 48), sd = r.chance(0.5) ? 1 : -1, x = river(z) + sd * r.range(3.4, 6.5); if (Math.hypot(x - 6, z - 40) < 9) continue; k.rock(x, height(x, z) + 0.1, z, r.range(0.4, 1.7)); } for (let i = 0; i < 9; i++) { const z = -38 + i * 9.5; k.rock(river(z) + r.range(-1.5, 1.5), -1.0, z, 1.2, { sq: 0.55 }); }
  for (let i = 0; i < 26; i++) { const a = r.range(0, 6.283), d = r.range(8, 46), x = Math.sin(a) * d, z = Math.cos(a) * d; if (!far(x, z, 3)) continue; k.rock(x, height(x, z) + 0.15, z, r.range(0.5, 2)); }
  for (const [x, z] of [[-14, 30], [40, 6], [-41, -8], [12, -22]]) { for (let i = 0; i < 3; i++) k.mushroom(x + Math.sin(i * 2.1) * 2, height(x + Math.sin(i * 2.1) * 2, z + Math.cos(i * 2.1) * 2), z + Math.cos(i * 2.1) * 2, r.range(0.7, 1.9), r.range(0.9, 1.5), r.pick([0xe8463c, 0xf07a2e, 0xd63d6e])); }
  k.backdrop(53, 61, 78, [0x2a7f3a, 0x3c9a34, 0x1f6f46]);
  k.undergrowth({ area: { x0: -50, z0: -44, x1: 50, z1: 50 }, broad: 0x2f8f4e, flowers: [0xff5a7a, 0xff8a3c, 0xffd23c, 0xe45cff, 0xffffff] }, 0.46, (x, z, h) => h < -0.6 || h > 8 || Math.hypot(x - 6, z - 40) < 6.3);
  k.totem(-3, height(-3, 24), 24, 1.5, 0.3); k.totem(14, height(14, 7), 7, 1.1, 2.4); k.totem(-38, height(-38, 24), 24, 2, 1.9);

  k.fruit(da[0], da[1] + 0.7, da[2] + 5.2, 'swing'); k.fruit(dc[0] - 3.5, dc[1] + 0.7, dc[2] + 3, 'zip'); k.fruit(de[0] + 1, de[1] + 0.7, de[2] + 4, 'glide'); k.fruit(-13, height(-13, 31) + 2.4, 31, 'spring'); k.fruit(-9, ly - 0.35, lz + 0.01, 'zip'); k.fruit(river(12), 0.0, 12, 'swing'); k.fruit(da2[0], da2[1] + 0.7, da2[2] - 4, 'glide'); k.fruit(38, height(38, 8) + 1, 8, 'spring');
  for (const g of [A, B, C, D, E]) for (let i = 0; i < 3; i++) { const h = 4 + i * 6, a = i * 2.2 + g.R; k.beetle(g.ax[0][0] + Math.sin(a) * (g.R + 0.15), g.y + h, g.ax[0][2] + Math.cos(a) * (g.R + 0.15)); }
  for (let i = 0; i < 12; i++) { const s = spots[(i * 5) % spots.length]; k.beetle(s[0] + 0.7, height(s[0] + 0.7, s[1]) + 0.35, s[1]); }
  k.course('Canopy Dash', [[6, 2.4, 31], [14, 3.5, 27], [dd[0] - 3, dd[1] + 0.8, dd[2] + 2], [dc[0] + 1, dc[1] + 0.8, dc[2] + 3.6], [da[0] + 4.6, da[1] + 0.8, da[2] + 0.5], [db[0] + 3.6, db[1] + 0.8, db[2]], [de[0], de[1] + 0.8, de[2] + 3.6], [da2[0] - 2, da2[1] + 0.8, da2[2] - 3.4]]);
  k.sounds.push({ k: 'falls', x: fx, y: 2, z: -42 }, { k: 'stream', x: river(0), y: -1, z: 0 }, { k: 'stream', x: river(28), y: -1, z: 28 });
  return k.finish({ id: 'jungle', name: 'The Jungle', bounds: { x0: -55, z0: -56, x1: 55, z1: 55, y0: -14 }, spawnYaw: 0, sky: { top: 0x3ea6d8, mid: 0xbfeed2, low: 0xe9f7bf, sun: 0xfff0c4, dir: [0.42, 0.82, 0.38], fog: 0xa8dfb4, fogNear: 26, fogFar: 120, amb: 0xb9d8c4, ground: 0x5c7a34, sunI: 2.05, ambI: 1.0 }, motes: { n: 260, hex: 0xf4ffb0, kind: 'pollen' }, amb: 'jungle' });
}
