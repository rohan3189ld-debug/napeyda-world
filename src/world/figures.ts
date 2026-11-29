// Procedural bas-relief figures (Persepolis-style procession). Each prototype is a recognisable person in
// profile — head, hair, beard, headgear, multi-layer garments, arms, hands, legs, shoes and carried objects —
// modelled once facing +x with the wall on +z, then flattened into relief when placed.
import { Builder } from './geometry.ts';
import { chain, scale, translate, type V3 } from './math.ts';
import { DARK, GOLD, SAND, STONE, STONE2, STONE3 } from './palette.ts';

const HAIR: V3 = [0.40, 0.31, 0.21], P = (x: number, y: number, z = 0): V3 => [x, y, z];
export type FigureKind = 'courtier' | 'bearer' | 'guard' | 'shepherd';
export const FIGURE_KINDS: FigureKind[] = ['courtier', 'bearer', 'guard', 'shepherd'];
/** Horizontal room each kind needs in a procession (metres). */
export const FIGURE_WIDTH: Record<FigureKind, number> = { courtier: 1.1, bearer: 1.2, guard: 1.0, shepherd: 1.75 };

function head(b: Builder, crown: 'fluted' | 'cap' | 'none') {
  b.tube([P(0.0, 1.43), P(0.02, 1.55)], [0.05, 0.045], STONE3, 8);                       // neck
  b.sphere(0.03, 1.64, 0, 0.105, 0.125, 0.095, STONE3, { seg: 10, rings: 7 });          // skull
  b.sphere(0.115, 1.62, 0, 0.04, 0.03, 0.03, STONE3, { seg: 6, rings: 4 });              // nose
  b.sphere(0.085, 1.665, 0.075, 0.018, 0.012, 0.012, DARK, { seg: 5, rings: 3 });        // eye
  b.sphere(0.075, 1.70, 0.07, 0.04, 0.008, 0.02, HAIR, { seg: 6, rings: 3 });            // brow
  b.sphere(-0.04, 1.65, 0, 0.09, 0.115, 0.09, HAIR, { seg: 8, rings: 5 });               // hair mass
  for (let k = 0; k < 3; k++) b.sphere(-0.10 - k * 0.012, 1.60 - k * 0.055, 0, 0.045, 0.035, 0.05, HAIR, { seg: 6, rings: 4 }); // nape curls
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++)                                  // curled beard in rows
    b.sphere(0.07 + c * 0.06 + (r % 2) * 0.02, 1.575 - r * 0.045, 0, 0.038, 0.032, 0.05, HAIR, { seg: 6, rings: 4 });
  if (crown === 'fluted') {
    b.lathe(0.02, 1.74, 0, [[0.108, 0], [0.12, 0.09], [0.135, 0.26], [0.13, 0.30]], STONE, 14, 0.14);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; b.box(0.02 + Math.cos(a) * 0.125, 2.04, Math.sin(a) * 0.125, 0.035, 0.05, 0.035, GOLD); }
  } else if (crown === 'cap') {
    b.sphere(0.0, 1.76, 0, 0.115, 0.075, 0.105, STONE, { seg: 10, rings: 5 });
    b.ring(0.0, 1.745, 0, 0.115, 0.02, GOLD, 'y', 14, 4);
    b.sphere(-0.12, 1.70, 0, 0.05, 0.1, 0.07, STONE2, { seg: 6, rings: 4 });             // cap tail
  }
}

/** Arm from shoulder through elbow to a hand (fingers + thumb) with a cuffed sleeve. */
function arm(b: Builder, s: V3, e: V3, h: V3, z: number, sleeve: V3) {
  b.tube([P(s[0], s[1], z), P(e[0], e[1], z), P(h[0], h[1], z)], [0.065, 0.058, 0.044], sleeve, 7);
  b.ring(h[0] - (h[0] - e[0]) * 0.12, h[1] - (h[1] - e[1]) * 0.12, z, 0.05, 0.015, GOLD, 'y', 8, 4);
  b.sphere(h[0] + 0.02, h[1], z, 0.04, 0.03, 0.03, STONE3, { seg: 6, rings: 4 });          // palm
  b.tube([P(h[0] + 0.04, h[1] + 0.005, z), P(h[0] + 0.085, h[1] - 0.012, z)], [0.014, 0.011], STONE3, 5);
  b.sphere(h[0] + 0.015, h[1] + 0.035, z + 0.012, 0.014, 0.018, 0.014, STONE3, { seg: 5, rings: 3 }); // thumb
}

