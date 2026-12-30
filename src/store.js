// Tiny IndexedDB key/value store. One key per day, so a save never rewrites the whole history.
const opened = {}, open = name => opened[name] ||= new Promise((ok, no) => {
  const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (mode, fn, name = 'lanes') => {
  const db = await open(name);
  return new Promise((ok, no) => {
    const tx = db.transaction('kv', mode), out = fn(tx.objectStore('kv'));
    tx.oncomplete = () => ok(out); tx.onerror = tx.onabort = () => no(tx.error);
  });
};
export const put = (k, v) => run('readwrite', s => { s.put(v, k); });
export const all = async name => {
  const [k, v] = await run('readonly', s => [s.getAllKeys(), s.getAll()], name);
  return Object.fromEntries(k.result.map((x, i) => [x, v.result[i]]));
};
/** One transaction: either everything is replaced or nothing is. */
export const replaceAll = (o, name) => run('readwrite', s => { s.clear(); for (const k in o) s.put(o[k], k); }, name);
/** Saves several keys at once: all of them or none. An undefined value removes the key. */
export const putAll = o => run('readwrite', s => { for (const k in o) if (o[k] === undefined) s.delete(k); else s.put(o[k], k); });
