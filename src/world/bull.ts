// Achaemenid double-bull column. Each bull is modelled once (facing +x, kneeling, y = 0 at its belly line)
// and stamped twice, mirrored, onto a shared saddle; the whole column is built once per height and instanced.
import { Builder } from './geometry.ts';
import { rotY, scale, translate, chain, type V3 } from './math.ts';
import { BLACK, DARK, GOLD, SAND, STONE, STONE2, STONE3, TURQ } from './palette.ts';

const p3 = (x: number, y: number, z: number): V3 => [x, y, z];

/** One kneeling bull, ~3.1 m nose to rump, horn tip at y = 1.75. */
export function bull(detail = 1): Builder {
  const b = new Builder(), sg = detail > 0 ? 10 : 6, rg = detail > 0 ? 6 : 4, ts = detail > 0 ? 7 : 5;
  const S = { seg: sg, rings: rg };
  // trunk: rump, barrel, chest, withers hump
  b.sphere(0.10, 0.78, 0, 0.58, 0.50, 0.46, STONE, S);
  b.sphere(0.80, 0.80, 0, 0.62, 0.52, 0.47, STONE, S);
  b.sphere(1.36, 0.93, 0, 0.50, 0.54, 0.44, STONE, S);
  b.sphere(1.18, 1.36, 0, 0.40, 0.22, 0.30, STONE3, S);
  b.solidBox(0.55, 0.08, 0, 1.9, 0.28, 0.82, STONE2); // belly slab where the knees rest
  // neck with a ruff of curls along the nape and under the throat
  b.tube([p3(1.45, 1.00, 0), p3(1.76, 1.12, 0), p3(2.00, 1.17, 0)], [0.46, 0.38, 0.32], STONE, detail > 0 ? 9 : 5);
  if (detail > 0) {
    for (let k = 0; k < 4; k++) for (const z of [-0.07, 0.07]) b.sphere(1.38 + k * 0.15, 1.50 - k * 0.012, z, 0.075, 0.07, 0.075, SAND, { seg: 6, rings: 4 });
    for (let k = 0; k < 3; k++) for (const z of [-0.15, 0.15]) b.sphere(1.58 + k * 0.13, 0.78 + k * 0.01, z, 0.07, 0.09, 0.07, SAND, { seg: 6, rings: 4 });
    b.ring(1.62, 1.07, 0, 0.43, 0.035, GOLD, 'x', 12, 4);                        // collar
  }
  // head: skull, brow, muzzle, jaw
  b.sphere(2.12, 1.12, 0, 0.34, 0.31, 0.27, STONE, S);
  b.sphere(2.04, 1.27, 0, 0.22, 0.15, 0.25, STONE3, S);
  b.sphere(2.46, 1.00, 0, 0.26, 0.20, 0.20, STONE, S);
  b.sphere(2.36, 0.88, 0, 0.22, 0.11, 0.15, STONE2, { seg: 8, rings: 4 });
  for (const z of [-1, 1]) {
    if (detail > 0) {
      b.sphere(2.70, 1.02, z * 0.085, 0.04, 0.035, 0.035, BLACK, { seg: 5, rings: 3 });      // nostrils
      b.sphere(2.21, 1.235, z * 0.215, 0.05, 0.04, 0.045, BLACK, { seg: 5, rings: 3 });      // eyes
      b.sphere(2.19, 1.265, z * 0.20, 0.075, 0.03, 0.06, STONE3, { seg: 5, rings: 3 });      // eyelids
    }
    b.sphere(1.95, 1.37, z * 0.36, 0.07, 0.065, 0.19, STONE2, { seg: 6, rings: 4 });       // ears
    // horns: sweep out, then up and slightly forward, gilded tips
    b.tube([p3(1.95, 1.38, z * 0.20), p3(1.94, 1.46, z * 0.36), p3(1.98, 1.58, z * 0.45), p3(2.07, 1.72, z * 0.47)],
      [0.075, 0.06, 0.04, 0.012], STONE3, ts, { colEnd: GOLD });
    // folded forelegs and hind legs, hooves
    b.tube([p3(1.40, 0.62, z * 0.30), p3(1.78, 0.34, z * 0.30), p3(1.98, 0.20, z * 0.30)], [0.14, 0.10, 0.085], STONE, ts);
    b.box(2.06, 0.06, z * 0.30, 0.2, 0.13, 0.14, STONE2);
    b.tube([p3(0.20, 0.60, z * 0.36), p3(-0.02, 0.32, z * 0.37), p3(0.36, 0.14, z * 0.37)], [0.19, 0.13, 0.09], STONE, ts);
    if (detail > 0) b.sphere(1.30, 1.00, z * 0.455, 0.11, 0.11, 0.025, GOLD, { seg: 10, rings: 4 }); // shoulder rosette
  }
  return b;
}

