// How strong each muscle is next to lifters of the same age. Pure logic. Weights are in kg.
import { doneSets } from './gym.js';
export const RANKS = ['Mortal', 'Warrior', 'Hero', 'Demigod', 'Olympian'], MIN_AGE = 13, MAX_AGE = 79;
// Built by tools/build_ranks.py from OpenPowerlifting (public domain): best raw, drug-tested meet lifts for a 70 kg person.
// One row per age group; the four numbers beat 10%, 35%, 65% and 90% of the lifters in it and start ranks 2 to 5.
const AGES = [13, 14, 15, 16, 17, 18, 20, 24, 35, 40, 45, 50, 55, 60, 65, 70];
const MEET = {
  benchF: { e: 0.42, t: [[31,39,47,62],[33,43,52,66],[35,45,56,71],[38,49,60,74],[40,51,63,78],[43,55,67,84],[46,59,71,88],[47,59,71,88],[46,58,70,87],[45,56,68,85],[44,55,67,83],[41,52,64,80],[40,49,61,76],[36,46,57,71],[34,44,54,66],[31,39,46,59]] },
  benchM: { e: 0.59, t: [[42,54,66,85],[50,65,80,98],[60,77,93,110],[68,86,100,118],[74,92,108,126],[82,100,116,134],[90,108,124,143],[93,113,129,149],[91,113,131,153],[90,111,128,149],[87,109,125,146],[84,104,121,140],[79,99,115,135],[73,92,109,128],[66,87,102,120],[58,76,92,110]] },
  deadliftF: { e: 0.37, t: [[72,89,104,124],[76,96,112,132],[84,104,119,142],[89,109,127,150],[93,114,133,157],[100,122,141,166],[107,130,150,174],[107,130,150,175],[104,126,146,171],[100,123,143,167],[97,119,138,162],[94,114,134,158],[90,109,128,152],[81,103,121,144],[78,98,118,140],[70,88,107,128]] },
  deadliftM: { e: 0.45, t: [[86,107,126,153],[100,125,148,178],[118,146,170,197],[132,160,185,212],[144,173,197,224],[156,185,209,237],[168,196,220,250],[167,196,221,252],[159,189,214,243],[152,183,207,236],[145,177,202,229],[139,169,194,222],[133,164,188,215],[124,153,180,207],[114,144,169,197],[101,129,156,186]] },
  squatF: { e: 0.5, t: [[55,72,88,109],[58,79,94,118],[64,86,103,126],[70,91,110,134],[75,97,116,139],[80,103,122,147],[87,110,130,154],[86,108,129,154],[80,103,122,148],[76,98,119,144],[70,93,112,136],[66,87,107,130],[61,82,101,125],[54,74,94,114],[52,70,87,110],[41,59,77,97]] },
  squatM: { e: 0.63, t: [[64,86,105,130],[77,103,124,152],[92,120,143,171],[105,133,157,183],[116,143,168,194],[127,154,178,205],[136,164,187,214],[135,163,187,216],[126,156,179,208],[120,150,173,201],[113,142,167,194],[107,136,159,185],[100,130,154,179],[91,119,144,172],[79,109,132,158],[64,93,117,144]] },
};
// Meets only have the three big lifts. The rest are rough estimates: about how much of that lift the same person can do.
// Dumbbells and single cables are per hand. Machines vary from gym to gym, so those are the roughest.
// Third value: how much of your body you lift along with the weight. Fourth: the built-in lift whose muscles it shares.
const LIFTS = {
  'Bench press': ['bench', 1], 'Incline bench press': ['bench', .8], 'Close-grip bench press': ['bench', .9], 'Dumbbell bench press': ['bench', .4], 'Incline dumbbell press': ['bench', .35], 'Machine chest press': ['bench', 1], 'Cable fly': ['bench', .3], 'Pec deck': ['bench', .85],
  'Dip': ['bench', 1.2, 1], 'Push-up': ['bench', 1, .64], 'Overhead press': ['bench', .62], 'Dumbbell shoulder press': ['bench', .28], 'Lateral raise': ['bench', .13], 'Rear delt fly': ['bench', .14], 'Face pull': ['bench', .45],
  'Skull crusher': ['bench', .4], 'Triceps pushdown': ['bench', .5], 'Overhead triceps extension': ['bench', .4],
  'Pull-up': ['bench', 1.2, 1], 'Chin-up': ['bench', 1.25, 1], 'Lat pulldown': ['bench', .85], 'Straight-arm pulldown': ['bench', .45], 'Barbell row': ['bench', .85], 'T-bar row': ['bench', .85], 'Seated cable row': ['bench', .85], 'Chest-supported row': ['bench', .8], 'Dumbbell row': ['bench', .4],
  'Barbell curl': ['bench', .45], 'Dumbbell curl': ['bench', .2], 'Hammer curl': ['bench', .21], 'Preacher curl': ['bench', .4], 'Wrist curl': ['bench', .4], 'Cable crunch': ['bench', .65],
  'Barbell back squat': ['squat', 1], 'Front squat': ['squat', .8], 'Goblet squat': ['squat', .35], 'Smith machine squat': ['squat', 1], 'Hack squat': ['squat', 1.15], 'Leg press': ['squat', 1.6], 'Leg extension': ['squat', .75], 'Bulgarian split squat': ['squat', .2], 'Walking lunge': ['squat', .2], 'Step-up': ['squat', .2], 'Standing calf raise': ['squat', .9], 'Seated calf raise': ['squat', .65],
  'Deadlift': ['deadlift', 1], 'Trap bar deadlift': ['deadlift', 1.05], 'Romanian deadlift': ['deadlift', .78], 'Hip thrust': ['deadlift', .95], 'Power clean': ['deadlift', .52], 'Hang clean': ['deadlift', .5], 'Shrug': ['deadlift', .75], 'Dumbbell shrug': ['deadlift', .35, 0, 'Shrug'], 'Dumbbell Romanian deadlift': ['deadlift', .35, 0, 'Romanian deadlift'],
  'Lying leg curl': ['deadlift', .4], 'Seated leg curl': ['deadlift', .45],
};
// Other apps' names, matched to the closest lift above. The first match wins, so narrower names come first. '' means it can't be compared.
const LIKE = [[/assist|band|kettlebell|kickback|abduct|adduct|jump|stretch/, ''],
  [/wrist|forearm|reverse .*curl/, 'Wrist curl'], [/seated leg curl/, 'Seated leg curl'], [/leg curl|hamstring curl/, 'Lying leg curl'], [/leg ext|quad ext/, 'Leg extension'], [/seated calf/, 'Seated calf raise'], [/calf/, 'Standing calf raise'], [/leg press/, 'Leg press'],
  [/hack/, 'Hack squat'], [/split squat/, 'Bulgarian split squat'], [/lunge/, 'Walking lunge'], [/step ?-?up/, 'Step-up'], [/goblet|(dumbbell|\bdb\b).*squat|squat.*(dumbbell|\bdb\b)/, 'Goblet squat'], [/front squat/, 'Front squat'], [/squat|pendulum/, 'Smith machine squat'],
  [/hip thrust|glute bridge/, 'Hip thrust'], [/(dumbbell|\bdb\b).*(dead|\brdl)|(dead|\brdl).*(dumbbell|\bdb\b)/, 'Dumbbell Romanian deadlift'], [/romanian|\brdl|stiff|straight.?leg/, 'Romanian deadlift'], [/trap bar|hex bar/, 'Trap bar deadlift'], [/deadlift/, 'Deadlift'], [/clean/, ''],
  [/skull|lying tricep/, 'Skull crusher'], [/push ?-?down|press ?-?down/, 'Triceps pushdown'], [/tricep.*ext|overhead ext|french press/, 'Overhead triceps extension'], [/\bdips?\b.*machine|machine.*\bdips?\b/, ''], [/\bdips?\b/, 'Dip'],
  [/hammer curl|rope curl/, 'Hammer curl'], [/preacher/, 'Preacher curl'], [/(dumbbell|\bdb\b|incline|concentration|spider|alternat|single|one).*curl|curl.*(dumbbell|\bdb\b)/, 'Dumbbell curl'], [/curl/, 'Barbell curl'],
  [/face ?-?pull/, 'Face pull'], [/reverse (fly|pec)|rear.*delt|rear.*fly/, 'Rear delt fly'], [/(lateral|side|front) (delt )?raise/, 'Lateral raise'], [/(dumbbell|\bdb\b).*shrug|shrug.*(dumbbell|\bdb\b)/, 'Dumbbell shrug'], [/shrug/, 'Shrug'], [/upright row/, ''],
  [/arnold|(dumbbell|\bdb\b).*(shoulder|overhead|military)|(shoulder|overhead|military).*(dumbbell|\bdb\b)/, 'Dumbbell shoulder press'], [/shoulder press|overhead press|military|viking/, 'Overhead press'],
  [/pec ?-?dec|(machine|pec).*fl(y|ie|ye)|fl(y|ye).*machine/, 'Pec deck'], [/cable.*(fly|cross)|(fly|cross).*cable|crossover/, 'Cable fly'], [/fl(y|ye)s?\b/, 'Cable fly'],
  [/close.?grip.*(bench|press)|(bench|press).*close.?grip/, 'Close-grip bench press'], [/incline.*(dumbbell|\bdb\b)|(dumbbell|\bdb\b).*incline|incline.*press.*(dumbbell|\bdb\b)/, 'Incline dumbbell press'], [/incline/, 'Incline bench press'], [/(bench|chest|decline).*(dumbbell|\bdb\b)|(dumbbell|\bdb\b).*(bench|chest|decline)/, 'Dumbbell bench press'], [/push ?-?up/, 'Push-up'], [/bench|chest press|decline|hammer strength press/, 'Machine chest press'],
  [/straight.?arm|pull ?-?over/, 'Straight-arm pulldown'], [/pull ?-?down/, 'Lat pulldown'], [/chin ?-?up/, 'Chin-up'], [/pull ?-?up/, 'Pull-up'], [/t.?bar/, 'T-bar row'], [/chest.?support|seal row/, 'Chest-supported row'], [/(dumbbell|\bdb\b|one.?arm|single.?arm).*row|row.*(dumbbell|\bdb\b)/, 'Dumbbell row'], [/rowing|rower/, ''], [/(cable|machine|seated|low|high|iso).*row|row.*(cable|machine)/, 'Seated cable row'], [/\brows?\b/, 'Barbell row'],
  [/crunch/, 'Cable crunch']];
