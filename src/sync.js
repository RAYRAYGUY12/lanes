// Google sign-in and syncing over Firebase's REST APIs. The phone's own copy always comes first; this keeps an account copy in step.
import { FIREBASE as F } from './config.js';
import { native, signInSheet } from './native.js';

export const enabled = () => !!(F.apiKey && F.projectId && (native ? F.iosClientId : F.clientId));

// ---------- what gets synced: one document per day, workout or list ----------
const LISTS = ['foods', 'meals', 'weights', 'routines', 'exercises'];
export function toDocs(S) {
  const o = { settings: S.settings };
  for (const k of LISTS) o[k] = S[k];
  for (const k in S.days) o['day:' + k] = S.days[k];
  for (const w of S.workouts) o['workout:' + w.id] = w;
  return o;
}
/** Puts one synced document back into S. Returns the storage key it belongs to. */
export function applyDoc(S, key, v) {
  if (key.startsWith('day:')) { const k = key.slice(4); if (v) S.days[k] = v; else delete S.days[k]; return key; }
  if (key.startsWith('workout:')) { const id = key.slice(8), rest = S.workouts.filter(w => w.id !== id); S.workouts = v ? [...rest, v].sort((a, b) => a.start - b.start) : rest; return 'workouts'; }
  if (key === 'settings') { if (v) S.settings = { ...S.settings, ...v }; return key; }
  if (LISTS.includes(key) && v) { S[key] = v; return key; }
  return null;
}

// ---------- merging ----------
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
/** JSON with sorted keys, so equal data always gives equal text. */
export const text = x => JSON.stringify(x, (_, v) => isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const same = (a, b) => text(a) === text(b);
const idOf = x => isObj(x) ? x.id ?? x.name : undefined, keyed = a => Array.isArray(a) && a.every(x => idOf(x) !== undefined);
/**
 * Three-way merge. base is what both sides last agreed on, so an edit beats no change and a delete isn't undone.
 * Whole foods, entries and workouts (anything with an id) are never mixed together from two versions.
 * If both sides changed the same thing, this phone wins, except the first time it joins an account.
 */
export function merge(base, mine, theirs) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (mine === undefined) return theirs; // deleted here but edited there: keep the edit
  if (theirs === undefined) return mine;
  if (keyed(mine) && keyed(theirs)) {
    const map = a => new Map((keyed(a) ? a : []).map(x => [idOf(x), x])), b = map(base), m = map(mine), t = map(theirs);
    return [...new Set([...m.keys(), ...t.keys()])].map(k => merge(b.get(k), m.get(k), t.get(k))).filter(x => x !== undefined);
  }
  if (isObj(mine) && isObj(theirs) && mine.id === undefined) {
    const out = {}, b = isObj(base) ? base : {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) { const v = merge(b[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; }
    return out;
  }
  return base === undefined ? theirs ?? mine : mine;
}

/** We sent something but never heard back. Whatever the account now has that matches what we sent counts as agreed. */
export function agreed(base, sent, theirs) {
  if (same(sent, theirs)) return sent;
  if (keyed(sent) && keyed(theirs)) {
    const out = new Map((keyed(base) ? base : []).map(x => [idOf(x), x])), t = new Map(theirs.map(x => [idOf(x), x]));
    for (const x of sent) if (same(x, t.get(idOf(x)))) out.set(idOf(x), x);
    return [...out.values()];
  }
  if (isObj(sent) && isObj(theirs) && sent.id === undefined) {
    const out = { ...(isObj(base) ? base : {}) };
    for (const k in sent) if (k in theirs) { const v = agreed(out[k], sent[k], theirs[k]); if (v !== undefined) out[k] = v; }
    return out;
  }
  return base;
}

// ---------- signing in ----------
const KEY = 'account', LOGIN = 'login';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const account = () => read(KEY);
const keepAccount = a => a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY);
const rand = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
class SyncError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }

