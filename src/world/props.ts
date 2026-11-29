// Small architectural / garden props. Each returns one shape that the scene instances many times.
import { Builder } from './geometry.ts';
import { bull } from './bull.ts';
import { chain, rotY, scale, translate, type V3 } from './math.ts';
import { BLACK, COPPER, DARK, GOLD, LAMP, MARBLE, PATINA, SAND, STONE, STONE2, STONE3, TURQ } from './palette.ts';

/** Stone garden bench, seat facing +z. */
export function bench(): Float32Array {
  const b = new Builder();
  b.solidBox(0, 0.42, 0, 1.9, 0.12, 0.62, MARBLE);
  b.box(0, 0.54, -0.28, 1.9, 0.5, 0.1, STONE3);                                       // low back
  for (const s of [-1, 1]) {
    b.box(s * 0.82, 0, 0, 0.16, 0.42, 0.56, STONE2);                                    // carved side slabs
    b.sphere(s * 0.82, 0.44, 0.3, 0.1, 0.1, 0.1, GOLD, { seg: 8, rings: 5 });            // scroll terminals
    b.sphere(s * 0.82, 0.44, -0.3, 0.1, 0.1, 0.1, GOLD, { seg: 8, rings: 5 });
    b.tube([[s * 0.82, 0.38, 0.3], [s * 0.82, 0.5, 0.34], [s * 0.82, 0.58, 0.28]], [0.04, 0.035, 0.03], SAND, 6);
  }
  b.box(0, 0.0, 0, 1.5, 0.08, 0.5, STONE2);
  return b.array();
}

/** Ambient lantern post: stone plinth, patinated copper shaft, glowing glass lantern, gilt finial. */
export function lamp(detail = 1): Float32Array {
  const b = new Builder(), seg = detail ? 12 : 6;
  b.turn(0, 0, 0, [[0.34, 0], [0.34, 0.12], [0.26, 0.3], [0.2, 0.55]], STONE2, seg);
  b.turn(0, 0.55, 0, [[0.11, 0], [0.09, 1.2], [0.07, 2.2]], PATINA, seg);
  if (detail) { b.ring(0, 1.0, 0, 0.1, 0.03, GOLD, 'y', 10, 4); b.ring(0, 1.8, 0, 0.09, 0.025, GOLD, 'y', 10, 4); }
  b.turn(0, 2.7, 0, [[0.05, 0], [0.22, 0.06], [0.24, 0.12]], COPPER, seg);
  b.turn(0, 2.82, 0, [[0.21, 0], [0.27, 0.18], [0.27, 0.42], [0.2, 0.55]], LAMP, seg);            // glowing lantern body
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.tube([[Math.cos(a) * 0.22, 2.84, Math.sin(a) * 0.22], [Math.cos(a) * 0.285, 3.1, Math.sin(a) * 0.285], [Math.cos(a) * 0.21, 3.36, Math.sin(a) * 0.21]], [0.017], COPPER, 4); }
  b.turn(0, 3.36, 0, [[0.28, 0], [0.2, 0.1], [0.04, 0.22]], COPPER, seg);
  b.sphere(0, 3.64, 0, 0.06, 0.09, 0.06, GOLD, { seg: 6, rings: 4 });
  return b.array();
}

/** Stone urn on a pedestal with gilt handles. */
export function urn(): Float32Array {
  const b = new Builder();
  b.box(0, 0, 0, 0.9, 0.2, 0.9, STONE2); b.box(0, 0.2, 0, 0.7, 0.9, 0.7, STONE3); b.box(0, 1.1, 0, 0.82, 0.14, 0.82, STONE2);
  b.turn(0, 1.24, 0, [[0.0, 0], [0.18, 0.02], [0.3, 0.2], [0.36, 0.45], [0.3, 0.7], [0.18, 0.85], [0.22, 0.95], [0.3, 1.05]], MARBLE, 18);
  b.ring(0, 1.7, 0, 0.3, 0.025, GOLD, 'y', 14, 4);
  for (const s of [-1, 1]) b.tube([[s * 0.29, 1.95, 0], [s * 0.5, 1.8, 0], [s * 0.46, 1.5, 0], [s * 0.34, 1.42, 0]], [0.035, 0.03, 0.03, 0.03], GOLD, 5);
  return b.array();
}

