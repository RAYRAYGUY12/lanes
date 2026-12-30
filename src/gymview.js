import * as C from './core.js';
import * as G from './gym.js';
import { likeOf } from './ranks.js';
import { readExport, convert } from './gymimport.js';
import { tap, restAlert } from './native.js';
import { fill, uid, r0, r1, h, v, btn, field, toast, save, sheet, confirmBox, lineChart, stackChart, guy } from './ui.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STARTERS = [
  ['Push', ['Bench press', 'Overhead press', 'Incline dumbbell press', 'Lateral raise', 'Triceps pushdown']],
  ['Pull', ['Pull-up', 'Barbell row', 'Seated cable row', 'Face pull', 'Dumbbell curl']],
  ['Legs', ['Barbell back squat', 'Romanian deadlift', 'Leg press', 'Lying leg curl', 'Standing calf raise']],
];
// Simplified figure. Each half is drawn once and mirrored, x runs out from the centre line.
const FRONT = { delts: 'M17 41q11-1 12 11q-6 2-11-2z', chest: 'M1 43q9-3 15 0q3 8-1 14q-7 4-14 0z', biceps: 'M21 55q7 1 8 7q1 7-2 12q-6-1-7-8z', forearms: 'M23 77q6 0 7 3q2 10 2 21h-5q-5-13-4-24z', abs: 'M1 60h8v33q-3 5-8 6z', obliques: 'M11 60l5-2q0 14 1 33l-6 3z', quads: 'M3 104q8-6 15-8q4 20-1 47q-5 4-9 0q-6-18-5-39z', calves: 'M8 154q6-3 8 1q2 14-2 31h-4q-4-16-2-32z' };
const BACK = { traps: 'M1 33l5 4q7 3 12 4l-6 12-11 12z', delts: 'M19 41q10 0 10 11q-6 2-13-1z', lats: 'M14 53l5 2q0 14-4 24l-14 4v-15z', triceps: 'M21 55q7 1 8 7q1 7-2 12q-6-1-7-8z', forearms: 'M23 77q6 0 7 3q2 10 2 21h-5q-5-13-4-24z', lowback: 'M1 85l13-4 1 11-14 3z', glutes: 'M1 97q9-4 16-2q4 12-2 18q-8 3-14-1z', hams: 'M4 116q7 1 13-1q2 15-2 31q-5 3-8 0q-4-14-3-30z', calves: 'M6 152q6-4 10 0q3 11-1 22q-5 3-8 0q-3-11-1-22z' };
const SKIN = 'M0 4q9 0 9 12q0 8-5 11v5q3 4 14 6q12 2 13 15q3 20 5 47q1 6-2 9q-4 1-5-4l-6-26-4-14q-1 14-1 28q4 22 0 52q3 20-1 46l5 5h-14l-2-48-5-44h-1z';
export const bothSides = hit => [figure(FRONT, hit, 50, 'Front'), figure(BACK, hit, 150, 'Back')];
function figure(parts, hit, cx, name) {
  const half = flip => v('g', { transform: `translate(${cx} 0)${flip ? ' scale(-1 1)' : ''}` }, v('path', { d: SKIN, class: 'skin' }), Object.entries(parts).map(([m, d]) => v('path', { d, 'data-m': m, class: 'm' + (hit[m] ? ' m' + hit[m] : '') })));
  return [half(false), half(true), v('text', { x: cx, y: 212, 'text-anchor': 'middle', class: 'tick' }, name)];
}
function muscleMap(hit) {
  const names = n => Object.keys(hit).filter(m => hit[m] === n).map(m => G.MUSCLES[m]).join(', ');
  return h('div.stack', null, v('svg', { viewBox: '0 0 200 218', class: 'body', role: 'img', 'aria-label': `Muscles worked. Main: ${names(2) || 'none'}. Helping: ${names(1) || 'none'}.` }, bothSides(hit)),
    h('div.key', null, h('span', null, h('i', { style: 'background:var(--k)' }), 'Main'), h('span', null, h('i', { style: 'background:#4560ab' }), 'Helping')));
}

