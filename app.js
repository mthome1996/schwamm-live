/* Schwamm Live – Web-App 1.2 (30.12.2026): gemeinsame Startseite für Android, iPhone und PC.
 * 1.2: Sprachnachrichten aufnehmen (Google sperrt das Mikrofon in Apps-Script-Seiten) und Pop-up-Benachrichtigungen.
 * 1.1: Aufforderung zum Installieren sofort beim ersten Start, auf Android und iPhone.
 * Ersetzt die Android-APK. Lädt Schwamm Live in einem Rahmen und übernimmt: angemeldet bleiben, Tastatur, Dateien, Links, Zurück-Taste.
 * Die Anmeldung wird nur mit Seiten von Google Apps Script ausgetauscht.
 */
(function () {
  'use strict';
  var VERSION = 'web-1.2', SESSION_KEY = 'schwamm_live_session', INSTALL_KEY = 'schwamm_live_install', NOTIFY_KEY = 'schwamm_live_notify';
  var URL_LIVE = 'https://script.google.com/macros/s/AKfycbxNXQD2M6kPbzK0u4_ZMK6Mj84iGq59mdsBVvMIsHPtkl7n3Yv6gBzx4tlfB2rthsKW3g/exec';
  var $ = function (id) { return document.getElementById(id); };
  var frame = $('frame'), box = $('box'), inner = null, innerOrigin = '', ready = false, timer = null, backTimer = null, action = null, prompt = null;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var phone = ios || /Android/i.test(navigator.userAgent);
  var installed = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function read(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function write(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function trusted(o) { return /^https:\/\/(script\.google\.com|[a-z0-9-]+\.googleusercontent\.com)$/i.test(String(o || '')); }
  function tell(m) { if (!inner || !trusted(innerOrigin)) return false; try { inner.postMessage(m, innerOrigin); return true; } catch (e) { return false; } }
  function show(id) { ['loading', 'offline'].forEach(function (x) { $(x).classList.toggle('hidden', x !== id); }); }
  function offline(t) { clearTimeout(timer); $('offlineText').textContent = t; show('offline'); }

  function load() {
    ready = false; inner = null; innerOrigin = ''; show('loading'); clearTimeout(timer);
    if (navigator.onLine === false) { offline('Bitte die Internetverbindung prüfen.'); return; }
    // replace: Neuladen erzeugt keinen zusätzlichen Schritt für die Zurück-Taste.
    var u = URL_LIVE + '?app=web&t=' + Date.now(); try { frame.contentWindow.location.replace(u); } catch (e) { frame.src = u; }
    timer = setTimeout(function () { if (!ready) offline('Schwamm Live antwortet nicht. Bitte erneut versuchen.'); }, 45000);
  }

  // Tastatur: Der Rahmen wird so hoch wie der sichtbare Bereich, damit sie keine Felder verdeckt (Android und iPhone).
  function fit() {
    var v = window.visualViewport; if (!v || v.scale > 1.05) return;
    var kb = window.innerHeight - v.height > 120;
    box.style.height = Math.round(v.height) + 'px'; box.style.top = Math.round(v.offsetTop) + 'px'; box.classList.toggle('kb', kb);
    if (window.scrollY) window.scrollTo(0, 0);
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); fit(); }

  function ask(title, name, yes, fn) { $('openTitle').textContent = title; $('openName').textContent = name; $('openYes').textContent = yes; action = fn; $('open').classList.remove('hidden'); }
  $('openNo').onclick = function () { action = null; $('open').classList.add('hidden'); };
  $('openYes').onclick = function () { var f = action; action = null; $('open').classList.add('hidden'); if (f) f(); };

  function saveFile(file) { var a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  function download(d) {
    var file;
    try {
      var bin = atob(String(d.base64 || '')), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      file = new File([arr], String(d.name || 'Download').replace(/[\\/:*?"<>|]/g, '_'), { type: String(d.mime || 'application/octet-stream') });
    } catch (e) { return; }
    // Teilen/Öffnen braucht auf dem Handy immer einen eigenen Fingertipp.
    if (phone && navigator.canShare && navigator.canShare({ files: [file] })) ask('Datei ist fertig', file.name, 'Öffnen oder teilen', function () { navigator.share({ files: [file], title: file.name }).catch(function (e) { if (e && e.name !== 'AbortError') saveFile(file); }); });
    else saveFile(file);
  }
  function openUrl(url) {
    url = String(url || ''); if (!/^(https?:|mailto:|tel:)/i.test(url)) return;
    if (/^(mailto|tel):/i.test(url)) { location.href = url; return; }
    var w = window.open(url, '_blank'); if (w) { try { w.opener = null; } catch (e) {} } else ask('Link öffnen', url, 'Öffnen', function () { window.open(url, '_blank', 'noopener'); });
  }

  window.addEventListener('message', function (ev) {
    var d = ev.data; if (!d || typeof d !== 'object') return;
    if (d.type === 'schwamm-live-ready') {
      if (!trusted(ev.origin)) return;
      inner = ev.source; innerOrigin = ev.origin; ready = true; clearTimeout(timer); show('none');
      tell({ type: 'schwamm-app', platform: phone ? (ios ? 'ios-web' : 'android-web') : 'pc-web', version: VERSION, secure: true, native: phone, token: read(SESSION_KEY) });
      takeChat();
      return;
    }
    if (ev.source !== inner || ev.origin !== innerOrigin) return;
    if (d.type === 'schwamm-session') write(SESSION_KEY, String(d.token || '').slice(0, 300));
    else if (d.type === 'schwamm-rec') record(d);
    else if (d.type === 'schwamm-push-key') { pushKey = String(d.key || ''); pushStart(false); }
    else if (d.type === 'schwamm-reload') load();
    else if (d.type === 'schwamm-download') download(d);
    else if (d.type === 'schwamm-open-url') openUrl(d.url);
    else if (d.type === 'schwamm-back-result') { clearTimeout(backTimer); if (d.handled) arm(); else history.back(); }
  });

  // Zurück-Taste (Android): erst in Schwamm Live zurück, dann die App verlassen.
  function arm() { try { history.pushState({ sl: 1 }, ''); } catch (e) {} }
  if (phone && !ios) { arm(); window.addEventListener('popstate', function () { if (!ready || !tell({ type: 'schwamm-back' })) return; clearTimeout(backTimer); backTimer = setTimeout(function () { arm(); }, 900); }); }

  // Installieren: sofort beim ersten Start im Handy-Browser. Android bietet einen echten Knopf, beim iPhone erlaubt Apple nur die Anleitung.
  // Nach „Im Browser weiter“ kommt der Hinweis nach drei Tagen wieder; in der installierten App nie.
  function installUi(mode) {
    $('installIos').classList.toggle('hidden', mode !== 'ios'); $('installMenu').classList.toggle('hidden', mode !== 'menu'); $('installNow').classList.toggle('hidden', mode !== 'button');
    $('installLater').classList.toggle('hidden', false); $('install').classList.toggle('hidden', !mode); $('shade').classList.toggle('hidden', !mode);
  }
  function offerInstall() {
    if (installed || !phone || Date.now() - (+read(INSTALL_KEY) || 0) < 2592e5) return;
    installUi(ios ? 'ios' : prompt ? 'button' : 'menu');
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; offerInstall(); });
  window.addEventListener('appinstalled', function () {
    prompt = null; write(INSTALL_KEY, String(Date.now())); installUi('button'); $('installNow').classList.add('hidden');
    $('installTitle').textContent = 'Schwamm Live ist installiert'; $('installText').textContent = 'Bitte ab jetzt über das neue Symbol auf dem Startbildschirm öffnen.';
  });
  $('installLater').onclick = function () { write(INSTALL_KEY, String(Date.now())); installUi(''); };
  $('installNow').onclick = function () { if (!prompt) return; var p = prompt; prompt = null; p.prompt(); p.userChoice.then(function (c) { if (c && c.outcome !== 'accepted') write(INSTALL_KEY, String(Date.now())); installUi(''); }).catch(function () { installUi(''); }); };
  // iPhone sofort; Android wartet kurz auf den Installieren-Knopf des Browsers, sonst die Anleitung.
  setTimeout(offerInstall, ios ? 400 : 4000);

  // ---- Sprachnachrichten: aufnehmen und als Datei an Schwamm Live übergeben (höchstens 3 Minuten) ----
  var rec = null;
  function recMime() { var l = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']; for (var i = 0; i < l.length; i++) if (MediaRecorder.isTypeSupported(l[i])) return l[i]; return ''; }
  function recFree(r) { clearTimeout(r.limit); if (r.stream) r.stream.getTracks().forEach(function (t) { t.stop(); }); if (rec === r) rec = null; }
  function record(d) {
    var r = rec;
    if (d.cmd === 'start') {
      if (r) { r.drop = true; try { r.mr && r.mr.state !== 'inactive' ? r.mr.stop() : recFree(r); } catch (e) { recFree(r); } }
      r = rec = { chunks: [], at: 0 };
      if (!navigator.mediaDevices || !window.MediaRecorder) { rec = null; tell({ type: 'schwamm-rec', state: 'error', reason: 'missing' }); return; }
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
        r.stream = s; if (rec !== r || r.drop) { recFree(r); return; }
        var m = recMime(), mr = r.mr = new MediaRecorder(s, m ? { mimeType: m, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 });
        mr.ondataavailable = function (e) { if (e.data && e.data.size) r.chunks.push(e.data); };
        mr.onstop = function () {
          var ms = Date.now() - r.at; recFree(r); if (r.drop) return;
          var b = new Blob(r.chunks, { type: mr.mimeType || m }), f = new FileReader();
          f.onload = function () { tell({ type: 'schwamm-rec', state: 'data', mime: b.type, ms: ms, auto: !!r.auto, base64: String(f.result).split(',')[1] || '' }); };
          f.onerror = function () { tell({ type: 'schwamm-rec', state: 'error', reason: 'read' }); }; f.readAsDataURL(b);
        };
        mr.start(1000); r.at = Date.now(); r.limit = setTimeout(function () { r.auto = true; try { mr.stop(); } catch (e) {} }, 180000);
        tell({ type: 'schwamm-rec', state: 'on' });
      }).catch(function (e) { recFree(r); if (!r.drop) tell({ type: 'schwamm-rec', state: 'error', reason: e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'blocked' : 'missing' }); });
    } else if (r) {
      if (d.cmd === 'cancel') r.drop = true;
      if (r.mr && r.mr.state !== 'inactive') r.mr.stop(); else if (r.drop) { if (r.stream) recFree(r); else rec = null; }
    }
  }

  // ---- Pop-up-Benachrichtigungen: nur in der installierten App bzw. am PC, erst nach eigenem Fingertipp ----
  var pushKey = '';
  function b64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var b = atob(s + '='.repeat((4 - s.length % 4) % 4)), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function same(buf, a) { if (!buf) return true; var x = new Uint8Array(buf); return x.length === a.length && x.every(function (v, i) { return v === a[i]; }); }
  function subscribe() {
    var key = b64(pushKey);
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s && !same(s.options && s.options.applicationServerKey, key) ? s.unsubscribe().then(function () { return null; }) : s; })
        .then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); });
    }).then(function (s) { var k = s.toJSON(), c = function (x) { return String(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }; tell({ type: 'schwamm-push', device: 'web:' + JSON.stringify({ e: k.endpoint, p: c(k.keys.p256dh), a: c(k.keys.auth) }) }); });
  }
  function notifyUi(on) { $('notify').classList.toggle('hidden', !on); $('shade').classList.toggle('hidden', !on); }
  function pushStart() {
    if (!pushKey || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    if (Notification.permission === 'granted') { subscribe().catch(function () {}); return; }
    if (Notification.permission !== 'default' || !phone || !installed || Date.now() - (+read(NOTIFY_KEY) || 0) < 2592e5) return;
    notifyUi(true);
  }
  $('notifyLater').onclick = function () { write(NOTIFY_KEY, String(Date.now())); notifyUi(false); };
  $('notifyNow').onclick = function () {
    var ask; try { ask = Notification.requestPermission(); } catch (e) { ask = Promise.reject(e); }
    Promise.resolve(ask).then(function (p) { notifyUi(false); if (p === 'granted') return subscribe(); write(NOTIFY_KEY, String(Date.now())); })
      .catch(function () { notifyUi(false); ask2('Benachrichtigungen konnten nicht eingeschaltet werden', 'Bitte später noch einmal versuchen.'); });
  };
  function ask2(title, text) { ask(title, text, 'OK', function () {}); }
  // Tipp auf eine Benachrichtigung öffnet den passenden Chat (auch wenn die App erst startet).
  function openChat(k) { if (k && ready) tell({ type: 'schwamm-open-chat', chat: String(k) }); }
  function takeChat() { if (!window.caches) return; caches.open('schwamm-live-chat').then(function (c) { return c.match('offen').then(function (r) { if (!r) return; return r.text().then(function (k) { c.delete('offen'); setTimeout(function () { openChat(k); }, 300); }); }); }).catch(function () {}); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'open-chat' && ready) takeChat(); });

  $('retry').onclick = load;
  window.addEventListener('online', function () { if (!ready) load(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  load();
})();
