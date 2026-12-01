// audio.js — tiny WebAudio synth for VOID HARVEST. No audio files: every
// sound is an oscillator burst built at run time, so the game stays offline.
(function () {
  'use strict';
  var ctx = null;
  var muted = false;
  var master = null;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var t = c.currentTime;
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var t = c.currentTime;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var g = c.createGain();
    g.gain.value = vol || 0.4;
    var f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  var Sounds = {
    collect: function (combo) {
      var base = 520 + Math.min(combo, 12) * 45;
      tone(base, 0.12, 'sine', 0.5, base * 1.6);
      tone(base * 2, 0.08, 'triangle', 0.2);
    },
    nova: function () {
      tone(880, 0.1, 'sine', 0.5, 1320);
      setTimeout(function () { tone(1320, 0.14, 'sine', 0.5, 1760); }, 70);
    },
    dash: function () { tone(300, 0.18, 'sawtooth', 0.25, 900); },
    hit: function () { noise(0.35, 0.6); tone(160, 0.3, 'square', 0.35, 40); },
    shield: function () { tone(440, 0.12, 'triangle', 0.4, 660); tone(660, 0.16, 'triangle', 0.35, 880); },
    wave: function () {
      tone(392, 0.12, 'square', 0.25); setTimeout(function () { tone(523, 0.12, 'square', 0.25); }, 110);
      setTimeout(function () { tone(659, 0.2, 'square', 0.3); }, 220);
    },
    over: function () {
      tone(392, 0.25, 'triangle', 0.4, 370); setTimeout(function () { tone(311, 0.25, 'triangle', 0.4, 294); }, 240);
      setTimeout(function () { tone(233, 0.5, 'triangle', 0.4, 110); }, 480);
    },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    unlock: function () { ensure(); },
  };
  window.VoidSounds = Sounds;
})();
