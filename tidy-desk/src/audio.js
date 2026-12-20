/* ============================================================
   Snd — every sound is synthesized with WebAudio, no audio files.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('tidydesk-muted') === '1'; } catch (e) {}
  let musicTimer = null, musicStep = 0, nextNote = 0, musicOn = false, duck = 1;
  const MUSIC_VOL = 0.44;
  let vac = null;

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
    72, 76, 79, 84, 81, 79, 76, 79,
    74, 77, 81, 86, 83, 81, 78, 81,
    76, 79, 84, 88, 86, 84, 81, 79,
    77, 81, 84, 81, 79, 76, 74, 72
  ];
  const BASS_ROOT = [48, 50, 53, 55];
  const BASS_FIFTH = [55, 57, 60, 62];
  const STEP_DUR = 60 / 122 / 2; // eighth notes at 122 bpm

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
      try { localStorage.setItem('tidydesk-muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
      return muted;
    },

    pop() { tone({ f: 480, f2: 900, dur: 0.11, vol: 0.24, type: 'sine' }); tone({ f: 1250, dur: 0.035, vol: 0.05, type: 'square' }); },
    click() { tone({ f: 900, f2: 620, dur: 0.05, vol: 0.1, type: 'square' }); },
    paperThrow() {
      noiseHit({ dur: 0.15, vol: 0.26, f: 1500, f2: 3000, q: 1.4, attack: 0.01 });
      noiseHit({ dur: 0.09, vol: 0.13, f: 900, f2: 480, q: 1.0, when: 0.08 });
      tone({ f: 190, f2: 85, dur: 0.16, vol: 0.24, type: 'sine', when: 0.1 });
    },
    pencilDrop() {
      tone({ f: 660, f2: 400, dur: 0.06, vol: 0.24, type: 'triangle' });
      noiseHit({ f: 2600, dur: 0.03, vol: 0.12, q: 2 });
      tone({ f: 430, f2: 300, dur: 0.07, vol: 0.16, type: 'triangle', when: 0.07 });
    },
    bookSnap() {
      tone({ f: 175, f2: 70, dur: 0.12, vol: 0.3, type: 'triangle' });
      noiseHit({ f: 1500, dur: 0.055, vol: 0.18, q: 1.4 });
      tone({ f: 880, dur: 0.03, vol: 0.06, type: 'square' });
    },
    notebookSnap() {
      tone({ f: 200, f2: 84, dur: 0.11, vol: 0.26, type: 'triangle' });
      noiseHit({ f: 1900, dur: 0.05, vol: 0.16, q: 1.2 });
      tone({ f: 1040, dur: 0.03, vol: 0.05, type: 'square' });
    },
    rulerSnap() {
      tone({ f: 560, f2: 320, dur: 0.05, vol: 0.22, type: 'triangle' });
      noiseHit({ f: 2500, dur: 0.04, vol: 0.16, q: 1.2 });
      tone({ f: 160, f2: 80, dur: 0.1, vol: 0.22, type: 'sine', when: 0.025 });
    },
    wrong() { tone({ f: 230, f2: 150, dur: 0.15, vol: 0.15, type: 'triangle' }); tone({ f: 180, f2: 120, dur: 0.16, vol: 0.11, type: 'triangle', when: 0.09 }); },
    crumb() { const f = rnd(900, 1500); tone({ f, f2: f * 1.5, dur: 0.045, vol: 0.07, type: 'sine' }); },
    taskDone() {
      [79, 84, 88].forEach((n, i) => {
        tone({ f: mtof(n), dur: 0.26, vol: 0.12, type: 'triangle', when: i * 0.07 });
        tone({ f: mtof(n + 12), dur: 0.16, vol: 0.04, type: 'sine', when: i * 0.07 });
      });
    },
    jingleStart() {
      api.pop();
      [72, 76, 79, 84].forEach((n, i) => tone({ f: mtof(n), dur: 0.28, vol: 0.1, type: 'triangle', when: 0.06 + i * 0.075 }));
    },
    fanfare() {
      const notes = [72, 76, 79, 84, 88, 91, 96];
      notes.forEach((n, i) => {
        tone({ f: mtof(n), dur: 0.42, vol: 0.12, type: 'triangle', when: 0.05 + i * 0.085 });
        tone({ f: mtof(n + 12), dur: 0.26, vol: 0.04, type: 'sine', when: 0.05 + i * 0.085 });
      });
      [84, 88, 91, 96].forEach((n, i) => {
        tone({ f: mtof(n), dur: 0.9, vol: 0.09, type: 'triangle', when: 0.72 + i * 0.02 });
      });
      tone({ f: mtof(60), dur: 1.0, vol: 0.1, type: 'triangle', when: 0.72 });
      noiseHit({ dur: 0.5, vol: 0.06, f: 6000, q: 0.7, type: 'highpass', when: 0.72, attack: 0.05 });
    },

    vacOn() {
      if (!ctx || vac) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 640; bp.Q.value = 0.85;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.07);
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 0.4);
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 98;
      const of_ = ctx.createBiquadFilter(); of_.type = 'lowpass'; of_.frequency.value = 420;
      const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.06, t + 0.09);
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 23;
      const lg = ctx.createGain(); lg.gain.value = 5;
      lfo.connect(lg); lg.connect(osc.frequency);
      osc.connect(of_); of_.connect(og); og.connect(sfxBus);
      osc.start(t); lfo.start(t);
      vac = { src, bp, g, osc, of_, og, lfo, lg };
    },
    vacOff() {
      if (!ctx || !vac) return;
      const v = vac; vac = null;
      const t = ctx.currentTime;
      try {
        v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0.0001, t, 0.045);
        v.og.gain.cancelScheduledValues(t); v.og.gain.setTargetAtTime(0.0001, t, 0.045);
        v.src.stop(t + 0.35); v.osc.stop(t + 0.35); v.lfo.stop(t + 0.35);
      } catch (e) {}
    }
  };
  return api;
})();
