// Zeus in his Durpy look, the first way he was drawn, kept as a pick in Settings. Same poses, tiers and training as buddy.js, which also has the CSS that plays them.
import { TRAINING, STAGE, SPEED as PACE, STILL as HOLD, step, cycle, wave, bolt, burst, hill, pulley, rope, climb, stairs } from './buddy.js';
const K = '#191919', RED = '#f0402e', BONE = '#efece4', BUN = '#e8a648';
const SKIN = '#c07d4e', SWEATS = '#a6a8ab';
let uid = 0;
const p = (d, f = 'none', w = 5) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const oval = (x, y, rx, ry, f, w = 5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
const line = (a, b, w, c) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;

const bar = (y, w = 0) => p(`M${10 - w} ${y}H${230 + w}`, 'none', 7) + [[8, 26], [22, 18]].map(([x, h]) => [x - w, 240 - x - 12 + w].map(v => `<rect x="${v}" y="${y - h}" width="12" height="${2 * h}" rx="5" fill="${h > 20 ? RED : BONE}" stroke="${K}" stroke-width="4"/>`).join('')).join('');
function burger(y, bites) {
  const i = 'db' + uid++, cut = [[], [[112, -24, 11], [127, -23, 12]], [[100, -21, 13], [119, -23, 17], [138, -21, 13]]][bites];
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
  back: () => '',
  open: (x, y, look) => oval(x, y, 13, 15, '#fff', 4) + `<circle cx="${x + look[0]}" cy="${y + look[1]}" r="6.5" fill="${K}"/><circle cx="${x + look[0] + 2}" cy="${y + look[1] - 2}" r="2" fill="#fff"/>`,
  shut: (x, y) => p(`M${x - 11} ${y}q11 9 22 0`), happy: (x, y) => p(`M${x - 11} ${y + 5}q11-18 22 0`),
  strain: (x, y) => p(x < 120 ? `M${x - 9} ${y - 9}l18 9-18 9` : `M${x + 9} ${y - 9}l-18 9 18 9`),
};
const BROW = { mad: (x, y, s) => p(`M${x - s * 13} ${y - 13}l${s * 25}-10`, 'none', 6), up: (x, y) => p(`M${x - 10} ${y - 21}q10-8 20 0`), '': () => '' };
const legs = (h, spread) => [-1, 1].map(s => { const a = 120 + s * 20, x = a + s * spread, y = 162 + h; return line([a, 156], [x, y], 17, K) + line([a, 156], [x, y], 8, SKIN) + p(`M${x - s * 8} ${y + 11}q0-15 ${s * 9}-15 ${s * 14} 0 ${s * 15} 15z`, '#fff', 4); }).join('');
/** Places each leg by itself, like buddy.js: [hip, knee, ankle, shoe angle, side]. */
const stepped = (steps, c = SKIN) => steps.map(([a, k, b, turn, s = 1]) => { const d = `M${a}Q${k} ${b}`; return `<path d="${d}" fill="none" stroke="${K}" stroke-width="17" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${c === SKIN ? 8 : 10}" stroke-linecap="round"/><g transform="translate(${b}) scale(${s} 1) rotate(${turn})">${p('M-8 11q0-15 9-15 14 0 15 15z', '#fff', 4)}</g>`; }).join('');
// Carbs set the fists on fire.
const flame = ([x, y], r, n, i) => { if (!n) return ''; const h = 13 + n * 9 + (i % 2) * 5, w = r + 4 + n * 2, k = i % 2 ? 5 : -5, one = (h, w, c, o) => p(`M${x - w} ${y + 4}q-3-${h * .5} ${w * .55 + k}-${h * .75} 0 ${h * .25} ${w * .3} ${h * .3} 0-${h * .5} ${w * .35 - k}-${h + r * .6} 2 ${h * .5} ${w * .6} ${h * .65} ${w * .35} ${h * .25} ${w * .2} ${h * .8 + r * .1}q-${w} ${w} -${2 * w} 0z`, c, o); return one(h, w, '#ff9a1f', 4) + one(h * .55, w * .62, '#ffe05c', 0); };
const crown = i => p(`M96 ${62 - i % 2 * 3}l-5-28 16 12 13-20 13 20 16-12-5 28z`, '#ffd23f') + `<circle cx="120" cy="${50 - i % 2 * 3}" r="4" fill="${RED}"/>`;

/** One frame. r and l are [elbow, hand]; l mirrors r when left out. */
function frame({ r, l, dy = 0, tiers, i = 0, back = '', behind = '', held = '', over = '', h = 18, spread = 0, steps, sweats, eyes = 'open', brow = '', look = [0, 1] }) {
  const L = l || r.map(flip), S = [127, 150 + dy], A = [arm(S, r[0], r[1], tiers.p), arm(flip(S), L[0], L[1], tiers.p)], all = (c, o) => A.map(a => a.shape(c, o)).join('');
  // Fat gives it the glow.
  const glow = tiers.f ? [[1, .28], [.55, .45]].map(([z, o]) => `<g opacity="${o}">${all('#2fe0c0', 12 + (tiers.f * 9 + i % 2 * 4) * z)}</g>`).join('') : '';
  const full = tiers.p + tiers.c + tiers.f === 12;
  return glow + back + (steps ? stepped(steps, sweats && SWEATS || SKIN) : h ? legs(h, spread) : '') + behind + A.map(a => behind ? '' : flame(a.H, a.r, held ? Math.min(2, tiers.c) : tiers.c, i)).join('') + all(K, 10) + all(sweats ? SWEATS : SKIN, 0) + line([120, 150 + dy], [120, A[0].eye[1] + 14], 12, sweats ? SWEATS : SKIN)
    + (sweats ? A.map(a => p(`M${a.H[0] - a.r} ${a.H[1]}a${a.r} ${a.r} 0 1 0 ${2 * a.r} 0a${a.r} ${a.r} 0 1 0-${2 * a.r} 0`, SKIN)).join('') : A.map(a => a.band).join(''))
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
// ---------- training ----------
// The track, hill and gym gear are drawn at Zeus's scale, twice this one and centred on 0. ZEUS wraps his things to fit here, BIG does the reverse, at() turns a point here into one there.
const ZEUS = inner => `<g transform="translate(120 -1.5) scale(.5)">${inner}</g>`, at = ([x, y]) => [(x - 120) * 2, y * 2 + 3];
const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const stand = (dy, knee = 0, heel = 0, out = 30) => [-1, 1].map(s => [[120 + s * 18, 154 + dy], [120 + s * (out + knee), 166 + dy * .5], [120 + s * out, 180 - heel * 7], heel * 30, s]);
Object.assign(POSES, {
  stairs: () => climb.map(({ s, dir, spin, back, feet, swing = 0, up, jump }) => {
    const hand = v => [[194, 142 - 5 * v], [200 + 14 * v, 78 + 8 * v]], look = [4 * dir, dir < 0 ? 2 : -2], scene = stairs(s);
    if (!feet) { const [E, H] = hand(0), j = jump / 2; return { sweats: true, scene, spin, look, r: [between(E, [190, 118 + j], up), between(H, [208, 44 + j], up)], dy: -12 + j, eyes: back ? 'back' : 'open', brow: back ? '' : 'mad', steps: [-1, 1].map(d => [[120 + d * 18, 144 + j], [120 + d * 30, 160 + j], [120 + d * 24, 180 + j], 0, d]) }; }
    const dy = -14 - 4 * Math.abs(swing); return { sweats: true, scene, look, r: hand(swing), l: hand(-swing).map(flip), dy, brow: 'mad', steps: feet.map(([x, y, a], i) => { const f = [120 + x / 2, 180 - (324 - y) / 2]; return [[i ? 132 : 108, 154 + dy], [(120 + f[0]) / 2 + 14 * dir, (154 + dy + f[1]) / 2 - 4], f, a, dir]; }) };
  }),
  run: () => cycle(8).map(t => { const s = Math.sin(t * 2 * Math.PI), dy = -12 - 6 * Math.abs(s), hand = s => [[194, 148 + dy - 5 * s], [200 + 14 * s, 86 + dy + 8 * s]]; return { r: hand(s), l: hand(-s).map(flip), dy, brow: 'mad', look: [4, 0], steps: [step(t + .5, [110, 156 + dy], 40, 36, 180, 14), step(t, [130, 156 + dy], 40, 36, 180, 14)] }; }),
  boulder: () => cycle(12).map(t => { const s = Math.sin(t * 4 * Math.PI) * 2, k = (1 - Math.cos(t * 4 * Math.PI)) / 2; return { shift: -22, r: [[188, 158 + s], [224, 118 + s]], l: [[52, 146 + s], [40 + 6 * k, 86 + s]], dy: s - 6, eyes: t < .7 ? 'strain' : 'open', brow: t < .7 ? '' : 'mad', look: [4, 0], steps: [step(t + .5, [108, 152 + s], 27, 20, 180, 12), step(t, [128, 152 + s], 27, 20, 180, 12)], scene: hill(t) }; }),
  bolt: () => {
    const f = (E, H, o) => ({ r: [E, H], l: [[44, 150], [38, 84]], brow: 'mad', dy: -4, look: [4, -1], steps: stand(-4), h2: at(H), ...o }), hold = (f, a) => ({ ...f, held: ZEUS(bolt(f.h2, a)) });
    const wait = f([196, 138], [204, 72]), wind = f([190, 122], [170, 54], { look: [5, -4], dy: 0 }), thrown = f([196, 136], [246, 122], { look: [6, 1], dy: -8 }), mid = f([198, 130], [230, 82]);
    return [hold(wait, -14), hold(wait, -14), hold(f([194, 130], [188, 60]), -24), hold(wind, -36), hold(wind, -36), hold(mid, -4), { ...thrown, over: ZEUS(bolt([thrown.h2[0] + 44, thrown.h2[1] - 24], 22)) }, { ...thrown, over: ZEUS(burst(thrown.h2, 1)) }, { ...thrown, over: ZEUS(burst(thrown.h2, .6)) }, thrown, mid, f([197, 134], [212, 76], { eyes: 'happy', brow: '' })];
  },
  // Lying back on the bench, seen from his feet.
  bench: tiers => cycle(12).map(t => { const k = wave(t), H = between([194 + tiers.p * 3, 104 + tiers.p * 3], [188, 34], k); return { r: [between([208, 142], [196, 92], k), H], held: bar(H[1]), dy: -12, brow: t > 0 && t < .5 ? '' : 'mad', eyes: t > 0 && t < .5 ? 'strain' : 'open', look: [0, -5], steps: [-1, 1].map(s => [[120 + s * 16, 154], [120 + s * 34, 146], [120 + s * 30, 180], 0, s]),
    scene: p('M-150 300V384M150 300V384M-182 385h64M118 385h64', 'none', 13) + p('M-178 312H178', 'none', 40) + `<path d="M-178 312H178" stroke="${RED}" stroke-width="26" stroke-linecap="round"/>` }; }),
  squat: tiers => cycle(12).map(t => { const k = wave(t), dy = -26 + 34 * k; return { r: [[192, 154 + dy], [198 + tiers.p, 102 + dy]], dy, back: bar(102 + dy, tiers.p * 4), steps: stand(dy, 26 * k, 0, 34), eyes: t > .5 && t < .95 ? 'strain' : 'open', brow: t > .5 && t < .95 ? '' : 'mad' }; }),
  calves: tiers => cycle(8).map(t => { const k = wave(t), dy = -18 - 14 * k; return { r: [[192, 154 + dy], [198 + tiers.p, 102 + dy]], dy, back: bar(102 + dy, tiers.p * 4), steps: stand(dy, 0, k), eyes: k > .8 ? 'strain' : 'open', brow: k > .8 ? '' : 'mad' }; }),
  pushdown: tiers => cycle(12).map(t => { const k = wave(t), w = tiers.p * 5, H = between([180 + w, 72], [206 + w, 176], k), dy = -24; return { r: [[200, 134], H], dy, steps: stand(dy), held: ZEUS(rope(at([0, H[1] - 14 + 4 * k])[1], at(H))), scene: pulley, eyes: k > .8 ? 'strain' : 'open', brow: k > .8 ? '' : 'mad' }; }),
});
const SPEED = { ...PACE, flex: .2, hello: .16, lift: .2, eat: .26, best: .14, rest: .6 }, STILL = { ...HOLD, flex: 0, hello: 0, lift: 3, eat: 3, best: 1, rest: 3 }, LABEL = { ...TRAINING, flex: 'Flexing', hello: 'Waving', lift: 'Lifting a barbell', eat: 'Eating a burger', best: 'Celebrating a new best', rest: 'Resting' };
const wobble = id => [3, 8].map((s, i) => `<filter id="${id}${i}" x="-60" y="-60" width="400" height="280" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="${s}"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`).join('');
const NONE = { p: 0, c: 0, f: 0 };
export function durpy(pose, { tiers = NONE } = {}) {
  const id = 'dw' + uid++, fs = POSES[pose](tiers), n = fs.length, t = n * SPEED[pose], play = i => `class="bf${i === STILL[pose] ? ' still' : ''}" style="animation:bf${n} ${t}s ${(i / n - 1) * t}s infinite step-end"`, wob = i => `filter="url(#${id}${i % 2})"`;
  // On the track he's small and always moving, so the wobble is skipped there: it wouldn't show and it's slow to draw.
  if (TRAINING[pose]) return `<svg class="buddy" viewBox="-286 -72 572 480" role="img" aria-label="${LABEL[pose]}"><defs>${wobble(id)}</defs>${(/squat|calves/.test(pose) ? x => x : STAGE[pose] || (x => x))(fs.map((f, i) => `<g ${play(i)}>${f.scene || ''}<g transform="translate(${-240 + (f.shift || 0) * 2} 3) scale(2)${f.spin < 1 ? ` translate(120 0) scale(${f.spin} 1) translate(-120 0)` : ''}" ${pose === 'run' ? '' : wob(i >> 1)}>${frame({ ...f, tiers, i })}</g></g>`).join(''))}</svg>`;
  return `<svg class="buddy" viewBox="-14 -30 268 240" role="img" aria-label="${LABEL[pose]}"><defs>${wobble(id)}</defs>${fs.map((f, i) => `<g ${play(i)} ${wob(i)}>${frame({ ...f, tiers, i })}</g>`).join('')}</svg>`;
}
/** Without legs, for the app icon and other small spots. */
export const durpyFace = () => `<svg viewBox="16 62 208 112" role="img" aria-label="Zeus"><defs><clipPath id="dc${++uid}"><path d="M0 0h240v176H0z"/></clipPath></defs><g clip-path="url(#dc${uid})">${frame({ r: [[196, 150], [200, 88]], tiers: { p: 2, c: 0, f: 0 }, brow: 'mad', h: 0 })}</g></svg>`;
