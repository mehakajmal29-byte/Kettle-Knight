/* Kettle Knight - every character, bug and item, drawn in code once at start-up
   and stored as small images (sprites) so the game can draw hundreds per frame. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});

  var S = 2; // sprites are drawn at 2x for sharpness, then shown at half size
  var OUT = '#1d1428';
  var cache = {};

  function make(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
    var g = c.getContext('2d');
    g.scale(S, S);
    g.translate(w / 2, h / 2);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g);
    c.w = w; c.h = h;
    return c;
  }

  function whiteOf(src) {
    var c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    var g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.fillRect(0, 0, c.width, c.height);
    c.w = src.w; c.h = src.h;
    return c;
  }

  function ell(g, x, y, rx, ry, fill, stroke, lw) {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); }
  }

  function eye(g, x, y, r, lx, ly, angry) {
    ell(g, x, y, r, r * 1.15, '#ffffff', OUT, 1.3);
    ell(g, x + (lx || 0) * r * 0.35, y + (ly || 0) * r * 0.35, r * 0.55, r * 0.62, OUT);
    ell(g, x + (lx || 0) * r * 0.35 + r * 0.2, y - r * 0.25, r * 0.2, r * 0.2, '#ffffff');
    if (angry) {
      g.strokeStyle = OUT; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x - r * 1.1, y - r * 1.5); g.lineTo(x + r * 0.9, y - r * 0.9); g.stroke();
    }
  }

  function wings(g, x, y, len, wid, up, color) {
    g.save();
    g.fillStyle = color || 'rgba(210,235,255,0.55)';
    g.strokeStyle = 'rgba(29,20,40,0.5)'; g.lineWidth = 1;
    var a = up ? -0.9 : -0.3;
    [-1, 1].forEach(function (s) {
      g.save(); g.translate(x, y); g.rotate(a * s + (s < 0 ? Math.PI : 0) * 0);
      g.beginPath(); g.ellipse(s * len * 0.5, -len * 0.25, len * 0.55, wid, a * s * 0.4, 0, Math.PI * 2);
      g.fill(); g.stroke(); g.restore();
    });
    g.restore();
  }

  function legs(g, x, y, n, spread, len, color) {
    g.strokeStyle = color || OUT; g.lineWidth = 1.6;
    for (var i = 0; i < n; i++) {
      var lx = x - spread / 2 + (spread / (n - 1 || 1)) * i;
      g.beginPath(); g.moveTo(lx, y); g.lineTo(lx + (i % 2 ? 2 : -2), y + len); g.stroke();
    }
  }

  /* ---------- bugs ---------- */

  var BUGS = {
    mosquito: function (g, f) {
      wings(g, 2, -4, 14, 5, f);
      g.strokeStyle = OUT; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-6, 2); g.lineTo(-10, 10); g.moveTo(0, 3); g.lineTo(0, 11); g.moveTo(5, 2); g.lineTo(9, 10); g.stroke();
      ell(g, 5, 0, 7, 4, '#7b6b84', OUT, 1.5);
      g.strokeStyle = 'rgba(29,20,40,0.45)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(3, -3); g.lineTo(3, 3); g.moveTo(7, -3); g.lineTo(7, 3); g.stroke();
      ell(g, -5, -1, 5.5, 5, '#8e7c98', OUT, 1.5);
      g.strokeStyle = OUT; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(-17, 3); g.stroke();
      eye(g, -6, -2, 2.8, -0.6, 0.2);
    },
    beetle: function (g, f) {
      legs(g, -2, 4, 3, 16, 6 + (f ? 1 : -1));
      g.strokeStyle = OUT; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-12, -7); g.quadraticCurveTo(-17, -14, -19, -10); g.moveTo(-12, -4); g.quadraticCurveTo(-18, -6, -20, -2); g.stroke();
      ell(g, -11, -1, 6, 5.5, '#253a36', OUT, 1.6);
      var grd = g.createLinearGradient(0, -12, 0, 10);
      grd.addColorStop(0, '#47a097'); grd.addColorStop(1, '#1f514c');
      ell(g, 3, 0, 13, 11, grd, OUT, 2);
      g.strokeStyle = OUT; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-9, 0); g.lineTo(16, 0); g.stroke();
      ell(g, 3, -6, 6, 2.5, 'rgba(255,255,255,0.35)');
      eye(g, -12, -2, 2.4, -0.6, 0);
    },
    locust: function (g, f) {
      g.strokeStyle = '#3d5a12'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(4, 2); g.lineTo(f ? 12 : 10, -6); g.lineTo(f ? 15 : 17, 8); g.stroke();
      legs(g, -3, 4, 2, 8, 6, '#3d5a12');
      ell(g, 3, 0, 12, 5, '#9cc63c', OUT, 1.6);
      g.fillStyle = '#c9b071'; g.strokeStyle = OUT; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(6, -3, 10, 3, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
      ell(g, -10, -1, 6, 5, '#b4dc4e', OUT, 1.6);
      g.strokeStyle = OUT; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-13, -5); g.quadraticCurveTo(-18, -13, -12, -15); g.stroke();
      eye(g, -11, -2, 2.6, -0.5, 0);
    },
    moth: function (g, f) {
      var wy = f ? -2 : 2;
      g.fillStyle = '#d8c39a'; g.strokeStyle = OUT; g.lineWidth = 1.5;
      [-1, 1].forEach(function (s) {
        g.beginPath(); g.ellipse(s * 9, wy - 2, 10, 8, s * 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(s * 7, wy + 7, 6, 5, s * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
        ell(g, s * 10, wy - 2, 3, 3, '#7a5c3a');
        ell(g, s * 10, wy - 2, 1.3, 1.3, '#f3e3b8');
      });
      ell(g, 0, 2, 4.5, 10, '#b59c6e', OUT, 1.5);
      g.strokeStyle = OUT; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-2, -8); g.quadraticCurveTo(-6, -15, -9, -14); g.moveTo(2, -8); g.quadraticCurveTo(6, -15, 9, -14); g.stroke();
      eye(g, -2.2, -5, 2, 0, 0.3); eye(g, 2.2, -5, 2, 0, 0.3);
    },
    wasp: function (g, f) {
      wings(g, 2, -5, 14, 4.5, f);
      g.strokeStyle = OUT; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-2, 3); g.lineTo(-4, 10); g.moveTo(3, 3); g.lineTo(3, 10); g.stroke();
      var grd = g.createLinearGradient(0, 0, 18, 0);
      grd.addColorStop(0, '#ffcc33'); grd.addColorStop(1, '#ffb300');
      ell(g, 8, 1, 9, 6, grd, OUT, 1.6);
      g.fillStyle = OUT;
      g.fillRect(5, -4, 2.2, 10); g.fillRect(10, -4, 2.2, 10);
      g.beginPath(); g.moveTo(16, 0); g.lineTo(22, 2); g.lineTo(16, 4); g.fill();
      ell(g, -2, 0, 4, 3.5, '#2b2233', OUT, 1.2);
      ell(g, -8, -1, 5, 4.6, '#ffcc33', OUT, 1.5);
      eye(g, -9, -2, 2.4, -0.6, 0, true);
    },
    stink: function (g, f) {
      legs(g, 0, 8, 3, 24, 6 + (f ? 1 : 0));
      g.fillStyle = '#8b8a3d'; g.strokeStyle = OUT; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-20, -8); g.lineTo(20, -8); g.quadraticCurveTo(22, 14, 0, 22); g.quadraticCurveTo(-22, 14, -20, -8); g.fill(); g.stroke();
      g.fillStyle = '#a7a64e';
      g.beginPath(); g.moveTo(-12, -6); g.lineTo(12, -6); g.lineTo(0, 12); g.closePath(); g.fill();
      ell(g, 0, -12, 10, 6, '#6f6e2e', OUT, 2);
      eye(g, -5, -13, 3, 0, 0.3, true); eye(g, 5, -13, 3, 0, 0.3, true);
      ell(g, -10, 8, 2.5, 2.5, '#d4e36a'); ell(g, 10, 8, 2.5, 2.5, '#d4e36a');
    },
    baron: function (g, f) {
      legs(g, -2, 18, 3, 50, 10 + (f ? 2 : 0));
      var grd = g.createLinearGradient(0, -40, 0, 30);
      grd.addColorStop(0, '#8c5ad8'); grd.addColorStop(1, '#3c2373');
      ell(g, 8, 4, 38, 30, grd, OUT, 3.5);
      g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.moveTo(-22, 4); g.lineTo(44, 4); g.stroke();
      ell(g, 8, -12, 18, 6, 'rgba(255,255,255,0.3)');
      ell(g, -30, 2, 16, 14, '#2c1d47', OUT, 3);
      eye(g, -34, -1, 6, -0.4, 0.2, true);
      g.strokeStyle = '#ffd166'; g.lineWidth = 2.2; g.beginPath(); g.arc(-26, 0, 6.5, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-20, 3); g.lineTo(-16, 16); g.stroke();
      g.fillStyle = '#1b1022'; g.strokeStyle = OUT; g.lineWidth = 2;
      g.fillRect(-42, -36, 22, 20); g.strokeRect(-42, -36, 22, 20);
      g.fillRect(-48, -18, 34, 5); g.strokeRect(-48, -18, 34, 5);
      g.fillStyle = '#ff4fa3'; g.fillRect(-42, -22, 22, 4);
    },
    warden: function (g, f) {
      wings(g, 6, -14, 40, 13, f, 'rgba(220,240,255,0.5)');
      var grd = g.createLinearGradient(0, 0, 50, 0);
      grd.addColorStop(0, '#ffcc33'); grd.addColorStop(1, '#ff9f1a');
      ell(g, 20, 4, 27, 18, grd, OUT, 3);
      g.fillStyle = OUT; g.fillRect(10, -12, 5, 32); g.fillRect(24, -12, 5, 32);
      g.beginPath(); g.moveTo(45, 0); g.lineTo(62, 6); g.lineTo(45, 12); g.fill();
      ell(g, -8, 0, 12, 10, '#2b2233', OUT, 2.5);
      ell(g, -26, -2, 16, 14, '#ffcc33', OUT, 3);
      eye(g, -30, -3, 6, -0.4, 0.1, true);
      g.fillStyle = '#b9c2d0'; g.strokeStyle = OUT; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-42, -10); g.quadraticCurveTo(-26, -34, -10, -10); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ff4fa3'; g.beginPath(); g.moveTo(-26, -24); g.quadraticCurveTo(-18, -44, -6, -40); g.quadraticCurveTo(-16, -30, -26, -24); g.fill(); g.stroke();
    },
    queen: function (g, f) {
      g.fillStyle = '#c0283d'; g.strokeStyle = OUT; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-10, -20); g.quadraticCurveTo(40, -40, 70, 30); g.quadraticCurveTo(30, 40, -10, 20); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#3d5a12'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(10, 10); g.lineTo(f ? 40 : 34, -24); g.lineTo(f ? 48 : 56, 30); g.stroke();
      var grd = g.createLinearGradient(-60, 0, 60, 0);
      grd.addColorStop(0, '#d9f36a'); grd.addColorStop(1, '#7fae22');
      ell(g, 10, 4, 48, 20, grd, OUT, 3.5);
      g.fillStyle = '#e8c766'; g.strokeStyle = OUT; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(18, -8, 40, 10, -0.08, 0, Math.PI * 2); g.fill(); g.stroke();
      ell(g, -42, -2, 24, 20, '#c3e655', OUT, 3.5);
      eye(g, -48, -6, 8, -0.5, 0.2, true);
      g.fillStyle = '#ffd166'; g.strokeStyle = '#8a4b00'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-60, -20); g.lineTo(-58, -40); g.lineTo(-50, -28); g.lineTo(-42, -46); g.lineTo(-34, -28); g.lineTo(-26, -40); g.lineTo(-24, -20); g.closePath(); g.fill(); g.stroke();
      ell(g, -42, -26, 3.5, 3.5, '#ff4fa3');
      g.strokeStyle = OUT; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-56, -14); g.quadraticCurveTo(-76, -34, -66, -50); g.stroke();
    }
  };

  var BUG_SIZE = { mosquito: [40, 30], beetle: [46, 34], locust: [42, 32], moth: [46, 40], wasp: [50, 32], stink: [52, 50], baron: [110, 90], warden: [140, 96], queen: [170, 120] };

  /* ---------- heroes ---------- */

  function hero(id, body, trim, f) {
    return function (g) {
      var step = f ? 1.5 : -1.5;
      // feet
      ell(g, -7, 17 + (f ? -1 : 0), 5, 3, '#3a2a3d', OUT, 1.4);
      ell(g, 7, 17 + (f ? 0 : -1), 5, 3, '#3a2a3d', OUT, 1.4);
      if (id === 'kettle') {
        g.strokeStyle = OUT; g.lineWidth = 2;
        g.fillStyle = trim;
        g.beginPath(); g.moveTo(14, 4); g.quadraticCurveTo(26, 2, 28, -10); g.lineTo(24, -10); g.quadraticCurveTo(22, -2, 13, -1); g.closePath(); g.fill(); g.stroke();
        var grd = g.createLinearGradient(0, -14, 0, 16);
        grd.addColorStop(0, '#9ff3ea'); grd.addColorStop(1, body);
        g.fillStyle = grd;
        g.beginPath(); g.moveTo(-14, -8); g.quadraticCurveTo(0, -16, 14, -8); g.quadraticCurveTo(20, 6, 14, 15); g.lineTo(-14, 15); g.quadraticCurveTo(-20, 6, -14, -8); g.fill(); g.stroke();
        g.strokeStyle = trim; g.lineWidth = 3;
        g.beginPath(); g.arc(0, -14, 12, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        ell(g, 0, -12, 13, 4, trim, OUT, 2);
        ell(g, 0, -16, 3.5, 3, '#ffd166', OUT, 1.5);
        g.fillStyle = '#ff4f6d'; g.strokeStyle = OUT; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(1, -18); g.quadraticCurveTo(10, -30, 16, -24); g.quadraticCurveTo(8, -22, 3, -16); g.closePath(); g.fill(); g.stroke();
        ell(g, -6, -3, 4, 6, 'rgba(255,255,255,0.35)');
        eye(g, -4, 2, 3.4, 0.6, 0); eye(g, 6, 2, 3.4, 0.6, 0);
        ell(g, -9, 8, 2.6, 1.6, 'rgba(255,111,168,0.6)');
      } else if (id === 'teacup') {
        ell(g, 0, 13, 18, 4.5, '#fff1f6', OUT, 2);
        g.strokeStyle = OUT; g.lineWidth = 2;
        g.fillStyle = body;
        g.beginPath(); g.arc(15, 2, 6, -Math.PI / 2, Math.PI / 2); g.lineWidth = 4; g.strokeStyle = OUT; g.stroke();
        g.lineWidth = 2.5; g.strokeStyle = trim; g.stroke();
        g.lineWidth = 2; g.strokeStyle = OUT;
        g.beginPath(); g.moveTo(-15, -8); g.lineTo(15, -8); g.quadraticCurveTo(14, 10, 0, 12); g.quadraticCurveTo(-14, 10, -15, -8); g.fill(); g.stroke();
        ell(g, 0, -8, 15, 3.5, '#a0522d', OUT, 1.6);
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(-8, -0.5); g.lineTo(8, -0.5); g.stroke();
        g.fillStyle = trim; g.strokeStyle = OUT; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(-14, -12); g.lineTo(-20, -18); g.lineTo(-19, -8); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-14, -12); g.lineTo(-8, -19); g.lineTo(-9, -9); g.closePath(); g.fill(); g.stroke();
        eye(g, -4, 1, 3.2, 0.6, 0); eye(g, 6, 1, 3.2, 0.6, 0);
        ell(g, -9, 6, 2.5, 1.5, 'rgba(255,79,163,0.55)');
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(4, -14); g.quadraticCurveTo(8, -20, 3, -24); g.quadraticCurveTo(-1, -28, 4, -32); g.stroke();
      } else if (id === 'samovar') {
        var gr = g.createLinearGradient(-14, 0, 14, 0);
        gr.addColorStop(0, trim); gr.addColorStop(0.4, '#ffe08a'); gr.addColorStop(1, body);
        g.fillStyle = gr; g.strokeStyle = OUT; g.lineWidth = 2;
        g.fillRect(-4, -30, 8, 10); g.strokeRect(-4, -30, 8, 10);
        g.beginPath(); g.moveTo(-12, -20); g.lineTo(12, -20); g.quadraticCurveTo(18, 0, 12, 14); g.lineTo(-12, 14); g.quadraticCurveTo(-18, 0, -12, -20); g.fill(); g.stroke();
        ell(g, 0, -20, 13, 3.5, trim, OUT, 1.8);
        g.fillStyle = trim; g.fillRect(12, 4, 9, 3); g.strokeRect(12, 4, 9, 3);
        g.fillRect(19, 6, 3, 5); g.strokeRect(19, 6, 3, 5);
        eye(g, -4, -4, 3.2, 0.6, 0); eye(g, 6, -4, 3.2, 0.6, 0);
        g.fillStyle = OUT;
        g.beginPath(); g.moveTo(1, 2); g.quadraticCurveTo(-6, 0, -10, 6); g.quadraticCurveTo(-4, 4, 1, 5); g.quadraticCurveTo(6, 4, 12, 6); g.quadraticCurveTo(8, 0, 1, 2); g.fill();
      } else {
        g.fillStyle = body; g.strokeStyle = OUT; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-15, -10); g.lineTo(15, -10); g.lineTo(11, 15); g.lineTo(-11, 15); g.closePath(); g.fill(); g.stroke();
        ell(g, 0, -10, 15, 4, '#8a4a22', OUT, 1.8);
        ell(g, 0, -10, 11, 2.6, '#c98d5a');
        g.strokeStyle = trim; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-13, 6); g.lineTo(13, 6); g.stroke();
        g.fillStyle = '#ffd166'; g.strokeStyle = OUT; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(-15, -6); g.lineTo(15, -6); g.lineTo(14, -2); g.lineTo(-14, -2); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-15, -5); g.lineTo(-22, -10); g.lineTo(-20, -2); g.closePath(); g.fill(); g.stroke();
        eye(g, -4, 3, 3.2, 0.6, 0); eye(g, 6, 3, 3.2, 0.6, 0);
        ell(g, -9, 9, 2.5, 1.5, 'rgba(255,111,168,0.5)');
      }
      void step;
    };
  }

  /* ---------- items ---------- */

  var ITEMS = {
    sugar: [22, 22, function (g) {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#8fa6c9'; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect ? g.roundRect(-8, -8, 16, 16, 3) : g.rect(-8, -8, 16, 16); g.fill(); g.stroke();
      g.fillStyle = '#e3ecff'; g.fillRect(-8, 3, 16, 5);
      g.fillStyle = '#ffffff'; g.fillRect(-4, -5, 3, 3);
    }],
    sugarEvo: [22, 22, function (g) {
      g.fillStyle = '#ffe1f0'; g.strokeStyle = '#ff6fa8'; g.lineWidth = 2;
      g.beginPath(); g.roundRect ? g.roundRect(-8, -8, 16, 16, 3) : g.rect(-8, -8, 16, 16); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; g.fillRect(-4, -5, 3, 3);
    }],
    pod: [24, 24, function (g) {
      g.fillStyle = '#7cc04a'; g.strokeStyle = '#2f5a1c'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(0, 0, 10, 6.5, 0.4, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-7, -2); g.quadraticCurveTo(0, 2, 7, 3); g.stroke();
    }],
    biscuit: [30, 30, function (g) {
      ell(g, 0, 0, 13, 13, '#e2a55b', '#7a4a1c', 2);
      ell(g, 0, 0, 10, 10, null, 'rgba(122,74,28,0.5)', 1.2);
      g.fillStyle = '#7a4a1c';
      [[-4, -4], [4, -4], [0, 0], [-4, 4], [4, 4]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 1.4, 0, Math.PI * 2); g.fill(); });
    }],
    rusk: [44, 30, function (g) {
      g.fillStyle = '#d98f3f'; g.strokeStyle = '#6a3a12'; g.lineWidth = 2;
      g.beginPath(); g.roundRect ? g.roundRect(-18, -9, 36, 18, 6) : g.rect(-18, -9, 36, 18); g.fill(); g.stroke();
      g.fillStyle = '#f2c27a'; g.fillRect(-14, -6, 28, 5);
    }],
    gem0: [20, 20, leaf('#8ef0ff', '#1d6a7a')],
    gem1: [22, 22, leaf('#d39bff', '#5a2a8a')],
    gem2: [26, 26, leaf('#ffcf40', '#8a5a00')],
    coin: [20, 20, function (g) {
      ell(g, 0, 0, 8, 8, '#ffd166', '#8a5a00', 2);
      ell(g, 0, 0, 5, 5, null, '#c98a16', 1.3);
      ell(g, -2, -3, 2, 1.4, '#fff4c2');
    }],
    samosa: [30, 28, function (g) {
      g.fillStyle = '#e8a83f'; g.strokeStyle = '#7a4a1c'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -11); g.lineTo(13, 10); g.lineTo(-13, 10); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(122,74,28,0.6)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(0, 9); g.stroke();
      ell(g, -4, 2, 1.5, 1.5, '#fff1c9');
    }],
    strainer: [32, 26, function (g) {
      g.strokeStyle = '#6b6f7a'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 0); g.lineTo(18, -6); g.stroke();
      ell(g, -2, 0, 10, 10, '#c9ced8', '#4b4f5a', 2);
      g.strokeStyle = 'rgba(75,79,90,0.6)'; g.lineWidth = 1;
      for (var i = -6; i <= 6; i += 3) { g.beginPath(); g.moveTo(-2 + i, -8); g.lineTo(-2 + i, 8); g.stroke(); g.beginPath(); g.moveTo(-10, i); g.lineTo(6, i); g.stroke(); }
    }],
    chest: [40, 34, function (g) {
      g.fillStyle = '#8a4a22'; g.strokeStyle = OUT; g.lineWidth = 2;
      g.fillRect(-16, -4, 32, 18); g.strokeRect(-16, -4, 32, 18);
      g.fillStyle = '#a65d2c';
      g.beginPath(); g.moveTo(-16, -4); g.quadraticCurveTo(0, -18, 16, -4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffd166'; g.fillRect(-16, -2, 32, 3); g.fillRect(-3, -8, 6, 12);
      g.strokeRect(-3, -8, 6, 12);
    }]
  };

  function leaf(fill, dark) {
    return function (g) {
      g.fillStyle = fill; g.strokeStyle = dark; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(8, -2, 0, 8); g.quadraticCurveTo(-8, -2, 0, -8); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke();
      ell(g, -2, -3, 1.4, 2, 'rgba(255,255,255,0.6)');
    };
  }

  /* ---------- build everything ---------- */

  var SPR = {
    build: function () {
      Object.keys(BUGS).forEach(function (k) {
        var sz = BUG_SIZE[k];
        var f0 = make(sz[0], sz[1], function (g) { BUGS[k](g, 0); });
        var f1 = make(sz[0], sz[1], function (g) { BUGS[k](g, 1); });
        cache['bug_' + k] = [f0, f1];
        cache['bugw_' + k] = [whiteOf(f0), whiteOf(f1)];
      });
      KK.CHARACTERS.forEach(function (ch) {
        cache['hero_' + ch.id] = [make(64, 76, hero(ch.id, ch.body, ch.trim, 0)), make(64, 76, hero(ch.id, ch.body, ch.trim, 1))];
      });
      Object.keys(ITEMS).forEach(function (k) {
        var it = ITEMS[k];
        cache['item_' + k] = make(it[0], it[1], it[2]);
      });
    },
    get: function (key) { return cache[key]; },
    // draw a sprite centred at (x, y) in world units
    draw: function (ctx, img, x, y, flip, scale) {
      var w = img.w * (scale || 1), h = img.h * (scale || 1);
      if (flip) {
        ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    },
    heroCanvas: function (id, size) {
      // a stand-alone picture of a hero for menus
      var src = cache['hero_' + id][0];
      var c = document.createElement('canvas');
      c.width = c.height = size;
      var g = c.getContext('2d');
      // the hero fills the middle of its sprite, so zoom in on it
      var s = size / 46;
      g.drawImage(src, (size - 64 * s) / 2, (size - 76 * s) / 2 - size * 0.02, 64 * s, 76 * s);
      return c;
    }
  };

  KK.SPR = SPR;
})();
