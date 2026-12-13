// The score is generated in build.mjs. The clock and display work without audio.
(function () {
  'use strict';
  const device = document.getElementById('bm16');
  if (!device) return;
  const { steps, bpm, voices } = JSON.parse(document.getElementById('bm16-data').textContent);
  const beat = 60 / bpm;
  const tick = beat / 4;
  const one = selector => device.querySelector(selector);
  const all = selector => [...device.querySelectorAll(selector)];
  const pads = all('.pad');
  const meter = all('.meter i');
  const roll = all('.roll i');
  const play = one('#play');
  const loop = one('#loop');
  const sound = one('#sound');
  const story = one('#story');
  const mixer = one('.mix-toggle');
  const tapes = [...document.querySelectorAll('.tape audio')];
  const rows = new Map(voices.map(id => {
    const el = all('.voice').find(row => row.dataset.voice === id);
    return [id, { el, cells: el.querySelectorAll('.cell'), muted: false }];
  }));

  let current = steps.length - 1;
  let queued = null;
  let audible = true;
  let context;
  let synth;
  let run;
  const now = () => performance.now() / 1000;

  // The pickup belongs to the full loop, never a preview or a queued jump.
  function notesAt(step, n) {
    const notes = step.ticks[n];
    if (step !== steps[steps.length - 1] || (loop.value === 'all' && !run?.preview && queued === null)) return notes;
    return notes.filter(note => !note.pickup);
  }

  function select(i) {
    const step = steps[i];
    for (const index of [current, i]) {
      const selected = index === i;
      pads[index].classList.toggle('is-lit', selected);
      pads[index].setAttribute('aria-pressed', String(selected));
      meter[index].classList.toggle('current', selected);
      for (const row of rows.values()) row.cells[index].classList.toggle('cur', selected);
    }
    current = i;
    one('#lcd-step').textContent = 'Step ' + String(i + 1).padStart(2, '0') + '/' + steps.length;
    one('#lcd-main').textContent = step.year + ' ' + step.company;
    one('#lcd-sub').textContent = step.city + '. ' + step.event;
    story.href = '#' + step.story;
    story.textContent = 'My role at ' + step.company;
    for (const [n, bar] of roll.entries()) {
      const notes = notesAt(step, n);
      const lead = notes.find(e => ['pluck', 'dub', 'arp'].includes(e.kind));
      bar.style.height = (lead ? 50 + (lead.note - 60) * 1.7 : notes.length ? 36 : 14) + '%';
    }
  }

  function announce() {
    one('#selection').textContent = one('#lcd-main').textContent + '. ' + one('#lcd-sub').textContent;
  }

  function queue(index) {
    if (queued !== null) pads[queued].classList.remove('queued');
    queued = index;
    if (index !== null) {
      pads[index].classList.add('queued');
      one('#selection').textContent = 'Next beat, ' + steps[index].year;
    }
  }

  function controls() {
    const playing = !!run && !run.preview;
    play.setAttribute('aria-pressed', String(playing));
    play.setAttribute('aria-label', playing ? 'Stop the sequence' :
      'Play the sequence' + (audible ? ', with sound' : ', silently'));
    one('#play-text').textContent = playing ? 'Stop' : 'Play';
    loop.parentElement.dataset.mode = loop.value;
    one('#loop-text').textContent = loop.selectedOptions[0].textContent;
    sound.setAttribute('aria-pressed', String(audible));
    one('#sound-state').textContent = audible ? 'Sound on' : 'Sound off';
  }

  function light(i, n) {
    const jumped = queued === i && n === 0;
    if (jumped) queue(null);
    if (i !== current || jumped) select(i);
    if (jumped) announce();
    roll.forEach((bar, index) => bar.classList.toggle('lit', index === n));
    // Show which of the four beats is playing without flashing the entire pad.
    pads[i].style.setProperty('--progress', ((Math.floor(n / 4) + 1) * 25) + '%');
    const notes = steps[i].ticks[n];
    for (const [id, row] of rows) {
      row.el.classList.toggle('hit', !row.muted && notes.some(note => note.voice === id));
    }
  }

  function enableAudio() {
    if (!audible) return;
    try {
      if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== 'running') context.resume().catch(() => {});
      if (!synth) synth = createInstrument(context, beat);
    } catch {
      audible = false;
      sound.disabled = true;
      sound.title = 'Audio unavailable in this browser';
      controls();
    }
  }

  function stop(natural = false) {
    if (run) {
      clearInterval(run.timer);
      run = null;
      device.classList.remove('is-playing');
      roll.forEach(bar => bar.classList.remove('lit'));
      for (const row of rows.values()) row.el.classList.remove('hit');
      announce();
    }
    if (natural && synth) {
      const tail = synth;
      setTimeout(() => {
        if (synth === tail) {
          tail.release();
          synth = null;
        }
      }, beat * 3000);
    }
    if (!natural && synth) {
      synth.release();
      synth = null;
    }
    queue(null);
    controls();
  }

  // Convert a time on the page clock to the audio clock. currentTime moves in
  // blocks, so a fresh reading for every note shifts each one by a few
  // milliseconds. Hold one offset per run and only nudge it.
  function audioTime(r, when) {
    const offset = context.currentTime - now();
    if (context.state !== 'running' || r.offset === undefined || offset < r.offset - 0.03) r.offset = offset;
    else r.offset = Math.max(offset, r.offset - 0.0003);
    return Math.max(context.currentTime, when + r.offset);
  }

  // Plan only the next few milliseconds of sound. Keep the performance clock
  // independent so a suspended AudioContext cannot freeze the lights.
  function schedule(r) {
    const time = now();
    if (r.next < time - tick) r.next = time + 0.015;
    while (r.next <= time + 0.1) {
      const when = r.next;
      if (queued !== null && r.n % 4 === 0) {
        r.pass = 0;
        r.i = queued;
        r.n = 0;
      } else if (r.n === 16) {
        const next = nextBar(r.i, steps.length, loop.value, r.preview);
        if (next === null) {
          // Keep polling until the actual boundary so the last beat can
          // still accept a jump or a loop while the audio is scheduled ahead.
          if (time >= when) stop(true);
          return;
        }
        // Continue on the same clock and audio bus so echoes cross the seam.
        r.pass = loop.value === 'year' ? (r.pass + 1) % 4 : 0;
        r.i = next;
        r.n = 0;
      }
      const i = r.i, n = r.n;
      const step = steps[i];
      const swing = step.era === 0 && n % 2 ? 0.014 : 0;
      const wait = Math.max(0, when + swing - now());
      // Schedule the downbeat even while mobile browsers are resuming audio.
      if (audible && synth && (context.state === 'running' || r.first)) {
        const at = audioTime(r, when + swing);
        for (const event of loopNotes(notesAt(step, n), r.pass, n)) {
          if (!rows.get(event.voice)?.muted) synth.play(event, at);
        }
      }
      setTimeout(() => { if (run === r) light(i, n); }, wait * 1000);
      r.first = false;
      r.n++;
      r.next += tick;
    }
  }

  function start(i, { preview = false } = {}) {
    stop();
    tapes.forEach(t => t.pause());
    enableAudio();
    const r = { i, n: 0, pass: 0, first: true, next: now() + 0.035, preview };
    run = r;
    select(i);
    announce();
    r.timer = setInterval(() => schedule(r), 20);
    device.classList.add('is-playing');
    controls();
    schedule(r);
  }

  play.addEventListener('click', () => {
    if (run && !run.preview) stop();
    else start(loop.value === 'year' ? current : 0);
  });
  loop.addEventListener('change', () => {
    if (run?.preview && loop.value === 'year') run.preview = false;
    select(current);
    controls();
  });
  pads.forEach((pad, i) => pad.addEventListener('click', () => {
    if (!run || run.preview) start(i, { preview: loop.value !== 'year' });
    else queue(i);
  }));
  story.addEventListener('click', () => stop());
  sound.addEventListener('click', () => {
    audible = !audible;
    if (run && audible) enableAudio();
    if (synth) synth.volume(audible);
    controls();
  });
  mixer.addEventListener('click', () => {
    mixer.setAttribute('aria-expanded', String(mixer.getAttribute('aria-expanded') !== 'true'));
  });
  for (const row of rows.values()) {
    const btn = row.el.querySelector('.mute');
    btn.addEventListener('click', () => {
      row.muted = !row.muted;
      row.el.classList.toggle('is-muted', row.muted);
      btn.setAttribute('aria-pressed', String(row.muted));
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  tapes.forEach(t => t.addEventListener('play', () => {
    stop();
    tapes.forEach(other => { if (other !== t) other.pause(); });
  }));
  select(current);
  controls();
})();

function nextBar(index, count, mode, preview) {
  if (preview) return null;
  if (mode === 'year') return index;
  if (index + 1 < count) return index + 1;
  return mode === 'all' ? 0 : null;
}

// A held year has a four-bar pattern. Answer the melody an octave lower,
// leave a little space, then play a pickup into the next downbeat.
function loopNotes(notes, pass, tick) {
  if (pass === 1 && tick >= 6) {
    return notes.map(e => e.kind === 'pluck' || e.kind === 'dub'
      ? { ...e, note: e.note - 12, level: e.level * 0.85 } : e);
  }
  if (pass === 2 && tick >= 8) {
    return notes.filter(e => e.kind !== 'kick' && e.kind !== 'bass');
  }
  if (pass === 3 && tick >= 13 && !notes.some(e => e.kind === 'snare')) {
    return [...notes, { kind: 'snare', note: 0, level: 0.22 + (tick - 13) * 0.18 }];
  }
  return notes;
}

// One output bus per performance. A short fade also silences already scheduled
// notes and echoes when a visitor plays a different pad or stops the track.
function createInstrument(ac, beat) {
  const master = ac.createGain();
  const compressor = ac.createDynamicsCompressor();
  compressor.threshold.value = -13;
  compressor.ratio.value = 4;
  compressor.knee.value = 10;
  master.gain.value = 0.82;
  master.connect(compressor);
  compressor.connect(ac.destination);
  const music = ac.createGain();
  music.connect(master);
  const delay = ac.createDelay(2);
  delay.delayTime.value = 0.75 * beat;
  const echo = ac.createGain();
  echo.gain.value = 0.26;
  delay.connect(echo);
  echo.connect(music);
  echo.connect(delay);
  const noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const hz = note => 440 * 2 ** ((note - 69) / 12);

  function envelope(source, t, length, level, target, attack = 0.006) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(g);
    g.connect(target);
    return g;
  }
  function tone(type, f, t, length, level, cutoff, attack) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = f;
    let source = osc;
    if (cutoff) {
      const filter = ac.createBiquadFilter();
      filter.frequency.setValueAtTime(cutoff, t);
      filter.frequency.exponentialRampToValueAtTime(cutoff * 0.38, t + length * 0.65);
      osc.connect(filter);
      source = filter;
    }
    const gain = envelope(source, t, length, level, music, attack);
    osc.start(t);
    osc.stop(t + length + 0.01);
    return gain;
  }
  function drum(t, from, to, length, level) {
    const osc = ac.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + 0.055);
    envelope(osc, t, length, level, master, 0.002);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }
  function hiss(t, freq, length, level) {
    const s = ac.createBufferSource();
    s.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = freq > 5000 ? 'highpass' : 'bandpass';
    f.frequency.value = freq;
    s.connect(f);
    envelope(f, t, length, level, master, 0.001);
    s.start(t);
    s.stop(t + length + 0.005);
  }
  function play({ kind, note, level: v }, t) {
    const f = hz(note);
    switch (kind) {
      case 'kick':
        drum(t, 175, 49, 0.42, 0.83 * v);
        hiss(t, 3200, 0.02, 0.14 * v);
        music.gain.setValueAtTime(0.48, t);
        music.gain.linearRampToValueAtTime(1, t + 0.19);
        break;
      case 'bass':
        tone('triangle', f, t, 0.51, 0.38 * v, 480);
        tone('sine', f * 2, t, 0.28, 0.10 * v);
        break;
      case 'pluck':
        tone('triangle', f, t, 0.74, 0.21 * v, 3600).connect(delay);
        tone('sine', f * 2, t, 0.20, 0.05 * v);
        break;
      case 'dub': tone('sawtooth', f, t, 0.49, 0.16 * v, 1450).connect(delay); break;
      case 'stab': tone('sawtooth', f, t, 0.35, 0.087 * v, 2350); break;
      case 'pad':
        tone('sawtooth', f * 0.996, t, beat * 5, 0.058 * v, 1450, 0.16);
        tone('triangle', f * 1.004, t, beat * 5, 0.056 * v, 0, 0.21);
        break;
      case 'arp': tone('triangle', f, t, 0.32, 0.12 * v, 3800).connect(delay); break;
      case 'wood': drum(t, 385, 214, 0.19, 0.19 * v); break;
      case 'rim': tone('square', 805, t, 0.075, 0.115 * v, 2100); break;
      case 'click': hiss(t, 4700, 0.055, 0.09 * v); break;
      case 'hat': hiss(t, 7150, 0.14, 0.21 * v); break;
      case 'snare': hiss(t, 1950, 0.18, 0.29 * v); break;
      case 'clap':
        for (const offset of [0, 0.013, 0.026]) hiss(t + offset, 1480, offset ? 0.17 : 0.06, 0.23 * v);
        break;
    }
  }
  function volume(on) {
    master.gain.setTargetAtTime(on ? 0.82 : 0, ac.currentTime, 0.006);
  }
  function release() {
    volume(false);
    setTimeout(() => { echo.disconnect(); compressor.disconnect(); }, 90);
  }
  return { play, release, volume };
}
