export interface Box { x: number; z: number; hw: number; hd: number; low?: boolean }
export const BOUND = 135;

/** Axis-separated movement so the player slides along walls. */
export function move(x: number, z: number, dx: number, dz: number, boxes: Box[], r = 0.4): [number, number] {
  const hit = (px: number, pz: number) =>
    boxes.some(b => Math.abs(px - b.x) < b.hw + r && Math.abs(pz - b.z) < b.hd + r);
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)); // no tunnelling
  for (let i = 0; i < steps; i++) {
    const nx = Math.max(-BOUND, Math.min(BOUND, x + dx / steps));
    if (!hit(nx, z)) x = nx;
    const nz = Math.max(-BOUND, Math.min(BOUND, z + dz / steps));
    if (!hit(x, nz)) z = nz;
  }
  return [x, z];
}
