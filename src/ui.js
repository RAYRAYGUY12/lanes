import { cheer } from './native.js';
import * as db from './store.js';
import { buddy, buddyFace, TRAINING } from './buddy.js';
import { durpy, durpyFace } from './durpy.js';

// Shared interface pieces. Text always goes in as text nodes, never as HTML.
export const $ = s => document.querySelector(s);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const r0 = n => Math.round(n).toLocaleString(), r1 = n => (Math.round(n * 10) / 10).toLocaleString();
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), el = document.createElement(t);
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(k => k != null && k !== false && k !== ''));
  return el;
}
/** replaceChildren that takes nested lists and skips empty values, like h(). */
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false && k !== ''));
export const btn = (label, onclick, cls = '', props) => h('button' + (cls && '.' + cls), { type: 'button', onclick, ...props }, label);
export const field = (label, props) => h('label', null, label, h('input', { type: 'text', autocomplete: 'off', ...props }));
export const grams = props => ({ inputmode: 'decimal', ...props });
// The mascot's drawings are fixed strings from buddy.js, never user text, so parsing them as markup is safe.
export const DURPY = 'Mr. Durpy'; // the saved value on phones that already picked this look, so it stays
export const mascot = { skin: 'Brown', tiers: { p: 0, c: 0, f: 0 } };
const drawn = (cls, html) => { const el = h('div.' + cls); el.innerHTML = html; return el; };
export const guy = (pose, cls = 'guy') => drawn(cls, (mascot.skin === DURPY ? durpy : buddy)(pose, mascot));
/** Trains while you're in Settings: a new exercise every few seconds, or when you tap him. */
let move = Math.floor(Math.random() * 8);
export function trainer() {
  const ids = Object.keys(TRAINING);
  const box = h('button.trainer', { type: 'button', onclick: () => { next(); clearInterval(clock); } });
  const draw = () => { const id = ids[move % ids.length]; box.className = 'trainer' + (id === 'bolt' ? ' night' : ''); box.setAttribute('aria-label', `Zeus: ${TRAINING[id]}. Show the next exercise.`); box.replaceChildren(guy(id)); };
  const next = () => { move++; draw(); };
  const clock = setInterval(() => { if (!box.isConnected) clearInterval(clock); else if (!document.hidden && !document.querySelector('dialog[open]')) next(); }, 9000);
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) clearInterval(clock);
  draw(); return box;
}
export const guyFace = skin => { const el = drawn('face', skin === DURPY ? durpyFace() : buddyFace(skin)); el.setAttribute('aria-hidden', 'true'); return el; };
export const hooks = {};
let toastTimer;
export function toast(msg, action, fn, pose) {
  const t = $('#toast');
  t.classList.toggle('big', !!pose); if (pose) cheer();
  t.replaceChildren(...(pose ? [guy(pose)] : []), h('span', null, msg), ...(action ? [btn(action, () => { t.hidePopover(); fn(); })] : []));
  if (t.matches(':popover-open')) t.hidePopover(); // reopening keeps it above any open sheet
  t.showPopover(); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.matches(':popover-open') && t.hidePopover(), action ? 6000 : 3500);
}
export async function save(key, value) {
  try { await db.put(key, value); if (key !== 'active') hooks.saved?.(); return true; }
  catch (e) { console.error(e); toast('Not saved. Your phone may be out of storage.'); return false; }
}
export function sheet(title, body, { ask = false, onclose } = {}) {
  const d = h(ask ? 'dialog.ask' : 'dialog', { 'aria-label': title }, h('header', null, h('h1', null, title), !ask && btn('Close', () => d.close())), body);
  d.addEventListener('close', () => { onclose?.(); d.remove(); });
  document.body.append(d); d.showModal();
  return d;
}
export const confirmBox = (title, text, yes) => new Promise(ok => {
  let res = false;
  const d = sheet(title, h('div.stack', null, h('p', null, text), h('div.row', null, btn('Cancel', () => d.close(), 'grow'), btn(yes, () => { res = true; d.close(); }, 'main.grow'))), { ask: true, onclose: () => ok(res) });
});
export const closeAll = () => document.querySelectorAll('dialog').forEach(d => d.close());


