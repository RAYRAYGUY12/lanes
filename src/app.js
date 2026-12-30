import * as C from './core.js';
import * as db from './store.js';
import * as G from './gym.js';
import { $, fill, uid, r0, r1, h, btn, field, grams, toast, save, sheet, confirmBox, closeAll, icon, stackChart, guy, guyFace, mascot, DURPY, hooks } from './ui.js';
import { BUDDY_CSS, SKINS } from './buddy.js';
import { ACTIVITY, GOALS, plans } from './macros.js';
import * as Y from './sync.js';
import { gymScreen } from './gymview.js';

const APP = 'Lanes', MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'], NAMES = { p: 'Protein', c: 'Carbs', f: 'Fat' };
const DEFAULTS = { hideCal: true, mode: 'maintain', training: { p: null, c: null, f: null }, rest: { p: null, c: null, f: null }, bulkAdd: { p: 0, c: 50, f: 0 }, aiKey: '', unit: 'lb', mapView: 'consumed', skin: 'Brown', plan: null, week: null };
const GYM = () => ({ weights: {}, workouts: [], routines: [], exercises: [], active: null });
const S = { settings: DEFAULTS, days: {}, foods: {}, meals: [], ...GYM() };
const showCal = () => !S.settings.hideCal;
let tab = 'dash', view = null, usda = null; // view: null follows the real date, even past midnight

