// Minimal offline-capable service worker (app shell). Audio plays from blob: URLs / YouTube, which never pass through here.
const V = 'pulsewave-v1', SHELL = ['/', '/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png', '/tab-icon.png']
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || r.headers.has('range')) return
  if (new URL(r.url).origin !== self.location.origin) return // never touch YouTube / Google API / lyrics requests
  if (r.mode === 'navigate') { // network first, cached shell when offline
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(V).then((ca) => ca.put('/index.html', c)); return res }).catch(() => caches.match('/index.html'))); return
  }
  e.respondWith(caches.match(r).then((hit) => { const net = fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((ca) => ca.put(r, c)) } return res }).catch(() => hit); return hit || net }))
})
