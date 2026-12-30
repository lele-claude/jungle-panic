/** Smooth surface extraction (naive surface nets) from any distance function f(x,y,z) < 0 inside. */
export function surfaceNets(f, lo, hi, h, coarse = 4) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, D = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => (k * ny + j) * nx + i, C = coarse;
  for (let k = 0; k < nz; k += C) for (let j = 0; j < ny; j += C) for (let i = 0; i < nx; i += C) { const d = f(lo[0] + (i + C / 2) * h, lo[1] + (j + C / 2) * h, lo[2] + (k + C / 2) * h), far = Math.abs(d) > h * C * 1.7; for (let c = k; c < Math.min(nz, k + C); c++) for (let b = j; b < Math.min(ny, j + C); b++) for (let a = i; a < Math.min(nx, i + C); a++) D[at(a, b, c)] = far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
  const idx = new Int32Array(nx * ny * nz).fill(-1), p = [], n = [], tri = [], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, cx = 0, cy = 0, cz = 0, c = 0; for (let q = 0; q < 8; q++) { v[q] = D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) { if (q & b) continue; const r = q | b; if (v[q] < 0 === v[r] < 0) continue; const t = v[q] / (v[q] - v[r]); cx += (q & 1) + (b === 1 ? t : 0); cy += ((q >> 1) & 1) + (b === 2 ? t : 0); cz += (q >> 2) + (b === 4 ? t : 0); c++; }
    const x = lo[0] + (i + cx / c) * h, y = lo[1] + (j + cy / c) * h, z = lo[2] + (k + cz / c) * h, e = h * 0.5, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; idx[at(i, j, k)] = p.length / 3; p.push(x, y, z); n.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[at(i, j, k)] < 0; if (s !== D[at(i + 1, j, k)] < 0) quad(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], !s); if (s !== D[at(i, j + 1, k)] < 0) quad(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], !s); if (s !== D[at(i, j, k + 1)] < 0) quad(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], !s); }
  return { p, n, i: tri };
}
