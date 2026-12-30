// The mascot: floating eyes, arms and legs, drawn with the same parts as the logo.
// buddy('lift', { tiers: { p, c, f }, skin }) returns an <svg> string; BUDDY_CSS plays the frames.
const K = '#191919', RED = '#f0402e', BONE = '#efece4', BUN = '#e8a648';
export const SKINS = { Light: '#f6cfae', Tan: '#e2a878', Brown: '#c07d4e', Deep: '#8f5835', Dark: '#6f4329', Green: '#7cc05a', Blue: '#5fa8e8', Purple: '#a98be6', Pink: '#f291b5' };
let uid = 0;
const p = (d, f = 'none', w = 5, c = K) => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flat = (d, f) => `<path d="${d}" fill="${f}"/>`;
const mix = (hex, to, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + to * t).toString(16).padStart(2, '0')).join('');

// ---------- parts ----------
// The arm sits in a 180 x 185 box: shoulder at SH, elbow at EL, fist centre at FI. Upper arm and forearm turn separately.
const SH = [16, 126], EL = [138, 148], FI = [120, 30], AXIS = 10.2;
const UPPER = 'M14 150C-4 134 2 106 22 102 30 54 92 52 106 102L144 116C172 126 176 176 134 179 92 168 46 180 14 150z', FORE = 'M108 156C96 132 100 82 108 58L144 52C168 82 184 120 172 154 164 184 122 186 108 156z';
const parts = (id, m) => { const d = mix(m, 0, .24), l = mix(m, 255, .28); return `<path id="${id}U" d="${UPPER}"/><path id="${id}F" d="${FORE}"/><clipPath id="${id}cu"><use href="#${id}U"/></clipPath><clipPath id="${id}cf"><use href="#${id}F"/></clipPath>${[-43, 43].map((x, i) => `<clipPath id="${id}e${i}"><ellipse cx="${x}" cy="140" rx="43" ry="55"/></clipPath>`).join('')}`
  + `<g id="${id}u"><g clip-path="url(#${id}cu)">${flat('M6 142C40 158 88 150 118 138L186 130 184 194H0z', d)}${flat('M34 96C42 70 72 64 86 82 74 78 52 80 34 96z', l)}</g>${p('M22 102C22 132 78 146 104 116')}${p('M34 156C56 160 74 156 88 150', 'none', 4)}</g>`
  + `<g id="${id}f"><g clip-path="url(#${id}cf)">${flat('M144 48C152 84 160 104 146 134 136 150 120 150 104 150L110 194H190V40z', d)}${flat('M114 78C120 74 130 76 132 92 134 108 130 118 124 124 124 106 120 92 114 78z', l)}</g>${p('M106 102C112 118 112 128 104 138')}${p('M134 84C144 104 144 120 134 136', 'none', 4)}${p('M150 158C158 152 162 144 162 136', 'none', 4)}`
  + `${p('M101 72L148 62 152 46 104 52z', RED, 6)}${p('M104 50C94 40 98 14 116 8 134 0 156 10 156 30 156 44 150 52 142 54z', m, 7)}${flat('M140 12C150 18 152 36 140 49L150 46C156 34 154 18 140 12z', d)}${[[88, 8, 36], [83, 20, 40], [86, 32, 34]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="15" rx="7.5" fill="${m}" stroke="${K}" stroke-width="5"/>`).join('')}${p('M136 32C130 24 116 26 110 34 104 44 116 52 126 46', m)}</g>`; };
const turn = ([x, y], a) => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
/** S (shoulder) or H (hand) says where the arm is; U and F are the angles of the upper arm and forearm, 0 being the logo's flex. */
function arm(id, m, side, { S, H, U = 0, F = 0, back = false }, tier) {
  const z = .8 + tier * .05, up = turn([EL[0] - SH[0], EL[1] - SH[1]], U).map(v => v * z), fo = turn([FI[0] - EL[0], FI[1] - EL[1]], F).map(v => v * z);
  const s = S || [H[0] - up[0] - fo[0], H[1] - up[1] - fo[1]], bulge = (1 + tier * .07) * (back ? -1 : 1);
  const tu = `rotate(${U + AXIS}) scale(1 ${bulge}) rotate(${-AXIS}) translate(${-SH[0]} ${-SH[1]})`, tf = `translate(${up[0] / z} ${up[1] / z}) rotate(${F}) translate(${-EL[0]} ${-EL[1]})`;
  const g = inner => `<g transform="scale(${side} 1) translate(${s[0]} ${s[1]}) scale(${z})">${inner}</g>`, use = (k, t, a = '') => `<use href="#${id}${k}" transform="${t}"${a}/>`;
  return { hand: [side * (s[0] + up[0] + fo[0]), s[1] + up[1] + fo[1]], z,
    edge: (c, w) => g(['U', 'F'].map((k, i) => use(k, i ? tf : tu, ` fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`)).join('')),
    body: g(use('U', tu, ` fill="${m}"`) + use('F', tf, ` fill="${m}"`) + use('u', tu) + use('f', tf)) };
}
const LID = { mad: s => `M${s * 103} 70V106L${s * -17} 132V70z` };
const SHUT = { shut: 'M-24 146q24 20 48 0', happy: 'M-24 154q24-34 48 0', strain: 'M-20 122l36 18-36 18' };
function eye(id, m, i, kind, look) {
  const s = i ? 1 : -1, x = s * 43, ring = (f, w) => `<ellipse cx="${x}" cy="140" rx="43" ry="55" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
  if (SHUT[kind]) return ring(m, 8) + `<g transform="translate(${x} 0) scale(${-s} 1)">${p(SHUT[kind], 'none', 8)}</g>`;
  const px = x + (look[0] || -s * 9), py = 140 + look[1];
  return ring('#fff', 0) + `<g clip-path="url(#${id}e${i})"><ellipse cx="${px}" cy="${py}" rx="19" ry="25" fill="${K}"/><ellipse cx="${px + 6}" cy="${py - 10}" rx="6" ry="8" fill="#fff"/>${kind === 'mad' ? p(LID.mad(s), m, 7) : ''}</g>` + ring('none', 8);
}
const BROWS = flat('M-70 62C-62 36-24 26-6 40-2 48-8 52-16 50-34 46-52 50-70 62z', K) + flat('M70 74C58 60 30 58 12 68 6 74 10 82 18 80 36 74 56 74 70 74z', K);
const MOUTH = { smile: p('M-16 212q16 16 32 0', 'none', 7), open: p('M-24 208q24-10 48 0 4 36-24 36t-24-36z', '#7c1d17', 7) + flat('M-13 236q13-13 26 0-13 11-26 0z', RED), left: p('M-20 218q10-10 20 0t16-4', 'none', 7), right: p('M-16 214q8 14 18 4t18 0', 'none', 7) };
const shoe = p('M-20-34H18C20-22 20-14 26-10 48-8 66 2 66 20H-22C-26 0-22-18-20-34z', RED, 7) + flat('M36-6C54-4 63 6 63 17H40C46 8 44 0 36-6z', '#fff') + p('M36-7C46 0 46 10 41 18') + p('M-25 19H68Q72 33 60 33H-16Q-28 33-25 19z', '#fff', 6) + p('M8-20L20-24M12-9L25-14', 'none', 5, '#fff') + '<circle cx="-6" cy="-16" r="6" fill="#fff"/>' + p('M-22-34H20', 'none', 9);
/** top is where the legs start, dy lifts the feet off the ground, out spreads them. */
const legs = (top, dy, out, glow) => [-1, 1].map(s => `<g transform="scale(${s} 1)">${p(`M18 ${top}C22 ${top + 26} ${50 + out} ${(top + 324 + dy) / 2 - 12} ${46 + out} ${(top + 324 + dy) / 2 + 16} ${44 + out} ${316 + dy} ${38 + out} ${312 + dy} ${38 + out} ${324 + dy}`, 'none', glow ? 19 + glow[1] : 19, glow ? glow[0] : K)}<g transform="translate(${38 + out} ${352 + dy})">${glow ? p('M-20-34H18C20-22 20-14 26-10 48-8 66 2 66 33H-24z', glow[0], glow[1], glow[0]) : shoe}</g></g>`).join('');

