// The mascot: floating eyes, arms and legs, drawn with the same parts as the logo.
// buddy('lift', { tiers: { p, c, f }, skin }) returns an <svg> string; BUDDY_CSS plays the frames.
const SWEATS = '#a6a8ab', K = '#191919', RED = '#f0402e', BONE = '#efece4', BUN = '#e8a648';
export const SKINS = { Light: '#f6cfae', Tan: '#e2a878', Brown: '#c07d4e', Deep: '#8f5835', Dark: '#6f4329', Green: '#7cc05a', Blue: '#5fa8e8', Purple: '#a98be6', Pink: '#f291b5' };
let uid = 0;
const p = (d, f = 'none', w = 5, c = K) => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flat = (d, f) => `<path d="${d}" fill="${f}"/>`;
const mix = (hex, to, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + to * t).toString(16).padStart(2, '0')).join('');

// ---------- parts ----------
// The arm sits in a 180 x 185 box: shoulder at SH, elbow at EL, fist centre at FI. Upper arm and forearm turn separately.
const SH = [16, 126], EL = [138, 148], FI = [120, 30], AXIS = 10.2;
const UPPER = 'M14 150C-4 134 2 106 22 102 30 54 92 52 106 102L144 116C172 126 176 176 134 179 92 168 46 180 14 150z', FORE = 'M108 156C96 132 100 82 108 58L144 52C168 82 184 120 172 154 164 184 122 186 108 156z';
/** skin is only given when the arms are in sleeves: m is then the sleeve and the fist stays bare. */
const parts = (id, m, skin = m) => { const d = mix(m, 0, .24), l = mix(m, 255, .28), fd = mix(skin, 0, .24); return `<path id="${id}U" d="${UPPER}"/><path id="${id}F" d="${FORE}"/><clipPath id="${id}cu"><use href="#${id}U"/></clipPath><clipPath id="${id}cf"><use href="#${id}F"/></clipPath>${[-43, 43].map((x, i) => `<clipPath id="${id}e${i}"><ellipse cx="${x}" cy="140" rx="43" ry="55"/></clipPath>`).join('')}`
  + `<g id="${id}u"><g clip-path="url(#${id}cu)">${flat('M6 142C40 158 88 150 118 138L186 130 184 194H0z', d)}${flat('M34 96C42 70 72 64 86 82 74 78 52 80 34 96z', l)}</g>${p('M22 102C22 132 78 146 104 116')}${p('M34 156C56 160 74 156 88 150', 'none', 4)}</g>`
  + `<g id="${id}f"><g clip-path="url(#${id}cf)">${flat('M144 48C152 84 160 104 146 134 136 150 120 150 104 150L110 194H190V40z', d)}${flat('M114 78C120 74 130 76 132 92 134 108 130 118 124 124 124 106 120 92 114 78z', l)}</g>${p('M106 102C112 118 112 128 104 138')}${p('M134 84C144 104 144 120 134 136', 'none', 4)}${p('M150 158C158 152 162 144 162 136', 'none', 4)}`
  + `${p('M101 72L148 62 152 46 104 52z', skin === m ? RED : d, 6)}${p('M104 50C94 40 98 14 116 8 134 0 156 10 156 30 156 44 150 52 142 54z', skin, 7)}${flat('M140 12C150 18 152 36 140 49L150 46C156 34 154 18 140 12z', fd)}${[[88, 8, 36], [83, 20, 40], [86, 32, 34]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="15" rx="7.5" fill="${skin}" stroke="${K}" stroke-width="5"/>`).join('')}${p('M136 32C130 24 116 26 110 34 104 44 116 52 126 46', skin)}</g>`; };
const turn = ([x, y], a) => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
/** Where the fist is for a shoulder at S, on the right-hand side. */
const reach = ([x, y], U, F, tier) => { const z = .8 + tier * .05, u = turn([EL[0] - SH[0], EL[1] - SH[1]], U), f = turn([FI[0] - EL[0], FI[1] - EL[1]], F); return [x + (u[0] + f[0]) * z, y + (u[1] + f[1]) * z]; };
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
const SHUT = { back: '', shut: 'M-24 146q24 20 48 0', happy: 'M-24 154q24-34 48 0', strain: 'M-20 122l36 18-36 18' };
function eye(id, m, i, kind, look) {
  const s = i ? 1 : -1, x = s * 43, ring = (f, w) => `<ellipse cx="${x}" cy="140" rx="43" ry="55" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
  if (kind in SHUT) return ring(m, 8) + `<g transform="translate(${x} 0) scale(${-s} 1)">${p(SHUT[kind], 'none', 8)}</g>`;
  const px = x + (look[0] || -s * 9), py = 140 + look[1];
  return ring('#fff', 0) + `<g clip-path="url(#${id}e${i})"><ellipse cx="${px}" cy="${py}" rx="19" ry="25" fill="${K}"/><ellipse cx="${px + 6}" cy="${py - 10}" rx="6" ry="8" fill="#fff"/>${kind === 'mad' ? p(LID.mad(s), m, 7) : ''}</g>` + ring('none', 8);
}
const BEANIE = p('M-74 98C-78 30 -34 14 0 14S78 30 74 98z', '#3a3d42', 8) + p('M-80 84Q0 66 80 84V106Q0 88-80 106z', '#54585f', 8) + p('M-44 80V97M-14 76V93M16 76V93M46 80V97', 'none', 4);
// From behind, one hood covers both eyes.
const HOOD = p('M-84 92C-100 164-62 198 0 198S100 164 84 92z', SWEATS, 8) + p('M-60 142Q0 184 60 142M-34 178Q0 188 34 178', 'none', 5);
const BROWS = flat('M-70 62C-62 36-24 26-6 40-2 48-8 52-16 50-34 46-52 50-70 62z', K) + flat('M70 74C58 60 30 58 12 68 6 74 10 82 18 80 36 74 56 74 70 74z', K);
const MOUTH = { smile: p('M-16 212q16 16 32 0', 'none', 7), open: p('M-24 208q24-10 48 0 4 36-24 36t-24-36z', '#7c1d17', 7) + flat('M-13 236q13-13 26 0-13 11-26 0z', RED), left: p('M-20 218q10-10 20 0t16-4', 'none', 7), right: p('M-16 214q8 14 18 4t18 0', 'none', 7) };
const shoe = p('M-20-34H18C20-22 20-14 26-10 48-8 66 2 66 20H-22C-26 0-22-18-20-34z', RED, 7) + flat('M36-6C54-4 63 6 63 17H40C46 8 44 0 36-6z', '#fff') + p('M36-7C46 0 46 10 41 18') + p('M-25 19H68Q72 33 60 33H-16Q-28 33-25 19z', '#fff', 6) + p('M8-20L20-24M12-9L25-14', 'none', 5, '#fff') + '<circle cx="-6" cy="-16" r="6" fill="#fff"/>' + p('M-22-34H20', 'none', 9);
const foot = glow => glow ? p('M-20-34H18C20-22 20-14 26-10 48-8 66 2 66 33H-24z', glow[0], glow[1], glow[0]) : shoe;
/** top is where the legs start, feet lifts them off the ground, out spreads them, knee bends them, heel tips him onto his toes. steps places each leg by itself: [hip, knee, ankle, shoe angle, side the toes point]. */
const shoes = ({ feet = 0, out = 0, heel = 0, steps }) => steps ? steps.map(([, , [x, y], a, s = 1]) => `<g transform="translate(${x} ${y + 28}) scale(${s} 1) rotate(${a} 0 -28)">${shoe}</g>`).join('') : [-1, 1].map(s => `<g transform="scale(${s} 1)"><g transform="translate(${38 + out} ${352 + feet}) rotate(${heel} 63 33)">${shoe}</g></g>`).join('');
const legs = ({ top = 226, feet = 0, out = 0, knee = 0, heel = 0, steps, sweats }, glow) => {
  // Sweatpants are the same legs, drawn thick with a gray middle.
  if (sweats && !glow) return legs({ top, feet, out, knee, heel, steps }, [K, 21]).replace(/<g transform="translate.*?<\/g>/g, '') + legs({ top, feet, out, knee, heel, steps }, [SWEATS, 11]).replace(/<g transform="translate.*?<\/g>/g, '') + shoes({ feet, out, heel, steps });
  const w = glow ? 19 + glow[1] : 19, c = glow ? glow[0] : K;
  if (steps) return steps.map(([[hx, hy], [kx, ky], [x, y], a, s = 1]) => `${p(`M${hx} ${hy}Q${kx} ${ky} ${x} ${y}`, 'none', w, c)}<g transform="translate(${x} ${y + 28}) scale(${s} 1) rotate(${a} 0 -28)">${foot(glow)}</g>`).join('');
  const [tx, ty] = turn([-63, -61], heel), dy = feet + ty + 61, o = out + tx + 63, mid = (top + 324 + dy) / 2;
  return [-1, 1].map(s => `<g transform="scale(${s} 1)">${p(`M18 ${top}C${22 + knee} ${top + 26} ${50 + o + knee} ${mid - 12} ${46 + o + knee * .6} ${mid + 16} ${44 + o} ${316 + dy} ${38 + o} ${312 + dy} ${38 + o} ${324 + dy}`, 'none', w, c)}<g transform="translate(${38 + out} ${352 + feet}) rotate(${heel} 63 33)">${foot(glow)}</g></g>`).join('');
};

