/* BM-16 career sequencer.
   Reads its pattern from the JSON in #bm16-data (generated from site.config.json).
   Every sound is synthesized with the Web Audio API. There are no audio files. */
(function () {
  'use strict';

  var dataEl = document.getElementById('bm16-data');
  var device = document.getElementById('bm16');
  if (!dataEl || !device) return;

  var D = JSON.parse(dataEl.textContent);
  var steps = D.steps;
  var voices = D.voices;
  var N = steps.length;
  var beat = 60 / (D.bpm || 122);

  var pads = [].slice.call(device.querySelectorAll('.pad'));
  var playBtn = document.getElementById('play');
  var playText = document.getElementById('play-text');
  var lcdStep = document.getElementById('lcd-step');
  var lcdMain = document.getElementById('lcd-main');
  var lcdSub = document.getElementById('lcd-sub');

  var story = document.getElementById('story');
  var sound = document.getElementById('sound');
  var selection = document.getElementById('selection');
  var audible = true;
  var mixerToggle = device.querySelector('.mix-toggle');
  var meter = mixerToggle.querySelectorAll('.meter i');
  mixerToggle.addEventListener('click', function () {
    var expanded = mixerToggle.getAttribute('aria-expanded') === 'true';
    mixerToggle.setAttribute('aria-expanded', String(!expanded));
  });
  var rows = {};
  voices.forEach(function (v) {
    var el = device.querySelector('.voice[data-voice="' + v.id + '"]');
    if (!el) return;
    rows[v.id] = { el: el, cells: [].slice.call(el.querySelectorAll('.cell')), btn: el.querySelector('.mute'), muted: false };
  });

  var cur = N - 1;
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function show(i) {
    var prev = cur;
    cur = i;
    var s = steps[i];
    meter[prev].classList.remove('current');
    meter[i].classList.add('current');
    if (pads[prev]) { pads[prev].classList.remove('is-lit'); pads[prev].setAttribute('aria-pressed', 'false'); }
    if (pads[i]) { pads[i].classList.add('is-lit'); pads[i].setAttribute('aria-pressed', 'true'); }
    Object.keys(rows).forEach(function (id) {
      var c = rows[id].cells;
      if (c[prev]) c[prev].classList.remove('cur');
      if (c[i]) c[i].classList.add('cur');
    });
    lcdStep.textContent = 'Step ' + pad2(i + 1) + '/' + N;
    lcdMain.textContent = s.year + ' ' + s.company;
    lcdSub.textContent = s.city + '. ' + s.event;
    if (!timer) {
      story.href = '#' + s.story;
      story.textContent = 'My role at ' + s.company;
      selection.textContent = lcdMain.textContent + '. ' + lcdSub.textContent;
    }
  }

  function labelPlay() {
    playBtn.setAttribute('aria-label', timer ? 'Stop the sequence' :
      'Play the sequence' + (audible ? ', with sound' : ', silently'));
  }

  sound.addEventListener('click', function () {
    audible = !audible;
    sound.setAttribute('aria-pressed', String(audible));
    document.getElementById('sound-state').textContent = audible ? 'Sound on' : 'Sound off';
    if (master) master.gain.setTargetAtTime(audible ? 0.8 : 0, ac.currentTime, 0.005);
    labelPlay();
  });

  story.addEventListener('click', function (event) {
    if (timer) {
      event.preventDefault();
      stop();
    }
  });

  /* ---------- Sound ---------- */
  // Chords: [bass MIDI note, [chord MIDI notes]]
  var CHORDS = {
    Am: [45, [57, 60, 64]],
    Am7: [45, [57, 60, 64, 67]],
    C: [48, [55, 60, 64]],
    Dm: [38, [57, 62, 65]],
    Em: [40, [55, 59, 64]],
    F: [41, [57, 60, 65]],
    G: [43, [55, 59, 62]]
  };
  var ac = null, master = null, pump = null, delay = null, noise = null;
  var timer = null, nextTime = 0, nextStep = 0;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function ensureAudio() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch (e) { ac = null; return null; }
    var comp = ac.createDynamicsCompressor();
    comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = audible ? 0.8 : 0; master.connect(comp);
    pump = ac.createGain(); pump.connect(master);
    delay = ac.createDelay(1); delay.delayTime.value = beat * 0.75;
    var fb = ac.createGain(); fb.gain.value = 0.35;
    delay.connect(fb); fb.connect(delay); delay.connect(pump);
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }

  // Browsers start audio suspended until a tap or click. A refusal must not break the page.
  function wake() { try { var p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }

  function tone(type, f, t, dur, vol, cutoff) {
    var o = ac.createOscillator(); o.type = type; o.frequency.value = f;
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cutoff) {
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff;
      o.connect(lp); lp.connect(g);
    } else { o.connect(g); }
    g.connect(pump);
    o.start(t); o.stop(t + dur + 0.05);
    return g;
  }

  function noiseHit(t, dur, vol, type, freq) {
    var src = ac.createBufferSource(); src.buffer = noise;
    var f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    var g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function kick(t) {
    var o = ac.createOscillator(); var g = ac.createGain();
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.32);
    // Duck everything else on each kick, so the chords pump.
    pump.gain.cancelScheduledValues(t);
    pump.gain.setValueAtTime(0.3, t);
    pump.gain.linearRampToValueAtTime(1, t + 0.28);
  }

  var SOUNDS = {
    clap: function (t, notes) {
      noiseHit(t, 0.16, 0.38, 'bandpass', 1600);
      notes.forEach(function (n) { tone('sawtooth', mtof(n), t, 0.3, 0.1, 2200); });
    },
    hats: function (t) {
      noiseHit(t + beat / 4, 0.03, 0.1, 'highpass', 8000);
      noiseHit(t + 3 * beat / 4, 0.03, 0.1, 'highpass', 8000);
    },
    rim: function (t) {
      tone('triangle', 620, t + 3 * beat / 4, 0.07, 0.3, 0);
      tone('square', 930, t + 3 * beat / 4, 0.04, 0.08, 0);
    },
    pads: function (t, notes) {
      notes.forEach(function (n, k) { tone('sawtooth', mtof(n) * (k % 2 ? 1.004 : 0.996), t, beat * 0.98, 0.07, 1300); });
    },
    arp: function (t, notes) {
      [notes[0] + 12, notes[2] + 12, notes[1] + 24, notes[2] + 12].forEach(function (n, k) {
        tone('triangle', mtof(n), t + k * beat / 4, 0.16, 0.16, 0).connect(delay);
      });
    }
  };

  // One step = one beat = one year.
  function hit(i, t) {
    var ch = CHORDS[steps[i].chord] || CHORDS.Am;
    kick(t);
    noiseHit(t + beat / 2, 0.05, 0.22, 'highpass', 7000);
    tone('sawtooth', mtof(ch[0]), t + beat / 2, 0.2, 0.32, 700);
    voices.forEach(function (v) {
      var r = rows[v.id];
      if (!v.pattern[i] || (r && r.muted)) return;
      var fn = SOUNDS[v.sound];
      if (fn) fn(t, ch[1]);
    });
  }

  function schedule() {
    if (ac) {
      if (nextTime < ac.currentTime - 0.2) nextTime = ac.currentTime + 0.05;
      while (nextTime < ac.currentTime + 0.15) {
        if (audible) hit(nextStep, nextTime);
        later(nextStep, (nextTime - ac.currentTime) * 1000);
        nextStep = (nextStep + 1) % N;
        nextTime += beat;
      }
    } else {
      // No Web Audio: still run the lights.
      var now = Date.now() / 1000;
      if (now >= nextTime) { show(nextStep); nextStep = (nextStep + 1) % N; nextTime = now + beat; }
    }
  }
  function later(i, ms) {
    var run = timer;
    setTimeout(function () { if (timer === run) show(i); }, Math.max(0, ms));
  }

  function start() {
    if (timer) return;
    pauseTapes();
    ensureAudio();
    if (ac && ac.state === 'suspended') wake();
    nextStep = 0;
    nextTime = ac ? ac.currentTime + 0.1 : 0;
    timer = setInterval(schedule, 25);
    device.classList.add('is-playing');
    playBtn.setAttribute('aria-pressed', 'true');
    labelPlay();
    playText.textContent = 'Stop';
    story.textContent = 'Pause to read';
    story.href = '#bm16';
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer); timer = null;
    device.classList.remove('is-playing');
    playBtn.setAttribute('aria-pressed', 'false');
    labelPlay();
    playText.textContent = 'Play';
    show(cur);
  }

  playBtn.addEventListener('click', function () { if (timer) stop(); else start(); });

  pads.forEach(function (p, i) {
    p.addEventListener('click', function () {
      stop();
      show(i);
      if (!audible) return;
      pauseTapes();
      if (!ensureAudio()) return;
      if (ac.state === 'suspended') wake();
      hit(i, ac.currentTime + 0.03);
    });
  });

  Object.keys(rows).forEach(function (id) {
    var r = rows[id];
    if (!r.btn) return;
    r.btn.addEventListener('click', function () {
      r.muted = !r.muted;
      r.el.classList.toggle('is-muted', r.muted);
      r.btn.setAttribute('aria-pressed', r.muted ? 'true' : 'false');
    });
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });

  /* ---------- Line in: only one thing plays at a time ---------- */
  var tapes = [].slice.call(document.querySelectorAll('.tape audio'));
  function pauseTapes() { tapes.forEach(function (a) { if (!a.paused) a.pause(); }); }
  tapes.forEach(function (a) {
    a.addEventListener('play', function () {
      stop();
      tapes.forEach(function (b) { if (b !== a && !b.paused) b.pause(); });
    });
  });

  show(cur);
})();
