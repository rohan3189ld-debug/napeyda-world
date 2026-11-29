// The Grand NAPIDA monument: an Achaemenid portico (bull-capital colonnade, entablature, stepped crown) around a core
// tower that carries the official logo in a purpose-built frame on all four faces, topped by a modern gilded crown.
// Stands on a two-tier stone base with a walkable landing and an east-facing stair, inside a wide ceremonial plaza.
import type { Scene } from './scene.ts';
import { Builder } from './geometry.ts';
import { MON } from './layout.ts';
import type { V3 } from './math.ts';
import { PI2 } from './util.ts';
import { columnGeometry } from './bull.ts';
import { registerFigures, procession } from './reliefs.ts';
import { BLACK, COPPER, DARK, GLOWG, GLOWT, GOLD, MARBLE, PATINA, SAND, STONE, STONE2, STONE3, TURQ, WHITE } from './palette.ts';

const { x: MX, z: MZ, a: A, tier: T1 } = MON;
const B_HALF = 9, T2 = 4.2, COL_H = 9.5;           // second tier half-width, top of second tier, shaft height
export const MONUMENT_LOGOS = (() => {
  const w = 6.4, y = T2 + 3.3, off = 5.5 + 0.42;
  return [
    { x: MX + off, y, z: MZ, w, yaw: Math.PI / 2 }, { x: MX - off, y, z: MZ, w, yaw: -Math.PI / 2 },
    { x: MX, y, z: MZ + off, w, yaw: 0 }, { x: MX, y, z: MZ - off, w, yaw: Math.PI },
  ];
})();

/** Soft light volume: a tapered prism whose vertex colour is the opacity (0..1) — drawn additively by the shader. */
export function beam(key: string, from: V3, to: V3, r0: number, r1: number, sides = 6): Float32Array {
  const b = new Builder(), dir: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(...dir), d: V3 = [dir[0] / len, dir[1] / len, dir[2] / len];
  const ref: V3 = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u: V3 = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]];
  const ul = Math.hypot(...u); u[0] /= ul; u[1] /= ul; u[2] /= ul;
  const v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const steps = [[0, 0.0], [0.08, 0.7], [0.6, 1.0], [1, 0.0]] as const;
  const ring = (t: number, k: number): V3 => {
    const a = k / sides * PI2, r = r0 + (r1 - r0) * t;
    return [from[0] + dir[0] * t + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, from[1] + dir[1] * t + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, from[2] + dir[2] * t + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r];
  };
  for (let s = 0; s < steps.length - 1; s++) for (let k = 0; k < sides; k++) {
    const [t0, a0] = steps[s], [t1, a1] = steps[s + 1], c0: V3 = [a0, a0, a0], c1: V3 = [a1, a1, a1];
    b.triC(ring(t0, k), ring(t0, k + 1), ring(t1, k + 1), c0, c0, c1); b.triC(ring(t0, k), ring(t1, k + 1), ring(t1, k), c0, c1, c1);
  }
  void key; return b.array();
}

/** Square pyramid-free bipyramid "diamond" (echoes the diamonds in the logo), facing +x. */
function diamond(b: Builder, cx: number, cy: number, cz: number, hy: number, hz: number, depth: number, col: V3) {
  const t: V3 = [cx + depth, cy, cz], bk: V3 = [cx - depth, cy, cz], n: V3[] = [[cx, cy + hy, cz], [cx, cy, cz + hz], [cx, cy - hy, cz], [cx, cy, cz - hz]];
  for (let i = 0; i < 4; i++) { b.tri(t, n[i], n[(i + 1) % 4], col); b.tri(bk, n[(i + 1) % 4], n[i], col); }
}

