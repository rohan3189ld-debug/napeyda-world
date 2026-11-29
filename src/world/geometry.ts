// Procedural mesh builder: interleaved position, normal, colour (9 floats per vertex).
// Stage 4: transform stack (so one authored shape can be stamped many times), smooth-shaded
// ellipsoids / tubes / lathes. Every earlier method keeps its exact behaviour.
import { mul, type Mat4, type V3 } from './math.ts';

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Deterministic pseudo-random in [0,1) — procedural models must be identical on every load. */
export function rng(seed: number) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Inverse-transpose of the upper 3x3 (row-major 9) plus whether the transform mirrors. */
function normalMatrix(m: Mat4): { n: number[]; flip: boolean } {
  const a00 = m[0], a01 = m[4], a02 = m[8], a10 = m[1], a11 = m[5], a12 = m[9], a20 = m[2], a21 = m[6], a22 = m[10];
  const c00 = a11 * a22 - a12 * a21, c01 = -(a10 * a22 - a12 * a20), c02 = a10 * a21 - a11 * a20;
  const c10 = -(a01 * a22 - a02 * a21), c11 = a00 * a22 - a02 * a20, c12 = -(a00 * a21 - a01 * a20);
  const c20 = a01 * a12 - a02 * a11, c21 = -(a00 * a12 - a02 * a10), c22 = a00 * a11 - a01 * a10;
  const det = a00 * c00 + a01 * c01 + a02 * c02 || 1;
  return { n: [c00 / det, c01 / det, c02 / det, c10 / det, c11 / det, c12 / det, c20 / det, c21 / det, c22 / det], flip: det < 0 };
}

export interface BlobOpts { seg?: number; rings?: number; jit?: number; seed?: number; top?: V3 }

export class Builder {
  data: number[] = [];
  private stack: (Mat4 | null)[] = [];
  private m: Mat4 | null = null;
  private nm: number[] | null = null;
  private flip = false;

