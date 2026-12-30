import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMMON } from '../src/common.js';
import * as C from '../src/core.js';
const rows = JSON.parse(readFileSync(new URL('../static/foods.json', import.meta.url)));
const usda = rows.map(C.usdaFood);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

test('totals match hand math and never round early', () => {
  const egg = usda.find(f => f.id === 'usda:171287'), rice = usda.find(f => f.id === 'usda:168878');
  const t = C.total([{ food: egg, grams: 150 }, { food: rice, grams: 237 }]);
  near(t.p, 12.56 * 1.5 + 2.69 * 2.37); near(t.c, 0.72 * 1.5 + 28.17 * 2.37);
  near(t.f, 9.51 * 1.5 + 0.28 * 2.37); near(t.k, 143 * 1.5 + 130 * 2.37);
  const tiny = { food: { per100: { k: 1, p: 0.4, c: 0, f: 0 } }, grams: 100 };
  near(C.total(Array(10).fill(tiny)).p, 4);
});
test('day keys are local and survive month, year and DST edges', () => {
  assert.equal(C.dayKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
  assert.equal(C.shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(C.shiftDay('2028-03-01', -1), '2028-02-29');
  assert.equal(C.shiftDay('2026-03-08', 1), '2026-03-09');
});
test('number input', () => {
  assert.equal(C.num('1,5'), 1.5); assert.equal(C.num('.5'), .5); assert.equal(C.num('0'), 0);
  for (const bad of ['', '-3', 'abc', '1e9', '99999', null]) assert.equal(C.num(bad), null);
});
test('targets: maintain, bulk, rest day, unset', () => {
  const s = { mode: 'maintain', training: { p: 150, c: 400, f: 90 }, rest: { p: 150, c: 320, f: 90 }, bulkAdd: { p: 0, c: 50, f: 0 } };
  assert.deepEqual(C.targets(s, 'training'), { p: 150, c: 400, f: 90 });
  assert.deepEqual(C.targets({ ...s, mode: 'bulk' }, 'rest'), { p: 150, c: 370, f: 90 });
  assert.deepEqual(C.targets({ ...s, rest: { p: null, c: null, f: null } }, 'rest'), s.training);
  assert.equal(C.targets({ ...s, training: { p: 1, c: null, f: 2 } }, 'training'), null);
  assert.ok(C.targetIsLow({ p: 100, c: 100, f: 40 })); assert.ok(!C.targetIsLow(s.training));
});
test('bad data is flagged, real foods mostly are not', () => {
  assert.ok(C.looksWrong({ k: 100, p: 30, c: 60, f: 20 }));
  assert.ok(C.looksWrong({ k: 400, p: 60, c: 60, f: 10 }));
  const rate = usda.filter(f => C.looksWrong(f.per100)).length / usda.length;
  assert.ok(rate < 0.03, 'false alarm rate ' + rate);
});
test('Open Food Facts: gaps stay unknown, kJ converts, serving kept', () => {
  const f = C.offFood('1', { product_name: 'Bar', brands: 'X, Y', serving_quantity: '40', serving_size: '40 g', nutriments: { proteins_100g: 20, carbohydrates_100g: '50', energy_100g: 418.4 } });
  assert.equal(f.per100.f, null); near(f.per100.k, 100); assert.equal(f.name, 'Bar, X'); assert.deepEqual(f.portions, [['1 serving (40 g)', 40]]);
});
test('barcode check digits', () => {
  assert.ok(C.validBarcode('3017620422003')); assert.ok(C.validBarcode('036000291452'));
  assert.ok(!C.validBarcode('3017620422004')); assert.ok(!C.validBarcode('12'));
});
test('backup: good passes, damaged throws', () => {
  const food = { id: 'x', name: 'x', per100: { k: 1, p: 1, c: 1, f: 1 }, portions: [] };
  const b = { app: 'lanes', version: 1, settings: {}, foods: { x: food }, meals: [], days: { '2026-01-01': { entries: [{ food, grams: 5 }] } } };
  C.checkBackup(b);
  for (const bad of [{}, null, { ...b, app: 'other' }, { ...b, days: { '2026-01-01': { entries: [{ food, grams: 'x' }] } } }]) assert.throws(() => C.checkBackup(bad));
});
test('everyday searches put the right food near the top, fast', () => {
  const want = { 'chicken breast': 'Chicken breast, cooked', 'white rice': 'White rice, cooked', eggs: 'Egg, whole, raw', banana: 'Banana', 'greek yogurt': 'Greek yogurt, plain, nonfat',
    'ground beef': 'Ground beef 80/20, cooked', salmon: 'Salmon, cooked', 'peanut butter': 'Peanut butter, smooth', broccoli: 'Broccoli, raw', 'whole milk': 'Milk, whole',
    'sweet potato': 'Sweet potato, baked', 'olive oil': 'Olive oil', oatmeal: 'Oatmeal, dry oats', avocado: 'Avocado', pasta: 'Pasta, cooked', steak: 'Steak, sirloin, cooked',
    potatoes: 'Baked potato, with skin', tomatoes: 'Tomato, raw', strawberry: 'Strawberries', cheese: 'Cheddar cheese', bread: 'White bread', milk: 'Milk, whole', whey: 'Whey protein powder',
    apple: 'Apple, with skin', 'orange juice': 'Orange juice, fresh', cheeseburger: 'Cheeseburger, fast food', fries: 'French fries, fast food', pizza: 'Cheese pizza, frozen, cooked', 'soy milk': 'Soy milk, original', 'hot dog': 'Hot dog, beef, no bun', taco: 'Taco, beef, hard shell', coffee: 'Coffee, black', 'mashed potatoes': 'Mashed potatoes, with milk and butter' };
  const t0 = performance.now(), out = {};
  for (const q in want) out[q] = C.search(usda, q, 4).map(f => f.name);
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, ms + ' ms');
  assert.deepEqual(Object.entries(want).filter(([q, n]) => !out[q].includes(n)).map(([q]) => [q, out[q]]), []);
});
test('every everyday food exists in the USDA data and has sane numbers', () => {
  const pinned = usda.filter(f => f.full);
  assert.equal(pinned.length, Object.keys(COMMON).length);
  assert.deepEqual(pinned.filter(f => C.looksWrong(f.per100)).map(f => f.name), []);
  assert.ok(pinned.filter(f => !f.portions.length).length <= 2); // two yogurts are grams only in USDA data
});
