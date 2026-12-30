import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
const S = { mode: 'maintain', training: { p: 150, c: 350, f: 85 }, rest: { p: null, c: null, f: null }, bulkAdd: { p: 0, c: 50, f: 0 }, week: null };
const avg = (s, x) => { let t = 0; for (let i = 0; i < 7; i++) t += C.targets(s, C.dayType(s, C.shiftDay('2026-06-01', i)))[x]; return t / 7; };
test('old settings keep working', () => {
  assert.equal(C.weekOf(S).mode, 'same'); assert.deepEqual(C.targets(S, 'rest'), S.training);
  const old = { ...S, rest: { p: 150, c: 280, f: 85 } }; assert.equal(C.weekOf(old).mode, 'own'); assert.equal(C.dayType(old, '2026-06-02'), 'training'); assert.equal(C.targets(old, 'rest').c, 280);
});
test('an evened-out week averages to the targets, for any days and amount', () => {
  for (const c of [120, 350, 600]) for (const extra of [0, 35, 50, 300]) for (let n = 1; n < 7; n++) for (const mode of ['maintain', 'bulk']) {
    const s = { ...S, mode, training: { p: 150, c, f: 85 }, week: { mode: 'even', high: [1, 2, 3, 4, 5, 6, 0].slice(0, n), extra } }, goal = c + (mode === 'bulk' ? 50 : 0), hi = C.targets(s, 'training').c, lo = C.targets(s, 'rest').c;
    assert.ok(Math.abs(avg(s, 'c') - goal) <= .5, `${avg(s, 'c')} vs ${goal}`); assert.equal(avg(s, 'p'), 150); assert.ok(hi >= lo && lo >= goal * .75 - .5 && hi - goal <= extra + .5);
  }
});
test('picked weekdays are the high days', () => { const s = { ...S, week: { mode: 'even', high: [1, 3, 0], extra: 50 } }; assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(i => C.dayType(s, C.shiftDay('2026-06-01', i))), ['training', 'rest', 'training', 'rest', 'rest', 'rest', 'training']); });
test('switching the kind of week keeps the weekly average', () => {
  let s = { ...S }; for (const m of ['even', 'own', 'same', 'own', 'even', 'same']) { s = C.switchWeek(s, m); assert.equal(C.weekOf(s).mode, m); for (const x of C.MACROS) assert.ok(Math.abs(avg(s, x) - S.training[x]) <= 1.5, `${m} ${x} ${avg(s, x)}`); }
  assert.equal(C.weekOf(C.switchWeek({ ...S, training: S.rest }, 'own')).mode, 'own'); assert.equal(C.targets(C.switchWeek({ ...S, training: S.rest }, 'even'), 'rest'), null);
});