/** The rated lift an exercise counts as, or undefined. */
export const likeOf = name => name in LIFTS ? name : LIKE.find(([re]) => re.test(name.toLowerCase()))?.[1] || undefined;
export const counts = name => name in LIFTS;
export const measured = name => LIFTS[name]?.[1] === 1 && ['Bench press', 'Barbell back squat', 'Deadlift'].includes(name);
export const usesBody = name => !!LIFTS[name][2];
export const okAge = a => Number.isInteger(a) && a >= MIN_AGE && a <= MAX_AGE;

/** The four one-rep weights that start ranks 2 to 5. For body-weight moves they include your body. Without a sex, it's the middle of both. */
export function bars(name, { age, sex }, bw) {
  const [lift, ratio] = LIFTS[name], g = AGES.findLastIndex(a => age >= a), w = Math.min(Math.max(bw, 35), 150);
  const of = s => { const { e, t } = MEET[lift + s]; return t[g].map(x => x * (w / 70) ** e * ratio); };
  if (sex === 'M' || sex === 'F') return of(sex);
  const f = of('F'); return of('M').map((x, i) => (x + f[i]) / 2);
}
/** Best estimated one-rep max (Brzycki), counting at most 12 reps. */
const best = (it, extra) => doneSets(it).reduce((m, s) => s.r >= 1 ? Math.max(m, (s.w + extra) * 36 / (37 - Math.min(s.r, 12))) : m, 0);

