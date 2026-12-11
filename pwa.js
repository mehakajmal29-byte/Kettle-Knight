/* Kettle Knight - "install as an app" on phones and computers, plus offline play.
   Only active on the real website (for example GitHub Pages). It stays switched off inside
   itch.io's game frame, in the desktop app, and when the game is already installed. */
(function () {
  'use strict';
  var KK = window.KK;
  function $(id) { return document.getElementById(id); }

  var inFrame = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var website = /^https?:$/.test(location.protocol) && !inFrame && !window.kkDesktop;
  var installed = (function () {
    try {
      if (window.navigator.standalone === true) return true; // iPhone / iPad home screen app
      return ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) { return window.matchMedia('(display-mode: ' + m + ')').matches; });
    } catch (e) { return false; }
  })();
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var offer = website && !installed;
  var prompt = null; // the browser's own install dialog (Chrome, Edge, Samsung Internet)

  // Offline copy of the game: lets the installed app open without internet.
  if (website && 'serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      var returning = !!navigator.serviceWorker.controller; // already has a saved copy
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        // returning players: look for a newer version; it is used from the next launch
        if (returning && reg && reg.update) setTimeout(function () { reg.update().catch(function () { /* offline: keep the saved copy */ }); }, 4000);
      }).catch(function () { /* still playable online */ });
    });
  }

  function refresh() {
    var b = $('btn-install');
    if (b) b.classList.toggle('hidden', !(offer && (prompt || isIOS || isAndroid)));
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); // show our own button instead of a bar popping up over the game
    prompt = e;
    refresh();
  });
  window.addEventListener('appinstalled', function () {
    prompt = null; offer = false; refresh();
    if (KK.UI) KK.UI.toast('Installed!', 'Open Kettle Knight from your home screen or apps list');
  });

  function showSteps() {
    $('inst-ios').classList.toggle('hidden', !isIOS);
    $('inst-android').classList.toggle('hidden', isIOS);
    KK.UI.show('scr-install', true);
  }

  function install() {
    if (!prompt) { showSteps(); return; }
    var p = prompt;
    prompt = null;
    try {
      p.prompt();
      Promise.resolve(p.userChoice).then(function (r) {
        if (r && r.outcome === 'accepted') offer = false;
        refresh();
      }).catch(refresh);
    } catch (e) { showSteps(); }
  }

  function init() {
    var b = $('btn-install');
    if (b) b.addEventListener('click', function () { KK.Audio.unlock(); KK.Audio.play('click'); install(); });
    // iPhones cannot switch a web page to full screen; the installed app is already full screen.
    if (!document.fullscreenEnabled || (installed && (isIOS || isAndroid))) { var row = $('row-full'); if (row) row.classList.add('hidden'); }
    refresh();
  }

  KK.PWA = { website: website, installed: installed, isIOS: isIOS, isAndroid: isAndroid, install: install, hasPrompt: function () { return !!prompt; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
