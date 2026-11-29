// Pure placement math, shared by the 2D map now and the 3D InstancedMesh garden later.
export const HALLS = 4, SECTIONS = 5, COLS = 10, ROWS = 5;
export const PER_SECTION = COLS * ROWS;           // 50
export const PER_HALL = SECTIONS * PER_SECTION;   // 250
export const CAPACITY = HALLS * PER_HALL;         // 1000

export interface Slot { hall: number; section: number; row: number; col: number; x: number; z: number }

/** A slot depends only on the id, so adding or removing members never moves others. */
export function slotForId(id: number): Slot {
  if (!Number.isInteger(id) || id < 1 || id > CAPACITY) throw new RangeError(`bad member id ${id}`);
  const n = id - 1;
  const hall = Math.floor(n / PER_HALL);
  const section = Math.floor((n % PER_HALL) / PER_SECTION);
  const i = n % PER_SECTION;
  const row = Math.floor(i / COLS), col = i % COLS;
  // metres; halls form a 2x2 plan around two crossing paths
  const hallX = (hall % 2 ? -1 : 1) * 18, hallZ = (hall < 2 ? -1 : 1) * 38;
  const x = hallX - (col - (COLS - 1) / 2) * 2.4; // right-to-left, like Persian text
  const z = hallZ + (section - (SECTIONS - 1) / 2) * 13 + (row - (ROWS - 1) / 2) * 2.2;
  return { hall, section, row, col, x, z };
}
