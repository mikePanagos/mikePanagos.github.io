const CACHE_NAME = 'dance-square-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/icon.svg',
  '/icon-72.png',
  '/icon-96.png',
  '/icon-128.png',
  '/icon-144.png',
  '/icon-152.png',
  '/icon-192.png',
  '/icon-384.png',
  '/icon-512.png',
  // Body-part icons for game display
  '/pngs/both-feet.png',
  '/pngs/both-hands.png',
  '/pngs/left-foot.png',
  '/pngs/right-foot.png',
  '/pngs/left-hand.png',
  '/pngs/right-hand.png'
];

/**
 * Open our named cache.
 * @returns {Promise<Cache>}
 */
function openCache() {
  return caches.open(CACHE_NAME);
}

/**
 * Cache a single URL by fetching it and storing the response.
 * @param {string} url
 * @returns {Promise<void>}
 */
async function cacheAsset(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return;
    const cache = await openCache();
    await cache.put(new Request(url), response);
  } catch (e) {
    // Ignore individual asset failures
  }
}

// Install – cache all assets up front
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all(ASSETS_TO_CACHE.map((url) => cacheAsset(url)))
      .then(() => self.skipWaiting())
  );
});

// Activate – clean old caches, then claim
self.addEventListener('activate', (event) => {
  event.waitUntil(
    // Some browsers support caches.keys() to list cache names
    (typeof caches.keys === 'function'
      ? caches.keys()
      : Promise.resolve([])
    )
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch – serve from cache, fallback to network, revalidate in background
self.addEventListener('fetch', (event) => {
  // Only serve GET requests over http(s)
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    (async () => {
      const cache = await openCache();
      const cachedResponse = await cache.match(event.request);

      if (cachedResponse) {
        // Background revalidation: fetch new version without blocking the response
        event.waitUntil(
          (async () => {
            try {
              const networkResponse = await fetch(event.request);
              if (networkResponse.ok) {
                const cache2 = await openCache();
                await cache2.put(event.request, networkResponse);
              }
            } catch (e) {
              // Network errors are non-fatal when we have a cached copy
            }
          })()
        );
        return cachedResponse;
      }

      // Not in cache – fetch from network
      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse.ok) {
          // Store in cache for next time (background)
          const respClone = networkResponse.clone();
          event.waitUntil(
            (async () => {
              try {
                const cache2 = await openCache();
                await cache2.put(event.request, respClone);
              } catch (e) {
                // Ignore cache write errors
              }
            })()
          );
        }
        return networkResponse;
      } catch (e) {
        // Offline fallback for navigation requests
        if (event.request.mode === 'navigate') {
          const fallbackCache = await openCache();
          const fallback = await fallbackCache.match('/index.html');
          if (fallback) return fallback;
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain' }
        });
      }
    })()
  );
});

// Handle messages from client
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});