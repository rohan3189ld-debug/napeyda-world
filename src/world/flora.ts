// Procedural plants. Every species is built from a few seeded variants (never one cone repeated);
// the garden then instances them with random yaw and scale for natural variety at low memory cost.
import { Builder, rng } from './geometry.ts';
import type { V3 } from './math.ts';
import { AUTUMN, BARK, LEAF1, LEAF2, LEAF3, PINK, RED, SOIL, WHITE } from './palette.ts';

const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

/** Cypress: slim flame-shaped crown made of leaning, jittered foliage clumps around a visible trunk. */
export function cypress(seed: number, detail = 1): Float32Array {
  const b = new Builder(), r = rng(seed * 31 + 5), H = 8.5 + r() * 3.5, R = 1.0 + r() * 0.35;
  b.tube([[0, 0, 0], [0.05, 1.2, 0.03], [0.02, 2.4, -0.02]], [0.30, 0.24, 0.17], BARK, 7);
  const levels = detail > 0 ? 10 : 4, per = detail > 0 ? 6 : 3;
  for (let i = 0; i < levels; i++) {
    const t = i / (levels - 1), y = 1.3 + t * (H - 1.3), prof = Math.sin(Math.PI * Math.pow(0.12 + 0.88 * (1 - t), 0.85)) ;
    const rad = R * (0.35 + 0.95 * Math.max(0.1, Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.9)))) * (1.1 - 0.55 * t);
    for (let k = 0; k < per; k++) {
      const a = (k / per + i * 0.17 + r() * 0.15) * Math.PI * 2, d = rad * (0.45 + r() * 0.35);
      const col = shade(mix(LEAF3, LEAF1, r() * 0.7), 0.85 + 0.3 * t);
      b.sphere(Math.cos(a) * d, y + r() * 0.4, Math.sin(a) * d, rad * 0.62, 1.15 + (1 - t) * 0.4, rad * 0.62, col,
        { seg: detail > 0 ? 7 : 5, rings: detail > 0 ? 4 : 3, jit: 0.35, seed: seed * 100 + i * 10 + k, top: shade(col, 1.25) });
    }
    if (prof < 0) break;
  }
  b.sphere(0, H + 0.2, 0, R * 0.28, 1.1, R * 0.28, LEAF1, { seg: 6, rings: 4, jit: 0.2, seed });
  return b.array();
}

function branch(b: Builder, r: () => number, from: V3, dir: V3, len: number, rad: number, depth: number, tips: V3[]) {
  const mid: V3 = [from[0] + dir[0] * len * 0.5 + (r() - 0.5) * 0.4, from[1] + dir[1] * len * 0.5, from[2] + dir[2] * len * 0.5 + (r() - 0.5) * 0.4];
  const end: V3 = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
  b.tube([from, mid, end], [rad, rad * 0.78, rad * 0.62], BARK, 6);
  if (depth === 0) { tips.push(end); return; }
  const n = 2 + (r() > 0.55 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, up = 0.35 + r() * 0.5, h = Math.sqrt(1 - up * up);
    branch(b, r, end, [Math.cos(a) * h * 0.9 + dir[0] * 0.35, up + dir[1] * 0.2, Math.sin(a) * h * 0.9 + dir[2] * 0.35], len * (0.62 + r() * 0.15), rad * 0.62, depth - 1, tips);
  }
}

/** Plane tree (chenar): thick trunk, recursive limbs and a broad crown of leaf clumps. */
export function planeTree(seed: number, detail = 1, autumn = false): Float32Array {
  const b = new Builder(), r = rng(seed * 17 + 3), tips: V3[] = [];
  const trunkTop: V3 = [(r() - 0.5) * 0.4, 3.4 + r() * 0.8, (r() - 0.5) * 0.4];
  b.tube([[0, -0.1, 0], [0.1, 1.2, 0], [trunkTop[0] * 0.6, 2.4, trunkTop[2] * 0.6], trunkTop], [0.62, 0.5, 0.42, 0.36], BARK, detail > 0 ? 10 : 6);
  for (let i = 0; i < 4; i++) b.tube([[Math.cos(i * 1.57) * 0.3, 0, Math.sin(i * 1.57) * 0.3], [Math.cos(i * 1.57) * 0.7, 0.05, Math.sin(i * 1.57) * 0.7]], [0.22, 0.12], BARK, 5); // root flare
  const limbs = detail > 0 ? 5 : 3;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs + r() * 0.1) * Math.PI * 2;
    branch(b, r, trunkTop, [Math.cos(a) * 0.75, 0.62, Math.sin(a) * 0.75], 2.4 + r(), 0.3, detail > 0 ? 2 : 1, tips);
  }
  const base = autumn ? AUTUMN : LEAF2;
  for (let i = 0; i < tips.length; i++) {
    const t = tips[i], col = shade(mix(base, autumn ? LEAF2 : LEAF1, r() * 0.6), 0.85 + r() * 0.3);
    b.sphere(t[0], t[1] + 0.5, t[2], 1.6 + r() * 0.9, 1.1 + r() * 0.5, 1.6 + r() * 0.9, col,
      { seg: detail > 0 ? 8 : 6, rings: detail > 0 ? 5 : 3, jit: 0.45, seed: seed * 200 + i, top: shade(col, 1.3) });
  }
  return b.array();
}

