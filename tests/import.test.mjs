import test from 'node:test';
import assert from 'node:assert/strict';
import { readExport, convert } from '../src/gymimport.js';
import { LB, checkWorkouts, EXERCISES, MUSCLES } from '../src/gym.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const STRONG = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n';

test('Strong: groups sets, asks for the unit, keeps local time', () => {
  const got = readExport('\uFEFF' + STRONG.replace(/\n/, '\r\n') + '2020-09-15 11:22:57,"Chest, Tris",1h 43m,"Bench Press (Barbell)",1,45.0,5,0,0,"two\nlines ""quoted""","",\r\n2020-09-15 11:22:57,"Chest, Tris",1h 43m,"Bench Press (Barbell)",W,135.0,5,0,0,,,\n2020-09-15 11:22:57,"Chest, Tris",1h 43m,"Bench Press (Barbell)",Rest Timer,0,0,0,90,,,\n2020-09-15 11:22:57,"Chest, Tris",1h 43m,Running,1,0,0,5000,1800,,,\n2020-09-17 09:00:00,Pull,55m,Pull Up,1,,8,0,0,,,\nnot-a-date,X,1h,Squat,1,80,5,0,0,,,\n2020-09-17 09:00:00,Pull,55m,Curl,1,Infinity,5,0,0,,,\n');
  assert.deepEqual([got.app, got.asks, got.sessions.length, got.timed, got.bad], ['Strong', true, 2, 1, 2]);
  const { workouts: [a, b] } = convert(got, 'lb'); assert.ok(checkWorkouts([a, b]));
  assert.equal(a.name, 'Chest, Tris'); assert.equal(a.start, new Date(2020, 8, 15, 11, 22, 57).getTime()); assert.equal(a.day, '2020-09-15'); assert.equal(a.end - a.start, 103 * 60000);
  assert.equal(a.items.length, 1); assert.equal(a.items[0].name, 'Bench press'); near(a.items[0].sets[1].w, 135 * LB);
  assert.deepEqual(b.items, [{ name: 'Pull-up', sets: [{ w: 0, r: 8, done: true }] }]);
  near(convert(got, 'kg').workouts[0].items[0].sets[1].w, 135);
  assert.deepEqual(convert(got, 'lb').workouts.map(w => w.id), convert(got, 'kg').workouts.map(w => w.id)); // so a second import finds the first
});
test('Strong: semicolons, decimal commas and a unit column', () => {
  const got = readExport('Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps\n2024-01-15 10:00:00;Push;Bench Press (Barbell);1;82,5;kg;5\n');
  assert.equal(got.asks, false); near(convert(got, 'lb').workouts[0].items[0].sets[0].w, 82.5);
});
test('Hevy: reads its dates and whichever weight column is filled', () => {
  const head = '"title","start_time","end_time","exercise_title","set_index","set_type","weight_kg","weight_lbs","reps","distance_km","duration_seconds"\n';
  const got = readExport(head + '"Chest","30 Jun 2025, 19:56","30 Jun 2025, 20:58","Incline Bench Press (Dumbbell)",0,"normal",48,,13,,\n"Chest","30 Jun 2025, 19:56","30 Jun 2025, 20:58","Squat (Barbell)",0,"normal",0,225,5,,\n');
  const [w] = convert(got, 'kg').workouts; assert.equal(got.app, 'Hevy'); assert.equal(got.asks, false); assert.equal(w.start, new Date(2025, 5, 30, 19, 56).getTime()); assert.equal(w.end - w.start, 62 * 60000);
  assert.deepEqual(w.items.map(i => i.name), ['Incline dumbbell press', 'Barbell back squat']); near(w.items[0].sets[0].w, 48); near(w.items[1].sets[0].w, 225 * LB);
});
test('Iron is always kg, FitNotes says its unit and gives only a date', () => {
  const iron = readExport(JSON.stringify([{ start: '2019-10-22T16:30:40Z', end: '2019-10-22T17:30:19Z', exercises: [{ exerciseName: 'Bench Press: Barbell', sets: [{ weight: 68, repetitions: 12 }] }] }, { exercises: [{ exerciseName: 'Plank', sets: [{ weight: 0, repetitions: 1 }] }] }]));
  assert.deepEqual([iron.app, iron.asks, iron.bad], ['Iron', false, 1]); assert.equal(iron.sessions[0].start, Date.UTC(2019, 9, 22, 16, 30, 40)); near(convert(iron, 'lb').workouts[0].items[0].sets[0].w, 68);
  const fit = readExport('Date,Exercise,Category,Weight (lbs),Reps,Distance,Distance Unit,Time\n2024-01-15,Deadlift,Back,315,5,,,\n2024-01-15,Rowing Machine,Cardio,,,2000,m,0:08:00\n');
  assert.deepEqual([fit.app, fit.asks, fit.timed], ['FitNotes', false, 1]); const [w] = convert(fit, 'kg').workouts; assert.equal(w.day, '2024-01-15'); near(w.items[0].sets[0].w, 315 * LB);
});
test('different lifts never share a history', () => {
  const got = names => { const g = readExport(STRONG + names.map(n => `2024-01-15 10:00:00,A,1h,${n},1,50,5,0,0,,,`).join('\n')); return convert(g, 'lb', [{ name: 'Belt Squat', main: ['quads'], also: [] }]); };
  const r = got(['Bench Press (Smith Machine)', 'Bench Press (Barbell)', 'Belt squats', 'Zercher Thing', 'Seated Row (Machine)', 'Bicep Curl (Dumbbell)', 'Bicep Curl (Cable)']);
  assert.deepEqual(r.workouts[0].items.map(i => i.name), ['Bench Press (Smith Machine)', 'Bench press', 'Belt Squat', 'Zercher Thing', 'Seated Row (Machine)', 'Dumbbell curl', 'Bicep Curl (Cable)']);
  assert.deepEqual(r.exercises.map(e => [e.name, e.main[0]]), [['Bench Press (Smith Machine)', 'chest'], ['Zercher Thing', undefined], ['Seated Row (Machine)', 'lats'], ['Bicep Curl (Cable)', 'biceps']]);
  for (const e of EXERCISES) assert.deepEqual(got([e.name]).workouts[0].items.map(i => i.name), [e.name]);
  assert.ok(r.exercises.every(e => e.main.every(m => MUSCLES[m])));
});
test('other files are refused with a reason', () => {
  assert.throws(() => readExport('{"days":{}}'), /backup/); assert.throws(() => readExport('a,b\n1,2'), /columns/); assert.throws(() => readExport(''), /columns/); assert.throws(() => readExport('[{"exe'), /damaged/); assert.throws(() => readExport(STRONG), /no finished sets/);
});
test('estimated max and sessions per week', async () => {
  const { oneRep, weekly } = await import('../src/gym.js'), it = (...sets) => ({ sets: sets.map(([w, r, done = true]) => ({ w, r, done })) });
  near(oneRep(it([100, 1])), 100); near(oneRep(it([100, 5], [140, 5, false])), 112.5); near(oneRep(it([50, 30])), oneRep(it([50, 12]))); assert.equal(oneRep(it([0, 8])), 0);
  const w = weekly(['2026-12-28', '2026-12-30', '2026-12-27', '2026-11-08', '2026-11-09'].map(day => ({ day })), '2026-12-30'); assert.equal(w.length, 8); assert.deepEqual(w.at(-1), { from: '2026-12-28', count: 2 }); assert.equal(w[6].count, 1); assert.deepEqual(w[0], { from: '2026-11-09', count: 1 });
});
