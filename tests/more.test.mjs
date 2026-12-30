import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
import * as G from '../src/gym.js';
const T = '2026-06-30', set = { mode: 'maintain', training: { p: 150, c: 400, f: 90 }, rest: {}, bulkAdd: { p: 0, c: 50, f: 0 } };
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const food = k => ({ per100: { k, p: 0, c: 0, f: 0 } });
/** A simulated person with a known true burn, scale noise and uneven eating. */
function person({ burn, eat, noise = 0.35, every = 1, swing = 250, partial = 0 }) {
  const days = {}, weights = {}; let kg = 70;
  for (let i = 27; i >= 0; i--) { const k = C.shiftDay(T, -i), e = eat + gauss() * swing; if (!(i % every)) weights[k] = kg + gauss() * noise; kg += (e - burn) / 7700; days[k] = { type: 'training', entries: [{ food: food(partial && i % partial === 1 ? e * .3 : e), grams: 100 }] }; }
  return { days, weights };
}
test('learned burn is unbiased and close across 300 simulated people', () => {
  const errs = []; for (let i = 0; i < 300; i++) { const burn = 2200 + rnd() * 1600, p = person({ burn, eat: burn + (rnd() - .4) * 600 }), r = C.fuelCheck(p.days, p.weights, set, T); if (r.burn) errs.push(r.burn - burn); }
  const mean = errs.reduce((a, b) => a + b) / errs.length, sorted = errs.map(Math.abs).sort((a, b) => a - b);
  assert.ok(errs.length > 270, 'answers: ' + errs.length); assert.ok(Math.abs(mean) < 40, 'bias ' + mean); assert.ok(sorted[errs.length * .9 | 0] < 250, 'p90 ' + sorted[errs.length * .9 | 0]);
  console.log(`burn error: typical ${sorted[errs.length >> 1].toFixed(0)}, 9 in 10 within ${sorted[errs.length * .9 | 0].toFixed(0)}, bias ${mean.toFixed(0)} kcal`);
});
test('half-logged days do not shrink the estimate', () => {
  const p = person({ burn: 3000, eat: 3000, noise: .1, partial: 7 }), r = C.fuelCheck(p.days, p.weights, set, T); assert.ok(Math.abs(r.burn - 3000) < 250, r.burn);
});
test('stays quiet without enough data or with a jumpy scale', () => {
  assert.equal(C.fuelCheck({}, {}, set, T).status, 'learning');
  const p = person({ burn: 3000, eat: 3000 }); assert.equal(C.fuelCheck(p.days, Object.fromEntries(Object.entries(p.weights).slice(-5)), set, T).status, 'learning');
  const q = person({ burn: 3000, eat: 3000, noise: 3 }); assert.equal(C.fuelCheck(q.days, q.weights, set, T).noisy, true);
});
test('only ever suggests more food', () => {
  for (let i = 0; i < 300; i++) { const p = person({ burn: 2000 + rnd() * 1800, eat: 1800 + rnd() * 2500 }), r = C.fuelCheck(p.days, p.weights, set, T); assert.ok(r.carbs === undefined || (r.carbs > 0 && r.carbs <= 100), JSON.stringify(r)); }
  const gain = person({ burn: 2500, eat: 3600, noise: .1 }); assert.equal(C.fuelCheck(gain.days, gain.weights, set, T).status, 'enough');
  const low = person({ burn: 3600, eat: 2800, noise: .1 }), r = C.fuelCheck(low.days, low.weights, set, T); assert.equal(r.status, 'raise'); assert.ok(r.losingFast);
  const miss = person({ burn: 2700, eat: 2300, noise: .1 }); assert.equal(C.fuelCheck(miss.days, miss.weights, set, T).status, 'under');
});
test('chart buckets average logged days only', () => {
  const d = { '2026-06-01': { entries: [{ food: food(100), grams: 100 }] }, '2026-06-03': { entries: [{ food: food(300), grams: 100 }] } };
  const b = C.buckets(d, '2026-06-01', '2026-06-10', 7); assert.equal(b.length, 2); assert.equal(b[0].k, 200); assert.equal(b[0].n, 2); assert.equal(b[1].to, '2026-06-10');
});
const W = (id, start, ...sets) => ({ id, start, day: T, name: 'x', items: [{ name: 'Bench press', sets: sets.map(([w, r, done = true]) => ({ w, r, done })) }] });
test('gym: records, volume, unfinished sets ignored', () => {
  const a = W('a', 1, [60, 5], [60, 5]), b = W('b', 2, [62.5, 5], [100, 5, false]), all = [a, b];
  assert.deepEqual(G.records(a, all), []); assert.equal(G.volume(b.items[0]), 312.5);
  assert.deepEqual(G.records(b, all).map(r => [r.type, r.value]), [['weight', 62.5]]);
  const p = W('p', 1, [0, 8]), q = W('q', 2, [0, 10]); assert.deepEqual(G.records(q, [p, q]).map(r => r.type), ['reps']);
});
test('gym: every exercise uses known muscles, names are unique', () => {
  for (const e of G.EXERCISES) for (const m of [...e.main, ...e.also]) assert.ok(G.MUSCLES[m], e.name + ': ' + m);
  assert.equal(new Set(G.EXERCISES.map(e => e.name)).size, G.EXERCISES.length);
  assert.deepEqual(G.worked(W('a', 1, [60, 5]).items, n => G.EXERCISES.find(e => e.name === n)), { triceps: 1, delts: 1, chest: 2 });
});
test('mascot tiers: earned by hitting targets, one free miss, over is fine, macros are separate', () => {
  const run = (list, today = list.length - 1) => { const days = {}; list.forEach((v, i) => { if (v != null) days[C.shiftDay(T, i - today)] = { type: 'training', target: { p: 100, c: 100, f: 100 }, entries: [{ grams: 100, food: { per100: { k: 0, p: v, c: 200, f: 10 } } }] }; }); return C.progress(days, { ...set, training: { p: 100, c: 100, f: 100 } }, T); };
  const hit = n => Array(n).fill(95);
  assert.equal(run(hit(3)).p.tier, 1); assert.equal(run(hit(2)).p.tier, 0); assert.equal(run(hit(60)).p.points, 30); assert.equal(run(hit(30)).p.tier, 4);
  assert.equal(run(hit(7)).c.tier, 2, 'twice the target still counts'); assert.equal(run(hit(7)).f.tier, 0);
  assert.equal(run([...hit(7), 50, 95]).p.points, 8, 'one miss is free'); assert.equal(run([...hit(7), 50, null, 50, 95]).p.points, 4, 'then 2 points each, unlogged days too');
  assert.equal(run([...hit(7), 20]).p.points, 7, 'today is not a miss yet'); assert.equal(run([95, 50, 50, 50, 50, 50]).p.points, 0);
  assert.equal(C.progress({}, set, T).p.tier, 0);
});
test('quotes: one you just saw rarely comes back, but it can', async () => {
  const { nextQuote, QUOTES } = await import('../src/quotes.js'), n = QUOTES.length, shown = new Set(); let seen = [0], last = [], soon = 0; const N = 40000;
  for (let i = 0; i < N; i++) { const q = nextQuote(seen); assert.ok(q >= 0 && q < n); assert.notEqual(q, seen[0]); if (last.includes(q)) soon++; last = [q, ...last].slice(0, 5); seen = [q, ...seen.filter(x => x !== q)]; shown.add(q); }
  assert.equal(shown.size, n); assert.ok(soon > 0 && soon / N < .02, `${soon / N}`); console.log('back within 5 clicks:', (soon / N * 100).toFixed(2) + '%');
});