  // ---- transform stack -------------------------------------------------
  push(m: Mat4) {
    this.stack.push(this.m);
    this.m = this.m ? mul(this.m, m) : m;
    const nm = normalMatrix(this.m); this.nm = nm.n; this.flip = nm.flip;
    return this;
  }
  pop() {
    this.m = this.stack.pop() ?? null;
    if (this.m) { const nm = normalMatrix(this.m); this.nm = nm.n; this.flip = nm.flip; } else { this.nm = null; this.flip = false; }
    return this;
  }
  /** Run `fn` with `m` applied to everything it emits. */
  with(m: Mat4, fn: () => void) { this.push(m); fn(); this.pop(); return this; }
  private tp(p: V3): V3 {
    const m = this.m; if (!m) return p;
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }
  private tn(n: V3): V3 {
    const k = this.nm; if (!k) return n;
    return unit([k[0] * n[0] + k[1] * n[1] + k[2] * n[2], k[3] * n[0] + k[4] * n[1] + k[5] * n[2], k[6] * n[0] + k[7] * n[1] + k[8] * n[2]]);
  }
  /** Copy already-built vertices (position/normal/colour) through `m`. */
  stamp(src: ArrayLike<number>, m?: Mat4) {
    if (m) this.push(m);
    for (let i = 0; i < src.length; i += 9) {
      const p = this.tp([src[i], src[i + 1], src[i + 2]]), n = this.tn([src[i + 3], src[i + 4], src[i + 5]]);
      this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], src[i + 6], src[i + 7], src[i + 8]);
    }
    if (m) this.pop();
    return this;
  }

  // ---- primitives (flat) ----------------------------------------------
  tri(a: V3, b: V3, c: V3, col: V3) {
    a = this.tp(a); b = this.tp(b); c = this.tp(c);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = (Math.hypot(n[0], n[1], n[2]) || 1) * (this.flip ? -1 : 1);
    for (const p of [a, b, c]) this.data.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, col[0], col[1], col[2]);
  }
  /** Flat triangle with a colour per vertex (used by translucent light volumes). */
  triC(a: V3, b: V3, c: V3, ca: V3, cb: V3, cc: V3) {
    const P = [this.tp(a), this.tp(b), this.tp(c)], u = sub(P[1], P[0]), v = sub(P[2], P[0]);
    const n = unit(cross(u, v)), s = this.flip ? -1 : 1, cols = [ca, cb, cc];
    P.forEach((p, i) => this.data.push(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, cols[i][0], cols[i][1], cols[i][2]));
  }
  /** Smooth triangle: explicit per-vertex normals and (optionally) colours. */
  triN(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, col: V3 | [V3, V3, V3]) {
    const P = [a, b, c], N = [na, nb, nc], cols = Array.isArray(col[0]) ? col as [V3, V3, V3] : [col as V3, col as V3, col as V3];
    for (let i = 0; i < 3; i++) {
      const p = this.tp(P[i]), n = this.tn(N[i]), k = cols[i];
      this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0], k[1], k[2]);
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** box standing on y */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: V3) {
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], col);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], col);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], col);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
  }
  /** box with a bottom face too, for freestanding pieces seen from below (bridges, canopies) */
  solidBox(x: number, y: number, z: number, w: number, h: number, d: number, col: V3) {
    this.box(x, y, z, w, h, d, col);
    this.quad([x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], col);
  }
  /** surface of revolution from [radius, height] pairs; flute > 0 carves vertical grooves */
  lathe(x: number, y: number, z: number, profile: [number, number][], col: V3, seg = 16, flute = 0) {
    const pt = (i: number, j: number): V3 => {
      const a = (i / seg) * Math.PI * 2, r = profile[j][0] * (i % 2 ? 1 - flute : 1);
      return [x + Math.cos(a) * r, y + profile[j][1], z - Math.sin(a) * r];
    };
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < seg; i++) this.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), col);
  }

  // ---- smooth shapes ----------------------------------------------------
  /** Smooth lathe: normals follow the profile slope, so vases, bowls and domes look round. */
  turn(x: number, y: number, z: number, profile: [number, number][], col: V3 | ((j: number) => V3), seg = 20) {
    const nor: [number, number][] = profile.map((_, j) => {
      const a = profile[Math.max(0, j - 1)], b = profile[Math.min(profile.length - 1, j + 1)];
      const dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
      return [dh / l, -dr / l];
    });
    const P = (i: number, j: number): V3 => { const a = i / seg * Math.PI * 2; return [x + Math.cos(a) * profile[j][0], y + profile[j][1], z - Math.sin(a) * profile[j][0]]; };
    const N = (i: number, j: number): V3 => { const a = i / seg * Math.PI * 2; return [Math.cos(a) * nor[j][0], nor[j][1], -Math.sin(a) * nor[j][0]]; };
    const C = (j: number): V3 => typeof col === 'function' ? col(j) : col;
    for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < seg; i++) {
      const k = i + 1;
      this.triN(P(i, j), P(k, j), P(k, j + 1), N(i, j), N(k, j), N(k, j + 1), [C(j), C(j), C(j + 1)]);
      this.triN(P(i, j), P(k, j + 1), P(i, j + 1), N(i, j), N(k, j + 1), N(i, j + 1), [C(j), C(j + 1), C(j + 1)]);
    }
  }
  /** Smooth ellipsoid; `jit` roughens the radius (foliage), `top` brightens upper vertices. */
  sphere(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: V3, o: BlobOpts = {}) {
    const seg = o.seg ?? 10, rings = o.rings ?? 6, rnd = rng((o.seed ?? 1) + 7), jit = o.jit ?? 0;
    const hs: number[] = []; for (let i = 0; i < (seg + 1) * (rings + 1); i++) hs.push(1 + jit * (rnd() - 0.5));
    const P = (i: number, j: number): V3 => {
      const th = (i % seg) / seg * Math.PI * 2, ph = j / rings * Math.PI - Math.PI / 2, k = hs[(i % seg) + j * (seg + 1)];
      return [cx + Math.cos(ph) * Math.cos(th) * rx * k, cy + Math.sin(ph) * ry * k, cz + Math.cos(ph) * Math.sin(th) * rz * k];
    };
    const N = (i: number, j: number): V3 => {
      const th = (i % seg) / seg * Math.PI * 2, ph = j / rings * Math.PI - Math.PI / 2;
      return unit([Math.cos(ph) * Math.cos(th) / rx, Math.sin(ph) / ry, Math.cos(ph) * Math.sin(th) / rz]);
    };
    const C = (j: number): V3 => o.top ? lerp3(col, o.top, Math.max(0, (j / rings - 0.35) / 0.65)) : col;
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      if (j > 0) this.triN(P(i, j), P(i + 1, j), P(i + 1, j + 1), N(i, j), N(i + 1, j), N(i + 1, j + 1), [C(j), C(j), C(j + 1)]);
      if (j < rings - 1) this.triN(P(i, j), P(i + 1, j + 1), P(i, j + 1), N(i, j), N(i + 1, j + 1), N(i, j + 1), [C(j), C(j + 1), C(j + 1)]);
    }
  }
  /** Round tube along a polyline with a radius per point (limbs, horns, branches, ropes). */
  tube(path: V3[], radii: number[], col: V3, seg = 8, o: { caps?: boolean; closed?: boolean; colEnd?: V3 } = {}) {
    const n = path.length, T: V3[] = [], Nn: V3[] = [], B: V3[] = [];
    for (let i = 0; i < n; i++) {
      const a = path[o.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      T.push(unit(sub(b, a)));
    }
    const ref: V3 = Math.abs(T[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let cur = unit(cross(T[0], ref));
    for (let i = 0; i < n; i++) {
      const d = dot(cur, T[i]);
      cur = unit(sub(cur, [T[i][0] * d, T[i][1] * d, T[i][2] * d]));
      Nn.push(cur); B.push(cross(T[i], cur));
    }
    const ring = (i: number, k: number): [V3, V3] => {
      const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const d: V3 = [Nn[i][0] * c + B[i][0] * s, Nn[i][1] * c + B[i][1] * s, Nn[i][2] * c + B[i][2] * s];
      const r = radii[Math.min(i, radii.length - 1)];
      return [[path[i][0] + d[0] * r, path[i][1] + d[1] * r, path[i][2] + d[2] * r], d];
    };
    const C = (i: number): V3 => o.colEnd ? lerp3(col, o.colEnd, i / Math.max(1, n - 1)) : col;
    const last = o.closed ? n : n - 1;
    for (let i = 0; i < last; i++) for (let k = 0; k < seg; k++) {
      const i2 = (i + 1) % n, [a, na] = ring(i, k), [b, nb] = ring(i, k + 1), [c, nc] = ring(i2, k + 1), [d, nd] = ring(i2, k);
      this.triN(a, b, c, na, nb, nc, [C(i), C(i), C(i2)]);
      this.triN(a, c, d, na, nc, nd, [C(i), C(i2), C(i2)]);
    }
    if (o.caps !== false && !o.closed) for (const [i, s] of [[0, -1], [n - 1, 1]] as const) {
      const cn: V3 = [T[i][0] * s, T[i][1] * s, T[i][2] * s];
      for (let k = 0; k < seg; k++) { const [a] = ring(i, k), [b] = ring(i, k + 1); this.triN(path[i], s > 0 ? a : b, s > 0 ? b : a, cn, cn, cn, C(i)); }
    }
  }
  /** Torus-like ring (belts, collars, rims). axis is the ring's normal. */
  ring(cx: number, cy: number, cz: number, R: number, r: number, col: V3, axis: 'x' | 'y' | 'z' = 'y', seg = 16, tseg = 6) {
    const pts: V3[] = [];
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a) * R, s = Math.sin(a) * R;
      pts.push(axis === 'y' ? [cx + c, cy, cz + s] : axis === 'z' ? [cx + c, cy + s, cz] : [cx, cy + c, cz + s]);
    }
    this.tube(pts, [r], col, tseg, { closed: true });
  }
  array() { return new Float32Array(this.data); }
}

/** Bounding sphere (centre + radius) of interleaved vertex data. */
export function bounds(data: ArrayLike<number>): { c: V3; r: number } {
  if (!data.length) return { c: [0, 0, 0], r: 0 };
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 9) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], data[i + k]); hi[k] = Math.max(hi[k], data[i + k]); }
  const c: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  let r = 0;
  for (let i = 0; i < data.length; i += 9) r = Math.max(r, Math.hypot(data[i] - c[0], data[i + 1] - c[1], data[i + 2] - c[2]));
  return { c, r };
}
