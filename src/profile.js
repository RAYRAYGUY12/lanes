import * as G from './gym.js';
import * as R from './ranks.js';
import { bothSides } from './gymview.js';
import { h, v, btn, field, grams, toast, sheet } from './ui.js';

const SEX = [['', 'Prefer not to say'], ['M', 'Male'], ['F', 'Female'], ['X', 'Nonbinary']];
const dot = r => h('i.rk' + (r == null ? '' : '.rk' + r), { 'aria-hidden': 'true' });
/** The profile on the Profile tab. save(profile, kg) stores it, and kg is only given when there was no weigh-in yet. */
export function profileSection({ S, save }) {
  const p = S.settings.profile || {}, unit = S.settings.unit, lb = unit === 'lb', last = Object.keys(S.weights).sort().at(-1), bw = S.weights[last];
  const find = n => G.EXERCISES.find(e => e.name === n), up = kg => `${Math.ceil((lb ? kg / G.LB : kg) - .01)} ${unit}`;
  const goalText = ({ like, next }) => { const g = R.goal(like, next, bw); return g.w ? `${g.r} reps ${R.usesBody(like) ? 'with ' + up(g.w) + ' added' : 'at ' + up(g.w)}` : `${g.r} ${g.r === 1 ? 'rep' : 'reps'} at body weight`; };

  function edit() {
    const name = h('input', { type: 'text', value: p.name || '', maxlength: 30, autocomplete: 'given-name' });
    const age = h('select', null, h('option', { value: '' }, 'Choose'), Array.from({ length: R.MAX_AGE - R.MIN_AGE + 1 }, (_, i) => h('option', { value: i + R.MIN_AGE, selected: p.age === i + R.MIN_AGE }, i + R.MIN_AGE)));
    const sex = h('select', null, SEX.map(([k, t]) => h('option', { value: k, selected: (p.sex || '') === k }, t)));
    const kg = !bw && h('input', grams({ type: 'text', autocomplete: 'off' })), warn = h('p.warn', { hidden: true, role: 'alert' });
    const d = sheet('Your profile', h('form.stack', { onsubmit: async e => {
      e.preventDefault(); const bad = t => { warn.textContent = t; warn.hidden = false; };
      if (!age.value) return bad('Choose your age.');
      const raw = kg ? kg.value.trim() : '', w = Number(raw.replace(',', '.')) * (lb ? G.LB : 1); if (raw && !(w >= 30 && w <= 250)) return bad('Check your weight.');
      if (await save({ name: name.value.trim(), age: +age.value, sex: sex.value }, raw ? w : null)) { d.close(); toast('Profile saved.'); }
    } }, h('label', null, 'Name', name), h('label', null, 'Age', age), h('label', null, 'Gender', sex),
      h('p.note', null, 'Age and gender pick which lifters you’re compared with. If you leave gender out, it uses the middle of the men’s and women’s numbers. The macro calculator doesn’t use any of this.'),
      kg && [h('label', null, `Body weight (${unit})`, kg), h('p.note', null, 'Needed for ranks. It’s saved as today’s weigh-in, and later weigh-ins update it.')], warn, h('button.main', { type: 'submit' }, 'Save profile')));
  }
  const head = h('div.row.phead', null, h('h2', null, p.name || 'Muscle ranks'), R.okAge(p.age) && btn('Edit profile', edit));
  if (!R.okAge(p.age)) return h('section.set.stack', { id: 'profile' }, head, h('p.note', null, 'Add your age to see how strong each muscle is for how old you are.'), btn('Set up profile', edit, 'main'));

  const { ranks, skipped } = R.rankMuscles(S.workouts, find, p, bw), of = m => ranks[m]?.[0]?.rank;
  function muscle(m) {
    const list = ranks[m] || [], b = list[0], use = G.EXERCISES.filter(e => R.counts(e.name) && e.main.includes(m)).map(e => e.name);
    sheet(G.MUSCLES[m], h('div.stack', null, b ? [h('p.rankname', null, dot(b.rank), R.RANKS[b.rank]),
      h('p', null, b.rank < 4 ? [h('b', null, `Next is ${R.RANKS[b.rank + 1]}: `), `${b.name}, ${goalText(b)}.`] : 'That’s the top rank.'),
      h('div', null, list.map(x => h('div.item', null, h('span', null, x.name, !R.measured(x.name) && h('small', null, x.helps ? 'Estimate, since this lift only helps here' : x.name === x.like ? 'Estimate' : `Estimate, counted as ${x.like.toLowerCase()}`)), h('span.rkl', null, dot(x.rank), R.RANKS[x.rank])))),
      list.some(x => !R.measured(x.name)) && h('p.note', null, 'Meets only have bench, squat and deadlift. Estimates are worked out from those, so treat them as a rough guide, most of all for machines.')]
    : h('p', null, use.length ? `No rank yet. Log one of these: ${use.slice(0, 6).join(', ')}.` : 'There’s no fair way to compare this one, so it isn’t ranked.')));
  }
  const all = () => sheet('Muscle ranks', h('div', null, Object.keys(G.MUSCLES).map(m => h('button.item', { type: 'button', onclick: () => muscle(m) }, h('span', null, G.MUSCLES[m]), h('span.rkl', null, dot(of(m)), of(m) == null ? 'No rank' : R.RANKS[of(m)]))), skipped.length && h('p.note.skipped', null, `Not counted, because there’s nothing fair to compare them to: ${skipped.join(', ')}.`)));
  const map = v('svg', { viewBox: '0 0 200 218', class: 'body ranks', role: 'img', 'aria-label': 'Body map colored by rank. Every muscle is listed under See every muscle.' }, bothSides(Object.fromEntries(Object.keys(ranks).map(m => [m, 'r' + of(m)]))));
  map.addEventListener('click', e => { const m = e.target.dataset?.m; if (m) muscle(m); });
  return h('section.set.stack', { id: 'profile' }, head, h('p.note', null, `Muscle ranks for age ${p.age}`), !bw ? [h('p.warn', null, 'Ranks need your body weight.'), btn('Add body weight', edit, 'main')]
    : [map, h('div.key.rkey', null, R.RANKS.map((t, i) => h('span', null, dot(i), t))), !Object.keys(ranks).length && h('p', null, 'Log a workout, or import one in the Gym tab, and your muscles light up.'), btn('See every muscle', all),
      h('p.note', null, 'Compared with people your age who compete in drug-tested powerlifting, so it’s a tough crowd. It uses your normal sets from the past year. You never need to max out.')]);
}
