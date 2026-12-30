const V = 'lanes-77c9e8dd5dfe', FILES = ["./","ai-KYKPXR5J.js","app.js","apple-touch-icon.png","chunk-5C5NPHSA.js","chunk-O6YBMZQY.js","chunk-SQE76S5B.js","fonts/bagel-400.woff2","fonts/barlow-400.woff2","fonts/barlow-600.woff2","fonts/condensed-600.woff2","fonts/mono-400.woff2","foods.json","icon-192.png","icon-512.png","icon-mask-512.png","index.html","logo.svg","manifest.webmanifest","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","scan-IW4JIWAK.js","style.css"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lanes-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin)
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
