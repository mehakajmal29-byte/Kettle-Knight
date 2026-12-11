/* Kettle Knight - save data: coins, shop, characters, records and settings.
   In the downloadable version this is stored by the app itself, so it survives restarts. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});
  var KEY = 'kettle-knight-save-v1';

  function defaults() {
    return {
      coins: 0,
      perm: { might: 0, hp: 0, armor: 0, speed: 0, magnet: 0, growth: 0, greed: 0, reroll: 0, revive: 0 },
      chars: { owned: ['kettle'], selected: 'kettle' },
      stage: 'garden',
      best: { garden: { time: 0, kills: 0 }, bazaar: { time: 0, kills: 0 } },
      runs: [],
      stats: { runs: 0, kills: 0, wins: 0, coinsEarned: 0 },
      achievements: {},
      settings: { music: true, sfx: true, shake: true, numbers: true, quality: 'high' },
      seenHelp: false
    };
  }

  function merge(base, extra) {
    if (!extra || typeof extra !== 'object') return base;
    Object.keys(base).forEach(function (k) {
      if (!(k in extra)) return;
      var bv = base[k], ev = extra[k];
      if (bv && typeof bv === 'object' && !Array.isArray(bv) && ev && typeof ev === 'object' && !Array.isArray(ev)) base[k] = merge(bv, ev);
      else if (typeof ev === typeof bv) base[k] = ev;
    });
    return base;
  }

  var memory = null;
  var canStore = (function () { try { localStorage.setItem('__kk', '1'); localStorage.removeItem('__kk'); return true; } catch (e) { return false; } })();

  var Store = {
    data: defaults(),
    load: function () {
      var raw = null;
      if (canStore) { try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; } } else raw = memory;
      var parsed = null;
      if (raw) { try { parsed = JSON.parse(raw); } catch (e) { parsed = null; } }
      this.data = merge(defaults(), parsed);
      if (this.data.chars.owned.indexOf('kettle') < 0) this.data.chars.owned.push('kettle');
      return this.data;
    },
    save: function () {
      var raw = JSON.stringify(this.data);
      if (canStore) { try { localStorage.setItem(KEY, raw); return; } catch (e) { /* fall through */ } }
      memory = raw;
    },
    reset: function () {
      var keep = this.data.settings;
      this.data = defaults(); this.data.settings = keep; this.save();
    },
    recordRun: function (sum) {
      var d = this.data, b = d.best[sum.stage] || (d.best[sum.stage] = { time: 0, kills: 0 });
      var newBest = sum.time > b.time;
      if (newBest) b.time = sum.time;
      if (sum.kills > b.kills) b.kills = sum.kills;
      d.runs.push({ time: Math.floor(sum.time), kills: sum.kills, level: sum.level, won: sum.won, char: sum.char, stage: sum.stage, date: KK.U.todayKey() });
      d.runs.sort(function (x, y) { return (y.won - x.won) || (y.time - x.time) || (y.kills - x.kills); });
      d.runs = d.runs.slice(0, 5);
      d.stats.runs++; d.stats.kills += sum.kills; d.stats.coinsEarned += sum.coins;
      if (sum.won) d.stats.wins++;
      d.coins += sum.coins;
      this.save();
      return { newBest: newBest };
    },
    stageUnlocked: function (st) { return !st.unlock || (st.unlock.win && this.data.stats.wins >= st.unlock.win); },
    charUnlocked: function (ch) { return this.data.chars.owned.indexOf(ch.id) >= 0; }
  };

  KK.Store = Store;
})();
