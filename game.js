/* Kettle Knight: Bug Siege - game rules and simulation.
   No drawing code here: the game announces what happens with emit(type, data),
   and the renderer, audio and menus react. This also lets the game be tested
   automatically without a browser. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});
  var U = KK.U, C = KK.CFG;

  var nextId = 1;
  var TAU = Math.PI * 2;

  function Game(opts) {
    opts = opts || {};
    this.listener = opts.listener || function () {};
    this.perm = opts.perm || {};
    this.char = opts.char || KK.CHARACTERS[0];
    this.stage = opts.stage || KK.STAGES[0];
    this.rng = Math.random;
    this.viewW = 800; this.viewH = 450;
    this.reset();
  }
  var P = Game.prototype;

  P.emit = function (type, data) {
    try { this.listener(type, data || {}); } catch (e) { if (window.console) console.error(e); }
  };

  P.reset = function () {
    this.state = 'play';
    this.time = 0;
    this.kills = 0;
    this.coins = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = KK.xpForLevel(1);
    this.pendingLevels = 0;
    this.endless = false;
    this.won = false;
    this.player = { x: 0, y: 0, r: C.PLAYER_RADIUS, hp: 100, maxHp: 100, iframes: 0, fx: 1, fy: 0, mx: 0, my: 0, moving: false, hurtT: 0 };
    this.weapons = [];
    this.passives = {};
    this.passiveOrder = [];
    this.enemies = [];
    this.projectiles = [];
    this.puddles = [];
    this.gems = [];
    this.pickups = [];
    this.grid = {};
    this.spawnAcc = 0;
    this.nextElite = KK.ELITE_EVERY;
    this.nextRush = 20;
    this.bossesSpawned = {};
    this.boss = null;
    this.offer = null;
    this.chestResult = null;
    this.rerolls = this.perm.reroll || 0;
    this.revives = this.perm.revive || 0;
    this.stats = { evolved: 0, damageDone: 0, maxLevel: 1 };
    this.recalc();
    this.player.hp = this.player.maxHp;
    this.addWeapon(this.char.weapon);
    if (this.char.passive) { this.passives[this.char.passive] = 1; this.passiveOrder.push(this.char.passive); this.recalc(); this.player.hp = this.player.maxHp; }
  };

  /* ---------- stats ---------- */

  P.recalc = function () {
    var p = this.perm, m = this.char.mods || {}, s = this.passives, pl = this.player;
    var oldMax = pl.maxHp;
    this.might = 1 + (m.might || 0) + 0.05 * (p.might || 0) + 0.1 * (s.sweet || 0);
    this.area = 1 + (m.area || 0) + 0.1 * (s.spice || 0);
    this.cdRate = 1 + (m.cooldown || 0) + 0.08 * (s.copper || 0);
    this.armor = (p.armor || 0) + (s.lid || 0);
    pl.maxHp = Math.round((C.BASE_HP + (m.hp || 0) + 10 * (p.hp || 0)) * (1 + 0.15 * (s.clay || 0)));
    this.speed = C.BASE_SPEED * (1 + (m.speed || 0) + 0.05 * (p.speed || 0) + 0.08 * (s.feet || 0));
    this.magnet = C.BASE_MAGNET * (1 + 0.15 * (p.magnet || 0) + 0.25 * (s.strain || 0));
    this.growth = 1 + 0.05 * (p.growth || 0);
    this.greed = (1 + 0.1 * (p.greed || 0)) * (this.stage.coinMul || 1);
    this.regen = 0.25 * (s.honey || 0);
    this.projMul = 1 + 0.1 * (s.dunk || 0);
    if (oldMax && pl.maxHp > oldMax) pl.hp += pl.maxHp - oldMax;
    if (pl.hp > pl.maxHp) pl.hp = pl.maxHp;
  };

  P.minute = function () { return this.time / 60; };

  /* ---------- inventory ---------- */

  P.weaponById = function (id) {
    for (var i = 0; i < this.weapons.length; i++) if (this.weapons[i].id === id) return this.weapons[i];
    return null;
  };

  P.addWeapon = function (id) {
    var w = { id: id, level: 1, timer: 0.3, evolved: false, angle: 0, burst: 0, def: KK.WEAPON_BY_ID[id] };
    this.weapons.push(w);
    return w;
  };

  P.wstats = function (w) {
    var s = w.def.stats(w.level);
    if (w.evolved) {
      if (w.id === 'sugar') { s.cd = 0.45; s.count = 6; s.pierce = 3; s.dmg = 22; }
      else if (w.id === 'orbit') { s.count = 8; s.radius *= 1.25; s.dmg += 12; s.spin = 4.2; s.size = 13; }
      else if (w.id === 'steam') { s.radius *= 1.25; s.dmg += 6; s.blast = 1; }
      else if (w.id === 'zap') { s.strikes = 4; s.jumps += 3; s.dmg = 50; s.cd = 1.4; }
      else if (w.id === 'biscuit') { s.count = 6; s.size = 22; s.dmg = 60; s.allDir = 1; s.range = 320; }
      else if (w.id === 'splash') { s.count = 6; s.radius *= 1.5; s.life = 5; s.dmg = 14; s.slow = 1; }
    }
    return s;
  };

  /* ---------- main update ---------- */

  P.setMove = function (dx, dy) {
    var l = Math.sqrt(dx * dx + dy * dy);
    var pl = this.player;
    if (l > 1) { dx /= l; dy /= l; l = 1; }
    pl.mx = dx; pl.my = dy;
    pl.moving = l > 0.1;
    if (pl.moving) { pl.fx = dx / l; pl.fy = dy / l; }
  };

  P.update = function (dt) {
    if (dt > 0.05) dt = 0.05;
    if (this.state !== 'play') return;
    this.time += dt;
    var pl = this.player;

    // player
    pl.x += pl.mx * this.speed * dt;
    pl.y += pl.my * this.speed * dt;
    if (pl.iframes > 0) pl.iframes -= dt;
    if (pl.hurtT > 0) pl.hurtT -= dt;
    if (this.regen > 0 && pl.hp < pl.maxHp) pl.hp = Math.min(pl.maxHp, pl.hp + this.regen * dt);

    this.spawn(dt);
    this.buildGrid();
    this.updateEnemies(dt);
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updatePuddles(dt);
    this.updateGems(dt);
    this.updatePickups(dt);

    if (this.enemies.length > 60 && (this._compactT = (this._compactT || 0) + dt) > 1) {
      this._compactT = 0;
      this.enemies = this.enemies.filter(function (e) { return !e.dead; });
    }

    if (pl.hp <= 0) this.die();
    else if (this.state === 'play' && this.pendingLevels > 0) this.openLevelUp();
  };

  /* ---------- spawning ---------- */

  P.spawnRadius = function () {
    return 0.5 * Math.sqrt(this.viewW * this.viewW + this.viewH * this.viewH) + 50;
  };

  P.waveNow = function () {
    var m = Math.floor(this.time / 60);
    return KK.WAVES[Math.min(m, KK.WAVES.length - 1)];
  };

  P.spawn = function (dt) {
    var m = Math.floor(this.time / 60);
    var wave = this.waveNow();

    // bosses at the start of their minute
    if (wave.boss && m < KK.WAVES.length && !this.bossesSpawned[wave.boss] && !this.endless) {
      this.bossesSpawned[wave.boss] = true;
      var b = this.spawnEnemy(wave.boss);
      this.boss = b;
      this.emit('boss', { enemy: b, name: KK.ENEMIES[wave.boss].name });
    }

    var rate = wave.rate;
    if (this.endless) rate = 10 + (this.time - C.RUN_MINUTES * 60) / 30;
    if (this.boss && !this.boss.dead && KK.ENEMIES[this.boss.type].final) rate *= 0.6;

    this.spawnAcc += rate * dt;
    var mix = wave.mix;
    if (this.endless) mix = { beetle: 3, wasp: 4, locust: 2, moth: 2 };
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.aliveCount() >= C.MAX_ENEMIES) { this.spawnAcc = 0; break; }
      this.spawnEnemy(this.pickMix(mix));
    }

    if (this.time >= this.nextElite) {
      this.nextElite += KK.ELITE_EVERY;
      this.spawnEnemy('stink');
      this.emit('elite', {});
    }
    if ((wave.rush || this.endless) && this.time >= this.nextRush) {
      this.nextRush = this.time + 18;
      this.spawnRush(12);
    } else if (!wave.rush && this.time >= this.nextRush) this.nextRush = this.time + 6;
  };

  P.aliveCount = function () {
    var n = 0;
    for (var i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead) n++;
    return n;
  };

  P.pickMix = function (mix) {
    var total = 0, k;
    for (k in mix) total += mix[k];
    var r = this.rng() * total;
    for (k in mix) { r -= mix[k]; if (r <= 0) return k; }
    return k;
  };

  P.hpScale = function () {
    var m = this.minute();
    var s = 1 + m * C.ENEMY_HP_PER_MIN;
    if (this.endless) s += (m - C.RUN_MINUTES) * C.ENDLESS_HP_PER_MIN;
    return s * (this.stage.hpMul || 1);
  };

  P.spawnEnemy = function (type, x, y) {
    var d = KK.ENEMIES[type], pl = this.player;
    if (x === undefined) {
      var a = this.rng() * TAU, R = this.spawnRadius() + (d.boss ? 40 : 0);
      x = pl.x + Math.cos(a) * R; y = pl.y + Math.sin(a) * R;
    }
    var hp = d.boss ? d.hp * (this.stage.hpMul || 1) : d.hp * this.hpScale();
    var e = {
      id: nextId++, type: type, x: x, y: y, r: d.r, hp: hp, maxHp: hp,
      speed: d.speed * (0.9 + this.rng() * 0.2), dmg: d.dmg * (1 + this.minute() * C.ENEMY_DMG_PER_MIN),
      flash: 0, kx: 0, ky: 0, ph: this.rng() * TAU, dead: false, vx: 0, vy: 0, life: -1,
      boss: !!d.boss, elite: !!d.elite, slowT: 0, orbitT: 0, biscuitT: 0,
      chargeT: d.charge ? 4 : 0, mode: 'walk', modeT: 0, summonT: d.summon ? 6 : 0, face: 1
    };
    this.enemies.push(e);
    return e;
  };

  P.spawnRush = function (n) {
    var pl = this.player, R = this.spawnRadius();
    var a = this.rng() * TAU;
    var dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
    for (var i = 0; i < n; i++) {
      var off = (i - n / 2) * 30 + (this.rng() - 0.5) * 12;
      var e = this.spawnEnemy('locust', pl.x - dx * R + px * off, pl.y - dy * R + py * off);
      e.vx = dx * 165; e.vy = dy * 165; e.life = (2 * R) / 165 + 1; e.rushing = true;
    }
    this.emit('rush', {});
  };

  /* ---------- spatial grid ---------- */

  P.buildGrid = function () {
    var g = {}, cs = C.CELL;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      var k = Math.floor(e.x / cs) + ',' + Math.floor(e.y / cs);
      (g[k] || (g[k] = [])).push(e);
    }
    this.grid = g;
  };

  // Calls fn(enemy) for every living enemy whose cell is within radius of (x, y).
  P.query = function (x, y, r, fn) {
    var cs = C.CELL;
    var x0 = Math.floor((x - r - 80) / cs), x1 = Math.floor((x + r + 80) / cs);
    var y0 = Math.floor((y - r - 80) / cs), y1 = Math.floor((y + r + 80) / cs);
    for (var cx = x0; cx <= x1; cx++) {
      for (var cy = y0; cy <= y1; cy++) {
        var list = this.grid[cx + ',' + cy];
        if (!list) continue;
        for (var i = 0; i < list.length; i++) {
          var e = list[i];
          if (!e.dead && fn(e) === false) return;
        }
      }
    }
  };

  P.nearest = function (x, y, maxR, exclude) {
    var best = null, bd = maxR * maxR;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead || (exclude && exclude[e.id])) continue;
      var dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };

  /* ---------- enemies ---------- */

  P.updateEnemies = function (dt) {
    var pl = this.player, R = this.spawnRadius();
    var despawn = R * 1.5;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      var d = KK.ENEMIES[e.type];
      if (e.flash > 0) e.flash -= dt;
      if (e.slowT > 0) e.slowT -= dt;
      var spd = e.speed * (e.slowT > 0 ? 0.55 : 1);
      var dx = pl.x - e.x, dy = pl.y - e.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;

      if (e.rushing) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.life -= dt;
        if (e.life <= 0) { e.dead = true; continue; }
      } else if (e.boss && d.charge && e.mode !== 'walk') {
        e.modeT -= dt;
        if (e.mode === 'aim' && e.modeT <= 0) {
          e.mode = 'dash'; e.modeT = 0.75;
          e.vx = (e.tx / e.tl) * spd * 4.2; e.vy = (e.ty / e.tl) * spd * 4.2;
        } else if (e.mode === 'dash') {
          e.x += e.vx * dt; e.y += e.vy * dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.chargeT = 4 + this.rng() * 2; }
        }
      } else {
        var wob = d.wobble ? Math.sin(this.time * (3 + d.wobble) + e.ph) * 0.6 * d.wobble : 0;
        var ux = dx / dist, uy = dy / dist;
        e.x += (ux - uy * wob) * spd * dt;
        e.y += (uy + ux * wob) * spd * dt;
        if (e.boss && d.charge) {
          e.chargeT -= dt;
          if (e.chargeT <= 0 && dist < 520) {
            e.mode = 'aim'; e.modeT = 0.8; e.tx = dx; e.ty = dy; e.tl = dist;
            this.emit('telegraph', { enemy: e });
          }
        }
        if (e.boss && d.summon) {
          e.summonT -= dt;
          if (e.summonT <= 0) {
            e.summonT = 7;
            this.spawnRush(10);
            for (var s = 0; s < 6; s++) this.spawnEnemy('wasp', e.x + Math.cos(s) * 60, e.y + Math.sin(s) * 60);
            this.emit('summon', { x: e.x, y: e.y });
          }
        }
      }
      e.face = dx < 0 ? -1 : 1;

      // knockback
      if (e.kx || e.ky) {
        e.x += e.kx * dt; e.y += e.ky * dt;
        var decay = Math.exp(-10 * dt);
        e.kx *= decay; e.ky *= decay;
        if (Math.abs(e.kx) + Math.abs(e.ky) < 2) { e.kx = 0; e.ky = 0; }
      }

      // far away: bring it back around the player (bosses walk in)
      if (!e.rushing && dist > despawn) {
        if (e.boss) {
          e.x = pl.x - (dx / dist) * R; e.y = pl.y - (dy / dist) * R;
        } else {
          var a = this.rng() * TAU;
          e.x = pl.x + Math.cos(a) * R; e.y = pl.y + Math.sin(a) * R;
        }
        continue;
      }

      // touching the player
      var rr = e.r + pl.r - 4;
      if (dist < rr && pl.iframes <= 0) {
        var dmg = Math.max(1, e.dmg - this.armor);
        pl.hp -= dmg;
        pl.iframes = C.IFRAMES;
        pl.hurtT = 0.25;
        this.emit('hurt', { amount: dmg });
      }
    }

    // gentle separation so bugs don't stack into one blob
    var cs = C.CELL;
    for (var key in this.grid) {
      var list = this.grid[key];
      if (list.length < 2) continue;
      var n = Math.min(list.length, 14);
      for (var a1 = 0; a1 < n; a1++) {
        var A = list[a1];
        for (var b1 = a1 + 1; b1 < n; b1++) {
          var B = list[b1];
          var sx = B.x - A.x, sy = B.y - A.y, rsum = (A.r + B.r) * 0.8;
          var d2 = sx * sx + sy * sy;
          if (d2 > 0.01 && d2 < rsum * rsum) {
            var dd = Math.sqrt(d2), push = (rsum - dd) * 0.5 / dd;
            var wa = A.boss ? 0.1 : 1, wb = B.boss ? 0.1 : 1;
            A.x -= sx * push * wa; A.y -= sy * push * wa;
            B.x += sx * push * wb; B.y += sy * push * wb;
          }
        }
      }
    }
    void cs;
  };

  /* ---------- damage ---------- */

  P.hurtEnemy = function (e, amount, kx, ky, src) {
    if (e.dead) return false;
    amount = amount * this.might;
    e.hp -= amount;
    e.flash = 0.1;
    this.stats.damageDone += amount;
    if (kx || ky) {
      var k = e.boss ? 0.15 : e.elite ? 0.4 : 1;
      e.kx += kx * k; e.ky += ky * k;
    }
    this.emit('hit', { x: e.x, y: e.y - e.r, amount: amount, src: src, big: e.boss });
    if (e.hp <= 0) { this.killEnemy(e); return true; }
    return false;
  };

  P.killEnemy = function (e) {
    e.dead = true;
    this.kills++;
    var d = KK.ENEMIES[e.type];
    this.dropGem(e.x, e.y, d.xp);
    var r = this.rng();
    if (d.chest) this.pickups.push({ id: nextId++, type: 'chest', x: e.x, y: e.y, t: 0, boss: !!d.boss });
    if (e.elite || e.boss) for (var c = 0; c < (e.boss ? 12 : 4); c++) this.pickups.push({ id: nextId++, type: 'coin', x: e.x + (this.rng() - 0.5) * 70, y: e.y + (this.rng() - 0.5) * 70, t: 0, v: 1 });
    else if (r < 0.035) this.pickups.push({ id: nextId++, type: 'coin', x: e.x, y: e.y, t: 0, v: 1 });
    else if (r < 0.042) this.pickups.push({ id: nextId++, type: 'samosa', x: e.x, y: e.y, t: 0 });
    else if (r < 0.0436) this.pickups.push({ id: nextId++, type: 'strainer', x: e.x, y: e.y, t: 0 });
    this.emit('kill', { x: e.x, y: e.y, type: e.type, enemy: e });
    if (e.boss) {
      this.emit('bossDown', { enemy: e, name: d.name });
      if (this.boss === e) this.boss = null;
      if (d.final && !this.won) {
        this.won = true;
        this.state = 'won';
        this.emit('victory', {});
      }
    }
  };

  P.dropGem = function (x, y, value) {
    if (this.gems.length >= C.MAX_GEMS) {
      // merge into an existing gem so the screen never floods
      var g = this.gems[Math.floor(this.rng() * this.gems.length)];
      g.value += value;
      g.kind = g.value >= 20 ? 2 : g.value >= 5 ? 1 : 0;
      return;
    }
    this.gems.push({ x: x, y: y, value: value, kind: value >= 20 ? 2 : value >= 5 ? 1 : 0, mag: false, vx: 0, vy: 0, t: 0 });
  };

  /* ---------- weapons ---------- */

  P.updateWeapons = function (dt) {
    var pl = this.player;
    for (var i = 0; i < this.weapons.length; i++) {
      var w = this.weapons[i], s = this.wstats(w);
      if (w.id === 'orbit') { this.updateOrbit(w, s, dt); continue; }
      w.timer -= dt * this.cdRate;
      if (w.id === 'steam') {
        if (w.timer <= 0) {
          w.timer += s.tick;
          var R = s.radius * this.area;
          var self = this;
          this.query(pl.x, pl.y, R, function (e) {
            var dx = e.x - pl.x, dy = e.y - pl.y;
            if (dx * dx + dy * dy <= (R + e.r) * (R + e.r)) self.hurtEnemy(e, s.dmg, dx * 0.6, dy * 0.6, 'steam');
          });
          this.emit('steam', { x: pl.x, y: pl.y, r: R });
        }
        if (s.blast) {
          w.burst -= dt;
          if (w.burst <= 0) {
            w.burst = 4;
            var BR = 230 * this.area, me = this;
            this.query(pl.x, pl.y, BR, function (e) {
              var dx = e.x - pl.x, dy = e.y - pl.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
              if (dd <= BR + e.r) me.hurtEnemy(e, 60, (dx / dd) * 420, (dy / dd) * 420, 'blast');
            });
            this.emit('blast', { x: pl.x, y: pl.y, r: BR });
          }
        }
        continue;
      }
      if (w.timer > 0) continue;
      w.timer += s.cd;
      if (w.timer < 0) w.timer = s.cd;
      if (w.id === 'sugar') this.fireSugar(w, s);
      else if (w.id === 'zap') this.fireZap(w, s);
      else if (w.id === 'biscuit') this.fireBiscuit(w, s);
      else if (w.id === 'splash') this.fireSplash(w, s);
    }
  };

  P.updateOrbit = function (w, s, dt) {
    var pl = this.player, self = this;
    w.angle += s.spin * dt;
    var R = s.radius * this.area, size = s.size * this.area;
    w.pods = w.pods || [];
    w.pods.length = s.count;
    for (var k = 0; k < s.count; k++) {
      var a = w.angle + (k / s.count) * TAU;
      var px = pl.x + Math.cos(a) * R, py = pl.y + Math.sin(a) * R;
      w.pods[k] = { x: px, y: py, a: a, r: size };
      this.query(px, py, size, function (e) {
        var dx = e.x - px, dy = e.y - py, rr = e.r + size;
        if (dx * dx + dy * dy <= rr * rr && e.orbitT <= self.time) {
          e.orbitT = self.time + s.hitCd;
          var ox = e.x - pl.x, oy = e.y - pl.y, od = Math.sqrt(ox * ox + oy * oy) || 1;
          self.hurtEnemy(e, s.dmg, (ox / od) * 260, (oy / od) * 260, 'orbit');
        }
      });
    }
  };

  P.fireSugar = function (w, s) {
    var pl = this.player, exclude = {}, targets = [];
    for (var k = 0; k < s.count; k++) {
      var t = this.nearest(pl.x, pl.y, 620, exclude);
      if (!t) break;
      exclude[t.id] = true;
      targets.push(t);
    }
    if (!targets.length) return;
    for (var j = 0; j < s.count; j++) {
      var tg = targets[j % targets.length];
      var dx = tg.x - pl.x, dy = tg.y - pl.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var spread = targets.length < s.count ? (j - (s.count - 1) / 2) * 0.12 : 0;
      var ang = Math.atan2(dy, dx) + spread;
      var sp = s.speed * this.projMul;
      this.projectiles.push({
        kind: 'sugar', x: pl.x, y: pl.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        dmg: s.dmg, r: s.size * Math.sqrt(this.area), pierce: s.pierce, life: s.life * this.projMul, hits: {}, rot: 0, evo: w.evolved
      });
    }
    this.emit('shoot', { weapon: 'sugar' });
  };

  P.fireZap = function (w, s) {
    var pl = this.player;
    for (var n = 0; n < s.strikes; n++) {
      // pick a random visible enemy
      var cands = [];
      var hw = this.viewW / 2, hh = this.viewH / 2;
      for (var i = 0; i < this.enemies.length && cands.length < 60; i++) {
        var e = this.enemies[i];
        if (!e.dead && Math.abs(e.x - pl.x) < hw && Math.abs(e.y - pl.y) < hh) cands.push(e);
      }
      if (!cands.length) return;
      var cur = cands[Math.floor(this.rng() * cands.length)];
      var hit = {}, pts = [{ x: cur.x, y: cur.y - 400 }];
      for (var j = 0; j <= s.jumps && cur; j++) {
        hit[cur.id] = true;
        pts.push({ x: cur.x, y: cur.y });
        this.hurtEnemy(cur, s.dmg, 0, 0, 'zap');
        cur = this.nearest(cur.x, cur.y, s.range * this.area, hit);
      }
      this.emit('zap', { pts: pts, evo: w.evolved });
    }
  };

  P.fireBiscuit = function (w, s) {
    var pl = this.player;
    var base = Math.atan2(pl.fy, pl.fx);
    for (var k = 0; k < s.count; k++) {
      var ang = s.allDir ? base + (k / s.count) * TAU : base + (k - (s.count - 1) / 2) * 0.45;
      var sp = s.speed * this.projMul;
      this.projectiles.push({
        kind: 'biscuit', x: pl.x, y: pl.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        dmg: s.dmg, r: s.size * Math.sqrt(this.area), pierce: 9999, life: 6, out: s.range * this.projMul, travelled: 0,
        returning: false, rot: 0, hitCd: {}, evo: w.evolved
      });
    }
    this.emit('shoot', { weapon: 'biscuit' });
  };

  P.fireSplash = function (w, s) {
    var pl = this.player;
    for (var k = 0; k < s.count; k++) {
      var t = null;
      if (this.enemies.length) {
        for (var tries = 0; tries < 6 && !t; tries++) {
          var e = this.enemies[Math.floor(this.rng() * this.enemies.length)];
          if (!e.dead && Math.abs(e.x - pl.x) < this.viewW / 2 && Math.abs(e.y - pl.y) < this.viewH / 2) t = e;
        }
      }
      var x = t ? t.x : pl.x + (this.rng() - 0.5) * 300, y = t ? t.y : pl.y + (this.rng() - 0.5) * 300;
      this.puddles.push({ x: x, y: y, r: s.radius * this.area, life: s.life * this.projMul, max: s.life * this.projMul, dmg: s.dmg, tick: s.tick, timer: 0.05, slow: !!s.slow, evo: w.evolved });
    }
    this.emit('shoot', { weapon: 'splash' });
  };

  P.updateProjectiles = function (dt) {
    var pl = this.player, self = this;
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      p.life -= dt;
      p.rot += dt * (p.kind === 'biscuit' ? 14 : 6);
      if (p.kind === 'biscuit') {
        var stepLen = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dt;
        if (!p.returning) {
          p.travelled += stepLen;
          if (p.travelled >= p.out) p.returning = true;
        } else {
          var dx = pl.x - p.x, dy = pl.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 6);
          p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 6);
          if (d < pl.r + 6) p.life = 0;
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }

      var dead = false;
      this.query(p.x, p.y, p.r, function (e) {
        var dx2 = e.x - p.x, dy2 = e.y - p.y, rr = e.r + p.r;
        if (dx2 * dx2 + dy2 * dy2 > rr * rr) return true;
        if (p.kind === 'biscuit') {
          if ((p.hitCd[e.id] || 0) > self.time) return true;
          p.hitCd[e.id] = self.time + 0.35;
        } else {
          if (p.hits[e.id]) return true;
          p.hits[e.id] = true;
        }
        var vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
        self.hurtEnemy(e, p.dmg, (p.vx / vl) * 180, (p.vy / vl) * 180, p.kind);
        p.pierce--;
        if (p.pierce <= 0) { dead = true; return false; }
        return true;
      });
      if (dead) this.projectiles.splice(i, 1);
    }
  };

  P.updatePuddles = function (dt) {
    var self = this;
    for (var i = this.puddles.length - 1; i >= 0; i--) {
      var pd = this.puddles[i];
      pd.life -= dt;
      if (pd.life <= 0) { this.puddles.splice(i, 1); continue; }
      pd.timer -= dt;
      if (pd.timer > 0) continue;
      pd.timer += pd.tick;
      this.query(pd.x, pd.y, pd.r, function (e) {
        var dx = e.x - pd.x, dy = e.y - pd.y;
        if (dx * dx + dy * dy <= (pd.r + e.r * 0.5) * (pd.r + e.r * 0.5)) {
          self.hurtEnemy(e, pd.dmg, 0, 0, 'splash');
          if (pd.slow) e.slowT = 0.6;
        }
      });
    }
  };

  /* ---------- pickups ---------- */

  P.updateGems = function (dt) {
    var pl = this.player, mag2 = this.magnet * this.magnet;
    for (var i = this.gems.length - 1; i >= 0; i--) {
      var g = this.gems[i];
      g.t += dt;
      var dx = pl.x - g.x, dy = pl.y - g.y, d2 = dx * dx + dy * dy;
      if (!g.mag && d2 < mag2) g.mag = true;
      if (g.mag) {
        var d = Math.sqrt(d2) || 1;
        var sp = 260 + g.t * 0 + (g.spd = (g.spd || 0) + dt * 900);
        g.x += (dx / d) * sp * dt; g.y += (dy / d) * sp * dt;
        if (d < pl.r + 10) {
          this.gems.splice(i, 1);
          this.gainXp(g.value);
          this.emit('gem', { kind: g.kind });
        }
      }
    }
  };

  P.gainXp = function (v) {
    this.xp += v * this.growth;
    var guard = 0;
    while (this.xp >= this.xpNext && guard++ < 20) {
      this.xp -= this.xpNext;
      this.level++;
      this.pendingLevels++;
      this.xpNext = KK.xpForLevel(this.level);
    }
    if (this.level > this.stats.maxLevel) this.stats.maxLevel = this.level;
  };

  P.updatePickups = function (dt) {
    var pl = this.player;
    for (var i = this.pickups.length - 1; i >= 0; i--) {
      var p = this.pickups[i];
      p.t += dt;
      var dx = pl.x - p.x, dy = pl.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var reach = p.type === 'coin' ? this.magnet : 0;
      if (p.type === 'coin' && d < reach) { p.x += (dx / d) * 420 * dt; p.y += (dy / d) * 420 * dt; }
      if (d > pl.r + (p.type === 'chest' ? 22 : 14)) continue;
      this.pickups.splice(i, 1);
      if (p.type === 'coin') { this.coins += p.v * this.greed; this.emit('coin', {}); }
      else if (p.type === 'samosa') { pl.hp = Math.min(pl.maxHp, pl.hp + 30); this.emit('heal', { amount: 30 }); }
      else if (p.type === 'strainer') { for (var g = 0; g < this.gems.length; g++) this.gems[g].mag = true; this.emit('magnet', {}); }
      else if (p.type === 'chest') { this.openChest(p.boss); return; }
    }
  };

  /* ---------- level-ups ---------- */

  P.buildPool = function () {
    var pool = [], self = this;
    this.weapons.forEach(function (w) {
      if (!w.evolved && w.level < KK.WEAPON_MAX) pool.push({ kind: 'weapon', id: w.id, level: w.level + 1 });
    });
    if (this.weapons.length < C.WEAPON_SLOTS) {
      KK.WEAPONS.forEach(function (wd) { if (!self.weaponById(wd.id)) pool.push({ kind: 'weapon', id: wd.id, level: 1, isNew: true }); });
    }
    this.passiveOrder.forEach(function (id) {
      if (self.passives[id] < KK.PASSIVE_MAX) pool.push({ kind: 'passive', id: id, level: self.passives[id] + 1 });
    });
    if (this.passiveOrder.length < C.PASSIVE_SLOTS) {
      KK.PASSIVES.forEach(function (pd) { if (!self.passives[pd.id]) pool.push({ kind: 'passive', id: pd.id, level: 1, isNew: true }); });
    }
    return pool;
  };

  P.rollOffer = function () {
    var pool = U.shuffle(this.buildPool(), this.rng);
    // favour upgrading what you already own a little
    pool.sort(function (a, b) { return (a.isNew ? 1 : 0) - (b.isNew ? 1 : 0) + (Math.random() - 0.5) * 1.6; });
    var offer = pool.slice(0, 3);
    if (!offer.length) offer = [{ kind: 'coins', id: 'coins' }, { kind: 'heal', id: 'heal' }];
    return offer;
  };

  P.openLevelUp = function () {
    this.state = 'levelup';
    this.offer = this.rollOffer();
    this.emit('levelup', { offer: this.offer, level: this.level - this.pendingLevels + 1 });
  };

  P.reroll = function () {
    if (this.state !== 'levelup' || this.rerolls <= 0) return false;
    this.rerolls--;
    this.offer = this.rollOffer();
    this.emit('levelup', { offer: this.offer, level: this.level - this.pendingLevels + 1, reroll: true });
    return true;
  };

  P.choose = function (opt) {
    if (this.state !== 'levelup') return;
    this.applyOption(opt);
    this.pendingLevels--;
    this.emit('upgrade', { opt: opt });
    if (this.pendingLevels > 0) this.openLevelUp();
    else this.state = 'play';
  };

  P.applyOption = function (opt) {
    if (opt.kind === 'weapon') {
      var w = this.weaponById(opt.id);
      if (!w) this.addWeapon(opt.id);
      else w.level = Math.min(KK.WEAPON_MAX, w.level + 1);
    } else if (opt.kind === 'passive') {
      if (!this.passives[opt.id]) { this.passives[opt.id] = 1; this.passiveOrder.push(opt.id); }
      else this.passives[opt.id] = Math.min(KK.PASSIVE_MAX, this.passives[opt.id] + 1);
      this.recalc();
    } else if (opt.kind === 'coins') {
      this.coins += 25;
    } else if (opt.kind === 'heal') {
      this.player.hp = this.player.maxHp;
    }
  };

  /* ---------- chests ---------- */

  P.openChest = function (big) {
    var res = { items: [], coins: Math.round((10 + this.rng() * 15) * (big ? 2 : 1) * this.greed) };
    this.coins += res.coins;
    // 1. evolve if possible
    for (var i = 0; i < this.weapons.length; i++) {
      var w = this.weapons[i];
      if (!w.evolved && w.level >= KK.WEAPON_MAX && this.passives[w.def.evo]) {
        w.evolved = true;
        this.stats.evolved++;
        res.items.push({ kind: 'evolve', id: w.id, name: w.def.evoName });
        this.emit('evolve', { id: w.id, name: w.def.evoName });
        break;
      }
    }
    // 2. otherwise (or for bosses, as well) upgrade things you own
    var extra = res.items.length ? (big ? 2 : 0) : (big ? 3 : 1);
    for (var k = 0; k < extra; k++) {
      var pool = this.buildPool().filter(function (o) { return !o.isNew; });
      if (!pool.length) break;
      var o = pool[Math.floor(this.rng() * pool.length)];
      this.applyOption(o);
      res.items.push(o);
    }
    this.chestResult = res;
    this.state = 'chest';
    this.emit('chest', res);
  };

  P.closeChest = function () {
    if (this.state !== 'chest') return;
    this.chestResult = null;
    this.state = 'play';
  };

  /* ---------- death, revive, victory ---------- */

  P.die = function () {
    if (this.revives > 0) {
      this.revives--;
      var pl = this.player;
      pl.hp = Math.round(pl.maxHp * 0.5);
      pl.iframes = 2.5;
      var self = this;
      this.query(pl.x, pl.y, 260, function (e) {
        var dx = e.x - pl.x, dy = e.y - pl.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < 260) self.hurtEnemy(e, 999, (dx / d) * 700, (dy / d) * 700, 'revive');
      });
      this.emit('revive', {});
      return;
    }
    this.player.hp = 0;
    this.state = 'over';
    this.emit('gameover', {});
  };

  P.continueEndless = function () {
    if (this.state !== 'won') return;
    this.endless = true;
    this.state = 'play';
  };

  P.summary = function () {
    return {
      time: this.time, kills: this.kills, level: this.level, coins: Math.floor(this.coins),
      won: this.won, endless: this.endless, char: this.char.id, stage: this.stage.id,
      evolved: this.stats.evolved
    };
  };

  KK.Game = Game;
})();
