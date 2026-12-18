/* ============================================================
   Snd — everything is synthesized with WebAudio, no audio files.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('slurp-muted') === '1'; } catch (e) {}
  let musicTimer = null, musicStep = 0, nextNote = 0, musicOn = false, duck = 1;
  const MUSIC_VOL = 0.5;
  let pour = null;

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
      nextNote = ctx.currentTime + 0.2;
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

  /* ---------- goofy background tune ---------- */
  const MEL = [
    76, 79, 84, 79, 76, 79, 81, 79,
    77, 81, 84, 81, 77, 81, 79, 76,
    74, 77, 81, 77, 74, 77, 79, 83,
    84, 79, 76, 79, 72, 76, 79, 84
  ];
  const BASS_ROOT = [48, 53, 50, 48];
  const BASS_FIFTH = [55, 60, 57, 55];
  const STEP_DUR = 60 / 126 / 2; // eighth notes at 126 bpm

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
      tone({ f, dur: 0.24, vol: 0.075, type: 'triangle', when, bus: musicBus, attack: 0.004 });
      tone({ f: f * 2, dur: 0.14, vol: 0.022, type: 'sine', when, bus: musicBus, attack: 0.004 });
    }
    if (step % 2 === 0) {
      const bar = Math.floor(step / 8), idx = step % 8;
      const bn = (idx === 0 || idx === 4) ? BASS_ROOT[bar] : BASS_FIFTH[bar];
      tone({ f: mtof(bn), dur: 0.3, vol: 0.085, type: 'triangle', when, bus: musicBus, attack: 0.008 });
    }
    if (step % 4 === 2) {
      noiseHit({ dur: 0.03, vol: 0.02, f: 5200, q: 1.4, when, bus: musicBus });
    }
  }

  /* ---------- public sfx ---------- */
  const api = {
    get available() { return !!ctx; },
    get muted() { return muted; },
    init,
    setDuck(v) {
      duck = v;
      if (ctx) musicBus.gain.setTargetAtTime(MUSIC_VOL * v, ctx.currentTime, 0.1);
    },
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem('slurp-muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
      return muted;
    },

    pop() { tone({ f: 480, f2: 940, dur: 0.13, vol: 0.26, type: 'sine' }); tone({ f: 1200, dur: 0.04, vol: 0.06, type: 'square' }); },
    click() { tone({ f: 900, f2: 620, dur: 0.05, vol: 0.1, type: 'square' }); },
    tick(hi) { tone({ f: hi ? 1600 : 1050, f2: hi ? 1250 : 820, dur: 0.05, vol: 0.1, type: 'square' }); noiseHit({ f: 3400, dur: 0.02, vol: 0.04, q: 2 }); },
    creak() { noiseHit({ dur: 0.05, vol: 0.07, f: 2000, q: 4 }); },
    rip(dur = 0.22) {
      noiseHit({ dur, vol: 0.3, f: 800, f2: 2800, q: 1.1, attack: 0.015 });
      noiseHit({ dur: dur * 0.7, vol: 0.16, f: 2600, f2: 1400, q: 1.5, when: 0.04 });
      tone({ f: 250, f2: 150, dur, vol: 0.07, type: 'sawtooth' });
    },
    ripSmall() { noiseHit({ dur: 0.14, vol: 0.24, f: 1400, f2: 3200, q: 1.2, attack: 0.01 }); },
    clink() {
      tone({ f: 1350, dur: 0.3, vol: 0.2, type: 'sine' });
      tone({ f: 2020, dur: 0.2, vol: 0.11, type: 'sine', when: 0.015 });
      noiseHit({ f: 4500, dur: 0.03, vol: 0.08, type: 'highpass', q: 0.7 });
    },
    crinkle() { for (let i = 0; i < 3; i++) noiseHit({ dur: 0.07, vol: 0.14, f: 2400 + i * 500, f2: 3400, q: 1.6, when: i * 0.055 }); },
    thud() { tone({ f: 120, f2: 58, dur: 0.17, vol: 0.3, type: 'sine' }); noiseHit({ f: 320, dur: 0.07, vol: 0.1, type: 'lowpass', q: 0.7 }); },
    hiss(dur = 1.0) {
      noiseHit({ dur, vol: 0.15, f: 3400, f2: 4200, q: 0.7, attack: 0.08 });
      noiseHit({ dur: dur * 0.9, vol: 0.06, f: 1500, q: 0.6, attack: 0.08 });
    },
    snap() {
      tone({ f: 190, f2: 70, dur: 0.13, vol: 0.32, type: 'triangle' });
      noiseHit({ f: 1800, dur: 0.05, vol: 0.22, q: 1.6 });
      tone({ f: 950, dur: 0.03, vol: 0.08, type: 'square' });
    },
    ding() { tone({ f: 1320, dur: 0.5, vol: 0.2, type: 'sine' }); tone({ f: 1980, dur: 0.4, vol: 0.1, type: 'sine', when: 0.02 }); },
    growl() {
      for (let i = 0; i < 3; i++) tone({ f: 82, f2: 54, dur: 0.2, vol: 0.2, type: 'sawtooth', when: i * 0.19, attack: 0.03 });
      noiseHit({ f: 120, dur: 0.55, vol: 0.1, type: 'lowpass', q: 2, attack: 0.05 });
    },
    alarm() {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const w = i * 0.085;
        tone({ f: 1180, dur: 0.07, vol: 0.05, type: 'square', when: w });
        tone({ f: 1570, dur: 0.07, vol: 0.055, type: 'triangle', when: w });
      }
      noiseHit({ f: 2500, dur: 2.2, vol: 0.03, q: 0.5, attack: 0.05 });
    },
    slurp() {
      noiseHit({ dur: 0.72, vol: 0.26, f: 500, f2: 2600, q: 2.6, attack: 0.14 });
      tone({ f: 260, f2: 820, dur: 0.62, vol: 0.065, type: 'sawtooth', attack: 0.16, when: 0.04 });
      noiseHit({ dur: 0.18, vol: 0.18, f: 1800, f2: 3200, q: 2, when: 0.6 });
    },
    gulp() {
      tone({ f: 170, f2: 390, dur: 0.15, vol: 0.26, type: 'sine', attack: 0.015 });
      tone({ f: 340, f2: 145, dur: 0.14, vol: 0.18, type: 'triangle', when: 0.11, attack: 0.01 });
      noiseHit({ dur: 0.18, vol: 0.11, f: 680, f2: 360, q: 2.2, when: 0.03 });
    },
    sigh() {
      noiseHit({ dur: 0.95, vol: 0.22, f: 1150, f2: 520, q: 1.6, attack: 0.09 });
      noiseHit({ dur: 0.85, vol: 0.12, f: 2100, f2: 950, q: 2.0, attack: 0.12, when: 0.04 });
      tone({ f: 390, f2: 225, dur: 0.82, vol: 0.11, type: 'triangle', attack: 0.08 });
      tone({ f: 780, f2: 450, dur: 0.72, vol: 0.04, type: 'sine', attack: 0.1, when: 0.03 });
    },
    yum() {
      [84, 88, 91, 96].forEach((n, i) => {
        tone({ f: mtof(n), dur: 0.36, vol: 0.12, type: 'triangle', when: i * 0.075 });
        tone({ f: mtof(n + 12), dur: 0.24, vol: 0.04, type: 'sine', when: i * 0.075 });
      });
    },
    whoosh() { noiseHit({ dur: 0.36, vol: 0.12, f: 450, f2: 1800, q: 0.8, attack: 0.08 }); },
    crack() { noiseHit({ dur: 0.05, vol: 0.2, f: 1900, f2: 2600, q: 2 }); tone({ f: 420, f2: 920, dur: 0.11, vol: 0.2, type: 'sine' }); },
    plop() {
      tone({ f: 460, f2: 150, dur: 0.13, vol: 0.3, type: 'sine' });
      tone({ f: 240, f2: 80, dur: 0.24, vol: 0.32, type: 'sine', when: 0.03 });
      noiseHit({ dur: 0.28, vol: 0.15, f: 1300, f2: 420, q: 0.9, attack: 0.02 });
    },
    crunch() {
      noiseHit({ dur: 0.07, vol: 0.3, f: 1100, f2: 480, q: 1.2 });
      noiseHit({ dur: 0.06, vol: 0.22, f: 800, f2: 380, q: 1.3, when: 0.09 });
      noiseHit({ dur: 0.09, vol: 0.17, f: 1400, f2: 560, q: 1.4, when: 0.17 });
      tone({ f: 150, f2: 80, dur: 0.12, vol: 0.2, type: 'triangle', when: 0.02 });
    },
    boing() { tone({ f: 180, f2: 470, dur: 0.28, vol: 0.2, type: 'sine' }); tone({ f: 360, f2: 920, dur: 0.2, vol: 0.05, type: 'triangle', when: 0.03 }); },
    jingleStart() {
      api.pop();
      [72, 76, 79, 84].forEach((n, i) => tone({ f: mtof(n), dur: 0.3, vol: 0.11, type: 'triangle', when: 0.06 + i * 0.075 }));
    },
    timelapse() {
      let t = 0, i = 0;
      while (t < 2.0) {
        tone({ f: 950 + t * 320, dur: 0.035, vol: 0.05 + t * 0.012, type: 'square', when: t });
        noiseHit({ f: 3200, dur: 0.02, vol: 0.03, when: t });
        t += Math.max(0.035, 0.11 - i * 0.008);
        i++;
      }
      for (let t2 = 2.05; t2 < 3.65; t2 += 0.045) noiseHit({ f: rnd(1500, 3000), dur: 0.025, vol: 0.05, q: 2, when: t2 });
      noiseHit({ f: 400, f2: 2600, dur: 0.7, vol: 0.14, q: 0.7, attack: 0.2, when: 3.55 });
      tone({ f: 1568, dur: 0.5, vol: 0.13, type: 'triangle', when: 4.2 });
      tone({ f: 1046, dur: 0.5, vol: 0.11, type: 'triangle', when: 4.2 });
    },

    pourStart() {
      if (!ctx) return;
      api.pourStop();
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 460; bp.Q.value = 1.1;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.24, t + 0.12);
      src.connect(bp); bp.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 0.4);
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 175;
      const og = ctx.createGain(); og.gain.value = 0.055;
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 7.5;
      const lg = ctx.createGain(); lg.gain.value = 0.045;
      lfo.connect(lg); lg.connect(og.gain);
      osc.connect(og); og.connect(sfxBus);
      osc.start(t); lfo.start(t);
      pour = { src, bp, g, osc, og, lfo, lg };
    },
    pourUpdate(fill) {
      if (!ctx || !pour) return;
      const t = ctx.currentTime;
      pour.bp.frequency.setTargetAtTime(440 + fill * 560, t, 0.06);
      pour.osc.frequency.setTargetAtTime(170 + fill * 170, t, 0.06);
    },
    pourStop() {
      if (!ctx || !pour) return;
      const p = pour; pour = null;
      const t = ctx.currentTime;
      try {
        p.g.gain.cancelScheduledValues(t);
        p.g.gain.setTargetAtTime(0.0001, t, 0.05);
        p.og.gain.setTargetAtTime(0.0001, t, 0.05);
        p.src.stop(t + 0.4); p.osc.stop(t + 0.4); p.lfo.stop(t + 0.4);
      } catch (e) {}
    },
    stopLoops() { api.pourStop(); }
  };
  return api;
})();
