/* Kettle Knight - draws the world, effects and the in-game HUD. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});
  var U = KK.U, SPR = KK.SPR;
  var FONT = 'Fredoka, "Trebuchet MS", "Segoe UI", sans-serif';
  var TAU = Math.PI * 2;

  var R = {
    canvas: null, ctx: null, dpr: 1, W: 0, H: 0, zoom: 1, camX: 0, camY: 0,
    tiles: {}, parts: [], texts: [], rings: [], bolts: [], shake: 0, flash: 0, flashRGB: '255,255,255',
    quality: 'high', numbers: true, shakeOn: true, fireflies: []
  };

  R.init = function (canvas) {
    R.canvas = canvas;
    R.ctx = canvas.getContext('2d', { alpha: false });
    for (var i = 0; i < 40; i++) R.fireflies.push({ x: Math.random(), y: Math.random(), ph: Math.random() * TAU, sp: 0.2 + Math.random() * 0.5 });
    R.resize();
  };

  R.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    R.dpr = Math.min(window.devicePixelRatio || 1, R.quality === 'low' ? 1 : 2);
    R.W = w; R.H = h;
    R.canvas.width = Math.round(w * R.dpr); R.canvas.height = Math.round(h * R.dpr);
    R.canvas.style.width = w + 'px'; R.canvas.style.height = h + 'px';
    // show roughly the same amount of world on every screen
    R.zoom = U.clamp(Math.sqrt(w * h) / Math.sqrt(1280 * 720), 0.55, 1.6) * 1.6;
    R.vignette = null;
  };

  R.viewSize = function () { return { w: R.W / R.zoom, h: R.H / R.zoom }; };

  /* ---------- ground tile ---------- */

  R.tile = function (stage) {
    if (R.tiles[stage.id]) return R.tiles[stage.id];
    var S = 512, c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    g.fillStyle = stage.ground[0]; g.fillRect(0, 0, S, S);
    var rnd = U.makeRng(U.hashString(stage.id));
    for (var i = 0; i < 900; i++) {
      g.fillStyle = rnd() < 0.5 ? stage.ground[1] : stage.ground[2];
      g.globalAlpha = 0.35 + rnd() * 0.4;
      var r = 1 + rnd() * 3;
      g.beginPath(); g.arc(rnd() * S, rnd() * S, r, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    if (stage.id === 'garden') {
      // soil furrows between sparse rows of tea bushes, plus a few stones and flowers
      for (var fr = 0; fr < 4; fr++) {
        g.fillStyle = 'rgba(70,52,34,0.45)';
        g.fillRect(0, fr * 128 + 92, S, 22);
      }
      for (var st = 0; st < 26; st++) {
        g.fillStyle = rnd() < 0.5 ? '#6b6457' : '#59534a';
        g.beginPath(); g.ellipse(rnd() * S, rnd() * S, 3 + rnd() * 4, 2 + rnd() * 3, 0, 0, TAU); g.fill();
      }
      for (var fl = 0; fl < 40; fl++) {
        g.fillStyle = ['#f6a6c8', '#fff3a0', '#ffffff'][Math.floor(rnd() * 3)];
        g.globalAlpha = 0.7; g.beginPath(); g.arc(rnd() * S, rnd() * S, 1.6, 0, TAU); g.fill(); g.globalAlpha = 1;
      }
      for (var row = 0; row < 4; row++) {
        var y = row * 128 + 50;
        for (var b = 0; b < 5; b++) {
          if (rnd() < 0.3) continue;
          var x = b * 104 + (row % 2) * 52 + rnd() * 14;
          bush(g, x, y, 17 + rnd() * 6, stage.bush, rnd);
          if (x < 30) bush(g, x + S, y, 18, stage.bush, rnd);
          if (x > S - 30) bush(g, x - S, y, 18, stage.bush, rnd);
        }
      }
    } else {
      // cobblestones + little lanterns
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
      for (var yy = 0; yy < S; yy += 32) {
        for (var xx = (yy / 32) % 2 ? 16 : 0; xx < S; xx += 32) {
          g.beginPath(); g.roundRect ? g.roundRect(xx + 2, yy + 2, 28, 28, 7) : g.rect(xx + 2, yy + 2, 28, 28); g.stroke();
        }
      }
      for (var l = 0; l < 5; l++) {
        var lx = rnd() * S, ly = rnd() * S;
        var grd = g.createRadialGradient(lx, ly, 2, lx, ly, 70);
        grd.addColorStop(0, 'rgba(255,190,90,0.35)'); grd.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = grd; g.fillRect(lx - 70, ly - 70, 140, 140);
        g.fillStyle = '#ff9f43'; g.strokeStyle = '#3a1f10'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(lx, ly, 8, 11, 0, 0, TAU); g.fill(); g.stroke();
      }
    }
    R.tiles[stage.id] = c;
    return c;
  };

  function bush(g, x, y, r, col, rnd) {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(x, y + r * 0.55, r * 1.1, r * 0.4, 0, 0, TAU); g.fill();
    var base = U.hexToRgb(col);
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * TAU, d = r * 0.45;
      g.fillStyle = U.rgb(U.shade(base, (rnd() - 0.5) * 0.3));
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r * 0.55, 0, TAU); g.fill();
    }
    g.fillStyle = U.rgb(U.shade(base, 0.15));
    g.beginPath(); g.arc(x - r * 0.15, y - r * 0.2, r * 0.5, 0, TAU); g.fill();
  }

  /* ---------- effects ---------- */

  R.clearFx = function () { R.parts.length = 0; R.texts.length = 0; R.rings.length = 0; R.bolts.length = 0; R.shake = 0; R.flash = 0; };

  R.burst = function (x, y, color, n, speed, size, life) {
    var cap = R.quality === 'low' ? 250 : 600;
    for (var i = 0; i < n; i++) {
      if (R.parts.length >= cap) R.parts.shift();
      var a = Math.random() * TAU, sp = speed * (0.3 + Math.random() * 0.7);
      R.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.6), color: color });
    }
  };
  R.ring = function (x, y, r, color, dur, w) { R.rings.push({ x: x, y: y, r: r, color: color, life: 0, max: dur || 0.35, w: w || 6 }); };
  R.number = function (x, y, n, color, size) {
    if (!R.numbers) return;
    if (R.texts.length > 70) R.texts.shift();
    R.texts.push({ x: x + (Math.random() - 0.5) * 14, y: y, str: String(Math.round(n)), color: color || '#ffffff', size: size || 15, life: 0, max: 0.55 });
  };
  R.label = function (x, y, str, color, size, life) {
    R.texts.push({ x: x, y: y, str: str, color: color, size: size, life: 0, max: life || 1.2, label: true });
  };
  R.bolt = function (pts, evo) {
    var jag = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      jag.push(a);
      for (var k = 1; k < 4; k++) {
        var t = k / 4;
        jag.push({ x: U.lerp(a.x, b.x, t) + (Math.random() - 0.5) * 18, y: U.lerp(a.y, b.y, t) + (Math.random() - 0.5) * 18 });
      }
    }
    jag.push(pts[pts.length - 1]);
    R.bolts.push({ pts: jag, life: 0, max: 0.22, evo: evo });
  };
  R.doShake = function (a) { if (R.shakeOn) R.shake = Math.min(20, Math.max(R.shake, a)); };
  R.doFlash = function (a, rgb) { R.flash = Math.max(R.flash, a); R.flashRGB = rgb || '255,255,255'; };

  R.updateFx = function (dt) {
    var i, p;
    for (i = R.parts.length - 1; i >= 0; i--) {
      p = R.parts[i]; p.life += dt;
      if (p.life >= p.max) { R.parts.splice(i, 1); continue; }
      var d = Math.exp(-4 * dt); p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = R.texts.length - 1; i >= 0; i--) { p = R.texts[i]; p.life += dt; p.y -= (p.label ? 30 : 50) * dt; if (p.life >= p.max) R.texts.splice(i, 1); }
    for (i = R.rings.length - 1; i >= 0; i--) { p = R.rings[i]; p.life += dt; if (p.life >= p.max) R.rings.splice(i, 1); }
    for (i = R.bolts.length - 1; i >= 0; i--) { p = R.bolts[i]; p.life += dt; if (p.life >= p.max) R.bolts.splice(i, 1); }
    if (R.shake > 0) R.shake = Math.max(0, R.shake - dt * 50);
    if (R.flash > 0) R.flash = Math.max(0, R.flash - dt * 2.5);
  };

  /* ---------- frame ---------- */

  R.draw = function (game, time, opts) {
    var ctx = R.ctx, pl = game.player, z = R.zoom;
    R.camX = pl.x; R.camY = pl.y;
    var sx = R.shake ? (Math.random() - 0.5) * R.shake : 0, sy = R.shake ? (Math.random() - 0.5) * R.shake : 0;
    var vw = R.W / z, vh = R.H / z;
    var left = R.camX - vw / 2, top = R.camY - vh / 2;

    // ground: a tile pre-scaled to screen pixels, so each frame is a plain copy (fast even without a GPU)
    var k = R.dpr * z;
    if (!R.gtile || R.gtileK !== k || R.gtileId !== game.stage.id) {
      var src = R.tile(game.stage), sz = Math.max(64, Math.round(512 * k));
      var gc = document.createElement('canvas'); gc.width = gc.height = sz;
      gc.getContext('2d').drawImage(src, 0, 0, sz, sz);
      R.gtile = gc; R.gtileK = k; R.gtileId = game.stage.id; R.gtileSz = sz;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var tsz = R.gtileSz, cw = R.canvas.width, ch = R.canvas.height;
    var ox = ((((R.W / 2 + sx) * R.dpr - R.camX * k) % tsz) + tsz) % tsz - tsz;
    var oy = ((((R.H / 2 + sy) * R.dpr - R.camY * k) % tsz) + tsz) % tsz - tsz;
    for (var ty = Math.floor(oy); ty < ch; ty += tsz) for (var tx = Math.floor(ox); tx < cw; tx += tsz) ctx.drawImage(R.gtile, tx, ty);

    ctx.setTransform(R.dpr * z, 0, 0, R.dpr * z, R.dpr * (R.W / 2 + sx), R.dpr * (R.H / 2 + sy));
    ctx.translate(-R.camX, -R.camY);

    var inView = function (x, y, m) { return x > left - m && x < left + vw + m && y > top - m && y < top + vh + m; };

    // puddles
    for (var i = 0; i < game.puddles.length; i++) {
      var pd = game.puddles[i];
      if (!inView(pd.x, pd.y, pd.r)) continue;
      var fade = Math.min(1, pd.life / 0.4) * Math.min(1, (pd.max - pd.life) / 0.15 + 0.2);
      ctx.globalAlpha = 0.75 * fade;
      ctx.fillStyle = pd.evo ? '#b86a2a' : '#9a5a22';
      ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.r, pd.r * 0.72, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,150,0.55)';
      for (var bb = 0; bb < 3; bb++) {
        var ba = time * 2 + bb * 2.1 + pd.x;
        ctx.beginPath(); ctx.arc(pd.x + Math.cos(ba) * pd.r * 0.5, pd.y + Math.sin(ba * 1.3) * pd.r * 0.3, 3 + (bb % 2) * 2, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // steam aura
    var steam = game.weaponById('steam');
    if (steam) {
      var ss = game.wstats(steam), SR = ss.radius * game.area;
      var pulse = 0.5 + 0.5 * Math.sin(time * 6);
      var grd = ctx.createRadialGradient(pl.x, pl.y, SR * 0.3, pl.x, pl.y, SR);
      grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.75, 'rgba(230,240,255,' + (0.1 + 0.06 * pulse) + ')'); grd.addColorStop(1, 'rgba(230,240,255,0.22)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(pl.x, pl.y, SR, 0, TAU); ctx.fill();
      ctx.strokeStyle = steam.evolved ? 'rgba(255,170,120,0.45)' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
      ctx.setLineDash([10, 12]); ctx.lineDashOffset = -time * 30;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, SR, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }

    // gems and pickups
    for (i = 0; i < game.gems.length; i++) {
      var gm = game.gems[i];
      if (!inView(gm.x, gm.y, 20)) continue;
      SPR.draw(ctx, SPR.get('item_gem' + gm.kind), gm.x, gm.y + Math.sin(time * 4 + gm.x) * 1.5);
    }
    for (i = 0; i < game.pickups.length; i++) {
      var pk = game.pickups[i];
      if (!inView(pk.x, pk.y, 30)) continue;
      if (pk.type === 'chest') {
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 5);
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(pk.x, pk.y, 28, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      SPR.draw(ctx, SPR.get('item_' + pk.type), pk.x, pk.y + Math.sin(time * 3 + pk.id) * 2);
    }

    // shadows
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (i = 0; i < game.enemies.length; i++) {
      var se = game.enemies[i];
      if (se.dead || !inView(se.x, se.y, 60)) continue;
      ctx.beginPath(); ctx.ellipse(se.x, se.y + se.r * 0.85, se.r * 0.9, se.r * 0.32, 0, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 18, 14, 5, 0, 0, TAU); ctx.fill();

    // enemies (bosses last so they sit on top)
    var frame = Math.floor(time * 9) % 2;
    var bosses = [];
    for (i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (e.dead || !inView(e.x, e.y, 90)) continue;
      if (e.boss || e.elite) { bosses.push(e); continue; }
      drawEnemy(ctx, e, frame);
    }
    for (i = 0; i < bosses.length; i++) {
      var bo = bosses[i];
      if (bo.elite) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#c8e04a'; ctx.beginPath(); ctx.arc(bo.x, bo.y, bo.r + 10 + Math.sin(time * 4) * 3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      if (bo.mode === 'aim') {
        ctx.strokeStyle = 'rgba(255,60,90,' + (0.4 + 0.4 * Math.sin(time * 30)) + ')'; ctx.lineWidth = bo.r * 0.8;
        ctx.beginPath(); ctx.moveTo(bo.x, bo.y); ctx.lineTo(bo.x + (bo.tx / bo.tl) * 420, bo.y + (bo.ty / bo.tl) * 420); ctx.stroke();
      }
      drawEnemy(ctx, bo, frame);
    }

    // player
    var hero = SPR.get('hero_' + game.char.id)[pl.moving ? Math.floor(time * 8) % 2 : 0];
    var blink = pl.iframes > 0 && Math.floor(time * 20) % 2 === 0;
    if (!blink) {
      var bob = pl.moving ? Math.abs(Math.sin(time * 12)) * -2 : Math.sin(time * 3) * 0.8;
      SPR.draw(ctx, hero, pl.x, pl.y - 8 + bob, pl.fx < 0, 0.62);
      if (pl.hurtT > 0) {
        ctx.globalAlpha = pl.hurtT * 2; ctx.fillStyle = '#ff3355';
        ctx.beginPath(); ctx.arc(pl.x, pl.y - 6, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    // health bar under the player
    var hw = 40, frac = U.clamp(pl.hp / pl.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(pl.x - hw / 2 - 1, pl.y + 24, hw + 2, 6);
    ctx.fillStyle = frac > 0.35 ? '#6be36b' : '#ff4f6d'; ctx.fillRect(pl.x - hw / 2, pl.y + 25, hw * frac, 4);

    // orbiting pods
    var orbit = game.weaponById('orbit');
    if (orbit && orbit.pods) {
      var podImg = SPR.get('item_pod');
      for (i = 0; i < orbit.pods.length; i++) {
        var po = orbit.pods[i];
        if (!po) continue;
        ctx.save(); ctx.translate(po.x, po.y); ctx.rotate(po.a + time * 4);
        var ps = (po.r / 10);
        if (orbit.evolved) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#b8ff6b'; ctx.beginPath(); ctx.arc(0, 0, po.r + 6, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.drawImage(podImg, -12 * ps, -12 * ps, 24 * ps, 24 * ps);
        ctx.restore();
      }
    }

    // projectiles
    var sugarImg = SPR.get('item_sugar'), sugarEvo = SPR.get('item_sugarEvo'), bisc = SPR.get('item_biscuit'), rusk = SPR.get('item_rusk');
    for (i = 0; i < game.projectiles.length; i++) {
      var pr = game.projectiles[i];
      if (!inView(pr.x, pr.y, 40)) continue;
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
      var img = pr.kind === 'sugar' ? (pr.evo ? sugarEvo : sugarImg) : (pr.evo ? rusk : bisc);
      var sc = pr.r / (pr.kind === 'sugar' ? 9 : 13);
      ctx.drawImage(img, -img.w / 2 * sc, -img.h / 2 * sc, img.w * sc, img.h * sc);
      ctx.restore();
    }

    // effect layers
    for (i = 0; i < R.rings.length; i++) {
      var rg = R.rings[i], t = rg.life / rg.max;
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = rg.color; ctx.lineWidth = rg.w * (1 - t) + 1;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r * (0.4 + 0.6 * U.easeOutCubic(t)), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < R.bolts.length; i++) {
      var bl = R.bolts[i], ba2 = 1 - bl.life / bl.max;
      ctx.globalAlpha = ba2; ctx.lineJoin = 'round';
      ctx.strokeStyle = bl.evo ? '#ffd166' : '#8fd3ff'; ctx.lineWidth = bl.evo ? 9 : 6;
      ctx.beginPath(); ctx.moveTo(bl.pts[0].x, bl.pts[0].y);
      for (var k = 1; k < bl.pts.length; k++) ctx.lineTo(bl.pts[k].x, bl.pts[k].y);
      ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
    for (i = 0; i < R.parts.length; i++) {
      var p = R.parts[i], pt = p.life / p.max;
      ctx.globalAlpha = 1 - pt; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - pt * 0.5), 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // floating numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < R.texts.length; i++) {
      var tx2 = R.texts[i], tt = tx2.life / tx2.max;
      ctx.globalAlpha = tt > 0.6 ? (1 - tt) / 0.4 : 1;
      ctx.font = '700 ' + tx2.size + 'px ' + FONT;
      ctx.lineWidth = tx2.label ? 6 : 4; ctx.strokeStyle = 'rgba(20,10,30,0.85)';
      ctx.strokeText(tx2.str, tx2.x, tx2.y); ctx.fillStyle = tx2.color; ctx.fillText(tx2.str, tx2.x, tx2.y);
    }
    ctx.globalAlpha = 1;

    // screen-space overlays
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    // fireflies
    if (R.quality !== 'low') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < R.fireflies.length; i++) {
        var ff = R.fireflies[i];
        var fx = ((ff.x * R.W - (R.camX * z) * 0.3) % R.W + R.W) % R.W, fy = ((ff.y * R.H - (R.camY * z) * 0.3 + Math.sin(time * ff.sp + ff.ph) * 20) % R.H + R.H) % R.H;
        ctx.globalAlpha = 0.25 + 0.35 * Math.sin(time * 2 + ff.ph);
        ctx.fillStyle = game.stage.id === 'garden' ? '#fff3a0' : '#ffb86b';
        ctx.beginPath(); ctx.arc(fx, fy, 2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // colour tint + dark edges, pre-drawn once per screen size and stage
    if (!R.vignette || R.vigId !== game.stage.id) {
      var vc = document.createElement('canvas'); vc.width = R.canvas.width; vc.height = R.canvas.height;
      var vx = vc.getContext('2d'); vx.scale(R.dpr, R.dpr);
      vx.fillStyle = game.stage.tint; vx.fillRect(0, 0, R.W, R.H);
      var vg = vx.createRadialGradient(R.W / 2, R.H / 2, Math.min(R.W, R.H) * 0.35, R.W / 2, R.H / 2, Math.max(R.W, R.H) * 0.75);
      vg.addColorStop(0, 'rgba(10,5,25,0)'); vg.addColorStop(1, 'rgba(10,5,25,0.55)');
      vx.fillStyle = vg; vx.fillRect(0, 0, R.W, R.H);
      R.vignette = vc; R.vigId = game.stage.id;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(R.vignette, 0, 0);
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    var lowHp = pl.hp / pl.maxHp;
    if (lowHp < 0.3 && game.state === 'play') {
      ctx.fillStyle = 'rgba(255,30,60,' + (0.12 + 0.08 * Math.sin(time * 6)) * (1 - lowHp / 0.3) + ')';
      ctx.fillRect(0, 0, R.W, R.H);
    }
    if (R.flash > 0) { ctx.fillStyle = 'rgba(' + R.flashRGB + ',' + R.flash * 0.4 + ')'; ctx.fillRect(0, 0, R.W, R.H); }

    R.drawHud(ctx, game, time);
    R.drawPointers(ctx, game, left, top, vw, vh);
  };

  function drawEnemy(ctx, e, frame) {
    var key = e.flash > 0 ? 'bugw_' : 'bug_';
    var img = SPR.get(key + e.type)[frame];
    var sc = e.r / (KK.ENEMIES[e.type].r);
    SPR.draw(ctx, img, e.x, e.y, e.face > 0, sc);
    if (e.slowT > 0) { ctx.fillStyle = 'rgba(160,220,255,0.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill(); }
  }

  /* ---------- HUD ---------- */

  R.drawHud = function (ctx, game, time) {
    var W = R.W, pad = 10;
    // XP bar
    var frac = U.clamp(game.xp / game.xpNext, 0, 1);
    ctx.fillStyle = 'rgba(15,10,30,0.75)'; ctx.fillRect(0, 0, W, 16);
    var grd = ctx.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#5fd068'); grd.addColorStop(1, '#4fc3ff');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W * frac, 16);
    ctx.font = '700 12px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.fillText('LV ' + game.level, W - 8, 8.5);

    // timer
    var t = Math.floor(game.time), mm = Math.floor(t / 60), ss = t % 60;
    ctx.font = '700 30px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15,10,30,0.8)';
    var timeStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    ctx.strokeText(timeStr, W / 2, 22); ctx.fillStyle = game.endless ? '#ff7a9c' : '#ffffff'; ctx.fillText(timeStr, W / 2, 22);

    // kills and coins
    ctx.font = '700 16px ' + FONT; ctx.textAlign = 'right';
    var killStr = U.formatWithCommas(game.kills) + ' bugs';
    ctx.strokeText(killStr, W - pad, 24); ctx.fillStyle = '#ffffff'; ctx.fillText(killStr, W - pad, 24);
    var coinStr = Math.floor(game.coins) + ' coins';
    ctx.strokeText(coinStr, W - pad, 44); ctx.fillStyle = '#ffd166'; ctx.fillText(coinStr, W - pad, 44);

    // weapon + passive icons
    var x = pad, y = 22, s = W < 640 ? 20 : 28;
    for (var i = 0; i < game.weapons.length; i++) {
      var w = game.weapons[i];
      R.icon(ctx, x + i * (s + 4), y, s, w.def.icon, w.evolved ? 'evo' : w.level);
    }
    var ids = game.passiveOrder;
    for (var j = 0; j < ids.length; j++) R.icon(ctx, x + j * (s + 4), y + s + 6, s * 0.8, KK.PASSIVE_BY_ID[ids[j]].icon, game.passives[ids[j]], true);

    // boss bar
    var boss = game.boss;
    if (boss && !boss.dead) {
      var bw = Math.min(520, W - 40), bx = (W - bw) / 2, by = R.H - 46;
      ctx.fillStyle = 'rgba(15,10,30,0.8)'; ctx.fillRect(bx - 3, by - 3, bw + 6, 20);
      ctx.fillStyle = '#ff4f6d'; ctx.fillRect(bx, by, bw * U.clamp(boss.hp / boss.maxHp, 0, 1), 14);
      ctx.font = '700 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.strokeText(KK.ENEMIES[boss.type].name, W / 2, by - 6); ctx.fillStyle = '#ffffff'; ctx.fillText(KK.ENEMIES[boss.type].name, W / 2, by - 6);
    }
  };

  var ICON_COLORS = {
    sugar: '#ffffff', orbit: '#7cc04a', steam: '#cfe3ff', zap: '#8fd3ff', biscuit: '#e2a55b', splash: '#b86a2a',
    sweet: '#ff9ec7', spice: '#c49bff', lid: '#9aa5b8', copper: '#e08a4a', dunk: '#f2c27a', clay: '#d0754a', feet: '#7ef9ff', honey: '#ffcf40', strain: '#c9ced8'
  };
  R.icon = function (ctx, x, y, s, icon, level, passive) {
    ctx.fillStyle = 'rgba(15,10,30,0.75)';
    ctx.strokeStyle = level === 'evo' ? '#ffd166' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = level === 'evo' ? 2.5 : 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, s, s, 6) : ctx.rect(x, y, s, s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ICON_COLORS[icon] || '#fff';
    var cx = x + s / 2, cy = y + s / 2, r = s * 0.28;
    ctx.beginPath();
    if (passive) { ctx.arc(cx, cy, r, 0, TAU); }
    else if (icon === 'sugar') ctx.rect(cx - r, cy - r, r * 2, r * 2);
    else if (icon === 'zap') { ctx.moveTo(cx + r * 0.3, cy - r * 1.2); ctx.lineTo(cx - r * 0.8, cy + r * 0.2); ctx.lineTo(cx, cy + r * 0.2); ctx.lineTo(cx - r * 0.3, cy + r * 1.2); ctx.lineTo(cx + r * 0.8, cy - r * 0.2); ctx.lineTo(cx, cy - r * 0.2); ctx.closePath(); }
    else if (icon === 'orbit') { ctx.ellipse(cx, cy, r * 1.1, r * 0.65, 0.5, 0, TAU); }
    else if (icon === 'splash') { ctx.ellipse(cx, cy + r * 0.3, r * 1.2, r * 0.7, 0, 0, TAU); }
    else ctx.arc(cx, cy, r * 1.05, 0, TAU);
    ctx.fill();
    ctx.font = '700 ' + Math.round(s * 0.36) + 'px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = level === 'evo' ? '#ffd166' : '#ffffff';
    ctx.fillText(level === 'evo' ? '★' : String(level), x + s - 2, y + s);
  };

  // arrows pointing to off-screen chests and bosses
  R.drawPointers = function (ctx, game, left, top, vw, vh) {
    var list = [];
    game.pickups.forEach(function (p) { if (p.type === 'chest') list.push({ x: p.x, y: p.y, c: '#ffd166' }); });
    if (game.boss && !game.boss.dead) list.push({ x: game.boss.x, y: game.boss.y, c: '#ff4f6d' });
    var z = R.zoom;
    list.forEach(function (o) {
      var sx = (o.x - left) * z, sy = (o.y - top) * z;
      if (sx > 0 && sx < R.W && sy > 0 && sy < R.H) return;
      var cx = R.W / 2, cy = R.H / 2, dx = sx - cx, dy = sy - cy;
      var k = Math.min((R.W / 2 - 30) / Math.abs(dx || 1), (R.H / 2 - 30) / Math.abs(dy || 1));
      var px = cx + dx * k, py = cy + dy * k, a = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(px, py); ctx.rotate(a);
      ctx.fillStyle = o.c; ctx.strokeStyle = 'rgba(15,10,30,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    });
  };

  /* ---------- menu backdrop ---------- */

  R.drawMenu = function (time, stage, charId) {
    var ctx = R.ctx;
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    var tile = R.tile(stage);
    var off = (time * 20) % 512;
    for (var y = -512; y < R.H + 512; y += 512) for (var x = -512; x < R.W + 512; x += 512) ctx.drawImage(tile, x - off, y - off * 0.5);
    ctx.fillStyle = 'rgba(15,8,35,0.55)'; ctx.fillRect(0, 0, R.W, R.H);
    var frame = Math.floor(time * 8) % 2;
    // a little parade of bugs chasing the hero across the bottom
    var bx = ((time * 90) % (R.W + 600)) - 300, by = R.H - 70;
    var hero = SPR.get('hero_' + charId)[frame];
    SPR.draw(ctx, hero, bx + 160, by - Math.abs(Math.sin(time * 12)) * 4, false, 1.0);
    ['mosquito', 'beetle', 'locust', 'wasp', 'moth'].forEach(function (k, i) {
      SPR.draw(ctx, SPR.get('bug_' + k)[frame], bx - 20 - i * 52, by + Math.sin(time * 6 + i) * 6, true, 1.1);
    });
  };

  KK.Render = R;
})();
