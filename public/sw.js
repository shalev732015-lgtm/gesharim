// עבודה בלי אינטרנט: תמיד מנסים את הרשת קודם, ורק אם היא לא עונה מגישים את העותק השמור.
// כך גרסה חדשה מגיעה מיד, בלי מספרי גרסה. קריאות ל-/api לא נשמרות אף פעם.
const CACHE = 'gesharim-1';
const FILES = [
  '/app', '/icon.svg', '/manifest.webmanifest', '/fonts/heebo-hebrew.woff2', '/fonts/heebo-latin.woff2', '/fonts/heebo-math.woff2',
  '/css/tokens.css', '/css/base.css', '/css/scene.css', '/css/app.css', '/js/theme.js', '/js/cloud.js',
  '/locales/common.json', '/locales/skills.json', '/locales/app.json',
  ...['bridge', 'dom', 'home', 'main', 'me', 'question', 'speak', 'store', 'sync', 'tasks'].map((f) => `/js/app/${f}.js`),
  ...['activity', 'content', 'diagnosis', 'generators', 'graph', 'practice', 'progress', 'share', 'skills', 'text', 'tutor', 'visuals'].map((f) => `/js/core/${f}.js`),
  ...['color', 'hero', 'scene', 'worlds'].map((f) => `/js/scene/${f}.js`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(event.request);
      if (fresh.ok && FILES.includes(url.pathname)) cache.put(url.pathname, fresh.clone());
      return fresh;
    } catch (error) {
      // בלי רשת גם דף הבית נפתח על אזור התלמיד.
      const saved = await cache.match(url.pathname === '/' ? '/app' : url.pathname);
      if (saved) return saved;
      throw error;
    }
  })());
});