async function post(url, body, token) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); }
  catch { throw new SyncError('offline', 'No connection.'); }
  const j = await r.json().catch(() => null);
  if (r.ok) return j;
  const e = (Array.isArray(j) ? j[0] : j)?.error || {}, why = `${e.status || ''} ${e.message || r.status}`;
  if (/FAILED_PRECONDITION|ABORTED|ALREADY_EXISTS|NOT_FOUND: No document/.test(why)) throw new SyncError('conflict', why);
  if (r.status === 401 || /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN|CREDENTIAL_TOO_OLD/.test(why)) throw new SyncError('signin', why);
  if (r.status === 403) throw new SyncError('denied', why);
  throw new SyncError('server', why);
}
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), hex = a => Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
/** Trades Google's proof of who you are for a Firebase account. */
async function enter(idToken, nonce, then) {
  const j = await post(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${F.apiKey}`, { postBody: new URLSearchParams({ id_token: idToken, providerId: 'google.com', nonce }).toString(), requestUri: native ? 'http://localhost' : home(), returnSecureToken: true })
    .catch(e => { console.error(e); throw new Error(e.kind === 'offline' ? 'No connection. Try signing in again when you’re online.' : 'Google sign-in didn’t work. Try again.'); });
  return { account: { uid: j.localId, email: j.email, idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + j.expiresIn * 1000, at: Date.now() }, then };
}
/** The iPhone app's way in: Google's page opens in Apple's sign-in sheet and hands back a one-time code, which only this app can use (PKCE). */
export async function nativeSignIn(then = '') {
  const state = rand(), nonce = rand(), secret = rand(), scheme = F.iosClientId.split('.').reverse().join('.'), redirect_uri = scheme + ':/signin';
  const challenge = btoa(String.fromCharCode(...await sha(secret))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let back; try { back = await signInSheet('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: F.iosClientId, redirect_uri, response_type: 'code', scope: 'openid email', state, prompt: 'select_account', nonce: hex(await sha(nonce)), code_challenge: challenge, code_challenge_method: 'S256' }), scheme); }
  catch (e) { if (e.code !== 'CANCELLED') console.error(e); throw new Error(e.code === 'CANCELLED' ? 'Sign-in was cancelled.' : 'Sign-in didn’t open. Try again.'); }
  const q = new URLSearchParams(back.split('?')[1]?.split('#')[0]);
  if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'Sign-in was cancelled.' : `Google couldn’t sign you in (${q.get('error')}).`);
  if (q.get('state') !== state || !q.get('code')) throw new Error('That sign-in didn’t finish. Try again.');
  let r; try { r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: F.iosClientId, code: q.get('code'), code_verifier: secret, redirect_uri, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(30000) }); }
  catch { throw new Error('No connection. Try signing in again when you’re online.'); }
  const j = await r.json().catch(() => null); if (!r.ok || !j?.id_token) { console.error(j?.error); throw new Error('Google sign-in didn’t work. Try again.'); }
  return enter(j.id_token, nonce, then);
}
/** Leaves for Google's own page. It comes back to finishSignIn(). */
export async function startSignIn(then = '') {
  const state = rand(), nonce = rand();
  localStorage.setItem(LOGIN, JSON.stringify({ state, nonce, then }));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: F.clientId, redirect_uri: home(), response_type: 'id_token', scope: 'openid email', state, prompt: 'select_account', nonce: hex(await sha(nonce)) }));
}
/** Call on every start. Returns null unless this page load is the way back from Google. */
export async function finishSignIn() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state')) return null;
  history.replaceState(null, '', home()); // the token must not stay in the address bar or history
  const want = read(LOGIN); localStorage.removeItem(LOGIN);
  if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'Sign-in was cancelled.' : `Google couldn’t sign you in (${q.get('error')}).`);
  if (!want || want.state !== q.get('state') || !q.get('id_token')) throw new Error('That sign-in didn’t finish. Try again.');
  return enter(q.get('id_token'), want.nonce, want.then);
}
export const useAccount = keepAccount;
async function token() {
  const a = account(); if (!a) throw new SyncError('signin', 'Signed out.');
  if (a.exp - Date.now() > 60000) return a.idToken;
  const j = await post(`https://securetoken.googleapis.com/v1/token?key=${F.apiKey}`, { grant_type: 'refresh_token', refresh_token: a.refreshToken });
  if (account()?.uid !== a.uid) throw new SyncError('signin', 'Signed out.');
  keepAccount({ ...a, idToken: j.id_token, refreshToken: j.refresh_token, exp: Date.now() + j.expires_in * 1000 }); return j.id_token;
}

// ---------- the account copy ----------
/** Only days and workouts can be deleted. Anything unfamiliar came from a newer version of the app and is left alone. */
const gone = (base, now) => Object.keys(base.docs).filter(k => /^(day|workout):/.test(k) && base.docs[k].j !== null && !(k in now));
const root = () => `projects/${F.projectId}/databases/(default)/documents`, api = 'https://firestore.googleapis.com/v1/';
const nameOf = (uid, key) => `${root()}/users/${uid}/kv/${key}`;
async function pull(uid, since) {
  const rows = await post(`${api}${root()}/users/${uid}:runQuery`, { structuredQuery: { from: [{ collectionId: 'kv' }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { timestampValue: since } } }, orderBy: [{ field: { fieldPath: 'u' } }] } }, await token());
  return rows.filter(r => r.document).map(({ document: d }) => ({ key: d.name.split('/').pop(), v: d.fields.v ? JSON.parse(d.fields.v.stringValue) : undefined, u: d.fields.u.timestampValue, rev: d.updateTime }));
}
/** list: [{ key, json (null deletes), rev }]. Refused as a whole if any of them changed since we last looked. */
async function push(uid, list) {
  const writes = list.map(({ key, json, rev }) => ({ update: { name: nameOf(uid, key), fields: json === null ? {} : { v: { stringValue: json } } }, updateTransforms: [{ fieldPath: 'u', setToServerValue: 'REQUEST_TIME' }], currentDocument: rev ? { updateTime: rev } : { exists: false } }));
  return (await post(`${api}${root()}:commit`, { writes }, await token())).writeResults.map(r => r.updateTime);
}

