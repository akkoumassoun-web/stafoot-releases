// StaFoot (SF-74) : garde une copie des fichiers de l'application, pour
// l'ouvrir sans Internet. En ligne, la version du site passe toujours
// d'abord. Les données du club n'y passent jamais.
const CACHE = 'stafoot-1';

// La toute première ouverture charge ses fichiers avant que cette copie
// soit active : on les reprend ici.
const FILES = ['./', 'index.html', 'manifest.json', 'flutter_bootstrap.js', 'main.dart.js',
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
