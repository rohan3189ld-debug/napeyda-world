import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { move } from '../src/world/collision.ts';
import { buildScenery } from '../src/world/models.ts';
import { Builder } from '../src/world/geometry.ts';
import { heightAt, BRIDGES, MON, GARDEN, BRIDGE_PEAK } from '../src/world/layout.ts';
import { scale } from '../src/world/math.ts';
import { figure, FIGURE_KINDS } from '../src/world/figures.ts';
import { columnGeometry, bull } from '../src/world/bull.ts';
import { cypress, planeTree, blossomTree } from '../src/world/flora.ts';
import { traveller } from '../src/world/character.ts';

const scene = buildScenery();
const reach = (a: [number, number], b: [number, number], lim = 150) => {   // grid flood-fill with the real collision code
  const seen = new Set<string>(), q: [number, number][] = [[Math.round(a[0]), Math.round(a[1])]];
  const key = (x: number, z: number) => `${x},${z}`;
  seen.add(key(q[0][0], q[0][1]));
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i];
    if (Math.hypot(x - b[0], z - b[1]) < 1.01) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (seen.has(k) || Math.abs(nx) > lim || Math.abs(nz) > lim) continue;
      const [mx, mz] = move(x, z, dx, dz, scene.solids);
      if (Math.hypot(mx - nx, mz - nz) < 0.05) { seen.add(k); q.push([nx, nz]); }
    }
  }
  return false;
};
const walk = (x: number, z: number, dx: number, dz: number, steps = 40) => {
  for (let i = 0; i < steps; i++) [x, z] = move(x, z, dx / steps, dz / steps, scene.solids);
  return [x, z];
};

test('mirrored stamps keep outward-facing normals (relief figures facing left)', () => {
  const b = new Builder(); b.sphere(2, 1, 0, 0.5, 0.5, 0.5, [1, 1, 1], { seg: 8, rings: 5 });
  const m = new Builder(); m.stamp(b.array(), scale(-1, 1, 1));
  let bad = 0; const d = m.data;
  for (let i = 0; i < d.length; i += 9) if ((d[i] + 2) * d[i + 3] + (d[i + 1] - 1) * d[i + 4] + d[i + 2] * d[i + 5] < -1e-6) bad++;
  assert.equal(bad, 0);
});

test('procedural art is finite, detailed and within budget', () => {
  const tris = (a: ArrayLike<number>) => a.length / 27;
  for (const a of [columnGeometry(8.6, 1), columnGeometry(8.6, 0), bull(1).array(), cypress(1), planeTree(1), blossomTree(1), ...FIGURE_KINDS.map(figure), ...Object.values(traveller())])
    assert.ok(Array.from(a).every(Number.isFinite));
  assert.ok(tris(bull(1).array()) > 1200, 'bull is a real modelled animal, not cubes');
  assert.ok(tris(columnGeometry(8.6, 1)) < 8000 && tris(columnGeometry(8.6, 0)) < 2000, 'column hi/lo budgets');
  assert.ok(tris(columnGeometry(8.6, 0)) * 3 < tris(columnGeometry(8.6, 1)) * 1.05, 'LOD is meaningfully cheaper');
  for (const k of FIGURE_KINDS) assert.ok(tris(figure(k)) > 1500, `${k} figure has head, hair, beard, garments, limbs, objects`);
  assert.ok(tris(cypress(1)) > 5 * tris(cypress(1, 0)), 'tree LOD');
  const total = scene.parts.reduce((a, p) => a + tris(p.data), 0) + scene.props.reduce((a, p) => a + tris(p.hi) * p.inst.length / 5, 0);
  assert.ok(total < 2_500_000, `whole world is ${Math.round(total / 1000)}k triangles before culling`);
});