// ---------- things he holds and power-ups ----------
const bar = y => p(`M-272 ${y}H272`, 'none', 12) + [[236, 52, RED], [214, 36, BONE]].map(([x, h, c]) => [x, -x - 22].map(v => `<rect x="${v}" y="${y - h}" width="22" height="${2 * h}" rx="8" fill="${c}" stroke="${K}" stroke-width="7"/>`).join('')).join('');
function burger(y, bites) {
  const i = 'b' + uid++, cut = [[], [[112, -24, 11], [127, -23, 12]], [[100, -21, 13], [119, -23, 17], [138, -21, 13]]][bites];
  return `<mask id="${i}"><rect width="240" height="240" fill="#fff"/>${cut.map(([x, dy, r]) => `<circle cx="${x}" cy="${y + dy}" r="${r}"/>`).join('')}</mask><g mask="url(#${i})">${p(`M91 ${y - 2}q0-25 29-25t29 25z`, BUN)}${p(`M90 ${y + 9}h60`, 'none', 14)}<path d="M92 ${y + 9}h56" stroke="#7a3d22" stroke-width="6" stroke-linecap="round"/>${p(`M91 ${y + 16}h58q0 14-13 14h-32q-13 0-13-14z`, BUN)}<path d="M90 ${y + 1}q7 9 15 2t15 2 15-2 15-1" fill="none" stroke="#5fae45" stroke-width="6" stroke-linecap="round"/></g>`;
}
const meal = (y, bites) => `<g transform="translate(-216 ${y - 108}) scale(1.8)">${burger(60, bites)}</g>`;
// Carbs set the fists on fire.
const flame = ([x, y], r, n, i) => { if (!n) return ''; const h = 13 + n * 9 + (i % 2) * 5, w = r + 4 + n * 2, k = i % 2 ? 5 : -5, one = (h, w, c, o) => p(`M${x - w} ${y + 4}q-3-${h * .5} ${w * .55 + k}-${h * .75} 0 ${h * .25} ${w * .3} ${h * .3} 0-${h * .5} ${w * .35 - k}-${h + r * .6} 2 ${h * .5} ${w * .6} ${h * .65} ${w * .35} ${h * .25} ${w * .2} ${h * .8 + r * .1}q-${w} ${w} -${2 * w} 0z`, c, o); return one(h, w, '#ff9a1f', 4) + one(h * .55, w * .62, '#ffe05c', 0); };
const crown = i => `<g transform="translate(0 ${i % 4 < 2 ? 0 : -4})">${p('M-38 76l-8-46 26 20 20-34 20 34 26-20-8 46z', '#ffd23f', 7)}<circle cy="58" r="7" fill="${RED}"/></g>`;
const star = (x, y, s) => p(`M${x} ${y - s}l${s * .3} ${s * .7} ${s * .7} ${s * .3}-${s * .7} ${s * .3}-${s * .3} ${s * .7}-${s * .3}-${s * .7}-${s * .7}-${s * .3} ${s * .7}-${s * .3}z`, '#ffd23f', 6);
const zed = (x, y, s) => p(`M${x} ${y}h${s}l-${s} ${s}h${s}`, 'none', 7);
const rays = o => p(o ? 'M0 62V34M-52 70L-70 48M52 70l18-22' : 'M0 66V50M-48 74l-10-12M48 74l10-12', 'none', 8);

