/* ============================================================
   青蛙跳荷叶 — hop up 8 rows of drifting lily pads, dodge the
   trees on the bank and celebrate with a trophy.
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#2A2338';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mod = (v, m) => ((v % m) + m) % m;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const mkSvg = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  /* ---------- geometry & tuning ---------- */
  const N_ROWS = 8, ROW_GAP = 76, ROW0_Y = 688, BANK_Y = 58;
  const PAD_W = 120, PAD_HIT = 48;          // 80% of the pad width counts as a landing
  const TRACK = W + PAD_W;                   // pads travel on a wrap-around track
  const TREE_HALF = 55;                      // each tree blocks 110px of the bank
  const SINK_TIME = 5, WARN_TIME = 3;
  const JUMP_DUR = 0.25;
  const SPEED_MIN = 55, SPEED_MAX = 105;
  const GAP_MIN = 80, GAP_MAX = 160;
  const LOSE_LOCK = 0.7, WIN_LOCK = 0.95;
  const PAD_GREENS = ['#5FCB5A', '#66D260', '#58C356', '#6AD463'];
  const LOSE_MSG = {
    water: '扑通！掉水里啦！',
    sink: '荷叶沉下去啦！',
    tree: '咚！撞到树上啦！'
  };

  /* ---------- DOM ---------- */
  const game = $('game');
  const padsEl = $('pads'), treesEl = $('trees'), frogEl = $('frog'), frogBodyEl = frogEl.querySelector('.frog-body');
  const bubblesEl = $('bubbles'), ripplesEl = $('ripples'), splashEl = $('splashFx');
  const banner = $('banner'), bannerMsg = $('bnMsg'), muteBadge = $('muteBadge');
  const flowersEl = $('flowers'), butterfliesEl = $('butterflies'), confettiEl = $('confetti');

  /* ---------- view scaling ---------- */
  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  /* ---------- state ---------- */
  let state = 'title';                 // 'title' | 'play' | 'lose' | 'win'
  let rows = [];                       // bottom -> top: {y, dir, speed, pads:[{s, x, el, artEl}]}
  let trees = [];                      // {x, el}
  let frog = { x: 600, y: ROW0_Y, row: 0, pad: null, jumping: false, jumpT: 0, jumpX: 0, fromRow: 0, fromY: 0, toY: 0 };
  let frogHidden = false;
  let sinkT = 0, warnStage = 0, bubbleTimer = 0, squashT = 0;
  let loseCause = null, loseT = 0, loseAnim = null;
  let winT = 0, celebT = 0;
  let fx = [];
  let confetti = [], butterflies = [];

  /* ============================================================
     Water & bank backdrop
     ============================================================ */
  function initWater() {
    const waves = $('waterWaves');
    const specs = [
      [196, 7, 110, 0.26, 10],
      [300, 9, 140, 0.2, 13],
      [420, 8, 125, 0.18, 9],
      [545, 10, 150, 0.16, 12],
      [655, 7, 120, 0.16, 8],
      [722, 6, 105, 0.14, 7]
    ];
    specs.forEach(([y, amp, p, op, dur]) => {
      let d = `M ${-4 * p} ${y}`;
      for (let x = -4 * p; x < W + 4 * p; x += 2 * p) d += ` q ${p / 2} ${-amp} ${p} 0 t ${p} 0`;
      const path = mkSvg('path', { d, fill: 'none', stroke: '#CFF6FF', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: op, class: 'wave' });
      path.style.setProperty('--dx', `${-2 * p}px`);
      path.style.animationDuration = `${dur}s`;
      waves.appendChild(path);
    });
    const sp = $('waterSparkles');
    for (let i = 0; i < 14; i++) {
      const el = mkSvg('ellipse', {
        cx: rnd(30, W - 30).toFixed(1), cy: rnd(130, 730).toFixed(1),
        rx: rnd(5, 13).toFixed(1), ry: rnd(1.5, 2.6).toFixed(1),
        fill: '#FFFFFF', opacity: .3, class: 'sparkle'
      });
      el.style.animationDelay = `${rnd(0, 2.6).toFixed(2)}s`;
      el.style.animationDuration = `${rnd(2, 3.8).toFixed(2)}s`;
      sp.appendChild(el);
    }
  }

  function initBank() {
    let d = 'M0 0 H1200 V88';
    for (let x = 1200; x > 0; x -= 60) d += ` Q${x - 30} 102 ${x - 60} 88`;
    d += ' Z';
    $('grassEdge').setAttribute('d', d);
    const tufts = $('tufts');
    const spots = [[86, 30], [172, 52], [248, 34], [430, 48], [512, 28], [622, 40], [702, 56], [800, 32], [905, 50], [1010, 28], [1085, 46], [1148, 32]];
    spots.forEach(([x, y]) => {
      const g = mkSvg('g', { transform: `translate(${x} ${y})`, stroke: '#3F9E3B', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' });
      g.innerHTML = '<path d="M-7 5 L-3 -4 M0 6 L0 -6 M7 5 L3 -4"/>';
      tufts.appendChild(g);
    });
  }

  /* ============================================================
     Level building
     ============================================================ */
  function sampleGaps() {
    // 5 edge-to-edge gaps per row, each within [GAP_MIN, GAP_MAX], summing to TRACK - 5*PAD_W.
    const n = 5, total = TRACK - n * PAD_W, extra = total - n * GAP_MIN;
    const gaps = [];
    let rem = extra;
    for (let i = n - 1; i >= 0; i--) {
      const minE = Math.max(0, rem - i * (GAP_MAX - GAP_MIN));
      const maxE = Math.min(GAP_MAX - GAP_MIN, rem);
      const e = i === 0 ? rem : minE + Math.random() * (maxE - minE);
      gaps.push(GAP_MIN + e);
      rem -= e;
    }
    return gaps;
  }

  function makePad() {
    const g = mkSvg('g', { class: 'pad' });
    g.innerHTML = `
      <ellipse class="pad-shadow" cx="0" cy="8" rx="58" ry="25" fill="#0C3F4C" opacity=".3"/>
      <g class="pad-wig"><g class="pad-art">
        <path class="pad-body" d="M0 0 L57.1 8.5 A60 27.5 0 1 1 57.1 -8.5 Z" fill="${pick(PAD_GREENS)}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <path class="pad-hi" d="M-46 -6 Q-34 -22 -8 -25" fill="none" stroke="#A6EE8E" stroke-width="5" stroke-linecap="round" opacity=".85"/>
        <path class="pad-vein" d="M-2 0 L-50 -4 M-2 0 L-40 15 M-2 0 L-12 24 M-2 0 L-16 -24 M-2 0 L20 -23 M-2 0 L45 13" fill="none" stroke="#3F9E4B" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
      </g></g>`;
    return g;
  }

  function makeTree(x) {
    const g = mkSvg('g', { class: 'tree', transform: `translate(${x} 94)` });
    g.innerHTML = `
      <ellipse cx="0" cy="0" rx="${TREE_HALF}" ry="10" fill="#B5763D"/>
      <g class="tree-sway">
        <path d="M-10 0 L-8 -30 L8 -30 L10 0 Z" fill="#B4743F" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="-24" cy="-38" r="23" fill="#49B143" stroke="${INK}" stroke-width="4"/>
        <circle cx="24" cy="-38" r="23" fill="#49B143" stroke="${INK}" stroke-width="4"/>
        <circle cx="0" cy="-54" r="26" fill="#49B143" stroke="${INK}" stroke-width="4"/>
        <circle cx="-23" cy="-39" r="21.2" fill="#52BD4A"/>
        <circle cx="23" cy="-39" r="21.2" fill="#52BD4A"/>
        <circle cx="0" cy="-53" r="24.2" fill="#5CC853"/>
        <ellipse cx="-12" cy="-62" rx="11" ry="6" fill="#8BE06F" opacity=".8" transform="rotate(-24 -12 -62)"/>
        <ellipse cx="15" cy="-48" rx="8" ry="4.5" fill="#8BE06F" opacity=".55" transform="rotate(22 15 -48)"/>
      </g>`;
    treesEl.appendChild(g);
    return g;
  }

  function genTrees() {
    const n = Math.random() < .5 ? 3 : 4;
    const free = W - n * 2 * TREE_HALF;
    const mins = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n) ? 70 : 130);
    const extra = free - mins.reduce((a, b) => a + b, 0);
    const ws = Array.from({ length: n + 1 }, () => Math.random());
    const wsum = ws.reduce((a, b) => a + b, 0);
    const gaps = mins.map((m, i) => m + extra * ws[i] / wsum);
    const out = [];
    let cur = 0;
    for (let i = 0; i < n; i++) {
      cur += gaps[i];
      const x = cur + TREE_HALF;
      out.push({ x, el: makeTree(x) });
      cur += 2 * TREE_HALF;
    }
    return out;
  }

  function positionPad(p, row) {
    p.x = p.s - PAD_W / 2;
    p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${row.y})`);
  }

  function buildLevel() {
    padsEl.innerHTML = ''; treesEl.innerHTML = '';
    bubblesEl.innerHTML = ''; ripplesEl.innerHTML = ''; splashEl.innerHTML = '';
    fx = [];
    rows = [];
    for (let r = 0; r < N_ROWS; r++) {
      const gaps = sampleGaps();
      let s = Math.random() * TRACK;
      // Neighbouring rows always drift in opposite directions, otherwise a frog
      // could be stuck above a gap for the whole 5s when two rows share a speed.
      const dir = r === 0 ? (Math.random() < .5 ? -1 : 1) : -rows[r - 1].dir;
      const speed = rnd(SPEED_MIN, SPEED_MAX);
      const pads = [];
      for (let i = 0; i < 5; i++) {
        const el = makePad();
        padsEl.appendChild(el);
        pads.push({ s: mod(s, TRACK), x: 0, el, artEl: el.querySelector('.pad-art') });
        s += PAD_W + gaps[i];
      }
      const row = { y: ROW0_Y - r * ROW_GAP, dir, speed, pads };
      pads.forEach(p => positionPad(p, row));
      rows.push(row);
    }
    trees = genTrees();

    let best = rows[0].pads[0], bd = 1e9;
    for (const p of rows[0].pads) {
      const d = Math.abs(p.x - W / 2);
      if (d < bd) { bd = d; best = p; }
    }
    frog = { x: best.x, y: rows[0].y, row: 0, pad: best, jumping: false, jumpT: 0, jumpX: 0, fromRow: 0, fromY: 0, toY: 0 };
    frogHidden = false;
    frogEl.style.display = '';
    frogEl.classList.remove('sad', 'dizzy', 'happy');
    frogBodyEl.style.transform = '';
    sinkT = 0; warnStage = 0; bubbleTimer = 0; squashT = 0;
    loseAnim = null; loseCause = null;
    drawFrog();
  }

  /* ============================================================
     Pond simulation
     ============================================================ */
  function updatePads(dt) {
    for (const row of rows) {
      for (const p of row.pads) {
        p.s = mod(p.s + row.dir * row.speed * dt, TRACK);
        positionPad(p, row);
      }
    }
  }

  function ridePad() {
    if (frog.pad && frog.row >= 0 && frog.row < N_ROWS) {
      frog.x = frog.pad.x;
      frog.y = rows[frog.row].y;
    }
  }

  function drawFrog() {
    if (frogHidden) return;
    frogEl.setAttribute('transform', `translate(${frog.x.toFixed(1)} ${frog.y.toFixed(1)})`);
  }
  function hideFrog() { frogHidden = true; frogEl.style.display = 'none'; }

  function setPadDanger(pad, on) {
    if (pad) pad.el.classList.toggle('danger', !!on);
  }

  function doJump() {
    if (state !== 'play' || frog.jumping || frogHidden) return false;
    frog.jumping = true;
    frog.jumpT = 0;
    frog.jumpX = frog.x;
    frog.fromRow = frog.row;
    frog.fromY = frog.y;
    frog.toY = frog.row >= N_ROWS - 1 ? BANK_Y : rows[frog.row + 1].y;
    setPadDanger(frog.pad, false);
    Snd.jump();
    spawnRipple(frog.x, frog.y + 8, 0.7);
    return true;
  }

  function updateJump(dt) {
    frog.jumpT += dt;
    const k = clamp(frog.jumpT / JUMP_DUR, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    frog.y = frog.fromY + (frog.toY - frog.fromY) * e;
    frog.x = frog.jumpX;
    let sx = 1, sy = 1;
    if (k < 0.35) { const a = k / 0.35; sy = 1 + 0.2 * a; sx = 1 - 0.09 * a; }
    else if (k > 0.72) { const a = (k - 0.72) / 0.28; sy = 1 - 0.12 * a; sx = 1 + 0.07 * a; }
    frogBodyEl.style.transform = `scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    drawFrog();
    if (k >= 1) resolveLanding();
  }

  function resolveLanding() {
    const target = frog.fromRow + 1;
    if (target < N_ROWS) {
      const row = rows[target];
      let best = null, bd = 1e9;
      for (const p of row.pads) {
        const d = Math.abs(frog.jumpX - p.x);
        if (d <= PAD_HIT && d < bd) { bd = d; best = p; }
      }
      if (best) {
        frog.jumping = false;
        frog.row = target;
        frog.pad = best;
        frog.x = best.x;
        frog.y = row.y;
        sinkT = 0; warnStage = 0; bubbleTimer = 0; squashT = 0.12;
        Snd.land();
        spawnRipple(frog.x, frog.y + 12, 1);
        return;
      }
      startWaterLose(frog.jumpX, row.y);
    } else {
      const tree = trees.find(t => Math.abs(frog.jumpX - t.x) <= TREE_HALF);
      if (tree) startTreeLose(frog.jumpX, tree);
      else startWin(frog.jumpX);
    }
  }

  function updateSink(dt) {
    sinkT += dt;
    if (warnStage === 0 && sinkT >= WARN_TIME) {
      warnStage = 1;
      setPadDanger(frog.pad, true);
      Snd.warn();
    } else if (warnStage === 1 && sinkT >= WARN_TIME + 1) {
      warnStage = 2;
      Snd.warn();
    }
    if (warnStage > 0) {
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) {
        bubbleTimer = 0.12;
        spawnBubble(frog.pad, frog.y);
      }
    }
    if (sinkT >= SINK_TIME) startSinkLose();
  }

  /* ============================================================
     Losing
     ============================================================ */
  function showBanner(cause) {
    bannerMsg.textContent = LOSE_MSG[cause];
    banner.classList.remove('ready', 'show');
    void banner.offsetWidth;
    banner.classList.add('show');
  }

  function startWaterLose(x, y) {
    state = 'lose'; loseCause = 'water'; loseT = 0;
    frog.jumping = false; frog.row = -1; frog.x = x; frog.y = y;
    frogEl.classList.add('sad');
    frogBodyEl.style.transform = '';
    loseAnim = { type: 'water', t: 0, x, y0: y, y1: y + 40, dur: 0.26, splashed: false };
    Snd.splash(0.07);
    showBanner('water');
    drawFrog();
  }

  function startSinkLose() {
    const pad = frog.pad, rowY = rows[frog.row].y;
    state = 'lose'; loseCause = 'sink'; loseT = 0;
    frog.jumping = false;
    setPadDanger(pad, false);
    pad.el.classList.add('sinking');
    frogEl.classList.add('sad');
    frogBodyEl.style.transform = '';
    loseAnim = { type: 'sink', t: 0, pad, rowY, dur: 0.8, splashed: false };
    Snd.sink();
    Snd.splash(0.36);
    showBanner('sink');
  }

  function startTreeLose(x, tree) {
    state = 'lose'; loseCause = 'tree'; loseT = 0;
    frog.jumping = false; frog.row = N_ROWS; frog.x = x; frog.y = BANK_Y;
    frogEl.classList.add('dizzy');
    frogBodyEl.style.transform = '';
    tree.el.classList.add('hit');
    spawnStars(x, BANK_Y - 8);
    loseAnim = { type: 'tree', t: 0, x, y0: BANK_Y, y1: BANK_Y + 88, dur: 0.56, splashed: false };
    Snd.bonk();
    Snd.splash(0.38);
    showBanner('tree');
    drawFrog();
  }

  function updateLose(dt) {
    loseT += dt;
    if (!banner.classList.contains('ready') && loseT >= LOSE_LOCK) banner.classList.add('ready');
    const a = loseAnim;
    if (!a) return;
    a.t += dt;
    if (a.type === 'water') {
      const k = clamp(a.t / a.dur, 0, 1);
      frog.x = a.x;
      frog.y = a.y0 + (a.y1 - a.y0) * k;
      drawFrog();
      if (!a.splashed && k >= 0.5) {
        a.splashed = true;
        spawnSplash(a.x, a.y0 + 16);
        spawnRipple(a.x, a.y0 + 20, 1.6);
      }
      if (k >= 1) { hideFrog(); loseAnim = null; }
    } else if (a.type === 'sink') {
      const ks = clamp(a.t / 0.55, 0, 1);
      const pad = a.pad;
      pad.artEl.style.transform = `translateY(${(ks * 36).toFixed(1)}px) scale(${(1 - 0.28 * ks).toFixed(3)},${(1 - 0.5 * ks).toFixed(3)})`;
      if (!frogHidden) {
        frog.x = pad.x;
        frog.y = a.rowY + ks * 34;
        drawFrog();
      }
      if (!a.splashed && a.t >= 0.38) {
        a.splashed = true;
        spawnSplash(pad.x, a.rowY + 20);
        spawnRipple(pad.x, a.rowY + 22, 1.5);
      }
      if (a.t >= 0.52 && !frogHidden) hideFrog();
      if (a.t >= a.dur) loseAnim = null;
    } else if (a.type === 'tree') {
      let yy;
      if (a.t < 0.14) yy = a.y0;
      else {
        const kf = clamp((a.t - 0.14) / (a.dur - 0.14), 0, 1);
        yy = a.y0 + (a.y1 - a.y0) * kf * kf;
      }
      frog.x = a.x; frog.y = yy;
      drawFrog();
      const s = Math.min(1, a.t / 0.1);
      frogBodyEl.style.transform = `scale(${(1 + 0.2 * s).toFixed(3)},${(1 - 0.2 * s).toFixed(3)})`;
      if (!a.splashed && a.t >= 0.4) {
        a.splashed = true;
        spawnSplash(a.x, a.y1 + 6);
        spawnRipple(a.x, a.y1 + 10, 1.5);
      }
      if (a.t >= a.dur) {
        hideFrog();
        loseAnim = null;
        frogBodyEl.style.transform = '';
      }
    }
  }

  /* ============================================================
     Winning & celebration
     ============================================================ */
  function flowerMarkup(color, delay) {
    let petals = '';
    for (let k = 0; k < 6; k++) {
      petals += `<ellipse cx="0" cy="-12" rx="7.5" ry="11.5" fill="${color}" stroke="${INK}" stroke-width="3" transform="rotate(${k * 60})"/>`;
    }
    return `
      <g class="flower" style="--d:${delay}s">
        <g class="fl-sway">
          <path d="M0 0 Q-5 -26 2 -50" fill="none" stroke="#2F8F3A" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="-10" cy="-18" rx="10" ry="5" fill="#58C24F" stroke="${INK}" stroke-width="3" transform="rotate(-28 -10 -18)"/>
          <ellipse cx="11" cy="-30" rx="9" ry="4.5" fill="#58C24F" stroke="${INK}" stroke-width="3" transform="rotate(28 11 -30)"/>
          <g transform="translate(2 -52)">
            ${petals}
            <circle r="7.5" fill="#FFD23F" stroke="${INK}" stroke-width="3"/>
            <circle cx="-2" cy="-2" r="1.8" fill="#FFF3B0"/>
          </g>
        </g>
      </g>`;
  }

  function butterflyMarkup(color) {
    return `
      <g class="wl">
        <path d="M0 0 C-14 -20 -30 -12 -21 2 C-28 12 -14 20 0 7 Z" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="-14" cy="-2" r="3.2" fill="#FFF6C8" opacity=".9"/>
      </g>
      <g class="wr">
        <path d="M0 0 C14 -20 30 -12 21 2 C28 12 14 20 0 7 Z" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="14" cy="-2" r="3.2" fill="#FFF6C8" opacity=".9"/>
      </g>
      <ellipse cx="0" cy="1" rx="2.6" ry="7" fill="${INK}"/>`;
  }

  const CONFETTI_COLORS = ['#FF6B8A', '#FFD23F', '#4FB6FF', '#6FD46A', '#B57BFF', '#FF8C42', '#FFFFFF', '#FF9EC4'];

  function spawnConfettiPiece(initial) {
    const el = mkSvg('g', {});
    const shape = Math.random();
    const color = pick(CONFETTI_COLORS);
    if (shape < 0.55) el.innerHTML = `<rect x="-5" y="-3" width="10" height="6" rx="1.5" fill="${color}" stroke="${INK}" stroke-width="1.5"/>`;
    else if (shape < 0.8) el.innerHTML = `<circle r="4" fill="${color}" stroke="${INK}" stroke-width="1.5"/>`;
    else el.innerHTML = `<ellipse rx="6" ry="3.6" fill="${color}" opacity=".95"/>`;
    confettiEl.appendChild(el);
    const piece = {
      el, bx: rnd(0, W), y: rnd(-280, -20), vy: rnd(110, 220),
      amp: rnd(16, 46), ph: rnd(0, 6.28), w: rnd(1.2, 2.4),
      rot: rnd(0, 360), vr: rnd(-160, 160), t: rnd(0, 4)
    };
    if (initial && Math.random() < 0.5) piece.y = rnd(-10, 560);
    confetti.push(piece);
  }

  function buildCelebration() {
    flowersEl.innerHTML = ''; butterfliesEl.innerHTML = ''; confettiEl.innerHTML = '';
    confetti = []; butterflies = [];
    celebT = 0;

    const spots = [
      [66, 700, .95], [150, 640, .8], [238, 716, 1.05], [322, 658, .85], [396, 724, 1.0],
      [470, 706, .8], [545, 738, .95], [618, 722, .8], [692, 738, 1.05], [768, 706, .85],
      [846, 718, .95], [930, 648, .8], [1012, 712, 1.05], [1090, 656, .9], [1152, 716, .85],
      [34, 612, .75], [1168, 606, .75]
    ];
    const colors = ['#FF6B8A', '#FFD23F', '#FF8C42', '#B57BFF', '#FF5C5C', '#4FC3F7', '#FF9EC4'];
    spots.forEach(([x, y, s], i) => {
      const wrap = mkSvg('g', { transform: `translate(${x} ${y}) scale(${s})` });
      wrap.innerHTML = flowerMarkup(colors[i % colors.length], (0.15 + i * 0.085).toFixed(2));
      flowersEl.appendChild(wrap);
    });

    const bspots = [
      [232, 470, 120, 46, .8, '#FF8FB5'],
      [962, 452, 130, 52, .85, '#FFD23F'],
      [330, 640, 150, 40, .7, '#7FD8FF'],
      [872, 652, 140, 44, .75, '#FFA15C'],
      [455, 392, 100, 36, .65, '#B98CFF'],
      [748, 358, 110, 40, .65, '#FF8FB5']
    ];
    bspots.forEach(([x, y, ax, ay, sc, col], i) => {
      const el = mkSvg('g', { class: 'bfly' });
      el.innerHTML = butterflyMarkup(col);
      butterfliesEl.appendChild(el);
      butterflies.push({ el, x, y, ax, ay, sc, wx: rnd(.5, .9), wy: rnd(.8, 1.4), ph: rnd(0, 6.28), sp: rnd(.8, 1.25), t: i * 1.7 });
    });

    for (let i = 0; i < 46; i++) spawnConfettiPiece(true);

    for (let i = 0; i < 10; i++) Snd.flowerPop(i);
  }

  function startWin(x) {
    state = 'win'; winT = 0;
    frog.jumping = false; frog.row = N_ROWS; frog.x = x; frog.y = BANK_Y;
    frogEl.classList.add('happy');
    frogBodyEl.style.transform = '';
    drawFrog();
    game.classList.add('celebrate-on');
    buildCelebration();
    Snd.win();
  }

  function updateCelebration(dt) {
    celebT += dt;
    for (const b of butterflies) {
      b.t += dt * b.sp;
      const x = b.x + Math.sin(b.t * b.wx) * b.ax;
      const y = b.y + Math.sin(b.t * b.wy + b.ph) * b.ay;
      b.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${b.sc})`);
    }
    for (const c of confetti) {
      c.t += dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y > 790) { c.y = -30; c.bx = rnd(0, W); }
      const x = c.bx + Math.sin(c.t * c.w + c.ph) * c.amp;
      c.el.setAttribute('transform', `translate(${x.toFixed(1)} ${c.y.toFixed(1)}) rotate(${c.rot.toFixed(0)})`);
    }
  }

  /* ============================================================
     Small effects (ripples, bubbles, drops, stars)
     ============================================================ */
  function spawnRipple(x, y, scale = 1) {
    const el = mkSvg('ellipse', { cx: x, cy: y, rx: 18, ry: 7, fill: 'none', stroke: '#EAFBFF', 'stroke-width': 3, opacity: 0 });
    ripplesEl.appendChild(el);
    fx.push({ el, type: 'ripple', t: 0, life: 0.55, scale });
  }

  function spawnBubble(pad, rowY) {
    const r = rnd(2.5, 5);
    const el = mkSvg('circle', { cx: 0, cy: 0, r: r.toFixed(1), fill: '#DFF9FF', stroke: INK, 'stroke-width': 1.8, opacity: .9 });
    bubblesEl.appendChild(el);
    fx.push({ el, type: 'bubble', t: 0, life: rnd(0.5, 0.85), x: pad.x + rnd(-34, 34), y: rowY + rnd(-8, 12), vy: rnd(-70, -40), ph: rnd(0, 6.3) });
  }

  function spawnSplash(x, y) {
    for (let i = 0; i < 12; i++) {
      const r = rnd(2.5, 5.5);
      const el = mkSvg('circle', { cx: 0, cy: 0, r: r.toFixed(1), fill: '#E6FAFF', stroke: INK, 'stroke-width': 2 });
      splashEl.appendChild(el);
      const a = rnd(-Math.PI * 0.9, -Math.PI * 0.1);
      const sp = rnd(120, 290);
      fx.push({ el, type: 'drop', t: 0, life: rnd(0.5, 0.75), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 });
    }
  }

  function spawnStars(x, y) {
    for (let i = 0; i < 6; i++) {
      const el = mkSvg('path', { d: 'M0 -7 L2 -2 L7 -2 L3 1 L4.5 6 L0 3.5 L-4.5 6 L-3 1 L-7 -2 L-2 -2 Z', fill: '#FFE066', stroke: INK, 'stroke-width': 1.8, 'stroke-linejoin': 'round' });
      splashEl.appendChild(el);
      const a = rnd(-Math.PI, 0);
      fx.push({ el, type: 'star', t: 0, life: rnd(0.45, 0.7), x, y, vx: Math.cos(a) * rnd(80, 190), vy: Math.sin(a) * rnd(80, 160) - 60, rot: rnd(0, 360), vr: rnd(-400, 400) });
    }
  }

  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.t += dt;
      const k = clamp(p.t / p.life, 0, 1);
      if (p.type === 'ripple') {
        const rx = (18 + 46 * k) * p.scale;
        p.el.setAttribute('rx', rx.toFixed(1));
        p.el.setAttribute('ry', (rx * 0.4).toFixed(1));
        p.el.setAttribute('opacity', ((1 - k) * 0.85).toFixed(2));
      } else if (p.type === 'bubble') {
        p.y += p.vy * dt;
        const x = p.x + Math.sin(p.t * 9 + p.ph) * 5;
        p.el.setAttribute('transform', `translate(${x.toFixed(1)} ${p.y.toFixed(1)})`);
        p.el.setAttribute('opacity', (k > 0.65 ? (1 - k) / 0.35 : 0.9).toFixed(2));
      } else if (p.type === 'drop') {
        p.vy += 900 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
        p.el.setAttribute('opacity', (k > 0.7 ? (1 - k) / 0.3 : 1).toFixed(2));
      } else if (p.type === 'star') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.rot += p.vr * dt;
        p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)})`);
        p.el.setAttribute('opacity', (1 - k * k).toFixed(2));
      }
      if (p.t >= p.life) { p.el.remove(); fx.splice(i, 1); }
    }
  }

  /* ============================================================
     Main loop
     ============================================================ */
  let last = 0;

  function tick(dt) {
    if (state !== 'win') updatePads(dt);

    if (state === 'title') {
      ridePad();
      drawFrog();
    } else if (state === 'play') {
      if (frog.jumping) {
        updateJump(dt);
      } else {
        ridePad();
        updateSink(dt);
        if (squashT > 0) {
          squashT = Math.max(0, squashT - dt);
          const a = squashT / 0.12;
          frogBodyEl.style.transform = `scale(${(1 + 0.16 * a).toFixed(3)},${(1 - 0.16 * a).toFixed(3)})`;
        }
        drawFrog();
      }
    } else if (state === 'lose') {
      updateLose(dt);
    } else if (state === 'win') {
      winT += dt;
      updateCelebration(dt);
    }
    updateFx(dt);
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  /* ============================================================
     Input (space only; M toggles sound)
     ============================================================ */
  function paintMute() { muteBadge.classList.toggle('muted', Snd.muted); }

  function startPlaying() {
    banner.classList.remove('show', 'ready');
    game.classList.remove('celebrate-on', 'intro');
    state = 'play';
    buildLevel();
    Snd.chirp();
  }

  function onSpace() {
    if (state === 'title') startPlaying();
    else if (state === 'play') doJump();
    else if (state === 'lose') { if (loseT >= LOSE_LOCK) startPlaying(); }
    else if (state === 'win') { if (winT >= WIN_LOCK) startPlaying(); }
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      Snd.init();
      onSpace();
    } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
      if (e.repeat) return;
      Snd.init();
      Snd.toggle();
      paintMute();
    }
  });
  window.addEventListener('resize', fit);

  /* ============================================================
     Test hooks
     ============================================================ */
  window.__frog = {
    get state() { return state; },
    get frog() { return { x: frog.x, y: frog.y, row: frog.row, jumping: frog.jumping, sinkT }; },
    get rows() { return rows.map(r => ({ y: r.y, dir: r.dir, speed: r.speed, pads: r.pads.map(p => p.x) })); },
    get trees() { return trees.map(t => t.x); },
    get message() { return loseCause; },
    get sinkT() { return sinkT; },
    jump: doJump,
    placePad(rowIdx, padIdx, x) {
      const row = rows[rowIdx], p = row.pads[padIdx];
      p.s = mod(x + PAD_W / 2, TRACK);
      positionPad(p, row);
    },
    constants: { W, H, N_ROWS, ROW_GAP, ROW0_Y, BANK_Y, PAD_W, PAD_HIT, TREE_HALF, SINK_TIME, WARN_TIME, TRACK }
  };

  /* ---------- boot ---------- */
  function boot() {
    fit();
    initWater();
    initBank();
    paintMute();
    buildLevel();
    state = 'title';
    game.classList.add('intro');
    last = performance.now();
    requestAnimationFrame(frame);
  }
  boot();
})();
