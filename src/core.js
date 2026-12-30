// Pure tracking logic. No DOM, no storage: everything here is covered by tests/core.test.mjs.
import { COMMON } from './common.js';

export const MACROS = ['p', 'c', 'f'];
export const ZERO = () => ({ k: 0, p: 0, c: 0, f: 0 });

/** Local calendar day, not UTC, so a late dinner stays on the right date. */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function shiftDay(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}

/** "1.5" and "1,5" both work. Returns null for anything that isn't a sane number. */
export function num(v, max = 10000) {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return n <= max ? n : null;
}

/** Unrounded. Rounding happens only on display. */
export function scale(per100, grams) {
  const o = ZERO();
  for (const x in o) o[x] = (per100[x] || 0) * grams / 100;
  return o;
}
export function total(entries) {
  return entries.reduce((t, e) => {
    const m = scale(e.food.per100, e.grams);
    for (const x in t) t[x] += m[x];
    return t;
  }, ZERO());
}

export const kcalFromMacros = m => 4 * m.p + 4 * m.c + 9 * m.f + 7 * (m.a || 0);

/** True when a food's numbers contradict each other (typo, per-serving values entered as per-100 g...). */
export function looksWrong(m) {
  if (m.p + m.c + m.f > 105) return true;
  // Fiber, sugar alcohols and label rounding move real foods off 4/4/9, so the tolerance is wide.
  const est = kcalFromMacros(m), diff = Math.abs(est - m.k);
  return diff > 40 && diff > 0.25 * Math.max(est, m.k);
}

const set3 = t => t && MACROS.every(x => t[x] != null);
/**
 * How targets move through the week. mode: same | even (s.training is the weekly average, high days get extra carbs and low
 * days give them back) | own (s.training is a high day, s.rest a low day). high: weekdays, 0 = Sunday. Days store their type
 * as 'training' (high) or 'rest' (low), the names they had before high and low days existed.
 */
export function weekOf(s) {
  const w = s.week || {}, high = Array.isArray(w.high) ? w.high : null;
  return { mode: ['same', 'even', 'own'].includes(w.mode) ? w.mode : set3(s.rest) ? 'own' : 'same', high: high || (set3(s.rest) && !s.week ? [0, 1, 2, 3, 4, 5, 6] : [1, 3, 5]), extra: w.extra >= 0 ? w.extra : 50 };
}
export function dayType(s, key) {
  const w = weekOf(s), [y, m, d] = key.split('-').map(Number);
  return w.mode === 'same' || w.high.includes(new Date(y, m - 1, d, 12).getDay()) ? 'training' : 'rest';
}
/** Targets for a day, or null when none are set. */
export function targets(s, type) {
  const w = weekOf(s), n = w.high.length, base = w.mode === 'own' && type === 'rest' && set3(s.rest) ? s.rest : s.training;
  if (!set3(base)) return null;
  const add = s.mode === 'bulk' ? s.bulkAdd : {}, out = Object.fromEntries(MACROS.map(x => [x, base[x] + (add[x] || 0)]));
  if (w.mode === 'even' && n > 0 && n < 7) {
    const down = Math.min(w.extra * n / (7 - n), out.c * .25); // a low day never drops by more than a quarter of its carbs
    out.c = Math.round(type === 'rest' ? out.c - down : out.c + down * (7 - n) / n);
  }
  return out;
}
/** Settings for another kind of week, keeping the weekly average the same. */
export function switchWeek(s, mode) {
  const w = weekOf(s), plain = { ...s, mode: 'maintain' }, hi = targets(plain, 'training'), lo = targets(plain, 'rest'), n = w.high.length;
  const week = { ...w, mode, high: n > 0 && n < 7 ? w.high : [1, 3, 5] };
  if (!hi || mode === w.mode) return { ...s, week };
  if (mode === 'own') { const t = { ...plain, week: { ...week, mode: w.mode === 'same' ? 'even' : w.mode } }; return { ...s, week, training: targets(t, 'training'), rest: targets(t, 'rest') }; }
  const avg = w.mode === 'own' ? Object.fromEntries(MACROS.map(x => [x, Math.round((hi[x] * n + lo[x] * (7 - n)) / 7)])) : s.training;
  return { ...s, week, training: avg, rest: { p: null, c: null, f: null } };
}
/** Low enough that a training teenager or adult should have a professional confirm it. */
export const targetIsLow = t => kcalFromMacros(t) < 2000;

const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .split(/[^a-z0-9%]+/).filter(Boolean).map(w => (w.length > 3 && !w.endsWith('ss') ? w.replace(/ies$/, 'y').replace(/(?<=o|ch|sh)es$|s$/, '') : w));

