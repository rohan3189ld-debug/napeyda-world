import type { V3 } from './math.ts';
// Stone, metal and plant colours shared by every procedural model. Values above 1 on a channel are
// emissive light (the shader treats the excess as glow), e.g. LAMP = warm glow.
export const STONE: V3 = [0.80, 0.72, 0.56], SAND: V3 = [0.70, 0.58, 0.39], DARK: V3 = [0.50, 0.40, 0.28],
  GOLD: V3 = [0.82, 0.64, 0.27], TURQ: V3 = [0.18, 0.60, 0.58], GREEN: V3 = [0.27, 0.45, 0.20], SOIL: V3 = [0.36, 0.26, 0.17];
export const STONE2: V3 = [0.66, 0.59, 0.45], STONE3: V3 = [0.88, 0.82, 0.68], MARBLE: V3 = [0.90, 0.88, 0.82],
  COPPER: V3 = [0.70, 0.36, 0.20], PATINA: V3 = [0.24, 0.62, 0.52], BLACK: V3 = [0.07, 0.06, 0.05],
  NAVY: V3 = [0.10, 0.22, 0.36], INK: V3 = [0.12, 0.09, 0.07], WATER: V3 = [0.10, 0.52, 0.56],
  LEAF1: V3 = [0.22, 0.42, 0.18], LEAF2: V3 = [0.30, 0.50, 0.20], LEAF3: V3 = [0.15, 0.32, 0.16], AUTUMN: V3 = [0.72, 0.45, 0.14],
  BARK: V3 = [0.33, 0.25, 0.18], PINK: V3 = [0.93, 0.66, 0.72], WHITE: V3 = [0.95, 0.93, 0.88], RED: V3 = [0.72, 0.18, 0.15],
  GRASS: V3 = [0.30, 0.46, 0.22], GRASS2: V3 = [0.36, 0.52, 0.25];
export const LAMP: V3 = [2.0, 1.55, 0.8], GLOWT: V3 = [1.1, 1.9, 1.85], GLOWG: V3 = [1.9, 1.5, 0.7];
