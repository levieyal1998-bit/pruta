// Network first, so updates arrive at once; the cache only opens the app without a connection.
const NAME = 'pruta-v3'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(NAME)
    try {
      const r = await fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' })
      if (r.ok) cache.put(e.request, r.clone())
      return r
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' && await cache.match('./'))
      if (hit) return hit
      throw err
    }
  })())
})