function robe(b: Builder, col: V3, trim: V3) {
  b.sphere(0.0, 1.22, 0, 0.17, 0.3, 0.125, col, { seg: 10, rings: 6 });                  // torso
  b.sphere(0.0, 1.34, 0, 0.19, 0.17, 0.13, col, { seg: 10, rings: 6 });                  // chest
  b.turn(0.0, 0.10, 0, [[0.30, 0], [0.285, 0.22], [0.24, 0.55], [0.19, 0.78], [0.165, 0.9]], col, 16);
  for (let k = 0; k < 5; k++) b.tube([P(0.12 + k * 0.025, 0.92, 0.1), P(0.17 + k * 0.03, 0.5, 0.115), P(0.21 + k * 0.032, 0.14, 0.12)], [0.018], SAND, 5); // pleats
  b.ring(0.0, 0.12, 0, 0.30, 0.025, trim, 'y', 16, 4);                                    // hem
  b.ring(0.0, 0.98, 0, 0.175, 0.03, trim, 'y', 12, 4);                                    // sash
  b.sphere(-0.13, 1.18, 0, 0.1, 0.32, 0.07, col, { seg: 8, rings: 5 });                   // cloak over shoulder blade
}
function shoes(b: Builder, front: number, back: number) {
  b.sphere(front + 0.04, 0.045, 0.02, 0.105, 0.045, 0.05, DARK, { seg: 8, rings: 4 });
  b.sphere(back + 0.04, 0.045, -0.01, 0.105, 0.045, 0.05, DARK, { seg: 8, rings: 4 });
}
function legs(b: Builder, col: V3) {
  b.tube([P(0.04, 0.98), P(0.10, 0.55), P(0.17, 0.10)], [0.085, 0.065, 0.055], col, 7);
  b.tube([P(-0.03, 0.98, -0.01), P(-0.07, 0.55, -0.01), P(-0.14, 0.10, -0.01)], [0.085, 0.065, 0.055], col, 7);
  b.ring(0.17, 0.14, 0, 0.058, 0.02, GOLD, 'y', 8, 4); b.ring(-0.14, 0.14, -0.01, 0.058, 0.02, GOLD, 'y', 8, 4);
  shoes(b, 0.17, -0.14);
}

