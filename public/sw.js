/* Patronos service worker: makes the desk installable and opens it when the network is slow.
   Pages: network first, cached copy as fallback. /api/* and /bx/* (market data relay) are never cached (orders and account data are always live). */
const CACHE = 'patronos-v8';
const SEEN = 'patronos-push'; // the latest notification this phone really showed (Settings reads it)
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/badge-96.png', '/art/home.webp', '/art/ridge.webp', '/art/fort.webp', '/art/orbit.webp', '/art/swarm.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== SEEN).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/bx/')) return;
  // Libraries in /vendor/ have the version in their name and never change: serve them from the cache first.
  if (u.pathname.startsWith('/vendor/')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('/'))));
});
/* Phone notifications from the 24/7 bot (bot/push.mjs). */
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (_) { /* show something: browsers require it */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Patronos', { body: m.body || '', tag: m.tag || undefined, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', vibrate: [120, 60, 120], timestamp: Date.now(), data: { url: /^\/[\w?=&-]*$/.test(m.url || '') ? m.url : '/' } })
    .then(() => caches.open(SEEN)).then(c => c.put('/push-seen', new Response(JSON.stringify({ t: Date.now(), title: m.title || 'Patronos' })))).catch(() => {}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data || {}).url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.focused) || cs.find(x => x.visibilityState === 'visible') || cs[0]; if (!c) return self.clients.openWindow(url); if (url !== '/') c.postMessage({ patronosOpen: url }); return c.focus().catch(() => self.clients.openWindow(url)); }));
});
