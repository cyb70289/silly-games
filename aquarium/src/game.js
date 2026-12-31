/* ============================================================
   欢乐水族馆 — decorate an empty fish tank in six hands-on steps:
   pour gravel + brush a slope, place wood & pebbles, plant
   aquatic plants on the wood, pour water, add fish, feed them.
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#2A2338';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mkSvg = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  /* ---------- geometry & tuning ---------- */
  const SAND_N = 29, SX0 = 304, SX1 = 856, SDX = (SX1 - SX0) / (SAND_N - 1);
  const FLOOR_B = 498, FLOOR_F = 586;
  const WATER_FULL = 212, WATER_START = 566, WATER_POUR_TIME = 4.0;
  const SAND_POUR_TIME = 3.4;
  const TB = [], TF = [];
  for (let i = 0; i < SAND_N; i++) {
    TB.push(66 + 3.2 * Math.sin(i * 0.45 + 0.4));
    TF.push(26 + 2.2 * Math.sin(i * 0.62 + 1.1));
  }
  const TOTAL_TARGET = TB.reduce((s, v) => s + v, 0) + TF.reduce((s, v) => s + v, 0);
  const FISH_COLORS = [
    { c: '#FF9A3D', d: '#E0741C' }, { c: '#FFD23F', d: '#E3A51B' },
    { c: '#FF7FA5', d: '#DF5A84' }, { c: '#B58CFF', d: '#8860DF' }
  ];
  const STEP_INFO = [null,
    { name: '倒底砂', tip: '把底砂袋拖到鱼缸里，按住倒砂', tray: '工具', hint: '拖到鱼缸里，按住倒砂' },
    { name: '摆木头石头', tip: '把 2 根粗树枝和 4 块鹅卵石拖进鱼缸，摆好后还能再挪', tray: '素材', hint: '拖进鱼缸摆好' },
    { name: '种水草', tip: '把 3 株水草拖到树枝上', tray: '水草', hint: '放到木头上' },
    { name: '倒水', tip: '把水桶拖到鱼缸上方，按住倒水', tray: '工具', hint: '拖到鱼缸上方，按住倒水' },
    { name: '放鱼', tip: '把装鱼的大袋子拖到鱼缸上方，松手倒进去', tray: '放鱼', hint: '拖到鱼缸上方松手' },
    { name: '喂鱼粮', tip: '点鱼缸放鱼粮，或者从罐子里拖一颗进去，一共 4 粒', tray: '鱼粮', hint: '点鱼缸放一粒鱼粮' }
  ];

  /* ---------- DOM ---------- */
  const game = $('game'), stage = $('stage');
  const dragLayer = $('dragLayer'), confettiLayer = $('confettiLayer'), fxLayer = $('fxLayer');
  const propsLayer = $('propsLayer'), plantLayer = $('plantLayer');
  const fishLayer = $('fishLayer'), pelletLayer = $('pelletLayer'), bubbleLayer = $('bubbleLayer');
  const sandGroup = $('sandGroup'), sandTop = $('sandTop'), sandFront = $('sandFront');
  const sandEdge = $('sandEdge'), sandRidge = $('sandRidge');
  const waterGroup = $('waterGroup'), waterBody = $('waterBody');
  const waterSurface = $('waterSurface'), waterSurface2 = $('waterSurface2');
  const traySlots = $('traySlots'), trayTitle = $('trayTitle'), trayHint = $('trayHint');
  const stepNo = $('stepNo'), stepName = $('stepName'), stepTip = $('stepTip'), stepBar = $('stepBar');
  const clList = $('clList'), toastEl = $('toast');
  const muteBtn = $('muteBtn'), winOverlay = $('winOverlay'), replayBtn = $('replayBtn');

  /* ---------- view scaling ---------- */
  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  /* ---------- state ---------- */
  let step = 1, phase = 'pour', advancing = false, won = false;
  let time = 0, last = 0, toastUntil = 0;
  let sand, woods = [], stones = [], plants = [];
  let water = { level: 0 };
  let fish = [], pellets = [], pelletsSpawned = 0, eaten = 0;
  let bagAnim = null;
  let drag = null, pointer = { x: 0, y: 0, down: false };
  let bubbles = [], fx = [], pending = [];
  let grainStreamEl = null, waterStreamEl = null;
  let slotRects = {};
  let sfx = { grain: 0, sand: 0, brush: 0, water: 0, drop: 0 };

  /* ============================================================
     Art helpers (all icons are centered around 0,0)
     ============================================================ */
  function iconSandBag() {
    return `
      <path d="M -54 70 Q -70 20 -46 -34 Q -38 -52 -14 -56 L 8 -76 L 24 -58 Q 56 -50 62 -14 Q 76 30 52 70 Q 30 84 -4 84 Q -36 84 -54 70 Z" fill="#EBCB8E" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M -46 -34 Q -38 -52 -14 -56 L 8 -76 L 24 -58 Q 46 -52 58 -30" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M -8 -68 Q 8 -60 24 -68" fill="none" stroke="#C9563A" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="-24" cy="6" rx="11" ry="8" fill="#C99A63"/>
      <ellipse cx="6" cy="20" rx="12" ry="8.5" fill="#B38250"/>
      <ellipse cx="30" cy="2" rx="10" ry="7" fill="#D9AE72"/>
      <ellipse cx="-18" cy="42" rx="11" ry="8" fill="#A87A4B"/>
      <ellipse cx="14" cy="54" rx="10" ry="7.5" fill="#D9AE72"/>
      <ellipse cx="36" cy="36" rx="9" ry="7" fill="#C99A63"/>
      <text x="2" y="2" text-anchor="middle" font-family="ZCOOL KuaiLe" font-size="30" fill="#7A5630">底砂</text>
    `;
  }
  function iconBrush() {
    let bristles = '';
    for (let x = -36; x <= 36; x += 12) {
      bristles += `<path d="M ${x} 0 L ${x} ${22 + (x % 24 === 0 ? 4 : 0)}" stroke="#F1D18C" stroke-width="7" stroke-linecap="round"/>`;
    }
    return `
      <rect x="-9" y="-92" width="18" height="64" rx="9" fill="#E2A45E" stroke="${INK}" stroke-width="5"/>
      <rect x="-42" y="-34" width="84" height="36" rx="10" fill="#C98B4E" stroke="${INK}" stroke-width="5"/>
      ${bristles}
      <path d="M -42 -4 H 42" stroke="${INK}" stroke-width="4"/>
    `;
  }
  function iconWood(type = 0) {
    if (type === 1) {
      return `
        <path d="M -80 8 Q -76 -10 -54 -16 Q -46 -34 -50 -54 Q -52 -76 -34 -86 Q -16 -94 -8 -78 Q -4 -62 -18 -46 Q 2 -48 16 -62 Q 32 -82 48 -72 Q 60 -58 40 -40 Q 28 -24 42 -16 Q 66 -12 82 4 Q 60 16 26 10 Q -8 18 -38 10 Q -62 16 -80 8 Z" fill="url(#gWood)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M -62 -2 Q -46 -12 -34 -34 M -42 -50 Q -34 -68 -26 -76 M 22 -60 Q 34 -72 44 -64 M 4 -22 Q 22 -16 42 -14 M -42 4 Q -10 6 16 0" fill="none" stroke="#7C4E2A" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>
        <path d="M -45 -36 Q -45 -56 -35 -68 M 24 -71 Q 36 -75 44 -69" fill="none" stroke="#E3B98A" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>
        <circle cx="14" cy="-16" r="4.5" fill="#7C4E2A" opacity=".8"/>
      `;
    }
    return `
      <path d="M -96 6 Q -94 -12 -72 -16 Q -58 -32 -36 -28 Q -22 -48 2 -42 Q 20 -56 38 -40 Q 60 -42 68 -22 Q 90 -20 96 0 Q 82 14 54 10 Q 24 16 -2 12 Q -34 18 -62 10 Q -84 14 -96 6 Z" fill="url(#gWood)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M 16 -42 Q 28 -64 48 -76 Q 62 -64 46 -40 Z" fill="url(#gWood)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M -78 -4 Q -46 -16 -12 -6 Q 12 2 36 -8 M -52 -20 Q -24 -32 4 -24 M 42 -22 Q 62 -28 80 -12 M -70 4 Q -32 2 0 8 M 18 -2 Q 40 4 62 -2" fill="none" stroke="#7C4E2A" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>
      <path d="M -80 -10 Q -62 -26 -42 -24 M 28 -52 Q 38 -64 46 -68" fill="none" stroke="#E3B98A" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>
      <circle cx="56" cy="-14" r="4.5" fill="#7C4E2A" opacity=".8"/>
    `;
  }
  function iconStone(idx = 0) {
    const shapes = [
      'M -38 12 Q -44 -12 -22 -24 Q 2 -38 28 -24 Q 46 -12 40 10 Q 22 22 -4 20 Q -26 22 -38 12 Z',
      'M -42 8 Q -40 -16 -14 -22 Q 10 -34 32 -18 Q 48 -6 40 12 Q 20 24 -8 20 Q -32 22 -42 8 Z',
      'M -34 14 Q -46 -6 -26 -22 Q -4 -36 22 -26 Q 44 -18 44 4 Q 32 22 4 22 Q -20 24 -34 14 Z'
    ];
    const styles = [
      { hi: '#F2F7FB', dot: '#7B8896' },
      { hi: '#FBF2E6', dot: '#8A7A66' },
      { hi: '#EEF9F4', dot: '#6E8A82' },
      { hi: '#F6F0FB', dot: '#807693' }
    ];
    const st = styles[idx % 4];
    return `
      <path d="${shapes[idx % 3]}" fill="url(#gStone${idx % 4})" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M -24 -14 Q -6 -28 16 -20" fill="none" stroke="${st.hi}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
      <circle cx="14" cy="2" r="3" fill="${st.dot}"/>
      <circle cx="-10" cy="8" r="2.4" fill="${st.dot}"/>
      <circle cx="26" cy="-8" r="2" fill="${st.dot}"/>
    `;
  }
  function iconPlant(type) {
    if (type === 0) {
      return `
        <path d="M -12 0 Q -30 -42 -42 -92 Q -22 -58 -4 -12 Z" fill="#63C05A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M -2 0 Q -6 -56 -14 -108 Q 8 -64 8 -8 Z" fill="#7ED26B" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M 8 0 Q 24 -48 42 -84 Q 32 -36 18 0 Z" fill="#5BB153" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M -2 -8 Q -4 -56 -10 -92" fill="none" stroke="#3F9646" stroke-width="2.5" stroke-linecap="round"/>
      `;
    }
    if (type === 1) {
      let leaves = '';
      for (let k = 0; k < 7; k++) {
        const y = -16 - k * 12, side = k % 2 === 0 ? -1 : 1;
        leaves += `<ellipse cx="${side * 12}" cy="${y}" rx="13" ry="6.5" fill="${k % 2 ? '#7ED26B' : '#F2705E'}" stroke="${INK}" stroke-width="3.5" transform="rotate(${side * -24} ${side * 12} ${y})"/>`;
      }
      return `
        <path d="M 0 0 Q -8 -42 4 -100" fill="none" stroke="#4F9E4A" stroke-width="5" stroke-linecap="round"/>
        ${leaves}
      `;
    }
    return `
      <path d="M -4 0 Q -38 -22 -54 -74 Q -20 -66 0 -12 Z" fill="#4FB36A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M 2 0 Q 38 -20 54 -68 Q 18 -62 -2 -10 Z" fill="#5FC77A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M 0 0 Q -10 -46 2 -94 Q 18 -48 10 0 Z" fill="#6ED487" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M -2 -8 Q -18 -36 -38 -60 M 4 -8 Q 20 -34 38 -54 M 2 -10 Q 2 -46 2 -78" fill="none" stroke="#3F9646" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }
  function iconBucket() {
    return `
      <path d="M -46 -46 L 46 -46 L 34 42 Q 32 50 22 50 L -22 50 Q -32 50 -34 42 Z" fill="#5DBBE8" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <ellipse cx="0" cy="-46" rx="46" ry="13" fill="#CFF3FF" stroke="${INK}" stroke-width="5"/>
      <ellipse cx="0" cy="-45" rx="33" ry="8" fill="#7FD8F5"/>
      <path d="M -42 -34 Q 0 -94 42 -34" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
      <path d="M -28 -8 L 28 -8" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".45"/>
    `;
  }
  function iconFishBag() {
    const mini = (x, y, c, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><path d="M -22 0 Q -8 -15 12 -8 Q 22 -4 22 0 Q 22 4 12 8 Q -8 15 -22 0 Z M -22 0 L -36 -11 L -36 11 Z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`;
    return `
      <path d="M -46 -62 Q -76 -10 -60 46 Q -40 80 0 80 Q 40 80 60 46 Q 76 -10 46 -62 Q 24 -74 0 -70 Q -24 -74 -46 -62 Z" fill="#DFF7FB" stroke="${INK}" stroke-width="5" stroke-linejoin="round" opacity=".95"/>
      <path d="M -50 -12 Q 0 -24 50 -12 Q 64 26 52 50 Q 30 74 0 74 Q -30 74 -52 50 Q -64 28 -50 -12 Z" fill="#7FD8F5" opacity=".7"/>
      ${mini(-16, -4, '#FF9A3D', 0.62, false)}
      ${mini(18, 10, '#FFD23F', 0.58, true)}
      ${mini(-8, 30, '#FF7FA5', 0.6, false)}
      ${mini(20, 40, '#B58CFF', 0.52, true)}
      <path d="M -44 -28 Q -56 0 -50 26" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".65"/>
      <path d="M -18 -68 Q 0 -56 20 -70" fill="none" stroke="#E7704C" stroke-width="9" stroke-linecap="round"/>
      <path d="M -12 -78 Q 0 -90 12 -78" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    `;
  }
  function iconJar(rem) {
    const spots = [[-18, 4], [4, 2], [-10, 26], [16, 24]];
    let balls = '';
    for (let i = 0; i < rem; i++) balls += `<circle cx="${spots[i][0]}" cy="${spots[i][1]}" r="8.5" fill="#D98A3A" stroke="${INK}" stroke-width="3.5"/><circle cx="${spots[i][0] - 2.5}" cy="${spots[i][1] - 2.5}" r="2" fill="#F6C58C"/>`;
    return `
      <rect x="-42" y="-46" width="84" height="102" rx="18" fill="#E9FAFD" stroke="${INK}" stroke-width="5"/>
      <rect x="-34" y="-64" width="68" height="22" rx="8" fill="#E7704C" stroke="${INK}" stroke-width="5"/>
      ${balls}
      <path d="M -32 -28 Q -40 -2 -34 30" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".65"/>
    `;
  }
  function iconPellet() {
    return `<circle r="9" fill="#D98A3A" stroke="${INK}" stroke-width="3.5"/><circle cx="-2.5" cy="-2.5" r="2.2" fill="#F6C58C"/>`;
  }

  /* ============================================================
     Sand profiles & geometry
     ============================================================ */
  function makeLumps() {
    const smooth = (lo, hi) => {
      let a = Array.from({ length: SAND_N }, () => rnd(lo, hi));
      for (let pass = 0; pass < 2; pass++) {
        const b = a.slice();
        for (let i = 0; i < SAND_N; i++) {
          const l = a[Math.max(0, i - 1)], r = a[Math.min(SAND_N - 1, i + 1)];
          b[i] = (l + a[i] * 2 + r) / 4;
        }
        a = b;
      }
      const mean = a.reduce((s, v) => s + v, 0) / SAND_N;
      return a.map(v => v / mean);
    };
    return { b: smooth(0.72, 1.28), f: smooth(0.78, 1.22) };
  }
  function sandHAt(arr, x) {
    const c = clamp((x - SX0) / SDX, 0, SAND_N - 1);
    const i0 = Math.floor(c), f = c - i0;
    return lerp(arr[i0], arr[Math.min(SAND_N - 1, i0 + 1)], f);
  }
  function sandBackTop(x) { return FLOOR_B - sandHAt(sand.hB, x); }
  function sandFrontTop(x) { return FLOOR_F - sandHAt(sand.hF, x); }
  function sandTopY(x, t) { return lerp(sandBackTop(x), sandFrontTop(x), t); }
  function depthFromY(x, y) {
    const b = sandBackTop(x), f = sandFrontTop(x);
    return clamp((y - b) / Math.max(1, f - b), 0.1, 0.94);
  }
  function updateSand() {
    const any = sand.hB.some(v => v > 0.3) || sand.hF.some(v => v > 0.3);
    sandGroup.style.display = any ? '' : 'none';
    if (!any) return;
    const bx = [], fx = [];
    for (let i = 0; i < SAND_N; i++) { bx.push([SX0 + i * SDX, FLOOR_B - sand.hB[i]]); fx.push([SX0 + i * SDX, FLOOR_F - sand.hF[i]]); }
    let top = 'M', front = 'M', edge = 'M', ridge = 'M';
    for (let i = 0; i < SAND_N; i++) {
      const [x, y] = bx[i];
      top += `${i ? ' L' : ' '}${x.toFixed(1)} ${y.toFixed(1)}`;
      ridge += `${i ? ' L' : ' '}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    for (let i = SAND_N - 1; i >= 0; i--) {
      const [x, y] = fx[i];
      top += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    top += ' Z';
    for (let i = 0; i < SAND_N; i++) {
      const [x, y] = fx[i];
      front += `${i ? ' L' : ' '}${x.toFixed(1)} ${y.toFixed(1)}`;
      edge += `${i ? ' L' : ' '}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    front += ` L${SX1} ${FLOOR_F} L${SX0} ${FLOOR_F} Z`;
    sandTop.setAttribute('d', top);
    sandFront.setAttribute('d', front);
    sandEdge.setAttribute('d', edge);
    sandRidge.setAttribute('d', ridge);
  }

  /* ============================================================
     Water, bubbles, streams
     ============================================================ */
  function currentWaterY() { return lerp(WATER_START, WATER_FULL, clamp(water.level, 0, 1)); }
  function updateWaterVisual() {
    const wy = currentWaterY();
    waterGroup.style.display = water.level > 0.002 ? '' : 'none';
    if (water.level <= 0.002) return;
    waterBody.setAttribute('y', wy.toFixed(1));
    waterBody.setAttribute('height', Math.max(0, 586 - wy).toFixed(1));
    let d1 = '', d2 = '';
    for (let x = 300; x <= 860; x += 40) {
      const y1 = wy + Math.sin(x * 0.05 + time * 2.4) * 2.2 + Math.sin(x * 0.021 - time * 1.3) * 1.4;
      const y2 = wy + 9 + Math.sin(x * 0.043 - time * 1.8) * 2 + Math.sin(x * 0.03 + time * 1.1) * 1.2;
      d1 += `${x === 300 ? 'M' : ' L'}${x} ${y1.toFixed(1)}`;
      d2 += `${x === 300 ? 'M' : ' L'}${x} ${y2.toFixed(1)}`;
    }
    waterSurface.setAttribute('d', d1);
    waterSurface2.setAttribute('d', d2);
  }
  function initBubbles() {
    bubbleLayer.innerHTML = '';
    bubbles = [];
    for (let i = 0; i < 16; i++) {
      const el = mkSvg('circle', { r: rnd(2.4, 5.2).toFixed(1), fill: '#FFFFFF', 'fill-opacity': '.18', stroke: '#E8FCFF', 'stroke-width': 2.2, style: 'display:none' });
      bubbleLayer.appendChild(el);
      bubbles.push({ x: rnd(320, 840), y: rnd(240, 580), r: +el.getAttribute('r'), speed: rnd(22, 44), phase: rnd(0, 6.28), el });
    }
  }
  function updateBubbles(dt) {
    const wy = currentWaterY();
    for (const b of bubbles) {
      if (water.level <= 0.02) { b.el.style.display = 'none'; continue; }
      b.y -= b.speed * dt; b.phase += dt;
      if (b.y < wy + 8) { b.y = 566 + rnd(0, 12); b.x = rnd(320, 840); }
      const show = b.y > wy + 5 && b.y < 584;
      b.el.style.display = show ? '' : 'none';
      if (show) {
        b.el.setAttribute('cx', (b.x + Math.sin(b.phase * 1.6) * 7).toFixed(1));
        b.el.setAttribute('cy', b.y.toFixed(1));
      }
    }
  }
  function ensureStreams() {
    if (grainStreamEl && grainStreamEl.isConnected) return;
    grainStreamEl = mkSvg('path', { fill: 'none', stroke: '#E4BE8A', 'stroke-width': 9, 'stroke-linecap': 'round', opacity: '.9', style: 'display:none' });
    waterStreamEl = mkSvg('path', { fill: 'none', stroke: '#A9ECFA', 'stroke-width': 11, 'stroke-linecap': 'round', opacity: '.88', style: 'display:none' });
    fxLayer.appendChild(grainStreamEl);
    fxLayer.appendChild(waterStreamEl);
  }
  function hideStreams() {
    if (grainStreamEl) grainStreamEl.style.display = 'none';
    if (waterStreamEl) waterStreamEl.style.display = 'none';
  }

  /* ============================================================
     FX particles
     ============================================================ */
  function fxAdd(html, x, y, o = {}) {
    if (fx.length > 150) return;
    const g = mkSvg('g', {});
    g.innerHTML = html;
    fxLayer.appendChild(g);
    fx.push({
      el: g, x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0,
      life: o.life || 0.5, max: o.life || 0.5, ring: o.ring || null
    });
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life -= dt;
      if (p.life <= 0) { p.el.remove(); fx.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.ring) {
        const c = p.el.firstChild;
        const k = 1 - p.life / p.max;
        c.setAttribute('r', (p.ring.r0 + p.ring.grow * k).toFixed(1));
        c.setAttribute('opacity', ((1 - k) * 0.85).toFixed(2));
      }
      p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      const c = p.el.firstChild;
      if (c && !p.ring) c.setAttribute('opacity', clamp(p.life / p.max * 1.6, 0, 1).toFixed(2));
    }
  }
  function grainDust(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      const col = ['#E4B981', '#B38250', '#D5A972', '#9E7447'][Math.floor(rnd(0, 4))];
      const rx = rnd(2, 3.8);
      fxAdd(`<ellipse rx="${rx.toFixed(1)}" ry="${(rx * 0.78).toFixed(1)}" fill="${col}"/>`, x + rnd(-8, 8), y + rnd(-4, 4),
        { vx: rnd(-26, 26), vy: rnd(-50, 20), g: 420, life: rnd(0.3, 0.55) });
    }
  }
  function droplet(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      fxAdd('<circle r="3.4" fill="#BDF3FF" stroke="#FFFFFF" stroke-width="1.2"/>', x + rnd(-8, 8), y,
        { vx: rnd(-40, 40), vy: rnd(-90, -30), g: 430, life: rnd(0.3, 0.55) });
    }
  }
  function ringFx(x, y, r0 = 6, grow = 34, life = 0.6) {
    fxAdd(`<circle r="${r0}" fill="none" stroke="#FFFFFF" stroke-width="3.2" opacity=".85"/>`, x, y, { life, ring: { r0, grow } });
  }
  function heartFx(x, y) {
    fxAdd(`<path d="M0 4 C -8 -6 -15 2 -6 10 L0 16 L6 10 C 15 2 8 -6 0 4 Z" fill="#FF6B8A" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`, x, y,
      { vx: rnd(-18, 18), vy: -46, g: -18, life: 1.0 });
  }
  function sparkleFx(x, y) {
    fxAdd(`<path d="M0 -12 L3.2 -3.2 L12 0 L3.2 3.2 L0 12 L-3.2 3.2 L-12 0 L-3.2 -3.2 Z" fill="#FFE576" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, x, y,
      { vx: rnd(-46, 46), vy: rnd(-56, -16), g: 60, life: 0.7 });
  }

  /* ============================================================
     Tray
     ============================================================ */
  function makeSlot(id, x, y, w, h, art, tf, label, placed = false, noDrag = false) {
    const cx = x + w / 2, cy = y + h / 2 - 6;
    const g = mkSvg('g', {});
    g.appendChild(mkSvg('rect', { x, y, width: w, height: h, rx: 18, class: 'slot-bg' + (placed ? ' placed' : '') }));
    if (placed) {
      const c = mkSvg('text', { x: cx, y: cy + 10, class: 'check-mark' });
      c.textContent = '✓';
      g.appendChild(c);
    } else {
      const wrap = mkSvg('g', { transform: `translate(${cx} ${cy}) ${tf || ''}` });
      wrap.innerHTML = art;
      if (!noDrag) wrap.setAttribute('data-drag-id', id);
      else wrap.setAttribute('opacity', '.4');
      g.appendChild(wrap);
    }
    const t = mkSvg('text', { x: cx, y: y + h - 12, class: 'tray-slot-label' });
    t.textContent = label;
    g.appendChild(t);
    traySlots.appendChild(g);
    slotRects[id] = { cx, cy, x, y, w, h };
  }
  function buildTray() {
    traySlots.innerHTML = '';
    slotRects = {};
    const info = step <= 6 ? STEP_INFO[step] : { tray: '完成', hint: '点「再玩一次」再养一缸' };
    trayTitle.textContent = info.tray;
    trayHint.textContent = info.hint;
    if (step > 6 || won) return;

    if (step === 1) {
      if (phase === 'pour') makeSlot('sandbag', 936, 196, 214, 212, iconSandBag(), 'translate(0 2) scale(.9)', '底砂袋');
      else if (phase === 'brush') makeSlot('brush', 936, 196, 214, 212, iconBrush(), 'translate(0 14) scale(.92)', '刷子');
      trayHint.textContent = phase === 'pour' ? '拖到鱼缸里，按住倒砂' : phase === 'brush' ? '来回拖动，把砂刷平' : '底砂铺好啦！';
    } else if (step === 2) {
      const items = [...woods, ...stones];
      items.forEach((it, k) => {
        const col = k % 2, row = Math.floor(k / 2);
        const x = 922 + col * 130, y = 186 + row * 122, w = 118, h = 112;
        if (it.kind === 'wood') makeSlot(it.id, x, y, w, h, iconWood(it.variant), `translate(0 6) scale(${it.variant ? 0.5 : 0.54})`, '粗树枝', it.placed);
        else makeSlot(it.id, x, y, w, h, iconStone(it.idx), `translate(0 4) scale(${(0.78 * it.sc).toFixed(2)}) rotate(${it.rot})${it.flip ? ' scale(-1 1)' : ''}`, '鹅卵石', it.placed);
      });
    } else if (step === 3) {
      plants.forEach((p, i) => {
        makeSlot(p.id, 938, 186 + i * 122, 210, 112, iconPlant(p.type), 'translate(0 36) scale(.72)', ['水草', '红草', '大叶草'][p.type], p.placed);
      });
    } else if (step === 4) {
      makeSlot('bucket', 936, 200, 214, 200, iconBucket(), 'translate(0 6) scale(.92)', '水桶');
    } else if (step === 5) {
      if (!bagAnim) makeSlot('fishbag', 936, 182, 214, 240, iconFishBag(), 'translate(0 0) scale(.92)', '装鱼的袋子');
      else trayHint.textContent = '小鱼入水啦！';
    } else if (step === 6) {
      const rem = Math.max(0, 4 - pelletsSpawned);
      makeSlot('pellet', 936, 196, 214, 208, iconJar(rem), 'translate(0 4) scale(.95)', rem > 0 ? `鱼粮 剩${rem}粒` : '鱼粮放完啦', false, rem === 0);
    }
  }

  /* ============================================================
     Wood, stones & plants rendering
     ============================================================ */
  function propBaseY(it) { return sandTopY(it.x, it.t) + 2; }
  function findWood(id) { return woods.find(w => w.id === id); }
  function findProp(id) { return [...woods, ...stones].find(p => p.id === id); }
  function anchorWorld(wood, k) {
    const [ax, ay] = wood.anchors[k];
    const r = wood.rot * Math.PI / 180;
    const rx = ax * Math.cos(r) - ay * Math.sin(r);
    const ry = ax * Math.sin(r) + ay * Math.cos(r);
    return { x: wood.x + rx, y: propBaseY(wood) + ry };
  }
  function renderProps() {
    propsLayer.innerHTML = '';
    const list = [...woods, ...stones].filter(p => p.placed).sort((a, b) => propBaseY(a) - propBaseY(b));
    for (const it of list) {
      const g = mkSvg('g', { transform: `translate(${it.x.toFixed(1)} ${propBaseY(it).toFixed(1)}) rotate(${it.rot}) scale(${it.sc || 1})` });
      g.setAttribute('data-placed-id', it.id);
      const hit = it.kind === 'wood' ? { x: -96, y: -72, w: 192, h: 92 } : { x: -48, y: -42, w: 96, h: 66 };
      let html = it.kind === 'wood' ? iconWood(it.variant) : iconStone(it.idx);
      if (it.kind === 'stone' && it.flip) html = `<g transform="scale(-1 1)">${html}</g>`;
      html += `<rect x="${hit.x}" y="${hit.y}" width="${hit.w}" height="${hit.h}" fill="#000000" opacity="0" pointer-events="all" class="placed-hit"/>`;
      g.innerHTML = html;
      propsLayer.appendChild(g);
    }
  }
  function renderPlants() {
    plantLayer.innerHTML = '';
    const list = plants.filter(p => p.placed && p.attach)
      .map(p => ({ p, wood: findWood(p.attach.w) })).filter(o => o.wood)
      .sort((a, b) => propBaseY(a.wood) - propBaseY(b.wood));
    for (const { p, wood } of list) {
      const a = anchorWorld(wood, p.attach.k);
      const g = mkSvg('g', { transform: `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${p.tilt}) scale(.92)` });
      g.setAttribute('data-placed-id', p.id);
      g.innerHTML = iconPlant(p.type) + `<rect x="-26" y="-104" width="52" height="112" fill="#000000" opacity="0" pointer-events="all" class="placed-hit"/>`;
      plantLayer.appendChild(g);
    }
  }
  function anchorTaken(wid, k, exceptId) {
    return plants.some(p => p.placed && p.id !== exceptId && p.attach && p.attach.w === wid && p.attach.k === k);
  }
  function nearestAnchor(p, exceptId) {
    let best = null, bd = 1e9;
    for (const w of woods) {
      if (!w.placed) continue;
      for (let k = 0; k < w.anchors.length; k++) {
        if (anchorTaken(w.id, k, exceptId)) continue;
        const a = anchorWorld(w, k);
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d < bd) { bd = d; best = { w: w.id, k, x: a.x, y: a.y }; }
      }
    }
    return bd <= 100 ? best : null;
  }

  /* ============================================================
     Fish
     ============================================================ */
  function fishArt(idx, happy) {
    const { c, d } = FISH_COLORS[idx];
    const eye = happy
      ? `<path d="M 8 -8 Q 14 -14 20 -8" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`
      : `<g><circle cx="14" cy="-5" r="6.5" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/><circle cx="15.6" cy="-5" r="3.1" fill="${INK}"/><circle cx="16.8" cy="-6.6" r="1.2" fill="#FFFFFF"/></g>`;
    const mouth = happy
      ? `<path d="M 24 5 Q 29 12 34 4" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`
      : `<path d="M 26 5 Q 31 6 29 10" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    return `
      <g class="tail"><path d="M -24 0 L -52 -20 Q -44 0 -52 20 Z" fill="${d}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>
      <path d="M -12 -17 Q 0 -37 18 -18 Z" fill="${d}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <ellipse cx="0" cy="0" rx="31" ry="20" fill="${c}" stroke="${INK}" stroke-width="4"/>
      <ellipse cx="9" cy="10" rx="17" ry="8" fill="#FFF6E0" opacity=".55"/>
      <path d="M -2 16 Q 8 29 19 15 Z" fill="${d}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="-14" cy="-6" rx="7" ry="4" fill="#FFFFFF" opacity=".35"/>
      <circle cx="6" cy="4" r="4" fill="#FF8FA3" opacity=".5"/>
      ${eye}${mouth}
    `;
  }
  function makeFish(idx, x, y, vx, vy) {
    const el = mkSvg('g', { class: 'fish' });
    el.innerHTML = `<g class="fish-art">${fishArt(idx, false)}</g>`;
    fishLayer.appendChild(el);
    const f = {
      idx, x, y, vx, vy, dir: vx < 0 ? -1 : 1, size: 1, fed: false, growT: 0,
      state: 'drop', tx: x, ty: y, retargetT: 0, tailPhase: rnd(0, 6.28),
      el, tailEl: el.querySelector('.tail'), bubbleT: rnd(1, 3)
    };
    fish.push(f);
    return f;
  }
  function fishEnterWater(f) {
    f.state = 'swim';
    f.vy = 0;
    f.vx = rnd(-70, 70);
    f.retargetT = 0;
    ringFx(f.x, WATER_FULL + 4, 8, 36, 0.55);
    droplet(f.x, WATER_FULL, 5);
    if (sfx.drop <= 0) { Snd.fishPlop(); sfx.drop = 0.12; }
  }
  function easeOutBack(t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function updateFish(dt) {
    if (!fish.length) return;
    sfx.drop = Math.max(0, sfx.drop - dt);
    const wy = currentWaterY();
    for (const f of fish) {
      f.tailPhase += dt * (f.fed ? 13 : 10);
      if (f.state === 'drop') {
        f.vy += 1200 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.y >= wy + 26 && f.vy > 0) fishEnterWater(f);
      } else {
        if (f.fed && f.growT < 1) {
          f.growT = Math.min(1, f.growT + dt / 0.55);
          f.size = 1 + 0.85 * easeOutBack(f.growT);
        }
        let targetPel = null;
        if (!f.fed && pellets.length) {
          let bd = 1e9;
          for (const p of pellets) {
            const d = Math.hypot(p.x - f.x, p.y - f.y);
            if (d < bd) { bd = d; targetPel = p; }
          }
        }
        let tx, ty, speed;
        if (targetPel) {
          tx = targetPel.x; ty = targetPel.y;
          speed = 115;
          const d = Math.hypot(tx - f.x, ty - f.y);
          if (d < 20) { eatPellet(f, targetPel); continue; }
        } else {
          f.retargetT -= dt;
          if (f.retargetT <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 26) {
            f.tx = rnd(345, 815);
            f.ty = rnd(wy + 58, 424);
            f.retargetT = rnd(1.4, 3.0);
          }
          tx = f.tx; ty = f.ty;
          speed = 60 + (f.idx % 2) * 12 + (f.fed ? 16 : 0);
        }
        const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
        let sepX = 0, sepY = 0;
        if (!targetPel) {
          for (const o of fish) {
            if (o === f) continue;
            const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy);
            if (od > 0.1 && od < 100) { sepX += ox / od * (1 - od / 100); sepY += oy / od * (1 - od / 100); }
          }
        }
        const dvx = dx / d * speed + sepX * 110, dvy = dy / d * speed + sepY * 110;
        const k = 1 - Math.exp(-(targetPel ? 3.2 : 2.2) * dt);
        f.vx += (dvx - f.vx) * k;
        f.vy += (dvy - f.vy) * k;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const maxY = targetPel ? sandTopY(f.x, 0.55) - 8 : 426;
        const minY = wy + 42;
        if (f.x < 330) { f.x = 330; f.vx = Math.abs(f.vx) * 0.5; f.tx = rnd(420, 700); }
        if (f.x > 830) { f.x = 830; f.vx = -Math.abs(f.vx) * 0.5; f.tx = rnd(420, 700); }
        if (f.y < minY) { f.y = minY; f.vy = Math.abs(f.vy) * 0.4; if (!targetPel) f.ty = rnd(minY + 40, 400); }
        if (f.y > maxY) { f.y = maxY; f.vy = -Math.abs(f.vy) * 0.4; if (!targetPel) f.ty = rnd(minY + 20, 380); }
        if (Math.abs(f.vx) > 12) f.dir = f.vx < 0 ? -1 : 1;
        f.bubbleT -= dt;
        if (f.bubbleT <= 0 && water.level > 0.5) {
          f.bubbleT = rnd(1.8, 4.2);
          const bx = f.x + f.dir * 26 * f.size;
          fxAdd('<circle r="3.4" fill="#FFFFFF" fill-opacity=".25" stroke="#E8FCFF" stroke-width="2"/>', bx, f.y - 4,
            { vx: rnd(-4, 4), vy: -34, life: 1.5 });
        }
      }
      f.el.setAttribute('transform', `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) scale(${(f.dir * f.size).toFixed(3)} ${f.size.toFixed(3)})`);
      f.tailEl.setAttribute('transform', `rotate(${(Math.sin(f.tailPhase) * 15).toFixed(1)} -24 0)`);
    }
  }

  /* ============================================================
     Pellets
     ============================================================ */
  function inTankWater(p) {
    const wy = currentWaterY();
    return p.x >= 315 && p.x <= 845 && p.y >= wy + 6 && p.y <= 580;
  }
  function spawnPelletAt(x) {
    if (step !== 6 || won || pelletsSpawned >= 4) return;
    const px = clamp(x, 340, 820);
    const py = currentWaterY() + 10;
    pelletsSpawned++;
    const el = mkSvg('g', {});
    el.innerHTML = iconPellet();
    pelletLayer.appendChild(el);
    pellets.push({ x: px, y: py, vy: 0, age: 0, el });
    ringFx(px, py, 5, 24, 0.45);
    Snd.pellet();
    buildTray();
  }
  function updatePellets(dt) {
    for (const p of pellets) {
      p.age += dt;
      if (p.age > 0.35) {
        p.vy = Math.min(30, p.vy + 45 * dt);
        p.y += p.vy * dt;
        const restY = sandTopY(p.x, 0.55) - 9;
        if (p.y >= restY) { p.y = restY; p.vy = 0; }
      }
      const bob = p.vy === 0 && p.age > 0.35 ? Math.sin(p.age * 3) * 0.9 : 0;
      p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${(p.y + bob).toFixed(1)})`);
    }
  }
  function eatPellet(f, pel) {
    const i = pellets.indexOf(pel);
    if (i >= 0) pellets.splice(i, 1);
    pel.el.remove();
    f.fed = true;
    f.growT = 0;
    f.size = 1;
    f.el.querySelector('.fish-art').innerHTML = fishArt(f.idx, true);
    f.tailEl = f.el.querySelector('.tail');
    eaten++;
    Snd.chomp();
    Snd.grow();
    heartFx(f.x, f.y - 26);
    sparkleFx(f.x + 20, f.y - 14);
    sparkleFx(f.x - 22, f.y - 8);
    ringFx(f.x, f.y, 12, 54, 0.55);
    if (eaten === 4) later(1.0, win);
  }

  /* ============================================================
     Pointer & dragging
     ============================================================ */
  function setPointer(e) {
    const r = game.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) / r.width * W;
    pointer.y = (e.clientY - r.top) / r.height * H;
  }
  function inPourZone(p) { return p.x >= 300 && p.x <= 860 && p.y >= 70 && p.y <= 430; }
  function inTankDrop(p) { return p.x >= 320 && p.x <= 840 && p.y >= 330 && p.y <= 592; }
  function kindOf(id) {
    if (['sandbag', 'brush', 'bucket', 'fishbag', 'pellet'].includes(id)) return id;
    if (id.startsWith('wood') || id.startsWith('stone')) return 'prop';
    if (id.startsWith('plant')) return 'plant';
    return '';
  }
  function startDrag(id, srcEl) {
    if (advancing || won) return;
    const kind = kindOf(id);
    if (!kind) return;
    if (kind === 'sandbag' && !(step === 1 && phase === 'pour')) return;
    if (kind === 'brush' && !(step === 1 && phase === 'brush')) return;
    if (kind === 'bucket' && step !== 4) return;
    if (kind === 'fishbag' && !(step === 5 && !bagAnim)) return;
    if (kind === 'pellet' && !(step === 6 && pelletsSpawned < 4)) return;
    if (kind === 'prop' && step !== 2) return;
    if (kind === 'plant' && step !== 3) return;
    let ghostArt = '', item = null, orig = null;
    if (kind === 'sandbag') ghostArt = iconSandBag();
    else if (kind === 'brush') ghostArt = iconBrush();
    else if (kind === 'bucket') ghostArt = iconBucket();
    else if (kind === 'fishbag') ghostArt = iconFishBag();
    else if (kind === 'pellet') ghostArt = iconPellet();
    else if (kind === 'prop') {
      item = findProp(id);
      if (!item) return;
      orig = { x: item.x, t: item.t };
      if (item.placed && srcEl) srcEl.style.display = 'none';
      ghostArt = item.kind === 'wood' ? iconWood(item.variant) : (item.flip ? `<g transform="scale(-1 1)">${iconStone(item.idx)}</g>` : iconStone(item.idx));
    } else if (kind === 'plant') {
      item = plants.find(p => p.id === id);
      if (!item) return;
      if (item.placed) { orig = { ...item.attach }; item.placed = false; renderPlants(); }
      ghostArt = iconPlant(item.type);
    }
    const ghost = mkSvg('g', {});
    ghost.innerHTML = ghostArt;
    dragLayer.appendChild(ghost);
    if (srcEl) srcEl.classList.add('dragging-src');
    drag = { kind, id, item, orig, ghost, srcEl };
    game.style.cursor = 'grabbing';
    updateGhost();
  }
  function endDrag() {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    if (drag.srcEl && drag.srcEl.classList) drag.srcEl.classList.remove('dragging-src');
    drag = null;
    game.style.cursor = '';
    hideStreams();
  }
  function updateGhost() {
    if (!drag || !drag.ghost) return;
    const p = pointer;
    let tf = '';
    if (drag.kind === 'sandbag') {
      const pour = step === 1 && phase === 'pour' && pointer.down && inPourZone(p);
      tf = `translate(${p.x} ${p.y}) rotate(${pour ? -58 : -14})`;
    } else if (drag.kind === 'brush') {
      tf = `translate(${p.x} ${p.y}) scale(.95)`;
    } else if (drag.kind === 'bucket') {
      const pour = step === 4 && !water.full && pointer.down && inPourZone(p);
      tf = `translate(${p.x} ${p.y}) rotate(${pour ? 56 : 0}) scale(.95)`;
    } else if (drag.kind === 'prop') {
      tf = `translate(${p.x} ${p.y}) rotate(${drag.item.rot}) scale(${drag.item.sc || 1})`;
    } else if (drag.kind === 'plant') {
      tf = `translate(${p.x} ${p.y}) rotate(${drag.item.tilt}) scale(.92)`;
    } else if (drag.kind === 'fishbag') {
      tf = `translate(${p.x} ${p.y}) rotate(-8) scale(.9)`;
    } else if (drag.kind === 'pellet') {
      tf = `translate(${p.x} ${p.y})`;
    }
    drag.ghost.setAttribute('transform', tf);
  }

  function onDown(e) {
    if (won) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setPointer(e);
    pointer.down = true;
    Snd.init();
    e.preventDefault();
    const t = e.target;
    const dragEl = t.closest ? t.closest('[data-drag-id]') : null;
    if (dragEl) {
      if (advancing) return;
      startDrag(dragEl.getAttribute('data-drag-id'), dragEl);
      return;
    }
    const placedEl = t.closest ? t.closest('[data-placed-id]') : null;
    if (placedEl) {
      if (advancing) return;
      const id = placedEl.getAttribute('data-placed-id');
      startDrag(id, placedEl);
      return;
    }
    if (step === 6 && !advancing && inTankWater(pointer)) {
      spawnPelletAt(pointer.x);
    }
  }
  function onMove(e) {
    setPointer(e);
    if (drag) updateGhost();
  }
  function onUp(e) {
    if (e) setPointer(e);
    pointer.down = false;
    if (!drag) return;
    const d = drag, p = { x: pointer.x, y: pointer.y };
    if (d.kind === 'prop') {
      endDrag();
      if (step === 2 && inTankDrop(p) && !advancing) {
        const item = d.item;
        item.x = clamp(p.x, 300 + item.halfW + 2, 860 - item.halfW - 2);
        item.t = depthFromY(item.x, p.y);
        item.placed = true;
        Snd[item.kind === 'wood' ? 'woodDrop' : 'stoneDrop']();
        grainDust(item.x, propBaseY(item), 3);
        renderProps();
        buildTray();
        if (woods.every(w => w.placed) && stones.every(s => s.placed)) advance(3, '木头和石头摆好啦！', 0.6);
      } else {
        renderProps();
        buildTray();
      }
    } else if (d.kind === 'plant') {
      endDrag();
      const item = d.item;
      const snap = step === 3 && !advancing ? nearestAnchor(p, item.id) : null;
      if (snap) {
        item.attach = { w: snap.w, k: snap.k };
        item.placed = true;
        renderPlants();
        buildTray();
        Snd.plant();
        sparkleFx(snap.x, snap.y - 30);
        if (plants.every(pl => pl.placed)) advance(4, '水草种好啦！真茂盛！', 0.6);
      } else if (d.orig) {
        item.attach = d.orig;
        item.placed = true;
        renderPlants();
        Snd.deny();
        toast('水草要放到木头上哦');
      } else {
        buildTray();
        Snd.deny();
        toast('水草要放到木头上哦');
      }
    } else if (d.kind === 'pellet') {
      endDrag();
      if (step === 6 && !advancing && inTankWater(p) && pelletsSpawned < 4) spawnPelletAt(p.x);
      else buildTray();
    } else if (d.kind === 'fishbag') {
      endDrag();
      if (step === 5 && !advancing && !bagAnim && inPourZone(p)) startBagPour(p.x);
      else buildTray();
    } else {
      endDrag();
    }
  }
  function onCancel() {
    if (!drag) { pointer.down = false; return; }
    const kind = drag.kind, item = drag.item, orig = drag.orig;
    endDrag();
    if (kind === 'prop') renderProps();
    else if (kind === 'plant') {
      if (orig && item) { item.attach = orig; item.placed = true; }
      renderPlants();
      buildTray();
    }
  }

  /* ============================================================
     Step 1: pour gravel + brush slope
     ============================================================ */
  function pourSand(dt) {
    const dV = 0.9 * TOTAL_TARGET / SAND_POUR_TIME * dt;
    const ws = [], xs = [];
    let sum = 0;
    for (let i = 0; i < SAND_N; i++) {
      const x = SX0 + i * SDX;
      const w = 0.45 + 0.55 * Math.exp(-Math.pow((x - pointer.x) / 230, 2));
      ws.push(w); sum += w; xs.push(x);
    }
    for (let i = 0; i < SAND_N; i++) {
      const share = dV * ws[i] / sum;
      sand.hB[i] = Math.min(98, sand.hB[i] + share * 0.72 * sand.lumpB[i]);
      sand.hF[i] = Math.min(48, sand.hF[i] + share * 0.28 * sand.lumpF[i]);
    }
    sand.poured += dt;
    const sx = clamp(pointer.x - 2, SX0 + 6, SX1 - 6);
    const surfY = sandTopY(sx, 0.42) - 2;
    const spoutX = pointer.x - 44, spoutY = pointer.y - 6;
    grainStreamEl.style.display = '';
    grainStreamEl.setAttribute('d', `M ${spoutX.toFixed(1)} ${spoutY.toFixed(1)} Q ${(pointer.x - 30).toFixed(1)} ${(pointer.y + 70).toFixed(1)} ${sx.toFixed(1)} ${surfY.toFixed(1)}`);
    sfx.grainAcc = (sfx.grainAcc || 0) + dt;
    while (sfx.grainAcc > 0.035) {
      sfx.grainAcc -= 0.035;
      grainDust(sx + rnd(-14, 14), surfY - rnd(0, 26), 1);
    }
    if (sfx.sand <= 0) { Snd.sandPour(); sfx.sand = 0.15; }
    if (sand.poured >= SAND_POUR_TIME) finishPour();
  }
  function finishPour() {
    sand.poured = SAND_POUR_TIME;
    endDrag();
    hideStreams();
    phase = 'brush';
    updateHUD();
    buildTray();
    toast('底砂倒好啦！');
    Snd.bagEmpty();
  }
  function sandError() {
    let eB = 0, eF = 0, mB = 0, mF = 0;
    for (let i = 0; i < SAND_N; i++) {
      const a = Math.abs(sand.hB[i] - TB[i]), b = Math.abs(sand.hF[i] - TF[i]);
      eB += a; eF += b; mB = Math.max(mB, a); mF = Math.max(mF, b);
    }
    return { avgB: eB / SAND_N, avgF: eF / SAND_N, maxB: mB, maxF: mF };
  }
  function brushSand(dt) {
    const bx = pointer.x, by = pointer.y + 12;
    if (bx < SX0 - 50 || bx > SX1 + 50 || by < 390 || by > 620) return;
    let touched = false;
    for (let i = 0; i < SAND_N; i++) {
      const x = SX0 + i * SDX;
      const w = Math.exp(-Math.pow((x - bx) / 78, 2));
      if (w < 0.025) continue;
      const k = 1 - Math.exp(-8.0 * w * dt);
      sand.hB[i] += (TB[i] - sand.hB[i]) * k;
      sand.hF[i] += (TF[i] - sand.hF[i]) * k;
      touched = true;
    }
    if (!touched) return;
    sfx.grainAcc = (sfx.grainAcc || 0) + dt;
    if (sfx.grainAcc > 0.09) {
      sfx.grainAcc = 0;
      grainDust(bx + rnd(-34, 34), sandTopY(clamp(bx, SX0, SX1), 0.5) + rnd(-6, 12), 1);
    }
    if (sfx.brush <= 0) { Snd.brush(); sfx.brush = 0.16; }
    const err = sandError();
    if (err.maxB < 7.0 && err.maxF < 4.2) {
      endDrag();
      hideStreams();
      phase = 'done';
      updateHUD();
      buildTray();
      Snd.stepDone();
      advance(2, '底砂铺好啦！前低后高，真漂亮', 0.55);
    }
  }

  /* ============================================================
     Step 4: pour water
     ============================================================ */
  function pourWater(dt) {
    const wx = clamp(pointer.x + 26, 320, 840);
    const wy = currentWaterY();
    const spoutX = pointer.x + 30, spoutY = pointer.y + 6;
    waterStreamEl.style.display = '';
    waterStreamEl.setAttribute('d', `M ${spoutX.toFixed(1)} ${spoutY.toFixed(1)} Q ${(spoutX + 12).toFixed(1)} ${((spoutY + wy) / 2).toFixed(1)} ${wx.toFixed(1)} ${wy.toFixed(1)}`);
    sfx.grainAcc = (sfx.grainAcc || 0) + dt;
    if (sfx.grainAcc > 0.12) {
      sfx.grainAcc = 0;
      droplet(wx, wy, 2);
      ringFx(wx, wy, 6, 28, 0.5);
    }
    if (sfx.water <= 0) { Snd.waterPour(); sfx.water = 0.24; }
    water.level = Math.min(1, water.level + dt / WATER_POUR_TIME);
    if (water.level >= 1) {
      water.full = true;
      endDrag();
      hideStreams();
      ringFx(wx, WATER_FULL, 10, 50, 0.6);
      advance(5, '水倒满啦！清澈的水真漂亮', 0.75);
    }
  }

  /* ============================================================
     Step 5: fish bag pour
     ============================================================ */
  function startBagPour(dropX) {
    const bx = clamp(dropX, 420, 700);
    const el = mkSvg('g', {});
    el.innerHTML = iconFishBag();
    dragLayer.appendChild(el);
    const stream = mkSvg('path', { fill: 'none', stroke: '#A9ECFA', 'stroke-width': 12, 'stroke-linecap': 'round', opacity: '.85', style: 'display:none' });
    fxLayer.appendChild(stream);
    bagAnim = { t: 0, x: bx, y: 142, el, stream, next: 0, times: [0.30, 0.45, 0.60, 0.75], done: false };
    buildTray();
    Snd.bagPour();
    toast('哗啦——小鱼进鱼缸啦！');
  }
  function updateBagAnim(dt) {
    if (!bagAnim) return;
    bagAnim.t += dt;
    const t = bagAnim.t;
    const ang = lerp(-8, 76, clamp(t / 0.42, 0, 1));
    bagAnim.el.setAttribute('transform', `translate(${bagAnim.x} ${bagAnim.y}) rotate(${ang.toFixed(1)}) scale(.9)`);
    if (t > 0.3 && t < 1.0) {
      const mouthX = bagAnim.x + 60, mouthY = bagAnim.y + 10;
      const wy = currentWaterY();
      bagAnim.stream.style.display = '';
      bagAnim.stream.setAttribute('d', `M ${mouthX} ${mouthY} Q ${mouthX + 26} ${mouthY + 70} ${mouthX + 18} ${wy.toFixed(1)}`);
      sfx.grainAcc = (sfx.grainAcc || 0) + dt;
      if (sfx.grainAcc > 0.08) {
        sfx.grainAcc = 0;
        droplet(mouthX + 18, wy, 2);
        if (Math.random() < 0.5) ringFx(mouthX + 18, wy, 6, 30, 0.5);
      }
    } else {
      bagAnim.stream.style.display = 'none';
    }
    while (bagAnim.next < 4 && t >= bagAnim.times[bagAnim.next]) {
      const i = bagAnim.next++;
      const f = makeFish(i, bagAnim.x + 46 + i * 7, 168, 70 + (i - 1.5) * 46 + rnd(-10, 10), 80);
      f.dir = 1;
    }
    if (!bagAnim.done && t >= 1.05) {
      bagAnim.done = true;
      bagAnim.stream.remove();
      bagAnim.el.remove();
      bagAnim = null;
      advance(6, '小鱼入水啦！', 0.4);
    }
  }

  /* ============================================================
     Step flow & HUD
     ============================================================ */
  function later(delay, fn) { pending.push({ due: time + delay, fn }); }
  function toast(msg, ms = 2000) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastUntil = time + ms / 1000;
  }
  function advance(next, msg, delay = 0.55) {
    if (advancing || won) return;
    advancing = true;
    Snd.stepDone();
    if (msg) toast(msg, 1400);
    later(delay, () => {
      if (won) return;
      if (step !== next - 1) { advancing = false; return; }
      setStep(next);
    });
  }
  function setStep(n) {
    step = n;
    advancing = false;
    phase = n === 1 ? 'pour' : '';
    updateHUD();
    buildTray();
    if (n === 2) toast('摆上 2 根粗树枝和 4 块大鹅卵石吧！', 2200);
    else if (n === 3) toast('把 3 株水草种到木头上！', 2200);
    else if (n === 4) toast('把水桶拖到鱼缸上方，按住倒水！', 2200);
    else if (n === 5) toast('把装鱼的大袋子拖到鱼缸上方，松手倒进去！', 2400);
    else if (n === 6) toast('点鱼缸放鱼粮，正好 4 粒，一条鱼一粒！', 2400);
    stepBar.classList.remove('pop');
    void stepBar.offsetWidth;
    stepBar.classList.add('pop');
  }
  function updateHUD() {
    const done = step === 7 || won;
    if (done) {
      stepNo.textContent = '完成';
      stepName.textContent = '通关啦！';
      stepTip.textContent = '小鱼们吃饱长大啦，真棒！';
    } else {
      stepNo.textContent = `第 ${step} 步 / 6`;
      stepName.textContent = STEP_INFO[step].name;
      stepTip.textContent = step === 1
        ? (phase === 'pour' ? '把底砂袋拖到鱼缸里，按住倒砂' : phase === 'brush' ? '用刷子把底砂刷平，刷成前面低、后面高' : '底砂铺好啦！')
        : STEP_INFO[step].tip;
    }
    for (const li of clList.children) {
      const s = +li.dataset.step;
      li.classList.toggle('done', done || s < step);
      li.classList.toggle('active', !done && s === step);
    }
  }

  /* ============================================================
     Win & reset
     ============================================================ */
  function spawnConfetti() {
    confettiLayer.innerHTML = '';
    const cols = ['#FFD23F', '#FF6B8A', '#5FCB5A', '#5DBBFF', '#B58CFF', '#FF9A3D', '#FFFDF5'];
    for (let i = 0; i < 70; i++) {
      const g = mkSvg('g', { transform: `translate(${rnd(0, W).toFixed(0)} -20)` });
      const w = rnd(10, 17), h = rnd(8, 15);
      const r = mkSvg('rect', { x: (-w / 2).toFixed(1), y: 0, width: w.toFixed(1), height: h.toFixed(1), rx: 2, fill: cols[i % cols.length], stroke: INK, 'stroke-width': 2, class: 'confetti' });
      r.style.setProperty('--dx', `${rnd(-160, 160).toFixed(0)}px`);
      r.style.setProperty('--rot', `${rnd(380, 900).toFixed(0)}deg`);
      r.style.animationDuration = `${rnd(2.6, 4.6).toFixed(2)}s`;
      r.style.animationDelay = `${rnd(0, 1.6).toFixed(2)}s`;
      g.appendChild(r);
      confettiLayer.appendChild(g);
    }
  }
  function win() {
    if (won || eaten < 4) return;
    won = true;
    step = 7;
    advancing = false;
    endDrag();
    updateHUD();
    buildTray();
    spawnConfetti();
    winOverlay.classList.add('show');
    Snd.win();
  }

  function resetGame(initial) {
    pending = [];
    advancing = false;
    won = false;
    step = 1; phase = 'pour';
    toastUntil = 0;
    toastEl.classList.remove('show');
    winOverlay.classList.remove('show');
    endDrag();
    pointer.down = false;
    water = { level: 0, full: false };
    fish = []; pellets = []; pelletsSpawned = 0; eaten = 0;
    bagAnim = null;
    fx = [];
    propsLayer.innerHTML = '';
    plantLayer.innerHTML = '';
    fishLayer.innerHTML = '';
    pelletLayer.innerHTML = '';
    fxLayer.innerHTML = '';
    grainStreamEl = null; waterStreamEl = null;
    ensureStreams();
    dragLayer.innerHTML = '';
    confettiLayer.innerHTML = '';
    const lumps = makeLumps();
    sand = { hB: new Array(SAND_N).fill(0), hF: new Array(SAND_N).fill(0), lumpB: lumps.b, lumpF: lumps.f, poured: 0 };
    woods = [
      { id: 'wood0', kind: 'wood', variant: 0, halfW: 102, x: 0, t: 0.4, rot: -4, sc: 1, placed: false,
        anchors: [[-58, -24], [4, -42], [50, -24]] },
      { id: 'wood1', kind: 'wood', variant: 1, halfW: 90, x: 0, t: 0.4, rot: 5, sc: 1, placed: false,
        anchors: [[-34, -72], [40, -58], [6, -26]] }
    ];
    stones = [
      { id: 'stone0', kind: 'stone', idx: 0, halfW: 50, x: 0, t: 0.6, rot: -3, sc: 1, flip: false, placed: false },
      { id: 'stone1', kind: 'stone', idx: 1, halfW: 43, x: 0, t: 0.6, rot: -8, sc: 0.84, flip: true, placed: false },
      { id: 'stone2', kind: 'stone', idx: 2, halfW: 58, x: 0, t: 0.6, rot: 5, sc: 1.16, flip: false, placed: false },
      { id: 'stone3', kind: 'stone', idx: 3, halfW: 47, x: 0, t: 0.6, rot: -5, sc: 0.92, flip: true, placed: false }
    ];
    plants = [
      { id: 'plant0', type: 0, placed: false, attach: null, tilt: -5 },
      { id: 'plant1', type: 1, placed: false, attach: null, tilt: 4 },
      { id: 'plant2', type: 2, placed: false, attach: null, tilt: -2 }
    ];
    sfx = { grain: 0, sand: 0, brush: 0, water: 0, drop: 0, grainAcc: 0 };
    initBubbles();
    updateSand();
    updateWaterVisual();
    updateHUD();
    buildTray();
    if (!initial) toast('新鱼缸准备好了，先倒底砂吧！', 1800);
  }

  /* ============================================================
     Main loop & input wiring
     ============================================================ */
  function tick(dt) {
    time += dt;
    sfx.sand = Math.max(0, sfx.sand - dt);
    sfx.brush = Math.max(0, sfx.brush - dt);
    sfx.water = Math.max(0, sfx.water - dt);
    for (let i = pending.length - 1; i >= 0; i--) {
      if (time >= pending[i].due) { const fn = pending[i].fn; pending.splice(i, 1); fn(); }
    }
    if (toastUntil && time > toastUntil) { toastEl.classList.remove('show'); toastUntil = 0; }

    const pouringSand = drag && drag.kind === 'sandbag' && step === 1 && phase === 'pour' && pointer.down && inPourZone(pointer);
    const brushing = drag && drag.kind === 'brush' && step === 1 && phase === 'brush' && pointer.down;
    const pouringWater = drag && drag.kind === 'bucket' && step === 4 && !water.full && pointer.down && inPourZone(pointer);

    ensureStreams();
    if (pouringSand) pourSand(dt);
    else if (grainStreamEl) grainStreamEl.style.display = 'none';

    if (brushing) brushSand(dt);

    if (pouringWater) pourWater(dt);
    else if (waterStreamEl) waterStreamEl.style.display = 'none';

    if (drag) updateGhost();
    updateSand();
    updateWaterVisual();
    updateBagAnim(dt);
    updateFish(dt);
    updatePellets(dt);
    updateBubbles(dt);
    updateFx(dt);
  }
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  function paintMute() { muteBtn.classList.toggle('muted', Snd.muted); }
  muteBtn.addEventListener('click', e => {
    e.preventDefault();
    Snd.init();
    Snd.toggle();
    paintMute();
  });
  replayBtn.addEventListener('click', e => {
    e.preventDefault();
    Snd.init();
    resetGame(false);
  });
  stage.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
      if (e.repeat) return;
      Snd.init(); Snd.toggle(); paintMute();
    }
  });
  window.addEventListener('resize', fit);

  /* ============================================================
     Test hooks
     ============================================================ */
  window.__tank = {
    get step() { return step; },
    get phase() { return step === 1 ? phase : ''; },
    get advancing() { return advancing; },
    get won() { return won; },
    get sand() {
      const e = sandError();
      return { poured: sand.poured, err: e, hB: sand.hB.map(v => +v.toFixed(2)), hF: sand.hF.map(v => +v.toFixed(2)) };
    },
    get placed() {
      return {
        woods: woods.filter(w => w.placed).map(w => w.id),
        stones: stones.filter(s => s.placed).map(s => s.id),
        plants: plants.filter(p => p.placed).map(p => p.id)
      };
    },
    get waterLevel() { return water.level; },
    get fish() { return fish.map(f => ({ idx: f.idx, x: +f.x.toFixed(1), y: +f.y.toFixed(1), state: f.state, fed: f.fed, size: +f.size.toFixed(2) })); },
    get pellets() { return { spawned: pelletsSpawned, active: pellets.length, eaten }; },
    get slotRects() { return slotRects; },
    anchorPoints() {
      const out = [];
      for (const w of woods) if (w.placed) for (let k = 0; k < w.anchors.length; k++) {
        if (anchorTaken(w.id, k)) continue;
        const a = anchorWorld(w, k);
        out.push({ w: w.id, k, x: +a.x.toFixed(1), y: +a.y.toFixed(1) });
      }
      return out;
    },
    constants: { W, H, SX0, SX1, FLOOR_B, FLOOR_F, WATER_FULL, WATER_START, SAND_POUR_TIME, WATER_POUR_TIME }
  };

  /* ---------- boot ---------- */
  function boot() {
    fit();
    paintMute();
    resetGame(true);
    last = performance.now();
    requestAnimationFrame(frame);
  }
  boot();
})();
