/**
 * Triangle collision. Whatever a map draws as solid is exactly what hands touch, so any
 * trunk, branch, boulder or cave wall can be pushed off and climbed.
 */
const CELL = 1.6;
const K = (i, j, k) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);

/** slip: 0 grips, 1 is ice. bounce: speed returned. pat: which sound it makes. */
export const SURFACES = [
  { id: 'wood', slip: 0.02, bounce: 0, pat: 'wood', climb: true },
  { id: 'grass', slip: 0.03, bounce: 0, pat: 'grass', climb: false },
  { id: 'rock', slip: 0.03, bounce: 0, pat: 'stone', climb: true },
  { id: 'stone', slip: 0.03, bounce: 0, pat: 'stone', climb: true },
  { id: 'crystal', slip: 0.22, bounce: 0, pat: 'crystal', climb: true },
  { id: 'cap', slip: 0.05, bounce: 1, pat: 'cap', climb: false },
  { id: 'mud', slip: 0.38, bounce: 0, pat: 'mud', climb: false },
  { id: 'leaf', slip: 0.05, bounce: 0.55, pat: 'leaf', climb: true },
  { id: 'ice', slip: 0.75, bounce: 0, pat: 'crystal', climb: false },
];
export const SURF = Object.fromEntries(SURFACES.map((s, i) => [s.id, i]));

