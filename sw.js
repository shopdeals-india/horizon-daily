/* Horizon Daily service worker.
   Rules that protect ads and live data:
   - Only same-origin GET requests are ever handled. Google AdSense, Google Fonts, Supabase and every other
     outside address are never cached, intercepted or blocked: the browser fetches them directly.
   - Pages are network-first, so readers always get the newest story. The cache is only a fallback when offline.
   - Only the site's own CSS, JS, icons and logo are cached.
   Bump VERSION when you change this file. */
const VERSION = 'hd-v1';
const CORE = ['/offline.html', '/styles.css', '/shared.js', '/common.js', '/favicon.svg', '/icon-192.png'];
const STATIC = /\.(?:css|js|svg|png|webmanifest)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // outside addresses: untouched
  if (url.pathname === '/sw.js' || url.pathname === '/admin.html' || url.pathname === '/admin.js' || url.pathname === '/config.js') return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('/offline.html')))
    );
    return;
  }
  if (STATIC.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