// ---------- things he holds and power-ups ----------
const bar = (y, w = 0) => p(`M${-272 - w} ${y}H${272 + w}`, 'none', 12) + [[236, 52, RED], [214, 36, BONE]].map(([x, h, c]) => [x + w, -x - w - 22].map(v => `<rect x="${v}" y="${y - h}" width="22" height="${2 * h}" rx="8" fill="${c}" stroke="${K}" stroke-width="7"/>`).join('')).join('');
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

/** One frame. a is the right arm; b is the left one and copies a when left out (side: 1 puts it on the right too). dy moves the eyes, or face places them exactly. The rest is for the legs. */
function frame(id, m, { a, b, dy = 0, face, eyes = 'mad', look = [0, 12], brows, mouth, behind = '', food = '', held = '', over = '', crowned, spin = 1, i = 0, ...stand }, tiers) {
  const [ai, am] = stand.sweats ? [id + 's', SWEATS] : [id, m], A = [arm(ai, am, 1, a, tiers.p), arm(ai, am, b?.side || -1, b || a, tiers.p)], edge = (c, w) => A.map(x => x.edge(c, w)).join(''), lift = inner => `<g transform="${face || `translate(0 ${dy})`}">${inner}</g>`;
  // Fat gives him the glow.
  const glow = tiers.f ? [[1, .28], [.5, .5]].map(([z, o]) => { const w = 16 + (tiers.f * 15 + i % 2 * 5) * z; return `<g opacity="${o}">${edge('#2fe0c0', w * 1.1)}${lift(`<path d="M-43 140h86" stroke="#2fe0c0" stroke-width="${106 + w}" stroke-linecap="round"/>`)}${legs(stand, ['#2fe0c0', w])}</g>`; }).join('') : '';
  const fire = food ? '' : A.map(x => `<g transform="translate(${x.hand[0]} ${x.hand[1]}) scale(${1.75 * x.z})">${flame([0, 0], 15, held ? Math.min(2, tiers.c) : tiers.c, i)}</g>`).join('');
  const squeeze = x => spin === 1 ? x : `<g transform="scale(${spin} 1)">${x}</g>`;
  return squeeze(glow) + behind + squeeze(legs(stand) + lift([0, 1].map(j => eye(id, m, j, eyes, look)).join('') + (brows ? BROWS : '') + (eyes === 'back' ? HOOD : '') + (stand.sweats ? BEANIE : '') + (mouth ? MOUTH[mouth] : '') + (crowned && tiers.p + tiers.c + tiers.f === 12 ? crown(i) : '')) + fire + food + held + edge(K, 13) + A.map(x => x.body).join('') + over);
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
// ---------- training, for the Settings screen ----------
/** One leg of a walk or run at t (0 to 1): first half swings forward, second half pushes back along the ground. */
export const step = (t, hip, stride, up, floor = 324, k = 34) => { t %= 1; const w = t * 2 * Math.PI, x = hip[0] - stride * Math.cos(w), y = floor - up * Math.max(0, Math.sin(w)); return [hip, [(hip[0] + x) / 2 + k, (hip[1] + y) / 2 - 6], [x, y], t < .5 ? 50 - 130 * t : -15 + 70 * (t - .5)]; };
export const bolt = ([x, y], a, z = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${z})">${p('M-108 14L-6-38-12-10 104-30 2 40 10 12z', '#ffd23f', 7)}</g>`;
export const cycle = n => Array.from({ length: n }, (_, i) => i / n);
export const wave = t => (1 - Math.cos(t * 2 * Math.PI)) / 2;
/** A barbell across his back, with his hands on it. */
const onBack = (dy, tier, o) => ({ a: { H: [172 + tier * 7, 176 + dy], U: 0, F: 0 }, dy, top: 226 + dy, behind: bar(176 + dy, tier * 14), ...o });
const rock = a => `<g transform="translate(292 266) rotate(${a})">${p('M' + cycle(12).map((t, i) => { const [x, y] = turn([i % 2 ? 122 : 114, 0], t * 360); return `${x.toFixed(1)} ${y.toFixed(1)}`; }).join('L') + 'z', '#a9a39a', 9)}${[0, 120, 240].map(d => `<g transform="rotate(${d})">${p('M52-30l20 14-8 20 18 16M30 34l18 8', 'none', 6)}${flat('M78-52q16 12 20 34-14-4-22-16z', '#cfc9be')}</g>`).join('')}</g>`;
export const hill = t => rock(120 * t) + p('M-700 389H900', 'none', 10) + cycle(8).map(k => p(`M${-600 + k * 1760 - 220 * t} 408l-22 16`, 'none', 7)).join('');
export const burst = ([x, y], z) => `<g transform="translate(${x + 74} ${y}) scale(${z})">${star(0, 0, 62)}${p('M-6-84V-108M62-62l18-18M84 0h20M62 62l18 18M-6 84v24', 'none', 8, '#ffd23f')}</g>`;
export const pulley = p('M-120-62H120', 'none', 16);
/** The cable down to y, then a rope from there to each hand. */
export const rope = (y, [x, hy]) => p(`M0-50V${y}`, 'none', 7) + `<circle cy="-50" r="17" fill="${BONE}" stroke="${K}" stroke-width="7"/>` + [-1, 1].map(s => [[17, K], [8, BONE]].map(([w, c]) => p(`M0 ${y}Q${s * x * .5} ${y + 4} ${s * x} ${hy}`, 'none', w, c)).join('')).join('') + `<circle cy="${y}" r="10" fill="${RED}" stroke="${K}" stroke-width="6"/>`;
/** The run up the steps, as one loop: up, turn his back to us, hands up, turn on round, jog down, and off again. s is how many steps up he is, dir the way he faces, feet are [x, y, shoe angle]. Standing frames have no feet; spin squeezes him sideways as he turns and back is when we see him from behind. */
const TOP = 8;
const stride = (s, dir) => ({ s, dir, spin: 1, swing: Math.sin(s * Math.PI), feet: [0, 1].map(o => { const n = (s + .55 - o) / 2, u = n - Math.floor(n), base = 2 * Math.floor(n) + o, e = Math.max(0, (u - .55) / .45), w = base + 2 * e; return [90 * (w - s), 324 - 52 * (Math.max(0, Math.min(w, TOP)) - s) - 46 * Math.sin(Math.PI * e), e ? 40 - 55 * (dir > 0 ? e : 1 - e) : 0]; }) });
const still = (s, dir, spin = 1, back = false, up = 0, jump = 0) => ({ s, dir, spin, back, up, jump });
export const climb = [
  ...cycle(24).map((_, i) => stride(i / 3, 1)),
  still(TOP, 1), still(TOP, 1, .8), still(TOP, 1, .35), still(TOP, 0, .35, true), still(TOP, 0, .8, true), still(TOP, 0, 1, true, .35), still(TOP, 0, 1, true, .75),
  ...cycle(13).map(t => still(TOP, 0, 1, true, 1, -30 * Math.abs(Math.sin(t * 3 * Math.PI)))),
  still(TOP, 0, 1, true, .5), still(TOP, 0, .8, true), still(TOP, 0, .35, true), still(TOP, -1, .35), still(TOP, -1, .8),
  ...cycle(24).map((_, i) => stride(TOP - i / 3, -1)),
  still(0, -1), still(0, 0), still(0, 1),
];
export const stairs = s => { const x = i => 90 * (i - s) - 45, y = i => 390 - 52 * (i - s), c = x(TOP) + 60, b = y(TOP); // flat ground at the bottom, the building at the top
  return `<g opacity=".13"><path d="M${c - 200} ${b - 300}L${c} ${b - 390} ${c + 200} ${b - 300}z"/>${[-180, -92, -4, 84, 160].map(d => `<path d="M${c + d - 8} ${b - 290}h36v290h-36z"/>`).join('')}</g>` + p('M-1400 1400' + cycle(TOP + 1).map((_, j) => `V${y(j)}H${j === TOP ? 1400 : x(j + 1)}`).join('') + 'V1400z', '#d8d2c6', 8); };
Object.assign(POSES, {
  stairs: tiers => climb.map(({ s, dir, spin, back, feet, swing = 0, up, jump }) => {
    const run = { S: [92, 188], U: 14 - 18 * swing, F: 12 + 26 * swing }, look = [16 * dir, dir < 0 ? 6 : -4], behind = stairs(s);
    if (!feet) return { sweats: true, a: num({ H: reach(run.S, run.U, run.F, tiers.p), U: run.U, F: run.F }, { H: [158 + tiers.p * 8, 6 + jump * 1.2], U: -48, F: -8 }, up), dy: jump, feet: jump, eyes: back ? 'back' : 'mad', look, spin, behind };
    const dy = -8 * Math.abs(swing); return { sweats: true, a: run, b: { S: [92, 188], U: 14 + 18 * swing, F: 12 - 26 * swing }, dy, look, behind, steps: feet.map(([x, y, a], i) => [[i ? 12 : -12, 222 + dy], [x / 2 + 38 * dir, (222 + y) / 2 - 8], [x, y], a, dir]) };
  }),
  run: () => cycle(8).map(t => { const s = Math.sin(t * 2 * Math.PI), dy = -12 * Math.abs(s); return { a: { S: [92, 188 + dy], U: 14 - 18 * s, F: 12 + 26 * s }, b: { S: [92, 188 + dy], U: 14 + 18 * s, F: 12 - 26 * s }, dy, look: [16, 6], steps: [step(t + .5, [-12, 222 + dy], 84, 84), step(t, [12, 222 + dy], 84, 84)] }; }),
  boulder: tiers => cycle(12).map(t => { const s = Math.sin(t * 4 * Math.PI) * 4, z = tiers.p * 6; return { a: { H: [186, 214 + s], U: 8, F: 72 }, b: { side: 1, H: [196 - z * .3, 286 + s], U: 14, F: 84 }, dy: s, eyes: t < .7 ? 'strain' : 'mad', look: [16, 4], steps: [step(t + .5, [-34, 224 + s], 55, 40), step(t, [-10, 224 + s], 55, 40)],
    behind: hill(t) }; }),
  bolt: tiers => {
    const L = { S: [100, 196], U: 0, F: 8 }, S = [100, 176], at = (U, F, o) => ({ a: { S, U, F }, b: L, ...o, h: reach(S, U, F, tiers.p) });
    const wait = at(-34, -14, { look: [14, 4] }), wind = at(-58, -44, { look: [16, 0], dy: 6 }), thrown = at(-6, 82, { look: [20, 8], dy: -4 });
    const hold = f => ({ ...f, held: bolt(f.h, f === wind ? -34 : -14) });
    return [hold(wait), hold(wait), hold(at(-46, -30, { look: [15, 2], dy: 3 })), hold(wind), hold(wind), { ...at(-30, 24, { look: [18, 4] }), held: bolt(reach(S, -30, 24, tiers.p), -4) }, { ...thrown, over: bolt([thrown.h[0] + 44, thrown.h[1] - 24], 22) }, { ...thrown, over: burst(thrown.h, 1) }, { ...thrown, over: burst(thrown.h, .6) }, thrown, at(-18, 36, { look: [16, 6] }), at(-30, 0, { eyes: 'happy' })];
  },
  // Seen from the side, so the bar is just the end of a plate.
  bench: tiers => cycle(12).map(t => { const k = wave(t), S = [-8, 236], U = 8 - 86 * k, F = -22 + 20 * k, h = reach(S, U, F, tiers.p), far = [S[0] + 26, S[1] - 14];
    return { a: { S, U, F }, b: { side: 1, S: far, U, F }, face: 'translate(-108 190) rotate(-90) scale(.8) translate(0 -140)', eyes: t > 0 && t < .5 ? 'strain' : 'mad', look: [0, -8], steps: [[[44, 232], [150, 150], [150, 324], 0], [[44, 246], [128, 176], [116, 324], 0]],
      behind: p('M-168 300V384M60 300V384M-200 385h64M28 385h64', 'none', 13) + p('M-206 280H88', 'none', 40) + p('M-206 280H88', 'none', 26, RED), over: `<g transform="translate(${h[0] + 10} ${h[1] - 6})"><circle r="60" fill="${RED}" stroke="${K}" stroke-width="8"/><circle r="38" fill="none" stroke="${K}" stroke-width="5"/><circle r="13" fill="${BONE}" stroke="${K}" stroke-width="7"/></g>` }; }),
  squat: tiers => cycle(12).map(t => { const k = wave(t); return onBack(74 * k, tiers.p, { out: 34, knee: 46 * k, eyes: t > .5 && t < .95 ? 'strain' : 'mad' }); }),
  calves: tiers => cycle(8).map(t => { const k = wave(t), heel = 34 * k; return onBack(turn([-63, -61], heel)[1] + 61, tiers.p, { heel, eyes: k > .8 ? 'strain' : 'mad' }); }),
  pushdown: tiers => cycle(12).map(t => { const k = wave(t), S = [112, 140], U = 72, F = -66 - 88 * k, h = reach(S, U, F, tiers.p), y = h[1] - 34 + 8 * k;
    return { a: { S, U, F }, dy: -14, eyes: k > .8 ? 'strain' : 'mad', behind: pulley, held: rope(y, [h[0], h[1] + 14]) }; }),
});
export const TRAINING = { stairs: 'Running up the steps', run: 'Running laps', boulder: 'Pushing the boulder', bolt: 'Throwing lightning', bench: 'Bench press', squat: 'Squats', calves: 'Calf raises', pushdown: 'Triceps pushdowns' };
// He laps the track by moving the whole running loop around an oval: bigger up close, smaller on the far side, facing the way he goes.
const LAP = cycle(24).concat(1).map(t => { const w = t * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w); return `${(t * 100).toFixed(2)}%{transform:translate(${(-196 * s).toFixed(1)}px,${(262 + 92 * -c + 8).toFixed(1)}px) scale(${((c < 0 ? 1 : -1) * Math.min(1, Math.abs(c) * 4) * (.46 - .13 * c)).toFixed(3)},${(.46 - .13 * c).toFixed(3)})}`; }).join('');
const oval = (rx, ry, f, c, w) => `<ellipse cy="270" rx="${rx}" ry="${ry}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
const track = oval(270, 128, '#d9573f', K, 8) + oval(232, 107, 'none', BONE, 4) + oval(196, 87, 'none', BONE, 4) + oval(160, 66, '#6fbf63', K, 7);
const wide = f => `<g transform="translate(0 58) scale(.85)">${f}</g>`; // room for the longer bar his biggest arms need
export const STAGE = { stairs: f => `<g transform="translate(0 62) scale(.84)">${f}</g>`, squat: wide, calves: wide, run: f => `${track}<g class="lap"><g transform="translate(0 -385)">${f}</g></g>`, boulder: f => `<g transform="translate(-108 78) rotate(-13) scale(.78)">${f}</g>`, bolt: f => `<g transform="translate(-62 50) scale(.86)">${f}</g>` };
export const SPEED = { stairs: .085, flex: .11, hello: .1, lift: .11, eat: .19, best: .09, rest: .6, run: .08, boulder: .15, bolt: .13, bench: .13, squat: .14, calves: .15, pushdown: .13 };
export const STILL = { stairs: 37, flex: 5, hello: 4, lift: 7, eat: 5, best: 3, rest: 3, run: 2, boulder: 0, bolt: 3, bench: 6, squat: 5, calves: 4, pushdown: 5 }, LABEL = { ...TRAINING, flex: 'Flexing', hello: 'Waving', lift: 'Lifting a barbell', eat: 'Eating a burger', best: 'Celebrating a new best', rest: 'Resting' };
const NONE = { p: 0, c: 0, f: 0 };
export const POSE_NAMES = Object.keys(POSES);
export function buddy(pose, { tiers = NONE, skin = 'Brown' } = {}) {
  const m = SKINS[skin] || SKINS.Brown, id = 'g' + uid++, fs = POSES[pose](tiers), n = fs.length, t = n * SPEED[pose];
  return `<svg class="buddy" viewBox="-286 -72 572 480" role="img" aria-label="${LABEL[pose]}"><defs>${parts(id, m)}${pose === 'stairs' ? parts(id + 's', SWEATS, m) : ''}</defs>${(STAGE[pose] || (x => x))(fs.map((f, i) => `<g class="bf${i === STILL[pose] ? ' still' : ''}" style="animation:bf${n} ${t}s ${(i / n - 1) * t}s infinite step-end">${frame(id, m, { ...f, i }, tiers)}</g>`).join(''))}</svg>`;
}
/** Eyes and arms only, like the app icon, for small spots. */
export function buddyFace(skin = 'Brown') {
  const m = SKINS[skin] || SKINS.Brown, id = 'g' + uid++, A = [1, -1].map(s => arm(id, m, s, { S: [22, 148] }, 3));
  return `<svg viewBox="-180 6 360 238" role="img" aria-label="Zeus"><defs>${parts(id, m)}</defs>${A.map(x => x.edge(K, 13)).join('')}${A.map(x => x.body).join('')}<g transform="translate(0 160) scale(1.12) translate(0 -140)">${[0, 1].map(j => eye(id, m, j, 'mad', [0, 12])).join('')}</g></svg>`;
}
export const BUDDY_CSS = '.buddy{display:block;width:100%;overflow:visible}.bf{visibility:hidden}' + [4, 6, 7, 8, 12, 76].map(n => `@keyframes bf${n}{0%{visibility:visible}${Math.floor(1e6 / n) / 1e4}%,100%{visibility:hidden}}`).join('') + `@keyframes lap{${LAP}}.lap{animation:lap 7s linear infinite;transform:translate(0,362px) scale(.59)}` + '@media(prefers-reduced-motion:reduce){.bf,.lap{animation:none!important}.bf.still{visibility:visible}}';
