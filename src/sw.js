/* Service worker de FORGE.
   Page : réseau d'abord (toujours à jour), cache si le réseau manque ou tarde plus de 3 s.
   Visuels, 3D, polices : gardés dès la première utilisation (ou tous d'un coup depuis les réglages).
   Rappels : vérifiés par la synchro périodique (Android, appli installée) ; programme lu dans le cache. */
const PAGE = 'forge-page-__BUILD__', ASSETS = 'forge-assets-v1', REM = 'forge-rem', B3D = '__B3D__';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', B3D];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(Promise.all([
    caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('forge-page-') && k !== PAGE).map(k => caches.delete(k)))),
    caches.open(ASSETS).then(c => c.keys().then(rs => Promise.all(rs.filter(r => /\/b3d\.[^/]+\.js$/.test(r.url) && !r.url.endsWith('/' + B3D)).map(r => c.delete(r))))),
    self.registration.navigationPreload ? self.registration.navigationPreload.enable().catch(() => {}) : 0,
  ]).then(() => self.clients.claim()));
});

const isAsset = u => (u.origin === location.origin && /\/(img|gv|three|fig)\/|\/b3d\.[^/]+\.js$|\.(wasm|png|jpg|jpeg|webp|svg)$/.test(u.pathname))
  || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
const keep = (c, req, res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; };
const timeout = (p, ms) => new Promise((ok, ko) => { setTimeout(() => ko(new Error('lent')), ms); p.then(ok, ko); });

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (isAsset(u)) {
    e.respondWith(caches.open(ASSETS).then(c => c.match(req, { ignoreSearch: u.origin === location.origin }).then(hit => {
      const net = fetch(req).then(res => keep(c, req, res));
      if (hit && /\.wasm$/.test(u.pathname)) net.catch(() => {});   // mannequin : resservi tout de suite, rafraîchi derrière
      return hit || net;
    })));
  } else if (u.origin === location.origin) {
    const nav = req.mode === 'navigate';
    const net = Promise.resolve(nav && e.preloadResponse).then(pre => pre || fetch(req)).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(PAGE).then(c => c.put(nav ? './' : req, copy)); }
      return res;
    });
    const cached = () => caches.match(nav ? './' : req).then(hit => hit || (nav ? caches.match('./') : null));
    e.respondWith(timeout(net, nav ? 3000 : 8000).catch(() => cached().then(hit => hit || net)).catch(() => Response.error()));
  }
});

/* ── Rappels ── */
const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
async function remCheck(force) {
  const c = await caches.open(REM), r = await c.match('rem.json'); if (!r) return;
  const st = await r.json(), now = new Date(), today = dayKey(now);
  const rem = st.rem; if (!rem || !rem.on) return;
  const [h, m] = rem.t.split(':').map(Number), at = new Date(now); at.setHours(h, m, 0, 0);
  const due = rem.days.includes((now.getDay() + 6) % 7) && now >= at && now - at < 6 * 36e5
    && (!st.last || dayKey(st.last) !== today) && st.notified !== today;
  if (!due && !force) return;
  await self.registration.showNotification("C'est l'heure de ta séance", {
    body: st.body || 'Ta séance du jour est prête dans FORGE.', icon: 'icon-192.png', badge: 'icon-192.png',
    tag: 'forge-rappel', lang: 'fr', data: { url: './' },
  });
  st.notified = today; await c.put('rem.json', new Response(JSON.stringify(st)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'forge-rappel') e.waitUntil(remCheck()); });
self.addEventListener('message', e => { if (e.data === 'forge-rappel') e.waitUntil(remCheck()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => new URL(x.url).origin === location.origin);
    return w ? w.focus() : self.clients.openWindow(e.notification.data && e.notification.data.url || './');
  }));
});
