/* ================================================
   digital.mk // Prediction Radar
   sw.js — Service Worker v2.0
   Cachea el frontend para funcionar offline/rápido
================================================ */

const CACHE_NAME = 'dmk-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/app.js',
  '/style.css',
  '/alerta.mp3',
  'https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Syne:wght@400;600;700;800&display=swap',
];

/* ── Instalación: guarda los archivos en caché ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

/* ── Activación: elimina cachés viejos ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

/* ── Fetch: sirve desde caché, si no va a la red ── */
self.addEventListener('fetch', event => {
  // Las llamadas a la API de BSD van siempre a la red (no cachear datos)
  if (event.request.url.includes('bzzoiro.com') ||
      event.request.url.includes('sports.bzzoiro')) {
    return; // deja que el navegador lo maneje normalmente
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Guardar en caché solo respuestas válidas de nuestro dominio
        if (
          response &&
          response.status === 200 &&
          response.type === 'basic'
        ) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // Si falla la red y es una navegación, devolver index.html del caché
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      });
    })
  );
});
