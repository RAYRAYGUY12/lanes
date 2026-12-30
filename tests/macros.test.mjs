import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITY, plans, upkeep } from '../src/macros.js';
import { kcalFromMacros, fuelCheck, shiftDay } from '../src/core.js';
const LB = 0.45359237, man = { age: 25, sex: 'm', kg: 165 * LB, cm: 177.8, act: 2 }, woman = { age: 40, sex: 'f', kg: 140 * LB, cm: 162.56, act: 1 };
const near = (a, b, d = 1.5) => assert.ok(Math.abs(a - b) <= d, `${a} vs ${b}`);
test('energy matches calculator.net for the same people (read from the site on 2026-12-30)', () => {
  near(upkeep(man), 2549); near(plans(man).goals.cut1.kcal, 2299); near(plans(man).goals.bulk2.kcal, 3049); near(upkeep(woman), 1774);
});
test('ages 13 to 17 use the DRI equations and never get a cut', () => {
  near(upkeep({ age: 16, sex: 'm', kg: 70, cm: 175, act: 4 }), -671.75 + 3.68 * 16 + 15.38 * 175 + 23.25 * 70 + 20, .01);
  near(upkeep({ age: 13, sex: 'f', kg: 50, cm: 160, act: 0 }), 55.59 - 22.25 * 13 + 8.43 * 160 + 17.07 * 50 + 30, .01);
  for (let age = 13; age < 18; age++) for (const sex of 'mf') assert.deepEqual(Object.keys(plans({ age, sex, kg: 95, cm: 170, act: 3 }).goals), ['hold', 'bulk1']);
});
test('every plan adds up, stays above the floor and is worded the right way round', () => {
  for (const sex of 'mf') for (const age of [13, 17, 18, 45, 80]) for (const cm of [145, 170, 200]) for (const bmi of [16, 19, 24, 33, 45]) for (let act = 0; act < ACTIVITY.length; act++) {
    const kg = bmi * (cm / 100) ** 2, who = { age, sex, kg, cm, act }, { goals } = plans(who), up = upkeep(who); assert.ok(goals.hold && goals.bulk1);
    if (bmi < 18.5) assert.ok(!goals.cut1 && !goals.cut2);
    if (goals.cut2) assert.ok(goals.cut1 && goals.cut2.delta < goals.cut1.delta && -goals.cut2.kg <= Math.min(2 * LB, kg * .01) + .01);
    for (const [id, g] of Object.entries(goals)) { near(kcalFromMacros(g.targets), g.kcal, 5); assert.ok(Object.values(g.targets).every(n => n > 20), JSON.stringify([who, g])); assert.equal(Math.sign(g.delta), id === 'hold' ? 0 : id.startsWith('cut') ? -1 : 1);
      if (g.delta < 0) assert.ok(g.kcal >= (sex === 'm' ? 1500 : 1200) - 1 && g.kcal >= up / ACTIVITY[act][1] - 1); }
  }
});
test('fuel check respects a planned cut but speaks up when it goes too deep', () => {
  const T = '2026-06-30', run = (eat, plan) => { const days = {}, weights = {}; let kg = 80; for (let i = 27; i >= 0; i--) { const k = shiftDay(T, -i); weights[k] = kg; kg += (eat - 2800) / 7700; days[k] = { type: 'training', entries: [{ food: { per100: { k: eat, p: 0, c: 0, f: 0 } }, grams: 100 }] }; } return fuelCheck(days, weights, { mode: 'maintain', training: { p: 170, c: 250, f: 75 }, rest: {}, plan }, T); };
  assert.equal(run(2300, { goal: 'cut2', delta: -500 }).status, 'enough'); assert.notEqual(run(1800, { goal: 'cut2', delta: -500 }).status, 'enough'); assert.notEqual(run(2300, null).status, 'enough');
});