/** items: [{name, boost?}]. Adds a cached word list, so searching ~8,000 foods stays instant. */
export function search(items, query, limit = 40) {
  const q = words(query);
  if (!q.length) return [];
  const hits = [];
  for (const it of items) {
    const w = it._w ??= words(it.name);
    let score = it.boost || 0, ok = true;
    for (const t of q) {
      let i = w.indexOf(t);
      if (i >= 0) score += 10;
      else if ((i = w.findIndex(x => x.startsWith(t))) >= 0) score += 5;
      else { ok = false; break; }
      if (i === 0) score += 12; else score -= Math.min(i, 8) * 0.5;
    }
    if (!ok) continue;
    score -= w.length * 0.6;
    const n = it.name;
    if (/\b[A-Z]{4,}/.test(n)) score -= 9;                                   // brand names, unless typed
    if (/\b(raw|cooked|roasted|grilled|boiled|plain)\b/i.test(n)) score += 3; // everyday forms
    if (/infant|babyfood|dehydrated|dried|powder|canned|frozen|imitation|flour|industrial|skin only|giblets/i.test(n)) score -= 7;
    hits.push([score, it]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map(h => h[1]);
}

export const usdaFood = r => ({
  id: 'usda:' + r[0], src: 'usda', name: COMMON[r[0]] || r[1], ...(COMMON[r[0]] && { full: r[1], boost: 25 }),
  per100: { k: r[2], p: r[3], c: r[4], f: r[5], a: r[6] }, portions: r[7],
});

/** Open Food Facts product -> food. Unknown nutrients stay null: a gap must never be logged as 0 g. */
export function offFood(code, product) {
  const n = product.nutriments || {};
  const g = x => (n[x] === '' || n[x] == null || !Number.isFinite(+n[x]) || +n[x] < 0 ? null : +n[x]);
  const per100 = { p: g('proteins_100g'), c: g('carbohydrates_100g'), f: g('fat_100g'), a: 0 };
  const kj = g('energy_100g');
  per100.k = g('energy-kcal_100g') ?? (kj == null ? null : kj / 4.184);
  if (per100.k == null && MACROS.every(x => per100[x] != null)) per100.k = kcalFromMacros(per100);
  const sg = Number(product.serving_quantity);
  return {
    id: 'off:' + code, src: 'off', code,
    name: [product.product_name, (product.brands || '').split(',')[0].trim()].filter(Boolean).join(', ') || 'Unnamed product',
    per100, portions: sg > 0 ? [[`1 serving (${product.serving_size || sg + ' g'})`, sg]] : [],
  };
}

/** Checks the GS1 check digit so a misread barcode can't pull up a different product. */
export function validBarcode(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const d = [...code].map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, x, i) => s + x * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === check;
}

/** Throws if a backup is damaged, so a bad file can never replace good data. */
export function checkBackup(b) {
  const fail = why => { throw new Error('That backup file is not usable: ' + why); };
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const n = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const entry = e => obj(e) && n(e.grams) && food(e.food);
  const food = f => obj(f) && typeof f.name === 'string' && typeof f.id === 'string' && obj(f.per100)
    && ['k', 'p', 'c', 'f'].every(x => n(f.per100[x]))
    && Array.isArray(f.portions) && f.portions.every(p => Array.isArray(p) && typeof p[0] === 'string' && n(p[1]));
  if (!obj(b) || b.app !== 'lanes' || b.version !== 1) fail('it was not made by this app.');
  if (!obj(b.settings) || !obj(b.days) || !obj(b.foods) || !Array.isArray(b.meals)) fail('parts are missing.');
  for (const [k, d] of Object.entries(b.days))
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !obj(d) || !Array.isArray(d.entries) || !d.entries.every(entry)) fail(`the day ${k} is damaged.`);
  if (!Object.values(b.foods).every(food)) fail('a saved food is damaged.');
  if (!b.meals.every(m => obj(m) && typeof m.name === 'string' && Array.isArray(m.items) && m.items.every(entry))) fail('a saved meal is damaged.');
  return b;
}

// ---------- fuel check: learns what your body uses from food eaten and weight trend ----------
const KCAL_PER_KG = 7700, WINDOW = 28;
const dayNum = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

/** Least-squares slope in kg/day with its standard error, so noisy scales lead to "not sure yet", not a wrong answer. */
export function trend(points) {
  const n = points.length, mx = points.reduce((s, p) => s + p[0], 0) / n, my = points.reduce((s, p) => s + p[1], 0) / n;
  const sxx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const slope = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  const sse = points.reduce((s, p) => s + (p[1] - my - slope * (p[0] - mx)) ** 2, 0);
  return { slope, mean: my, se: Math.sqrt(sse / (n - 2) / sxx) };
}

