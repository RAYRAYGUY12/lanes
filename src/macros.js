// Macro calculator. Energy for adults follows calculator.net (Mifflin-St Jeor x activity, 500 kcal a day = 1 lb a week).
// Ages 13 to 17 use the 2023 Dietary Reference Intakes equations, which include energy for growth; the adult formula isn't made for them.
const LB = 0.45359237;
export const ACTIVITY = [ // label, adult multiplier, DRI category for teens
  ['Little or no exercise', 1.2, 0], ['Light: exercise 1 to 3 times a week', 1.375, 1], ['Moderate: exercise 4 or 5 times a week', 1.465, 1],
  ['Active: daily exercise, or hard training 3 or 4 times a week', 1.55, 2], ['Very active: hard training 6 or 7 times a week', 1.725, 3], ['Extra active: 2 or more hours of hard training a day', 1.9, 3],
];
export const GOALS = {
  cut2: { name: 'Aggressive cut', weeks: [4, 8], expect: 'The scale moves in the first week, but much of that is water. Visible change takes about 3 to 5 weeks.',
    downs: ['You can lose muscle and strength along with fat', 'Hunger, low energy, poor sleep and a short temper are common', 'Workouts suffer and you recover slower, so don’t do this in season', 'Regaining the weight is more likely', 'Going on too long can upset hormones, including missed periods'], after: 'Then hold at maintain for at least 2 to 4 weeks before cutting again.' },
  cut1: { name: 'Slight cut', weeks: [8, 16], expect: 'Day-to-day water changes hide the loss at first. Visible change takes about 6 to 8 weeks.',
    downs: ['It’s slow, which makes it easy to quit', 'Some hunger, especially in the first 2 weeks', 'Strength may stall instead of climbing'], after: 'Then hold at maintain for a few weeks.' },
  hold: { name: 'Maintain', weeks: null, expect: 'Your weight stays about the same. Newer lifters can still slowly gain muscle and lose fat.', downs: ['Muscle and fat change more slowly than on a bulk or a cut', 'The mirror can change while the scale doesn’t, so progress is harder to see'] },
  bulk1: { name: 'Slight bulk', weeks: [12, 24], expect: 'Lifts usually climb within 2 to 4 weeks. Visible muscle takes about 8 to 12 weeks.', downs: ['Some of the weight will be fat', 'It’s slow, so it takes months to see', 'Without regular lifting, most of it is fat'] },
  bulk2: { name: 'Aggressive bulk', weeks: [8, 16], expect: 'The scale and your lifts move within 1 to 2 weeks. Visible size takes about 6 to 8 weeks.', downs: ['Much more of the weight is fat, because muscle can only grow so fast', 'You may feel stuffed or sluggish and have stomach trouble', 'You’ll probably need a longer cut afterward', 'It suits new or underweight lifters best'] },
};
// [constant, age, height, weight] for inactive, low active, active, very active
const TEEN = {
  m: [[-447.51, 3.68, 13.01, 13.15], [19.12, 3.68, 8.62, 20.28], [-388.19, 3.68, 12.66, 20.46], [-671.75, 3.68, 15.38, 23.25]],
  f: [[55.59, -22.25, 8.43, 17.07], [-297.54, -22.25, 12.77, 14.73], [-189.55, -22.25, 11.74, 18.34], [-709.59, -22.25, 18.22, 14.25]],
};
export const isTeen = age => age < 18;
export function upkeep({ age, sex, kg, cm, act }) {
  if (isTeen(age)) { const [a, b, c, d] = TEEN[sex][ACTIVITY[act][2]]; return a + b * age + c * cm + d * kg + (age >= 14 ? 20 : sex === 'm' ? 25 : 30); }
  return (10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161)) * ACTIVITY[act][1];
}
/** Grams for a day's energy. Protein follows body weight (more on a cut, to protect muscle), fat is 27%, carbs are the rest. */
export function split(kcal, kg, cut) {
  const p = Math.round(Math.min(kg * (cut ? 2.2 : 1.8), kcal * .35 / 4)), f = Math.round(kcal * .27 / 9);
  return { p, f, c: Math.round((kcal - 4 * p - 9 * f) / 4) };
}
/** The goals open to this person: { id: { delta (kcal a day), kg (change a week), kcal, targets, held } }, plus why any are missing. */
export function plans(who) {
  const { age, sex, kg, cm } = who, teen = isTeen(age), up = upkeep(who), bmi = kg / (cm / 100) ** 2;
  const floor = Math.max(sex === 'm' ? 1500 : 1200, up / ACTIVITY[who.act][1]), out = {};
  const want = { hold: 0, bulk1: 250, ...(!teen && { bulk2: 500 }), ...(!teen && bmi >= 18.5 && { cut1: -250, cut2: -500 * Math.min(2, kg / LB / 100) }) };
  for (const id of Object.keys(GOALS)) {
    if (!(id in want)) continue;
    const kcal = want[id] < 0 ? Math.max(floor, up + want[id]) : up + want[id], delta = Math.round(kcal - up);
    if (want[id] < 0 && delta > -150 || id === 'cut2' && delta >= -300) continue; // the safe minimum leaves no room for it
    out[id] = { delta, kg: delta / 500 * LB, kcal: Math.round(kcal), targets: split(kcal, kg, delta < 0), held: delta - 1 > want[id] };
  }
  const why = teen ? 'Cuts and aggressive bulks aren’t offered under 18. Pediatricians advise young athletes not to diet for weight loss, because you need the food to grow, train and recover. If your weight worries you, talk to a doctor or sports dietitian.'
    : bmi < 18.5 ? 'Cuts aren’t offered because you’re already under the healthy weight range for your height.' : !out.cut1 || !out.cut2 ? 'Some cuts are missing because they would go below a safe minimum amount of food for you.' : '';
  return { goals: out, why };
}
