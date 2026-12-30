import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/ranks.js'; import { EXERCISES, MUSCLES } from '../src/gym.js';
const find = n => EXERCISES.find(e => e.name === n), now = Date.now(), W = (name, w, r, ago = 1, done = true) => ({ start: now - ago * 864e5, items: [{ name, sets: [{ w, r, done }] }] });
const rank = (ws, p = { age: 15, sex: 'M' }, bw = 70) => R.rankMuscles(ws, find, p, bw, now);
test('every rated lift exists, and its four bars always climb', () => {
  for (const e of EXERCISES.filter(e => R.counts(e.name))) for (let age = 13; age < 80; age++) for (const sex of ['M', 'F', '']) for (const bw of [45, 70, 110]) { const b = R.bars(e.name, { age, sex }, bw); assert.ok(b.every((x, i) => x > (b[i - 1] || 0)), e.name + age + sex); }
  assert.equal(EXERCISES.filter(e => R.counts(e.name)).length, 31);
  const none = Object.keys(MUSCLES).filter(m => !EXERCISES.some(e => R.counts(e.name) && e.main.includes(m))); assert.deepEqual(none, ['abs', 'obliques']);
});
test('ranks follow the real table: a 15-year-old boy at 70 kg', () => {
  for (const [kg, want] of [[59, 0], [60.1, 1], [77.1, 2], [93.1, 3], [110.1, 4]]) assert.equal(rank([W('Bench press', kg, 1)]).chest[0].rank, want, kg);
  assert.equal(rank([W('Bench press', 80, 1)], { age: 25, sex: 'M' }).chest[0].rank, 0); // same lift, older crowd
  assert.ok(rank([W('Bench press', 60.1, 1)], { age: 15, sex: 'F' }).chest[0].rank > 1);
});
test('only finished sets from the past year count, and the best lift sets the rank', () => {
  assert.deepEqual(rank([W('Bench press', 100, 5, 1, false), W('Bench press', 100, 5, 400), W('Bench press', 100, 0)]), {});
  const c = rank([W('Bench press', 60, 1), W('Incline bench press', 90, 1), W('Bench press', 50, 1)]).chest; assert.deepEqual(c.map(x => x.name), ['Incline bench press', 'Bench press']); assert.equal(c[1].max, 60);
});
test('no age, a broken profile or no body weight means no ranks, not a crash', () => {
  for (const p of [undefined, null, {}, { age: '15' }, { age: 12 }, { age: 99 }, { age: 15.5 }]) assert.deepEqual(rank([W('Deadlift', 100, 5)], p === undefined ? null : p), {});
  assert.deepEqual(rank([W('Deadlift', 100, 5)], { age: 15 }, null), {});
});
test('doing the suggested goal really does reach the next rank', () => {
  for (const name of ['Bench press', 'Pull-up', 'Dip', 'Hammer curl', 'Standing calf raise']) for (const bw of [50, 70, 100]) for (const b of R.bars(name, { age: 15, sex: 'M' }, bw)) {
    const g = R.goal(name, b, bw); assert.ok(g.r >= 1 && g.r <= 12); const got = rank([W(name, g.w + .01, g.r)], { age: 15, sex: 'M' }, bw)[find(name).main[0]][0]; assert.ok(got.max >= b, `${name} ${bw}`);
  }
});
