// Pure layout constants and ground-height functions (no geometry), shared by builders, engine and tests.
export const FLOOR = 3, STAIR_TOP = -84, STAIR_FOOT = -74;

/** Chahar-bagh on the east side: four quadrants around a central pool, two crossing water axes. */
export const GARDEN = { x: 92, z: 0, half: 40, waterY: 0.34, pool: 7, entrance: [56, 0] as [number, number] };
export const BRIDGES = [
  { x: 70, z: 0, axis: 'z' as const }, { x: 114, z: 0, axis: 'z' as const },   // cross the east-west channel
  { x: 92, z: -22, axis: 'x' as const }, { x: 92, z: 22, axis: 'x' as const }, // cross the north-south channel
  // four short bridges where the channels leave the pool plaza, so the traveller can walk all the way round the pool
  { x: 92 - 9.4, z: 0, axis: 'z' as const }, { x: 92 + 9.4, z: 0, axis: 'z' as const },
  { x: 92, z: -9.4, axis: 'x' as const }, { x: 92, z: 9.4, axis: 'x' as const },
];
export const BRIDGE_HALF_LEN = 2.7, BRIDGE_HALF_W = 1.6, BRIDGE_PEAK = 0.95;

/** The brand monument on the west side: two-tier stone base with an east-facing stair, plaza around it. */
export const MON = { x: -95, z: 0, a: 14, tier: 1.6, stairLen: 8, stairHalf: 7, plaza: 34, trigger: 30 };

function palaceHeight(x: number, z: number): number {
  if (Math.abs(x) > 30 || z < -132 || z > STAIR_FOOT) return 0;
  if (z <= STAIR_TOP) return FLOOR;
  return Math.abs(x) <= 8.5 ? FLOOR * (STAIR_FOOT - z) / (STAIR_FOOT - STAIR_TOP) : 0;
}
function bridgeHeight(x: number, z: number): number {
  for (const b of BRIDGES) {
    const along = b.axis === 'z' ? z - b.z : x - b.x, across = b.axis === 'z' ? x - b.x : z - b.z;
    if (Math.abs(across) <= BRIDGE_HALF_W && Math.abs(along) <= BRIDGE_HALF_LEN) {
      const d = along / BRIDGE_HALF_LEN; return BRIDGE_PEAK * (1 - d * d);
    }
  }
  return 0;
}
function monumentHeight(x: number, z: number): number {
  const dx = x - MON.x, dz = z - MON.z;
  if (Math.abs(dx) <= MON.a && Math.abs(dz) <= MON.a) return MON.tier;
  if (dx > MON.a && dx <= MON.a + MON.stairLen && Math.abs(dz) <= MON.stairHalf) return MON.tier * (MON.a + MON.stairLen - dx) / MON.stairLen;
  return 0;
}
export function heightAt(x: number, z: number): number {
  return Math.max(palaceHeight(x, z), bridgeHeight(x, z), monumentHeight(x, z));
}
