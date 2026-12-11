/* Kettle Knight - movement input from keyboard, gamepad, mouse and touch. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});

  var I = {
    keys: {}, touch: null, mouse: null, padIndex: null,
    stick: { active: false, ox: 0, oy: 0, x: 0, y: 0 },
    onPause: function () {}, onConfirm: function () {}, padButtonsPrev: []
  };

  I.init = function (canvas) {
    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      I.keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
      if (k === 'escape' || k === 'p') I.onPause();
    });
    window.addEventListener('keyup', function (e) { I.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', function () { I.keys = {}; I.stick.active = false; I.mouse = null; });

    // Touch / pen: a floating joystick wherever you put your thumb.
    // Mouse: hold the left button and the hero walks toward the cursor.
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') { I.mouse = { x: e.clientX, y: e.clientY }; return; }
      I.stick.active = true; I.stick.id = e.pointerId;
      I.stick.ox = e.clientX; I.stick.oy = e.clientY; I.stick.x = e.clientX; I.stick.y = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') { if (I.mouse) { I.mouse.x = e.clientX; I.mouse.y = e.clientY; } return; }
      if (I.stick.active && e.pointerId === I.stick.id) {
        I.stick.x = e.clientX; I.stick.y = e.clientY;
        // drag the base along if the thumb wanders far
        var dx = I.stick.x - I.stick.ox, dy = I.stick.y - I.stick.oy, d = Math.sqrt(dx * dx + dy * dy), max = 70;
        if (d > max) { I.stick.ox = I.stick.x - (dx / d) * max; I.stick.oy = I.stick.y - (dy / d) * max; }
      }
    });
    function end(e) {
      if (e.pointerType === 'mouse') { I.mouse = null; return; }
      if (e.pointerId === I.stick.id) I.stick.active = false;
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('gamepadconnected', function (e) { I.padIndex = e.gamepad.index; });
    window.addEventListener('gamepaddisconnected', function () { I.padIndex = null; });
  };

  I.pad = function () {
    if (!navigator.getGamepads) return null;
    var pads = navigator.getGamepads();
    if (I.padIndex != null && pads[I.padIndex]) return pads[I.padIndex];
    for (var i = 0; i < pads.length; i++) if (pads[i]) { I.padIndex = i; return pads[i]; }
    return null;
  };

  // Returns {x, y} with length up to 1.
  I.move = function () {
    var k = I.keys, x = 0, y = 0;
    if (k.a || k.arrowleft) x -= 1;
    if (k.d || k.arrowright) x += 1;
    if (k.w || k.arrowup) y -= 1;
    if (k.s || k.arrowdown) y += 1;
    if (x || y) { var l = Math.sqrt(x * x + y * y); return { x: x / l, y: y / l }; }

    var pad = I.pad();
    if (pad) {
      var ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      if (pad.buttons[14] && pad.buttons[14].pressed) ax = -1;
      if (pad.buttons[15] && pad.buttons[15].pressed) ax = 1;
      if (pad.buttons[12] && pad.buttons[12].pressed) ay = -1;
      if (pad.buttons[13] && pad.buttons[13].pressed) ay = 1;
      var m = Math.sqrt(ax * ax + ay * ay);
      if (m > 0.2) return { x: ax / Math.max(1, m), y: ay / Math.max(1, m) };
    }

    if (I.stick.active) {
      var dx = I.stick.x - I.stick.ox, dy = I.stick.y - I.stick.oy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) { var s = Math.min(1, d / 50); return { x: (dx / d) * s, y: (dy / d) * s }; }
    }
    if (I.mouse) {
      var mx = I.mouse.x - window.innerWidth / 2, my = I.mouse.y - window.innerHeight / 2, md = Math.sqrt(mx * mx + my * my);
      if (md > 12) return { x: mx / md, y: my / md };
    }
    return { x: 0, y: 0 };
  };

  // Gamepad Start = pause, A = confirm (checked once per frame).
  I.pollButtons = function () {
    var pad = I.pad();
    if (!pad) return;
    var prev = I.padButtonsPrev;
    var start = pad.buttons[9] && pad.buttons[9].pressed;
    var a = pad.buttons[0] && pad.buttons[0].pressed;
    if (start && !prev[9]) I.onPause();
    if (a && !prev[0]) I.onConfirm();
    I.padButtonsPrev = { 9: start, 0: a };
  };

  I.drawStick = function (ctx, dpr) {
    if (!I.stick.active) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(I.stick.ox, I.stick.oy, 55, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.7;
    var dx = I.stick.x - I.stick.ox, dy = I.stick.y - I.stick.oy, d = Math.sqrt(dx * dx + dy * dy), s = Math.min(1, 55 / (d || 1));
    ctx.beginPath(); ctx.arc(I.stick.ox + dx * s, I.stick.oy + dy * s, 24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  };

  KK.Input = I;
})();
