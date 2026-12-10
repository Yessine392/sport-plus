/* Service worker de FORGE : la page est prise sur le réseau (donc toujours à jour) avec repli sur le cache ;
   photos, animations, 3D et polices sont gardées dès leur première utilisation, pour s'entraîner hors ligne. */
const PAGE = 'forge-page-__BUILD__', ASSETS = 'forge-assets-v1';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('forge-') && k !== PAGE && k !== ASSETS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const isAsset = u => (u.origin === location.origin && /\/(img|gv|three|fig)\/|\.(wasm|png|jpg|webp|svg)$/.test(u.pathname))
  || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (isAsset(u)) {
    e.respondWith(caches.open(ASSETS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
  } else if (u.origin === location.origin && !u.pathname.includes('/api/')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(PAGE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : Response.error()))));
  }
});
