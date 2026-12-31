// Keeps ShareBridge helpful when the connection is gone, and shows notifications. It never stores people's pages or messages.
const CACHE = 'sharebridge-1';
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* shown with the defaults below */ }
  event.waitUntil(self.registration.showNotification(data.title || 'ShareBridge', {
    body: data.body || '', icon: '/icon-192.png', badge: '/badge.png', tag: data.tag, renotify: !!data.tag, data: { url: data.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const here = open.find((c) => c.url === url) || open.find((c) => c.visibilityState === 'visible') || open[0];
    if (!here) return self.clients.openWindow(url);
    await here.focus();
    if (here.url !== url) await here.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
