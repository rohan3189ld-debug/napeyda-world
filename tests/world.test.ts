import { test } from 'node:test';
import assert from 'node:assert/strict';
import { move } from '../src/world/collision.ts';
import { buildScenery } from '../src/world/models.ts';
import { FLOOR, heightAt } from '../src/world/palace.ts';

test('walls block even large steps, and sliding works', () => {
  const wall = [{ x: 0, z: 0, hw: 5, hd: 0.5 }];
  assert.ok(move(0, 3, 0, -10, wall)[1] > 0.89);
  assert.ok(move(0, 1, 1, -1, wall)[0] > 0.9);
});
test('the gate is walkable and its towers are solid', () => {
  const { solids, mesh } = buildScenery();
  assert.ok(move(0, 110, 0, -50, solids)[1] < 61);
  assert.ok(move(9, 110, 0, -50, solids)[1] > 88);
  assert.ok(mesh.every(Number.isFinite));
});

test('stairs lead into the palace; terrace edges block', () => {
  const { solids } = buildScenery();
  assert.ok(move(0, -68, 0, -38, solids)[1] < -105, 'walks up and through the entrance');
  assert.ok(move(20, -68, 0, -38, solids)[1] > -84, 'cannot walk through the terrace face');
  assert.ok(move(0, -105, -40, 0, solids)[0] > -22, 'hall wall');
  assert.equal(heightAt(0, -74), 0); assert.equal(heightAt(0, -84), FLOOR); assert.equal(heightAt(0, -79), FLOOR / 2);
});