export class TriWorld {
  /** p: flat positions, i: triangle indices, s: surface per triangle, g: group per triangle (doors) */
  constructor(p, i, s, g) {
    this.p = p; this.i = i; this.s = s; this.g = g; this.n = i.length / 3; this.stamp = new Int32Array(this.n); this.st = 0; this.cells = new Map(); this.off = new Set(); this.buf = [];
    for (let t = 0; t < this.n; t++) {
      const a = i[t * 3] * 3, b = i[t * 3 + 1] * 3, c = i[t * 3 + 2] * 3, lo = [0, 0, 0], hi = [0, 0, 0];
      for (let q = 0; q < 3; q++) { lo[q] = Math.floor(Math.min(p[a + q], p[b + q], p[c + q]) / CELL - 0.02); hi[q] = Math.floor(Math.max(p[a + q], p[b + q], p[c + q]) / CELL + 0.02); }
      const big = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 12; let nx, ny, nz, d, r;
      if (big) { const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; d = nx * p[a] + ny * p[a + 1] + nz * p[a + 2]; r = (Math.abs(nx) + Math.abs(ny) + Math.abs(nz)) * CELL * 0.53; }
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
        if (big && Math.abs(nx * (x + 0.5) * CELL + ny * (y + 0.5) * CELL + nz * (z + 0.5) * CELL - d) > r) continue;
        const k = K(x, y, z), l = this.cells.get(k); l ? l.push(t) : this.cells.set(k, [t]);
      }
    }
  }
  setGroup(g, on) { on ? this.off.delete(g) : this.off.add(g); }

  near(x, y, z, r) {
    const out = this.buf, st = ++this.st; out.length = 0;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++) { const l = this.cells.get(K(i, j, k)); if (l) for (const t of l) if (this.stamp[t] !== st) { this.stamp[t] = st; if (!this.off.size || !this.off.has(this.g[t])) out.push(t); } }
    return out;
  }

  /** Closest point on triangle t to (x,y,z), written to o. */
  closest(t, x, y, z, o) {
    const p = this.p, I = this.i, A = I[t * 3] * 3, B = I[t * 3 + 1] * 3, C = I[t * 3 + 2] * 3, ax = p[A], ay = p[A + 1], az = p[A + 2], abx = p[B] - ax, aby = p[B + 1] - ay, abz = p[B + 2] - az, acx = p[C] - ax, acy = p[C + 1] - ay, acz = p[C + 2] - az;
    const px = x - ax, py = y - ay, pz = z - az, d1 = abx * px + aby * py + abz * pz, d2 = acx * px + acy * py + acz * pz; if (d1 <= 0 && d2 <= 0) { o.x = ax; o.y = ay; o.z = az; return; }
    const bx = px - abx, by = py - aby, bz = pz - abz, d3 = abx * bx + aby * by + abz * bz, d4 = acx * bx + acy * by + acz * bz; if (d3 >= 0 && d4 <= d3) { o.x = p[B]; o.y = p[B + 1]; o.z = p[B + 2]; return; }
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); o.x = ax + abx * v; o.y = ay + aby * v; o.z = az + abz * v; return; }
    const cx = px - acx, cy = py - acy, cz = pz - acz, d5 = abx * cx + aby * cy + abz * cz, d6 = acx * cx + acy * cy + acz * cz; if (d6 >= 0 && d5 <= d6) { o.x = p[C]; o.y = p[C + 1]; o.z = p[C + 2]; return; }
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); o.x = ax + acx * w; o.y = ay + acy * w; o.z = az + acz * w; return; }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); o.x = p[B] + (p[C] - p[B]) * w; o.y = p[B + 1] + (p[C + 1] - p[B + 1]) * w; o.z = p[B + 2] + (p[C + 2] - p[B + 2]) * w; return; }
    const q = 1 / (va + vb + vc), v = vb * q, w = vc * q; o.x = ax + abx * v + acx * w; o.y = ay + aby * v + acy * w; o.z = az + abz * v + acz * w;
  }

  /** Push a sphere out of the scenery. hit receives the averaged normal and the deepest surface. */
  resolve(P, r, hit) {
    let any = false; const c = { x: 0, y: 0, z: 0 };
    const list = this.near(P.x, P.y, P.z, r).slice(); if (!list.length) return false;
    for (let it = 0; it < 5; it++) {
      let best = -1, bd = r, bx = 0, by = 0, bz = 0; // always correct the deepest contact first
      for (const t of list) { this.closest(t, P.x, P.y, P.z, c); const dx = P.x - c.x, dy = P.y - c.y, dz = P.z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < bd - 1e-6) { bd = d; best = t; bx = dx; by = dy; bz = dz; } }
      if (best < 0) break; any = true;
      if (bd < 1e-5) { const n = this.normal(best); bx = n.x; by = n.y; bz = n.z; bd = 0; } else { bx /= bd; by /= bd; bz /= bd; }
      P.x += bx * (r - bd); P.y += by * (r - bd); P.z += bz * (r - bd); if (hit) { hit.nx = bx; hit.ny = by; hit.nz = bz; hit.s = this.s[best]; hit.g = this.g[best]; hit.t = best; }
    }
    return any;
  }
  normal(t) { const p = this.p, I = this.i, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; }

  /** Move in steps shorter than the radius: a hand can move at any speed without tunnelling. */
  sweep(P, dx, dy, dz, r, hit) { const n = Math.min(60, Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / (r * 0.7)))); let any = false; for (let i = 0; i < n; i++) { P.x += dx / n; P.y += dy / n; P.z += dz / n; if (this.resolve(P, r, hit)) any = true; } return any; }

  /** Distance along a->b to the first triangle, or Infinity. */
  ray(ax, ay, az, bx, by, bz, hit) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz); if (len < 1e-6) return Infinity; const st = ++this.st, D = [dx, dy, dz], O = [ax, ay, az], ip = O.map((v) => Math.floor(v / CELL)), e = [bx, by, bz].map((v) => Math.floor(v / CELL)), sg = D.map((v) => (v > 0 ? 1 : -1)), td = D.map((v) => (v ? Math.abs(CELL / v) : Infinity)), tm = D.map((v, i) => (v ? ((ip[i] + (v > 0 ? 1 : 0)) * CELL - O[i]) / v : Infinity)); let best = Infinity, bt = -1; const p = this.p, I = this.i;
    for (let guard = 0; guard < 600; guard++) {
      const l = this.cells.get(K(ip[0], ip[1], ip[2])); if (l) for (const t of l) { if (this.stamp[t] === st) continue; this.stamp[t] = st; if (this.off.size && this.off.has(this.g[t])) continue; const A = I[t * 3] * 3, B = I[t * 3 + 1] * 3, C = I[t * 3 + 2] * 3, e1x = p[B] - p[A], e1y = p[B + 1] - p[A + 1], e1z = p[B + 2] - p[A + 2], e2x = p[C] - p[A], e2y = p[C + 1] - p[A + 1], e2z = p[C + 2] - p[A + 2], hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, a = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(a) < 1e-10) continue; const f = 1 / a, sx = ax - p[A], sy = ay - p[A + 1], sz = az - p[A + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue; const T = f * (e2x * qx + e2y * qy + e2z * qz); if (T > 0 && T <= 1 && T < best) { best = T; bt = t; } }
      const m = Math.min(tm[0], tm[1], tm[2]); if ((ip[0] === e[0] && ip[1] === e[1] && ip[2] === e[2]) || m > 1 || m > best) break; const q = tm[0] === m ? 0 : tm[1] === m ? 1 : 2; ip[q] += sg[q]; tm[q] += td[q];
    }
    if (bt >= 0 && hit) { hit.t = bt; hit.s = this.s[bt]; const n = this.normal(bt), f = n.x * dx + n.y * dy + n.z * dz > 0 ? -1 : 1; hit.nx = n.x * f; hit.ny = n.y * f; hit.nz = n.z * f; } return best * len;
  }
  clear(a, b) { return this.ray(a.x, a.y, a.z, b.x, b.y, b.z) === Infinity; }
}
