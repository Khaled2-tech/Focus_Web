const CACHE_NAME = 'focus-web-v35';
const SOUNDS_CACHE = 'focus-sounds-cache';
const THEMES_CACHE = 'focus-themes-cache';
const THUMBS_CACHE = 'focus-thumbs-cache';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './fonts/fonts.css',
  './js/app.js',
  './js/rest.js',
  './js/reminder.js',
  './js/timer.js',
  './js/websocket.js',
  './js/themes.js',
  './js/ambience.js',
  './js/stats.js',
  './js/quotes.js',
  './js/roadmap.js',
  './icons/favicon-32.png',
  './icons/favicon-192.png',
  './icons/favicon.ico',
  './icons/apple-touch-icon.png',
  './themes/themes.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => (key !== CACHE_NAME && key !== THEMES_CACHE && key !== THUMBS_CACHE && key !== SOUNDS_CACHE) ? caches.delete(key) : null)
    ))
  );
  self.clients.claim();
});

function isThemeMedia(url) {
  return url.pathname.includes('/themes/') && !url.pathname.endsWith('.json');
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Ambient sounds: cache first, so a sound picked once keeps working offline
  if (url.pathname.includes('/sounds/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(SOUNDS_CACHE).then((c) => c.put(event.request, copy));
        }
        return res;
      }))
    );
    return;
  }

  // Thumbnails (tiny, ~700KB for all 56): cache first so the library works offline
  if (url.pathname.includes('/themes/thumbs/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(THUMBS_CACHE).then((c) => c.put(event.request, copy));
        }
        return res;
      }))
    );
    return;
  }

  // Full theme media: only what the user picked is stored (managed by js/themes.js).
  // Serve from cache when saved, otherwise straight from the network without storing.
  if (isThemeMedia(url)) {
    return; // stored in IndexedDB by js/themes.js, let the browser fetch normally
  }

  // Site code (HTML/CSS/JS/JSON): network first, so every edit shows on refresh;
  // falls back to the cached copy when offline.
  event.respondWith(
    fetch(event.request, { cache: 'no-store' }).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
      }
      return res;
    }).catch(() => caches.match(event.request))
  );
});
