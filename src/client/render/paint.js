/** Hand-painted-looking surfaces, synthesised at load: brushy, banded, with dark worn edges. */
import * as THREE from 'three';
import { LAYERS } from '../../shared/kit.js';
const S = 256, P = new Float32Array(65536).map((_, i) => { let t = Math.imul(i + 11, 0x9e3779b1); t ^= t >>> 15; t = Math.imul(t, 0x85ebca77); t ^= t >>> 13; return (t >>> 0) / 4294967296; });
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), fr = (x) => x - Math.floor(x), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
function vn(u, v, fx, fy, c) { const x = u * fx, y = v * fy, X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const w = (i, j) => P[((((j % fy) + fy) % fy) * 131 + (((i % fx) + fx) % fx) * 7 + c * 4099) & 65535]; return mix(mix(w(X, Y), w(X + 1, Y), a), mix(w(X, Y + 1), w(X + 1, Y + 1), a), b); }
const fb = (u, v, f, c, o = 4, ay = 1) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * vn(u, v, f, Math.max(1, Math.round(f * ay)), c + i); t += a; f *= 2; a *= 0.5; } return s / t; };
/** Smooth steps between a few tones: the brush-stroke look. */
const band = (x, n) => { const y = x * n, i = Math.floor(y); return (i + ss(0.55, 0.95, y - i)) / n; };
const cell = (u, v, n, c) => { let d1 = 9, d2 = 9, id = 0; const x = u * n, y = v * n, X = Math.floor(x), Y = Math.floor(y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = (((X + i) % n) + n) % n, b = (((Y + j) % n) + n) % n, h = P[(a * 17 + b * 263 + c * 997) & 65535], k = P[(a * 29 + b * 151 + c * 613) & 65535], d = Math.hypot(X + i + h - x, Y + j + k - y); if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d; } return [d1, d2 - d1, id]; };
// Each returns [tint r, g, b multiplier around 1, gloss/height]
const F = {
  plain: () => [1, 1, 1, 0.5],
  bark: (u, v) => { const w = fb(u, v, 4, 1, 3) * 0.12, g = Math.abs(fr((u + w) * 6 + fb(u, v, 5, 4, 3, 0.4) * 1.2) - 0.5) * 2, b = band(fb(u, v, 9, 7, 3, 0.3), 5), c = ss(0, 0.3, g), k = mix(0.48, 0.86 + b * 0.42, c); return [k * 1.03, k, k * mix(1.12, 0.94, c), c]; },
  leaf: (u, v) => { const a = Math.abs(fr(u) - 0.5) * 2, rib = ss(0.0, 0.07, a), vein = ss(0.05, 0.16, Math.abs(fr(v * 6 - a * 1.3) - 0.5)), b = band(fb(u, v, 5, 2, 3), 4), k = (0.86 + b * 0.3) * mix(1.22, 1, rib) * mix(1.1, 1, vein); return [k, k, k * 0.95, 0.5]; },
  grass: (u, v) => { const b = band(fb(u, v, 6, 1, 4), 5), s = band(vn(u + v * 0.2, v, 44, 12, 5), 3), k = 0.8 + b * 0.32 + s * 0.13; return [k * 1.02, k, k * 0.9, 0.5]; },
  rock: (u, v) => { const [, e, id] = cell(u + fb(u, v, 4, 3, 2) * 0.12, v + fb(u, v, 4, 8, 2) * 0.12, 5, 2), b = band(fb(u, v, 7, 4, 4), 5), c = ss(0.015, 0.09, e), k = mix(0.68, 0.84 + id * 0.2 + b * 0.24, c) * (1 + ss(0.2, 0.1, e) * ss(0.05, 0.1, e) * 0.18); return [k, k, k * 1.02, c]; },
  brick: (u, v) => { const x = u * 2, y = v * 3, X = fr(x + (Math.floor(y) & 1) * 0.5), Y = fr(y), e = Math.min(X, 1 - X, (Math.min(Y, 1 - Y) * 2) / 3) + (vn(u, v, 20, 20, 5) - 0.5) * 0.03, id = P[(Math.floor(x + (Math.floor(y) & 1) * 0.5) * 71 + Math.floor(y) * 313) & 65535], b = band(fb(u, v, 9, 2, 4), 4), c = ss(0.012, 0.05, e), k = mix(0.62, 0.86 + b * 0.26 + id * 0.1, c) * (1 + ss(0.11, 0.05, e) * c * 0.2); return [k * 1.02, k, k * 0.95, c]; },
  mud: (u, v) => { const b = band(fb(u, v, 4, 6, 5), 6), k = 0.72 + b * 0.5; return [k, k * 0.99, k * 0.96, 0.8]; },
  plank: (u, v) => { const g = band(fb(u, v, 3, 3, 4, 7), 6), n = vn(u, v, 6, 60, 1), k = 0.78 + g * 0.38 + (n - 0.5) * 0.14; return [k * 1.03, k, k * 0.93, 0.5]; },
  moss: (u, v) => { const [d, , id] = cell(u, v, 14, 4), b = band(fb(u, v, 6, 9, 3), 4), k = 0.72 + (1 - d) * 0.34 + b * 0.2 + id * 0.06; return [k, k, k * 0.92, 0.5]; },
  crystal: (u, v) => { const a = band(fb(u + v * 0.5, v, 3, 5, 3), 4), l = ss(0.03, 0, Math.abs(fr(u * 2 + v * 3) - 0.5)); const k = 0.8 + a * 0.45 + l * 0.5; return [k, k, k, 1]; },
  cap: (u, v) => { const b = band(fb(u, v, 5, 5, 4), 5), k = 0.88 + b * 0.24; return [k, k * 0.99, k * 0.98, 0.5]; },
  gold: (u, v) => { const b = band(fb(u, v, 6, 2, 4), 5), k = 0.72 + b * 0.6; return [k * 1.05, k, k * 0.84, 1]; },
  thatch: (u, v) => { const n = band(vn(u, v, 50, 6, 3), 4), r = fr(v * 3 + vn(u, v, 24, 3, 6) * 0.35), k = 0.62 + n * 0.4 + r * 0.32; return [k * 1.02, k, k * 0.86, 0.5]; },
  rope: (u, v) => { const k = 0.7 + 0.45 * Math.abs(Math.sin((u * 2 + v * 12) * 3.1416)); return [k, k, k * 0.94, 0.5]; },
  dirt: (u, v) => { const [d, , id] = cell(u, v, 11, 7), b = band(fb(u, v, 5, 1, 4), 5), k = 0.82 + b * 0.3 + (d < 0.2 && id > 0.6 ? 0.2 : 0); return [k * 1.02, k, k * 0.94, 0.5]; },
  fur: (u, v) => { const t = band(fb(u, v, 10, 3, 3, 0.45), 4), s = band(vn(u, v, 34, 12, 2), 3), k = 0.88 + t * 0.15 + s * 0.1; return [k, k, k, 0.5]; },
};
export async function paintTextures(progress) {
  const n = LAYERS.length, d = new Uint8Array(S * S * 4 * n); for (let l = 0; l < n; l++) { const f = F[LAYERS[l]]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = f((x + 0.5) / S, (y + 0.5) / S), k = (l * S * S + y * S + x) * 4; for (let q = 0; q < 3; q++) d[k + q] = cl(o[q] * 0.5) * 255; d[k + 3] = cl(o[3]) * 255; } if (l % 4 === 3) { progress?.(l / n); await new Promise((r) => setTimeout(r)); } }
  const t = new THREE.DataArrayTexture(d, S, S, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
