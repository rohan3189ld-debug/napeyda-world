// Test inputs below are throwaway placeholders; they are never shipped as members.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMembers } from '../src/members/validate.ts';
import { CAPACITY, slotForId } from '../src/members/layout.ts';
import { searchMembers } from '../src/members/search.ts';

const row = (id: number, name = 'آزمایشی', username = `@test_${id}`) => ({ id, name, username });

test('1000 ids get 1000 distinct slots', () => {
  const keys = new Set<string>(), points = new Set<string>();
  for (let id = 1; id <= CAPACITY; id++) {
    const s = slotForId(id);
    keys.add([s.hall, s.section, s.row, s.col].join());
    points.add([s.x.toFixed(2), s.z.toFixed(2)].join());
  }
  assert.equal(keys.size, 1000); assert.equal(points.size, 1000);
});
test('removing a member does not move others', () => {
  const all = parseMembers([row(1), row(2), row(3)]).members;
  const less = parseMembers([row(1), row(3)]).members;
  assert.deepEqual(slotForId(all[2].id), slotForId(less[1].id));
});
test('bad rows are rejected', () => {
  const r = parseMembers([row(0), row(1001), row(5), row(5), row(6, ''), row(7, 'x', 'bad name'), row(8), row(9, 'y', '@TEST_8')]);
  assert.deepEqual(r.members.map(m => m.id), [8]);
  assert.equal(r.errors.length, 7);
  assert.equal(parseMembers({}).errors.length, 1);
});
test('search handles Arabic letters, ZWNJ, Persian digits and @', () => {
  const m = parseMembers([row(12, 'کیان می‌نمونه', 'Sample.User')]).members;
  for (const q of ['كيان', 'مینمونه', '@sample.user', '۱۲', '12']) assert.equal(searchMembers(m, q).length, 1, q);
  assert.equal(searchMembers(m, '   ').length, 0);
});
