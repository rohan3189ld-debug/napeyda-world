// Persian garden (chahar bagh): a walled square split in four by two water axes that meet at a large
// central pool with a tiered fountain. Everything is procedural; repeated plants and furniture are instanced.
import type { Scene } from './scene.ts';
import { Builder, rng } from './geometry.ts';
import { BRIDGES, BRIDGE_HALF_LEN, BRIDGE_HALF_W, BRIDGE_PEAK, GARDEN } from './layout.ts';
import type { V3 } from './math.ts';
import { PI2 } from './util.ts';
import { bush, blossomTree, cypress, flowerBed, FLOWER_SETS, planeTree } from './flora.ts';
import { bench, bollard, flagCloth, lamp, pole, urn, wingedBull } from './props.ts';
import { columnGeometry } from './bull.ts';
import {
  COPPER, DARK, GOLD, GRASS, GRASS2, MARBLE, PINK, SAND, STONE, STONE2, STONE3, TURQ, WATER, WHITE, GLOWG,
} from './palette.ts';

const { x: GX, z: GZ, half: H, waterY: WY } = GARDEN;
const CH = 0.8;          // channel half-width
const KERB = 0.44;       // kerb height above ground (water sits at WY, a little below the rim)

/** Subdivided rectangle at height y: the water shader displaces it with waves. */
export function waterGrid(x0: number, z0: number, x1: number, z1: number, y: number, step: number, col: V3): Float32Array {
  const b = new Builder(), nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
  const P = (i: number, j: number): V3 => [x0 + (x1 - x0) * i / nx, y, z0 + (z1 - z0) * j / nz];
  const n: V3 = [0, 1, 0];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    b.triN(P(i, j), P(i, j + 1), P(i + 1, j + 1), n, n, n, col); b.triN(P(i, j), P(i + 1, j + 1), P(i + 1, j), n, n, n, col);
  }
  return b.array();
}

/** Stone kerb around a rectangle (also blocks walking into the water). */
function kerb(b: Builder, x0: number, z0: number, x1: number, z1: number, h: number, t = 0.34) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  for (const [x, z, ww, dd] of [[cx, z0 - t / 2, w + t * 2, t], [cx, z1 + t / 2, w + t * 2, t], [x0 - t / 2, cz, t, d], [x1 + t / 2, cz, t, d]] as const) {
    b.box(x, 0, z, ww, h, dd, STONE3); b.box(x, h, z, ww + 0.08, 0.06, dd + 0.08, GOLD);
  }
}

/** Geometric mosaic panel (two interleaved squares forming an eight-point star) laid flat. */
export function starTile(b: Builder, cx: number, cz: number, s: number, y: number, c1: V3, c2: V3, c3: V3) {
  const h = s / 2;
  b.box(cx, y, cz, s, 0.02, s, c3);
  const sq = (rot: number, col: V3, k: number) => {
    const pts: V3[] = [];
    for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2; pts.push([cx + Math.cos(a) * h * k, y + 0.025, cz + Math.sin(a) * h * k]); }
    b.quad(pts[0], pts[1], pts[2], pts[3], col);
  };
  sq(Math.PI / 4, c1, 0.95); sq(0, c2, 0.62);
  b.box(cx, y + 0.02, cz, s * 0.2, 0.012, s * 0.2, GOLD);
}

