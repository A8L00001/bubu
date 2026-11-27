const CACHE_VERSION = 'v1';
const PRECACHE_ASSETS = [];
const SCOPE_PATH = new URL('./', self.location.href).pathname;
const CACHE_PREFIX = `zcwl-${encodeURIComponent(SCOPE_PATH)}-`;
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const ASSET_CACHE = `${CACHE_PREFIX}assets-${CACHE_VERSION}`;
const INDEX_URL = new URL('./index.html', self.location.href).href;
const NAVIGATION_TIMEOUT_MS = 5000;

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  ...PRECACHE_ASSETS,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE && key !== ASSET_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request, event));
});

async function cachedShell(request) {
  try {
    const cache = await caches.open(SHELL_CACHE);
    return (
      (await cache.match(request, { ignoreVary: true })) ??
      (await cache.match(INDEX_URL, { ignoreVary: true }))
    );
  } catch {
    return undefined;
  }
}

async function networkFirst(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (!response.ok) return (await cachedShell(request)) ?? response;
    try {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(request, response.clone());
      await cache.put(INDEX_URL, response.clone());
    } catch {
      // A full or unavailable cache must not discard a successful network response.
    }
    return response;
  } catch {
    return (await cachedShell(request)) ?? Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirst(request, event) {
  try {
    const assets = await caches.open(ASSET_CACHE);
    const shell = await caches.open(SHELL_CACHE);
    const cached =
      (await assets.match(request, { ignoreVary: true })) ??
      (await shell.match(request, { ignoreVary: true }));
    if (cached) {
      event.waitUntil(refreshInBackground(request));
      return cached;
    }
  } catch {
    // Cache reads are optional while the network is available.
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        const cache = await caches.open(ASSET_CACHE);
        await cache.put(request, response.clone());
      } catch {
        // Keep serving the response even when caching fails.
      }
    }
    return response;
  } catch {
    return Response.error();
  }
}

async function refreshInBackground(request) {
  try {
    const response = await fetch(request);
    if (!response.ok) return;
    const cache = await caches.open(ASSET_CACHE);
    await cache.put(request, response.clone());
  } catch {
    // Background refresh is best effort, including when offline.
  }
}
