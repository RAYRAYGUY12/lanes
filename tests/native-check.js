// Only for the cloud build: added to the simulator copy of the app to try the phone features for real. Never part of the app itself.
const cap = window.Capacitor, call = (p, m, o = {}) => cap.nativePromise(p, m, o), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
const log = async (name, f) => { try { out[name] = await Promise.race([f(), wait(15000).then(() => { throw new Error('timed out'); })]) ?? 'ok'; } catch (e) { out[name] = 'FAILED: ' + (e.message || e.code || e); } };
const save = name => call('Filesystem', 'writeFile', { path: name, data: JSON.stringify(out, null, 1), directory: 'DOCUMENTS', encoding: 'utf8' });
const click = (t, r = document) => { const b = [...r.querySelectorAll('button')].find(b => b.textContent.trim() === t); if (!b) throw new Error('no button ' + t); b.click(); };
await wait(5000);
await log('native', async () => cap.isNativePlatform());
await log('first screen', async () => { if (!document.querySelector('.hero')) throw new Error('missing'); });
await log('safe area', async () => getComputedStyle(document.body).paddingTop);
await log('haptics', () => call('Haptics', 'impact', { style: 'LIGHT' }));
await log('writes a backup file', async () => { const { uri } = await call('Filesystem', 'writeFile', { path: 'b.json', data: '{"a":"é"}', directory: 'CACHE', encoding: 'utf8' }); if (!uri.startsWith('file:')) throw new Error(uri); });
await log('food list', async () => (await (await fetch('foods.json')).json()).length > 0);
await log('barcode lookup', async () => (await fetch('https://world.openfoodfacts.org/api/v2/product/3017624010701.json?fields=product_name')).status);
await log('alerts ask first', async () => { const { display } = await call('LocalNotifications', 'checkPermissions'); if (display !== 'prompt') throw new Error(display); }); // nobody is here to tap Allow, so the alert itself is tried on a real phone
await log('sign-in is built in', () => call('SignIn', 'start').then(() => { throw new Error('ran with nothing to open'); }, e => { if (e.code !== 'BAD_REQUEST') throw e; }));
await save('stage1.json'); await wait(12000);
await log('gym', async () => { click('Gym'); await wait(500); click('Start with push, pull and legs'); await wait(800); click('Start Push'); await wait(800); const set = (l, v) => { const i = document.querySelector(`[aria-label="Set 1 ${l}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }; set('weight', '135'); set('reps', '5'); document.querySelector('[aria-label="Set 1 done"]').click(); await wait(1500); return document.querySelector('.rest b').textContent; });
await save('stage2.json'); await wait(12000);
await log('profile', async () => { click('Profile'); await wait(500); if (!document.querySelector('.trainer svg')) throw new Error('missing'); });
await save('stage3.json');
