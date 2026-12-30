import * as C from './core.js';
import * as G from './gym.js';
import { fill, uid, r0, r1, h, v, btn, field, toast, save, sheet, confirmBox, lineChart, guy } from './ui.js';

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
function figure(parts, hit, cx, name) {
  const half = flip => v('g', { transform: `translate(${cx} 0)${flip ? ' scale(-1 1)' : ''}` }, v('path', { d: SKIN, class: 'skin' }), Object.entries(parts).map(([m, d]) => v('path', { d, class: 'm' + (hit[m] ? ' m' + hit[m] : '') })));
  return [half(false), half(true), v('text', { x: cx, y: 212, 'text-anchor': 'middle', class: 'tick' }, name)];
}
function muscleMap(hit) {
  const names = n => Object.keys(hit).filter(m => hit[m] === n).map(m => G.MUSCLES[m]).join(', ');
  return h('div.stack', null, v('svg', { viewBox: '0 0 200 218', class: 'body', role: 'img', 'aria-label': `Muscles worked. Main: ${names(2) || 'none'}. Helping: ${names(1) || 'none'}.` }, figure(FRONT, hit, 50, 'Front'), figure(BACK, hit, 150, 'Back')),
    h('div.key', null, h('span', null, h('i', { style: 'background:var(--k)' }), 'Main'), h('span', null, h('i', { style: 'background:#4560ab' }), 'Helping')));
}

