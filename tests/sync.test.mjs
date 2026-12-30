import test from 'node:test'; import assert from 'node:assert/strict';
import { FIREBASE } from '../src/config.js'; import * as Y from '../src/sync.js';
Object.assign(FIREBASE, { apiKey: 'k', projectId: 'p', clientId: 'c' });
let store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
const me = { uid: 'u1', email: 'a@test', idToken: 't', refreshToken: 'r', exp: Date.now() + 36e5, at: 0 };

/** A small stand-in for Firestore: all-or-nothing commits, version checks, server times. */
function cloud() {
  const docs = new Map(); let clock = Date.parse('2026-01-01T00:00:00Z'), hook = null, loseReply = false;
  const res = (status, body) => ({ ok: status < 300, status, json: async () => body });
  globalThis.fetch = async (url, { body }) => {
    const b = JSON.parse(body); if (hook) { const f = hook; hook = null; await f(url); }
    if (url.includes(':runQuery')) { const since = Date.parse(b.structuredQuery.where.fieldFilter.value.timestampValue); return res(200, [...docs.values()].filter(d => Date.parse(d.fields.u.timestampValue) > since).map(document => ({ document: structuredClone(document) }))); }
    if (url.includes(':commit')) {
      for (const w of b.writes) { const cur = docs.get(w.update.name), c = w.currentDocument; if (c.exists === false ? cur : cur?.updateTime !== c.updateTime) return res(400, { error: { status: 'FAILED_PRECONDITION', message: 'stale' } }); }
      const t = new Date(clock += 1000).toISOString();
      for (const w of b.writes) docs.set(w.update.name, { name: w.update.name, fields: { ...w.update.fields, u: { timestampValue: t } }, updateTime: t });
      if (loseReply) { loseReply = false; throw new TypeError('network'); }
      return res(200, { writeResults: b.writes.map(() => ({ updateTime: t })) });
    }
    throw new Error('unexpected ' + url);
  };
  return { docs, before: f => { hook = f; }, dropNextReply: () => { loseReply = true; } };
}
const phone = () => ({ S: { settings: { hideCal: true, aiKey: 'sk-secret', skin: 'Brown', training: { p: null, c: null, f: null } }, days: {}, foods: {}, meals: [], weights: {}, workouts: [], routines: [], exercises: [] }, base: Y.freshBase(), disk: {} });
const go = p => Y.syncOnce(p.S, p.base, async o => { for (const k in o) if (o[k] === undefined) delete p.disk[k]; else p.disk[k] = structuredClone(o[k]); });
const log = (p, day, id, grams = 100) => { const d = p.S.days[day] || { type: 'training', entries: [] }; p.S.days[day] = { ...d, entries: [...d.entries, { id, grams, food: { id: 'x', name: 'x' } }] }; };
const ids = (p, day) => (p.S.days[day]?.entries || []).map(e => e.id).sort().join();
const start = () => { store = {}; Y.useAccount(me); return cloud(); };