/** Arched stone bridge: curved deck, parapets with turquoise caps and a visible underside arch. */
function bridge(b: Builder, scene: Scene, x: number, z: number, axis: 'x' | 'z') {
  const L = BRIDGE_HALF_LEN, W = BRIDGE_HALF_W, n = 12, rot = axis === 'x';
  const P = (u: number, v: number, y: number): V3 => rot ? [x + u, y, z + v] : [x + v, y, z + u];  // u along the path, v across
  const top = (u: number) => BRIDGE_PEAK * (1 - (u / L) ** 2);
  for (let i = 0; i < n; i++) {
    const u0 = -L + 2 * L * i / n, u1 = -L + 2 * L * (i + 1) / n, t0 = top(u0), t1 = top(u1);
    b.quad(P(u0, -W, t0), P(u0, W, t0), P(u1, W, t1), P(u1, -W, t1), i % 2 ? STONE : SAND);            // deck
    b.quad(P(u0, -W, t0 - 0.38), P(u1, -W, t1 - 0.38), P(u1, W, t1 - 0.38), P(u0, W, t0 - 0.38), STONE2); // soffit
    for (const s of [-1, 1]) {
      b.quad(P(u0, s * W, t0 - 0.38), P(u1, s * W, t1 - 0.38), P(u1, s * W, t1 + 0.55), P(u0, s * W, t0 + 0.55), STONE3); // parapet outer face
      b.quad(P(u0, s * (W - 0.22), t0 + 0.55), P(u1, s * (W - 0.22), t1 + 0.55), P(u1, s * W, t1 + 0.55), P(u0, s * W, t0 + 0.55), TURQ); // cap
      b.quad(P(u0, s * (W - 0.22), t0), P(u1, s * (W - 0.22), t1), P(u1, s * (W - 0.22), t1 + 0.55), P(u0, s * (W - 0.22), t0 + 0.55), STONE2);
    }
  }
  for (const s of [-1, 1]) {
    for (const u of [-L, L]) { const t = top(u); b.sphere(...(rot ? [x + u, t + 0.7, z + s * W] : [x + s * W, t + 0.7, z + u]) as [number, number, number], 0.17, 0.2, 0.17, GOLD, { seg: 8, rings: 5 }); }
    scene.solids.push(rot ? { x, z: z + s * (W - 0.1), hw: L, hd: 0.15, low: true } : { x: x + s * (W - 0.1), z, hw: 0.15, hd: L, low: true });
  }
}

/** Pavilion (kushk) at the east end: platform, twin columns, turquoise dome on an octagonal drum. */
function pavilion(scene: Scene, b: Builder, cx: number, cz: number) {
  b.box(cx, 0, cz, 14, 0.9, 14, DARK); b.box(cx, 0.9, cz, 13.4, 0.12, 13.4, STONE3);
  for (let i = 0; i < 3; i++) b.box(cx - 7 - 0.8 * (2 - i) - 0.4, 0, cz, 0.8, (i + 1) * 0.3, 6, i % 2 ? SAND : STONE);   // entrance steps
  const cols: [number, number][] = [];
  for (const dx of [-5.2, 5.2]) for (const dz of [-5.2, -1.7, 1.7, 5.2]) cols.push([cx + dx, cz + dz]);
  for (const dz of [-5.2, 5.2]) for (const dx of [-1.7, 1.7]) cols.push([cx + dx, cz + dz]);
  for (const [x, z] of cols) { scene.place('slimCol', x, 1.02, z, 0, 1); scene.solids.push({ x, z, hw: 0.6, hd: 0.6 }); }
  b.box(cx, 1.02 + 5.2 + 1.0, cz, 12.4, 0.5, 12.4, STONE2); b.box(cx, 1.02 + 6.2 + 0.5, cz, 12.8, 0.28, 12.8, GOLD);
  b.box(cx, 1.02 + 6.2 + 0.78, cz, 11.0, 0.9, 11.0, TURQ);
  b.turn(cx, 8.95, cz, [[4.2, 0], [4.4, 0.4], [3.6, 0.9], [2.2, 2.0], [0.9, 3.0], [0.2, 3.5]], TURQ, 24);
  b.ring(cx, 9.3, cz, 4.3, 0.12, GOLD, 'y', 28, 5);
  b.tube([[cx, 12.3, cz], [cx, 13.8, cz]], [0.09, 0.02], GOLD, 6);
  b.sphere(cx, 12.5, cz, 0.22, 0.26, 0.22, GOLD, { seg: 8, rings: 5 });
  for (const dz of [-1, 1]) scene.place('bench', cx + 4.4, 1.02, cz + dz * 3.4, -Math.PI / 2, 1);
  scene.solids.push({ x: cx, z: cz, hw: 7, hd: 7, low: true });
}

