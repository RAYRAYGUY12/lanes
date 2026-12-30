import * as C from './core.js';
import * as db from './store.js';
import * as G from './gym.js';
import { $, fill, uid, r0, r1, h, btn, field, grams, toast, save, sheet, confirmBox, closeAll, icon, stackChart } from './ui.js';
import { gymScreen } from './gymview.js';

const APP = 'Lanes', MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'], NAMES = { p: 'Protein', c: 'Carbs', f: 'Fat' };
const DEFAULTS = { hideCal: true, mode: 'maintain', training: { p: null, c: null, f: null }, rest: { p: null, c: null, f: null }, bulkAdd: { p: 0, c: 50, f: 0 }, aiKey: '', unit: 'lb', mapView: 'consumed' };
const GYM = () => ({ weights: {}, workouts: [], routines: [], exercises: [], active: null });
const S = { settings: DEFAULTS, days: {}, foods: {}, meals: [], ...GYM() };
const showCal = () => !S.settings.hideCal;
let tab = 'dash', view = null, usda = null; // view: null follows the real date, even past midnight

// ---------- data ----------
const curKey = () => view || C.dayKey();
const day = k => S.days[k] || { type: 'training', entries: [] };
const targetFor = k => { const d = S.days[k]; return k < C.dayKey() && d && 'target' in d ? d.target : C.targets(S.settings, day(k).type); };
function saveDay(k, d) {
  d.target = k < C.dayKey() && S.days[k] && 'target' in S.days[k] ? S.days[k].target : C.targets(S.settings, d.type);
  S.days[k] = d; return save('day:' + k, d);
}
const addEntries = (k, list) => { const d = day(k); return saveDay(k, { ...d, entries: [...d.entries, ...list.map(e => ({ ...e, id: uid() }))] }); };
const slim = ({ id, src, name, full, code, per100, portions, checked }) => ({ id, src, name, full, code, per100: { ...per100 }, portions, checked });
const guessMeal = () => { const x = new Date().getHours(); return x < 11 ? MEALS[0] : x < 16 ? MEALS[1] : x < 22 ? MEALS[2] : MEALS[3]; };
async function load() {
  const o = await db.all();
  Object.assign(S, { settings: { ...DEFAULTS, ...o.settings }, foods: o.foods || {}, meals: o.meals || [], days: {} });
  for (const [k, d] of Object.entries(GYM())) S[k] = o[k] ?? d;
  for (const k in o) if (k.startsWith('day:')) S.days[k.slice(4)] = o[k];
}
async function foods() {
  if (!usda) {
    const r = await fetch('foods.json');
    if (!r.ok) throw new Error('The food list did not load. Check your connection and reopen the app.');
    usda = (await r.json()).map(C.usdaFood);
  }
  return [...Object.values(S.foods).map(f => ({ ...f, boost: 30 })), ...usda];
}
function recents() {
  const seen = new Map();
  for (const k of Object.keys(S.days).sort().reverse()) {
    for (const e of [...S.days[k].entries].reverse()) if (!seen.has(e.food.id)) seen.set(e.food.id, e);
    if (seen.size >= 25) break;
  }
  return [...seen.values()].slice(0, 25);
}

// ---------- shared pieces ----------
const mac = m => h('span.mac', { 'aria-label': `${r0(m.p)} protein, ${r0(m.c)} carbs, ${r0(m.f)} fat` }, C.MACROS.map(x => h('b.' + x.toUpperCase(), null, r0(m[x]))));
const item = (name, sub, m, onclick) => h('button.item', { type: 'button', onclick }, h('span', null, name, h('small', null, sub)), m && mac(m));
const cal = m => showCal() ? ` · ${r0(m.k)} cal` : '';
const amount = e => e.portion ? `${r1(e.qty)} × ${e.portion.replace(/ \([\d.,]+ ?g\)$/, '')} (${r0(e.grams)} g)` : `${r1(e.grams)} g`;
const SRC = { usda: 'USDA', off: 'Open Food Facts', mine: 'Your food' };
const seg = (opts, cur, on, label) => h('div.seg', { role: 'group', 'aria-label': label }, opts.map(([v, t]) => btn(t, () => on(v), '', { 'aria-pressed': String(v === cur) })));
function lane(x, eaten, goal) {
  const left = goal == null ? null : goal - eaten, over = left != null && Math.round(left) < 0;
  return h('div.lane.' + x.toUpperCase(), null,
    h('div.row.between', { style: 'align-items:flex-end' },
      h('div', null, h('span.big', null, r0(goal == null ? eaten : Math.abs(left))), h('span.unit', null, goal == null ? 'g eaten' : over ? 'g over' : 'g left')),
      h('div.name', null, NAMES[x], goal != null && h('span', null, `${r0(eaten)} of ${r0(goal)} g`))),
    h('div.water', { 'aria-hidden': 'true' }, h('i', { style: `width:${goal ? Math.min(100, eaten / goal * 100) : 0}%` })));
}

// ---------- screens ----------
const go = (t, k = null) => { tab = t; view = k; render(); scrollTo(0, 0); };
function render() {
  const link = (k, t) => h('button', { type: 'button', onclick: () => go(k), 'aria-current': tab === k ? 'page' : null }, icon(k), t);
  $('#nav').replaceChildren(link('dash', 'Dashboard'), link('log', 'Food log'), h('button.plus', { type: 'button', onclick: () => addSheet(), 'aria-label': 'Add food' }, icon('plus')), link('gym', 'Gym'), link('more', 'Settings'));
  $('#view').replaceChildren(...{ dash: dashboard, log: today, gym: () => gymScreen({ S, render }), more: settings }[tab]());
}