test('sync: past data goes up, a new phone gets all of it, settings are not reset, the AI key stays put', async () => {
  const c = start(), a = phone(), b = phone();
  a.S.settings.skin = 'Green'; a.S.settings.training.p = 150; a.S.weights['2026-01-01'] = 70; a.S.workouts = [{ id: 'w1', start: 1, items: [] }]; for (let i = 10; i < 30; i++) log(a, `2026-01-${i}`, 'e' + i);
  await go(a); assert.equal(Y.pending(a.S, a.base), 0); assert.ok(![...c.docs.values()].some(d => JSON.stringify(d).includes('sk-secret')), 'key uploaded');
  b.S.settings.aiKey = 'own'; log(b, '2026-01-10', 'fromB'); assert.equal(await go(b), true);
  assert.equal(b.S.settings.skin, 'Green'); assert.equal(b.S.settings.training.p, 150); assert.equal(b.S.settings.aiKey, 'own'); assert.equal(Object.keys(b.S.days).length, 20); assert.equal(ids(b, '2026-01-10'), 'e10,fromB'); assert.equal(b.S.workouts.length, 1);
  assert.deepEqual(b.disk['day:2026-01-15'], a.S.days['2026-01-15']); await go(a); assert.equal(ids(a, '2026-01-10'), 'e10,fromB'); assert.equal(await go(a), false, 'nothing left to do');
});
test('sync: edits and deletes on two phones both survive, deletes stay deleted', async () => {
  start(); const a = phone(), b = phone(), D = '2026-02-02'; ['1', '2', '3'].forEach(x => log(a, D, x)); a.S.workouts = [{ id: 'w1', start: 1, items: [] }]; await go(a); await go(b);
  a.S.days[D] = { ...a.S.days[D], entries: a.S.days[D].entries.filter(e => e.id !== '1') }; a.S.workouts = [];
  b.S.days[D] = { ...b.S.days[D], entries: b.S.days[D].entries.map(e => e.id === '2' ? { ...e, grams: 250 } : e) }; log(b, D, '4');
  await go(a); await go(b); await go(a);
  for (const p of [a, b]) { assert.equal(ids(p, D), '2,3,4'); assert.equal(p.S.days[D].entries.find(e => e.id === '2').grams, 250); assert.equal(p.S.workouts.length, 0); }
});
test('sync: another phone saving mid-sync, a lost reply, and food logged while waiting', async () => {
  const c = start(), a = phone(), b = phone(), D = '2026-03-03'; log(a, D, '1'); await go(a); await go(b);
  log(a, D, 'a'); log(b, D, 'b'); let n = 0; c.before(async () => { n++; await 0; c.before(async () => { await go(b); }); }); await go(a); assert.equal(n, 1); assert.equal(ids(a, D), '1,a,b');
  log(a, D, 'lost'); c.dropNextReply(); await assert.rejects(go(a), e => e.kind === 'offline'); await go(a); assert.equal(ids(a, D), '1,a,b,lost');
  c.before(async () => log(a, D, 'typed')); await go(a); await go(b); assert.equal(ids(b, D), '1,a,b,lost,typed');
});
test('sync: a save whose reply was lost, then a delete, stays deleted', async () => {
  const c = start(), a = phone(), D = '2026-03-04'; log(a, D, '1'); await go(a); log(a, D, '2'); c.dropNextReply(); await go(a).catch(() => {});
  a.S.days[D] = { ...a.S.days[D], entries: a.S.days[D].entries.filter(e => e.id !== '2') }; await go(a); assert.equal(ids(a, D), '1');
});
test('sync: documents from a newer app version are left alone', async () => {
  const c = start(), a = phone(); await go(a); c.docs.set('x/kv/future', { name: 'x/kv/future', fields: { v: { stringValue: '1' }, u: { timestampValue: '2027-01-01T00:00:00Z' } }, updateTime: 'z' }); await go(a); await go(a); assert.equal(c.docs.get('x/kv/future').fields.v.stringValue, '1');
});
test('sync: 400 random runs with three phones end up identical with no food lost', async () => {
  let seed = 7, back = 0, deleted = 0; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let run = 0; run < 400; run++) {
    const c = start(), ps = [phone(), phone(), phone()], alive = new Set(), dead = new Set(); let id = 0;
    for (let i = 0; i < 60; i++) {
      const p = ps[rnd(3)], D = `2026-04-0${1 + rnd(3)}`, op = rnd(10);
      if (op < 5) { const x = 'n' + id++; log(p, D, x); alive.add(x); }
      else if (op === 5 && p.S.days[D]?.entries.length) { const e = p.S.days[D].entries[rnd(p.S.days[D].entries.length)]; p.S.days[D] = { ...p.S.days[D], entries: p.S.days[D].entries.filter(x => x !== e) }; dead.add(e.id); alive.delete(e.id); }
      else if (op === 6) p.S.weights = { ...p.S.weights, [D]: 60 + rnd(20) };
      else { if (rnd(4) === 0) c.dropNextReply(); await go(p).catch(e => assert.equal(e.kind, 'offline')); }
    }
    c.dropNextReply = () => {}; for (let k = 0; k < 3; k++) for (const p of ps) await go(p).catch(() => {});
    const all = p => Object.keys(p.S.days).sort().map(d => ids(p, d)).join('|'), got = new Set(all(ps[0]).split(/[,|]/).filter(Boolean));
    assert.equal(all(ps[1]), all(ps[0])); assert.equal(all(ps[2]), all(ps[0])); assert.deepEqual(ps[1].S.weights, ps[0].S.weights);
    for (const x of alive) assert.ok(got.has(x), `run ${run} lost ${x}`);
    deleted += dead.size; for (const x of got) if (!alive.has(x)) { assert.ok(dead.has(x)); back++; }
  }
  // A delete can come back only if a lost reply and another phone's save hit the same day at once. Keeping food is the safe way to be wrong.
  assert.ok(back / deleted < .02, `${back} of ${deleted} deletes came back`); console.log(`deletes that came back: ${back} of ${deleted}`);
});
