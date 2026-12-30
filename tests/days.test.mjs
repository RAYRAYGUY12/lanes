import test from 'node:test'; import assert from 'node:assert/strict';
import { daysFrom, EXERCISES } from '../src/gym.js';
const main = n => EXERCISES.find(e => e.name === n)?.main || [], at = d => new Date(2026, 10, d, 17).getTime(); // 2 November 2026 is a Monday
const W = (d, name, ...ex) => ({ id: '' + d, name, start: at(d), items: ex.map(name => ({ name, sets: [{ w: 1, r: 5, done: true }] })) });
test('unnamed sessions become push, pull and legs, with their usual lifts, order and weekdays', () => {
  const ws = []; for (const d of [2, 9, 16, 23]) ws.push(W(d, 'Workout', 'Bench press', 'Overhead press', 'Triceps pushdown', ...(d === 23 ? ['Dip'] : [])), W(d + 1, 'Workout', 'Pull-up', 'Barbell row', 'Dumbbell curl'), W(d + 3, 'Workout', 'Barbell back squat', 'Romanian deadlift', 'Standing calf raise', 'Plank'));
  const got = daysFrom(ws, main); assert.deepEqual(got.map(x => [x.name, x.count, x.days]).sort(), [['Legs', 4, [4]], ['Pull', 4, [2]], ['Push', 4, [1]]]);
  assert.deepEqual(got.find(x => x.name === 'Push').exercises, ['Bench press', 'Overhead press', 'Triceps pushdown']); // one try at dips doesn't add them
});
test('named sessions keep their names, and mixed ones are upper or full body', () => {
  assert.deepEqual(daysFrom([W(2, 'Chest & Tris', 'Bench press'), W(9, 'chest & tris ', 'Bench press', 'Dip')], main).map(x => [x.name, x.count, x.exercises]), [['chest & tris', 2, ['Bench press', 'Dip']]]);
  assert.equal(daysFrom([W(2, 'Evening workout', 'Bench press', 'Barbell row')], main)[0].name, 'Upper body');
  assert.equal(daysFrom([W(2, 'Workout', 'Bench press', 'Barbell row', 'Barbell back squat')], main)[0].name, 'Full body');
});
test('nothing usable gives nothing, and no day is ever empty', () => {
  assert.deepEqual(daysFrom([], main), []); assert.deepEqual(daysFrom([W(2, 'Workout', 'Plank')], main), []);
  const odd = ['Dip', 'Bench press', 'Pec deck', 'Push-up', 'Cable fly'].map((x, i) => W(i + 1, 'Push', x)); assert.ok(daysFrom(odd, main).every(x => x.exercises.length));
});