// ---------- data ----------
const curKey = () => view || C.dayKey();
const day = k => S.days[k] || { type: C.dayType(S.settings, k), entries: [] };
const targetFor = k => { const d = S.days[k]; return k < C.dayKey() && d && 'target' in d ? d.target : C.targets(S.settings, day(k).type); };
function saveDay(k, d) {
  d.target = k < C.dayKey() && S.days[k] && 'target' in S.days[k] ? S.days[k].target : C.targets(S.settings, d.type);
  S.days[k] = d; return save('day:' + k, d);
}
/** Saves settings, and moves today (and anything logged ahead) onto the new targets. Past days keep theirs. */
async function saveSettings(next) {
  const old = S.settings; S.settings = next;
  if (!await save('settings', next)) { S.settings = old; return false; }
  const moved = JSON.stringify(old.week) !== JSON.stringify(next.week);
  for (const k of Object.keys(S.days)) if (k >= C.dayKey()) {
    const d = S.days[k], type = moved ? C.dayType(next, k) : d.type;
    if (type !== d.type || JSON.stringify(d.target) !== JSON.stringify(C.targets(next, type))) await saveDay(k, { ...d, type });
  }
  return true;
}
const addEntries = (k, list) => { const d = day(k); return saveDay(k, { ...d, entries: [...d.entries, ...list.map(e => ({ ...e, id: uid() }))] }); };
const slim = ({ id, src, name, full, code, per100, portions, checked }) => ({ id, src, name, full, code, per100: { ...per100 }, portions, checked });
const guessMeal = () => { const x = new Date().getHours(); return x < 11 ? MEALS[0] : x < 16 ? MEALS[1] : x < 22 ? MEALS[2] : MEALS[3]; };
async function load() {
  const o = await db.all();
  Object.assign(S, { settings: { ...DEFAULTS, ...o.settings }, foods: o.foods || {}, meals: o.meals || [], days: {} });
  for (const [k, d] of Object.entries(GYM())) S[k] = o[k] ?? d;
  for (const k in o) if (k.startsWith('day:')) S.days[k.slice(4)] = o[k];
  base = { ...Y.freshBase(), ...o.sync }; for (const k in o) if (k.startsWith('base:')) base.docs[k.slice(5)] = o[k];
}
// ---------- account ----------
let base = Y.freshBase(), sync = { state: 'ok', at: 0 }, running = null, again = false, timer;
/** Never overlaps itself. Anything saved while it runs triggers one more round. */
function syncNow() {
  if (!Y.enabled() || !Y.account()) return Promise.resolve();
  clearTimeout(timer); if (running) { again = true; return running; }
  return running = (async () => {
    try { do { again = false; if (await Y.syncOnce(S, base, db.putAll)) redraw(); } while (again); sync = { state: 'ok', at: Date.now() }; }
    catch (e) { if (e.kind !== 'offline') console.error(e); sync = { ...sync, state: e.kind || 'server' }; if (['signin', 'denied'].includes(sync.state)) redraw(); else if (e.kind !== 'offline') timer = setTimeout(syncNow, 60000); }
    finally { running = null; showSync(); }
  })();
}
hooks.saved = () => { clearTimeout(timer); timer = setTimeout(syncNow, 2500); showSync(); };
/** New data from the account must not wipe out something being typed. */
const redraw = () => { if (!$('dialog') && !document.activeElement?.matches('input,select')) render(); };
const waiting = () => { const n = Y.pending(S, base); return `${n} ${n === 1 ? 'change is' : 'changes are'} waiting`; };
const SYNC = {
  ok: () => Y.pending(S, base) ? 'Saving…' : sync.at ? `Everything is saved. Last checked ${new Date(sync.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : 'Checking…',
  offline: () => `You’re offline. ${waiting()} and will save when you’re back online.`, server: () => `Google’s database didn’t answer. ${waiting()}. It keeps trying.`, conflict: () => `Still saving. ${waiting()}.`,
  signin: () => `Sign in again to keep saving. ${waiting()} on this phone.`, denied: () => 'This Google account isn’t on the app’s list yet, so nothing is being saved to it. Your log is still on this phone.',
};
const showSync = () => { const el = $('#sync'); if (el) el.textContent = SYNC[sync.state](); };
/** Runs once at the start, in case this is the way back from Google's sign-in page. */
async function arrive() {
  const got = await Y.finishSignIn(); if (!got) return;
  const { account: a, then } = got, before = (await db.all()).sync?.uid;
  if (before && before !== a.uid) {
    if (!await confirmBox('Switch accounts?', `This phone has a log from a different account. Switching replaces it with the one saved for ${a.email}. Anything the old account hasn’t saved yet is lost.`, 'Switch')) return;
    clearTimeout(timer); await running; await db.replaceAll({ settings: { ...DEFAULTS, aiKey: S.settings.aiKey } }); await load();
  }
  Y.useAccount(a); tab = 'more'; sync = { state: 'ok', at: 0 }; render();
  if (then === 'delete') return removeAccount();
  await syncNow(); render(); if (sync.state === 'ok') toast('Signed in. Your log is saved to your account.', null, null, 'best');
}
const signIn = then => Y.startSignIn(then).catch(e => { console.error(e); toast('Sign-in didn’t open. Try again.'); });
async function signOut() {
  await syncNow(); const n = Y.pending(S, base);
  if (!await confirmBox('Sign out?', (n ? `${waiting()} and won’t reach your account until you sign in again. ` : '') + 'Your log stays on this phone.', 'Sign out')) return;
  Y.useAccount(null); render();
}
async function removeAccount() {
  if (!await confirmBox('Delete your account and its data?', 'Everything saved to your account is erased for good. The log on this phone stays.', 'Delete account')) return;
  if (!Y.recentSignIn()) return signIn('delete');
  try { clearTimeout(timer); await running; await Y.deleteAccount(); const o = await db.all(), gone = { sync: undefined }; for (const k in o) if (k.startsWith('base:')) gone[k] = undefined; await db.putAll(gone); base = Y.freshBase(); render(); toast('Account and saved data deleted.'); }
  catch (e) { console.error(e); toast(e.kind === 'offline' ? 'You’re offline, so the account wasn’t deleted. Try again later.' : 'The account wasn’t fully deleted. Sign in and try again.'); }
}
function accountSection() {
  if (!Y.enabled()) return null;
  const a = Y.account();
  return h('section.set.stack', { id: 'account' }, h('h2', null, 'Account'), a ? [h('p', null, a.email), h('p.note', { id: 'sync', role: 'status' }, SYNC[sync.state]()),
    sync.state === 'signin' && btn('Sign in again', () => signIn(), 'main', { style: 'width:100%' }), h('div.row', null, btn('Sync now', async () => { sync = { ...sync, state: 'ok' }; await syncNow(); }, 'grow'), btn('Sign out', signOut, 'grow')), btn('Delete account and data', removeAccount, 'text')]
    : [h('p.note', null, 'Sign in to save your food, targets, weigh-ins, workouts and guy to your account, so a lost or new phone doesn’t lose them. The app works the same without it.'), btn('Sign in with Google', () => signIn(), 'main', { style: 'width:100%' }), h('p.note', null, 'Your photo logging key is never uploaded.')]);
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
  mascot.skin = S.settings.skin; power = C.progress(S.days, S.settings, C.dayKey()); for (const x of C.MACROS) mascot.tiers[x] = power[x].tier;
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
const card = (title, sub, body, onclick, cls = '') => h('button.card' + cls, { type: 'button', onclick }, h('span.ct', null, title), h('small', null, sub), body);
function habit(cls, hit) {
  const now = C.dayKey(), ks = Array.from({ length: 30 }, (_, i) => C.shiftDay(now, i - 29)), n = ks.slice(-7).filter(hit).length;
  return [h('span.dots.' + cls, { 'aria-hidden': 'true' }, ks.map(k => h(hit(k) ? 'i.on' : 'i'))), h('span.cf', null, h('b', null, String(n)), n === 1 ? ' day this week' : ' days in the last 7')];
}
let greeted = false, power;
const DOES = { p: 'Bigger biceps', c: 'Fists on fire', f: 'Glow' };
const tierRow = () => h('div.tiers', null, C.MACROS.map(x => {
  const { points, tier } = power[x], next = C.TIER_AT[tier], left = next - points;
  return h('button.tier.' + x.toUpperCase(), { type: 'button', onclick: tierSheet, 'aria-label': `${NAMES[x]}, tier ${tier} of 4. How tiers work` }, h('small', null, NAMES[x]), h('b', null, tier ? `Tier ${tier}` : 'No tier'),
    h('span.pips', { 'aria-hidden': 'true' }, C.TIER_AT.map((_, i) => h(i < tier ? 'i.on' : 'i'))), h('small', null, next ? `${left} ${left === 1 ? 'day' : 'days'} to go` : 'Maxed out'));
}));
function tierSheet() {
  sheet('Power-ups', h('div.stack', null, guy('flex', 'guy.block.night'), C.MACROS.map(x => h('div.item', null, h('span', null, NAMES[x], h('small', null, DOES[x])), h('span.mac', null, `${power[x].points} / ${C.TIER_AT[3]}`))),
    h('p', null, 'Hit a macro and it earns a point that day. Getting 90% of the way counts, and going over never costs you.'), h('p', null, `Tiers unlock at ${C.TIER_AT.slice(0, 3).join(', ')} and ${C.TIER_AT[3]} points. Max out all three and he gets a crown.`),
    h('p.note', null, 'The first missed day is free. After that, each missed day in a row costs 2 points. Days you don’t log count as missed.')));
}
function hero(n, type) {
  const hr = new Date().getHours(), first = !greeted; greeted = true;
  const [pose, line] = first ? ['hello', hr < 5 ? 'Up late?' : hr < 12 ? 'Good morning.' : hr < 18 ? 'Good afternoon.' : 'Good evening.']
    : type === 'rest' ? ['rest', 'Low day. Recharge.'] : ['flex', n ? `${n} ${n === 1 ? 'food' : 'foods'} logged today.` : 'Ready when you are.'];
  return h('header.hero.' + pose + (pose === 'flex' && (mascot.tiers.c || mascot.tiers.f) ? '.night' : ''), null, h('div', null, h('h1.logo', null, APP), h('p.mono', null, new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })), h('p.line', null, line)), guy(pose));
}
function dashboard() {
  const now = C.dayKey(), t = C.total(day(now).entries), goal = targetFor(now), wk = C.buckets(S.days, C.shiftDay(now, -6), now, 1), any = Object.values(S.days).some(d => d.entries.length);
  const page2 = h('div', null, h('h2', null, 'Today'), h('div.lanes', { style: 'margin:0' }, C.MACROS.map(x => lane(x, t[x], goal?.[x]))));
  const dots = h('div.pager', { 'aria-hidden': 'true' }, h('i.on'), h('i'));
  const pages = h('div.pages', { tabindex: 0, role: 'group', 'aria-label': 'This week and today, swipe to switch', onscroll: e => { const i = Math.round(e.target.scrollLeft / e.target.clientWidth); [...dots.children].forEach((d, j) => d.classList.toggle('on', i === j)); } }, h('div', null, h('h2', null, 'This week'), weekGrid()), page2);
  const fuel = C.fuelCheck(S.days, S.weights, S.settings, now), max = Math.max(1, ...wk.map(b => b.p + b.c + b.f));
  const trained = new Set(S.workouts.map(w => w.day));
  return [
    hero(day(now).entries.length, day(now).type),
    goal && tierRow(),
    h('div.panel', null, pages, dots),
    Y.account() && sync.state === 'signin' && h('p.warn', null, 'Your log has stopped saving to your account. ', btn('Sign in again', () => signIn(), 'text')),
    !goal && h('p.warn', null, 'Set your protein, carb and fat targets to see what’s left each day. ', btn('Calculate them', calculator, 'text'), ' or ', btn('Set targets', () => go('more'), 'text')),
    overdue() && h('p.warn', null, `You’ve been cutting for ${planWeek()} weeks. Time for a break at maintain. `, btn('Update my plan', calculator, 'text')),
    h('h2.sec', null, 'Insights'),
    h('div.cards', null,
      card('Nutrition', 'Last 7 days', h('span.mini', { 'aria-hidden': 'true' }, wk.map(b => h('span', null, ['f', 'c', 'p'].map(x => h('i.' + x.toUpperCase(), { style: `height:${b[x] / max * 100}%` }))))), nutritionSheet),
      card('Fuel check', fuel.status === 'learning' ? 'Learning' : 'Last 4 weeks', h('span.verdict', null, FUEL[fuel.status].short(fuel)), fuelSheet, '.blue')),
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
    if (f.status === 'enough') out.push(h('h2', null, 'You’re eating enough'), h('p', null, S.settings.plan?.delta < 0 ? 'You’re on track with your cut. Nothing to change.' : 'Your food covers your training and growth. Nothing to change.'));
    if (f.status === 'raise') out.push(h('h2', null, `Eat about ${f.carbs} g more carbs a day`), h('p', null, S.settings.plan?.delta < 0 ? 'Your cut is going deeper than planned, which costs muscle.' : 'Your body is using more than your targets give it.'), C.targets(S.settings, 'training') && btn(`Add ${f.carbs} g to my carb targets`, async () => {
      const up = t => t.c == null ? t : { ...t, c: t.c + f.carbs }; 
      if (await saveSettings({ ...S.settings, training: up(S.settings.training), rest: up(S.settings.rest) })) { draw(); render(); toast('Carb targets raised.'); } }, 'main'));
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
    C.weekOf(S.settings).mode !== 'same' && h('div', { style: 'margin-top:.8rem' }, seg([['training', 'High day'], ['rest', 'Low day']], d.type, async type => {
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
    out.push(h('div.stack', null, guy(d.type === 'rest' ? 'rest' : 'hello', d.type === 'rest' ? 'guy.block.lilac' : 'guy.block.green'), h('p', null, 'Nothing logged for this day.'), prev && btn(`Copy everything from ${dayName(prev)}`, async () => { await addEntries(k, S.days[prev].entries); render(); toast('Copied. Remove anything you didn’t eat.'); })));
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
    h('label', null, 'Add to', pickMeal), btn('Add meal', async () => { if (await addEntries(k, m.items.map(e => ({ ...e, meal })))) { closeAll(); tab = 'log'; render(); toast('Meal added.', null, null, 'eat'); } }, 'main', { style: 'width:100%' }),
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
    if (saved) { closeAll(); tab = 'log'; render(); entry ? toast('Changes saved.') : toast(`${f.name} added.`, null, null, 'eat'); }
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
    const add = btn('Add to log', async () => { const es = good().map(e => ({ ...e, meal: meal.value })); if (await addEntries(k, es)) { closeAll(); tab = 'log'; render(); toast(`${es.length} ${es.length === 1 ? 'food' : 'foods'} added.`, null, null, 'eat'); } }, 'main', { style: 'width:100%' });
    const upd = () => { sum.replaceChildren(result(C.total(good()))); add.disabled = bad() || !good().length; };
    const line = r => h('div', { style: 'padding:.7rem 0;border-bottom:1px solid var(--line)' },
      h('div.row', null, h('div.grow', null, h('b', null, r.label), r.unsure && h('small.note', null, ' · rough guess')), h('div', { style: 'width:5.5rem' }, h('input', grams({ type: 'text', value: r.g, placeholder: r.extra ? 'None' : '', 'aria-label': `Grams of ${r.label}`, oninput: e => { r.g = e.target.value; upd(); } }))), 'g'),
      h('div.row.between', null, btn(r.food ? `${r.food.name} (change)` : 'No match. Choose a food', () => addSheet(f => { r.food = f; draw(); }), 'text'),
        r.extra ? h('span.row', null, [['1 tsp', '5'], ['1 tbsp', '14']].map(([t, g]) => btn(t, () => { r.g = g; draw(); }, 'plain'))) : btn('Remove', () => { rows.splice(rows.indexOf(r), 1); draw(); }, 'plain', { 'aria-label': `Remove ${r.label}` })));
    const draw = () => { box.replaceChildren(...rows.map(line), ...(extra.length ? [h('h2', { style: 'margin-top:1rem' }, 'Anything the photo can’t show?'), ...extra.map(line)] : [])); upd(); };
    body.replaceChildren(h('img.shot', { src: url, alt: 'Your photo' }), h('p', null, 'Check the amounts. Portion sizes from a photo are estimates.'), box, sum, h('label', null, 'Meal', meal), add); draw();
  }
}

// ---------- macro calculator ----------
const planWeek = () => Math.floor(C.daysBetween(S.settings.plan.start, C.dayKey()) / 7) + 1;
const overdue = () => S.settings.plan?.delta < 0 && planWeek() > GOALS[S.settings.plan.goal].weeks[1];
function calculator() {
  const lb = S.settings.unit === 'lb', last = Object.keys(S.weights).sort().at(-1), out = h('div.stack', { 'aria-live': 'polite' });
  const inp = (label, value = '') => { const i = h('input', grams({ type: 'text', autocomplete: 'off', value })); return [h('label', null, label, i), i]; };
  const [ageL, age] = inp('Age'), [aL, a] = inp(lb ? 'Height (ft)' : 'Height (cm)'), [bL, b] = inp('Height (in)'), [wL, w] = inp(`Weight (${S.settings.unit})`, last ? r1(wt(S.weights[last])) : '');
  const sex = h('select', null, h('option', { value: '' }, 'Choose'), h('option', { value: 'm' }, 'Male'), h('option', { value: 'f' }, 'Female')), act = h('select', null, ACTIVITY.map(([t], i) => h('option', { value: i, selected: i === 2 }, t)));
  const amt = kg => `${r1(Math.abs(lb ? kg / G.LB : kg))} ${S.settings.unit}`, whole = kg => r0(Math.abs(lb ? kg / G.LB : kg));
  let goal = S.settings.plan?.goal || 'hold';
  const show = res => {
    if (!res.goals[goal]) goal = 'hold';
    const x = res.goals[goal], g = GOALS[goal], t = x.targets;
    fill(out, h('h2', null, 'Pick a goal'), h('div.goals', { role: 'group', 'aria-label': 'Goal' }, Object.keys(res.goals).map(id => btn([h('b', null, GOALS[id].name), h('small', null, id === 'hold' ? 'Stay the same' : `${id.startsWith('cut') ? 'Lose' : 'Gain'} ${amt(res.goals[id].kg)} a week`)], () => { goal = id; show(res); out.querySelector('[aria-pressed=true]').focus(); }, '', { 'aria-pressed': String(id === goal) }))),
      res.why && h('p.note', null, res.why),
      h('h2', null, `${g.name}: your daily targets`), h('div.three.grams', null, C.MACROS.map(m => h('div', null, h('b', null, `${t[m]} g`), h('small', null, NAMES[m])))),
      !S.settings.hideCal && h('p.note', null, `About ${x.kcal.toLocaleString()} calories a day.`),
      x.held && h('p.note', null, 'This is gentler than usual, because going further would drop below a safe minimum amount of food for you.'),
      h('h2', null, 'How long'), h('p', null, g.weeks ? `About ${g.weeks.join(' to ')} weeks, for a ${x.kg < 0 ? 'loss' : 'gain'} of roughly ${whole(x.kg * g.weeks[0])} to ${whole(x.kg * g.weeks[1])} ${S.settings.unit}. ${g.after || ''}` : 'As long as you like.'), h('p', null, g.expect),
      h('h2', null, 'The downsides'), h('ul.downs', null, g.downs.map(d => h('li', null, d))),
      btn('Use these targets', async () => {
        const old = S.settings, week = C.weekOf(old), next = { ...C.switchWeek(old, week.mode === 'own' ? 'even' : week.mode), mode: 'maintain', training: t, plan: { goal, delta: x.delta, start: C.dayKey() } };
        if (!await saveSettings(next)) return;
        closeAll(); render(); toast(`${g.name} targets set.`, 'Undo', async () => { await saveSettings(old); render(); });
      }, 'main', { style: 'width:100%' }),
      h('p.note', null, 'This replaces your current targets. If you use high and low days, your week will average out to these numbers. It’s a starting estimate, and real needs vary a lot from person to person, so weigh in and let the fuel check adjust it. Get a doctor’s advice first if you’re pregnant, have a health condition, or have ever had an eating disorder.'));
  };
  sheet('Macro calculator', h('div.stack', null, h('form.stack', { onsubmit: e => {
    e.preventDefault(); const n = i => C.num(i.value), yrs = n(age), cm = lb ? n(a) * 30.48 + (n(b) || 0) * 2.54 : n(a), kg = n(w) * (lb ? G.LB : 1), bad = m => { out.replaceChildren(h('p.warn', null, m)); };
    if (yrs == null || yrs < 13 || yrs > 80) return bad('This calculator works for ages 13 to 80.');
    if (!sex.value) return bad('Choose male or female. The formulas need it.');
    if (!(cm >= 120 && cm <= 230) || lb && (n(b) == null && b.value.trim() || n(b) >= 12)) return bad('Check your height.');
    if (!(kg >= 30 && kg <= 250)) return bad('Check your weight.');
    show(plans({ age: Math.floor(yrs), sex: sex.value, kg, cm, act: +act.value })); out.scrollIntoView({ block: 'start' });
  } }, h('div.two', null, ageL, h('label', null, 'Sex', sex)), h('div' + (lb ? '.three' : '.two'), null, aL, lb && bL, wL), h('label', null, 'Activity', act), h('p.note', null, 'Exercise means 15 to 30 minutes with your heart rate up. Hard training means 45 minutes or more.'), h('button.main', { type: 'submit' }, 'Calculate')),
    out, h('details', null, h('summary', null, 'How this works'), h('p.note', null, 'Adults: the Mifflin-St Jeor formula and activity levels, the same method calculator.net uses. Ages 13 to 17: the 2023 Dietary Reference Intakes equations, which include food for growth. Protein is set from your weight, about a quarter comes from fat, and carbs fill the rest. Timings are rough averages. Your age, sex and height aren’t saved.'))));
}

// ---------- settings ----------
const capped = () => { const w = C.weekOf(S.settings), n = w.high.length, t = C.targets({ ...S.settings, week: { ...w, mode: 'same' } }, 'training'); return t && w.extra * n / (7 - n) > t.c * .25; };
function settings() {
  const s = S.settings, set = p => saveSettings({ ...S.settings, ...p }), week = C.weekOf(s);
  const low = h('p.warn', { hidden: true }, 'Some days are low for someone in training. Check these numbers with a doctor or sports dietitian.');
  const sums = h('div');
  const check = () => {
    const ts = ['training', 'rest'].map(t => C.targets(S.settings, t)).filter(Boolean); low.hidden = !ts.some(C.targetIsLow);
    fill(sums, ts.length && (week.mode === 'even' || S.settings.mode === 'bulk') && (week.mode === 'same' ? [['Every day', ts[0]]] : [['High days', ts[0]], ['Low days', ts[1]]]).map(([t, x]) => h('div.item', null, h('span', null, t), mac(x))));
  };
  const trio = (key, max) => h('div.three', null, C.MACROS.map(x => field(NAMES[x] + ' (g)', grams({ value: s[key][x] ?? '', onchange: async e => {
    const raw = e.target.value.trim(), n = C.num(raw, max);
    if (raw && n == null) { e.target.value = S.settings[key][x] ?? ''; return toast(`Enter a number from 0 to ${max}.`); }
    await set({ [key]: { ...S.settings[key], [x]: raw ? n : key === 'bulkAdd' ? 0 : null } }); check();
  } }))));
  const imp = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: restore });
  const key = field('Anthropic API key', { type: 'password', value: s.aiKey, onchange: async e => { await set({ aiKey: e.target.value.trim() }); toast(S.settings.aiKey ? 'Key saved on this phone.' : 'Key removed.'); } });
  const out = [h('img.brand', { src: 'logo.svg', alt: '', width: 576, height: 384 }), h('h1', { style: 'margin-bottom:1rem' }, 'Settings'),
    accountSection(),
    h('section.set', null, h('label.check', null, h('input', { type: 'checkbox', checked: s.hideCal, onchange: async e => { await set({ hideCal: e.target.checked }); } }), h('span', null, 'Hide calories', h('small', null, 'Removes them from every screen. They’re still recorded, so nothing is lost if you turn this off.')))),
    h('section.set.stack', null, h('h2', null, 'Your guy'), h('p.note', null, 'Pick his color, or go with Mr. Durpy. He powers up as you hit your macros.'), h('div.skins', { role: 'group', 'aria-label': 'Skin color' }, [...Object.keys(SKINS), DURPY].map(n => btn([guyFace(n), n], async () => { await set({ skin: n }); render(); }, '', { 'aria-pressed': String(n === s.skin) })))),
    s.plan ? h('section.set.stack', null, h('h2', null, 'Your plan'), h('p', null, h('b', null, GOALS[s.plan.goal].name), ` · Week ${planWeek()}` + (GOALS[s.plan.goal].weeks ? ` of about ${GOALS[s.plan.goal].weeks.join(' to ')}` : '')), overdue() && h('p.warn', null, 'This cut has run its course. Switch to maintain for a few weeks.'), btn('Change plan', calculator, 'main'), btn('Stop the plan and set my own numbers', async () => { await set({ plan: null }); render(); toast('Plan stopped. Your target numbers didn’t change.'); }, 'text'))
    : h('section.set.stack', null, h('h2', null, 'Mode'), seg([['maintain', 'Maintain'], ['bulk', 'Bulk']], s.mode, async mode => { await set({ mode }); render(); }, 'Mode'),
      s.mode === 'bulk' && h('div.stack', null, h('p.note', null, 'Added on top of your daily targets:'), trio('bulkAdd', 500))),
    h('section.set.stack', null, h('h2', null, 'Daily targets'), h('p.note', null, 'Work them out from your body and goal, or type in numbers from a coach, sports dietitian or doctor.'), btn('Macro calculator', calculator, s.plan ? '' : 'main'),
      seg([['same', 'Same every day'], ['cycle', 'High and low days']], week.mode === 'same' ? 'same' : 'cycle', async m => { await saveSettings(C.switchWeek(S.settings, m === 'same' ? 'same' : week.mode === 'same' ? 'even' : week.mode)); render(); }, 'Through the week'),
      week.mode === 'same' ? trio('training', 2000) : [
        h('h2', null, 'High days'), h('p.note', null, 'Tap the days you want more, like practice and lifting days. The rest are low days.'),
        h('div.week', { role: 'group', 'aria-label': 'High days' }, [1, 2, 3, 4, 5, 6, 0].map(d => btn('SMTWTFS'[d], async () => {
          const high = week.high.includes(d) ? week.high.filter(x => x !== d) : [...week.high, d];
          if (!high.length || high.length > 6) return toast('Keep at least one high day and one low day.');
          await set({ week: { ...week, high } }); render();
        }, '', { 'aria-pressed': String(week.high.includes(d)), 'aria-label': ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d] }))),
        h('label.check', null, h('input', { type: 'checkbox', checked: week.mode === 'even', onchange: async e => { await saveSettings(C.switchWeek(S.settings, e.target.checked ? 'even' : 'own')); render(); } }), h('span', null, 'Even out the week', h('small', null, 'High days get extra carbs and low days give them back, so your week averages out to your targets.'))),
        week.mode === 'even' ? [h('h2', null, 'Average day'), trio('training', 2000), field('Extra carbs on a high day (g)', grams({ value: week.extra, onchange: async e => {
          const n = C.num(e.target.value, 300); if (n == null) { e.target.value = week.extra; return toast('Enter a number from 0 to 300.'); }
          await set({ week: { ...week, extra: n } }); render();
        } }))] : [h('h2', null, 'High day targets'), trio('training', 2000), h('h2', null, 'Low day targets'), trio('rest', 2000)]],
      sums, week.mode === 'even' && capped() && h('p.note', null, 'Your extra carbs were trimmed so low days don’t drop too far.'), low),
    h('section.set.stack', null, h('h2', null, 'Weight units'), seg([['lb', 'Pounds'], ['kg', 'Kilograms']], s.unit, async unit => { await set({ unit }); render(); }, 'Weight units')),
    h('section.set.stack', { id: 'ai' }, h('h2', null, 'Photo logging'), h('p.note', null, 'The key stays on this phone and is left out of backups. The account holder has to be an adult, and should set a spending limit.'), key),
    h('section.set.stack', null, h('h2', null, 'Backup'), h('p.note', null, Y.account() ? 'Your log is also saved to your account. A backup is an extra copy you keep yourself.' : 'Your log lives only on this phone. Save a backup now and then, especially before switching phones.'), h('div.row', null, btn('Save backup', backup, 'grow'), btn('Restore backup', () => imp.click(), 'grow')), imp),
    h('section.set', null, h('p.note', null, 'Food data: USDA FoodData Central (SR Legacy). Packaged foods: ', h('a', { href: 'https://openfoodfacts.org', target: '_blank', rel: 'noopener', style: 'color:inherit' }, 'Open Food Facts'), ', available under the Open Database License.'))];
  check(); return out.filter(Boolean);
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
    if (!await confirmBox('Restore this backup?', `It has ${n} logged ${n === 1 ? 'day' : 'days'} and replaces everything on this phone${Y.account() ? ' and in your account' : ''} now.`, 'Restore backup')) return;
    const o = { settings: { ...DEFAULTS, ...b.settings, aiKey: S.settings.aiKey }, foods: b.foods, meals: b.meals, weights: b.weights || {}, workouts: b.workouts || [], routines: b.routines || [], exercises: b.exercises || [], active: S.active };
    for (const k in b.days) o['day:' + k] = b.days[k];
    clearTimeout(timer); await running; const old = await db.all(); for (const k in old) if (k === 'sync' || k.startsWith('base:')) o[k] = old[k]; // so the account learns what the restore changed
    await db.replaceAll(o); await load(); render(); toast('Backup restored.'); hooks.saved();
  } catch (e) { toast(e.message); }
}

// ---------- start ----------
document.title = APP; document.head.append(h('style', null, BUDDY_CSS));
try {
  await load(); render();
  navigator.storage?.persist?.();
  foods().catch(() => {});
  if (Y.enabled()) { arrive().catch(e => toast(e.message)).then(syncNow); addEventListener('online', syncNow); }
  // Coming back to the app: pick up a new day, and anything logged in another window.
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return syncNow(); if (!$('dialog') && !running) { await (running = load().finally(() => { running = null; })); if (tab !== 'more') render(); } syncNow(); });
} catch (e) { console.error(e); $('#view').replaceChildren(h('p.warn', null, 'Your log couldn’t be opened. Private browsing can block storage, so try a normal window.')); }
// Updates: look for one at every open and return. Load it at once if nothing has been touched yet, otherwise offer it and load it on the next return.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, reload = () => { if (!$('dialog')) location.reload(); };
  let old = !!sw.controller, touched = false, ready = false;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, true);
  sw.addEventListener('controllerchange', () => {
    if (!old) { old = true; return; } // the first install, not an update
    ready = true;
    if (touched) toast('A new version is ready.', 'Update', () => location.reload()); else reload();
  });
  sw.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ready) return reload();
    touched = false; reg.update().catch(() => {});
  })).catch(console.error);
}
