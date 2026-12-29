// Keeps the page for use without internet. Newest from the net first, the kept copy if there is none.
const NAME = 'robotready', FILES = ['./', 'parts.js', 'check.js', 'cpp.js', 'cc.js', 'arduino-libs.js', 'board.js', 'libs.js', 'lab.js', 'visit.js', 'join.js', 'sketch.js', 'words.js', 'draw.js', 'bench3d.js', 'page.js', 'icon.svg', 'manifest.webmanifest', 'shelf.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