export function buildMonument(scene: Scene) {
  registerFigures(scene);
  const b = scene.part('monument', { far: 420 }), g = scene.part('monumentGround', { far: 330 });
  scene.prop('monCol', () => columnGeometry(COL_H, 1), () => columnGeometry(COL_H, 0), { far: 420 });

  // ---- ceremonial plaza: concentric inlay and radial spokes -----------------------------------------------
  const disc = (r0: number, r1: number, y: number, col: V3, seg = 64) => {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * PI2, a1 = (i + 1) / seg * PI2;
      g.quad([MX + Math.cos(a0) * r0, y, MZ + Math.sin(a0) * r0], [MX + Math.cos(a1) * r0, y, MZ + Math.sin(a1) * r0], [MX + Math.cos(a1) * r1, y, MZ + Math.sin(a1) * r1], [MX + Math.cos(a0) * r1, y, MZ + Math.sin(a0) * r1], col);
    }
  };
  disc(0, MON.plaza, 0.03, STONE3); disc(MON.plaza - 1.2, MON.plaza, 0.04, GOLD); disc(MON.plaza - 3.2, MON.plaza - 2.6, 0.04, TURQ);
  disc(26, 26.6, 0.04, TURQ); disc(20, 20.5, 0.04, GOLD); disc(15, 15.4, 0.04, SAND);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * PI2 + 0.1, c = Math.cos(a), s = Math.sin(a);
    g.quad([MX + c * 16 - s * 0.3, 0.045, MZ + s * 16 + c * 0.3], [MX + c * 25 - s * 0.3, 0.045, MZ + s * 25 + c * 0.3], [MX + c * 25 + s * 0.3, 0.045, MZ + s * 25 - c * 0.3], [MX + c * 16 + s * 0.3, 0.045, MZ + s * 16 - c * 0.3], k % 2 ? TURQ : GOLD);
  }
  g.box(-54, 0.02, 0, 40, 0.03, 5.6, SAND); g.box(-54, 0.03, 0, 40, 0.02, 4.8, STONE);

  // ---- two-tier base with stair and landing ---------------------------------------------------------------
  b.box(MX, 0, MZ, A * 2 + 1.2, 0.35, A * 2 + 1.2, DARK);                      // plinth
  b.box(MX, 0.35, MZ, A * 2, T1 - 0.35, A * 2, STONE2);
  b.box(MX, T1 - 0.18, MZ, A * 2 + 0.5, 0.18, A * 2 + 0.5, GOLD);               // gilded cornice
  for (let i = -A + 1; i < A; i += 2) for (const [dx, dz, w, d] of [[i, -A - 0.02, 1.2, 0.08], [i, A + 0.02, 1.2, 0.08], [-A - 0.02, i, 0.08, 1.2]] as const)
    b.box(MX + dx, 0.55, MZ + dz, w, T1 - 1.1, d, STONE3);                      // recessed panels on the walls
  for (let i = 0; i < 8; i++) b.box(MX + A + MON.stairLen - (i + 0.5) * MON.stairLen / 8, 0, MZ, MON.stairLen / 8, (i + 1) * T1 / 8, MON.stairHalf * 2, i % 2 ? STONE3 : SAND);
  for (const s of [-1, 1]) {
    b.box(MX + A + MON.stairLen / 2, 0, MZ + s * (MON.stairHalf + 0.5), MON.stairLen, 0.9 + T1, 1.0, STONE2);
    b.box(MX + A + MON.stairLen / 2, 0.9 + T1, MZ + s * (MON.stairHalf + 0.5), MON.stairLen + 0.4, 0.2, 1.3, GOLD);
    scene.place('wbull', MX + A + MON.stairLen + 2.6, 0, MZ + s * (MON.stairHalf + 3.2), 0, 1.25);                // guardian bulls
    scene.solids.push({ x: MX + A + MON.stairLen + 2.6, z: MZ + s * (MON.stairHalf + 3.2), hw: 2.4, hd: 2.4, low: true });
    scene.solids.push({ x: MX + A + MON.stairLen / 2, z: MZ + s * (MON.stairHalf + 0.5), hw: MON.stairLen / 2, hd: 0.55, low: true });
  }
  // parapet on the landing + collision edges (the landing itself is walkable, edges are not)
  const par = (x: number, z: number, w: number, d: number) => { b.box(x, T1, z, w, 0.8, d, STONE3); b.box(x, T1 + 0.8, z, w + 0.1, 0.12, d + 0.1, TURQ); scene.solids.push({ x, z, hw: w / 2, hd: d / 2, low: true }); };
  par(MX, MZ - A + 0.3, A * 2, 0.6); par(MX, MZ + A - 0.3, A * 2, 0.6); par(MX - A + 0.3, MZ, 0.6, A * 2);
  const seg = (A - MON.stairHalf);
  for (const s of [-1, 1]) par(MX + A - 0.3, MZ + s * (MON.stairHalf + seg / 2), 0.6, seg);
  // second tier: solid block with processions on its four faces
  b.box(MX, T1, MZ, B_HALF * 2 + 0.8, 0.5, B_HALF * 2 + 0.8, DARK);
  b.box(MX, T1 + 0.5, MZ, B_HALF * 2, T2 - T1 - 0.5, B_HALF * 2, STONE);
  b.box(MX, T2 - 0.1, MZ, B_HALF * 2 + 0.5, 0.2, B_HALF * 2 + 0.5, GOLD);
  scene.solids.push({ x: MX, z: MZ, hw: B_HALF + 0.4, hd: B_HALF + 0.4 });
  const faces: { n: [number, number]; t: [number, number] }[] = [{ n: [1, 0], t: [0, 1] }, { n: [-1, 0], t: [0, -1] }, { n: [0, 1], t: [-1, 0] }, { n: [0, -1], t: [1, 0] }];
  faces.forEach((f, i) => procession(scene, b, { origin: [MX + f.n[0] * B_HALF, MZ + f.n[1] * B_HALF], tangent: f.t, normal: f.n, t0: -7.4, t1: 7.4, y: T1 + 0.72, walk: c => (c < 0 ? 1 : -1) }, 40 + i, 0.78));

  // ---- portico: corner pylons, bull-capital colonnade, entablature -----------------------------------------
  const topCol = T2 + 1.15 + COL_H + 2.13;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = MX + sx * 7.8, z = MZ + sz * 7.8;
    b.box(x, T2, z, 2.8, 0.5, 2.8, DARK); b.box(x, T2 + 0.5, z, 2.3, topCol - T2 - 0.5, 2.3, STONE);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 4; k++) b.sphere(x + dx * 1.17, T2 + 2.2 + k * 2.6, z + dz * 1.17, dx ? 0.05 : 0.4, 0.4, dz ? 0.05 : 0.4, GOLD, { seg: 8, rings: 4 });
  }
  for (const s of [-1, 1]) for (const k of [-5.4, 5.4]) for (const [x, z] of [[MX + k, MZ + s * 7.6], [MX + s * 7.6, MZ + k]] as const) scene.place('monCol', x, T2, z, 0, 1);
  const Y1 = topCol - 0.05;
  for (const [x, z, w, d] of [[MX, MZ - 9.9, 21.4, 2.2], [MX, MZ + 9.9, 21.4, 2.2], [MX - 9.9, MZ, 2.2, 17.2], [MX + 9.9, MZ, 2.2, 17.2]] as const) {
    b.box(x, Y1, z, w, 1.1, d, STONE); b.box(x, Y1 + 1.1, z, w + 0.2, 0.25, d + 0.2, GOLD);
    b.box(x, Y1 + 0.35, z, w + (w > d ? 0 : 0.1), 0.3, d + (w > d ? 0.1 : 0), TURQ);
    const along = w > d;
    for (let o = -(along ? w : d) / 2 + 0.5; o < (along ? w : d) / 2; o += 0.75) b.box(along ? x + o : x, Y1 + 1.35, along ? z : z + o, along ? 0.34 : d, 0.4, along ? d : 0.34, STONE3);   // tooth frieze
  }
  b.box(MX, Y1 + 1.75, MZ, 20.6, 0.5, 20.6, STONE2);

  // ---- core tower and the logo frames ----------------------------------------------------------------------
  const CORE_TOP = Y1 + 1.0, U0 = Y1 + 2.25;
  b.box(MX, T2, MZ, 11, CORE_TOP - T2, 11, SAND);
  for (const [i, L] of MONUMENT_LOGOS.entries()) {
    const nx = Math.sin(L.yaw), nz = Math.cos(L.yaw), fw = 7.9, fh = 7.7, cy = L.y + 0.1;
    const at = (u: number, y: number, d: number): V3 => [MX + nx * (5.5 + d) + nz * u, y, MZ + nz * (5.5 + d) - nx * u];
    b.with(
      new Float32Array([nz, 0, -nx, 0, 0, 1, 0, 0, nx, 0, nz, 0, MX + nx * 5.5, 0, MZ + nz * 5.5, 1]),
      () => {
        b.box(0, cy - fh / 2 - 0.55, 0.05, fw + 1.5, fh + 1.1, 0.3, COPPER);                // outer copper frame
        b.box(0, cy - fh / 2 - 0.3, 0.2, fw + 0.5, fh + 0.6, 0.25, GOLD);
        b.box(0, cy - fh / 2 - 0.1, 0.32, fw, fh, 0.12, BLACK);                              // black display panel
        for (const [u, y, w, h] of [[0, cy + fh / 2 - 0.05, fw - 0.2, 0.09], [0, cy - fh / 2 + 0.05, fw - 0.2, 0.09], [-fw / 2 + 0.1, cy, 0.09, fh - 0.2], [fw / 2 - 0.1, cy, 0.09, fh - 0.2]] as const)
          b.box(u, y - h / 2, 0.4, w, h, 0.05, GLOWT);                                       // luminous turquoise border
        for (const su of [-1, 1]) for (const sy of [-1, 1]) b.sphere(su * (fw / 2 + 0.55), cy + sy * (fh / 2 + 0.05), 0.35, 0.34, 0.34, 0.12, GOLD, { seg: 10, rings: 5 });
        for (let k = -3; k <= 3; k++) b.sphere(k * 1.05, cy + fh / 2 + 0.55, 0.3, 0.17, 0.17, 0.07, GOLD, { seg: 8, rings: 4 });
        b.box(0, cy + fh / 2 + 0.75, 0.1, fw + 0.8, 0.35, 0.5, STONE3);                       // crowning cornice
        b.box(0, cy + fh / 2 + 1.1, 0.1, fw + 1.2, 0.18, 0.6, GOLD);
      });
    void at; void i;
  }
  // stepped crown of the tower: copper, turquoise and gold bands
  const tiers: [number, number, V3, V3][] = [[13.2, 7.0, COPPER, GOLD], [9.8, 6.6, STONE, TURQ], [7.0, 5.2, COPPER, GOLD]];
  let y = U0;
  tiers.forEach(([w, h, col, band], i) => {
    b.box(MX, y, MZ, w + 0.6, 0.55, w + 0.6, DARK); b.box(MX, y + 0.55, MZ, w, h - 0.55, w, col);
    for (const k of [0.25, 0.55, 0.8]) b.box(MX, y + h * k, MZ, w + 0.14, 0.14, w + 0.14, band);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = 0; q < 3; q++)
      b.box(MX + dx * (w / 2 + 0.03), y + 1.0 + q * (h - 1.6) / 2.4, MZ + dz * (w / 2 + 0.03), dx ? 0.1 : w * 0.46, 0.7, dz ? 0.1 : w * 0.46, i === 1 ? GLOWT : STONE3);  // window niches
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(MX + sx * (w / 2), y + h, MZ + sz * (w / 2), 0.9, 0.5, 0.9, STONE3); b.box(MX + sx * (w / 2), y + h + 0.5, MZ + sz * (w / 2), 0.5, 0.5, 0.5, GOLD); }
    y += h;
  });
  // crown: gold armillary rings around a luminous diamond, spire above
  const cy = y + 5.2;
  b.turn(MX, y, MZ, [[3.0, 0], [2.4, 0.9], [1.2, 1.7], [0.9, 2.3]], GOLD, 24);
  b.ring(MX, cy, MZ, 4.3, 0.42, GOLD, 'x', 48, 10); b.ring(MX, cy, MZ, 4.3, 0.42, GOLD, 'z', 48, 10);
  b.ring(MX, cy, MZ, 3.2, 0.2, GLOWT, 'x', 40, 8); b.ring(MX, cy, MZ, 3.2, 0.2, GLOWT, 'z', 40, 8);
  b.tube([[MX, y + 2.0, MZ], [MX, cy - 3.4, MZ]], [0.55, 0.4], COPPER, 10);
  diamond(b, MX, cy, MZ, 2.7, 2.7, 1.3, GLOWT); b.sphere(MX, cy, MZ, 0.9, 0.9, 0.9, GLOWG, { seg: 12, rings: 8 });
  b.tube([[MX, cy + 4.1, MZ], [MX, cy + 11, MZ]], [0.38, 0.05], GOLD, 10);
  b.sphere(MX, cy + 4.1, MZ, 0.6, 0.6, 0.6, GOLD, { seg: 10, rings: 6 });
  b.sphere(MX, cy + 11.3, MZ, 0.34, 0.5, 0.34, GLOWG, { seg: 8, rings: 5 });

  // ---- cinematic lighting: uplight beams, framing spotlights, braziers, lanterns ------------------------------
  const fixture = (x: number, z: number, h: number) => { b.turn(x, T1, z, [[0.5, 0], [0.4, 0.3], [0.3, 0.45]], COPPER, 10); b.sphere(x, T1 + 0.5, z, 0.28, 0.12, 0.28, GLOWG, { seg: 8, rings: 4 }); void h; };
  for (const L of MONUMENT_LOGOS) {                                                    // each frame is lit from a fixture on the landing
    const nx = Math.sin(L.yaw), nz = Math.cos(L.yaw), fx = MX + nx * 11.8, fz = MZ + nz * 11.8;
    fixture(fx, fz, 0);
    scene.beams.push({ key: 'spot', data: beam('spot', [fx, T1 + 0.5, fz], [MX + nx * 5.8, L.y + 3.2, MZ + nz * 5.8], 0.25, 4.6), strength: 0.5, dusk: 0.8 });
    scene.lights.push({ x: fx, y: T1 + 0.65, z: fz, size: 1.6, col: GLOWG });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = MX + sx * 22, z = MZ + sz * 22;
    b.turn(x, 0, z, [[0.9, 0], [0.8, 0.35], [0.5, 0.55]], DARK, 12); b.sphere(x, 0.6, z, 0.45, 0.14, 0.45, GLOWT, { seg: 10, rings: 4 });
    scene.beams.push({ key: 'up', data: beam('up', [x, 0.5, z], [x * 0 + MX + sx * 9, 46, MZ + sz * 9], 0.5, 2.6), strength: 0.7, dusk: 0.9 });
    scene.lights.push({ x, y: 0.8, z, size: 2.2, col: GLOWT });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = MX + sx * (A - 1.6), z = MZ + sz * (A - 1.6);
    scene.place('brazier', x, T1, z, 0, 1.0); scene.flames.push({ x, y: T1 + 1.55, z, scale: 1 });
    scene.lights.push({ x, y: T1 + 2.0, z, size: 3.0, col: [2.0, 1.0, 0.35] }); scene.solids.push({ x, z, hw: 0.8, hd: 0.8, low: true });
  }
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * PI2, x = MX + Math.cos(a) * 29, z = MZ + Math.sin(a) * 29;
    scene.place('pole', x, 0, z); scene.place('flag', x, 8.8, z, a + Math.PI / 2 > 3 ? 0.3 : 0.1, 1);
    scene.solids.push({ x, z, hw: 0.3, hd: 0.3, low: true });
  }
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * PI2, x = MX + Math.cos(a) * 31.5, z = MZ + Math.sin(a) * 31.5;
    if (Math.abs(z - MZ) < 5 && x > MX) continue;
    scene.place('bollard', x, 0, z); scene.lights.push({ x, y: 1.0, z, size: 0.5, col: GLOWG });
  }
  // ceremonial avenue: lanterns and trees line the way from the central crossing
  for (let x = -40; x >= -72; x -= 8) for (const s of [-1, 1]) {
    scene.place('lamp', x, 0, s * 3.9); scene.solids.push({ x, z: s * 3.9, hw: 0.3, hd: 0.3, low: true });
    scene.lights.push({ x, y: 3.2, z: s * 3.9, size: 1.0, col: GLOWG });
    scene.place(`cyp${(Math.abs(x) / 8 | 0) % 3}`, x - 4, 0, s * 7.2, x, 0.95); scene.solids.push({ x: x - 4, z: s * 7.2, hw: 0.4, hd: 0.4 });
  }
  scene.pois.push({ id: 'monument', kind: 'brand', auto: true, x: MX, z: MZ, r: MON.trigger, title: 'بنای بزرگ ناپیدا', en: 'NAPIDA AI',
    text: 'ناپیدا؛ چیزهایی فراتر از آنچه می‌بینی. این بنا ستون‌های گاودوسر هخامنشی را با نشان امروزی ناپیدا ترکیب می‌کند: لوگوی اصلی روی چهار وجه برج، و الماس درخشان بالای حلقه‌های زرین.' });
  void MARBLE; void PATINA; void WHITE;
}
