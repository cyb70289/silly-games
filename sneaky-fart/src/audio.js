/* ============================================================
   Snd — every sound in sneaky-fart is synthesized with WebAudio.
   The passing car runs a continuous engine voice whose volume
   and pan follow the car's position on screen.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, noiseBuf = null, eng = null;
  let muted = false;
  try { muted = localStorage.getItem('sneaky-fart-muted') === '1'; } catch (e) {}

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
    master.gain.value = muted ? 0 : 0.85;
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

  /* ---------- car engine voice ---------- */
  function carStart() {
    if (!ensure()) return;
    if (eng) carStop();
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 54;
    const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 27;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 280; lp.Q.value = 1.1;
    const oscGain = ctx.createGain(); oscGain.gain.value = 0.9;
    osc.connect(lp); sub.connect(oscGain); oscGain.connect(lp);

    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.7;
    const nGain = ctx.createGain(); nGain.gain.value = 0.55;
    src.connect(bp); bp.connect(nGain);

    const g = ctx.createGain(); g.gain.value = 0.0001;
    lp.connect(g); nGain.connect(g);
    let pan = null;
    if (ctx.createStereoPanner) pan = ctx.createStereoPanner();
    if (pan) { g.connect(pan); pan.connect(master); } else g.connect(master);
    osc.start(t0); sub.start(t0); src.start(t0);
    eng = { osc, sub, src, lp, bp, g, pan };
  }

  function carSet(level, pan) {
    if (!ctx || !eng) return;
    const t = ctx.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    eng.g.gain.setTargetAtTime(0.0001 + lv * lv * 0.42, t, 0.045);
    eng.osc.frequency.setTargetAtTime(48 + lv * 30, t, 0.07);
    eng.sub.frequency.setTargetAtTime(24 + lv * 15, t, 0.07);
    eng.lp.frequency.setTargetAtTime(220 + lv * 560, t, 0.07);
    eng.bp.frequency.setTargetAtTime(200 + lv * 480, t, 0.07);
    if (eng.pan) eng.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.04);
  }

  function carStop() {
    if (!ctx || !eng) return;
    const old = eng;
    eng = null;
    old.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    setTimeout(() => {
      try { old.osc.stop(); old.sub.stop(); old.src.stop(); } catch (e) {}
    }, 280);
  }

  const api = {
    get muted() { return muted; },
    init,
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem('sneaky-fart-muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.03);
      return muted;
    },
    toggle() { return api.setMuted(!muted); },

    carStart, carSet, carStop,

    click() {
      tone({ f: 620, f2: 860, type: 'triangle', dur: 0.08, vol: 0.14 });
    },
    fartSneak() {
      tone({ f: 110, f2: 58, type: 'sawtooth', dur: 0.38, vol: 0.07 });
      tone({ f: 150, f2: 88, type: 'sine', dur: 0.22, vol: 0.05, when: 0.02 });
      noiseHit({ f: 300, f2: 110, dur: 0.34, vol: 0.06, type: 'lowpass' });
    },
    fartLoud() {
      tone({ f: 150, f2: 48, type: 'sawtooth', dur: 0.5, vol: 0.3 });
      tone({ f: 96, f2: 40, type: 'triangle', dur: 0.46, vol: 0.22, when: 0.01 });
      noiseHit({ f: 600, f2: 160, dur: 0.48, vol: 0.22, type: 'lowpass' });
    },
    fartBlast() {
      tone({ f: 170, f2: 36, type: 'sawtooth', dur: 0.95, vol: 0.42 });
      tone({ f: 104, f2: 34, type: 'triangle', dur: 0.85, vol: 0.28, when: 0.02 });
      noiseHit({ f: 800, f2: 140, dur: 0.9, vol: 0.3, type: 'lowpass' });
    },
    hmm() {
      tone({ f: 330, f2: 420, type: 'sine', dur: 0.14, vol: 0.2 });
      tone({ f: 430, f2: 560, type: 'sine', dur: 0.18, vol: 0.18, when: 0.15 });
    },
    angry() {
      tone({ f: 150, f2: 72, type: 'sawtooth', dur: 0.42, vol: 0.28 });
      tone({ f: 95, f2: 58, type: 'square', dur: 0.3, vol: 0.11, when: 0.08 });
      noiseHit({ f: 520, f2: 200, dur: 0.4, vol: 0.14, type: 'lowpass' });
    },
    punch() {
      // dash + uppercut whoosh, then the chin impact
      noiseHit({ f: 520, f2: 1500, dur: 0.2, vol: 0.2, when: 0.06 });
      noiseHit({ f: 1700, f2: 420, dur: 0.14, vol: 0.34, when: 0.22 });
      tone({ f: 175, f2: 46, type: 'triangle', dur: 0.28, vol: 0.45, when: 0.27 });
      noiseHit({ f: 750, f2: 280, dur: 0.09, vol: 0.28, q: 1.4, when: 0.27 });
    },
    flyAway(delay = 0) {
      tone({ f: 480, f2: 1450, type: 'triangle', dur: 0.78, vol: 0.16, when: delay + 0.05 });
      tone({ f: 700, f2: 1800, type: 'sine', dur: 0.6, vol: 0.08, when: delay + 0.28 });
    },
    win() {
      if (!ctx) return;
      const seq = [
        [0, 72, 0.26], [0.12, 76, 0.26], [0.24, 79, 0.26], [0.36, 84, 0.5],
        [0.62, 79, 0.18], [0.78, 84, 0.18], [0.94, 88, 0.62],
        [1.25, 84, 0.18], [1.42, 88, 0.2], [1.6, 91, 0.8]
      ];
      seq.forEach(([w, m, d]) => {
        const f = mtof(m);
        tone({ f, type: 'triangle', dur: d, vol: 0.18, when: w });
        tone({ f: f * 2, type: 'sine', dur: d * 0.7, vol: 0.05, when: w });
      });
      [[0, 48], [0.36, 55], [0.94, 53], [1.6, 60]].forEach(([w, m]) => {
        tone({ f: mtof(m - 12), type: 'triangle', dur: 0.45, vol: 0.1, when: w });
      });
      for (let i = 0; i < 12; i++) {
        tone({ f: mtof(96 + (i % 5) * 2), type: 'sine', dur: 0.12, vol: 0.03, when: 0.2 + i * 0.13 });
      }
    }
  };
  return api;
})();