/** Winged-bull guardian statue on a plinth (faces +x). */
export function wingedBull(): Float32Array {
  const b = new Builder();
  b.box(0, 0, 0, 3.6, 0.35, 2.0, DARK); b.box(0, 0.35, 0, 3.3, 0.5, 1.7, STONE2);
  b.stamp(bull(1).array(), chain(translate(-1.1, 0.85, 0), scale(1.0, 1.0, 1.0)));
  for (const z of [-1, 1]) {                                                        // layered wing sweeping back
    for (let i = 0; i < 6; i++) {
      const L = 1.7 - i * 0.12, y0 = 2.0 - i * 0.14;
      b.tube([[0.75, y0, z * 0.5], [0.15 - i * 0.12, y0 + 0.28, z * 0.62], [-0.55 - i * 0.14, y0 + 0.05 - i * 0.04, z * 0.6]], [0.1 - i * 0.008, 0.09, 0.05], i % 2 ? STONE3 : GOLD, 6);
      void L;
    }
    b.sphere(0.85, 1.75, z * 0.5, 0.2, 0.25, 0.08, GOLD, { seg: 8, rings: 4 });
  }
  return b.array();
}

/** Flag pole (static) — gilt ball on top. */
export function pole(h = 9): Float32Array {
  const b = new Builder();
  b.turn(0, 0, 0, [[0.28, 0], [0.22, 0.25], [0.12, 0.5]], STONE2, 10);
  b.turn(0, 0.5, 0, [[0.06, 0], [0.04, h]], COPPER, 8);
  b.sphere(0, h + 0.55, 0, 0.12, 0.14, 0.12, GOLD, { seg: 8, rings: 5 });
  b.tube([[0, h - 0.2, 0], [0.5, h - 0.2, 0]], [0.015], GOLD, 4);
  return b.array();
}
/** Cloth hanging from the pole's arm; the shader ripples it with distance from the pole. */
export function flagCloth(w = 2.6, h = 1.5): Float32Array {
  const b = new Builder(), nx = 10, ny = 4, cols: V3[] = [TURQ, [0.95, 0.93, 0.88], GOLD, TURQ];
  const P = (i: number, j: number): V3 => [0.04 + i / nx * w, -0.2 - j / ny * h, 0];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = cols[j] ?? TURQ;
    b.tri(P(i, j), P(i + 1, j), P(i + 1, j + 1), c); b.tri(P(i, j), P(i + 1, j + 1), P(i, j + 1), c);
  }
  return b.array();
}

/** Stepped fire altar with a bronze bowl; flames are particles added by the scene. */
export function brazier(): Float32Array {
  const b = new Builder();
  b.box(0, 0, 0, 1.5, 0.3, 1.5, DARK); b.box(0, 0.3, 0, 1.15, 0.3, 1.15, STONE2); b.box(0, 0.6, 0, 0.85, 0.5, 0.85, STONE3);
  b.box(0, 1.1, 0, 1.05, 0.12, 1.05, GOLD);
  b.turn(0, 1.22, 0, [[0.25, 0], [0.5, 0.18], [0.55, 0.3], [0.48, 0.34], [0.0, 0.3]], COPPER, 16);
  b.sphere(0, 1.5, 0, 0.3, 0.12, 0.3, [2.1, 1.0, 0.25], { seg: 8, rings: 4 });
  return b.array();
}

/** Winged sun disc (relief, faces +z): ring with a rayed hub and layered feather wings. */
export function wingedDisc(): Float32Array {
  const b = new Builder();
  b.ring(0, 0, 0.06, 0.55, 0.07, GOLD, 'z', 24, 6); b.ring(0, 0, 0.06, 0.34, 0.04, STONE3, 'z', 20, 5);
  b.sphere(0, 0, 0.08, 0.2, 0.2, 0.06, GOLD, { seg: 12, rings: 6 });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const y = 0.22 - i * 0.07, L = 2.1 - i * 0.16;
    b.tube([[s * 0.58, y, 0.05], [s * (0.58 + L * 0.5), y + 0.12 - i * 0.02, 0.05], [s * (0.58 + L), y - 0.1 - i * 0.07, 0.05]], [0.06, 0.055, 0.03], i % 2 ? STONE3 : GOLD, 5);
  }
  for (const s of [-1, 1]) b.tube([[0, -0.5, 0.05], [s * 0.2, -0.85, 0.05], [s * 0.38, -1.15, 0.05]], [0.07, 0.06, 0.04], GOLD, 5);
  return b.array();
}

/** Rosette-studded stone obelisk lamp bollard for plazas. */
export function bollard(): Float32Array {
  const b = new Builder();
  b.turn(0, 0, 0, [[0.3, 0], [0.26, 0.5], [0.2, 0.9]], STONE2, 10);
  b.turn(0, 0.9, 0, [[0.2, 0], [0.18, 0.2], [0.0, 0.3]], LAMP, 10);
  b.ring(0, 0.45, 0, 0.27, 0.03, GOLD, 'y', 10, 4);
  return b.array();
}
export const yawM = rotY;
export { BLACK };