/**
 * Answers one question: is this person eating enough? By design it can only suggest eating more, never less, and on a planned cut it only speaks up when the cut goes deeper than planned.
 * status: learning | enough | raise (targets are too low) | under (targets are fine, eating isn't reaching them)
 */
export function fuelCheck(days, weights, settings, today) {
  const end = dayNum(today), inWin = k => dayNum(k) > end - WINDOW && dayNum(k) <= end;
  const pts = Object.keys(weights).filter(inWin).sort().map(k => [dayNum(k), weights[k]]);
  const first = pts[0]?.[0] ?? end, last = pts.at(-1)?.[0] ?? end, span = last - first;
  const eaten = Object.keys(days).filter(k => inWin(k) && k !== today && days[k].entries.length).map(k => ({ k, kcal: total(days[k].entries).k }));
  const learning = { status: 'learning', weighIns: pts.length, foodDays: eaten.length };
  if (pts.length < 6 || span < 14) return learning;
  const inSpan = eaten.filter(e => dayNum(e.k) >= first && dayNum(e.k) <= last);
  // A day far below the usual is almost always a half-logged day. Counting it would make needs look too small.
  const mid = inSpan.map(e => e.kcal).sort((a, b) => a - b)[inSpan.length >> 1] || 0, full = inSpan.filter(e => e.kcal >= mid / 2);
  if (full.length < 10 || full.length < span * 0.7) return learning;
  const t = trend(pts), avg = full.reduce((s, e) => s + e.kcal, 0) / full.length, burn = avg - t.slope * KCAL_PER_KG;
  if (t.se * KCAL_PER_KG > 300 || burn < 1200 || burn > 7000) return { ...learning, noisy: true };
  const aim = settings.plan?.delta || 0, need = burn + (aim < 0 ? aim : Math.max(aim, settings.mode === 'bulk' ? 300 : 150)); // the extra covers growth; only a planned cut goes under
  const goals = full.map(e => targets(settings, days[e.k].type)), goal = goals[0] && goals.reduce((s, g) => s + kcalFromMacros(g), 0) / goals.length;
  const carbs = x => Math.min(100, Math.ceil(x / 4 / 5) * 5);
  const out = { need, burn, losingFast: t.slope * 7 < (aim < 0 ? -0.012 : -0.005) * t.mean, days: full.length, weighIns: pts.length };
  if (need - avg <= 100) return { ...out, status: 'enough' };
  if (goal == null || need - goal > 80) return { ...out, status: 'raise', carbs: carbs(need - (goal ?? avg)) };
  return { ...out, status: 'under', carbs: carbs(need - avg) };
}

/** Groups logged days for the nutrition chart. Each bucket is an average per logged day. */
export function buckets(days, from, to, size) {
  const out = [], a = dayNum(from), b = dayNum(to);
  for (let s = a; s <= b; s += size) {
    const ks = []; for (let i = s; i < Math.min(s + size, b + 1); i++) { const k = shiftDay(from, i - a); if (days[k]?.entries.length) ks.push(k); }
    const m = ZERO(); for (const k of ks) { const t = total(days[k].entries); for (const x in m) m[x] += t[x] / ks.length; }
    out.push({ from: shiftDay(from, s - a), to: shiftDay(from, Math.min(s + size - 1, b) - a), n: ks.length, ...m });
  }
  return out;
}
export const daysBetween = (a, b) => dayNum(b) - dayNum(a);

/** Points needed for tiers 1 to 4. */
export const TIER_AT = [3, 7, 14, 30];
/**
 * Mascot progress for each macro. A day counts once you reach 90% of the target, and going over is never punished.
 * One missed day is free. Each one after that in a row costs 2 points. Today can only help until it is over.
 */
export function progress(days, settings, today) {
  const keys = Object.keys(days).filter(k => k <= today && days[k].entries.length).sort(), out = {};
  for (const x of MACROS) {
    let points = 0, missed = 0;
    for (let k = keys[0]; k && k <= today; k = shiftDay(k, 1)) {
      const d = days[k], t = d && 'target' in d && k < today ? d.target : targets(settings, d?.type || 'training');
      if (!t) continue;
      if (d && d.entries.length && total(d.entries)[x] >= t[x] * .9) { points = Math.min(TIER_AT[3], points + 1); missed = 0; }
      else if (k < today && ++missed > 1) points = Math.max(0, points - 2);
    }
    out[x] = { points, tier: TIER_AT.filter(n => points >= n).length, missed };
  }
  return out;
}
