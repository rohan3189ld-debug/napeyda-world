// Procedural traveller, stage 4: segmented body (hips/torso, head, upper+lower arms, thighs+shins, feet) so the engine
// can bend elbows and knees. Layered robe (tunic, belted coat with gold trim, shoulder cape), pleats, face with nose,
// brows, eyes, ears, hair, beard and fluted cap, hands with fingers and thumb, boots with soles.
// Joint origins: torso at the feet, head at the neck, limbs at their top joint (geometry hangs down -y).
import { Builder } from './geometry.ts';
import { DARK, GOLD, SOIL, TURQ } from './models.ts';
import type { V3 } from './math.ts';

const SKIN: V3 = [0.80, 0.58, 0.42], HAIR: V3 = [0.14, 0.09, 0.06], COAT: V3 = [0.12, 0.30, 0.36], TUNIC: V3 = [0.86, 0.80, 0.66],
  CAPE: V3 = [0.46, 0.14, 0.12], LEATHER: V3 = [0.30, 0.19, 0.11], WHITE: V3 = [0.95, 0.93, 0.88], BLACK: V3 = [0.05, 0.04, 0.04];

export const LEN = { thigh: 0.46, shin: 0.44, upper: 0.30, fore: 0.28 };

export function traveller() {
  const torso = new Builder(), head = new Builder(), thigh = new Builder(), shin = new Builder(), upper = new Builder(), fore = new Builder();
  const S = { seg: 12, rings: 7 };
  // ---- torso: skirt of the tunic, belted coat, pleats, sash, chest, shoulders, neck, cape
  torso.turn(0, 0.40, 0, [[0.34, 0], [0.33, 0.10], [0.28, 0.28], [0.24, 0.5]], TUNIC, 24);                   // tunic skirt
  torso.lathe(0, 0.46, 0, [[0.38, 0], [0.30, 0.2], [0.25, 0.42]], COAT, 24, 0.12);                           // pleated coat skirt
  torso.ring(0, 0.46, 0, 0.375, 0.022, GOLD, 'y', 24, 4);                                                    // gold hem
  torso.turn(0, 0.88, 0, [[0.25, 0], [0.285, 0.25], [0.30, 0.45], [0.26, 0.6], [0.12, 0.7]], COAT, 22);     // coat body
  torso.ring(0, 0.96, 0, 0.245, 0.032, GOLD, 'y', 20, 5);                                                    // belt
  torso.box(0, 0.93, 0.245, 0.09, 0.09, 0.03, GOLD);                                                         // buckle
  torso.box(0, 0.9, 0.24, 0.05, 0.62, 0.02, GOLD);                                                           // front trim
  torso.sphere(0, 1.45, 0, 0.30, 0.1, 0.18, COAT, S);                                                        // shoulders
  torso.tube([[0, 1.5, 0], [0, 1.58, 0.01]], [0.075, 0.065], SKIN, 10);                                      // neck
  torso.ring(0, 1.52, 0, 0.1, 0.022, GOLD, 'y', 14, 4);                                                      // collar
  torso.turn(0, 0.5, -0.1, [[0.0, 0], [0.30, 0.0], [0.36, 0.2], [0.32, 0.55], [0.22, 0.95]], CAPE, 16);       // cape drape (open back)
  for (let k = -2; k <= 2; k++) torso.tube([[k * 0.07, 1.44, -0.2], [k * 0.08, 0.95, -0.34], [k * 0.1, 0.55, -0.4]], [0.012], DARK, 4);  // cape folds
  // ---- head (origin at the neck): skull, jaw, nose, brows, eyes, ears, hair, beard, fluted cap
  head.sphere(0, 0.17, 0, 0.145, 0.17, 0.15, SKIN, { seg: 14, rings: 9 });
  head.sphere(0, 0.07, 0.03, 0.115, 0.1, 0.115, SKIN, { seg: 10, rings: 6 });                                // jaw
  head.sphere(0, 0.16, 0.15, 0.028, 0.045, 0.04, SKIN, { seg: 8, rings: 5 });                                // nose
  for (const s of [-1, 1]) {
    head.sphere(s * 0.05, 0.2, 0.135, 0.022, 0.016, 0.014, WHITE, { seg: 6, rings: 4 });                      // eye
    head.sphere(s * 0.05, 0.2, 0.147, 0.011, 0.011, 0.008, BLACK, { seg: 5, rings: 3 });                      // pupil
    head.sphere(s * 0.052, 0.235, 0.135, 0.038, 0.01, 0.015, HAIR, { seg: 6, rings: 3 });                     // brow
    head.sphere(s * 0.148, 0.17, 0, 0.016, 0.04, 0.03, SKIN, { seg: 6, rings: 4 });                           // ear
  }
  head.box(0, 0.09, 0.15, 0.06, 0.012, 0.02, [0.55, 0.28, 0.25]);                                            // mouth
  head.sphere(0, 0.21, -0.02, 0.15, 0.15, 0.15, HAIR, { seg: 12, rings: 6 });                                // hair mass
  head.sphere(0, 0.13, -0.1, 0.13, 0.15, 0.08, HAIR, { seg: 10, rings: 6 });
  for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) head.sphere(c * 0.04, 0.045 - r * 0.04, 0.115 - Math.abs(c) * 0.008 + r * 0.01, 0.028, 0.026, 0.03, HAIR, { seg: 6, rings: 4 }); // beard
  head.sphere(0, 0.12, 0.138, 0.04, 0.012, 0.012, HAIR, { seg: 6, rings: 3 });                               // moustache
  head.turn(0, 0.3, 0, [[0.155, 0], [0.165, 0.08], [0.175, 0.2], [0.165, 0.22]], GOLD, 20);                  // fluted cap
  head.lathe(0, 0.3, 0, [[0.155, 0], [0.17, 0.1], [0.18, 0.2]], TURQ, 16, 0.12);
  head.ring(0, 0.3, 0, 0.158, 0.014, GOLD, 'y', 18, 4);
  // ---- thigh/shin/foot: trousers, knee cuff, leather boot with sole, heel and toe cap
  thigh.tube([[0, 0, 0], [0.005, -LEN.thigh * 0.5, 0.01], [0, -LEN.thigh, 0]], [0.1, 0.092, 0.075], TUNIC, 10);
  shin.tube([[0, 0, 0], [0, -LEN.shin * 0.5, 0], [0, -LEN.shin + 0.1, 0]], [0.075, 0.062, 0.058], LEATHER, 10);
  shin.ring(0, -0.02, 0, 0.078, 0.018, GOLD, 'y', 12, 4);
  shin.tube([[0, -LEN.shin + 0.1, 0], [0, -LEN.shin + 0.02, 0.01]], [0.058, 0.055], LEATHER, 8);
  shin.sphere(0, -LEN.shin + 0.045, 0.07, 0.07, 0.05, 0.13, LEATHER, { seg: 10, rings: 6 });                  // foot
  shin.box(0, -LEN.shin - 0.015, 0.07, 0.15, 0.025, 0.28, DARK);                                             // sole
  shin.box(0, -LEN.shin - 0.015, -0.04, 0.1, 0.04, 0.07, DARK);                                              // heel
  shin.sphere(0, -LEN.shin + 0.04, 0.17, 0.062, 0.04, 0.05, [0.4, 0.26, 0.15], { seg: 8, rings: 5 });         // toe cap
  // ---- arm: sleeve with turquoise cuff, forearm with bracer, hand
  upper.tube([[0, 0, 0], [0, -LEN.upper * 0.5, 0], [0, -LEN.upper, 0]], [0.075, 0.068, 0.06], COAT, 10);
  upper.sphere(0, 0, 0, 0.085, 0.085, 0.085, COAT, { seg: 8, rings: 6 });                                    // shoulder cap
  upper.ring(0, -LEN.upper + 0.03, 0, 0.065, 0.016, GOLD, 'y', 10, 4);
  fore.tube([[0, 0, 0], [0, -LEN.fore * 0.5, 0], [0, -LEN.fore + 0.02, 0]], [0.06, 0.055, 0.045], COAT, 10);
  fore.ring(0, -0.04, 0, 0.062, 0.016, GOLD, 'y', 10, 4);
  fore.ring(0, -LEN.fore + 0.06, 0, 0.052, 0.018, TURQ, 'y', 10, 4);
  fore.sphere(0, -LEN.fore - 0.03, 0.005, 0.045, 0.06, 0.025, SKIN, { seg: 8, rings: 5 });                   // palm
  for (const [x, l] of [[-0.03, 0.06], [-0.01, 0.075], [0.012, 0.07], [0.033, 0.055]] as const)               // four slightly curled fingers
    fore.tube([[x, -LEN.fore - 0.07, 0.0], [x, -LEN.fore - 0.07 - l * 0.6, 0.012], [x, -LEN.fore - 0.07 - l, 0.03]], [0.012, 0.011, 0.009], SKIN, 5);
  fore.tube([[-0.04, -LEN.fore - 0.02, 0.012], [-0.062, -LEN.fore - 0.06, 0.025], [-0.05, -LEN.fore - 0.09, 0.04]], [0.014, 0.012, 0.01], SKIN, 5);   // thumb
  void SOIL;
  return { torso: torso.array(), head: head.array(), thigh: thigh.array(), shin: shin.array(), upper: upper.array(), fore: fore.array() };
}