/** One frame. a is the right arm; b is the left one and copies a when left out. dy moves the eyes, feet moves the feet. */
function frame(id, m, { a, b, dy = 0, feet = 0, out = 0, top = 226, eyes = 'mad', look = [0, 12], brows, mouth, food = '', held = '', over = '', crowned, i = 0 }, tiers) {
  const A = [arm(id, m, 1, a, tiers.p), arm(id, m, -1, b || a, tiers.p)], edge = (c, w) => A.map(x => x.edge(c, w)).join(''), lift = inner => `<g transform="translate(0 ${dy})">${inner}</g>`;
  // Fat gives him the glow.
  const glow = tiers.f ? [[1, .28], [.5, .5]].map(([z, o]) => { const w = 16 + (tiers.f * 15 + i % 2 * 5) * z; return `<g opacity="${o}">${edge('#2fe0c0', w * 1.1)}${lift(`<path d="M-43 140h86" stroke="#2fe0c0" stroke-width="${106 + w}" stroke-linecap="round"/>`)}${legs(top, feet, out, ['#2fe0c0', w])}</g>`; }).join('') : '';
  const fire = food ? '' : A.map(x => `<g transform="translate(${x.hand[0]} ${x.hand[1]}) scale(${1.75 * x.z})">${flame([0, 0], 15, held ? Math.min(2, tiers.c) : tiers.c, i)}</g>`).join('');
  return glow + legs(top, feet, out) + lift([0, 1].map(j => eye(id, m, j, eyes, look)).join('') + (brows ? BROWS : '') + (mouth ? MOUTH[mouth] : '') + (crowned && tiers.p + tiers.c + tiers.f === 12 ? crown(i) : '')) + fire + food + held + edge(K, 13) + A.map(x => x.body).join('') + over;
}

