var CACHE_NAME = 'rotina-app-v3';

var urlsToCache = [
  './',
  './rotina.html',
  './css/rotina.css',
  './js/rotina.js',
  './login.html',
  './css/login.css',
  './js/login.js',
  './rotina_manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  self.skipWaiting(); // Força a instalação imediata do novo SW
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('activate', event => {
  // Limpa caches antigos quando uma nova versão entra em vigor
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
      );
    })
  );
});

// Estratégia Stale-While-Revalidate
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return; // Ignora POST/PUT etc.

  event.respondWith(
    caches.open(CACHE_NAME).then(cache => {
      return cache.match(event.request).then(cachedResponse => {
        const fetchPromise = fetch(event.request).then(networkResponse => {
          // Atualiza o cache silenciosamente com a versão mais nova do servidor
          if(networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        }).catch(() => {
          // Se estiver offline e a rede falhar, não faz nada, pois o cachedResponse vai segurar a onda
        });
        
        // Retorna o cache imediatamente se existir. Se não, espera a rede.
        return cachedResponse || fetchPromise;
      });
    })
  );
});