/**
 * One full round: fetch what changed, merge it in, send what this phone has that the account doesn't.
 * S is the app's data. base is { docs: { key: { j, rev } }, since }. store(o) saves storage keys in one go.
 * Returns true if anything in S changed.
 */
export async function syncOnce(S, base, store) {
  const { uid } = account(); let changed = false;
  for (let attempt = 0; ; attempt++) {
    const got = await pull(uid, base.since), puts = {};
    if (account()?.uid !== uid) throw new SyncError('signin', 'Signed out.');
    const mine = toDocs(S); // read after the wait, so anything logged meanwhile is included
    let newest = Date.parse(base.since);
    for (const { key, v, u, rev } of got) {
      const b = base.docs[key]; newest = Math.max(newest, Date.parse(u) - 60000); // a minute of overlap, in case two phones save at once
      if (b?.rev === rev) continue;
      const old = b?.j == null ? undefined : JSON.parse(b.j), merged = merge(b?.sent ? agreed(old, JSON.parse(b.sent), v) : old, mine[key], v);
      if (!same(merged, mine[key])) { const at = applyDoc(S, key, merged); if (at) { puts[at] = at.startsWith('day:') ? S.days[at.slice(4)] : S[at]; changed = true; } }
      base.docs[key] = puts['base:' + key] = { j: v === undefined ? null : text(v), rev };
    }
    base.since = new Date(newest).toISOString(); puts.sync = { uid, since: base.since }; await store(puts);

    const now = toDocs(S), send = [];
    for (const key in now) { const json = text(now[key]), b = base.docs[key]; if (json !== b?.j) send.push({ key, json, rev: b?.rev }); }
    for (const key of gone(base, now)) send.push({ key, json: null, rev: base.docs[key].rev });
    try {
      while (send.length) {
        const part = []; let size = 0; // at most 200 documents or about 4 MB per request
        while (send.length && part.length < 200 && (!part.length || size + (send[0].json?.length || 0) < 4e6)) { size += send[0].json?.length || 0; part.push(send.shift()); }
        const trying = {}, done = {}; for (const x of part) if (x.json) { const b = base.docs[x.key]; base.docs[x.key] = trying['base:' + x.key] = { j: b?.j ?? null, rev: b?.rev, sent: x.json }; }
        await store(trying); const revs = await push(uid, part);
        part.forEach((x, i) => { base.docs[x.key] = done['base:' + x.key] = { j: x.json, rev: revs[i] }; }); await store(done);
      }
      return changed;
    } catch (e) { if (e.kind !== 'conflict' || attempt >= 3) throw e; } // another phone got in first: fetch again and merge
  }
}
export const pending = (S, base) => { const now = toDocs(S); return Object.keys(now).filter(k => text(now[k]) !== base.docs[k]?.j).length + gone(base, now).length; };
export const freshBase = () => ({ docs: {}, since: '2020-01-01T00:00:00.000Z' });

/** Deletes every document, then the sign-in itself. Google insists on a recent sign-in for the last part. */
export const recentSignIn = () => Date.now() - (account()?.at || 0) < 4 * 60000;
export async function deleteAccount() {
  const { uid } = account(), all = await pull(uid, freshBase().since), t = await token();
  for (let i = 0; i < all.length; i += 400) await post(`${api}${root()}:commit`, { writes: all.slice(i, i + 400).map(d => ({ delete: nameOf(uid, d.key) })) }, t);
  await post(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${F.apiKey}`, { idToken: t }); keepAccount(null);
}