export function gymScreen({ S, render }) {
  const unit = S.settings.unit, show = kg => unit === 'lb' ? kg / G.LB : kg, store = x => unit === 'lb' ? x * G.LB : x;
  const lbs = kg => `${r0(show(kg))} ${unit}`, exact = kg => `${r1(show(kg))} ${unit}`;
  const all = () => [...S.exercises, ...G.EXERCISES], find = n => all().find(e => e.name === n);
  const date = w => new Date(w.start).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const setText = s => (s.w ? `${r1(show(s.w))} × ${s.r}` : `${s.r} reps`);
  const keep = () => save('active', S.active);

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
        const tickB = btn('✓', async () => { if (!s.done && !(s.r > 0)) { reps.focus(); return toast('Enter the reps first.'); } s.done = !s.done; tickB.setAttribute('aria-pressed', s.done); await keep(); if (s.done) toast(it.sets.every(x => x.done) ? `${it.name}: all sets done.` : `Set ${i + 1} done.`, null, null, 'lift'); }, 'tick-btn', { 'aria-pressed': String(!!s.done), 'aria-label': `Set ${i + 1} done` });
        const num = (key, val, label, max, conv) => h('input', { type: 'text', inputmode: key === 'w' ? 'decimal' : 'numeric', value: val || '', 'aria-label': `Set ${i + 1} ${label}`, onfocus: e => e.target.select(), onchange: e => {
          const x = e.target.value.trim() ? C.num(e.target.value, max) : 0; if (x == null || (key === 'r' && !Number.isInteger(x))) { e.target.value = val || ''; return toast(key === 'r' ? 'Reps should be a whole number.' : 'Enter a weight.'); }
          s[key] = conv(x); val = x; if (key === 'r' && !x && s.done) { s.done = false; tickB.setAttribute('aria-pressed', 'false'); } keep(); } });
        const reps = num('r', s.r, 'reps', 1000, x => x);
        return h('div.gset', null, String(i + 1), num('w', s.w ? Math.round(show(s.w) * 100) / 100 : '', 'weight', 2000, store), reps, tickB);
      }),
      h('div.row', { style: 'margin-top:.6rem' }, btn('Add set', async () => { const l = it.sets.at(-1); it.sets.push({ w: l?.w || 0, r: l?.r || 0, done: false }); await keep(); draw(); }, 'grow'), it.sets.length > 1 && btn('Remove last set', async () => { it.sets.pop(); await keep(); draw(); }, 'grow')));
    draw(); return box;
  }
  async function finish() {
    const items = S.active.items.map(i => ({ ...i, sets: G.doneSets(i) })).filter(i => i.sets.length), left = S.active.items.reduce((n, i) => n + i.sets.filter(s => !s.done).length, 0);
    if (!items.length) return toast('Tick at least one set first, or discard the session.');
    if (left && !await confirmBox('Finish session?', `${left} ${left === 1 ? 'set isn’t' : 'sets aren’t'} ticked and won’t be saved.`, 'Finish')) return;
    const w = { ...S.active, items, end: S.active.end || Date.now() }, before = S.workouts;
    S.workouts = [...before.filter(x => x.id !== w.id), w];
    if (!await save('workouts', S.workouts)) { S.workouts = before; return; }
    S.active = null; await keep(); render(); summary(w, true);
  }
  function summary(w, isNew) {
    const recs = G.records(w, S.workouts), min = Math.round((w.end - w.start) / 60000), vol = w.items.reduce((s, i) => s + G.volume(i), 0), LABEL = { weight: 'Heaviest set', volume: 'Most volume', reps: 'Most reps' };
    const d = sheet(isNew ? 'Workout complete' : w.name, h('div.stack', null, isNew && guy(recs.length ? 'best' : 'lift', recs.length ? 'guy.block.blue' : 'guy.block'), h('p.note', null, [date(w), min > 0 && min < 600 && `${min} min`, vol > 0 && `${lbs(vol)} total volume`].filter(Boolean).join(' · ')), muscleMap(G.worked(w.items, find)),
      recs.length ? h('div', null, h('h2', { style: 'margin-bottom:.6rem' }, 'New bests'), h('div.recs', { tabindex: 0, role: 'group', 'aria-label': 'New bests' }, recs.map(r => h('div.rec', null, h('small', null, LABEL[r.type]), h('b', null, r.type === 'reps' ? `${r.value} reps` : r.type === 'weight' ? exact(r.value) : lbs(r.value)), r.name)))) : '',
      h('div', null, h('h2', null, 'Exercises'), w.items.map(it => h('button.item', { type: 'button', onclick: () => progress(it.name) }, h('span', null, it.name, h('small', null, G.doneSets(it).map(setText).join(', ') + (G.top(it) ? ' ' + unit : ''))), h('span.mac', null, G.volume(it) ? lbs(G.volume(it)) : '')))),
      btn('Done', () => d.close(), 'main', { style: 'width:100%' }),
      !isNew && h('div.row', null, btn('Edit session', async () => { if (S.active) return toast('Finish your current session first.'); S.active = structuredClone(w); await keep(); d.close(); render(); scrollTo(0, 0); }, 'grow'),
        btn('Delete session', async () => { if (await confirmBox('Delete this session?', `${w.name} on ${date(w)} will be removed for good.`, 'Delete session')) { S.workouts = S.workouts.filter(x => x.id !== w.id); await save('workouts', S.workouts); d.close(); render(); } }, 'grow'))));
  }
  function progress(name) {
    const hs = G.history(S.workouts, name), box = h('div.stack'), weighted = hs.some(x => G.top(x.it)); let mode = weighted ? 'top' : 'reps';
    const MODES = weighted ? [['top', 'Heaviest set'], ['vol', 'Volume']] : [['reps', 'Total reps']], val = it => mode === 'top' ? show(G.top(it)) : mode === 'vol' ? show(G.volume(it)) : G.doneSets(it).reduce((n, s) => n + s.r, 0);
    const draw = () => {
      const head = h('p', { 'aria-live': 'polite' }), say = i => head.replaceChildren(h('b', null, `${r1(val(hs[i].it))} ${mode === 'reps' ? 'reps' : unit}`), ` · ${date(hs[i].w)}`); say(hs.length - 1);
      box.replaceChildren(...[MODES.length > 1 && h('div.seg', { role: 'group', 'aria-label': 'Measure' }, MODES.map(([k, t]) => btn(t, () => { mode = k; draw(); }, '', { 'aria-pressed': String(k === mode) }))), head,
        lineChart(hs.map(x => ({ x: x.w.start, y: val(x.it), label: new Date(x.w.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) })), { pick: say, label: `${name}, progress by session`, fmt: r0 }),
        h('h2', null, 'Sessions'), h('div', null, [...hs].reverse().map(x => h('div.item', null, h('span', null, date(x.w)), h('span', { style: 'text-align:right' }, G.doneSets(x.it).map(setText).join(', ')))))].filter(Boolean));
    };
    draw(); sheet(name, box);
  }

  // ----- the tab itself -----
  if (S.active) return [h('div.row.between', { style: 'margin-bottom:.4rem' }, h('h1', null, S.active.name), btn('Discard', async () => { if (await confirmBox(S.active.end ? 'Discard your changes?' : 'Discard this session?', S.active.end ? 'The session goes back to how it was.' : 'The sets you’ve entered will be lost.', 'Discard')) { S.active = null; await keep(); render(); } }, 'text')),
    h('p.note', { style: 'margin-bottom:1rem' }, 'Tick each set when it’s done. This is saved as you go.'), h('div.stack', null, S.active.items.map(exerciseCard), btn('Add exercise', () => picker(async n => { if (S.active.items.some(i => i.name === n)) return toast('That’s already in this session.'); S.active.items.push(fresh(n)); await keep(); render(); }), '', { style: 'width:100%' }), btn('Finish session', finish, 'main', { style: 'width:100%' }))];
  const dow = new Date().getDay(), plans = [...S.routines].sort((a, b) => b.days.includes(dow) - a.days.includes(dow)), done = [...S.workouts].sort((a, b) => b.start - a.start);
  const lifts = [...new Set(done.flatMap(w => w.items.map(i => i.name)))];
  return [h('h1.title', null, 'Gym'),
    ...plans.map(p => h('div.plan', null, h('div.row.between', null, h('h2', null, p.name), btn('Edit', () => planSheet(p), 'text', { 'aria-label': `Edit ${p.name}` })), h('p.note', null, [p.days.includes(dow) ? 'Today' : p.days.slice().sort((a, b) => (a || 7) - (b || 7)).map(i => DOW[i]).join(', '), `${p.exercises.length} exercises`].filter(Boolean).join(' · ')), btn(`Start ${p.name}`, () => start(p.name, p.exercises), p.days.includes(dow) ? 'main' : '', { style: 'width:100%;margin-top:.7rem' }))),
    !plans.length && h('div.stack', { style: 'margin-bottom:.8rem' }, guy('lift', 'guy.block'), h('p', null, 'Set up a workout for each of your gym days, then start it from here.'), btn('Start with push, pull and legs', async () => { S.routines = STARTERS.map(([name, exercises]) => ({ id: uid(), name, days: [], exercises: [...exercises] })); await save('routines', S.routines); render(); toast('Added. Edit them to fit your gym and pick days.'); }, 'main', { style: 'width:100%' })),
    h('div.row', null, btn('New workout', () => planSheet(), 'grow'), btn('Empty session', () => start('Workout', []), 'grow')),
    lifts.length && h('h2.sec', null, 'Progress by exercise'), lifts.length && h('div', null, lifts.slice(0, 40).map(n => { const l = G.history(S.workouts, n).at(-1).it; return h('button.item', { type: 'button', onclick: () => progress(n) }, h('span', null, n), h('span.mac', null, G.top(l) ? exact(G.top(l)) : `${G.doneSets(l).reduce((a, s) => a + s.r, 0)} reps`)); })),
    done.length && h('h2.sec', null, 'Past sessions'), done.length && h('div', null, done.slice(0, 100).map(w => h('button.item', { type: 'button', onclick: () => summary(w) }, h('span', null, w.name, h('small', null, `${date(w)} · ${w.items.length} ${w.items.length === 1 ? 'exercise' : 'exercises'}`)))))].filter(Boolean);
}
