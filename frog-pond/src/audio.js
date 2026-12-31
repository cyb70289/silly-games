/* ============================================================
   Snd — all frog-pond sounds are synthesized with WebAudio.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('frog-pond-muted') === '1'; } catch (e) {}

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 1.0);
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
    noiseBuf = makeNoise();
    return ctx;
  }

  function init() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(o) {
    if (!ctx) return;
    const { f, f2 = null, type = 'sine', dur = 0.15, vol = 0.2, when = 0, attack = 0.006 } = o;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t0);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  }

  function noiseHit(o) {
    if (!ctx) return;
    const { dur = 0.2, vol = 0.2, f = 1200, f2 = null, q = 1, type = 'bandpass', when = 0, attack = 0.005 } = o;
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
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.06);
  }

  const api = {
    get muted() { return muted; },
    init,
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem('frog-pond-muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
      return muted;
    },
    toggle() { return api.setMuted(!muted); },

    chirp() {
      tone({ f: 460, f2: 700, type: 'triangle', dur: 0.09, vol: 0.18 });
      tone({ f: 700, f2: 980, type: 'triangle', dur: 0.1, vol: 0.16, when: 0.09 });
    },
    jump() {
      tone({ f: 280, f2: 640, type: 'triangle', dur: 0.14, vol: 0.22 });
      tone({ f: 520, f2: 980, type: 'sine', dur: 0.09, vol: 0.08, when: 0.01 });
    },
    land() {
      tone({ f: 230, f2: 120, type: 'sine', dur: 0.11, vol: 0.24 });
      noiseHit({ f: 900, f2: 500, dur: 0.06, vol: 0.08, q: 1 });
    },
    warn() {
      tone({ f: 860, type: 'square', dur: 0.06, vol: 0.075 });
      tone({ f: 1060, type: 'square', dur: 0.06, vol: 0.075, when: 0.11 });
    },
    sink() {
      tone({ f: 420, f2: 85, type: 'sine', dur: 0.55, vol: 0.25 });
      noiseHit({ f: 700, f2: 180, dur: 0.5, vol: 0.12, type: 'lowpass' });
    },
    splash(when = 0) {
      noiseHit({ f: 1700, f2: 380, dur: 0.5, vol: 0.34, q: 1.1, when });
      tone({ f: 170, f2: 55, type: 'sine', dur: 0.32, vol: 0.3, when: when + 0.02 });
      noiseHit({ f: 2600, f2: 1200, dur: 0.2, vol: 0.1, when: when + 0.12, type: 'highpass' });
    },
    bonk() {
      tone({ f: 190, f2: 62, type: 'triangle', dur: 0.2, vol: 0.36 });
      noiseHit({ f: 700, f2: 300, dur: 0.07, vol: 0.22, q: 1.4 });
      tone({ f: 920, type: 'square', dur: 0.03, vol: 0.05 });
    },
    win() {
      if (!ctx) return;
      const seq = [
        [0, 72, 0.28], [0.12, 76, 0.28], [0.24, 79, 0.28], [0.36, 84, 0.55],
        [0.62, 79, 0.2], [0.78, 84, 0.2], [0.94, 88, 0.65],
        [1.25, 84, 0.2], [1.42, 88, 0.22], [1.6, 91, 0.9]
      ];
      seq.forEach(([w, m, d]) => {
        const f = mtof(m);
        tone({ f, type: 'triangle', dur: d, vol: 0.19, when: w });
        tone({ f: f * 2, type: 'sine', dur: d * 0.7, vol: 0.055, when: w });
      });
      [[0, 48], [0.36, 55], [0.94, 53], [1.6, 60]].forEach(([w, m]) => {
        tone({ f: mtof(m - 12), type: 'triangle', dur: 0.5, vol: 0.11, when: w });
      });
      for (let i = 0; i < 14; i++) {
        tone({ f: mtof(96 + (i % 5) * 2), type: 'sine', dur: 0.12, vol: 0.032, when: 0.2 + i * 0.13 });
      }
      noiseHit({ f: 2500, f2: 4200, dur: 0.6, vol: 0.05, q: 1, when: 1.6, type: 'highpass' });
    },
    flowerPop(i) {
      if (!ctx) return;
      tone({ f: 620 + i * 42, f2: 940 + i * 42, type: 'sine', dur: 0.07, vol: 0.07, when: 0.28 + i * 0.085 });
    }
  };
  return api;
})();
