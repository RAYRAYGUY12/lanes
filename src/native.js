// Phone features that only exist in the installed iPhone app. On the web every one of these does nothing.
const cap = globalThis.Capacitor;
export const native = !!cap?.isNativePlatform?.();
const call = (plugin, method, options = {}) => native ? cap.nativePromise(plugin, method, options) : Promise.resolve();
/** Shows Google's page in Apple's sign-in sheet. Resolves to the address it came back to. */
export const signInSheet = (url, scheme) => call('SignIn', 'start', { url, scheme }).then(r => r.url);
const quiet = p => p.catch(e => { console.error(e); });

export const tap = () => { quiet(call('Haptics', 'impact', { style: 'LIGHT' })); };
export const cheer = () => { quiet(call('Haptics', 'notification', { type: 'SUCCESS' })); };

let want; // not known at the start, so an alert left from before the app was closed can still be cancelled
/** Sets, moves or (with null) cancels the alert for the end of a rest, which arrives even if the app is closed. Asks for permission the first time. */
export async function restAlert(end) {
  if (!native || end === want) return; want = end;
  try {
    if (!end) return await call('LocalNotifications', 'cancel', { notifications: [{ id: 1 }] });
    const ok = (await call('LocalNotifications', 'requestPermissions'))?.display === 'granted';
    if (ok && want === end && end > Date.now()) await call('LocalNotifications', 'schedule', { notifications: [{ id: 1, title: 'Rest is over', body: 'Next set.', schedule: { at: new Date(end) } }] });
  } catch (e) { console.error(e); }
}
/** Opens the share sheet with a text file, so it can go to Files, iCloud Drive, AirDrop or Mail. */
export async function shareFile(path, data) {
  const { uri } = await call('Filesystem', 'writeFile', { path, data, directory: 'CACHE', encoding: 'utf8' });
  await quiet(call('Share', 'share', { files: [uri] })); // closing the sheet counts as an error, and that's fine
}
