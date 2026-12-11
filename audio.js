/* Kettle Knight - sound effects and music, synthesised live (no audio files).
   The music is an upbeat loop: a drone, tabla-style drums and a plucked melody. */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});

  var A = { ctx: null, master: null, sfxBus: null, musicBus: null, sfxOn: true, musicOn: true, unlocked: false, last: {}, noise: null, music: null, sfxVol: 0.5, musicVol: 0.3 };

  A.init = function () {
    if (A.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { A.ctx = new AC(); } catch (e) { return; }
    var c = A.ctx;
    var comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    A.master = c.createGain(); A.master.gain.value = 0.9;
    A.sfxBus = c.createGain(); A.sfxBus.gain.value = A.sfxOn ? A.sfxVol : 0;
    A.musicBus = c.createGain(); A.musicBus.gain.value = A.musicOn ? A.musicVol : 0;
    A.sfxBus.connect(comp); A.musicBus.connect(comp); comp.connect(A.master); A.master.connect(c.destination);
    var len = c.sampleRate;
    A.noise = c.createBuffer(1, len, c.sampleRate);
    var d = A.noise.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  };

  A.unlock = function () {
    A.init();
    if (!A.ctx) return;
    if (A.ctx.state !== 'running') A.ctx.resume().catch(function () {}); // 'interrupted' on iPhone after a call or app switch
    A.unlocked = true;
  };
  A.setSfx = function (on) { A.sfxOn = on; if (A.sfxBus) A.sfxBus.gain.value = on ? A.sfxVol : 0; };
  A.setMusic = function (on) { A.musicOn = on; if (A.musicBus && A.ctx) A.musicBus.gain.setTargetAtTime(on ? A.musicVol : 0, A.ctx.currentTime, 0.2); };
  A.duck = function (on) { if (A.musicBus && A.ctx && A.musicOn) A.musicBus.gain.setTargetAtTime(on ? A.musicVol * 0.35 : A.musicVol, A.ctx.currentTime, 0.15); };
  A.suspend = function () { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend().catch(function () {}); };
  A.resume = function () { if (A.ctx && A.ctx.state !== 'running' && A.ctx.state !== 'closed' && A.unlocked) A.ctx.resume().catch(function () {}); };

  function ok(name, gap) {
    if (!A.ctx || !A.sfxOn || A.ctx.state !== 'running') return false;
    var now = A.ctx.currentTime;
    if (gap && A.last[name] && now - A.last[name] < gap) return false;
    A.last[name] = now;
    return true;
  }
  function tone(type, f0, f1, dur, vol, delay, bus) {
    var c = A.ctx, t = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || A.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, type, freq, q, delay, bus) {
    var c = A.ctx, t = c.currentTime + (delay || 0);
    var s = c.createBufferSource(); s.buffer = A.noise;
    var f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1000; f.Q.value = q || 1;
    var g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || A.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  var gemStep = 0, gemT = 0;
  A.sfx = {
    shoot: function () { if (!ok('shoot', 0.07)) return; tone('triangle', 900, 1300, 0.06, 0.05); },
    biscuit: function () { if (!ok('biscuit', 0.15)) return; noise(0.12, 0.08, 'bandpass', 1200, 2); },
    splash: function () { if (!ok('splash', 0.15)) return; noise(0.25, 0.12, 'lowpass', 700, 1); tone('sine', 300, 120, 0.2, 0.06); },
    hit: function () { if (!ok('hit', 0.035)) return; tone('square', 220 + Math.random() * 80, 120, 0.04, 0.025); },
    kill: function () { if (!ok('kill', 0.03)) return; tone('sine', 600 + Math.random() * 300, 1400, 0.07, 0.05); noise(0.05, 0.05, 'highpass', 2500, 1); },
    gem: function (kind) {
      if (!ok('gem', 0.025)) return;
      var now = A.ctx.currentTime;
      gemStep = now - gemT < 0.4 ? Math.min(gemStep + 1, 14) : 0; gemT = now;
      var f = 880 * Math.pow(2, gemStep / 12) * (kind === 2 ? 1.5 : 1);
      tone('sine', f, f, 0.08, 0.05);
    },
    coin: function () { if (!ok('coin', 0.05)) return; tone('square', 1318, 1318, 0.05, 0.03); tone('square', 1760, 1760, 0.08, 0.03, 0.05); },
    hurt: function () { if (!ok('hurt', 0.12)) return; tone('sawtooth', 220, 90, 0.18, 0.1); noise(0.12, 0.1, 'lowpass', 800, 1); },
    levelup: function () { if (!ok('levelup', 0.2)) return; [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone('triangle', f, f, 0.25, 0.09, i * 0.06); }); },
    choose: function () { if (!ok('choose', 0.1)) return; tone('sine', 880, 1760, 0.2, 0.09); },
    chest: function () { if (!ok('chest', 0.3)) return; [392, 494, 587, 784, 988, 1175].forEach(function (f, i) { tone('triangle', f, f, 0.3, 0.08, i * 0.08); }); noise(0.6, 0.08, 'highpass', 4000, 0.5, 0.3); },
    evolve: function () { if (!ok('evolve', 0.5)) return; [262, 330, 392, 523, 659, 784, 1047].forEach(function (f, i) { tone('sawtooth', f, f, 0.4, 0.05, i * 0.07); tone('sine', f * 2, f * 2, 0.4, 0.04, i * 0.07); }); },
    heal: function () { if (!ok('heal', 0.2)) return; tone('sine', 523, 784, 0.3, 0.09); },
    magnet: function () { if (!ok('magnet', 0.3)) return; tone('sine', 300, 1600, 0.5, 0.08); },
    zap: function () { if (!ok('zap', 0.08)) return; for (var i = 0; i < 3; i++) tone('square', 900 + Math.random() * 1500, 200, 0.05, 0.035, i * 0.02); },
    steam: function () { if (!ok('steam', 0.4)) return; noise(0.25, 0.03, 'highpass', 3000, 0.5); },
    blast: function () { if (!ok('blast', 0.3)) return; noise(0.5, 0.25, 'lowpass', 500, 0.6); tone('sine', 120, 40, 0.45, 0.2); },
    boss: function () { if (!ok('boss', 0.5)) return; tone('sawtooth', 98, 49, 1.2, 0.15); tone('sawtooth', 104, 52, 1.2, 0.1); noise(1.0, 0.12, 'lowpass', 300, 1); },
    bossDown: function () { if (!ok('bossDown', 0.5)) return; noise(1.0, 0.35, 'lowpass', 700, 0.6); tone('sine', 150, 40, 1.0, 0.25); [784, 988, 1175, 1568].forEach(function (f, i) { tone('triangle', f, f, 0.4, 0.08, 0.3 + i * 0.08); }); },
    telegraph: function () { if (!ok('telegraph', 0.3)) return; tone('square', 660, 660, 0.1, 0.04); tone('square', 660, 660, 0.1, 0.04, 0.18); },
    rush: function () { if (!ok('rush', 1)) return; noise(1.2, 0.06, 'bandpass', 2400, 3); },
    gameover: function () { if (!ok('gameover', 0.5)) return; [523, 466, 392, 311, 262].forEach(function (f, i) { tone('triangle', f, f * 0.98, 0.45, 0.11, i * 0.17); }); },
    victory: function () { if (!ok('victory', 0.5)) return; [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone('triangle', f, f, 0.35, 0.1, i * 0.12); }); },
    revive: function () { if (!ok('revive', 0.5)) return; [392, 523, 659, 784, 1047].forEach(function (f, i) { tone('sine', f, f, 0.3, 0.1, i * 0.05); }); },
    click: function () { if (!ok('click', 0.04)) return; tone('triangle', 1200, 900, 0.05, 0.06); },
    buy: function () { if (!ok('buy', 0.1)) return; [880, 1108, 1318].forEach(function (f, i) { tone('sine', f, f, 0.18, 0.08, i * 0.05); }); },
    deny: function () { if (!ok('deny', 0.1)) return; tone('square', 220, 180, 0.15, 0.05); },
    achievement: function () { if (!ok('achievement', 0.4)) return; [1047, 1319, 1568, 2093].forEach(function (f, i) { tone('sine', f, f, 0.3, 0.07, i * 0.09); }); }
  };
  A.play = function (name, a) { var fn = A.sfx[name]; if (fn) { try { fn(a); } catch (e) { /* never break the game */ } } };

  /* ---------- music ---------- */
  // A Kafi-flavoured scale (like the Dorian mode) over a D drone.
  var SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
  var PHRASES = [
    [0, 2, 4, 3, 2, 1, 0, -1], [4, 5, 7, 5, 4, 3, 2, 1], [2, 4, 5, 4, 2, -1, 1, 0], [7, 6, 5, 4, 3, 4, 2, -1],
    [0, -1, 2, -1, 4, 3, 2, 0], [5, 4, 5, 7, 8, 7, 5, 4]
  ];
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  A.startMusic = function () {
    if (!A.ctx || A.music) return;
    var bpm = 112, step = 60 / bpm / 2;
    var m = { i: 0, next: A.ctx.currentTime + 0.1, phrase: 0, boss: false };
    A.music = m;
    var c = A.ctx;
    // drone (tanpura-like): two detuned saws through a soft filter
    var df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 700;
    var dg = c.createGain(); dg.gain.value = 0.045;
    df.connect(dg); dg.connect(A.musicBus);
    [50, 57, 62].forEach(function (n, k) {
      var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = (k - 1) * 5;
      o.connect(df); o.start();
    });
    var lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.15; lg.gain.value = 250; lfo.connect(lg); lg.connect(df.frequency); lfo.start();

    function tabla(t, kind, vol) {
      if (kind === 'dha') { // low bayan + high dayan together
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.25);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g); g.connect(A.musicBus); o.start(t); o.stop(t + 0.35);
      }
      var o2 = c.createOscillator(), g2 = c.createGain();
      o2.type = 'triangle'; o2.frequency.setValueAtTime(kind === 'tin' ? 520 : 440, t); o2.frequency.exponentialRampToValueAtTime(kind === 'tin' ? 480 : 400, t + 0.12);
      g2.gain.setValueAtTime(vol * (kind === 'tin' ? 0.5 : 0.7), t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o2.connect(g2); g2.connect(A.musicBus); o2.start(t); o2.stop(t + 0.18);
    }
    function pluck(n, t, vol, dur) {
      var o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'sine'; o.frequency.value = midi(n); o2.frequency.value = midi(n + 12);
      f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(A.musicBus);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }
    // teentaal-ish 16-beat pattern, simplified
    var PATTERN = ['dha', 'na', 'na', 'dha', 'dha', 'na', 'na', 'dha', 'dha', 'tin', 'tin', 'na', 'na', 'dha', 'dha', 'na'];
    function schedule() {
      while (m.next < c.currentTime + 0.25) {
        var t = m.next, i = m.i;
        if (i % 2 === 0) tabla(t, PATTERN[(i / 2) % 16], 0.12);
        else if (Math.random() < 0.35) tabla(t, 'na', 0.05);
        var ph = PHRASES[m.phrase];
        if (i % 2 === 0 || Math.random() < 0.25) {
          var deg = ph[(i >> 1) % 8];
          if (deg >= 0) pluck(SCALE[deg % SCALE.length] + (m.boss ? 0 : 0), t, 0.05, 0.35);
        }
        if (i % 16 === 15) m.phrase = Math.floor(Math.random() * PHRASES.length);
        m.i++;
        m.next += step * (m.boss ? 0.85 : 1);
      }
    }
    m.timer = setInterval(schedule, 50);
    schedule();
  };
  A.setBossMusic = function (on) { if (A.music) A.music.boss = on; };

  KK.Audio = A;
})();