/** Volute scroll (axis along z), spiralling outwards in +x. */
function volute(b: Builder, x: number, y: number, z: number, dir: 1 | -1, r: number) {
  const pts: V3[] = [], n = 9;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2.4, rr = r * (1 - 0.72 * i / n);
    pts.push([x + dir * (r - Math.cos(a) * rr + 0), y + Math.sin(a) * rr * (dir > 0 ? 1 : 1), z]);
  }
  b.tube(pts, [0.07, 0.065, 0.06, 0.05, 0.045], SAND, 5);
}

/** Column: stepped plinth, torus base, fluted shaft with neck rings, palm-leaf bell, volutes, double-bull saddle. */
export function columnGeometry(h: number, detail = 1): Float32Array {
  const b = new Builder(), seg = detail > 0 ? 28 : 10;
  b.box(0, 0, 0, 2.4, 0.22, 2.4, DARK);
  b.box(0, 0.22, 0, 2.0, 0.18, 2.0, STONE2);
  b.turn(0, 0.40, 0, [[1.0, 0], [1.02, 0.1], [0.9, 0.3], [0.7, 0.52], [0.62, 0.66]], STONE, detail > 0 ? 20 : 10); // bell base
  if (detail > 0) { b.ring(0, 0.52, 0, 0.9, 0.085, STONE3, 'y', 24, 6); b.ring(0, 0.70, 0, 0.64, 0.05, SAND, 'y', 24, 5); }
  b.lathe(0, 1.15, 0, [[0.6, 0], [0.48, h]], STONE, seg, 0.08);
  if (detail > 0) b.ring(0, 1.15 + h, 0, 0.49, 0.045, SAND, 'y', 20, 5);
  const t = 1.15 + h;
  b.lathe(0, t, 0, [[0.48, 0], [0.62, 0.14], [0.80, 0.34], [0.62, 0.46], [0.84, 0.66], [0.70, 0.84]], SAND, detail > 0 ? 20 : 10, 0.2); // palm leaves
  if (detail > 0) { volute(b, 0.0, t + 0.72, 0.5, 1, 0.34); volute(b, 0.0, t + 0.72, -0.5, 1, 0.34); volute(b, 0.0, t + 0.72, 0.5, -1, 0.34); volute(b, 0.0, t + 0.72, -0.5, -1, 0.34); }
  b.box(0, t + 0.82, 0, 2.5, 0.16, 1.2, STONE2);
  b.box(0, t + 0.98, 0, 1.0, 0.95, 1.5, STONE);       // saddle between the bulls: the roof beam sits here
  b.box(0, t + 1.93, 0, 1.2, 0.2, 1.9, DARK);
  const one = bull(detail).array();
  for (const s of [1, -1]) b.stamp(one, chain(translate(0, t + 0.98, 0), scale(s * 0.74, 0.74, 0.74), translate(0.2, 0, 0)));
  
  return b.array();
}
export { rotY };