export function buildGarden(scene: Scene) {
  const g = scene.part('garden', { far: 330 }), r = rng(77);
  const reg = (key: string, make: () => Float32Array, lo?: () => Float32Array, far?: number) => scene.prop(key, make, lo, { far });
  for (let i = 0; i < 3; i++) reg(`cyp${i}`, () => cypress(i + 1, 1), () => cypress(i + 1, 0));
  for (let i = 0; i < 2; i++) reg(`plane${i}`, () => planeTree(i + 1, 1), () => planeTree(i + 1, 0));
  reg('planeAut', () => planeTree(9, 1, true), () => planeTree(9, 0, true));
  reg('blossomP', () => blossomTree(1, 1, PINK), () => blossomTree(1, 0, PINK));
  reg('blossomW', () => blossomTree(2, 1, WHITE), () => blossomTree(2, 0, WHITE));
  reg('bush', () => bush(1, null), () => bush(1, null));
  reg('bushF', () => bush(2, PINK), () => bush(2, PINK));
  FLOWER_SETS.forEach((s, i) => reg(`bed${i}`, () => flowerBed(i + 1, s), () => flowerBed(i + 1, s), 140));
  reg('bench', bench, bench, 150); reg('lamp', () => lamp(1), () => lamp(0), 260); reg('urn', urn, urn, 150);
  reg('wbull', wingedBull, wingedBull, 260); reg('pole', () => pole(9), () => pole(9), 330); reg('bollard', bollard, bollard, 150);
  scene.prop('flag', () => flagCloth(2.6, 1.5), undefined, { kind: 'flag', far: 260, shadow: false });
  reg('slimCol', () => columnGeometry(5.2, 1), () => columnGeometry(5.2, 0), 220);

  // ---- ground -------------------------------------------------------
  g.box(GX, 0, GZ, H * 2 + 2, 0.02, H * 2 + 2, GRASS);
  for (let i = 0; i < 40; i++) g.box(GX - H + 4 + r() * (H * 2 - 8), 0.02, GZ - H + 4 + r() * (H * 2 - 8), 5 + r() * 6, 0.012, 4 + r() * 5, GRASS2); // mown patches
  const path = (x0: number, z0: number, x1: number, z1: number, edge = SAND) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    g.box(cx, 0.02, cz, x1 - x0 + 0.5, 0.025, z1 - z0 + 0.5, edge); g.box(cx, 0.045, cz, x1 - x0, 0.02, z1 - z0, STONE);
  };
  path(GX - H, GZ - 3.1, GX + H, GZ + 3.1); path(GX - 3.1, GZ - H, GX + 3.1, GZ + H);                          // main axes
  for (const x of [70, 114]) path(x - 1.6, GZ - H + 1, x + 1.6, GZ + H - 1);
  for (const z of [-22, 22]) path(GX - H + 1, z - 1.6, GX + H - 1, z + 1.6);
  path(34, -2.5, GX - H, 2.5);                                                                                 // approach from the avenue
  // pool plaza with a mosaic of eight-point stars
  const PR = GARDEN.pool + 3.4;
  g.box(GX, 0.02, GZ, PR * 2 + 0.6, 0.03, PR * 2 + 0.6, GOLD);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.abs(i) < 3 && Math.abs(j) < 3 && Math.hypot(i, j) < 1.6) continue;
    starTile(g, GX + i * 3.4 * 1, GZ + j * 3.4, 3.2, 0.05, (i + j) % 2 ? TURQ : GOLD, (i + j) % 2 ? WHITE : TURQ, STONE3);
  }
  // inlaid centre lines on the main paths
  for (let x = GX - H + 3; x < GX + H - 2; x += 6) if (Math.abs(x - GX) > PR) { starTile(g, x, GZ + 4.0, 1.7, 0.045, TURQ, GOLD, STONE3); starTile(g, x, GZ - 4.0, 1.7, 0.045, TURQ, GOLD, STONE3); }

  // ---- water: central pool, four channels -----------------------------------
  const P = GARDEN.pool;
  kerb(g, GX - P, GZ - P, GX + P, GZ + P, 0.58); scene.solids.push({ x: GX, z: GZ, hw: P + 0.3, hd: P + 0.3, low: true });
  g.box(GX, 0, GZ, P * 2, 0.2, P * 2, TURQ);
  scene.water.push({ x0: GX - P, z0: GZ - P, x1: GX + P, z1: GZ + P, y: WY + 0.06, data: waterGrid(GX - P, GZ - P, GX + P, GZ + P, WY + 0.06, 0.9, WATER), tint: WATER, reflective: true });
  // tiered fountain: stepped basin, gilded bowls, bronze finial
  g.turn(GX, 0, GZ, [[2.3, 0], [2.3, 0.7], [1.8, 0.8], [1.8, 0.9]], STONE3, 28);
  g.turn(GX, 0.9, GZ, [[0.5, 0], [0.42, 1.0], [0.9, 1.3], [1.4, 1.5], [1.35, 1.6], [0.0, 1.55]], MARBLE, 24);
  g.ring(GX, 1.5, GZ, 1.4, 0.05, GOLD, 'y', 28, 5);
  g.turn(GX, 2.4, GZ, [[0.22, 0], [0.2, 0.7], [0.5, 0.9], [0.8, 1.0], [0.0, 0.95]], MARBLE, 20);
  g.turn(GX, 3.35, GZ, [[0.14, 0], [0.1, 0.6], [0.2, 0.7]], COPPER, 12);
  const jetsC = (x: number, z: number, y: number, hgt: number, spread: number, n: number) => scene.jets.push({ x, y, z, height: hgt, spread, n });
  jetsC(GX, GZ, 3.95, 5.6, 0.18, 520);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI2; jetsC(GX + Math.cos(a) * 4.4, GZ + Math.sin(a) * 4.4, WY + 0.12, 2.6, 0.35, 150); g.sphere(GX + Math.cos(a) * 4.4, WY - 0.3, GZ + Math.sin(a) * 4.4, 0.18, 0.15, 0.18, COPPER, { seg: 8, rings: 4 }); }

  // channels (four arms), with solid segments broken at bridges
  const ch = (axis: 'x' | 'z', from: number, to: number, jets: number[]) => {
    const x0 = axis === 'x' ? from : GX - CH, x1 = axis === 'x' ? to : GX + CH, z0 = axis === 'x' ? GZ - CH : from, z1 = axis === 'x' ? GZ + CH : to;
    kerb(g, x0, z0, x1, z1, KERB, 0.3);
    g.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.15, z1 - z0, TURQ);
    scene.water.push({ x0, z0, x1, z1, y: WY, data: waterGrid(x0, z0, x1, z1, WY, 0.8, WATER), tint: WATER, reflective: true });
    const lo = Math.min(from, to), hi = Math.max(from, to), cuts = BRIDGES.filter(b => (axis === 'x' ? b.axis === 'z' && b.z === GZ : b.axis === 'x' && b.x === GX)).map(b => axis === 'x' ? b.x : b.z).filter(v => v > lo && v < hi).sort((a, b) => a - b);
    let s = lo;
    for (const c of [...cuts.map(v => [v - BRIDGE_HALF_W, v + BRIDGE_HALF_W]), [hi, hi]]) {
      if (c[0] > s) scene.solids.push(axis === 'x' ? { x: (s + c[0]) / 2, z: GZ, hw: (c[0] - s) / 2, hd: CH + 0.3, low: true } : { x: GX, z: (s + c[0]) / 2, hw: CH + 0.3, hd: (c[0] - s) / 2, low: true });
      s = c[1];
    }
    for (const j of jets) jetsC(axis === 'x' ? j : GX, axis === 'x' ? GZ : j, WY + 0.1, 1.5, 0.2, 70);
  };
  ch('x', GX - H + 8, GX - P, [GX - 14, GX - 24, GX - 34]); ch('x', GX + P, GX + H - 22, [GX + 14, GX + 24, GX + 34 - 12]);
  ch('z', GZ - H + 5, GZ - P, [GZ - 14, GZ - 26]); ch('z', GZ + P, GZ + H - 5, [GZ + 14, GZ + 26]);
  // end basin in front of the pavilion
  const bx = GX + H - 22;
  kerb(g, bx, GZ - 2.5, bx + 4, GZ + 2.5, KERB, 0.3);
  scene.water.push({ x0: bx, z0: GZ - 2.5, x1: bx + 4, z1: GZ + 2.5, y: WY, data: waterGrid(bx, GZ - 2.5, bx + 4, GZ + 2.5, WY, 0.8, WATER), tint: WATER, reflective: true });
  scene.solids.push({ x: bx + 2, z: GZ, hw: 2.3, hd: 2.8, low: true }); jetsC(bx + 2, GZ, WY + 0.1, 2.4, 0.22, 90);
  for (const b of BRIDGES) bridge(g, scene, b.x, b.z, b.axis);

  // ---- perimeter wall with four gates --------------------------------------------------------------
  const wall = (x0: number, z0: number, x1: number, z1: number) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    g.box(cx, 0, cz, w, 1.5, d, SAND); g.box(cx, 1.5, cz, w + 0.3, 0.22, d + 0.3, STONE3); g.box(cx, 1.72, cz, w + 0.12, 0.1, d + 0.12, TURQ);
    const along = w > d, len = along ? w : d;
    for (let o = -len / 2 + 0.7; o < len / 2; o += 2.4) g.box(along ? cx + o : cx, 1.82, along ? cz : cz + o, 0.9, 0.42, 0.9, STONE3);
    scene.solids.push({ x: cx, z: cz, hw: w / 2, hd: d / 2 });
  };
  const t = 0.8, W0 = GX - H, W1 = GX + H, N0 = GZ - H, N1 = GZ + H, G2 = 4.5;
  wall(W0, N0, W0 + t, GZ - G2); wall(W0, GZ + G2, W0 + t, N1);                                              // west (main gate)
  wall(W1 - t, N0, W1, N1);                                                                                    // east
  wall(W0, N0, GX - G2, N0 + t); wall(GX + G2, N0, W1, N0 + t); wall(W0, N1 - t, GX - G2, N1); wall(GX + G2, N1 - t, W1, N1);
  for (const [x, z] of [[W0, GZ - G2], [W0, GZ + G2], [GX - G2, N0], [GX + G2, N0], [GX - G2, N1], [GX + G2, N1]] as const) {   // gate piers
    g.box(x, 0, z, 1.5, 4.2, 1.5, STONE3); g.box(x, 4.2, z, 1.9, 0.3, 1.9, GOLD); g.turn(x, 4.5, z, [[0.7, 0], [0.55, 0.3], [0.0, 0.9]], TURQ, 12);
    scene.solids.push({ x, z, hw: 0.75, hd: 0.75 });
  }
  g.box(W0 + 0.4, 4.6, GZ, 1.4, 0.8, G2 * 2 + 1.5, STONE3); g.box(W0 + 0.4, 5.4, GZ, 1.0, 0.18, G2 * 2 + 1.5, GOLD);    // lintel over the main gate
  for (const z of [-G2 - 1.6, G2 + 1.6]) { scene.place('pole', W0 + 0.4, 0, z); scene.place('flag', W0 + 0.4, 8.8, z, 0.0, 1); }

  // ---- planting, mirrored into the four quadrants ------------------------------------------------------
  const quad = (sx: number, sz: number) => {
    const X = (u: number) => GX + sx * u, Z = (v: number) => GZ + sz * v, hash = (u: number, v: number) => Math.floor((u * 7 + v * 13) % 3);
    for (const v of [12, 19, 27, 34]) scene.place(`cyp${hash(4.6, v)}`, X(4.9), 0, Z(v), r() * 6, 0.92 + r() * 0.22);   // cypress rows beside the N-S channel
    for (const u of [12, 19, 27, 33]) scene.place(`cyp${hash(u, 4.6)}`, X(u), 0, Z(4.9), r() * 6, 0.92 + r() * 0.22);
    scene.place(sx * sz > 0 ? 'plane0' : 'plane1', X(31), 0, Z(12.7), r() * 6, 1.0 + r() * 0.15);                         // specimen planes
    scene.place(sx * sz > 0 ? 'plane1' : 'planeAut', X(12.7), 0, Z(31), r() * 6, 1.0 + r() * 0.15);
    scene.place('blossomP', X(13.5), 0, Z(10.5), r() * 6, 1); scene.place('blossomW', X(10.5), 0, Z(13.5), r() * 6, 1);
    scene.place('blossomW', X(37), 0, Z(37), r() * 6, 1.1); scene.place('blossomP', X(26), 0, Z(26), r() * 6, 1);       // corner groves
    scene.place('blossomP', X(35), 0, Z(26), r() * 6, 1); scene.place('blossomW', X(26), 0, Z(35), r() * 6, 1);
    // flower beds with bushes
    const beds: [number, number][] = [[16.5, 16.5], [31, 31], [31, 18], [18, 31], [36, 8.4], [8.4, 36]];
    beds.forEach(([u, v], i) => { scene.place(`bed${(i + (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0)) % 3}`, X(u), 0.02, Z(v), r() * 6, 1); scene.solids.push({ x: X(u), z: Z(v), hw: 1.3, hd: 1.3, low: true }); });
    for (const [u, v] of [[19.5, 19.5], [13.5, 19.5], [19.5, 13.5], [36.5, 20.5], [20.5, 36.5], [28.5, 28.5]] as [number, number][]) scene.place(r() > 0.5 ? 'bushF' : 'bush', X(u), 0, Z(v), r() * 6, 0.8 + r() * 0.5);
    for (let k = 0; k < 4; k++) scene.place('bush', X(24.8), 0, Z(24 + k * 3.2), 0, 1);
    // benches facing the paths and the pool
    scene.place('bench', X(7.6), 0, Z(15), sz > 0 ? Math.PI / 2 * sx * -1 + 0 : 0, 1); scene.solids.push({ x: X(7.6), z: Z(15), hw: 0.35, hd: 1.0, low: true });
    scene.place('bench', X(15), 0, Z(7.6), sz > 0 ? Math.PI : 0, 1); scene.solids.push({ x: X(15), z: Z(7.6), hw: 1.0, hd: 0.35, low: true });
    scene.place('bench', X(30), 0, Z(21.3 - 0.0), sz > 0 ? Math.PI : 0, 1); scene.solids.push({ x: X(30), z: Z(21.3), hw: 1.0, hd: 0.35, low: true });
    scene.place('urn', X(21), 0, Z(21), 0, 1); scene.solids.push({ x: X(21), z: Z(21), hw: 0.5, hd: 0.5, low: true });
    // lamps along the paths
    for (const [u, v] of [[8, 3.9], [3.9, 8], [18, 3.9], [3.9, 18], [28, 3.9], [3.9, 28], [38, 3.9], [3.9, 38]] as [number, number][]) {
      scene.place('lamp', X(u), 0, Z(v), 0, 1); scene.solids.push({ x: X(u), z: Z(v), hw: 0.3, hd: 0.3, low: true });
      scene.lights.push({ x: X(u), y: 3.2, z: Z(v), size: 1.0, col: GLOWG });
    }
  };
  quad(1, 1); quad(-1, 1); quad(1, -1); quad(-1, -1);
  // statues at the channel ends and gate flanks
  for (const [x, z, yaw] of [[GX, GZ - H + 4, -Math.PI / 2], [GX, GZ + H - 4, Math.PI / 2], [W0 + 5, GZ - 9, 0], [W0 + 5, GZ + 9, 0]] as [number, number, number][]) {
    scene.place('wbull', x, 0, z, yaw, 0.9); scene.solids.push({ x, z, hw: 1.7, hd: 1.7, low: true });
  }
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { scene.place('bollard', GX + dx * (PR + 0.2), 0, GZ + dz * (PR + 0.2)); scene.lights.push({ x: GX + dx * (PR + 0.2), y: 1.2, z: GZ + dz * (PR + 0.2), size: 0.5, col: GLOWG }); }
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = GX + dx * (PR + 2.5), z = GZ + dz * (PR + 2.5);
    scene.place('pole', x, 0, z); scene.place('flag', x, 8.8, z, dx > 0 ? 0 : 0.4, 1);
    scene.solids.push({ x, z, hw: 0.3, hd: 0.3, low: true });
  }
  for (const dz of [-1, 1]) { scene.place('pole', GX + H - 3, 0, GZ + dz * 8); scene.place('flag', GX + H - 3, 8.8, GZ + dz * 8, 0.2, 1); }
  pavilion(scene, g, GX + H - 8, GZ);

  // ---- information cards for the garden's notable objects ---------------------------------------------------
  const poi = (id: string, x: number, z: number, r: number, title: string, text: string) => scene.pois.push({ id, kind: 'garden', x, z, r, title, text });
  poi('gate', W0 + 1, GZ, 7, 'دروازه باغ', 'ورودی اصلی چهارباغ، با دو ستون سنگی، سر ستون فیروزه‌ای و پرچم‌های افراشته. از اینجا محور اصلی آب تا کوشک انتهای باغ ادامه دارد.');
  poi('pool', GX, GZ, 13, 'حوض بزرگ و فواره', 'حوض مرکزی جایی است که دو محور آب باغ به هم می‌رسند. فواره‌ی میانی و هشت فواره‌ی پیرامونی آب را می‌پاشند و سطح حوض موج‌های ظریف و انعکاس آسمان را نشان می‌دهد.');
  poi('channel', GX + 17, GZ, 4.5, 'جوی آب', 'آب در جوی‌های باریک سنگی از حوض به چهار سوی باغ می‌رود؛ الگوی کهن «چهارباغ» که باغ را به چهار پاره‌ی متقارن تقسیم می‌کند.');
  poi('bridge', 70, 0, 6, 'پل سنگی', 'پل‌های کوچک کمانی، مسیرهای فرعی را از روی جوی عبور می‌دهند. می‌توانید از روی آن‌ها بگذرید.');
  poi('statue', GX, GZ - H + 4, 6, 'مجسمه‌ی گاو بالدار', 'پیکره‌ی نگهبان بالدار با پایه‌ی سنگی، الهام‌گرفته از نگهبانان دروازه‌های هخامنشی.');
  poi('cypress', GX + 4.9, GZ + 19, 4, 'سرو', 'سروها در ردیف کنار جوی کاشته شده‌اند؛ نماد پایداری و آزادگی در باغ ایرانی.');
  poi('plane', GX + 31, GZ + 12.7, 6, 'چنار کهن', 'چنار با تنه‌ی ستبر و تاج گسترده، سایه‌ی نیمکت‌های میان‌باغ را می‌دهد.');
  poi('flowers', GX + 16.5, GZ + 16.5, 4.5, 'گل‌کاری', 'باغچه‌های گرد گل با رنگ‌های سرخ، سفید، زرد و بنفش، در میان بوته‌ها.');
  poi('lamp', GX + 3.9, GZ + 18, 4, 'چراغ باغ', 'فانوس‌های مسی کنار مسیرها؛ با غروب (دکمه‌ی روز/غروب) روشن‌تر دیده می‌شوند.');
  poi('bench', GX + 15, GZ + 7.6, 4, 'نیمکت سنگی', 'نیمکت مرمرین رو به حوض، با پایه‌های تزئینی زرین.');
  poi('flag', GX + PR + 2.5, GZ + PR + 2.5, 5, 'پرچم‌ها', 'پرچم‌های فیروزه‌ای و زرین بر سر ستون‌های دور حوض در باد موج می‌خورند.');
  poi('pavilion', GX + H - 8, GZ, 11, 'کوشک', 'کوشک انتهای باغ با ستون‌های دوتایی و گنبد فیروزه‌ای، چشم‌انداز اصلی محور آب است.');
}