export function gymScreen({ S, render }) {
  const unit = S.settings.unit, show = kg => unit === 'lb' ? kg / G.LB : kg, store = x => unit === 'lb' ? x * G.LB : x;
  const lbs = kg => `${r0(show(kg))} ${unit}`, exact = kg => `${r1(show(kg))} ${unit}`;
  const all = () => [...S.exercises, ...G.EXERCISES], find = n => all().find(e => e.name === n);
  const on = (t, o) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? o : { year: 'numeric' }) });
  const date = w => on(w.start, { weekday: 'short' });
  // Other apps round to kg, so 135 lb comes back as 134.99. Anything that close to a quarter is that quarter.
  const plate = x => { const q = Math.round(x * 4) / 4; return Math.abs(x - q) < .03 ? q : Math.round(x * 100) / 100; };
  const setText = s => (s.w ? `${r1(show(s.w))} × ${s.r}` : `${s.r} reps`);
  const keep = () => { if (!S.active?.end) restAlert(S.active?.rest || null); return save('active', S.active); };

  // ----- choosing exercises -----
  function picker(done) {
    const list = h('div'), q = h('input', { type: 'search', placeholder: 'Search exercises', 'aria-label': 'Search exercises', autocomplete: 'off', oninput: () => draw() });
    const used = new Set(S.workouts.flatMap(w => w.items.map(i => i.name)));
    const items = all().map(e => ({ ...e, boost: used.has(e.name) ? 15 : 0 }));
    const pick = e => { d.close(); done(e.name); };
    const draw = () => { const s = q.value.trim(), hits = s ? C.search(items, s) : [...items].sort((a, b) => b.boost - a.boost || a.name.localeCompare(b.name));
      list.replaceChildren(...hits.map(e => h('button.item', { type: 'button', onclick: () => pick(e) }, h('span', null, e.name, h('small', null, e.main.map(m => G.MUSCLES[m]).join(', '))))), s && !hits.length ? h('p', { style: 'margin:1rem 0' }, 'No match. You can create it.') : ''); };
    const d = sheet('Choose an exercise', h('div.stack', null, q, btn('Create an exercise', () => custom(q.value.trim(), pick)), list)); draw();
  }
  function custom(start, done) {
    const name = field('Name', { value: start, maxlength: 60 }), m = h('select', null, Object.entries(G.MUSCLES).map(([k, t]) => h('option', { value: k }, t)));
    const d = sheet('Create an exercise', h('form.stack', { onsubmit: async ev => {
      ev.preventDefault(); const n = name.lastChild.value.trim(); if (!n) return toast('Enter a name.');
      if (all().some(e => e.name.toLowerCase() === n.toLowerCase())) return toast('You already have an exercise with that name.');
      const e = { name: n, main: [m.value], also: [] }; S.exercises = [...S.exercises, e]; if (await save('exercises', S.exercises)) { d.close(); done(e); }
    } }, name, h('label', null, 'Main muscle', m), h('div.row', null, btn('Cancel', () => d.close(), 'grow'), h('button.main.grow', { type: 'submit' }, 'Create'))), { ask: true });
  }

  // ----- workout plans for different days -----
  function planSheet(p) {
    const cur = p ? structuredClone(p) : { id: uid(), name: '', days: [], exercises: [] }, name = field('Name', { value: cur.name, placeholder: 'Push day', maxlength: 40 }), list = h('div');
    const draw = () => list.replaceChildren(...cur.exercises.map((n, i) => h('div.item', null, h('span', null, n), h('span.row', { style: 'gap:0' }, i > 0 && btn('↑', () => { cur.exercises.splice(i - 1, 0, cur.exercises.splice(i, 1)[0]); draw(); }, 'plain', { 'aria-label': `Move ${n} up` }), btn('Remove', () => { cur.exercises.splice(i, 1); draw(); }, 'plain', { 'aria-label': `Remove ${n}` })))));
    const days = h('div.daypick', { role: 'group', 'aria-label': 'Days of the week' }, [1, 2, 3, 4, 5, 6, 0].map(i => { const b = btn(DOW[i], () => { cur.days = cur.days.includes(i) ? cur.days.filter(x => x !== i) : [...cur.days, i]; b.setAttribute('aria-pressed', cur.days.includes(i)); }, '', { 'aria-pressed': String(cur.days.includes(i)) }); return b; }));
    const d = sheet(p ? 'Edit workout' : 'New workout', h('div.stack', null, name, h('h2', null, 'Days'), days, h('h2', null, 'Exercises'), list, btn('Add exercise', () => picker(n => { if (cur.exercises.includes(n)) return toast('That’s already in this workout.'); cur.exercises.push(n); draw(); })),
      btn('Save workout', async () => {
        cur.name = name.lastChild.value.trim(); if (!cur.name) return toast('Give the workout a name.'); if (!cur.exercises.length) return toast('Add at least one exercise.');
        S.routines = p ? S.routines.map(x => x.id === p.id ? cur : x) : [...S.routines, cur]; if (await save('routines', S.routines)) { d.close(); render(); }
      }, 'main', { style: 'width:100%' }),
      p && btn('Delete workout', async () => { if (await confirmBox('Delete this workout?', `“${p.name}” will be removed. Sessions you already logged stay.`, 'Delete workout')) { S.routines = S.routines.filter(x => x.id !== p.id); await save('routines', S.routines); d.close(); render(); } }, 'text'))); draw();
  }

  // ----- logging a session -----
  /** New sets start from last time's numbers, unticked, so nothing counts until it's done. */
  const fresh = name => { const last = G.history(S.workouts, name).at(-1); return { name, sets: last ? G.doneSets(last.it).map(s => ({ w: s.w, r: s.r, done: false })) : [1, 2, 3].map(() => ({ w: 0, r: 0, done: false })) }; };
  async function start(name, exercises) { S.active = { id: uid(), day: C.dayKey(), name, start: Date.now(), items: exercises.map(fresh) }; if (await keep()) { render(); scrollTo(0, 0); } }
  function exerciseCard(it) {
    const last = G.history(S.workouts, it.name, S.active.id).at(-1), box = h('div.ex');
    const draw = () => fill(box, h('div.row.between', null, h('h2', null, it.name), btn('Remove', async () => {
        if (G.doneSets(it).length && !await confirmBox('Remove this exercise?', `The sets you ticked for ${it.name} will be removed from this session.`, 'Remove')) return;
        S.active.items.splice(S.active.items.indexOf(it), 1); await keep(); render(); }, 'text')),
      h('p.note', null, last ? `Last time (${date(last.w)}): ${G.doneSets(last.it).map(setText).join(', ')}${last.it.sets.some(s => s.w) ? ' ' + unit : ''}` : 'First time logging this. Leave weight blank for bodyweight.'),
      h('div.gset.head', null, 'Set', h('span', null, `Weight (${unit})`), h('span', null, 'Reps'), h('span', null, 'Done')),
      it.sets.map((s, i) => {
        const tickB = btn('✓', async () => { if (!s.done && !(s.r > 0)) { reps.focus(); return toast('Enter the reps first.'); } s.done = !s.done; rest(s.done); tap(); tickB.setAttribute('aria-pressed', s.done); await keep(); if (s.done) toast(it.sets.every(x => x.done) ? `${it.name}: all sets done.` : `Set ${i + 1} done.`, null, null, 'lift'); }, 'tick-btn', { 'aria-pressed': String(!!s.done), 'aria-label': `Set ${i + 1} done` });
        const num = (key, val, label, max, conv) => h('input', { type: 'text', inputmode: key === 'w' ? 'decimal' : 'numeric', value: val || '', 'aria-label': `Set ${i + 1} ${label}`, onfocus: e => e.target.select(), onchange: e => {
          const x = e.target.value.trim() ? C.num(e.target.value, max) : 0; if (x == null || (key === 'r' && !Number.isInteger(x))) { e.target.value = val || ''; return toast(key === 'r' ? 'Reps should be a whole number.' : 'Enter a weight.'); }
          s[key] = conv(x); val = x; if (key === 'r' && !x && s.done) { s.done = false; tickB.setAttribute('aria-pressed', 'false'); } keep(); } });
        const reps = num('r', s.r, 'reps', 1000, x => x);
        return h('div.gset', null, String(i + 1), num('w', s.w ? plate(show(s.w)) : '', 'weight', 2000, store), reps, tickB);
      }),
      h('div.row', { style: 'margin-top:.6rem' }, btn('Add set', async () => { const l = it.sets.at(-1); it.sets.push({ w: l?.w || 0, r: l?.r || 0, done: false }); await keep(); draw(); }, 'grow'), it.sets.length > 1 && btn('Remove last set', async () => { it.sets.pop(); await keep(); draw(); }, 'grow')));
    draw(); return box;
  }
  // ----- rest timer and clock -----
  // The end time is saved with the session, so the countdown is right even after the phone was locked or the app was closed.
  const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)), hr = Math.floor(s / 3600); return `${hr ? hr + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const restFor = () => S.settings.restSec ?? 120;
  let paint = () => {};
  function rest(on) { if (S.active.end) return; S.active.rest = on && restFor() ? Date.now() + restFor() * 1000 : null; paint(); }
  function timers() {
    const time = h('span.mac'), left = h('b', { role: 'timer' }), bar = h('div.dock.rest', { hidden: true }, h('span', null, 'Rest ', left), btn('+15 s', () => { S.active.rest += 15000; keep(); paint(); }), btn('Skip', () => { S.active.rest = null; keep(); paint(); }));
    paint = () => {
      if (!S.active) return; const now = Date.now(), end = S.active.rest; time.textContent = clock(now - S.active.start);
      if (end && end <= now) { S.active.rest = null; keep(); if (now - end < 5000) { navigator.vibrate?.([200, 100, 200]); toast('Rest is over. Next set.', null, null, 'flex'); } }
      bar.hidden = !S.active.rest; if (S.active.rest) left.textContent = clock(S.active.rest - now);
    };
    const mine = paint, tick = setInterval(() => { if (!bar.isConnected) clearInterval(tick); else mine(); }, 500); paint();
    const pick = h('select', { onchange: async e => { S.settings = { ...S.settings, restSec: +e.target.value }; await save('settings', S.settings); if (!restFor()) { S.active.rest = null; keep(); paint(); } } }, [[0, 'Off'], [60, '1 min'], [90, '1 min 30 s'], [120, '2 min'], [180, '3 min'], [300, '5 min']].map(([n, t]) => h('option', { value: n, selected: n === restFor() || null }, t)));
    pick.value = String(restFor());
    return [h('div.row.between', { style: 'margin:.2rem 0 1rem' }, h('span', null, 'Time ', time), h('label.inline', null, 'Rest timer', pick)), bar];
  }
  function details() {
    const change = key => e => { const x = e.target.value.trim(); if (key === 'name' && !x) { e.target.value = S.active.name; return toast('Give the session a name.'); } S.active[key] = x; keep(); if (key === 'name') document.querySelector('#view h1').textContent = x; };
    return h('details', { open: S.active.note ? '' : null }, h('summary', null, 'Name and notes'), h('div.stack', null, field('Name', { value: S.active.name, maxlength: 60, onchange: change('name') }), h('label', null, 'Notes', h('textarea', { rows: 3, maxlength: 1000, onchange: change('note'), placeholder: 'How it felt, what to change next time' }, S.active.note || ''))));
  }
  async function finish() {
    const items = S.active.items.map(i => ({ ...i, sets: G.doneSets(i) })).filter(i => i.sets.length), left = S.active.items.reduce((n, i) => n + i.sets.filter(s => !s.done).length, 0);
    if (!items.length) return toast('Tick at least one set first, or discard the session.');
    if (left && !await confirmBox('Finish session?', `${left} ${left === 1 ? 'set isn’t' : 'sets aren’t'} ticked and won’t be saved.`, 'Finish')) return;
    const { rest: _, ...session } = S.active, w = { ...session, items, end: S.active.end || Date.now() }, before = S.workouts;
    S.workouts = [...before.filter(x => x.id !== w.id), w];
    if (!await save('workouts', S.workouts)) { S.workouts = before; return; }
    S.active = null; await keep(); render(); summary(w, true);
  }
  function summary(w, isNew) {
    const recs = G.records(w, S.workouts), min = Math.round((w.end - w.start) / 60000), vol = w.items.reduce((s, i) => s + G.volume(i), 0), LABEL = { weight: 'Heaviest set', volume: 'Most volume', reps: 'Most reps' };
    const d = sheet(isNew ? 'Workout complete' : w.name, h('div.stack', null, isNew && guy(recs.length ? 'best' : 'lift', recs.length ? 'guy.block.blue' : 'guy.block'), h('p.note', null, [date(w), min > 0 && min < 600 && `${min} min`, vol > 0 && `${lbs(vol)} total volume`].filter(Boolean).join(' · ')), w.note && h('p', { style: 'white-space:pre-wrap' }, w.note), muscleMap(G.worked(w.items, find)),
      recs.length ? h('div', null, h('h2', { style: 'margin-bottom:.6rem' }, 'New bests'), h('div.recs', { tabindex: 0, role: 'group', 'aria-label': 'New bests' }, recs.map(r => h('div.rec', null, h('small', null, LABEL[r.type]), h('b', null, r.type === 'reps' ? `${r.value} reps` : r.type === 'weight' ? exact(r.value) : lbs(r.value)), r.name)))) : '',
      h('div', null, h('h2', null, 'Exercises'), w.items.map(it => h('button.item', { type: 'button', onclick: () => progress(it.name) }, h('span', null, it.name, h('small', null, G.doneSets(it).map(setText).join(', ') + (G.top(it) ? ' ' + unit : ''))), h('span.mac', null, G.volume(it) ? lbs(G.volume(it)) : '')))),
      btn('Done', () => d.close(), 'main', { style: 'width:100%' }),
      !isNew && h('div.row', null, btn('Edit session', async () => { if (S.active) return toast('Finish your current session first.'); S.active = structuredClone(w); await keep(); d.close(); render(); scrollTo(0, 0); }, 'grow'),
        btn('Delete session', async () => { if (await confirmBox('Delete this session?', `${w.name} on ${date(w)} will be removed for good.`, 'Delete session')) { S.workouts = S.workouts.filter(x => x.id !== w.id); await save('workouts', S.workouts); d.close(); render(); } }, 'grow'))));
  }
  function progress(name) {
    const hs = G.history(S.workouts, name), box = h('div.stack'), weighted = hs.some(x => G.top(x.it)); let mode = weighted ? 'top' : 'reps';
    const MODES = weighted ? [['top', 'Heaviest set'], ['one', 'Est. max'], ['vol', 'Volume']] : [['reps', 'Total reps']], val = it => mode === 'top' ? show(G.top(it)) : mode === 'one' ? show(G.oneRep(it)) : mode === 'vol' ? show(G.volume(it)) : G.doneSets(it).reduce((n, s) => n + s.r, 0);
    const draw = () => {
      const head = h('p', { 'aria-live': 'polite' }), say = i => head.replaceChildren(h('b', null, `${r1(val(hs[i].it))} ${mode === 'reps' ? 'reps' : unit}`), ` · ${date(hs[i].w)}`); say(hs.length - 1);
      box.replaceChildren(...[MODES.length > 1 && h('div.seg', { role: 'group', 'aria-label': 'Measure' }, MODES.map(([k, t]) => btn(t, () => { mode = k; draw(); }, '', { 'aria-pressed': String(k === mode) }))), head,
        lineChart(hs.map(x => ({ x: x.w.start, y: val(x.it), label: on(x.w.start) })), { pick: say, label: `${name}, progress by session`, fmt: r0 }),
        mode === 'one' && h('p.note', null, 'The most you could likely lift once, worked out from your sets. It’s an estimate, so don’t load the bar to it without a spotter.'),
        h('h2', null, 'Sessions'), h('div', null, [...hs].reverse().map(x => h('div.item', null, h('span', null, date(x.w)), h('span', { style: 'text-align:right' }, G.doneSets(x.it).map(setText).join(', ')))))].filter(Boolean));
    };
    draw(); sheet(name, box);
  }

  // ----- bringing in history from another app -----
  function importSheet() {
    const file = h('input', { type: 'file', accept: '.csv,.tsv,.txt,.json,text/csv,text/plain,text/tab-separated-values,application/json', hidden: true, onchange: async ev => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
      try { if (f.size > 3e7) throw new Error('That file is too big to be a workout export.'); const got = readExport(await f.text()); d.close(); preview(got); } catch (e) { toast(e.message); }
    } });
    const how = (app, text) => h('div.item', null, h('span', null, app, h('small', null, text)));
    const d = sheet('Import workouts', h('div.stack', null, h('p', null, 'Export your history from your other app, save the file to your phone, then choose it here.'),
      h('div', null, how('Strong', 'In its settings, export your data as CSV.'), how('Hevy', 'Profile, Settings, Export & Import Data, then export your workouts.'), how('Iron', 'Settings, Backup & Export, Workout Data, then JSON.'), how('FitNotes', 'Settings, then export your workouts to CSV.')),
      btn('Choose file', () => file.click(), 'main', { style: 'width:100%' }), file, h('p.note', null, 'You’ll see what’s in the file before anything is added.')));
  }
  function preview(got) {
    let from = unit, replace = false; const box = h('div.stack'), plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`, day = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const draw = () => {
      const { workouts, exercises, names } = convert(got, from, S.exercises), have = new Set(S.workouts.map(w => w.id)), fresh = workouts.filter(w => !have.has(w.id)), again = workouts.length - fresh.length, add = replace ? workouts : fresh;
      const best = new Map(); for (const w of workouts) for (const it of w.items) best.set(it.name, Math.max(best.get(it.name) || 0, G.top(it)));
      const heavy = [...best].filter(b => b[1]).sort((a, b) => b[1] - a[1]).slice(0, 3), renamed = [...names].filter(([a, b]) => a !== b);
      fill(box, h('p', null, h('b', null, `${plural(workouts.length, 'session')} from ${got.app}`), h('br'), `${day(workouts[0].start)} to ${day(workouts.at(-1).start)}, ${plural(best.size, 'exercise')}`),
        got.asks && h('div.stack', null, h('h2', null, 'Which unit did you use there?'), h('p.note', null, 'The file doesn’t say. Check that your heaviest sets below look right.'),
          h('div.seg', { role: 'group', 'aria-label': 'Unit in the file' }, ['lb', 'kg'].map(u => btn(u, () => { from = u; draw(); box.querySelector('.seg [aria-pressed=true]').focus(); }, '', { 'aria-pressed': String(u === from) })))),
        heavy.length > 0 && h('div', null, h('h2', null, 'Heaviest sets'), heavy.map(([n, w]) => h('div.item', null, h('span', null, n), h('span.mac', null, exact(w))))),
        got.timed + got.bad > 0 && h('p.note', null, [got.timed > 0 && `${plural(got.timed, 'cardio or timed set')} left out, since the gym log tracks weight and reps.`, got.bad > 0 && `${plural(got.bad, 'row')} left out because the date, weight or reps couldn’t be read.`].filter(Boolean).join(' ')),
        renamed.length > 0 && h('details', null, h('summary', null, `${plural(renamed.length, 'exercise')} matched to this app’s names`), renamed.map(([a, b]) => h('div.item', null, h('span', null, a), h('span', { style: 'text-align:right' }, b)))),
        exercises.length > 0 && h('details', null, h('summary', null, `${plural(exercises.length, 'exercise')} will be added to your list`), h('p.note', null, 'The muscle is a guess from the name.'), exercises.map(e => h('div.item', null, h('span', null, e.name), h('span', null, e.main.map(m => G.MUSCLES[m]).join() || 'Not known')))),
        again > 0 && h('label.check', null, h('input', { type: 'checkbox', checked: replace, onchange: e => { replace = e.target.checked; draw(); box.querySelector('[type=checkbox]').focus(); } }), h('span', null, `Replace the ${plural(again, 'session')} you already imported`, h('small', null, 'Use this if you picked the wrong unit. Edits you made to them here are lost.'))),
        add.length ? btn(`Import ${plural(add.length, 'session')}`, () => bring(add, exercises), 'main', { style: 'width:100%' }) : h('p', null, 'You’ve already imported everything in this file.'));
    };
    const bring = async (add, exercises) => {
      const before = [S.workouts, S.exercises], ids = new Set(add.map(w => w.id)), used = new Set(add.flatMap(w => w.items.map(i => i.name)));
      const put = async (w, e) => { S.workouts = w; S.exercises = e; return await save('exercises', e) && await save('workouts', w); };
      if (!await put([...before[0].filter(w => !ids.has(w.id)), ...add].sort((a, b) => a.start - b.start), [...before[1], ...exercises.filter(e => used.has(e.name))])) return void await put(...before);
      const after = S.workouts; d.close(); render();
      toast(`${plural(add.length, 'session')} imported.`, 'Undo', async () => { if (S.workouts !== after) return toast('You’ve logged something since, so this can’t be undone.'); await put(...before); render(); });
    };
    draw(); const d = sheet('Check your import', box);
  }

  /** Turns past sessions into workouts you can start, so they don't have to be typed in again. */
  function fromPast() {
    const main = n => { const e = find(n); return e?.main.length ? e.main : find(likeOf(n))?.main || []; };
    const all = G.daysFrom(S.workouts, main), usual = all.some(x => x.count > 1), found = all.slice(0, 20).map(x => ({ ...x, on: x.count > 1 || !usual, old: S.routines.find(r => r.name.trim().toLowerCase() === x.name.toLowerCase()) }));
    const go = btn('', async () => {
      const before = S.routines, pick = found.filter(x => x.on), made = new Map(pick.map(x => [x.old?.id || uid(), x]));
      const next = [...before.map(r => made.has(r.id) ? { ...r, exercises: made.get(r.id).exercises, days: r.days.length ? r.days : made.get(r.id).days } : r), ...[...made].filter(([, x]) => !x.old).map(([id, x]) => ({ id, name: x.name, days: x.days, exercises: x.exercises }))];
      if (!await save('routines', next)) return; S.routines = next; d.close(); render();
      toast(`${pick.length} gym ${pick.length === 1 ? 'day' : 'days'} ready.`, 'Undo', async () => { if (S.routines !== next) return toast('You’ve changed your gym days since, so this can’t be undone.'); S.routines = before; await save('routines', before); render(); });
    }, 'main', { style: 'width:100%' });
    const say = () => { const n = found.filter(x => x.on).length; go.textContent = `Add ${n} gym ${n === 1 ? 'day' : 'days'}`; go.disabled = !n; }; say();
    const d = sheet('Your gym days', h('div.stack', null, found.length ? [h('p', null, 'Worked out from your past sessions. Pick the ones you want. You can rename them or change the lifts after.'),
      found.map(x => h('label.check', null, h('input', { type: 'checkbox', checked: x.on, onchange: e => { x.on = e.target.checked; say(); } }), h('span', null, x.name, h('small', null, [`${x.count} ${x.count === 1 ? 'session' : 'sessions'}`, x.days.map(i => DOW[i]).join(', '), x.old && 'replaces the lifts in the one you have'].filter(Boolean).join(' · ')), h('small', null, x.exercises.join(', '))))), go]
      : h('p', null, 'There aren’t any past sessions to work from yet. Import them or log one first.')));
  }

  // ----- the tab itself -----
  const [clockRow, restBar] = S.active && !S.active.end ? timers() : [];
  if (S.active) return [h('div.row.between', { style: 'margin-bottom:.4rem' }, h('h1', null, S.active.name), btn('Discard', async () => { if (await confirmBox(S.active.end ? 'Discard your changes?' : 'Discard this session?', S.active.end ? 'The session goes back to how it was.' : 'The sets you’ve entered will be lost.', 'Discard')) { S.active = null; await keep(); render(); } }, 'text')),
    h('p.note', null, 'Tick each set when it’s done. This is saved as you go.'), ...(S.active.end ? [] : [clockRow]), h('div.stack', null, details(), S.active.items.map(exerciseCard), btn('Add exercise', () => picker(async n => { if (S.active.items.some(i => i.name === n)) return toast('That’s already in this session.'); S.active.items.push(fresh(n)); await keep(); render(); }), '', { style: 'width:100%' }), btn('Finish session', finish, 'main', { style: 'width:100%' })), ...(S.active.end ? [] : [restBar])];
  const dow = new Date().getDay(), plans = [...S.routines].sort((a, b) => b.days.includes(dow) - a.days.includes(dow)), done = [...S.workouts].sort((a, b) => b.start - a.start);
  const lifts = [...new Set(done.flatMap(w => w.items.map(i => i.name)))];
  /** Long lists start short, with a button for the rest. */
  const long = (all, n, row) => { const box = h('div', null, all.slice(0, n).map(row)); if (all.length > n) box.append(btn(`Show all ${all.length.toLocaleString()}`, () => box.replaceChildren(...all.map(row)), 'text')); return box; };
  const weekChart = () => { const wk = G.weekly(S.workouts, C.dayKey()), say = h('p.note', { 'aria-live': 'polite' }), tell = i => say.textContent = `${wk[i].count} ${wk[i].count === 1 ? 'session' : 'sessions'}, ${i === wk.length - 1 ? 'this week' : 'week of ' + on(wk[i].from + 'T12:00')}`; tell(wk.length - 1);
    return h('div', null, say, stackChart(wk.map(x => ({ label: on(x.from + 'T12:00'), parts: [{ cls: 'mc', value: x.count }] })), { pick: tell, label: 'Sessions per week, last 8 weeks', least: 4 })); };
  return [h('h1.title', null, 'Gym'),
    ...plans.map(p => h('div.plan', null, h('div.row.between', null, h('h2', null, p.name), btn('Edit', () => planSheet(p), 'text', { 'aria-label': `Edit ${p.name}` })), h('p.note', null, [p.days.includes(dow) ? 'Today' : p.days.slice().sort((a, b) => (a || 7) - (b || 7)).map(i => DOW[i]).join(', '), `${p.exercises.length} exercises`].filter(Boolean).join(' · ')), btn(`Start ${p.name}`, () => start(p.name, p.exercises), p.days.includes(dow) ? 'main' : '', { style: 'width:100%;margin-top:.7rem' }))),
    !plans.length && h('div.stack', { style: 'margin-bottom:.8rem' }, guy('lift', 'guy.block'), h('p', null, 'Set up a workout for each of your gym days, then start it from here.'), done.length > 0 && btn('Make them from my past sessions', fromPast, 'main', { style: 'width:100%' }), btn('Start with push, pull and legs', async () => { S.routines = STARTERS.map(([name, exercises]) => ({ id: uid(), name, days: [], exercises: [...exercises] })); await save('routines', S.routines); render(); toast('Added. Edit them to fit your gym and pick days.'); }, done.length ? '' : 'main', { style: 'width:100%' })),
    h('div.row', null, btn('New workout', () => planSheet(), 'grow'), btn('Empty session', () => start('Workout', []), 'grow')), btn('Import from another app', importSheet, 'text'), plans.length > 0 && done.length > 0 && btn('Make gym days from past sessions', fromPast, 'text'),
    done.length && h('h2.sec', null, 'Sessions per week'), done.length && weekChart(),
    lifts.length && h('h2.sec', null, 'Progress by exercise'), lifts.length && long(lifts, 40, n => { const l = G.history(S.workouts, n).at(-1).it; return h('button.item', { type: 'button', onclick: () => progress(n) }, h('span', null, n), h('span.mac', null, G.top(l) ? exact(G.top(l)) : `${G.doneSets(l).reduce((a, s) => a + s.r, 0)} reps`)); }),
    done.length && h('h2.sec', null, 'Past sessions'), done.length && long(done, 100, w => h('button.item', { type: 'button', onclick: () => summary(w) }, h('span', null, w.name, h('small', null, `${date(w)} · ${w.items.length} ${w.items.length === 1 ? 'exercise' : 'exercises'}`))))].filter(Boolean);
}
