// Network first, saved copy when offline. Only touches this app's own files.
const CACHE = 'paint-v29';
const FILES = ['./', 'index.html', 'sliders.js', 'overlay.js', 'app.js', 'fx.js', 'plugins.js', 'fxworker.js', 'fxmore.js', 'fxgraph.js', 'sharp.js', 'editor.js', 'input.js', 'files.js', 'view.js', 'icons.js', 'windows.js', 'floating.js', 'editpanel.js', 'colors.js', 'layerspanel.js', 'manifest.webmanifest', 'icon.png', 'icon-180.png', 'icon-32.png', 'favicon.ico', 'figures.js', 'aids.js', 'lines.js', 'extras.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
