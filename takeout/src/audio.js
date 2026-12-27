/* ============================================================
   Snd — every sound is synthesized with WebAudio, no audio files.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('takeout-muted') === '1'; } catch (e) {}
  let musicTimer = null, musicStep = 0, nextNote = 0, musicOn = false, duck = 1;
  const MUSIC_VOL = 0.34;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.0001; musicBus.connect(master);
    noiseBuf = makeNoise();
    return ctx;
  }

  function init() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!musicOn) {
      musicOn = true; musicStep = 0;
      nextNote = ctx.currentTime + 0.25;
      musicBus.gain.setTargetAtTime(MUSIC_VOL * duck, ctx.currentTime, 0.5);
      musicTimer = setInterval(schedule, 30);
    }
  }

  /* ---------- tiny synth helpers ---------- */
  function tone(o) {
    if (!ctx) return;
    const { f, f2 = null, type = 'sine', dur = 0.15, vol = 0.2, when = 0, attack = 0.006, bus = sfxBus } = o;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t0);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(bus);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  }

  function noiseHit(o) {
    if (!ctx) return;
    const { dur = 0.2, vol = 0.2, f = 1200, f2 = null, q = 1, type = 'bandpass', when = 0, attack = 0.005, bus = sfxBus } = o;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(f, t0);
    flt.Q.value = q;
    if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(bus);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.06);
  }

  /* ---------- bouncy background tune ---------- */
  const MEL = [
    76, 79, 84, 84, 81, 79, 76, 72,
    74, 77, 81, 81, 79, 76, 74, 71,
    72, 76, 79, 84, 83, 81, 79, 76,
    77, 81, 84, 86, 84, 81, 79, 72
  ];
  const BASS_ROOT = [48, 50, 52, 48];
  const BASS_FIFTH = [55, 57, 59, 55];
  const STEP_DUR = 60 / 116 / 2;

  function schedule() {
    if (!ctx || !musicOn) return;
    if (nextNote < ctx.currentTime - 0.25) nextNote = ctx.currentTime + 0.06;
    let guard = 0;
    while (nextNote < ctx.currentTime + 0.14 && guard++ < 8) {
      playStep(musicStep, nextNote);
      nextNote += STEP_DUR;
      musicStep = (musicStep + 1) % 32;
    }
  }

  function playStep(step, t) {
    const when = Math.max(0, t - ctx.currentTime);
    const n = MEL[step];
    if (n) {
      const f = mtof(n);
      tone({ f, dur: 0.22, vol: 0.07, type: 'triangle', when, bus: musicBus, attack: 0.004 });
      tone({ f: f * 2, dur: 0.12, vol: 0.02, type: 'sine', when, bus: musicBus, attack: 0.004 });
    }
    if (step % 2 === 0) {
      const bar = Math.floor(step / 8), idx = step % 8;
      const bn = (idx === 0 || idx === 4) ? BASS_ROOT[bar] : BASS_FIFTH[bar];
      tone({ f: mtof(bn - 12), dur: 0.3, vol: 0.09, type: 'triangle', when, bus: musicBus, attack: 0.008 });
    }
    if (step % 2 === 1) noiseHit({ dur: 0.025, vol: 0.016, f: 5600, q: 1.4, when, bus: musicBus });
  }

  /* ---------- special voices ---------- */
  function bell(f, when, vol) {
    const parts = [[1, 1], [2.01, 0.42], [2.76, 0.28], [4.1, 0.12]];
    parts.forEach(([mul, amp]) => tone({ f: f * mul, dur: 1.15, vol: vol * amp, type: 'sine', when, attack: 0.004 }));
    tone({ f: f * 0.5, dur: 0.7, vol: vol * 0.3, type: 'triangle', when, attack: 0.004 });
  }

  function growl(scale = 1) {
    // soft, cartoony tummy gurgle: wobbling low tone + bubbly blubs
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.3 * scale, t + 0.12);
    out.gain.linearRampToValueAtTime(0.24 * scale, t + 0.38);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.74);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const osc = ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(132, t);
    osc.frequency.linearRampToValueAtTime(106, t + 0.3);
    osc.frequency.linearRampToValueAtTime(120, t + 0.48);
    osc.frequency.linearRampToValueAtTime(94, t + 0.72);
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 12;
    const lg = ctx.createGain(); lg.gain.value = 7;
    lfo.connect(lg); lg.connect(osc.frequency);
    osc.connect(lp); lp.connect(out); out.connect(sfxBus);
    osc.start(t); lfo.start(t); osc.stop(t + 0.8); lfo.stop(t + 0.8);
    tone({ f: 78, f2: 62, dur: 0.6, vol: 0.13 * scale, type: 'sine', attack: 0.14 });
    // three little "blub" bubbles
    [150, 190, 168].forEach((f, i) => tone({ f, f2: f * 1.5, dur: 0.1, vol: 0.085 * scale, type: 'sine', when: 0.07 + i * 0.17 }));
    noiseHit({ dur: 0.55, vol: 0.045 * scale, f: 220, type: 'lowpass', q: 0.5, attack: 0.14 });
  }

  let burpCount = 0;
  function burp() {
    // A natural belch, built the way a voice is: a rough voiced source (sphincter
    // flutter) shaped by two gliding vowel formants, with irregular throat flutter,
    // a lip-release "b" at the start and a second little "urp" swell.
    if (!ctx) return;
    burpCount += 1;
    const t = ctx.currentTime;
    const dur = 1.0 + Math.random() * 0.18;
    const base = 100 + Math.random() * 14;          // 100..114 Hz, low chest register
    const off = Math.random() * 0.6;

    // 1) lip release "b": short low pop + puff of air
    tone({ f: 175 + Math.random() * 25, f2: 66, dur: 0.075, vol: 0.26, type: 'sine' });
    noiseHit({ dur: 0.06, vol: 0.11, f: 720, f2: 300, q: 0.8, when: 0, attack: 0.004 });

    // 2) overall shape: "BUARRRP" with a second swell, then sagging away
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t + 0.028);
    out.gain.linearRampToValueAtTime(0.7, t + 0.08);
    out.gain.linearRampToValueAtTime(0.52, t + 0.24);
    out.gain.linearRampToValueAtTime(0.6, t + 0.38);    // the little "urp"
    out.gain.linearRampToValueAtTime(0.38, t + 0.6);
    out.gain.linearRampToValueAtTime(0.24, t + 0.78);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(sfxBus);

    // 3) irregular throat flutter: band-limited noise wobbling the volume (not a steady sine buzz)
    const am = ctx.createGain(); am.gain.value = 0.78;
    const n1 = ctx.createBiquadFilter(); n1.type = 'lowpass'; n1.frequency.value = 20; n1.Q.value = 0.7;
    const n2 = ctx.createBiquadFilter(); n2.type = 'lowpass'; n2.frequency.value = 20; n2.Q.value = 0.7;
    const nSrc = ctx.createBufferSource(); nSrc.buffer = noiseBuf; nSrc.loop = true;
    const nDepth = ctx.createGain(); nDepth.gain.value = 10;
    nSrc.connect(n1); n1.connect(n2); n2.connect(nDepth); nDepth.connect(am.gain);
    am.connect(out);

    // 4) voiced source with pitch contour: tiny rise, then sag + irregular pitch wobble
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 0.9, t);
    osc.frequency.linearRampToValueAtTime(base * 1.12, t + 0.1);
    osc.frequency.linearRampToValueAtTime(base, t + 0.34);
    osc.frequency.linearRampToValueAtTime(base * 0.72, t + 0.68);
    osc.frequency.linearRampToValueAtTime(base * 0.55, t + dur * 0.96);
    const pF = ctx.createBiquadFilter(); pF.type = 'lowpass'; pF.frequency.value = 9;
    const pSrc = ctx.createBufferSource(); pSrc.buffer = noiseBuf; pSrc.loop = true;
    const pDepth = ctx.createGain(); pDepth.gain.value = 240;   // ~±4 Hz wobble
    pSrc.connect(pF); pF.connect(pDepth); pDepth.connect(osc.frequency);

    // 5) vocal tract: "er" drifting down to "uh", gentle lowpass so it never gets buzzy
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 2.2;
    f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(560, t + 0.36); f1.frequency.linearRampToValueAtTime(410, t + dur * 0.94);
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 3.0;
    f2.frequency.setValueAtTime(1340, t); f2.frequency.linearRampToValueAtTime(1100, t + 0.4); f2.frequency.linearRampToValueAtTime(840, t + dur * 0.94);
    const g1 = ctx.createGain(); g1.gain.value = 1.35;
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.6;
    osc.connect(f1); f1.connect(g1); g1.connect(lp);
    osc.connect(f2); f2.connect(g2); g2.connect(lp);
    lp.connect(am);

    osc.start(t); pSrc.start(t, off); nSrc.start(t, off);
    osc.stop(t + dur + 0.08); pSrc.stop(t + dur + 0.08); nSrc.stop(t + dur + 0.08);

    // 6) breathy throat air and a tiny wet sputter near the tail
    noiseHit({ dur: dur * 0.78, vol: 0.085, f: 480, f2: 270, q: 0.9, when: 0.05, attack: 0.05 });
    noiseHit({ dur: 0.055, vol: 0.075, f: 900, f2: 480, q: 1.4, when: dur * 0.7 });
  }

  /* ---------- impatient waiting sounds (phone map) ---------- */
  let ticksPlayed = 0, tapsPlayed = 0;
  /** wooden clock "tick / tock" */
  function tick(high) {
    ticksPlayed += 1;
    tone({ f: high ? 1680 : 1200, dur: 0.032, vol: 0.075, type: 'triangle' });
    tone({ f: high ? 840 : 600, dur: 0.055, vol: 0.055, type: 'sine', when: 0.004 });
    noiseHit({ dur: 0.018, vol: 0.05, f: high ? 4400 : 3500, q: 2 });
  }
  /** impatient finger drumming on the table */
  function tap() {
    tapsPlayed += 1;
    tone({ f: 155, f2: 92, dur: 0.075, vol: 0.17, type: 'sine' });
    noiseHit({ dur: 0.035, vol: 0.07, f: 430, q: 1.1 });
  }

  /* ---------- public sfx ---------- */
  const api = {
    get muted() { return muted; },
    init,
    setDuck(v) {
      duck = v;
      if (ctx) musicBus.gain.setTargetAtTime(MUSIC_VOL * v, ctx.currentTime, 0.1);
    },
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem('takeout-muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
      return muted;
    },

    pop() { tone({ f: 480, f2: 900, dur: 0.11, vol: 0.24, type: 'sine' }); tone({ f: 1250, dur: 0.035, vol: 0.05, type: 'square' }); },
    click() { tone({ f: 900, f2: 620, dur: 0.05, vol: 0.1, type: 'square' }); },
    add() { tone({ f: 560, f2: 820, dur: 0.09, vol: 0.2, type: 'sine' }); tone({ f: 1320, dur: 0.06, vol: 0.1, type: 'triangle', when: 0.05 }); },
    remove() { tone({ f: 640, f2: 380, dur: 0.09, vol: 0.16, type: 'sine' }); },
    blocked() { tone({ f: 230, f2: 170, dur: 0.13, vol: 0.16, type: 'square' }); tone({ f: 180, f2: 130, dur: 0.15, vol: 0.12, type: 'square', when: 0.1 }); },
    confirm() {
      api.pop();
      [72, 76, 79, 84].forEach((n, i) => tone({ f: mtof(n), dur: 0.24, vol: 0.11, type: 'triangle', when: 0.06 + i * 0.07 }));
    },
    jingleStart() {
      api.pop();
      [72, 76, 79, 84].forEach((n, i) => tone({ f: mtof(n), dur: 0.28, vol: 0.1, type: 'triangle', when: 0.06 + i * 0.075 }));
    },
    whoosh() { noiseHit({ dur: 0.36, vol: 0.14, f: 500, f2: 2600, q: 1.1, attack: 0.08 }); },
    growl,
    arrive() { [79, 84, 88].forEach((n, i) => tone({ f: mtof(n), dur: 0.2, vol: 0.12, type: 'triangle', when: i * 0.08 })); },
    doorbell() {
      bell(880, 0, 0.24);
      bell(698.46, 0.42, 0.26);
    },
    rustle() {
      noiseHit({ dur: 0.16, vol: 0.22, f: 2400, f2: 3600, q: 1.2, attack: 0.01 });
      noiseHit({ dur: 0.12, vol: 0.16, f: 1700, f2: 900, q: 1.0, when: 0.09 });
      tone({ f: 620, f2: 780, dur: 0.1, vol: 0.12, type: 'triangle', when: 0.16 });
    },
    tick,
    tap,
    get ticksPlayed() { return ticksPlayed; },
    get tapsPlayed() { return tapsPlayed; },
    chomp() {
      noiseHit({ dur: 0.1, vol: 0.3, f: 1100, f2: 380, q: 1.0, attack: 0.004 });
      tone({ f: 170, f2: 78, dur: 0.12, vol: 0.26, type: 'sine' });
      noiseHit({ dur: 0.09, vol: 0.24, f: 900, f2: 320, q: 1.0, when: 0.14, attack: 0.004 });
      tone({ f: 150, f2: 72, dur: 0.11, vol: 0.22, type: 'sine', when: 0.14 });
    },
    sip() {
      noiseHit({ dur: 0.26, vol: 0.18, f: 420, f2: 1500, q: 2.4, attack: 0.04 });
      tone({ f: 1450, dur: 0.045, vol: 0.06, type: 'triangle', when: 0.05 });
    },
    gulp() {
      tone({ f: 250, f2: 120, dur: 0.16, vol: 0.22, type: 'sine' });
      tone({ f: 210, f2: 105, dur: 0.15, vol: 0.17, type: 'sine', when: 0.13 });
    },
    fire() {
      noiseHit({ dur: 0.55, vol: 0.28, f: 280, f2: 2600, q: 0.9, attack: 0.05 });
      [0.05, 0.2, 0.34].forEach((w, i) => noiseHit({ dur: 0.05, vol: 0.12, f: 3200 + i * 500, q: 2, when: w }));
      tone({ f: 210, f2: 90, dur: 0.4, vol: 0.14, type: 'sawtooth', when: 0.03 });
    },
    steam() {
      noiseHit({ dur: 0.42, vol: 0.2, f: 3800, f2: 1600, q: 0.8, type: 'highpass', attack: 0.02 });
    },
    burp,
    fanfare() {
      const notes = [72, 76, 79, 84, 88, 91, 96];
      notes.forEach((n, i) => {
        tone({ f: mtof(n), dur: 0.42, vol: 0.12, type: 'triangle', when: 0.05 + i * 0.085 });
        tone({ f: mtof(n + 12), dur: 0.26, vol: 0.04, type: 'sine', when: 0.05 + i * 0.085 });
      });
      [84, 88, 91, 96].forEach((n, i) => tone({ f: mtof(n), dur: 0.9, vol: 0.09, type: 'triangle', when: 0.72 + i * 0.02 }));
      tone({ f: mtof(60), dur: 1.0, vol: 0.1, type: 'triangle', when: 0.72 });
      noiseHit({ dur: 0.5, vol: 0.06, f: 6000, q: 0.7, type: 'highpass', when: 0.72, attack: 0.05 });
    }
  };
  return api;
})();