export function figure(kind: FigureKind): Float32Array {
  const b = new Builder();
  if (kind === 'courtier') {                       // long robe, fluted crown, lotus flower held up
    robe(b, STONE, GOLD); shoes(b, 0.14, -0.12); head(b, 'fluted');
    arm(b, P(0.02, 1.43), P(0.13, 1.28), P(0.28, 1.33), 0.07, STONE2);
    arm(b, P(-0.02, 1.43), P(0.08, 1.25), P(0.2, 1.22), -0.04, STONE2);
    b.tube([P(0.30, 1.33, 0.07), P(0.33, 1.5, 0.07), P(0.34, 1.62, 0.07)], [0.012], SAND, 5);
    b.sphere(0.34, 1.67, 0.07, 0.035, 0.05, 0.03, GOLD, { seg: 6, rings: 4 });
    for (const a of [-0.9, 0, 0.9]) b.sphere(0.34 + Math.sin(a) * 0.04, 1.65, 0.07, 0.016, 0.04, 0.012, STONE3, { seg: 5, rings: 3 });
  } else if (kind === 'bearer') {                  // short tunic over trousers, round cap, carries a vessel with both hands
    b.sphere(0.0, 1.22, 0, 0.17, 0.30, 0.125, STONE2, { seg: 10, rings: 6 });
    b.sphere(0.0, 1.34, 0, 0.19, 0.17, 0.13, STONE2, { seg: 10, rings: 6 });
    b.turn(0.0, 0.78, 0, [[0.26, 0], [0.235, 0.12], [0.2, 0.22], [0.17, 0.27]], STONE2, 14);
    b.ring(0.0, 0.80, 0, 0.26, 0.022, GOLD, 'y', 14, 4); b.ring(0.0, 0.98, 0, 0.175, 0.028, GOLD, 'y', 12, 4);
    legs(b, STONE); head(b, 'cap');
    arm(b, P(0.02, 1.43), P(0.15, 1.2), P(0.31, 1.2), 0.07, STONE2);
    arm(b, P(-0.02, 1.43), P(0.1, 1.16), P(0.25, 1.15), -0.04, STONE2);
    b.turn(0.33, 1.2, 0.0, [[0.0, 0], [0.07, 0.015], [0.11, 0.1], [0.095, 0.2], [0.13, 0.27], [0.0, 0.27]], GOLD, 14);
    b.ring(0.33, 1.3, 0, 0.105, 0.012, STONE3, 'y', 12, 4);
  } else if (kind === 'guard') {                   // long robe, fluted crown, tall spear and quiver
    robe(b, STONE, GOLD); shoes(b, 0.13, -0.13); head(b, 'fluted');
    arm(b, P(0.02, 1.43), P(0.13, 1.3), P(0.24, 1.26), 0.075, STONE2);
    arm(b, P(-0.02, 1.43), P(0.1, 1.22), P(0.24, 1.2), -0.04, STONE2);
    b.tube([P(0.24, -0.02, 0.09), P(0.245, 1.1, 0.09), P(0.25, 2.12, 0.09)], [0.016, 0.014, 0.012], SAND, 6);
    b.sphere(0.24, -0.02, 0.09, 0.03, 0.03, 0.03, GOLD, { seg: 6, rings: 4 });
    b.tube([P(0.25, 2.12, 0.09), P(0.25, 2.3, 0.09)], [0.03, 0.002], GOLD, 6);                 // spearhead
    b.tube([P(-0.12, 1.14, -0.07), P(-0.2, 1.66, -0.07)], [0.05, 0.045], SAND, 7);           // quiver
    b.ring(-0.16, 1.40, -0.07, 0.05, 0.012, GOLD, 'y', 8, 4);
  } else {                                        // shepherd leading a ram on a cord
    b.sphere(0.0, 1.22, 0, 0.17, 0.30, 0.125, STONE, { seg: 10, rings: 6 });
    b.sphere(0.0, 1.34, 0, 0.19, 0.17, 0.13, STONE, { seg: 10, rings: 6 });
    b.turn(0.0, 0.70, 0, [[0.28, 0], [0.25, 0.12], [0.2, 0.22], [0.17, 0.3]], STONE, 14);
    b.ring(0.0, 0.72, 0, 0.28, 0.022, GOLD, 'y', 14, 4); b.ring(0.0, 0.98, 0, 0.175, 0.028, GOLD, 'y', 12, 4);
    legs(b, STONE2); head(b, 'cap');
    arm(b, P(0.02, 1.43), P(0.16, 1.22), P(0.34, 1.1), 0.07, STONE);
    arm(b, P(-0.02, 1.43), P(0.08, 1.2), P(0.18, 1.18), -0.04, STONE);
    b.sphere(0.85, 0.54, 0.03, 0.26, 0.15, 0.11, STONE3, { seg: 10, rings: 6, jit: 0.1 });    // woolly body
    b.tube([P(1.0, 0.6, 0.03), P(1.1, 0.74, 0.03)], [0.07, 0.055], STONE3, 7);
    b.sphere(1.14, 0.76, 0.03, 0.085, 0.065, 0.05, STONE3, { seg: 8, rings: 5 });
    b.tube([P(1.12, 0.8, 0.07), P(1.06, 0.88, 0.09), P(1.0, 0.83, 0.09), P(1.02, 0.75, 0.09)], [0.02, 0.018, 0.014, 0.01], GOLD, 5); // horn curl
    for (const x of [0.65, 0.72, 1.0, 1.07]) b.tube([P(x, 0.46, 0.03), P(x, 0.2, 0.03), P(x + 0.01, 0.0, 0.03)], [0.026, 0.02, 0.016], STONE3, 5);
    b.tube([P(0.34, 1.1, 0.07), P(0.7, 0.8, 0.07), P(1.06, 0.7, 0.04)], [0.008], SAND, 4);   // cord
  }
  return b.array();
}

/** Frame of a relief register: recessed panel, stepped mouldings and a gilded rosette band. */
export function reliefFrame(b: Builder, x0: number, x1: number, y: number, z: number, h = 2.3) {
  const w = x1 - x0, cx = (x0 + x1) / 2;
  b.box(cx, y - 0.1, z - 0.03, w, h, 0.1, DARK);
  for (const [dy, dh, ex, col] of [[-0.22, 0.12, 0.1, STONE], [-0.12, 0.06, 0.04, GOLD], [h - 0.12, 0.06, 0.04, GOLD], [h - 0.02, 0.14, 0.12, STONE]] as const)
    b.box(cx, y + dy, z + 0.02, w + ex * 2, dh, 0.2, col);
  for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.7) {
    b.sphere(x, y + h + 0.2, z + 0.1, 0.13, 0.13, 0.04, GOLD, { seg: 10, rings: 4 });
    b.sphere(x, y + h + 0.2, z + 0.13, 0.05, 0.05, 0.03, STONE, { seg: 6, rings: 3 });
  }
}
/** Placement matrix that turns a prototype into relief: shallow, facing +x or -x. */
export const reliefMatrix = (dir: 1 | -1) => chain(scale(dir, 1, 0.42), translate(0, 0, 0));
