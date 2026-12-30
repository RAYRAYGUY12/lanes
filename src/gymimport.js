// Reads workout exports from other gym apps: Strong, Hevy and FitNotes (CSV) and Iron (JSON, always kg).
import { EXERCISES, LB } from './gym.js';
import { dayKey } from './core.js';

/** Splits CSV text into rows. Quoted cells may hold separators, doubled quotes and line breaks. */
function table(text) {
  const first = text.split('\n', 1)[0], sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { cell = ''; quoted = true; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell.trim()); rows.push(row);
  return rows.filter(r => r.some(Boolean));
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Times without a zone are local. A date alone becomes noon. Slashed dates are refused, since 3/4 could be March or April. */
function when(s) {
  let m, t = NaN;
  if ((m = /^(\d{4})-(\d\d?)-(\d\d?)(?:[T ](\d\d?):(\d\d)(?::(\d\d))?(?:\.\d+)?)?$/.exec(s))) t = new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] || 0), +(m[6] || 0)).getTime();
  else if (/^\d{4}-\d\d-\d\d[T ][\d:.]+ ?(Z|[+-]\d\d:?\d\d)$/.test(s)) t = Date.parse(s.replace(' ', 'T').replace(' ', ''));
  else if ((m = /^(\d\d?) ([a-z]{3})[a-z]*\.? (\d{4}),? (\d\d?):(\d\d)$/i.exec(s)) && MON.includes(m[2].toLowerCase())) t = new Date(+m[3], MON.indexOf(m[2].toLowerCase()), +m[1], +m[4], +m[5]).getTime();
  return t > Date.UTC(1990, 0) && t < Date.now() + 864e5 ? t : null;
}
const number = s => /^-?\d+(\.\d+)?$/.test(s = String(s ?? '').trim().replace(/^(-?\d+),(\d{1,2})$/, '$1.$2')) ? +s : NaN;
function length(s = '') { // "1h 23m", "55m" or "1:23:45", in ms
  const c = /^(\d+):(\d\d):(\d\d)$/.exec(s), p = u => +(new RegExp(`(\\d+) ?${u}`).exec(s)?.[1] || 0);
  return c ? (c[1] * 3600 + c[2] * 60 + +c[3]) * 1000 : (p('h') * 60 + p('m')) * 60000;
}

/**
 * Returns { app, asks, sessions, timed, bad }. Set weights are { w, u } as written in the file; u is 'kg', 'lb' or '' when the file doesn't say.
 * timed counts cardio and timed sets, which the gym log has no place for. bad counts rows that couldn't be read.
 */