// Muscles a big lift also works hard enough to stand in when nothing trains them directly.
const HELPS = ['delts', 'biceps', 'triceps', 'forearms', 'traps', 'lowback', 'glutes', 'quads', 'hams', 'obliques'];
/**
 * { ranks, skipped }. ranks: muscle -> its rated lifts, best first: [{ name, like, rank 0-4, max, next, helps }]. skipped: lifts with nothing to compare to.
 * find(name) gives a built-in exercise. Uses the past year, so time off doesn't cost you a rank.
 */
export function rankMuscles(workouts, find, profile, bw, now = Date.now()) {
  const ranks = {}, help = {}, top = {}, skipped = new Set(); if (!okAge(profile?.age) || !(bw > 0)) return { ranks, skipped: [] };
  for (const w of workouts) if (w.start > now - 365 * 864e5) for (const it of w.items) {
    const like = likeOf(it.name), x = like ? best(it, (LIFTS[like][2] || 0) * bw) : 0;
    if (!like) { if (doneSets(it).length) skipped.add(it.name); } else if (x > (top[it.name]?.max || 0)) top[it.name] = { like, max: x };
  }
  for (const [name, { like, max }] of Object.entries(top)) {
    const b = bars(like, profile, bw), rank = b.filter(x => max >= x).length, lo = rank ? b[rank - 1] : 0, hi = b[rank], e = find(LIFTS[like][3] || like);
    const row = { name, like, rank, max, next: hi, score: rank + (hi ? (max - lo) / (hi - lo) : max / lo - 1) };
    for (const m of e?.main || []) (ranks[m] ||= []).push(row);
    for (const m of e?.also || []) if (HELPS.includes(m)) (help[m] ||= []).push({ ...row, helps: true });
  }
  for (const m in help) ranks[m] ||= help[m];
  for (const m in ranks) ranks[m].sort((a, b) => b.score - a.score);
  return { ranks, skipped: [...skipped].sort() };
}
/** What reaches a one-rep max without testing it: { w, r }. w is what you add, so 0 means body weight only. */
export function goal(name, max, bw) {
  const body = (LIFTS[name][2] || 0) * bw; if (!body) return { w: max * 29 / 36, r: 8 };
  const add = max * 29 / 36 - body; if (add > 0) return { w: add, r: 8 };
  return { w: 0, r: Math.max(1, Math.ceil(37 - 36 * body / max)) };
}
