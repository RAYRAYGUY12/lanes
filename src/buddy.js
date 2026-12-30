// The mascot. Every pose is a list of frames drawn from the same parts, so it looks the same everywhere.
// buddy('lift', { tiers: { p, c, f }, skin }) returns an <svg> string; BUDDY_CSS plays the frames.
const K = '#191919', RED = '#f0402e', BONE = '#efece4', BUN = '#e8a648';
export const SKINS = { Light: '#f6cfae', Tan: '#e2a878', Brown: '#c07d4e', Deep: '#8f5835', Dark: '#6f4329', Green: '#7cc05a', Blue: '#5fa8e8', Purple: '#a98be6', Pink: '#f291b5' };
let uid = 0, SKIN = SKINS.Brown;
const p = (d, f = 'none', w = 5) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const oval = (x, y, rx, ry, f, w = 5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
const line = (a, b, w, c) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;

const bar = y => p(`M10 ${y}H230`, 'none', 7) + [[8, 26], [22, 18]].map(([x, h]) => [x, 240 - x - 12].map(v => `<rect x="${v}" y="${y - h}" width="12" height="${2 * h}" rx="5" fill="${h > 20 ? RED : BONE}" stroke="${K}" stroke-width="4"/>`).join('')).join('');
function burger(y, bites) {
  const i = 'b' + uid++, cut = [[], [[112, -24, 11], [127, -23, 12]], [[100, -21, 13], [119, -23, 17], [138, -21, 13]]][bites];
  return `<mask id="${i}"><rect width="240" height="240" fill="#fff"/>${cut.map(([x, dy, r]) => `<circle cx="${x}" cy="${y + dy}" r="${r}"/>`).join('')}</mask><g mask="url(#${i})">${p(`M91 ${y - 2}q0-25 29-25t29 25z`, BUN)}${p(`M90 ${y + 9}h60`, 'none', 14)}<path d="M92 ${y + 9}h56" stroke="#7a3d22" stroke-width="6" stroke-linecap="round"/>${p(`M91 ${y + 16}h58q0 14-13 14h-32q-13 0-13-14z`, BUN)}<path d="M90 ${y + 1}q7 9 15 2t15 2 15-2 15-1" fill="none" stroke="#5fae45" stroke-width="6" stroke-linecap="round"/></g>`;
}
const flip = q => [240 - q[0], q[1]];

// One arm from shoulder to elbow to hand. The eye sits on the biceps, so it moves with the arm.
function arm(S, E, H, tier) {
  const u = 27 + tier * 3, f = 20 + tier * 3.5, r = 14 + tier * 1.3;
  const dx = E[0] - S[0], dy = E[1] - S[1], len = Math.hypot(dx, dy), s = dx > 0 ? -1 : 1; // the muscle always bulges upward
  const k = 13 + tier * 4.5, n = [-dy / len * s, dx / len * s], m = [S[0] + dx * .46 + n[0] * k, S[1] + dy * .46 + n[1] * k], a = Math.atan2(dy, dx) * 180 / Math.PI;
  const shape = (c, o) => line(S, E, u + o, c) + line(E, H, f + o, c) + `<ellipse cx="${m[0]}" cy="${m[1]}" rx="${len * .36 + tier + o / 2}" ry="${20 + tier * 3.5 + o / 2}" transform="rotate(${a} ${m[0]} ${m[1]})" fill="${c}"/><circle cx="${H[0]}" cy="${H[1]}" r="${r + o / 2}" fill="${c}"/>`;
  const vx = E[0] - H[0], vy = E[1] - H[1], v = Math.hypot(vx, vy), w = [H[0] + vx / v * (r + 9), H[1] + vy / v * (r + 9)], q = [-vy / v * f * .5, vx / v * f * .5];
  const band = [[17, K], [9, RED]].map(([t, c]) => `<path d="M${w[0] - q[0]} ${w[1] - q[1]}L${w[0] + q[0]} ${w[1] + q[1]}" stroke="${c}" stroke-width="${t}"/>`).join('');
  return { shape, band, eye: m, H, r };
}
const EYE = {
  open: (x, y, look) => oval(x, y, 13, 15, '#fff', 4) + `<circle cx="${x + look[0]}" cy="${y + look[1]}" r="6.5" fill="${K}"/><circle cx="${x + look[0] + 2}" cy="${y + look[1] - 2}" r="2" fill="#fff"/>`,
  shut: (x, y) => p(`M${x - 11} ${y}q11 9 22 0`), happy: (x, y) => p(`M${x - 11} ${y + 5}q11-18 22 0`),
  strain: (x, y) => p(x < 120 ? `M${x - 9} ${y - 9}l18 9-18 9` : `M${x + 9} ${y - 9}l-18 9 18 9`),
};
const BROW = { mad: (x, y, s) => p(`M${x - s * 13} ${y - 13}l${s * 25}-10`, 'none', 6), up: (x, y) => p(`M${x - 10} ${y - 21}q10-8 20 0`), '': () => '' };
const legs = (h, spread) => [-1, 1].map(s => { const a = 120 + s * 20, x = a + s * spread, y = 162 + h; return line([a, 156], [x, y], 17, K) + line([a, 156], [x, y], 8, SKIN) + p(`M${x - s * 8} ${y + 11}q0-15 ${s * 9}-15 ${s * 14} 0 ${s * 15} 15z`, '#fff', 4); }).join('');
// Carbs set the fists on fire.
const flame = ([x, y], r, n, i) => { if (!n) return ''; const h = 13 + n * 9 + (i % 2) * 5, w = r + 4 + n * 2, k = i % 2 ? 5 : -5, one = (h, w, c, o) => p(`M${x - w} ${y + 4}q-3-${h * .5} ${w * .55 + k}-${h * .75} 0 ${h * .25} ${w * .3} ${h * .3} 0-${h * .5} ${w * .35 - k}-${h + r * .6} 2 ${h * .5} ${w * .6} ${h * .65} ${w * .35} ${h * .25} ${w * .2} ${h * .8 + r * .1}q-${w} ${w} -${2 * w} 0z`, c, o); return one(h, w, '#ff9a1f', 4) + one(h * .55, w * .62, '#ffe05c', 0); };
const crown = i => p(`M96 ${62 - i % 2 * 3}l-5-28 16 12 13-20 13 20 16-12-5 28z`, '#ffd23f') + `<circle cx="120" cy="${50 - i % 2 * 3}" r="4" fill="${RED}"/>`;

/** One frame. r and l are [elbow, hand]; l mirrors r when left out. */
function frame({ r, l, dy = 0, tiers, i = 0, behind = '', held = '', over = '', h = 18, spread = 0, eyes = 'open', brow = '', look = [0, 1] }) {
  const L = l || r.map(flip), S = [127, 150 + dy], A = [arm(S, r[0], r[1], tiers.p), arm(flip(S), L[0], L[1], tiers.p)], all = (c, o) => A.map(a => a.shape(c, o)).join('');
  // Fat gives it the glow.
  const glow = tiers.f ? [[1, .28], [.55, .45]].map(([z, o]) => `<g opacity="${o}">${all('#2fe0c0', 12 + (tiers.f * 9 + i % 2 * 4) * z)}</g>`).join('') : '';
  const full = tiers.p + tiers.c + tiers.f === 12;
  return glow + (h ? legs(h, spread) : '') + behind + A.map(a => behind ? '' : flame(a.H, a.r, held ? Math.min(2, tiers.c) : tiers.c, i)).join('') + all(K, 10) + all(SKIN, 0) + line([120, 150 + dy], [120, A[0].eye[1] + 14], 12, SKIN)
    + A.map(a => a.band).join('')
    + A.map((a, j) => EYE[eyes](a.eye[0], a.eye[1], look) + BROW[brow](a.eye[0], a.eye[1], j ? -1 : 1)).join('')
    + held + A.map((a, j) => (held ? `<circle cx="${a.H[0]}" cy="${a.H[1]}" r="${a.r}" fill="${SKIN}" stroke="${K}" stroke-width="5"/>` : '') + [-5, 1, 7].map(y => p(`M${a.H[0] - 6} ${a.H[1] + y - 1}h12`, 'none', 3)).join('')).join('') + (full && !held && !behind ? crown(i) : '') + over;
}
const rays = o => p(o ? 'M120 48V34M84 56L75 44M156 56l9-12' : 'M120 54V44M88 60l-6-8M152 60l6-8', 'none', 5);
const star = (x, y, s) => p(`M${x} ${y - s}l${s * .3} ${s * .7} ${s * .7} ${s * .3}-${s * .7} ${s * .3}-${s * .3} ${s * .7}-${s * .3}-${s * .7}-${s * .7}-${s * .3} ${s * .7}-${s * .3}z`, '#ffd23f', 4);
const zed = (x, y, s) => p(`M${x} ${y}h${s}l-${s} ${s}h${s}`, 'none', 4);
const POSES = {
  flex: () => { const a = { r: [[196, 150], [202, 84]] }, b = { r: [[196, 146], [196, 76]], dy: -3 }; return [a, a, b, b, a, { ...a, eyes: 'shut' }, b, b].map(f => ({ brow: 'mad', ...f })); },
  hello: () => [[[196, 78]], [[212, 78]], [[222, 84]], [[212, 78]]].map(([x]) => ({ r: [[196, 144], x], l: [[44, 152], [30, 188]], brow: 'up' })),
  lift: () => { const dn = { r: [[208, 176], [190, 120]], held: bar(120), brow: 'mad', dy: 3, spread: 7 }, mid = { r: [[208, 132], [192, 76]], held: bar(76), eyes: 'strain', spread: 7 }, up = { r: [[192, 100], [186, 32]], held: bar(32), brow: 'mad', look: [0, -5], dy: -2, spread: 7 }; return [dn, dn, mid, up, up, up, mid]; },
  // The burger dips into the gap between the biceps and comes back with a bite missing.
  eat: tiers => { const f = (y0, n, o, y = y0 - tiers.p * 6) => ({ r: [[207, 146], [154, y + 8]], behind: burger(y, n), look: [0, 1], ...o }); return [f(64, 0, { brow: 'up', look: [0, -6] }), f(74, 0, { brow: 'up', look: [0, -5] }), f(108, 0, { eyes: 'happy' }), f(70, 1, { eyes: 'happy', dy: -3 }), f(72, 1, { eyes: 'happy' }), f(108, 1, { eyes: 'happy' }), f(70, 2, { eyes: 'happy', dy: -3 }), f(72, 2, { eyes: 'happy' })]; },
  best: () => { const f = (dy, o, s) => ({ r: [[202, 138 + dy], [204, 76 + dy]], dy, spread: dy ? 10 : 2, eyes: 'happy', over: `<g transform="translate(0 28)">${rays(o)}</g>` + star(24, s ? 34 : 42, s ? 17 : 12) + star(220, s ? 24 : 18, s ? 11 : 16) + star(40, 192, s ? 9 : 13) }); return [f(0, 0, 0), f(-14, 1, 1), f(-14, 1, 0), f(0, 0, 1)]; },
  rest: () => { const f = (dy, z) => ({ r: [[192, 158 + dy], [222, 187]], dy, eyes: 'shut', over: zed(150, 84, 10) + (z > 0 ? zed(168, 58, 14) : '') + (z > 1 ? zed(190, 28, 18) : '') }); return [f(0, 0), f(0, 1), f(3, 2), f(3, 2)]; },
};
const SPEED = { flex: .2, hello: .16, lift: .2, eat: .26, best: .14, rest: .6 }, STILL = { lift: 3, eat: 3, best: 1, rest: 3 }, LABEL = { flex: 'Flexing', hello: 'Waving', lift: 'Lifting a barbell', eat: 'Eating a burger', best: 'Celebrating a new best', rest: 'Resting' };
const wobble = id => [3, 8].map((s, i) => `<filter id="${id}${i}" x="-20" y="-50" width="280" height="270" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="${s}"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`).join('');
const NONE = { p: 0, c: 0, f: 0 };
export const POSE_NAMES = Object.keys(POSES);
export function buddy(pose, { tiers = NONE, skin = 'Brown' } = {}) {
  SKIN = SKINS[skin] || SKINS.Brown;
  const id = 'w' + uid++, fs = POSES[pose](tiers), n = fs.length, t = n * SPEED[pose];
  return `<svg class="buddy" viewBox="-14 -30 268 240" role="img" aria-label="${LABEL[pose]}"><defs>${wobble(id)}</defs>${fs.map((f, i) => `<g class="bf${i === (STILL[pose] || 0) ? ' still' : ''}" filter="url(#${id}${i % 2})" style="animation:bf${n} ${t}s ${(i / n - 1) * t}s infinite step-end">${frame({ ...f, tiers, i })}</g>`).join('')}</svg>`;
}
/** Without legs, for the app icon and other small spots. */
export const buddyFace = (skin = 'Brown') => { SKIN = SKINS[skin] || SKINS.Brown; return `<svg viewBox="16 62 208 112" role="img" aria-label="Mascot"><defs><clipPath id="c${++uid}"><path d="M0 0h240v176H0z"/></clipPath></defs><g clip-path="url(#c${uid})">${frame({ r: [[196, 150], [200, 88]], tiers: { p: 2, c: 0, f: 0 }, brow: 'mad', h: 0 })}</g></svg>`; };
export const BUDDY_CSS = '.buddy{display:block;width:100%}.bf{visibility:hidden}' + [4, 7, 8].map(n => `@keyframes bf${n}{0%{visibility:visible}${Math.floor(1e6 / n) / 1e4}%,100%{visibility:hidden}}`).join('') + '@media(prefers-reduced-motion:reduce){.bf{animation:none!important}.bf.still{visibility:visible}}';