test('scene content: garden, monument, water, lights, cards', () => {
  assert.ok(scene.water.length >= 6 && scene.jets.length >= 20 && scene.flames.length >= 6 && scene.beams.length >= 6);
  const ids = scene.pois.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['monument', 'palace', 'pool', 'bridge', 'statue', 'cypress', 'pavilion', 'flag', 'lamp']) assert.ok(ids.includes(id), id);
  assert.ok(scene.pois.find(p => p.id === 'monument')!.auto);
  const keys = new Set(scene.props.map(p => p.key));
  for (const k of ['cyp0', 'plane0', 'blossomP', 'bed0', 'bench', 'lamp', 'flag', 'pole', 'wbull', 'monCol', 'col8', 'fig_courtier_r', 'fig_shepherd_l']) assert.ok(keys.has(k), k);
});

test('walkable: palace stays enterable; columns and pool block; garden gate and bridges work', () => {
  assert.ok(walk(0, -68, 0, -38)[1] < -105, 'palace entrance still open');
  assert.ok(walk(-8, -94, 0, -16)[1] > -98, 'hall column blocks');
  assert.ok(reach([40, 3.6], [112, 3.6]), 'garden gate to the pavilion forecourt');
  assert.ok(reach([84, 12], [100, -12]) && reach([100, -12], [84, -12]) && reach([84, -12], [84, 12]), 'a continuous walkway circles the pool');
  const stuck = walk(92 - 7, 0, 3, 0); assert.ok(stuck[0] < 92 - 6.9 && Math.abs(stuck[1]) < 0.5 || stuck[0] < 92 - 6.5, 'the pool itself is not walkable');
  assert.ok(walk(45, 30, 20, 0)[0] < 52, 'garden wall blocks away from the gates');
  assert.ok(walk(70, -8, 0, 16)[1] > 6, 'bridge crosses the channel');
  assert.ok(walk(75.5, -8, 0, 16)[1] < -0.5, 'channel blocks where there is no bridge');
  assert.ok(walk(92, -14, 0, 3)[1] > -14.2 && walk(92, -14, 0, 3)[1] < 0, 'cannot wade into the north-south channel centre');
  assert.ok(BRIDGES.every(b => Math.abs(heightAt(b.x, b.z) - BRIDGE_PEAK) < 1e-9));
  assert.equal(heightAt(GARDEN.x + 30, GARDEN.z + 30), 0);
});

test('monument: stair is walkable, landing is a platform, tower and edges block', () => {
  assert.equal(heightAt(MON.x + MON.a, 0), MON.tier);
  assert.ok(Math.abs(heightAt(MON.x + MON.a + MON.stairLen / 2, 0) - MON.tier / 2) < 1e-9);
  assert.equal(heightAt(MON.x + MON.a + MON.stairLen + 1, 0), 0);
  assert.ok(walk(MON.x + 22, 0, -12, 0)[0] < MON.x + 14, 'climbs the stair onto the landing');
  assert.ok(walk(MON.x + 22, 0, -30, 0)[0] > MON.x + 8.5, 'tier two is solid');
  assert.ok(walk(MON.x + 22, 12, -10, 0)[0] > MON.x + 14, 'landing edge walls block off the stair');
  assert.ok(Math.hypot(...walk(-40, 0, -12, 0).map((v, i) => v - [-40, 0][i])) > 11, 'avenue to the monument is open');
});

test('logo asset is untouched and referenced from the original path', () => {
  const sha = createHash('sha256').update(readFileSync('public/brand/napida-logo.png')).digest('hex');
  assert.equal(sha, 'a6ba1b941c2283ff4158245e807507c91f8c2a400df1239b7951b4b29a234005');
  const src = readFileSync('src/world/engine.ts', 'utf8');
  assert.ok(src.includes('brand/napida-logo.png') && src.includes('image.naturalHeight / image.naturalWidth'), 'drawn at its own aspect ratio');
});

test('typography: Vazirmatn 400/700/800, Nastaliq, Cinzel, Manrope are declared; Nastaliq is not UI body text', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  for (const w of ['400', '700', '800']) assert.match(css, new RegExp(`font-family: Vazirmatn; font-weight: ${w}`));
  for (const f of ['Nastaliq', 'Cinzel', 'Manrope']) assert.match(css, new RegExp(`font-family: ${f};`));
  assert.ok(!/body[^}]*Nastaliq/.test(css) && !/\.poi[^}]*Nastaliq/.test(css));
  assert.match(css, /html\[dir|dir/);
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /dir="rtl"/);
});
