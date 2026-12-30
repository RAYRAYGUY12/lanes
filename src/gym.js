// Pure gym logic and the exercise list. Weights are stored in kg.
export const LB = 0.45359237;
export const MUSCLES = { chest: 'Chest', delts: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', traps: 'Upper back', lats: 'Lats', lowback: 'Lower back', glutes: 'Glutes', quads: 'Quads', hams: 'Hamstrings', calves: 'Calves' };
const X = `Barbell back squat|quads glutes|hams lowback;Front squat|quads|glutes abs;Goblet squat|quads glutes|abs;Smith machine squat|quads glutes|hams;Leg press|quads glutes|hams;Hack squat|quads|glutes;Bulgarian split squat|quads glutes|hams;Walking lunge|quads glutes|hams;Step-up|quads glutes|hams;Leg extension|quads|
Deadlift|hams glutes lowback|traps forearms quads;Trap bar deadlift|quads glutes hams|traps forearms lowback;Romanian deadlift|hams glutes|lowback forearms;Hip thrust|glutes|hams;Lying leg curl|hams|calves;Seated leg curl|hams|;Standing calf raise|calves|;Seated calf raise|calves|;Back extension|lowback glutes|hams;Kettlebell swing|glutes hams|lowback delts
Power clean|hams glutes traps|quads delts;Hang clean|hams glutes traps|quads delts;Box jump|quads glutes|calves;Sled push|quads glutes|calves;Single-leg Romanian deadlift|hams glutes|lowback;Lateral lunge|quads glutes|hams
Bench press|chest|triceps delts;Incline bench press|chest delts|triceps;Dumbbell bench press|chest|triceps delts;Incline dumbbell press|chest delts|triceps;Machine chest press|chest|triceps delts;Cable fly|chest|delts;Pec deck|chest|;Push-up|chest|triceps delts abs;Dip|triceps chest|delts
Overhead press|delts|triceps traps;Dumbbell shoulder press|delts|triceps;Lateral raise|delts|;Rear delt fly|delts|traps;Face pull|delts traps|;Shrug|traps|forearms
Pull-up|lats|biceps traps;Chin-up|lats biceps|traps;Lat pulldown|lats|biceps;Barbell row|lats traps|biceps lowback;Dumbbell row|lats traps|biceps;Seated cable row|lats traps|biceps;Chest-supported row|traps lats|biceps;T-bar row|lats traps|biceps lowback;Straight-arm pulldown|lats|triceps;Rowing machine|lats quads hams|traps glutes biceps
Barbell curl|biceps|forearms;Dumbbell curl|biceps|forearms;Hammer curl|biceps forearms|;Preacher curl|biceps|;Triceps pushdown|triceps|;Overhead triceps extension|triceps|;Skull crusher|triceps|;Close-grip bench press|triceps|chest;Wrist curl|forearms|;Farmer's carry|forearms traps|abs
Plank|abs|obliques;Side plank|obliques|abs;Hanging leg raise|abs|obliques;Cable crunch|abs|obliques;Sit-up|abs|;Russian twist|obliques|abs;Pallof press|obliques abs|;Ab wheel rollout|abs|lats`;
export const EXERCISES = X.split(/[;\n]/).map(s => { const [name, a, b] = s.split('|'); return { name, main: a.split(' '), also: b ? b.split(' ') : [] }; });

export const doneSets = it => it.sets.filter(s => s.done);
export const volume = it => doneSets(it).reduce((v, s) => v + s.w * s.r, 0);
export const top = it => doneSets(it).reduce((m, s) => Math.max(m, s.w), 0);
/** Estimated one-rep max (Brzycki). It's only fair up to about 12 reps, so longer sets count as 12. */
export const oneRep = it => doneSets(it).reduce((m, s) => Math.max(m, s.w * 36 / (37 - Math.min(s.r, 12))), 0);
/** Sessions per week for the last n weeks, Monday first, oldest first: [{ from, count }]. */
export function weekly(workouts, today, n = 8) {
  const d = new Date(today + 'T12:00'), day = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * (n - 1));
  return Array.from({ length: n }, () => { const from = day(d); d.setDate(d.getDate() + 7); const to = day(d); return { from, count: workouts.filter(w => w.day >= from && w.day < to).length }; });
}
const reps = it => doneSets(it).reduce((n, s) => n + s.r, 0);
/** Finished sessions containing an exercise, oldest first. */
export const history = (workouts, name, skip) => workouts.filter(w => w.id !== skip).sort((a, b) => a.start - b.start)
  .flatMap(w => w.items.filter(i => i.name === name && doneSets(i).length).map(it => ({ w, it })));