// ---------- poses ----------
const num = (x, y, t) => typeof x === 'number' ? x + ((y ?? 0) - x) * t : Array.isArray(x) ? x.map((v, i) => num(v, y[i], t)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, num(v, y[k], t)])) : x;
/** n frames going from one pose towards another; everything that isn't a number stays as it is in the first. */
const tween = (x, y, n) => Array.from({ length: n }, (_, i) => { const t = i / n; return num(x, y, t * t * (3 - 2 * t)); });
const POSES = {
  flex: () => { const x = { a: { S: [100, 196], U: 0, F: 8 }, dy: 0, crowned: true }, y = { a: { S: [98, 188], U: -4, F: -10 }, dy: -5, crowned: true }; return [...tween(x, y, 4), y, y, ...tween(y, x, 4), x, { ...x, eyes: 'shut' }]; },
  hello: () => { const f = F => ({ a: { S: [92, 176], U: -14, F }, b: { S: [100, 206], U: 4, F: 4 }, eyes: 'wide', look: [8, 4], brows: true }); return [-12, 0, 14, 26, 30, 26, 14, 0].map(f); },
  lift: tiers => {
    const w = tiers.p * 7; // bigger arms grip wider, so they never cover his eyes
    const dn = { a: { H: [172 + w, 222], U: 0, F: 0 }, dy: 6, out: 8, look: [0, 12] }, up = { a: { H: [170 + w, 14], U: -46, F: -2 }, dy: 0, out: 8, look: [0, -4] };
    const rise = tween(dn, up, 5).map((f, i) => i ? { ...f, eyes: 'strain' } : f), fall = tween(up, dn, 4);
    return [dn, dn, ...rise.slice(1), up, up, up, ...fall.slice(1)].map(f => ({ ...f, held: bar(f.a.H[1]) }));
  },
  // The burger goes up to his mouth and comes back with a bite missing.
  eat: () => { const f = (y, bites, o) => ({ a: { H: [62, y + 14], U: 92, F: -72, back: true }, food: meal(y, bites), dy: -22, look: [0, 18], ...o });
    return [f(274, 0, { eyes: 'wide', mouth: 'smile' }), f(262, 0, { eyes: 'wide', mouth: 'open' }), f(230, 0, { eyes: 'happy', mouth: 'open' }), f(212, 0, { eyes: 'happy', mouth: 'open' }), f(262, 1, { eyes: 'happy', mouth: 'left' }), f(274, 1, { eyes: 'happy', mouth: 'right' }), f(274, 1, { eyes: 'happy', mouth: 'left' }), f(246, 1, { eyes: 'wide', mouth: 'open' }), f(212, 1, { eyes: 'happy', mouth: 'open' }), f(262, 2, { eyes: 'happy', mouth: 'right' }), f(274, 2, { eyes: 'happy', mouth: 'left' }), f(274, 2, { eyes: 'happy', mouth: 'right' })]; },
  best: () => [0, -14, -30, -36, -30, -14].map((dy, i) => ({ a: { S: [100, 186 + dy * 1.3], U: -16, F: i % 2 ? -4 : 6 }, dy, feet: dy * .7, out: -dy * .5, eyes: 'happy', mouth: 'open', over: `<g transform="translate(0 ${dy})">${rays(i > 1 && i < 5)}</g>` + star(-228, 280, i % 2 ? 26 : 18) + star(230, 300, i % 2 ? 16 : 24) + star(150, -14, i % 2 ? 20 : 14) })),
  rest: tiers => [[0, 0], [3, 1], [6, 2], [3, 2]].map(([dy, z]) => ({ a: { H: [222, 342 + dy], U: 40, F: 98 }, dy: 44 + dy - tiers.p * 9, top: 268, eyes: 'shut', over: zed(100, 92, 20) + (z > 0 ? zed(136, 44, 28) : '') + (z > 1 ? zed(182, -18, 36) : '') })),
};
const SPEED = { flex: .11, hello: .1, lift: .11, eat: .19, best: .09, rest: .6 }, STILL = { flex: 5, hello: 4, lift: 7, eat: 5, best: 3, rest: 3 }, LABEL = { flex: 'Flexing', hello: 'Waving', lift: 'Lifting a barbell', eat: 'Eating a burger', best: 'Celebrating a new best', rest: 'Resting' };
const NONE = { p: 0, c: 0, f: 0 };
export const POSE_NAMES = Object.keys(POSES);
export function buddy(pose, { tiers = NONE, skin = 'Brown' } = {}) {
  const m = SKINS[skin] || SKINS.Brown, id = 'g' + uid++, fs = POSES[pose](tiers), n = fs.length, t = n * SPEED[pose];
  return `<svg class="buddy" viewBox="-286 -72 572 480" role="img" aria-label="${LABEL[pose]}"><defs>${parts(id, m)}</defs>${fs.map((f, i) => `<g class="bf${i === STILL[pose] ? ' still' : ''}" style="animation:bf${n} ${t}s ${(i / n - 1) * t}s infinite step-end">${frame(id, m, { ...f, i }, tiers)}</g>`).join('')}</svg>`;
}
/** Eyes and arms only, like the app icon, for small spots. */
export function buddyFace(skin = 'Brown') {
  const m = SKINS[skin] || SKINS.Brown, id = 'g' + uid++, A = [1, -1].map(s => arm(id, m, s, { S: [22, 148] }, 3));
  return `<svg viewBox="-180 6 360 238" role="img" aria-label="Mascot"><defs>${parts(id, m)}</defs>${A.map(x => x.edge(K, 13)).join('')}${A.map(x => x.body).join('')}<g transform="translate(0 160) scale(1.12) translate(0 -140)">${[0, 1].map(j => eye(id, m, j, 'mad', [0, 12])).join('')}</g></svg>`;
}
export const BUDDY_CSS = '.buddy{display:block;width:100%;overflow:visible}.bf{visibility:hidden}' + [4, 6, 7, 8, 12].map(n => `@keyframes bf${n}{0%{visibility:visible}${Math.floor(1e6 / n) / 1e4}%,100%{visibility:hidden}}`).join('') + '@media(prefers-reduced-motion:reduce){.bf{animation:none!important}.bf.still{visibility:visible}}';
