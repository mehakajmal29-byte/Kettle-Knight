/* Kettle Knight - menus, shop, level-up cards and other screens. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});
  var U = KK.U;
  function $(id) { return document.getElementById(id); }

  var UI = { current: 'scr-loading', history: [] };

  UI.show = function (id, keep) {
    if (UI.current && UI.current !== id) { $(UI.current).classList.remove('show'); if (keep) UI.history.push(UI.current); }
    if (!keep) UI.history.length = 0;
    UI.current = id;
    if (id) { $(id).classList.add('show'); UI.focusFirst(id); }
  };
  UI.hide = function () { if (UI.current) $(UI.current).classList.remove('show'); UI.current = null; UI.history.length = 0; };
  UI.back = function () {
    var prev = UI.history.pop();
    if (UI.current) $(UI.current).classList.remove('show');
    UI.current = prev || null;
    if (prev) { $(prev).classList.add('show'); UI.focusFirst(prev); }
  };
  // keyboard and gamepad users land on the first button
  UI.focusFirst = function (id) {
    var b = $(id).querySelector('.card, .btn.primary, .btn');
    if (b && b.focus) setTimeout(function () { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }, 30);
  };

  /* ---------- icons ---------- */

  UI.iconCanvas = function (icon, color) {
    var c = document.createElement('canvas');
    c.width = c.height = 96;
    var g = c.getContext('2d');
    g.translate(48, 48);
    var SPR = KK.SPR, img = null;
    if (icon === 'sugar') img = SPR.get('item_sugar');
    else if (icon === 'orbit') img = SPR.get('item_pod');
    else if (icon === 'biscuit') img = SPR.get('item_biscuit');
    if (img) { g.drawImage(img, -img.w * 1.6, -img.h * 1.6, img.w * 3.2, img.h * 3.2); return c; }
    g.lineJoin = 'round';
    if (icon === 'zap') {
      g.fillStyle = '#8fd3ff'; g.strokeStyle = '#1d1428'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(8, -34); g.lineTo(-20, 6); g.lineTo(0, 6); g.lineTo(-8, 34); g.lineTo(20, -6); g.lineTo(0, -6); g.closePath(); g.fill(); g.stroke();
    } else if (icon === 'steam') {
      g.fillStyle = '#eef4ff'; g.strokeStyle = '#1d1428'; g.lineWidth = 3;
      [[-14, 6, 16], [8, 4, 18], [-2, -12, 16]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], p[2], 0, Math.PI * 2); g.fill(); g.stroke(); });
    } else if (icon === 'splash') {
      g.fillStyle = '#b86a2a'; g.strokeStyle = '#1d1428'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(0, 10, 32, 18, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ffd6a0'; g.beginPath(); g.arc(-8, 6, 5, 0, Math.PI * 2); g.arc(10, 12, 4, 0, Math.PI * 2); g.fill();
    } else {
      // passives: a coloured medallion with the first letter
      var p = KK.PASSIVE_BY_ID[icon];
      g.fillStyle = color || '#c49bff'; g.strokeStyle = '#1d1428'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#1d1428'; g.font = '700 34px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(p ? p.name.charAt(0) : '?', 0, 2);
    }
    return c;
  };
  var PCOL = { sweet: '#ff9ec7', spice: '#c49bff', lid: '#b8c2d4', copper: '#e08a4a', dunk: '#f2c27a', clay: '#d0754a', feet: '#7ef9ff', honey: '#ffcf40', strain: '#d9dee8' };

  /* ---------- menu ---------- */

  UI.buildMenu = function (Store, onChar, onStage) {
    var d = Store.data;
    var cl = $('char-list'); cl.innerHTML = '';
    KK.CHARACTERS.forEach(function (ch) {
      var owned = Store.charUnlocked(ch);
      var b = document.createElement('button');
      b.className = 'char' + (d.chars.selected === ch.id ? ' sel' : '') + (owned ? '' : ' locked');
      b.appendChild(KK.SPR.heroCanvas(ch.id, 128));
      var lock = '';
      if (!owned) {
        if (ch.unlock.coins) lock = 'Unlock: ' + ch.unlock.coins + ' coins';
        else if (ch.unlock.survive) lock = 'Unlock: survive ' + ch.unlock.survive + ' min';
        else if (ch.unlock.win) lock = 'Unlock: defeat the Queen';
      }
      b.insertAdjacentHTML('beforeend', '<span class="nm">' + ch.name + '</span><span class="' + (owned ? 'bn' : 'lk') + '">' + (owned ? ch.bonus : lock) + '</span>');
      b.addEventListener('click', function () { onChar(ch); });
      cl.appendChild(b);
    });
    var sl = $('stage-list'); sl.innerHTML = '';
    KK.STAGES.forEach(function (st) {
      var open = Store.stageUnlocked(st);
      var b = document.createElement('button');
      b.className = 'stage' + (d.stage === st.id ? ' sel' : '') + (open ? '' : ' locked');
      var best = d.best[st.id] || { time: 0 };
      b.innerHTML = '<b>' + st.name + '</b><small>' + (open ? st.desc : 'Unlock: defeat the Locust Queen') + '</small>' +
        (open && best.time ? '<br><small>Best: ' + UI.fmtTime(best.time) + '</small>' : '');
      b.addEventListener('click', function () { onStage(st, open); });
      sl.appendChild(b);
    });
    $('menu-coins').textContent = d.coins;
    var done = 0; KK.ACHIEVEMENTS.forEach(function (a) { if (d.achievements[a.id]) done++; });
    $('menu-goals').textContent = done + '/' + KK.ACHIEVEMENTS.length;
    var rec = '<div>Runs: <b>' + d.stats.runs + '</b> &middot; Wins: <b>' + d.stats.wins + '</b> &middot; Bugs: <b>' + U.formatWithCommas(d.stats.kills) + '</b></div>';
    if (d.runs.length) {
      rec += '<div style="margin-top:6px">Best runs</div>';
      d.runs.slice(0, 3).forEach(function (r, i) {
        rec += '<div>' + (i + 1) + '. ' + (r.won ? 'Victory' : UI.fmtTime(r.time)) + ' &middot; ' + U.formatWithCommas(r.kills) + ' bugs &middot; ' + KK.CHARACTERS.filter(function (c) { return c.id === r.char; })[0].name + '</div>';
      });
    }
    $('records').innerHTML = rec;
  };

  UI.fmtTime = function (s) { s = Math.floor(s); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; };

  /* ---------- shop ---------- */

  UI.buildShop = function (Store, onBuy) {
    var d = Store.data;
    $('shop-coins').textContent = d.coins;
    var list = $('shop-list'); list.innerHTML = '';
    KK.SHOP.forEach(function (it) {
      var lvl = d.perm[it.id] || 0, max = it.costs.length, cost = it.costs[lvl];
      var pips = ''; for (var i = 0; i < max; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div class="info"><div class="nm">' + it.name + '</div><div class="ds">' + it.desc + '</div><div class="pips">' + pips + '</div></div>' +
        '<button class="buy ' + (lvl >= max ? 'max' : d.coins >= cost ? '' : 'cant') + '">' + (lvl >= max ? 'MAX' : cost + ' coins') + '</button>';
      row.querySelector('button').addEventListener('click', function () { onBuy(it); });
      list.appendChild(row);
    });
  };

  UI.buildGoals = function (Store) {
    var list = $('goal-list'); list.innerHTML = '';
    KK.ACHIEVEMENTS.forEach(function (a) {
      var done = !!Store.data.achievements[a.id];
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div class="info"><div class="nm">' + a.name + '</div><div class="ds">' + a.desc + '</div></div>' +
        (done ? '<span class="done">Done</span>' : '<span class="coins">+' + a.reward + '</span>');
      list.appendChild(row);
    });
  };

  /* ---------- level up ---------- */

  UI.optionText = function (game, o) {
    if (o.kind === 'weapon') {
      var w = KK.WEAPON_BY_ID[o.id];
      var evoP = KK.PASSIVE_BY_ID[w.evo];
      return { name: w.name, tag: o.isNew ? 'NEW' : 'LV ' + o.level, desc: o.isNew ? w.desc : w.lvl[o.level - 1], icon: w.icon, ev: 'Evolves with ' + evoP.name };
    }
    if (o.kind === 'passive') {
      var p = KK.PASSIVE_BY_ID[o.id];
      var ev = p.evolves ? 'Evolves ' + KK.WEAPON_BY_ID[p.evolves].name : '';
      return { name: p.name, tag: o.isNew ? 'NEW' : 'LV ' + o.level, desc: p.desc, icon: p.icon, ev: ev, color: PCOL[p.id] };
    }
    if (o.kind === 'coins') return { name: 'Pocket Money', tag: 'BONUS', desc: '+25 coins.', icon: 'honey', color: '#ffcf40' };
    return { name: 'Fresh Brew', tag: 'BONUS', desc: 'Restore all your health.', icon: 'clay', color: '#6be36b' };
  };

  UI.showLevel = function (game, data, onPick, rerolls) {
    $('lv-title').textContent = 'Level ' + data.level + '!';
    var wrap = $('lv-cards'); wrap.innerHTML = '';
    data.offer.forEach(function (o, i) {
      var t = UI.optionText(game, o);
      var b = document.createElement('button'); b.className = 'card';
      var ic = document.createElement('div'); ic.className = 'ic'; ic.appendChild(UI.iconCanvas(t.icon, t.color));
      ic.firstChild.style.width = '52px'; ic.firstChild.style.height = '52px';
      b.innerHTML = '<span class="key">Press ' + (i + 1) + '</span>';
      b.appendChild(ic);
      b.insertAdjacentHTML('beforeend', '<div><div class="nm">' + t.name + '</div><span class="tag' + (t.tag === 'NEW' ? '' : ' up') + '">' + t.tag + '</span><div class="ds">' + t.desc + '</div>' + (t.ev ? '<div class="ev">' + t.ev + '</div>' : '') + '</div>');
      b.addEventListener('click', function () { onPick(o); });
      wrap.appendChild(b);
    });
    var rr = $('btn-reroll');
    rr.classList.toggle('hidden', rerolls <= 0);
    rr.textContent = 'Reroll (' + rerolls + ' left)';
    UI.show('scr-level');
  };

  /* ---------- chest ---------- */

  UI.showChest = function (game, res) {
    var box = $('chest-items'); box.innerHTML = '';
    res.items.forEach(function (o) {
      var row = document.createElement('div');
      if (o.kind === 'evolve') {
        row.className = 'row evo';
        row.innerHTML = '<div class="info"><div class="nm gold">EVOLVED: ' + o.name + '</div><div class="ds">' + KK.WEAPON_BY_ID[o.id].name + ' became far stronger!</div></div>';
      } else {
        var t = UI.optionText(game, o);
        row.className = 'row';
        row.innerHTML = '<div class="info"><div class="nm">' + t.name + ' &rarr; ' + t.tag + '</div><div class="ds">' + t.desc + '</div></div>';
      }
      box.appendChild(row);
    });
    var c = document.createElement('div'); c.className = 'row';
    c.innerHTML = '<div class="info"><div class="nm coins">+' + res.coins + ' coins</div></div>';
    box.appendChild(c);
    UI.show('scr-chest');
  };

  UI.buildPauseInfo = function (game) {
    var h = '';
    game.weapons.forEach(function (w) { h += '<span class="' + (w.evolved ? 'evo' : '') + '">' + (w.evolved ? w.def.evoName : w.def.name + ' ' + w.level) + '</span>'; });
    game.passiveOrder.forEach(function (id) { h += '<span>' + KK.PASSIVE_BY_ID[id].name + ' ' + game.passives[id] + '</span>'; });
    $('pause-build').innerHTML = h;
  };

  UI.showResults = function (sum, info) {
    $('over-title').textContent = sum.won ? 'Victory! The garden is safe.' : 'The bugs got you!';
    $('over-best').classList.toggle('hidden', !info.newBest);
    $('over-time').textContent = UI.fmtTime(sum.time);
    $('over-kills').textContent = U.formatWithCommas(sum.kills);
    $('over-level').textContent = sum.level;
    $('over-coins').textContent = '+' + sum.coins;
    UI.show('scr-over');
  };

  UI.banner = function (title, sub) {
    var b = $('banner');
    $('banner-title').textContent = title; $('banner-sub').textContent = sub || '';
    b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    clearTimeout(UI._bt); UI._bt = setTimeout(function () { b.classList.add('hidden'); }, 2700);
  };

  UI.toast = function (title, sub) {
    var box = $('toasts');
    while (box.children.length >= 2) box.removeChild(box.firstChild);
    var el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = '<b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '');
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3300);
  };

  UI.confirm = function (title, text, yes, fn) {
    $('confirm-title').textContent = title; $('confirm-text').textContent = text; $('btn-yes').textContent = yes;
    UI._yes = fn; UI.show('scr-confirm', true);
  };

  UI.refreshSettings = function (s, isFull) {
    $('set-music').classList.toggle('on', s.music);
    $('set-sfx').classList.toggle('on', s.sfx);
    $('set-shake').classList.toggle('on', s.shake);
    $('set-numbers').classList.toggle('on', s.numbers);
    $('set-quality').classList.toggle('on', s.quality === 'high');
    $('set-full').classList.toggle('on', !!isFull);
  };

  KK.UI = UI;
})();