// ---------- dashboard ----------
const LET = { p: 'P', c: 'C', f: 'F', k: 'cal' };
const rowsShown = () => showCal() ? ['k', ...C.MACROS] : C.MACROS;
const withCal = g => g && { ...g, k: C.kcalFromMacros(g) };
function weekGrid() {
  const now = C.dayKey(), mon = C.shiftDay(now, -((new Date().getDay() + 6) % 7)), ks = [0, 1, 2, 3, 4, 5, 6].map(i => C.shiftDay(mon, i));
  const data = ks.map(k => ({ k, t: C.total(day(k).entries), g: withCal(targetFor(k)) })), cur = data.find(d => d.k === now), left = S.settings.mapView === 'remaining';
  // Without targets, bars scale to the biggest day so the week still compares.
  const scale = x => Math.max(1, ...data.map(d => d.g ? 0 : d.t[x]));
  return h('div', null, h('div.week', null,
    h('div.days', null, data.map(d => h('button.dcol', { type: 'button', 'aria-current': d.k === now ? 'date' : null, 'aria-label': `${dayName(d.k)}: ${rowsShown().map(x => `${r0(d.t[x])} ${x === 'k' ? 'calories' : NAMES[x]}`).join(', ')}. Open log`, onclick: () => go('log', d.k === now ? null : d.k) },
      rowsShown().map(x => { const full = d.g ? d.g[x] * 1.25 : scale(x), val = d.t[x]; return h('span.cell.' + x.toUpperCase(), null, h('i', { style: `height:${full ? Math.min(100, val / full * 100) : 0}%` }), d.g && h('u')); }), h('span.dow', null, new Date(d.k + 'T12:00').toLocaleDateString(undefined, { weekday: 'narrow' }))))),
    h('div.nums', null, rowsShown().map(x => { const g = cur.g?.[x], t = cur.t[x], rem = g - t; return h('div', null, h('b', null, `${r0(left && g != null ? Math.abs(rem) : t)} ${LET[x]}`), h('small', null, g == null ? 'today' : left ? (Math.round(rem) < 0 ? 'over' : 'left') : `of ${r0(g)}`)); }), h('span.dow'))),
    h('div.pill', null, seg([['consumed', 'Eaten'], ['remaining', 'Left']], S.settings.mapView, async mapView => { S.settings = { ...S.settings, mapView }; await save('settings', S.settings); render(); }, 'Show')));
}
const card = (title, sub, body, onclick) => h('button.card', { type: 'button', onclick }, h('span.ct', null, title), h('small', null, sub), body);
function habit(cls, hit) {
  const now = C.dayKey(), ks = Array.from({ length: 30 }, (_, i) => C.shiftDay(now, i - 29)), n = ks.slice(-7).filter(hit).length;
  return [h('span.dots.' + cls, { 'aria-hidden': 'true' }, ks.map(k => h(hit(k) ? 'i.on' : 'i'))), h('span.cf', null, h('b', null, String(n)), n === 1 ? ' day this week' : ' days in the last 7')];
}
function dashboard() {
  const now = C.dayKey(), t = C.total(day(now).entries), goal = targetFor(now), wk = C.buckets(S.days, C.shiftDay(now, -6), now, 1), any = Object.values(S.days).some(d => d.entries.length);
  const page2 = h('div', null, h('h2', null, 'Today'), h('div.lanes', { style: 'margin:0' }, C.MACROS.map(x => lane(x, t[x], goal?.[x]))));
  const dots = h('div.pager', { 'aria-hidden': 'true' }, h('i.on'), h('i'));
  const pages = h('div.pages', { tabindex: 0, role: 'group', 'aria-label': 'This week and today, swipe to switch', onscroll: e => { const i = Math.round(e.target.scrollLeft / e.target.clientWidth); [...dots.children].forEach((d, j) => d.classList.toggle('on', i === j)); } }, h('div', null, h('h2', null, 'This week'), weekGrid()), page2);
  const fuel = C.fuelCheck(S.days, S.weights, S.settings, now), max = Math.max(1, ...wk.map(b => b.p + b.c + b.f));
  const trained = new Set(S.workouts.map(w => w.day));
  return [
    h('p.date', null, new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })), h('h1.title', null, 'Dashboard'),
    h('div.panel', null, pages, dots),
    !goal && h('p.warn', null, 'Set your protein, carb and fat targets to see what’s left each day. ', btn('Set targets', () => go('more'), 'text')),
    h('h2.sec', null, 'Insights'),
    h('div.cards', null,
      card('Nutrition', 'Last 7 days', h('span.mini', { 'aria-hidden': 'true' }, wk.map(b => h('span', null, ['f', 'c', 'p'].map(x => h('i.' + x.toUpperCase(), { style: `height:${b[x] / max * 100}%` }))))), nutritionSheet),
      card('Fuel check', fuel.status === 'learning' ? 'Learning' : 'Last 4 weeks', h('span.verdict', null, FUEL[fuel.status].short(fuel)), fuelSheet)),
    h('h2.sec', null, 'Habits'),
    h('div.cards', null, card('Food logging', 'Last 30 days', habit('fd', k => day(k).entries.length > 0), () => go('log')), card('Gym', 'Last 30 days', habit('gy', k => trained.has(k)), () => go('gym'))),
    h('div.dock', null, h('button.searchbar', { type: 'button', onclick: () => addSheet() }, 'Search for a food'), h('button', { type: 'button', 'aria-label': 'Scan barcode', onclick: () => scanSheet(C.dayKey()) }, icon('scan'))),
    !any && h('p.note', { style: 'margin-top:1rem' }, 'Log your first food and this page fills in.')].filter(Boolean);
}
function nutritionSheet() {
  const RANGES = [['7', '1W'], ['30', '1M'], ['90', '3M'], ['180', '6M'], ['365', '1Y'], ['all', 'All']]; let range = '30';
  const box = h('div.stack'), now = C.dayKey(), short = k => new Date(k + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const draw = () => {
    const logged = Object.keys(S.days).filter(k => S.days[k].entries.length && k <= now).sort(), n = range === 'all' ? Math.max(7, C.daysBetween(logged[0] || now, now) + 1) : +range;
    const bs = C.buckets(S.days, C.shiftDay(now, 1 - n), now, n <= 31 ? 1 : n <= 200 ? 7 : 30), has = bs.filter(b => b.n), tot = has.reduce((s, b) => s + b.n, 0), avg = C.ZERO();
    for (const b of has) for (const x in avg) avg[x] += b[x] * b.n / tot;
    const head = h('div'), name = b => b.from === b.to ? short(b.from) : `${short(b.from)} – ${short(b.to)}`;
    const say = (m, title, sub) => head.replaceChildren(h('p.note', null, h('b', null, title), sub ? ` · ${sub}` : ''), result(m));
    say(avg, 'Daily average', `${tot} logged ${tot === 1 ? 'day' : 'days'}`);
    box.replaceChildren(head, has.length ? stackChart(bs.map(b => ({ label: short(b.from), parts: ['f', 'c', 'p'].map(x => ({ cls: 'm' + x, value: b[x] })) })), { label: 'Grams of protein, carbs and fat over time', pick: i => bs[i].n ? say(bs[i], name(bs[i]), bs[i].from === bs[i].to ? '' : `average of ${bs[i].n} logged`) : say(C.ZERO(), name(bs[i]), 'nothing logged') }) : h('p', null, 'Nothing logged in this range.'),
      h('p.note', null, 'Grams per day. Tap a bar for its numbers.'), seg(RANGES, range, x => { range = x; draw(); }, 'Range'),
      has.length ? h('details', null, h('summary', null, 'See as a list'), [...has].reverse().map(b => h('div.item', null, h('span', null, name(b)), mac(b)))) : '');
  };
  draw(); sheet('Nutrition', box);
}

// ---------- fuel check ----------
const FUEL = {
  learning: { short: f => f.noisy ? 'Weigh-ins vary too much' : f.weighIns ? `${Math.min(f.weighIns, 6)} of 6 weigh-ins` : 'Not started' },
  enough: { short: () => 'Eating enough' }, raise: { short: f => `Add ${f.carbs} g carbs` }, under: { short: f => `${f.carbs} g carbs short` },
};
const wt = kg => S.settings.unit === 'lb' ? kg / G.LB : kg;
function fuelSheet() {
  const box = h('div.stack'), now = C.dayKey();
  const draw = () => {
    const f = C.fuelCheck(S.days, S.weights, S.settings, now), u = S.settings.unit;
    const inp = h('input', grams({ type: 'text', 'aria-label': `Weight in ${u}`, placeholder: `Weight (${u})` })), out = [];
    if (f.status === 'learning') out.push(h('h2', null, f.noisy ? 'Your weigh-ins vary too much to be sure' : 'Learning what your body uses'),
      h('p', null, f.noisy ? 'Weigh in at the same time of day, on the same scale, before eating. It will settle.' : `It needs 6 weigh-ins over at least 2 weeks, with food logged on most days. So far: ${f.weighIns} weigh-ins and ${f.foodDays} food days in the last 4 weeks.`));
    if (f.status === 'enough') out.push(h('h2', null, 'You’re eating enough'), h('p', null, 'Your food covers your training and growth. Nothing to change.'));
    if (f.status === 'raise') out.push(h('h2', null, `Eat about ${f.carbs} g more carbs a day`), h('p', null, 'Your body is using more than your targets give it.'), C.targets(S.settings, 'training') && btn(`Add ${f.carbs} g to my carb targets`, async () => {
      const up = t => t.c == null ? t : { ...t, c: t.c + f.carbs }; S.settings = { ...S.settings, training: up(S.settings.training), rest: up(S.settings.rest) };
      if (await save('settings', S.settings)) { draw(); render(); toast('Carb targets raised.'); } }, 'main'));
    if (f.status === 'under') out.push(h('h2', null, `You’re about ${f.carbs} g of carbs short most days`), h('p', null, 'Your targets are right, but you aren’t reaching them. A snack before or after training is the easiest place to add it.'));
    if (f.losingFast) out.push(h('p.warn', null, 'Your weight is dropping quickly. If you didn’t expect that, tell a parent, athletic trainer or doctor.'));
    fill(box, out, h('form.row', { onsubmit: async ev => {
      ev.preventDefault(); const x = C.num(inp.value), kg = x == null ? null : u === 'lb' ? x * G.LB : x;
      if (kg == null || kg < 25 || kg > 250) return toast(`Enter your weight in ${u}.`);
      S.weights = { ...S.weights, [now]: kg }; if (await save('weights', S.weights)) { draw(); render(); toast('Weigh-in saved.'); }
    } }, h('div.grow', null, inp), h('button', { type: 'submit' }, S.weights[now] ? 'Update today' : 'Save weigh-in')),
    h('p.note', null, '2 or 3 mornings a week is plenty. One weigh-in means little on its own: water and food move it by a few pounds.'),
    h('details', null, h('summary', null, 'How this works'), h('p.note', null, 'It compares what you ate with how your weight moved over 4 weeks, which shows how much your body uses. It adds room for growth, ignores half-logged days, and stays quiet until it’s confident. It only ever suggests eating more, and it’s an estimate, not medical advice.')),
    Object.keys(S.weights).length ? h('details', null, h('summary', null, 'Past weigh-ins'), Object.keys(S.weights).sort().reverse().slice(0, 60).map(k => h('div.item', null, h('span', null, dayName(k)), h('span.row', null, `${r1(wt(S.weights[k]))} ${u}`, btn('Delete', async () => { const { [k]: _, ...rest } = S.weights; S.weights = rest; await save('weights', rest); draw(); render(); }, 'text', { 'aria-label': `Delete weigh-in from ${dayName(k)}` }))))) : '');
  };
  draw(); sheet('Fuel check', box);
}

// ---------- food log ----------
function dayName(k) {
  const t = C.dayKey();
  if (k === t) return 'Today'; if (k === C.shiftDay(t, -1)) return 'Yesterday'; if (k === C.shiftDay(t, 1)) return 'Tomorrow';
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function today() {
  const k = curKey(), d = day(k), t = C.total(d.entries), goal = targetFor(k), now = C.dayKey();
  const step = n => { const x = C.shiftDay(k, n); view = x === now ? null : x; render(); };
  const out = [
    h('div.row.between', null, btn('‹', () => step(-1), '', { 'aria-label': 'Previous day' }), h('h1', null, dayName(k)), btn('›', () => step(1), '', { 'aria-label': 'Next day' })),
    h('div', { style: 'margin-top:.8rem' }, seg([['training', 'Training day'], ['rest', 'Rest day']], d.type, async type => {
      const past = k < now; await saveDay(k, { ...d, type });
      if (past) { S.days[k].target = C.targets(S.settings, type); await save('day:' + k, S.days[k]); }
      render();
    }, 'Day type')),
    h('div.lanes', null, C.MACROS.map((x, i) => lane(x, t[x], goal?.[x])), showCal() && h('p.note', null, `Calories: ${r0(t.k)} eaten`)),
  ];
  if (!goal) out.push(h('p.warn', null, 'No targets yet, so this shows what you’ve eaten. ', btn('Set targets', () => { go('more'); }, 'text')));
  for (const m of MEALS) {
    const es = d.entries.filter(e => e.meal === m);
    if (!es.length) continue;
    out.push(h('section.meal', null, h('header.row.between', null, h('h2', null, m), h('span.row', null, mac(C.total(es)), btn('Save meal', () => saveMeal(m, es), 'text'))),
      es.map(e => { const mm = C.scale(e.food.per100, e.grams); return item(e.food.name, amount(e) + cal(mm), mm, () => foodSheet(e.food, { entry: e, k })); })));
  }
  if (!d.entries.length) {
    const prev = Object.keys(S.days).filter(x => x < k && S.days[x].entries.length).sort().at(-1);
    out.push(h('div.stack', null, h('p', null, 'Nothing logged for this day.'), prev && btn(`Copy everything from ${dayName(prev)}`, async () => { await addEntries(k, S.days[prev].entries); render(); toast('Copied. Remove anything you didn’t eat.'); })));
  }
  return out;
}
function saveMeal(m, es) {
  const name = field('Meal name', { value: m, maxlength: 60 });
  const d = sheet('Save this meal', h('form.stack', { onsubmit: async ev => {
    ev.preventDefault(); const n = name.lastChild.value.trim(); if (!n) return;
    S.meals = [...S.meals, { id: uid(), name: n, items: es.map(({ id, meal, ...e }) => e) }];
    if (await save('meals', S.meals)) { d.close(); toast('Meal saved. Find it under Add food.'); }
  } }, name, h('div.row', null, btn('Cancel', () => d.close(), 'grow'), h('button.main.grow', { type: 'submit' }, 'Save meal'))), { ask: true });
}

// ---------- adding food ----------
async function addSheet(pick) {
  const list = h('div'), k = curKey();
  const q = h('input', { type: 'search', placeholder: 'Search foods', 'aria-label': 'Search foods', autocomplete: 'off', enterkeyhint: 'search', oninput: () => show() });
  const choose = pick ? f => { d.close(); pick(f); } : (f, e) => foodSheet(f, { k, like: e });
  let every = [];
  const show = () => {
    const s = q.value.trim();
    if (!s) {
      const rec = recents();
      return list.replaceChildren(
        !pick && S.meals.length ? h('section.meal', null, h('h2', null, 'Saved meals'), S.meals.map(m => item(m.name, `${m.items.length} foods`, C.total(m.items), () => mealSheet(m, k)))) : '',
        rec.length ? h('section.meal', null, h('h2', null, 'Recent'), rec.map(e => item(e.food.name, amount(e), C.scale(e.food.per100, e.grams), () => choose(S.foods[e.food.id] || e.food, e)))) : h('p.note', { style: 'margin-top:1rem' }, 'Search for a food, scan a barcode, or take a photo.'));
    }
    const hits = C.search(every, s);
    list.replaceChildren(hits.length ? h('p.note', { style: 'margin-top:.8rem' }, 'Protein, carbs and fat per 100 g') : h('p', { style: 'margin:1rem 0' }, `No match for “${s}”. Try fewer words, or create it from the label.`),
      ...hits.map(f => item(f.name, SRC[f.src] + cal(f.per100), f.per100, () => choose(f))));
  };
  const d = sheet(pick ? 'Choose a food' : 'Add food', h('div.stack', null, q,
    !pick && h('div.actions', null, btn('Scan barcode', () => scanSheet(k)), btn('Take photo', () => photoSheet(k)), btn('Create food', () => editFood(null, f => foodSheet(f, { k })))), list));
  show(); q.focus();
  try { every = await foods(); if (q.value) show(); } catch (e) { list.replaceChildren(h('p.warn', null, e.message)); }
}
function mealSheet(m, k) {
  let meal = guessMeal(); const pickMeal = h('select', { onchange: e => { meal = e.target.value; } }, MEALS.map(x => h('option', { selected: x === meal }, x)));
  const d = sheet(m.name, h('div.stack', null, result(C.total(m.items)), h('div', null, m.items.map(e => h('div.item', null, h('span', null, e.food.name, h('small', null, amount(e))), mac(C.scale(e.food.per100, e.grams))))),
    h('label', null, 'Add to', pickMeal), btn('Add meal', async () => { if (await addEntries(k, m.items.map(e => ({ ...e, meal })))) { closeAll(); tab = 'log'; render(); toast('Meal added.'); } }, 'main', { style: 'width:100%' }),
    btn('Delete saved meal', async () => { if (await confirmBox('Delete saved meal?', `“${m.name}” will be removed. Days you already logged stay the same.`, 'Delete meal')) { S.meals = S.meals.filter(x => x !== m); await save('meals', S.meals); closeAll(); addSheet(); } }, 'text')));
}
const result = m => h('div.result', { 'aria-live': 'polite' }, C.MACROS.map(x => h('div.' + x.toUpperCase(), null, h('b', null, r1(m[x]) + ' g'), h('span', null, NAMES[x]))), showCal() && h('div.K', null, h('b', null, r0(m.k)), h('span', null, 'Calories')));

function foodSheet(f, { entry, k, like } = {}) {
  const e = entry || like, opts = [['Grams', 1], ...f.portions];
  let pi = e?.portion ? Math.max(0, opts.findIndex(o => o[0] === e.portion)) : e ? 0 : opts.length > 1 ? 1 : 0;
  // Older entries may use a serving that has since been edited away: fall back to their exact grams.
  const start = e ? (pi ? e.qty : e.grams) : pi ? 1 : 100;
  const out = h('div'), qty = h('input', grams({ type: 'text', value: String(Math.round(start * 100) / 100), 'aria-label': 'Amount', oninput: () => upd(), onfocus: ev => ev.target.select() }));
  const unit = h('select', { 'aria-label': 'Unit', onchange: ev => {
    const g = now(); pi = +ev.target.value; // keep the same weight when switching units
    if (g != null) qty.value = String(Math.round(g / opts[pi][1] * 100) / 100); upd();
  } }, opts.map((o, i) => h('option', { value: i, selected: i === pi }, i ? `${o[0]} · ${r1(o[1])} g` : 'grams')));
  const meal = h('select', null, MEALS.map(m => h('option', { selected: m === (entry?.meal || guessMeal()) }, m)));
  const now = () => { const n = C.num(qty.value); return n == null ? null : n * opts[pi][1]; };
  const ok = g => g > 0 && g <= 10000;
  const go = btn(entry ? 'Save changes' : 'Add food', async () => {
    const g = now(); if (!ok(g)) return;
    const rec = { food: slim(f), grams: g, qty: C.num(qty.value), portion: pi ? opts[pi][0] : null, meal: meal.value };
    const dd = day(k);
    const saved = entry ? await saveDay(k, { ...dd, entries: dd.entries.map(x => x.id === entry.id ? { ...rec, id: x.id } : x) }) : await addEntries(k, [rec]);
    if (saved) { closeAll(); tab = 'log'; render(); toast(entry ? 'Changes saved.' : `${f.name} added.`); }
  }, 'main', { style: 'width:100%' });
  const upd = () => { const g = now(); go.disabled = !ok(g); out.replaceChildren(result(C.scale(f.per100, ok(g) ? g : 0))); };
  const change = nf => { d.close(); foodSheet(nf, { entry, k, like }); };
  const d = sheet(entry ? 'Edit entry' : 'Add food', h('div.stack', null,
    h('div', null, h('h2', null, f.name), h('p.note', null, SRC[f.src] + (f.full ? `: ${f.full}` : ''))),
    f.src === 'off' && !f.checked && h('div.warn', null, h('p', null, 'Anyone can edit this database. Check it against the label once, and your version is saved.'), h('div.row', null, btn('It matches', async () => { S.foods[f.id] = { ...slim(f), checked: true }; await save('foods', S.foods); change(S.foods[f.id]); }), btn('Fix numbers', () => editFood(f, change)))),
    C.looksWrong(f.per100) && h('p.warn', null, 'The numbers for this food don’t add up. Check the label before you log it.'),
    h('div.row', null, h('div', { style: 'width:6.5rem' }, qty), h('div.grow', null, unit)), out, h('label', null, 'Meal', meal), go,
    f.src !== 'usda' && btn('Edit this food', () => editFood(f, change), 'text'),
    entry && btn('Remove from log', async () => {
      const old = day(k); await saveDay(k, { ...old, entries: old.entries.filter(x => x.id !== entry.id) });
      closeAll(); tab = 'log'; render(); toast('Removed.', 'Undo', async () => { await addEntries(k, [entry]); render(); });
    }, 'text')));
  upd();
}

/** Create or correct a food from its label. Values are typed per serving, stored per 100 g. */
function editFood(f, done) {
  const sv = f?.portions?.[0]?.[1] || 100, at = x => f?.per100[x] == null ? '' : String(Math.round(f.per100[x] * sv) / 100);
  const name = field('Name', { value: f?.name || '', maxlength: 120 }), size = field('Serving size (g or ml)', grams({ value: f ? String(sv) : '' }));
  const m = Object.fromEntries(C.MACROS.map(x => [x, field(NAMES[x] + ' (g)', grams({ value: at(x) }))]));
  const kcal = field('Calories per serving', grams({ value: at('k') })), msg = h('p.warn', { role: 'alert', hidden: true });
  const val = l => C.num(l.lastChild.value);
  let warned = false;
  const d = sheet(f ? 'Edit food' : 'Create food', h('form.stack', { onsubmit: async ev => {
    ev.preventDefault(); const say = t => { msg.textContent = t; msg.hidden = false; };
    const g = val(size), per = {}; for (const x of C.MACROS) per[x] = val(m[x]);
    if (!name.lastChild.value.trim()) return say('Enter a name.');
    if (!g) return say('Enter the serving size in grams from the label.');
    if (C.MACROS.some(x => per[x] == null)) return say('Fill in protein, carbs and fat. Enter 0 if the label says 0.');
    const p100 = Object.fromEntries(C.MACROS.map(x => [x, per[x] * 100 / g])); p100.a = f?.per100.a || 0;
    const same = f?.per100.k != null && C.MACROS.every(x => m[x].lastChild.value === at(x)) && size.lastChild.value === String(sv);
    if (showCal() && kcal.lastChild.value.trim() && val(kcal) == null) return say('Calories must be a number, or leave it blank.');
    // With calories hidden, keep the known value unless the macros changed, then work it out from them.
    p100.k = showCal() && val(kcal) != null ? val(kcal) * 100 / g : !showCal() && same ? f.per100.k : C.kcalFromMacros(p100);
    if (p100.p + p100.c + p100.f > 105) return say('The macros weigh more than the serving. Check the serving size.');
    if (C.looksWrong(p100) && !warned) { warned = true; return say('These numbers don’t quite add up. Check the label, then save again if they’re right.'); }
    const nf = { id: f?.id || 'mine:' + uid(), src: f?.src || 'mine', code: f?.code, name: name.lastChild.value.trim(), per100: p100, checked: true,
      portions: [[f?.portions?.[0]?.[1] === g ? f.portions[0][0] : `1 serving (${r1(g)} g)`, g]] };
    S.foods[nf.id] = nf; if (await save('foods', S.foods)) { d.close(); done(nf); }
  } }, h('p.note', null, 'Copy these from one serving on the label.'), name, size, h('div.three', null, C.MACROS.map(x => m[x])), showCal() && kcal, msg, h('button.main', { type: 'submit', style: 'width:100%' }, 'Save food')));
}

// ---------- barcode ----------
async function lookup(code, k, say) {
  code = code.replace(/\D/g, '');
  if (!C.validBarcode(code)) { say('That isn’t a complete barcode. Try again.'); return false; }
  const id = 'off:' + code.padStart(13, '0');
  if (S.foods[id]) { foodSheet(S.foods[id], { k }); return true; }
  say('Looking it up…');
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,nutriments,serving_quantity,serving_size`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok && r.status !== 404) throw new Error(r.status);
    const j = await r.json(), blank = { product_name: '', nutriments: {} };
    const f = C.offFood(code.padStart(13, '0'), j.product || blank);
    if (C.MACROS.some(x => f.per100[x] == null)) { toast(j.product ? 'Some numbers are missing. Fill them in from the label.' : 'Not in the database. Add it from the label once and it’s saved.'); editFood({ ...f, name: j.product ? f.name : '' }, nf => foodSheet(nf, { k })); }
    else foodSheet(f, { k });
    return true;
  } catch { say('Couldn’t reach the barcode database. Check your connection, or create the food from its label.'); return false; }
}
async function scanSheet(k) {
  const status = h('p.note', { role: 'status' }, 'Starting the camera…'), video = h('video', { playsinline: true, muted: true }), say = t => { status.textContent = t; };
  let stop, closed = false, busy = false;
  const code = field('Or type the number under the barcode', { inputmode: 'numeric' });
  const found = async c => { if (busy || closed) return; busy = true; if (await lookup(c, k, say)) d.close(); else setTimeout(() => { busy = false; }, 1500); };
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async ev => {
    const f = ev.target.files[0]; if (!f) return; say('Reading the photo…');
    try { const c = await (await import('./scan.js')).still(f); await found(c); } catch { say('No barcode found. Get closer, keep it flat and well lit, or type the number.'); }
    ev.target.value = '';
  } });
  const d = sheet('Scan barcode', h('div.stack', null, video, status, file, btn('Take a picture of the barcode', () => file.click()),
    h('form.stack', { onsubmit: ev => { ev.preventDefault(); found(code.lastChild.value); } }, code, h('button', { type: 'submit' }, 'Look up'))), { onclose: () => { closed = true; stop?.(); } });
  if (!navigator.mediaDevices?.getUserMedia) { video.hidden = true; return say('Live scanning isn’t available here. Take a picture of the barcode instead.'); }
  try { stop = await (await import('./scan.js')).live(video, found); if (closed) stop(); else say('Point the camera at the barcode.'); }
  catch { video.hidden = true; say('The camera is blocked. Allow it in your browser settings, or use an option below.'); }
}

// ---------- photo ----------
function photoSheet(k) {
  if (!S.settings.aiKey) {
    const d = sheet('Photo logging', h('div.stack', null, h('p', null, 'Photo logging needs an API key from Anthropic, added once in Settings. The account holder has to be an adult and pays a small amount per photo.'), h('p', null, 'Search, barcode scanning and everything else work without it.'), btn('Open Settings', () => { closeAll(); tab = 'more'; render(); $('#ai').scrollIntoView(); }, 'main')));
    return;
  }
  const body = h('div.stack'), file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: ev => { if (ev.target.files[0]) read(ev.target.files[0]); ev.target.value = ''; } });
  const intro = msg => body.replaceChildren(msg ? h('p.warn', { role: 'alert' }, msg) : '', h('p', null, 'Get the whole plate in frame from slightly above. A fork or hand in the shot helps judge size.'), btn('Choose or take a photo', () => file.click(), 'main', { style: 'width:100%' }), h('p.note', null, 'The photo is sent to Anthropic to identify the food. Lanes doesn’t keep it.'));
  const d = sheet('Photo logging', h('div', null, file, body)); intro();
  async function read(f) {
    try {
      const ai = await import('./ai.js'), url = await ai.shrink(f);
      body.replaceChildren(h('img.shot', { src: url, alt: 'Your photo' }), h('p', { role: 'status' }, 'Identifying the food. This can take up to a minute.'));
      const [res, every] = await Promise.all([ai.readPhoto(url, S.settings.aiKey), foods()]);
      if (!d.open) return;
      if (!res.foods.length) return intro('No food found in that photo. Try another one.');
      review(url, res, every);
    } catch (e) { console.error(e); if (d.open) intro(e.message || 'The photo could not be read. Try another one.'); }
  }
  function review(url, res, every) {
    const match = s => C.search(every, s, 1)[0] || C.search(every, s.split(' ').slice(0, 2).join(' '), 1)[0] || null;
    const rows = res.foods.map(f => ({ label: f.name, unsure: f.unsure, food: match(f.search), g: String(Math.round(f.grams)) }));
    const extra = res.hidden.slice(0, 3).map(x => ({ label: x.question, food: match(x.search), g: '', extra: true })).filter(x => x.food);
    const box = h('div'), sum = h('div'), meal = h('select', null, MEALS.map(m => h('option', { selected: m === guessMeal() }, m)));
    const good = () => [...rows, ...extra].filter(r => r.food && C.num(r.g) > 0).map(r => ({ food: slim(r.food), grams: C.num(r.g), qty: C.num(r.g), portion: null }));
    const bad = () => rows.some(r => !r.food || !(C.num(r.g) > 0)) || extra.some(r => r.g.trim() && C.num(r.g) == null);
    const add = btn('Add to log', async () => { const es = good().map(e => ({ ...e, meal: meal.value })); if (await addEntries(k, es)) { closeAll(); tab = 'log'; render(); toast(`${es.length} foods added.`); } }, 'main', { style: 'width:100%' });
    const upd = () => { sum.replaceChildren(result(C.total(good()))); add.disabled = bad() || !good().length; };
    const line = r => h('div', { style: 'padding:.7rem 0;border-bottom:1px solid var(--line)' },
      h('div.row', null, h('div.grow', null, h('b', null, r.label), r.unsure && h('small.note', null, ' · rough guess')), h('div', { style: 'width:5.5rem' }, h('input', grams({ type: 'text', value: r.g, placeholder: r.extra ? 'None' : '', 'aria-label': `Grams of ${r.label}`, oninput: e => { r.g = e.target.value; upd(); } }))), 'g'),
      h('div.row.between', null, btn(r.food ? `${r.food.name} (change)` : 'No match. Choose a food', () => addSheet(f => { r.food = f; draw(); }), 'text'),
        r.extra ? h('span.row', null, [['1 tsp', '5'], ['1 tbsp', '14']].map(([t, g]) => btn(t, () => { r.g = g; draw(); }, 'plain'))) : btn('Remove', () => { rows.splice(rows.indexOf(r), 1); draw(); }, 'plain', { 'aria-label': `Remove ${r.label}` })));
    const draw = () => { box.replaceChildren(...rows.map(line), ...(extra.length ? [h('h2', { style: 'margin-top:1rem' }, 'Anything the photo can’t show?'), ...extra.map(line)] : [])); upd(); };
    body.replaceChildren(h('img.shot', { src: url, alt: 'Your photo' }), h('p', null, 'Check the amounts. Portion sizes from a photo are estimates.'), box, sum, h('label', null, 'Meal', meal), add); draw();
  }
}

// ---------- settings ----------
function settings() {
  const s = S.settings, set = async p => { S.settings = { ...S.settings, ...p }; await save('settings', S.settings); };
  const low = h('p.warn', { hidden: true }, 'That’s low for someone in training. Check these numbers with a doctor or sports dietitian.');
  const sums = h('p.note');
  const check = () => {
    const ts = ['training', 'rest'].map(t => C.targets(S.settings, t)).filter(Boolean); low.hidden = !ts.some(C.targetIsLow);
    sums.textContent = ts.length ? `Today’s lanes use: training ${C.MACROS.map(x => r0(ts[0][x])).join(' / ')} g, rest ${C.MACROS.map(x => r0(ts[1][x])).join(' / ')} g (protein / carbs / fat).` : '';
  };
  const trio = (key, max) => h('div.three', null, C.MACROS.map(x => field(NAMES[x] + ' (g)', grams({ value: s[key][x] ?? '', onchange: async e => {
    const raw = e.target.value.trim(), n = C.num(raw, max);
    if (raw && n == null) { e.target.value = S.settings[key][x] ?? ''; return toast(`Enter a number from 0 to ${max}.`); }
    await set({ [key]: { ...S.settings[key], [x]: raw ? n : key === 'bulkAdd' ? 0 : null } }); check();
  } }))));
  const imp = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: restore });
  const key = field('Anthropic API key', { type: 'password', value: s.aiKey, onchange: async e => { await set({ aiKey: e.target.value.trim() }); toast(S.settings.aiKey ? 'Key saved on this phone.' : 'Key removed.'); } });
  const out = [h('h1', { style: 'margin-bottom:1rem' }, 'Settings'),
    h('section.set', null, h('label.check', null, h('input', { type: 'checkbox', checked: s.hideCal, onchange: async e => { await set({ hideCal: e.target.checked }); } }), h('span', null, 'Hide calories', h('small', null, 'Removes them from every screen. They’re still recorded, so nothing is lost if you turn this off.')))),
    h('section.set.stack', null, h('h2', null, 'Mode'), seg([['maintain', 'Maintain'], ['bulk', 'Bulk']], s.mode, async mode => { await set({ mode }); render(); }, 'Mode'),
      s.mode === 'bulk' && h('div.stack', null, h('p.note', null, 'Added on top of your daily targets:'), trio('bulkAdd', 500))),
    h('section.set.stack', null, h('h2', null, 'Daily targets'), h('p.note', null, 'A coach, sports dietitian or doctor can give you good starting numbers.'), h('h2', null, 'Training day'), trio('training', 2000), h('h2', null, 'Rest day'), h('p.note', null, 'Leave blank to use your training day numbers.'), trio('rest', 2000), sums, low),
    h('section.set.stack', null, h('h2', null, 'Weight units'), seg([['lb', 'Pounds'], ['kg', 'Kilograms']], s.unit, async unit => { await set({ unit }); render(); }, 'Weight units')),
    h('section.set.stack', { id: 'ai' }, h('h2', null, 'Photo logging'), h('p.note', null, 'The key stays on this phone and is left out of backups. The account holder has to be an adult, and should set a spending limit.'), key),
    h('section.set.stack', null, h('h2', null, 'Backup'), h('p.note', null, 'Your log lives only on this phone. Save a backup now and then, especially before switching phones.'), h('div.row', null, btn('Save backup', backup, 'grow'), btn('Restore backup', () => imp.click(), 'grow')), imp),
    h('section.set', null, h('p.note', null, 'Food data: USDA FoodData Central (SR Legacy). Packaged foods: ', h('a', { href: 'https://openfoodfacts.org', target: '_blank', rel: 'noopener', style: 'color:inherit' }, 'Open Food Facts'), ', available under the Open Database License.'))];
  check(); return out;
}
async function backup() {
  const { aiKey, ...st } = S.settings;
  const f = new File([JSON.stringify({ app: 'lanes', version: 1, saved: new Date().toISOString(), settings: st, days: S.days, foods: S.foods, meals: S.meals, weights: S.weights, workouts: S.workouts, routines: S.routines, exercises: S.exercises })], `lanes-backup-${C.dayKey()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** Backups from before the gym section existed have none of these, which is fine. */
function checkGym(b) {
  const strs = a => Array.isArray(a) && a.every(x => typeof x === 'string');
  const ok = Object.values(b.weights || {}).every(x => typeof x === 'number' && x > 0) && G.checkWorkouts(b.workouts || [])
    && (b.routines || []).every(r => r && typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.days) && strs(r.exercises))
    && (b.exercises || []).every(e => e && typeof e.name === 'string' && strs(e.main) && strs(e.also));
  if (!ok) throw new Error('That backup file is not usable: the gym data is damaged.');
}
async function restore(ev) {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    let b; try { b = JSON.parse(await f.text()); } catch { throw new Error('That file isn’t a Lanes backup.'); }
    C.checkBackup(b); checkGym(b); const n = Object.keys(b.days).length;
    if (!await confirmBox('Restore this backup?', `It has ${n} logged ${n === 1 ? 'day' : 'days'} and replaces everything on this phone now.`, 'Restore backup')) return;
    const o = { settings: { ...DEFAULTS, ...b.settings, aiKey: S.settings.aiKey }, foods: b.foods, meals: b.meals, weights: b.weights || {}, workouts: b.workouts || [], routines: b.routines || [], exercises: b.exercises || [], active: S.active };
    for (const k in b.days) o['day:' + k] = b.days[k];
    await db.replaceAll(o); await load(); render(); toast('Backup restored.');
  } catch (e) { toast(e.message); }
}

// ---------- start ----------
document.title = APP;
try {
  await load(); render();
  navigator.storage?.persist?.();
  foods().catch(() => {});
  // Coming back to the app: pick up a new day, and anything logged in another window.
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && !$('dialog')) { await load(); if (tab !== 'more') render(); } });
} catch (e) { console.error(e); $('#view').replaceChildren(h('p.warn', null, 'Your log couldn’t be opened. Private browsing can block storage, so try a normal window.')); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
