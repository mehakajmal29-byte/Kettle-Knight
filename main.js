/* Kettle Knight - main controller: start-up, game loop, events and screen flow. */
(function () {
  'use strict';
  var KK = window.KK, U = KK.U, C = KK.CFG;
  var Store = KK.Store, Audio = KK.Audio, R = KK.Render, UI = KK.UI, Input = KK.Input, SPR = KK.SPR;
  function $(id) { return document.getElementById(id); }

  var App = { mode: 'loading', game: null, time: 0, last: 0, achT: 0, recorded: false, seen: {}, navT: 0 };
  KK.App = App;

  function selChar() { var id = Store.data.chars.selected; return KK.CHARACTERS.filter(function (c) { return c.id === id; })[0] || KK.CHARACTERS[0]; }
  function selStage() { var id = Store.data.stage; var st = KK.STAGES.filter(function (s) { return s.id === id; })[0] || KK.STAGES[0]; return Store.stageUnlocked(st) ? st : KK.STAGES[0]; }
  function isFull() { return !!document.fullscreenElement; }
  function toggleFull() {
    try {
      if (isFull()) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(function () {});
    } catch (e) { /* not supported */ }
  }

  function applySettings() {
    var s = Store.data.settings;
    Audio.setMusic(s.music); Audio.setSfx(s.sfx);
    R.shakeOn = s.shake; R.numbers = s.numbers;
    if (R.quality !== s.quality) { R.quality = s.quality; if (R.canvas) R.resize(); }
  }

  /* ---------- achievements & unlocks ---------- */

  function unlock(id) {
    var d = Store.data;
    if (d.achievements[id]) return;
    var a = KK.ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    d.achievements[id] = true; d.coins += a.reward; Store.save();
    UI.toast('Goal complete: ' + a.name, '+' + a.reward + ' coins');
    Audio.play('achievement');
  }
  function unlockChar(id) {
    var d = Store.data;
    if (d.chars.owned.indexOf(id) >= 0) return;
    d.chars.owned.push(id); Store.save();
    var ch = KK.CHARACTERS.filter(function (c) { return c.id === id; })[0];
    UI.toast('New hero unlocked: ' + ch.name, ch.bonus);
    Audio.play('achievement');
  }
  function checkLive(g) {
    if (g.time >= 300) unlock('m5');
    if (g.time >= 600) unlock('m10');
    if (g.time >= 480) unlockChar('samovar');
    if (g.kills >= 1000) unlock('k1000');
    if (g.level >= 30) unlock('lv30');
    if (g.stats.evolved > 0) unlock('evo');
    if (g.stage.id === 'bazaar' && g.time >= 600) unlock('bazaar');
  }

  /* ---------- game events ---------- */

  var KILL_COL = { mosquito: '#b8a6c4', beetle: '#47a097', locust: '#9cc63c', moth: '#d8c39a', wasp: '#ffcc33', stink: '#c8e04a', baron: '#8c5ad8', warden: '#ffb300', queen: '#d9f36a' };

  function onEvent(type, d) {
    var g = App.game;
    if (!g) return;
    var pl = g.player;
    switch (type) {
      case 'hit':
        if (d.amount >= 40 || Math.random() < 0.45) R.number(d.x, d.y, d.amount, d.amount >= 40 ? '#ffd166' : '#ffffff', d.amount >= 40 ? 19 : 14);
        Audio.play('hit');
        break;
      case 'kill':
        R.burst(d.x, d.y, KILL_COL[d.type] || '#fff', d.enemy.boss ? 50 : d.enemy.elite ? 22 : 7, d.enemy.boss ? 520 : 200, d.enemy.boss ? 8 : 4, 0.5);
        if (d.enemy.boss || d.enemy.elite) { R.ring(d.x, d.y, d.enemy.boss ? 260 : 120, '#ffd166', 0.6, 10); R.doShake(d.enemy.boss ? 16 : 6); }
        Audio.play('kill');
        break;
      case 'gem': Audio.play('gem', d.kind); break;
      case 'coin': Audio.play('coin'); break;
      case 'heal': R.label(pl.x, pl.y - 36, '+' + d.amount, '#6be36b', 22); Audio.play('heal'); break;
      case 'magnet': Audio.play('magnet'); R.doFlash(0.3, '150,255,180'); break;
      case 'shoot': Audio.play(d.weapon === 'sugar' ? 'shoot' : d.weapon); break;
      case 'zap': R.bolt(d.pts, d.evo); Audio.play('zap'); break;
      case 'steam': Audio.play('steam'); break;
      case 'blast': R.ring(d.x, d.y, d.r, '#ffb27a', 0.5, 16); R.doShake(8); Audio.play('blast'); break;
      case 'hurt': R.doShake(5); R.number(pl.x, pl.y - 30, d.amount, '#ff5577', 18); Audio.play('hurt'); break;
      case 'levelup': openLevel(d); break;
      case 'upgrade': Audio.play('choose'); break;
      case 'chest': Audio.play('chest'); App.mode = 'chest'; setTimeout(function () { if (App.mode === 'chest') UI.showChest(g, d); }, 120); break;
      case 'evolve': Audio.play('evolve'); R.doFlash(0.6, '255,209,102'); break;
      case 'boss':
        UI.banner(d.name, 'has entered the garden!'); Audio.play('boss'); Audio.setBossMusic(true); R.doShake(10);
        break;
      case 'bossDown':
        UI.banner(d.name + ' defeated!', 'Grab the treasure chest'); Audio.play('bossDown'); Audio.setBossMusic(false); R.doFlash(0.7, '255,209,102');
        break;
      case 'elite':
        if (!App.seen.elite) { App.seen.elite = true; UI.banner('A Stink Bug appears!', 'Defeat it for a treasure chest'); }
        break;
      case 'rush':
        Audio.play('rush');
        if (!App.seen.rush) { App.seen.rush = true; UI.banner('Locust swarm!', 'Step out of the way'); }
        break;
      case 'telegraph': Audio.play('telegraph'); break;
      case 'summon': R.ring(d.x, d.y, 200, '#d9f36a', 0.6, 12); break;
      case 'victory':
        Audio.play('victory'); unlock('win'); unlockChar('kulhad');
        App.mode = 'victory';
        setTimeout(function () { if (App.mode === 'victory') UI.show('scr-victory'); }, 1400);
        break;
      case 'gameover':
        Audio.play('gameover'); R.doShake(14); R.doFlash(0.6, '255,40,70');
        App.mode = 'over';
        setTimeout(function () { if (App.mode === 'over' && App.game === g) finishRun(); }, 1300);
        break;
      case 'revive':
        Audio.play('revive'); R.doFlash(0.8, '255,255,255'); R.ring(pl.x, pl.y, 260, '#ffffff', 0.6, 14);
        R.label(pl.x, pl.y - 50, 'SPARE KETTLE!', '#ffd166', 30, 1.6);
        break;
    }
  }

  /* ---------- runs ---------- */

  function startRun() {
    Audio.unlock(); Audio.startMusic(); Audio.setBossMusic(false);
    R.clearFx();
    var g = null;
    g = new KK.Game({ char: selChar(), stage: selStage(), perm: Store.data.perm, listener: function (t, d) { if (App.game === g) onEvent(t, d); } });
    App.game = g; App.recorded = false; App.seen = {}; App.achT = 0; App.drawnOnce = false;
    UI.hide();
    $('btn-pause').classList.remove('hidden');
    App.mode = 'play';
    App.last = 0;
    if (!Store.data.seenHelp) {
      Store.data.seenHelp = true; Store.save();
      UI.banner('Survive!', 'Move with WASD, the arrows, a gamepad or by dragging');
    }
  }

  function finishRun() {
    var g = App.game;
    if (!g || App.recorded) return;
    App.recorded = true;
    var sum = g.summary();
    checkLive(g);
    unlock('first');
    var info = Store.recordRun(sum);
    $('btn-pause').classList.add('hidden');
    App.mode = 'results';
    UI.showResults(sum, info);
  }

  function goMenu() {
    App.mode = 'menu'; App.game = null;
    $('btn-pause').classList.add('hidden');
    Audio.setBossMusic(false);
    UI.buildMenu(Store, pickChar, pickStage);
    UI.show('scr-menu');
  }

  function pause() {
    if (App.mode !== 'play') return;
    App.mode = 'pause';
    UI.buildPauseInfo(App.game);
    UI.show('scr-pause');
    Audio.duck(true);
  }
  function resume() {
    if (App.mode !== 'pause') return;
    App.mode = 'play'; App.last = 0;
    UI.hide(); Audio.duck(false);
  }

  function openLevel(d) {
    var g = App.game;
    App.mode = 'level';
    if (!d.reroll) Audio.play('levelup');
    R.doFlash(0.2, '107,227,160');
    UI.showLevel(g, d, function (opt) {
      if (App.mode !== 'level') return;
      g.choose(opt);
      if (g.state === 'play') { App.mode = 'play'; App.last = 0; UI.hide(); }
    }, g.rerolls);
  }

  /* ---------- menu actions ---------- */

  function pickChar(ch) {
    Audio.unlock(); Audio.play('click');
    var d = Store.data;
    if (Store.charUnlocked(ch)) { d.chars.selected = ch.id; Store.save(); UI.buildMenu(Store, pickChar, pickStage); return; }
    if (ch.unlock && ch.unlock.coins) {
      if (d.coins >= ch.unlock.coins) {
        UI.confirm('Unlock ' + ch.name + '?', 'Spend ' + ch.unlock.coins + ' coins to unlock this hero.', 'Unlock', function () {
          d.coins -= ch.unlock.coins; d.chars.owned.push(ch.id); d.chars.selected = ch.id; Store.save();
          Audio.play('buy'); goMenu();
        });
      } else { Audio.play('deny'); UI.toast('Not enough coins', 'You need ' + (ch.unlock.coins - d.coins) + ' more'); }
    } else { Audio.play('deny'); UI.toast(ch.name + ' is locked', ch.unlock.survive ? 'Survive ' + ch.unlock.survive + ' minutes in one run' : 'Defeat the Locust Queen'); }
  }
  function pickStage(st, open) {
    Audio.unlock(); Audio.play(open ? 'click' : 'deny');
    if (!open) { UI.toast(st.name + ' is locked', 'Defeat the Locust Queen to unlock it'); return; }
    Store.data.stage = st.id; Store.save(); UI.buildMenu(Store, pickChar, pickStage);
  }
  function buy(it) {
    var d = Store.data, lvl = d.perm[it.id] || 0;
    if (lvl >= it.costs.length) return;
    var cost = it.costs[lvl];
    if (d.coins < cost) { Audio.play('deny'); UI.toast('Not enough coins', 'You need ' + (cost - d.coins) + ' more'); return; }
    d.coins -= cost; d.perm[it.id] = lvl + 1; Store.save(); Audio.play('buy');
    UI.buildShop(Store, buy);
  }

  /* ---------- wiring ---------- */

  function on(id, fn) { $(id).addEventListener('click', function (e) { Audio.unlock(); Audio.play('click'); fn(e); }); }

  function bind() {
    on('btn-play', startRun);
    on('btn-shop', function () { UI.buildShop(Store, buy); UI.show('scr-shop', true); });
    on('btn-goals', function () { UI.buildGoals(Store); UI.show('scr-goals', true); });
    on('btn-help', function () { UI.show('scr-help', true); });
    on('btn-settings', function () { UI.refreshSettings(Store.data.settings, isFull()); UI.show('scr-settings', true); });
    on('btn-exit', function () { if (window.kkDesktop) window.kkDesktop.quit(); });
    var backs = document.querySelectorAll('[data-back]');
    for (var i = 0; i < backs.length; i++) backs[i].addEventListener('click', function () { Audio.play('click'); UI.back(); if (App.mode === 'menu' && !UI.current) goMenu(); });

    on('btn-pause', pause);
    on('btn-resume', resume);
    on('btn-pause-help', function () { UI.show('scr-help', true); });
    on('btn-pause-settings', function () { UI.refreshSettings(Store.data.settings, isFull()); UI.show('scr-settings', true); });
    on('btn-giveup', function () { UI.confirm('End this run?', 'You keep the coins you collected.', 'End run', function () { Audio.duck(false); finishRun(); }); });
    on('btn-yes', function () { var f = UI._yes; UI._yes = null; if (f) f(); });
    on('btn-no', function () { UI.back(); });

    on('btn-reroll', function () { var g = App.game; if (g) g.reroll(); });
    on('btn-chest-ok', function () { var g = App.game; if (g) { g.closeChest(); App.mode = g.state === 'levelup' ? 'level' : 'play'; App.last = 0; if (App.mode === 'play') UI.hide(); } });
    on('btn-endless', function () { var g = App.game; if (g) { g.continueEndless(); App.mode = 'play'; App.last = 0; UI.hide(); UI.banner('Endless mode', 'How long can you last?'); } });
    on('btn-finish', finishRun);
    on('btn-again', startRun);
    on('btn-menu', goMenu);

    function toggle(id, fn) { on(id, function () { fn(Store.data.settings); Store.save(); applySettings(); UI.refreshSettings(Store.data.settings, isFull()); }); }
    toggle('set-music', function (s) { s.music = !s.music; if (s.music) Audio.startMusic(); });
    toggle('set-sfx', function (s) { s.sfx = !s.sfx; });
    toggle('set-shake', function (s) { s.shake = !s.shake; });
    toggle('set-numbers', function (s) { s.numbers = !s.numbers; });
    toggle('set-quality', function (s) { s.quality = s.quality === 'high' ? 'low' : 'high'; });
    on('set-full', function () { toggleFull(); setTimeout(function () { UI.refreshSettings(Store.data.settings, isFull()); }, 300); });
    on('btn-reset', function () {
      UI.confirm('Reset all progress?', 'Coins, upgrades, heroes, goals and records will be erased. This cannot be undone.', 'Erase everything', function () { Store.reset(); applySettings(); goMenu(); UI.toast('Progress reset', ''); });
    });

    Input.onPause = function () {
      if (App.mode === 'play') pause();
      else if (App.mode === 'pause' && UI.current === 'scr-pause') resume();
      else if (UI.history.length) UI.back();
    };
    Input.onConfirm = function () { var a = document.activeElement; if (a && a.click && a !== document.body) a.click(); };

    window.addEventListener('keydown', function (e) {
      Audio.unlock();
      if (e.key === 'F11') { e.preventDefault(); toggleFull(); }
      if (App.mode === 'level' && ['1', '2', '3'].indexOf(e.key) >= 0) {
        var cards = document.querySelectorAll('#lv-cards .card');
        var c = cards[+e.key - 1]; if (c) c.click();
      }
      if (App.mode === 'chest' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('btn-chest-ok').click(); }
    });
    document.addEventListener('pointerdown', function () { Audio.unlock(); if (Store.data.settings.music) Audio.startMusic(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { pause(); Audio.suspend(); } else Audio.resume(); });
    window.addEventListener('blur', function () { pause(); });
    window.addEventListener('resize', function () { R.resize(); });
  }

  // Gamepad: move the highlighted button with the stick or d-pad.
  function padNav(dt) {
    var pad = Input.pad();
    if (!pad || App.mode === 'play' || !UI.current) return;
    App.navT -= dt;
    var ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    var up = ay < -0.5 || (pad.buttons[12] && pad.buttons[12].pressed) || ax < -0.5 || (pad.buttons[14] && pad.buttons[14].pressed);
    var down = ay > 0.5 || (pad.buttons[13] && pad.buttons[13].pressed) || ax > 0.5 || (pad.buttons[15] && pad.buttons[15].pressed);
    if (!up && !down) { App.navT = 0; return; }
    if (App.navT > 0) return;
    App.navT = 0.22;
    var items = Array.prototype.slice.call($(UI.current).querySelectorAll('button:not(.hidden)')).filter(function (b) { return b.offsetParent !== null; });
    if (!items.length) return;
    var i = items.indexOf(document.activeElement);
    i = i < 0 ? 0 : (i + (down ? 1 : -1) + items.length) % items.length;
    items[i].focus();
  }

  /* ---------- loop ---------- */

  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = App.last ? (ts - App.last) / 1000 : 1 / 60;
    App.last = ts;
    if (dt > 0.1) dt = 0.1;
    App.time += dt;
    Input.pollButtons();
    padNav(dt);

    var g = App.game;
    if (!g) { R.drawMenu(App.time, selStage(), Store.data.chars.selected); return; }
    var v = R.viewSize(); g.viewW = v.w; g.viewH = v.h;
    if (App.mode === 'play') {
      var mv = Input.move();
      g.setMove(mv.x, mv.y);
      g.update(dt);
      R.updateFx(dt);
      App.achT += dt;
      if (App.achT > 1) { App.achT = 0; checkLive(g); }
    } else if (App.mode === 'over' || App.mode === 'victory') {
      R.updateFx(dt);
    }
    // under a menu the picture does not change, so skip redrawing (saves battery and keeps menus smooth)
    if (App.mode === 'play' || App.mode === 'over' || App.mode === 'victory' || !App.drawnOnce) {
      R.draw(g, App.time, {});
      App.drawnOnce = true;
    }
    if (App.mode === 'play') Input.drawStick(R.ctx, R.dpr);
  }

  function boot() {
    Store.load();
    R.quality = Store.data.settings.quality;
    SPR.build();
    R.init($('game'));
    Input.init($('game'));
    applySettings();
    bind();
    $('version').textContent = 'v' + KK.VERSION;
    if (window.kkDesktop) $('btn-exit').classList.remove('hidden');
    var fontReady = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 30px Fredoka'), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}) : Promise.resolve();
    fontReady.then(goMenu);
    requestAnimationFrame(frame);

    if (/[?&]debug=1/.test(location.search)) {
      KK.debug = {
        app: App, start: startRun,
        time: function (s) { if (App.game) { App.game.time = s; App.game.nextElite = s + 5; } },
        coins: function (n) { Store.data.coins += n; Store.save(); },
        xp: function (n) { if (App.game) App.game.gainXp(n); },
        give: function (id, lvl) { var g = App.game; if (!g) return; var w = g.weaponById(id) || g.addWeapon(id); w.level = lvl || 8; },
        passive: function (id, lvl) { var g = App.game; if (!g) return; if (!g.passives[id]) g.passiveOrder.push(id); g.passives[id] = lvl || 5; g.recalc(); },
        chest: function () { var g = App.game; if (g) g.pickups.push({ id: 999999, type: 'chest', x: g.player.x + 5, y: g.player.y, t: 0 }); },
        die: function () { if (App.game) { App.game.revives = 0; App.game.player.hp = 0; } }
      };
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