const SVG = 'http://www.w3.org/2000/svg';
export function v(tag, props, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, x] of Object.entries(props || {})) if (x != null) el.setAttribute(k, x);
  el.append(...kids.flat(3).filter(k => k != null && k !== false)); return el;
}
const PATHS = { dash: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z', log: 'M7 3v7a3 3 0 0 0 2 2.8V21M5 3v5M9 3v5M11 3v7a3 3 0 0 1-2 2.8M17 21v-7M17 14c-2 0-3-2-3-5s1-6 3-6z', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', more: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-3.800 3.200-5.500 7.500-5.500s7.500 1.700 7.500 5.500', plus: 'M12 5v14M5 12h14', scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13.500 9v6M16 9v6' };
export const icon = n => v('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, v('path', { d: PATHS[n] }));

/** Tap or drag anywhere on a chart: calls pick(index) for the nearest column. */
function touchable(svg, n, left, width, pick) {
  const at = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * svg.viewBox.baseVal.width; pick(Math.max(0, Math.min(n - 1, Math.floor((x - left) / width * n)))); };
  svg.addEventListener('pointerdown', at); svg.addEventListener('pointermove', e => (e.buttons || e.pointerType === 'mouse') && at(e));
  let i = n - 1; svg.setAttribute('tabindex', 0);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); i = Math.max(0, Math.min(n - 1, i + d)); pick(i); } });
}
export const niceMax = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= m) || 1; };
const grid = (W, H, B, max, fmt) => [0, .25, .5, .75, 1].map(t => { const y = 8 + (1 - t) * (H - B - 8); return [v('line', { x1: 0, x2: W - 36, y1: y, y2: y, class: 'gridline' }), t % .5 === 0 && v('text', { x: W, y: y + 4, 'text-anchor': 'end', class: 'tick' }, fmt(max * t))]; });
/** rows: [{label, parts:[{cls, value}]}] */
export function stackChart(rows, { pick, label, ticks = 4, least = 0 }) {
  const W = 340, H = 230, B = 22, max = niceMax(Math.max(least, ...rows.map(r => r.parts.reduce((s, p) => s + p.value, 0)))), w = (W - 40) / rows.length, bw = Math.min(24, Math.max(2, w - (w > 8 ? 3 : 1)));
  const svg = v('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label }, grid(W, H, B, max, x => r0(x)));
  const every = Math.ceil(rows.length / ticks);
  const cols = rows.map((r, i) => {
    let y = H - B; const x = i * w + (w - bw) / 2;
    const g = v('g', { class: 'col' }, r.parts.map(p => { const t = p.value / max * (H - B - 8); y -= t; return t > .3 && v('rect', { x, y, width: bw, height: Math.max(.3, t - (t > 4 ? 1.5 : 0)), rx: Math.min(2, bw / 3), class: p.cls }); }));
    return [g, i % every === 0 && v('text', { x: i ? x + bw / 2 : 0, y: H - 5, 'text-anchor': i ? 'middle' : 'start', class: 'tick' }, r.label)];
  });
  svg.append(...cols.flat().filter(Boolean));
  touchable(svg, rows.length, 0, W - 40, i => { cols.forEach((c, j) => c[0].setAttribute('class', 'col' + (j === i ? '' : ' faded'))); pick(i); });
  return svg;
}
/** points: [{x, y, label}] with x ascending */
export function lineChart(points, { pick, label, fmt }) {
  const W = 340, H = 180, B = 22, ys = points.map(p => p.y), lo0 = Math.min(...ys), hi0 = Math.max(...ys), pad = Math.max((hi0 - lo0) * .2, hi0 * .03, 1), lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const x0 = points[0].x, xr = points.at(-1).x - x0 || 1, X = p => points.length === 1 ? 150 : 8 + (p.x - x0) / xr * (W - 60), Y = y => 8 + (hi - y) / (hi - lo) * (H - B - 8);
  const dots = points.map(p => v('circle', { cx: X(p), cy: Y(p.y), r: points.length > 25 ? 2.5 : 4, class: 'dot' }));
  const svg = v('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    [lo, (lo + hi) / 2, hi].map(y => [v('line', { x1: 0, x2: W - 36, y1: Y(y), y2: Y(y), class: 'gridline' }), v('text', { x: W, y: Y(y) + 4, 'text-anchor': 'end', class: 'tick' }, fmt(y))]),
    v('polyline', { points: points.map(p => `${X(p)},${Y(p.y)}`).join(' '), class: 'trend' }), dots,
    v('text', { x: 0, y: H - 5, class: 'tick' }, points[0].label), points.length > 1 && v('text', { x: W - 40, y: H - 5, 'text-anchor': 'end', class: 'tick' }, points.at(-1).label));
  const sel = i => { dots.forEach((d, j) => d.setAttribute('class', 'dot' + (j === i ? ' on' : ''))); pick(i); };
  touchable(svg, 100, 0, W - 40, c => { const x = c / 100 * (W - 40); let b = 0; points.forEach((p, i) => { if (Math.abs(X(p) - x) < Math.abs(X(points[b]) - x)) b = i; }); sel(b); });
  return svg;
}
