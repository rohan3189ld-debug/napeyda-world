import { Builder } from './geometry.ts';
import type { V3 } from './math.ts';
import { Scene } from './scene.ts';
import { columnGeometry } from './bull.ts';
import { buildPalace } from './palace.ts';
import { buildGarden } from './garden.ts';
import { buildMonument } from './monument.ts';
import { cypress, planeTree } from './flora.ts';
import { STONE, SAND, DARK, GOLD, TURQ, GREEN, SOIL } from './palette.ts';
export { STONE, SAND, DARK, GOLD, TURQ, GREEN, SOIL };

function gate(b: Builder, scene: Scene, z: number) {
  const solids = scene.solids;
  const wall = (x: number, zz: number, w: number, h: number, d: number) => {
    b.box(x, 0, zz, w, h, d, SAND);
    b.box(x, h, zz, w + 0.4, 0.4, d + 0.4, STONE);
    const along = w > d, len = along ? w : d;
    for (let o = -len / 2 + 0.8; o < len / 2; o += 1.8) {       // stepped crenellations
      const px = along ? x + o : x, pz = along ? zz : zz + o;
      b.box(px, h + 0.4, pz, 1.1, 0.4, 1.1, STONE);
      b.box(px, h + 0.8, pz, 0.6, 0.4, 0.6, STONE);
    }
    solids.push({ x, z: zz, hw: w / 2, hd: d / 2 });
  };
  for (const s of [-1, 1]) {
    wall(s * 9, z, 8, 12, 6);
    wall(s * 31, z, 36, 5, 2);
    scene.place('col11', s * 6.5, 0, z + 6); solids.push({ x: s * 6.5, z: z + 6, hw: 1.1, hd: 1.1 });
    // winged-bull inspired guardian: body, legs, head, layered wing
    const gx = s * 4.2, gz = z + 4.5;
    b.box(gx, 0, gz, 1.8, 0.5, 4, DARK);
    for (const k of [-1.4, -0.5, 0.6, 1.4]) b.box(gx, 0.5, gz + k, 0.5, 1.5, 0.45, STONE);
    b.box(gx, 1.9, gz, 1.2, 1.4, 3.6, STONE);
    b.box(gx, 2.8, gz + 1.9, 0.9, 1.6, 0.8, STONE);
    b.lathe(gx, 4.4, gz + 1.9, [[0.5, 0], [0.55, 0.6], [0, 0.65]], GOLD, 12);
    for (let i = 0; i < 6; i++) b.box(gx, 3.2 + i * 0.22, gz - 0.4 - i * 0.28, 1.35, 0.2, 2.2 - i * 0.2, i % 2 ? SAND : GOLD);
    solids.push({ x: gx, z: gz, hw: 0.9, hd: 2.3 });
  }
  b.box(0, 10, z, 12, 2, 6, STONE);                           // lintel
  b.box(0, 12, z, 27, 0.6, 7, GOLD);
}

export function buildScenery() {
  const scene = new Scene();
  scene.prop('col11', () => columnGeometry(11, 1), () => columnGeometry(11, 0), { far: 420 });
  scene.prop('col6', () => columnGeometry(6, 1), () => columnGeometry(6, 0), { far: 330 });
  for (let i = 0; i < 3; i++) scene.prop(`cyp${i}`, () => cypress(i + 1, 1), () => cypress(i + 1, 0), { far: 330 });
  for (let i = 0; i < 2; i++) scene.prop(`plane${i}`, () => planeTree(i + 1, 1), () => planeTree(i + 1, 0), { far: 330 });
  scene.prop('planeAut', () => planeTree(9, 1, true), () => planeTree(9, 0, true), { far: 330 });

  const g = scene.part('ground', { shadow: false, reflect: false });
  g.quad([-150, 0, 150], [150, 0, 150], [150, 0, -150], [-150, 0, -150], SAND);
  g.box(0, 0, 25, 6, 0.03, 190, STONE);                       // main path
  g.box(0, 0, 0, 68, 0.035, 5, STONE);
  for (const s of [-1, 1]) g.box(s * 3.2, 0, 25, 0.35, 0.08, 190, TURQ);
  gate(scene.part('gate'), scene, 86);
  buildPalace(scene);
  buildGarden(scene);
  buildMonument(scene);
  // tree-lined avenues around the member halls (the crossing avenue at z = 0 stays open)
  for (let z = -60; z <= 72; z += 12) for (const s of [-1, 1]) {
    if (z === 0) continue;
    const k = Math.abs(z / 12 + (s > 0 ? 1 : 0)) | 0;
    scene.place(k % 4 === 3 ? 'plane0' : `cyp${k % 3}`, s * 36, 0, z, k * 1.7, 0.95 + (k % 4) * 0.06);
    scene.solids.push({ x: s * 36, z, hw: 0.5, hd: 0.5 });
  }
  for (let z = -60; z <= 60; z += 24) for (const s of [-1, 1]) { scene.place('col6', s * 4.6, 0, z + 6); scene.solids.push({ x: s * 4.6, z: z + 6, hw: 1.1, hd: 1.1 }); }
  const m = scene.part('mountains', { shadow: false, reflect: false });
  for (let i = 0; i < 46; i++) {                              // mountain ring
    const a = (i / 46) * Math.PI * 2, r = 200 + (i * 37 % 23), h = 30 + (i * 53 % 41);
    m.lathe(Math.cos(a) * r, -2, Math.sin(a) * r, [[34, 0], [18, h * 0.55], [8, h * 0.8], [0, h]], i % 3 ? DARK : SOIL, 7, 0.15);
  }
  return scene.seal();
}

/** One memorial stele (arched, framed), drawn once and instanced per member. */
export function stele() {
  const b = new Builder();
  b.box(0, 0, 0, 1.5, 0.25, 0.6, DARK);
  b.box(0, 0.25, 0, 1.3, 1.25, 0.22, STONE);
  const arc = (i: number, r: number, z: number): V3 => [Math.cos(i / 12 * Math.PI) * r, 1.5 + Math.sin(i / 12 * Math.PI) * r * 0.55, z];
  for (let i = 0; i < 12; i++) {
    b.tri([0, 1.5, 0.11], arc(i, 0.65, 0.11), arc(i + 1, 0.65, 0.11), STONE);
    b.tri([0, 1.5, -0.11], arc(i + 1, 0.65, -0.11), arc(i, 0.65, -0.11), STONE);
    b.quad(arc(i, 0.65, 0.11), arc(i, 0.65, -0.11), arc(i + 1, 0.65, -0.11), arc(i + 1, 0.65, 0.11), GOLD);
  }
  for (const s of [-1, 1]) b.box(s * 0.65, 0.25, 0, 0.09, 1.25, 0.3, GOLD);
  b.lathe(0, 1.88, 0, [[0.05, 0], [0.11, 0.12], [0, 0.26]], TURQ, 8);
  return b.array();
}
export function emptySlot() { const b = new Builder(); b.box(0, 0, 0, 0.9, 0.12, 0.5, DARK); return b.array(); }