export function readExport(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const map = new Map(), out = { app: '', asks: false, sessions: [], timed: 0, bad: 0 };
  const add = (start, end, name, ex, w, u, r, time) => {
    if (!start || !ex) return out.bad++;
    if (!(r > 0)) return time > 0 ? out.timed++ : out.bad++;
    if (!(w >= 0 && w <= 2000) || !Number.isInteger(r) || r > 1000) return out.bad++;
    const id = start + '|' + name; if (!map.has(id)) map.set(id, { start, end: end >= start ? end : start, name, items: new Map() });
    const s = map.get(id); if (!s.items.has(ex)) s.items.set(ex, []);
    s.items.get(ex).push({ w, u, r }); if (w && !u) out.asks = true;
  };
  if (/^[[{]/.test(text)) {
    let j; try { j = JSON.parse(text); } catch { throw new Error('That file is damaged or incomplete.'); }
    if (!Array.isArray(j) || !j.some(w => Array.isArray(w?.exercises))) throw new Error(j.days ? 'That’s a backup from this app. You can restore it in Settings.' : 'That file isn’t a workout export this app can read.');
    out.app = 'Iron';
    for (const w of j) for (const e of Array.isArray(w?.exercises) ? w.exercises : []) for (const s of Array.isArray(e?.sets) ? e.sets : [])
      add(when(String(w.start || '')), when(String(w.end || '')), String(w.title || 'Workout').trim(), String(e.exerciseName || '').trim(), number(s?.weight ?? 0), 'kg', number(s?.repetitions));
  } else {
    const [head, ...rows] = table(text), cols = (head || []).map(c => c.toLowerCase().replace(/[_\s]+/g, ' ')), at = (...n) => cols.findIndex(c => n.includes(c));
    const date = at('date', 'start time'), ex = at('exercise name', 'exercise title', 'exercise'), name = at('workout name', 'title'), reps = at('reps'), order = at('set order'), unit = at('weight unit'), time = at('seconds', 'duration seconds', 'time'), dist = at('distance', 'distance km', 'distance miles'), end = at('end time'), dur = at('duration');
    const weights = cols.flatMap((c, i) => { const m = /^weight ?\(?(kg|lb)?s?\)?$/.exec(c); return m ? [[i, m[1] || '']] : []; });
    if (date < 0 || ex < 0 || reps < 0 || !weights.length) throw new Error('That file isn’t a workout export this app can read. It needs columns for date, exercise, weight and reps.');
    out.app = at('exercise title') >= 0 ? 'Hevy' : at('workout name') >= 0 ? 'Strong' : at('category') >= 0 ? 'FitNotes' : 'your file';
    for (const r of rows) {
      if (/^(rest timer|note)$/i.test(r[order] || '')) continue; // Strong lists these between sets
      const [i, u] = weights.find(([i]) => number(r[i]) > 0) || weights[0], start = when(r[date] || ''), said = /^(kg|lb)s?$/i.exec(r[unit] || '');
      add(start, end >= 0 ? when(r[end] || '') : start + length(r[dur]), r[name] || 'Workout', r[ex], r[i] ? number(r[i]) : 0, said ? said[1].toLowerCase() : u, number(r[reps]), number(r[time]) > 0 || number(r[dist]) > 0 || /:.*[1-9]/.test(r[time] || '') ? 1 : 0);
    }
  }
  out.sessions = [...map.values()].sort((a, b) => a.start - b.start);
  if (!out.sessions.length) throw new Error('There are no finished sets in that file.');
  return out;
}

// ----- matching names -----
const SHORT = { db: 'dumbbell', bb: 'barbell', flye: 'fly', flie: 'fly', delt: 'deltoid', ohp: 'overhead press' };
/** The words of a name in any order, so "Bench Press (Dumbbell)" and "Dumbbell bench press" are the same. */
const key = s => [...new Set(s.toLowerCase().replace(/\b(push|pull|chin|sit|step)[ -]?(up|down)/g, '$1$2').replace(/skull ?crusher/g, 'skullcrusher').replace(/\bt[ -]bar/g, 'tbar').replace(/['’]/g, '')
  .split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w => w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w).flatMap(w => (SHORT[w] || w).split(' ')))].sort().join(' ');
// Only names that mean the same lift. Anything else stays its own exercise, so two different lifts never share a history.
const SAME = `Barbell back squat=squat barbell,barbell squat,back squat;Front squat=front squat barbell;Goblet squat=goblet squat dumbbell,goblet squat kettlebell;Smith machine squat=squat smith machine;Leg press=leg press machine;Hack squat=hack squat machine;Leg extension=leg extension machine
Deadlift=deadlift barbell,conventional deadlift;Trap bar deadlift=deadlift trap bar,hex bar deadlift;Romanian deadlift=romanian deadlift barbell,rdl;Hip thrust=hip thrust barbell;Lying leg curl=lying leg curl machine;Seated leg curl=seated leg curl machine;Standing calf raise=standing calf raise machine;Seated calf raise=calf raise machine seated;Back extension=hyperextension,back extension hyperextension;Power clean=power clean barbell;Hang clean=hang clean barbell
Bench press=bench press barbell,flat bench press barbell,flat bench press;Incline bench press=incline bench press barbell;Dumbbell bench press=flat dumbbell bench press;Incline dumbbell press=incline bench press dumbbell;Machine chest press=chest press machine;Cable fly=fly cable,cable crossover,chest fly cable;Pec deck=pec deck machine,chest fly machine;Dip=chest dip,tricep dip
Overhead press=overhead press barbell,standing overhead press barbell,military press;Dumbbell shoulder press=overhead press dumbbell,seated shoulder press dumbbell;Lateral raise=lateral raise dumbbell;Rear delt fly=reverse fly dumbbell,rear delt fly dumbbell,rear delt reverse fly dumbbell;Face pull=face pull cable
Lat pulldown=lat pulldown cable,lat pulldown machine,pulldown lat;Barbell row=bent over row barbell;Dumbbell row=one arm dumbbell row,bent over row dumbbell,bent over one arm row dumbbell;Seated cable row=seated row cable;Straight-arm pulldown=straight arm lat pulldown cable,straight arm pulldown cable
Barbell curl=bicep curl barbell;Dumbbell curl=bicep curl dumbbell;Hammer curl=hammer curl dumbbell;Preacher curl=preacher curl barbell;Triceps pushdown=tricep pushdown cable,tricep pushdown cable rope,tricep pushdown cable straight bar,tricep rope pushdown;Skull crusher=skullcrusher barbell;Close-grip bench press=bench press close grip barbell;Farmer's carry=farmer walk;Cable crunch=crunch cable;Ab wheel rollout=ab wheel`;
const KNOWN = new Map(EXERCISES.map(e => [key(e.name), e.name]));
for (const line of SAME.split(/[;\n]/)) { const [name, alts] = line.split('='); for (const a of alts.split(',')) KNOWN.set(key(a), name); }
/** First match wins, so the narrower words come first. */
const GUESS = [['calves', /cal(f|ves)/], ['forearms', /wrist|forearm|reverse curl|grip strength/], ['hams', /leg curl|hamstring|nordic|good morning|deadlift|\brdl\b/], ['glutes', /glute|hip (thrust|abduct|exten)|kickback \(?(leg|cable leg)/], ['abs', /crunch|\babs?\b|plank|sit ?-?up|(leg|knee) raise|toes to bar|hollow/], ['obliques', /oblique|twist|side bend|woodchop/],
  ['triceps', /tricep|skull|push ?down|kickback|\bdips?\b/], ['lowback', /hyperext|back exten|superman/], ['quads', /squat|lunge|leg press|leg ext|step ?-?up|quad/], ['delts', /delt|shoulder|lateral raise|front raise|overhead press|military|arnold|reverse fly/], ['biceps', /curl|bicep/], ['chest', /bench|chest|\bfl(y|ye|yes|ies)\b|pec|push ?-?up/], ['traps', /shrug|upright row|\btraps?\b|rack pull/], ['lats', /row|pull|chin ?-?up|\blats?\b/]];
const guess = name => { const m = GUESS.find(([, re]) => re.test(name.toLowerCase())); return m ? [m[0]] : []; };

/** Turns what was read into this app's sessions. unit is used only where the file didn't say. */
export function convert({ sessions }, unit, mine = []) {
  const own = new Map(mine.map(e => [key(e.name), e.name])), names = new Map(), exercises = [];
  const find = raw => {
    if (!names.has(raw)) {
      const k = key(raw); let name = own.get(k) || KNOWN.get(k);
      if (!name) { name = raw.slice(0, 60); own.set(k, name); exercises.push({ name, main: guess(raw), also: [] }); }
      names.set(raw, name);
    }
    return names.get(raw);
  };
  const workouts = sessions.map(s => {
    const items = new Map();
    for (const [raw, sets] of s.items) { const n = find(raw); items.set(n, [...(items.get(n) || []), ...sets.map(x => ({ w: (x.u || unit) === 'lb' ? x.w * LB : x.w, r: x.r, done: true }))]); }
    // The id comes from the file, so importing it again finds the same sessions.
    return { id: `imp-${s.start}-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24)}`, day: dayKey(new Date(s.start)), name: s.name.slice(0, 60), start: s.start, end: s.end, items: [...items].map(([name, sets]) => ({ name, sets })) };
  });
  return { workouts, exercises, names };
}
