// Service worker: la web se abre sin conexión y recibe los avisos push.
const VERSION = 'demo-d365-v1.3.0';
const SHELL = [
  './', './index.html', './config.js', './manifest.webmanifest',
  './css/base.css', './css/app.css',
  './js/app.js', './js/lib/backend.js', './js/lib/demo.js', './js/lib/dom.js', './js/lib/icons.js', './js/lib/sky.js',
  './js/lib/envelope.js', './js/lib/push.js', './js/shared/categories.js',
  './js/views/home.js', './js/views/reader.js', './js/views/archive.js', './js/views/sky-view.js',
  './js/views/memories.js', './js/views/more.js', './js/views/book.js', './js/views/login.js',
  './fonts/lilita-one-latin-400-normal.woff2', './fonts/patrick-hand-latin-400-normal.woff2',
  './fonts/fredoka-latin-wght-normal.woff2', './fonts/caveat-latin-500-normal.woff2', './js/lib/art.js',
  './icons/icon.svg', './icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Datos y archivos privados: nunca se guardan en la caché del service worker
  if (url.hostname.endsWith('supabase.co') || url.pathname.includes('/storage/') || url.pathname.includes('/rest/') || url.pathname.includes('/functions/')) return;

  // Librería de Supabase desde la CDN: primero caché (versión fija)
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(req)) || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;

  // Páginas y código: red primero (para recibir cambios), caché si no hay conexión
  if (req.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/')) {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) caches.open(VERSION).then((c) => c.put(req, r.clone()));
      return r;
    }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match('./index.html')));
    return;
  }
  // Tipografías e iconos: caché primero
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) caches.open(VERSION).then((c) => c.put(req, r.clone()));
    return r;
  })));
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: e.data?.text() }; }
  const title = data.title || 'Hay algo nuevo esperándote';
  e.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: data.tag || 'carta',
    renotify: false,
    silent: false,
    data: { url: data.url || './' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope)) { c.navigate(target); return c.focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
