/* Schwamm Live – Web-App 1.0: hält nur die Startseite bereit, damit sie sofort öffnet und offline einen Hinweis zeigt.
 * Schwamm Live selbst (script.google.com) wird nie zwischengespeichert. Neuer Stand: Versionsnummer in CACHE erhöhen. */
const CACHE = 'schwamm-live-web-1.0';
const FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'logo.png', 'icon-192.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('schwamm-live-web-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  // Zuerst das Netz, damit Änderungen sofort ankommen; ohne Netz der letzte Stand.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
