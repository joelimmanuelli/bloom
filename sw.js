// Bloom offline cache. Bump VERSION whenever any file below changes.
const VERSION = 'bloom-v11';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'fonts/gloock-400.woff2', 'fonts/hanken-grotesk-var.woff2', 'fonts/hanken-grotesk-italic.woff2',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'vendor/anthropic-sdk.js', 'images/start.jpg'
];
// cache:'reload' skips the browser's HTTP cache, so an update never stores a stale copy.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// The page itself: network first (fresh whenever online), cached copy when offline or slow.
function page(req) {
  const net = fetch(req, { cache: 'no-store' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); }
    return res;
  });
  const fallback = () => caches.match('index.html').then(hit => hit || net);
  const slow = new Promise(r => setTimeout(r, 4000)).then(fallback);
  return Promise.race([net.catch(fallback), slow]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  // Fonts and icons: cache first, so the app opens with no signal.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })).catch(() => Response.error()));
});
