const CACHE_NAME = 'dance-square-v1';
const ASSETS_TO_CACHE = [
  '/movementMat/',
  '/movementMat/index.html',
  '/movementMat/style.css',
  '/movementMat/app.js',
  '/movementMat/manifest.json',
  '/movementMat/icon.svg',
  '/movementMat/icon-72.png',
  '/movementMat/icon-96.png',
  '/movementMat/icon-128.png',
  '/movementMat/icon-144.png',
  '/movementMat/icon-152.png',
  '/movementMat/icon-192.png',
  '/movementMat/icon-384.png',
  '/movementMat/icon-512.png',
  // Body-part icons for game display
  '/movementMat/pngs/both-feet.png',
  '/movementMat/pngs/both-hands.png',
  '/movementMat/pngs/left-foot.png',
  '/movementMat/pngs/right-foot.png',
  '/movementMat/pngs/left-hand.png',
  '/movementMat/pngs/right-hand.png'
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
          const fallback = await fallbackCache.match('/movementMat/index.html');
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