/* Schwamm Live – Web-App 1.2: hält nur die Startseite bereit, damit sie sofort öffnet und offline einen Hinweis zeigt.
 * Schwamm Live selbst (script.google.com) wird nie zwischengespeichert. Neuer Stand: Versionsnummer in CACHE erhöhen. */
const CACHE = 'schwamm-live-web-1.2';
const FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'logo.png', 'icon-192.png', 'apple-touch-icon.png', 'badge.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('schwamm-live-web-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  // Zuerst das Netz, damit Änderungen sofort ankommen; ohne Netz der letzte Stand.
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? {} : { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});

// ---- Pop-up-Benachrichtigungen: Der Inhalt ist nur der Absender, nie der Nachrichtentext. ----
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && !/Chrome|Firefox/.test(navigator.userAgent);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    // Schwamm Live ist gerade offen: Dort klingelt der Chat selbst. Apple verlangt immer eine sichtbare Meldung.
    if (!apple && l.some(c => c.visibilityState === 'visible' && c.focused)) return;
    return self.registration.showNotification(String(d.t || 'Schwamm Live'), { body: String(d.b || 'Neue Nachricht'), tag: String(d.c || 'chat'), renotify: true, icon: 'icon-192.png', badge: 'badge.png', lang: 'de', data: { chat: String(d.c || '') } });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const chat = e.notification.data && e.notification.data.chat || '';
  e.waitUntil(caches.open('schwamm-live-chat').then(c => chat ? c.put('offen', new Response(chat)) : null).then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).then(l => {
    const c = l[0]; if (!c) return self.clients.openWindow('./'); c.postMessage({ type: 'open-chat' }); return c.focus();
  }));
});
