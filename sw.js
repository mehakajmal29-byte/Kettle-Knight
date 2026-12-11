/* Kettle Knight - offline support (service worker).
   Keeps a copy of the game on the player's device so the installed app opens without internet.
   VERSION and FILES are filled in automatically by tools/build-web.mjs - run it after changing the game,
   then upload the new files. Players get the new version the next time they open the game. */
var VERSION = 'kk-80f0fe31e4';
var FILES = [
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/audio.js",
  "js/config.js",
  "js/game.js",
  "js/input.js",
  "js/main.js",
  "js/pwa.js",
  "js/render.js",
  "js/sprites.js",
  "js/storage.js",
  "js/ui.js",
  "js/utils.js",
  "assets/fonts/fredoka-latin-500-normal.woff2",
  "assets/fonts/fredoka-latin-600-normal.woff2",
  "assets/fonts/fredoka-latin-700-normal.woff2",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-256.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-192.png",
  "assets/icons/icon-maskable-512.png"
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (cache) {
    return cache.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('kk-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  url.search = ''; url.hash = '';
  e.respondWith(caches.open(VERSION).then(function (cache) {
    // The game's address (the folder itself) is the saved index.html.
    var key = req.mode === 'navigate' && url.href === self.registration.scope ? 'index.html' : req;
    return cache.match(key, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic' && req.mode !== 'navigate') cache.put(req, res.clone());
        return res;
      });
    });
  }));
});
