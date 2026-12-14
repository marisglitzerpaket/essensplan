/* Offline-Speicher: Im Laden funktioniert die App auch ohne Empfang. */
var CACHE = 'essensplan-v1';
var FILES = ['./', 'index.html', 'app.css', 'app.js', 'tiere.js', 'config.js', 'rezepte.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'no-cache' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('essensplan-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function store(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copy); }); }
  return res;
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    // Neueste Version, aber bei schlechtem Empfang nach 2,5 Sekunden die gespeicherte
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req.url, { cache: 'no-cache' }).then(function (r) { return store(req, r); });
      if (!hit) return net;
      var slow = new Promise(function (res) { setTimeout(function () { res(hit); }, 2500); });
      return Promise.race([net.then(function (r) { return r.ok ? r : hit; }, function () { return hit; }), slow]);
    }));
  } else if (/(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(url.hostname)) {
    // Schriften und Bibliothek ändern sich nicht: zuerst aus dem Speicher
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req).then(function (r) { return store(req, r); }); }));
  }
});