/** Bests beaten in this workout, compared only with earlier sessions. The first time you do a lift is not a record. */
export function records(workout, workouts) {
  const near = (a, b) => a > b + 0.01, out = [];
  for (const it of workout.items) {
    const past = history(workouts, it.name, workout.id).filter(h => h.w.start < workout.start).map(h => h.it);
    if (!past.length || !doneSets(it).length) continue;
    const hi = f => Math.max(...past.map(f));
    if (near(top(it), hi(top))) out.push({ name: it.name, type: 'weight', value: top(it) });
    if (near(volume(it), hi(volume))) out.push({ name: it.name, type: 'volume', value: volume(it) });
    if (!top(it) && !hi(top) && reps(it) > hi(reps)) out.push({ name: it.name, type: 'reps', value: reps(it) });
  }
  return out;
}
/** muscle -> 2 (main) or 1 (helping), from completed sets only. */
export function worked(items, find) {
  const m = {};
  for (const it of items) { if (!doneSets(it).length) continue; const e = find(it.name); if (!e) continue; for (const x of e.also) m[x] ||= 1; for (const x of e.main) m[x] = 2; }
  return m;
}
const SPLIT = { Push: ['chest', 'delts', 'triceps'], Pull: ['lats', 'traps', 'biceps', 'forearms'], Legs: ['quads', 'hams', 'glutes', 'calves'] };
const UNNAMED = /^(my |new |untitled |empty |quick )?(workout|session|training)?$|^(early |late )?(morning|midday|lunch|noon|afternoon|evening|night)\b/i;
/** Push, Pull, Legs, Upper body or Full body, from the main muscles of a session's lifts. */
function splitOf(w, main) {
  const n = { Push: 0, Pull: 0, Legs: 0 }; let all = 0;
  for (const it of w.items) { const m = main(it.name).filter(x => !['abs', 'obliques', 'lowback'].includes(x)); if (m.length) all++; for (const x of m) for (const k in SPLIT) if (SPLIT[k].includes(x)) n[k] += 1 / m.length; }
  if (!all) return null;
  return Object.keys(n).find(k => n[k] / all >= .6) || ((n.Push + n.Pull) / all >= .8 ? 'Upper body' : 'Full body');
}
/**
 * Gym days worked out from past sessions, most used first: [{ name, count, days, exercises }]. main(name) gives a lift's main muscles.
 * Sessions are grouped by name, or by what they trained when the other app didn't name them. A lift is in if at least half of the last 4 sessions had it.
 */
export function daysFrom(workouts, main) {
  const groups = new Map();
  for (const w of [...workouts].sort((a, b) => b.start - a.start)) {
    if (!w.items.length) continue; const own = w.name.trim().slice(0, 40), name = UNNAMED.test(own) ? splitOf(w, main) : own; if (!name) continue;
    const k = name.toLowerCase(); if (!groups.has(k)) groups.set(k, { name, list: [] }); groups.get(k).list.push(w);
  }
  return [...groups.values()].map(({ name, list }) => {
    const last = list.slice(0, 4), at = new Map(); for (const w of last) w.items.forEach((it, i) => { at.set(it.name, [...(at.get(it.name) || []), i]); });
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length, often = [0, 0, 0, 0, 0, 0, 0], recent = list.slice(0, 8); for (const w of recent) often[new Date(w.start).getDay()]++;
    const exercises = [...at].filter(([, a]) => a.length >= last.length / 2).sort((a, b) => mean(a[1]) - mean(b[1])).map(([n]) => n);
    return { name, count: list.length, days: often.flatMap((n, d) => n >= 2 && n >= recent.length / 3 ? [d] : []), exercises: exercises.length ? exercises : last[0].items.map(i => i.name) };
  }).sort((a, b) => b.count - a.count);
}
export function checkWorkouts(list) {
  const n = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  return Array.isArray(list) && list.every(w => w && typeof w.id === 'string' && typeof w.name === 'string' && n(w.start) && typeof w.day === 'string' && Array.isArray(w.items)
    && w.items.every(i => i && typeof i.name === 'string' && Array.isArray(i.sets) && i.sets.every(s => s && n(s.w) && n(s.r))));
}
