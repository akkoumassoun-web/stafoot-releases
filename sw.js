// StaFoot (SF-74) : garde une copie des fichiers de l'application, pour
// l'ouvrir sans Internet. En ligne, la version du site passe toujours
// d'abord. Les données du club n'y passent jamais.
const CACHE = 'stafoot-1';

// La toute première ouverture charge ses fichiers avant que cette copie
// soit active : on les reprend ici.
const FILES = ['./', 'index.html', 'manifest.json', 'flutter_bootstrap.js', 'push.js', 'main.dart.js',
  'assets/AssetManifest.bin.json', 'assets/FontManifest.json', 'icons/Icon-192.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' }))))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((all) => Promise.all(all.filter((k) => k.startsWith('stafoot-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // « no-cache » : demande toujours au site s'il y a plus récent (sans
      // retélécharger un fichier inchangé). Sinon, le navigateur garderait
      // une ancienne version de StaFoot.
      const res = await fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' });
      if (res.ok && res.status === 200) {
        // Une seule copie par fichier, sans le numéro de version (« ?v= »).
        e.waitUntil(cache.put(url.origin + url.pathname, res.clone()));
      }
      return res;
    } catch (err) {
      const kept = await cache.match(e.request, { ignoreSearch: true }) ||
        (e.request.mode === 'navigate' ? await cache.match('./') : undefined);
      if (kept) return kept;
      throw err;
    }
  })());
});

// Notifications (SF-76) : le serveur envoie { t: titre, b: texte, n: id }.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { b: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.t || 'StaFoot', {
    body: d.b || 'Du nouveau dans StaFoot.',
    tag: d.n || undefined,
    // Fin de la 1re mi-temps : sans son (SF-82).
    silent: /^m-.*-half$/.test(d.n || ''),
    icon: 'icons/Icon-192.png',
    badge: 'icons/Icon-192.png',
    data: { n: d.n || null, t: d.t || 'StaFoot', b: d.b || '' },
  }));
});

// Notification touchée : StaFoot revient devant (ou s'ouvre) et l'affiche.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) {
        c.postMessage({ stafoot: 'notice', ...data });
        return c.focus();
      }
    }
    // StaFoot fermé : la notification attend ici que l'application la lise
    // (jamais dans l'adresse de la page).
    const box = await caches.open('tap-stafoot');
    await box.put('tap', new Response(JSON.stringify(data)));
    return self.clients.openWindow(self.registration.scope);
  })());
});
