// Central palace: raised terrace, grand stair, walkable columned hall (stage 4: carved bull columns, figure
// reliefs, mosaic floor, skylight with light shaft and reflecting pool, fire altars, winged discs, logo shrine).
import type { Scene } from './scene.ts';
import { FLOOR, STAIR_FOOT, STAIR_TOP } from './layout.ts';
import { starTile } from './garden.ts';
import { beam } from './monument.ts';
import { waterGrid } from './garden.ts';
import { columnGeometry } from './bull.ts';
import { procession, registerFigures } from './reliefs.ts';
import { wingedDisc, brazier } from './props.ts';
import { BLACK, DARK, GLOWG, GLOWT, GOLD, SAND, STONE, STONE2, STONE3, TURQ, WATER } from './palette.ts';

export { FLOOR, STAIR_FOOT, STAIR_TOP, heightAt } from './layout.ts';
/** Logo panels: centre x, bottom y, z, width (height follows the image's own ratio). */
export const LOGO_SITES = [{ x: 0, y: 4.9, z: -114, w: 6 }, { x: 0, y: 13.3, z: -90.9, w: 4.6 }];

export function buildPalace(scene: Scene) {
  registerFigures(scene);
  const b = scene.part('palace', { far: 380 }), solids = scene.solids;
  scene.prop('col8', () => columnGeometry(8.6, 1), () => columnGeometry(8.6, 0), { far: 380 });
  scene.prop('wdisc', wingedDisc, undefined, { far: 160 });
  scene.prop('brazier', brazier, brazier, { far: 200 });

  b.box(0, 0, -108, 60, FLOOR - 0.02, 48, DARK);
  b.box(0, FLOOR - 0.02, -108, 60, 0.02, 48, STONE);
  for (let i = 0; i < 10; i++) b.box(0, 0, STAIR_FOOT - i - 0.5, 16, (i + 1) * FLOOR / 10, 1, i % 2 ? STONE : SAND);
  b.box(0, 0, -72, 6, 0.03, 5, STONE);
  const rail = (x: number, z: number, hw: number, hd: number) => solids.push({ x, z, hw, hd, low: true });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) b.box(s * 8.5, 0, STAIR_FOOT - i - 0.5, 1, (i + 1) * 0.3 + 0.9, 1, SAND);
    b.box(s * 8.5, 0, STAIR_TOP + 0.5, 1.4, FLOOR + 1.4, 1.4, STONE3);
    // stair-wall procession: figures climb toward the entrance
    const from = s < 0 ? -29 : 10, to = s < 0 ? -10 : 29;
    procession(scene, b, { origin: [0, STAIR_TOP + 0.12], tangent: [1, 0], normal: [0, 1], t0: from, t1: to, y: 0.45, walk: c => (c < 0 ? 1 : -1) }, 7 + (s > 0 ? 3 : 0), 0.95);
    rail(s * 8.5, -79, 0.5, 5);
    rail(s * 19.25, STAIR_TOP, 10.75, 0.4);
    rail(s * 30, -108, 0.4, 24);
    b.box(s * 19.25, FLOOR, STAIR_TOP, 21.5, 0.8, 0.6, SAND); b.box(s * 19.25, FLOOR + 0.8, STAIR_TOP, 21.5, 0.1, 0.8, TURQ);
    for (let z = -128; z < -88; z += 4) b.box(s * 30, FLOOR, z, 0.6, 0.8, 1.6, STONE3);
    scene.place('brazier', s * 6, FLOOR, -81.5); scene.flames.push({ x: s * 6, y: FLOOR + 1.55, z: -81.5, scale: 1 });
    scene.lights.push({ x: s * 6, y: FLOOR + 2.0, z: -81.5, size: 3.0, col: [2.0, 1.0, 0.35] }); solids.push({ x: s * 6, z: -81.5, hw: 0.8, hd: 0.8, low: true });
  }
  rail(0, -132, 30, 0.4);

  const wall = (x: number, z: number, w: number, d: number) => {
    b.box(x, FLOOR, z, w, 12, d, SAND);
    b.box(x, FLOOR + 12, z, w + 0.5, 0.6, d + 0.5, TURQ);
    solids.push({ x, z, hw: w / 2, hd: d / 2 });
  };
  wall(-22, -111, 1.2, 38); wall(22, -111, 1.2, 38); wall(0, -130, 45.2, 1.2);
  for (const s of [-1, 1]) wall(s * 13.5, -92, 18.2, 1.2);
  b.box(0, FLOOR + 10, -92, 9, 2.6, 1.6, STONE);
  // wall dressing: wainscot, niches, gilded cornice
  for (const s of [-1, 1]) {
    b.box(s * 21.3, FLOOR, -111, 0.5, 1.0, 37, STONE2); b.box(s * 21.2, FLOOR + 1.0, -111, 0.5, 0.18, 37.4, GOLD);
    b.box(s * 21.3, FLOOR + 10.8, -111, 0.5, 0.9, 37, STONE3); b.box(s * 21.2, FLOOR + 11.7, -111, 0.5, 0.22, 37.4, GOLD);
    b.box(s * 21.2, FLOOR + 10.5, -111, 0.3, 0.24, 37.4, TURQ);
    for (let z = -127; z <= -95; z += 8) { b.box(s * 21.28, FLOOR + 7.6, z, 0.3, 2.6, 2.0, BLACK); b.box(s * 21.2, FLOOR + 7.6 + 2.6, z, 0.3, 0.16, 2.4, GOLD); }   // window niches
    procession(scene, b, { origin: [s * 21.4, -111], tangent: [0, -1], normal: [-s, 0], t0: -17, t1: 17, y: FLOOR + 1.35, walk: () => 1 }, 21 + s, 1.0);
  }
  b.box(0, FLOOR, -129.3, 44, 1.0, 0.5, STONE2); b.box(0, FLOOR + 10.7, -129.3, 44, 0.9, 0.5, STONE3); b.box(0, FLOOR + 11.6, -129.3, 44, 0.2, 0.6, GOLD);
  for (let x = -19; x <= 19; x += 6.3) { b.box(x, FLOOR + 3.0, -129.35, 2.2, 6.0, 0.3, [0.17, 0.14, 0.10]); b.box(x, FLOOR + 9.0, -129.35, 2.6, 0.2, 0.34, GOLD); }
  scene.place('wdisc', 0, FLOOR + 9.2, -129.2, 0, 1.5);
  for (const s of [-1, 1]) scene.place('wdisc', s * 10, FLOOR + 8.4, -91.2, 0, 1.2);      // above the entrance front

  // roof with a central skylight; gilded frame, light shaft, reflecting pool
  for (const s of [-1, 1]) {
    b.box(s * 14.5, 15.6, -111, 16, 0.5, 38, DARK);
    b.box(0, 15.6, s < 0 ? -124.5 : -97.5, 13, 0.5, 11, DARK);
  }
  for (const [x, z, w, d] of [[0, -119.2, 13.4, 0.5], [0, -102.8, 13.4, 0.5], [-6.7, -111, 0.5, 16.4], [6.7, -111, 0.5, 16.4]] as const) { b.box(x, 16.1, z, w, 0.35, d, GOLD); b.box(x, 15.55, z, w - 0.1, 0.1, d - 0.1, TURQ); }
  scene.beams.push({ key: 'sky', data: beam('sky', [0, 15.7, -111], [-5.2, FLOOR + 0.1, -116.9], 6.2, 6.2, 4), strength: 0.55, dusk: 0.05 });
  // two narrow reflecting pools either side of the carpet, under the skylight (the carpet corridor stays open)
  const pz0 = -108.6, pz1 = -103.6;
  for (const s of [-1, 1]) {
    const px0 = s < 0 ? -6.3 : 3.3, px1 = s < 0 ? -3.3 : 6.3, cx = (px0 + px1) / 2;
    for (const [x, z, w, d] of [[cx, pz0 - 0.2, 3.8, 0.4], [cx, pz1 + 0.2, 3.8, 0.4], [px0 - 0.2, -106.1, 0.4, 5.0], [px1 + 0.2, -106.1, 0.4, 5.0]] as const) { b.box(x, FLOOR, z, w, 0.35, d, STONE3); b.box(x, FLOOR + 0.35, z, w + 0.06, 0.05, d + 0.06, GOLD); }
    b.box(cx, FLOOR, -106.1, 3, 0.1, 5, TURQ);
    scene.water.push({ x0: px0, z0: pz0, x1: px1, z1: pz1, y: FLOOR + 0.24, data: waterGrid(px0, pz0, px1, pz1, FLOOR + 0.24, 0.8, WATER), tint: WATER, reflective: false });
    solids.push({ x: cx, z: -106.1, hw: 1.9, hd: 2.9, low: true });
  }

  // columns (instanced) — 16 in the hall, 4 on the porch
  for (const x of [-15, -8, 8, 15]) for (const z of [-99, -108, -117, -125]) { scene.place('col8', x, FLOOR, z); solids.push({ x, z, hw: 1.1, hd: 1.1 }); }
  for (const x of [-19, -12, 12, 19]) { scene.place('col8', x, FLOOR, -87.5); solids.push({ x, z: -87.5, hw: 1.1, hd: 1.1 }); }

  // mosaic floor and processional carpet
  b.box(0, FLOOR, -111, 7, 0.05, 36, TURQ); b.box(0, FLOOR + 0.05, -111, 5.6, 0.02, 36, SAND);
  for (let x = -19.5; x <= 19.5; x += 3) for (let z = -128.5; z <= -93.5; z += 3) {
    if (Math.abs(x) < 3.6) continue;
    const k = Math.round(x / 3 + z / 3);
    starTile(b, x, z, 2.8, FLOOR + 0.02, k % 2 ? TURQ : GOLD, k % 2 ? STONE3 : TURQ, STONE2);
  }
  for (let z = -127; z <= -95; z += 3.2) starTile(b, 0, z, 2.6, FLOOR + 0.08, GOLD, TURQ, STONE3);

  // brand shrine: stepped dais, stone-and-gold stand, black panel (the logo is drawn on it unmodified), light cone
  for (let i = 0; i < 3; i++) b.box(0, FLOOR + i * 0.2, -113.2, 11.6 - i * 1.4, 0.2, 5 - i * 0.8, i % 2 ? STONE3 : SAND);
  b.box(0, FLOOR + 0.6, -114.3, 7.4, 0.3, 1.4, DARK);
  b.box(0, FLOOR + 0.9, -114.3, 6.8, 7.4, 0.5, BLACK);
  for (const s of [-1, 1]) b.box(s * 3.55, FLOOR + 0.9, -114.3, 0.3, 7.6, 0.7, GOLD);
  b.box(0, FLOOR + 8.3, -114.3, 7.6, 0.4, 0.8, GOLD); b.box(0, FLOOR + 8.7, -114.3, 6.4, 0.3, 0.7, TURQ);
  for (const [x, y, w, h] of [[0, FLOOR + 1.0, 6.4, 0.07], [0, FLOOR + 8.2, 6.4, 0.07], [-3.2, FLOOR + 4.6, 0.07, 7.2], [3.2, FLOOR + 4.6, 0.07, 7.2]] as const) b.box(x, y, -114.0, w, h, 0.04, GLOWT);
  solids.push({ x: 0, z: -114.3, hw: 3.7, hd: 0.7 });
  for (const s of [-1, 1]) { b.turn(s * 4.6, FLOOR, -111.4, [[0.45, 0], [0.3, 0.3], [0.25, 0.5]], DARK, 10); b.sphere(s * 4.6, FLOOR + 0.55, -111.4, 0.26, 0.12, 0.26, GLOWG, { seg: 8, rings: 4 }); scene.lights.push({ x: s * 4.6, y: FLOOR + 0.8, z: -111.4, size: 1.4, col: GLOWG }); }
  scene.beams.push({ key: 'logoSpot', data: beam('spot', [0, FLOOR + 0.5, -109.6], [0, FLOOR + 5.5, -113.9], 0.2, 3.4, 6), strength: 0.45, dusk: 0.9 });
  b.box(0, 13, -91.2, 5.4, 5.4, 0.5, BLACK);
  b.box(0, 12.7, -91.0, 6.0, 0.3, 0.7, GOLD); b.box(0, 18.4, -91.0, 6.0, 0.3, 0.7, GOLD);
  for (const s of [-1, 1]) b.box(s * 2.85, 12.7, -91.0, 0.3, 5.9, 0.7, GOLD);
  scene.pois.push({ id: 'palace', kind: 'palace', x: 0, z: -100, r: 16, title: 'کاخ ستون‌دار', text: 'تالار ستون‌دار با سرستون‌های گاودوسر، کف موزاییک هشت‌پر و نورگیر سقف. نقش‌برجسته‌ها صف هدیه‌آورندگان را نشان می‌دهند و در انتهای تالار، نشان ناپیدا بر جایگاه سنگی و زرین قرار دارد.' });
}
