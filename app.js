/* Schwamm Live – Web-App 1.0 (30.12.2026): gemeinsame Startseite für Android, iPhone und PC.
 * Ersetzt die Android-APK. Lädt Schwamm Live in einem Rahmen und übernimmt: angemeldet bleiben, Tastatur, Dateien, Links, Zurück-Taste.
 * Die Anmeldung wird nur mit Seiten von Google Apps Script ausgetauscht.
 */
(function () {
  'use strict';
  var VERSION = 'web-1.0', SESSION_KEY = 'schwamm_live_session', INSTALL_KEY = 'schwamm_live_install';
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
      setTimeout(offerInstall, 1500); return;
    }
    if (ev.source !== inner || ev.origin !== innerOrigin) return;
    if (d.type === 'schwamm-session') write(SESSION_KEY, String(d.token || '').slice(0, 300));
    else if (d.type === 'schwamm-reload') load();
    else if (d.type === 'schwamm-download') download(d);
    else if (d.type === 'schwamm-open-url') openUrl(d.url);
    else if (d.type === 'schwamm-back-result') { clearTimeout(backTimer); if (d.handled) arm(); else history.back(); }
  });

  // Zurück-Taste (Android): erst in Schwamm Live zurück, dann die App verlassen.
  function arm() { try { history.pushState({ sl: 1 }, ''); } catch (e) {} }
  if (phone && !ios) { arm(); window.addEventListener('popstate', function () { if (!ready || !tell({ type: 'schwamm-back' })) return; clearTimeout(backTimer); backTimer = setTimeout(function () { arm(); }, 900); }); }

  // Hinweis zum Ablegen auf dem Startbildschirm: nur im Handy-Browser, nach „Später“ zwei Wochen Ruhe.
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; if (ready) offerInstall(); });
  window.addEventListener('appinstalled', function () { $('install').classList.add('hidden'); prompt = null; });
  function offerInstall() {
    if (installed || !phone || (!ios && !prompt) || Date.now() - (+read(INSTALL_KEY) || 0) < 12096e5) return;
    $('installIos').classList.toggle('hidden', !ios); $('installNow').classList.toggle('hidden', ios); $('install').classList.remove('hidden');
  }
  $('installLater').onclick = function () { write(INSTALL_KEY, String(Date.now())); $('install').classList.add('hidden'); };
  $('installNow').onclick = function () { $('install').classList.add('hidden'); if (prompt) { prompt.prompt(); prompt = null; } };

  $('retry').onclick = load;
  window.addEventListener('online', function () { if (!ready) load(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  load();
})();
