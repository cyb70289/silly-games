/* ============================================================
   Snd — all aquarium sounds are synthesized with WebAudio.
   ============================================================ */
const Snd = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('aquarium-muted') === '1'; } catch (e) {}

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
    if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t0 + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.06);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('aquarium-muted', m ? '1' : '0'); } catch (e) {}
    if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.02);
  }

  const api = {
    init,
    get muted() { return muted; },
    toggle() { setMuted(!muted); return muted; },

    sandPour() {
      noiseHit({ f: 1500, f2: 900, q: 0.7, dur: 0.14, vol: 0.12, attack: 0.02 });
      noiseHit({ f: 3000, q: 2, dur: 0.06, vol: 0.04, when: 0.02 });
    },
    brush() {
      noiseHit({ f: 1900, f2: 3200, q: 1.4, dur: 0.16, vol: 0.075, attack: 0.04 });
    },
    bagEmpty() {
      tone({ f: 420, f2: 640, type: 'triangle', dur: 0.12, vol: 0.14 });
    },
    woodDrop() {
      tone({ f: 170, f2: 95, type: 'sine', dur: 0.16, vol: 0.3 });
      tone({ f: 340, f2: 180, type: 'triangle', dur: 0.08, vol: 0.1 });
    },
    stoneDrop() {
      tone({ f: 130, f2: 65, type: 'sine', dur: 0.13, vol: 0.32 });
      noiseHit({ f: 500, q: 0.8, dur: 0.05, vol: 0.08 });
    },
    plant() {
      tone({ f: 620, f2: 900, type: 'sine', dur: 0.1, vol: 0.14 });
      tone({ f: 880, f2: 1180, type: 'sine', dur: 0.1, vol: 0.09, when: 0.06 });
    },
    deny() {
      tone({ f: 300, f2: 190, type: 'triangle', dur: 0.16, vol: 0.16 });
      tone({ f: 240, f2: 160, type: 'triangle', dur: 0.16, vol: 0.14, when: 0.12 });
    },
    waterPour() {
      noiseHit({ f: 620, f2: 430, q: 0.5, dur: 0.28, vol: 0.16, attack: 0.06 });
      tone({ f: rnd(480, 720), f2: rnd(800, 1000), type: 'sine', dur: 0.07, vol: 0.05, when: 0.12 });
    },
    splash() {
      noiseHit({ f: 2600, f2: 700, q: 0.6, dur: 0.28, vol: 0.2 });
      tone({ f: 700, f2: 300, type: 'sine', dur: 0.12, vol: 0.1 });
    },
    bagPour() {
      noiseHit({ f: 900, f2: 500, q: 0.5, dur: 0.5, vol: 0.18, attack: 0.05 });
      tone({ f: 520, f2: 760, type: 'sine', dur: 0.18, vol: 0.1, when: 0.08 });
    },
    fishPlop() {
      tone({ f: 320, f2: 640, type: 'sine', dur: 0.08, vol: 0.16 });
      noiseHit({ f: 1800, q: 1.2, dur: 0.1, vol: 0.1 });
    },
    pellet() {
      tone({ f: 760, f2: 520, type: 'sine', dur: 0.08, vol: 0.12 });
    },
    chomp() {
      noiseHit({ f: 900, q: 1.5, dur: 0.06, vol: 0.14 });
      tone({ f: 480, f2: 720, type: 'sine', dur: 0.09, vol: 0.14, when: 0.03 });
    },
    grow() {
      [0, 0.09, 0.18, 0.28].forEach((w, i) => {
        tone({ f: mtof(72 + i * 3), type: 'triangle', dur: 0.16, vol: 0.13, when: w });
      });
    },
    stepDone() {
      [72, 76, 79].forEach((m, i) => {
        tone({ f: mtof(m), type: 'triangle', dur: 0.16, vol: 0.14, when: i * 0.075 });
      });
    },
    win() {
      [72, 76, 79, 84, 79, 84, 88].forEach((m, i) => {
        tone({ f: mtof(m), type: 'triangle', dur: 0.22, vol: 0.15, when: i * 0.11 });
        tone({ f: mtof(m + 12), type: 'sine', dur: 0.18, vol: 0.06, when: i * 0.11 });
      });
      noiseHit({ f: 2600, f2: 4200, dur: 0.7, vol: 0.05, q: 1, when: 0.8, type: 'highpass' });
    }
  };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  return api;
})();