/** Small flowering tree (almond / pomegranate / judas): bare trunk, light crown dotted with blossoms. */
export function blossomTree(seed: number, detail = 1, flower: V3 = PINK): Float32Array {
  const b = new Builder(), r = rng(seed * 13 + 9), tips: V3[] = [];
  const top: V3 = [(r() - 0.5) * 0.3, 1.9 + r() * 0.4, (r() - 0.5) * 0.3];
  b.tube([[0, 0, 0], [0.12, 0.9, 0.05], top], [0.2, 0.15, 0.11], BARK, 6);
  for (let i = 0; i < 4; i++) { const a = (i / 4 + r() * 0.2) * Math.PI * 2; branch(b, r, top, [Math.cos(a) * 0.8, 0.55, Math.sin(a) * 0.8], 1.1 + r() * 0.4, 0.08, 1, tips); }
  tips.forEach((t, i) => {
    b.sphere(t[0], t[1] + 0.2, t[2], 0.9, 0.7, 0.9, shade(mix(LEAF2, LEAF1, r()), 1.05), { seg: 7, rings: 4, jit: 0.4, seed: seed * 50 + i });
    if (detail > 0) for (let k = 0; k < 5; k++) b.sphere(t[0] + (r() - 0.5) * 1.5, t[1] + 0.2 + (r() - 0.2) * 0.9, t[2] + (r() - 0.5) * 1.5, 0.1, 0.09, 0.1, flower, { seg: 5, rings: 3 });
  });
  return b.array();
}

export function bush(seed: number, flower: V3 | null = null): Float32Array {
  const b = new Builder(), r = rng(seed * 7 + 2);
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.45, col = shade(mix(LEAF1, LEAF2, r()), 0.9 + r() * 0.2);
    b.sphere(Math.cos(a) * d, 0.35 + r() * 0.25, Math.sin(a) * d, 0.55 + r() * 0.2, 0.45 + r() * 0.15, 0.55 + r() * 0.2, col, { seg: 7, rings: 4, jit: 0.4, seed: seed * 10 + i, top: shade(col, 1.25) });
  }
  if (flower) for (let k = 0; k < 9; k++) { const a = r() * Math.PI * 2, d = 0.3 + r() * 0.5; b.sphere(Math.cos(a) * d, 0.35 + r() * 0.65, Math.sin(a) * d, 0.1, 0.09, 0.1, flower, { seg: 5, rings: 3 }); }
  return b.array();
}

/** A 2 m round flower bed: soil, stems, blossoms in 2-3 colours. */
export function flowerBed(seed: number, colours: V3[]): Float32Array {
  const b = new Builder(), r = rng(seed * 5 + 1);
  b.turn(0, 0, 0, [[1.25, 0], [1.25, 0.18], [1.1, 0.2], [0, 0.2]], SOIL, 14);
  b.ring(0, 0.1, 0, 1.22, 0.1, [0.62, 0.55, 0.42], 'y', 18, 5);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.0, h = 0.25 + r() * 0.3 - d * 0.1, c = colours[i % colours.length];
    b.tube([[Math.cos(a) * d, 0.2, Math.sin(a) * d], [Math.cos(a) * d, 0.2 + h, Math.sin(a) * d]], [0.012], LEAF1, 3, { caps: false });
    b.sphere(Math.cos(a) * d, 0.22 + h, Math.sin(a) * d, 0.085, 0.05, 0.085, c, { seg: 6, rings: 3 });
  }
  for (let i = 0; i < 10; i++) { const a = r() * Math.PI * 2, d = r() * 1.0; b.sphere(Math.cos(a) * d, 0.24, Math.sin(a) * d, 0.14, 0.07, 0.14, LEAF2, { seg: 5, rings: 3, jit: 0.3, seed: i }); }
  return b.array();
}
export const FLOWER_SETS: V3[][] = [[RED, WHITE], [[0.95, 0.78, 0.25], WHITE, [0.88, 0.45, 0.15]], [PINK, [0.62, 0.36, 0.72], WHITE]];
export const hedge = (len: number): Float32Array => {
  const b = new Builder(), r = rng(len * 3);
  for (let x = -len / 2 + 0.5; x <= len / 2 - 0.4; x += 0.8) b.sphere(x, 0.55, 0, 0.55, 0.55, 0.5, shade(mix(LEAF1, LEAF3, r()), 1.0), { seg: 7, rings: 4, jit: 0.25, seed: Math.floor(x * 10) + 99, top: LEAF2 });
  return b.array();
};
