(function () {
'use strict';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const W = 1000, H = 750;          // logical artboard size
const GW = 200, GH = 150;         // coverage grid
const CS = W / GW;                // grid cell size in logical px
const BRUSH_R = 25;               // brush radius in logical px
const COMPLETE_RATIO = 0.8;
const INK = '#2a1c12';
const PAPER = '#fffaf3';
const FONT = '"PingFang SC", "Hiragino Sans GB", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

const COLORS = {
  red:    { name: '红',  main: '#ef4b4b', light: '#ff9d9d', dark: '#b32828' },
  orange: { name: '橙',  main: '#ff9426', light: '#ffc27a', dark: '#c96312' },
  yellow: { name: '黄',  main: '#ffd534', light: '#fff09a', dark: '#cfa519' },
  green:  { name: '绿',  main: '#4fc45a', light: '#9be59f', dark: '#2c8f3a' },
  blue:   { name: '蓝',  main: '#3f9bf0', light: '#96ccff', dark: '#1f6cbb' },
  purple: { name: '紫',  main: '#9a63e8', light: '#c9a6ff', dark: '#6a3cb5' },
  pink:   { name: '粉',  main: '#ff86b3', light: '#ffbdd6', dark: '#cc4d80' },
  brown:  { name: '棕',  main: '#a86a3a', light: '#d19b6b', dark: '#74431f' },
  cyan:   { name: '青',  main: '#35c9c2', light: '#8ff0ea', dark: '#1a928d' },
  navy:   { name: '深蓝', main: '#2e4fa8', light: '#7d97dd', dark: '#1a2f76' }
};
const PALETTE = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'cyan', 'navy'];
const BLOB_POS = {
  red:    [82, 72],
  orange: [178, 64],
  yellow: [56, 146],
  green:  [144, 142],
  blue:   [234, 134],
  purple: [70, 230],
  pink:   [162, 224],
  brown:  [62, 314],
  cyan:   [152, 306],
  navy:   [238, 290]
};

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------
function roundRect(p, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.arcTo(x + w, y, x + w, y + r, r);
  p.lineTo(x + w, y + h - r);
  p.arcTo(x + w, y + h, x + w - r, y + h, r);
  p.lineTo(x + r, y + h);
  p.arcTo(x, y + h, x, y + h - r, r);
  p.lineTo(x, y + r);
  p.arcTo(x, y, x + r, y, r);
  p.closePath();
}

function makePath(shapes) {
  const p = new Path2D();
  for (const s of shapes) {
    if (s.t === 'circle') {
      p.moveTo(s.cx + s.r, s.cy);
      p.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
      p.closePath();
    } else if (s.t === 'ellipse') {
      p.ellipse(s.cx, s.cy, s.rx, s.ry, s.rot || 0, 0, Math.PI * 2);
    } else if (s.t === 'rect') {
      roundRect(p, s.x, s.y, s.w, s.h, s.r || 0);
    } else if (s.t === 'poly') {
      p.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length; i++) p.lineTo(s.pts[i][0], s.pts[i][1]);
      p.closePath();
    } else if (s.t === 'path') {
      p.addPath(new Path2D(s.d));
    }
  }
  return p;
}

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------
const LEVELS = [
  {
    name: '小房子',
    regions: [
      { id: 'sun', color: 'orange', shapes: [{ t: 'circle', cx: 830, cy: 130, r: 72 }], label: { x: 830, y: 132, size: 46 } },
      { id: 'grass', color: 'green', shapes: [{ t: 'path', d: 'M 0,750 L 0,668 Q 0,640 32,640 L 968,640 Q 1000,640 1000,668 L 1000,750 Z' }], label: { x: 165, y: 693, size: 46 } },
      { id: 'roof', color: 'red', shapes: [{ t: 'poly', pts: [[500, 120], [884, 384], [116, 384]] }], label: { x: 500, y: 302, size: 50 } },
      { id: 'wall', color: 'yellow', shapes: [{ t: 'rect', x: 225, y: 384, w: 550, h: 256, r: 8 }], label: { x: 668, y: 462, size: 44 } },
      { id: 'window', color: 'blue', shapes: [{ t: 'rect', x: 272, y: 432, w: 120, h: 120, r: 12 }], label: { x: 332, y: 494, size: 40 } },
      { id: 'door', color: 'brown', shapes: [{ t: 'path', d: 'M 432,640 L 432,528 A 68,68 0 0 1 568,528 L 568,640 Z' }], label: { x: 500, y: 570, size: 40 } }
    ],
    details: [
      function (c) { // sun rays
        c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = 'round';
        for (let k = 0; k < 10; k++) {
          const a = k * Math.PI / 5 + 0.15;
          c.beginPath();
          c.moveTo(830 + Math.cos(a) * 88, 130 + Math.sin(a) * 88);
          c.lineTo(830 + Math.cos(a) * 108, 130 + Math.sin(a) * 108);
          c.stroke();
        }
      },
      function (c) { // window cross + door knob
        c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(332, 432); c.lineTo(332, 552);
        c.moveTo(272, 492); c.lineTo(392, 492);
        c.stroke();
        c.fillStyle = INK;
        c.beginPath(); c.arc(541, 588, 9, 0, Math.PI * 2); c.fill();
      },
      function (c) { // grass blades
        c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round';
        const blades = [[52, 722], [82, 705], [932, 712], [962, 724]];
        for (const [x, y] of blades) {
          c.beginPath();
          c.moveTo(x, y); c.lineTo(x - 7, y - 18);
          c.moveTo(x, y); c.lineTo(x + 8, y - 16);
          c.stroke();
        }
      }
    ]
  },
  {
    name: '小猫',
    regions: [
      { id: 'tail', color: 'purple', shapes: [{ t: 'ellipse', cx: 704, cy: 606, rx: 50, ry: 128, rot: 0.9 }], label: { x: 708, y: 610, size: 42 } },
      { id: 'body', color: 'orange', shapes: [{ t: 'ellipse', cx: 470, cy: 548, rx: 182, ry: 160 }], label: { x: 352, y: 478, size: 40 } },
      { id: 'belly', color: 'red', shapes: [{ t: 'ellipse', cx: 470, cy: 604, rx: 96, ry: 82 }], label: { x: 470, y: 606, size: 42 } },
      { id: 'ears', color: 'pink', shapes: [
        { t: 'poly', pts: [[318, 205], [298, 22], [470, 132]] },
        { t: 'poly', pts: [[622, 205], [642, 22], [470, 132]] }
      ], label: { x: 364, y: 112, size: 38 } },
      { id: 'head', color: 'yellow', shapes: [{ t: 'circle', cx: 470, cy: 272, r: 152 }], label: { x: 470, y: 188, size: 48 } },
      { id: 'collar', color: 'blue', shapes: [{ t: 'rect', x: 362, y: 402, w: 216, h: 56, r: 26 }], label: { x: 470, y: 432, size: 36 } },
      { id: 'bow', color: 'green', shapes: [
        { t: 'path', d: 'M 630,430 Q 596,380 552,390 Q 568,430 568,430 Q 568,430 552,470 Q 596,480 630,430 Z' },
        { t: 'path', d: 'M 660,430 Q 694,380 738,390 Q 722,430 722,430 Q 722,430 738,470 Q 694,480 660,430 Z' },
        { t: 'circle', cx: 645, cy: 430, r: 17 }
      ], label: { x: 692, y: 431, size: 36 } }
    ],
    details: [
      function (c) { // eyes
        for (const ex of [402, 538]) {
          c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 7;
          c.beginPath(); c.arc(ex, 252, 21, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = INK;
          c.beginPath(); c.arc(ex, 254, 11, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#fff';
          c.beginPath(); c.arc(ex - 4, 249, 4, 0, Math.PI * 2); c.fill();
        }
      },
      function (c) { // nose + mouth
        c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(456, 300);
        c.quadraticCurveTo(470, 292, 484, 300);
        c.quadraticCurveTo(477, 314, 470, 318);
        c.quadraticCurveTo(463, 314, 456, 300);
        c.fill();
        c.beginPath();
        c.moveTo(470, 320); c.quadraticCurveTo(470, 342, 446, 340);
        c.moveTo(470, 320); c.quadraticCurveTo(470, 342, 494, 340);
        c.stroke();
      },
      function (c) { // whiskers
        c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round';
        const lines = [
          [[368, 288], [272, 268]], [[366, 308], [264, 308]], [[370, 328], [280, 348]],
          [[572, 288], [668, 268]], [[574, 308], [676, 308]], [[570, 328], [660, 348]]
        ];
        for (const [a, b] of lines) {
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        }
      }
    ]
  }
];

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const stageEl = document.getElementById('stage');
const boardEl = document.getElementById('board');
const art = document.getElementById('art');
const view = art.getContext('2d');
const paletteEl = document.getElementById('palette');
const brushEl = document.getElementById('brushCursor');
const bristleEl = document.getElementById('bristle');
const ringEl = document.getElementById('brushRing');
const tipEl = document.getElementById('tip');
const hudEl = document.getElementById('hud');
const overlayEl = document.getElementById('overlay');
const ovBig = document.getElementById('ovBig');
const ovTitle = document.getElementById('ovTitle');
const ovSub = document.getElementById('ovSub');
const ovBtn = document.getElementById('ovBtn');
const restartBtn = document.getElementById('restartBtn');
const muteBtn = document.getElementById('muteBtn');
const confettiEl = document.getElementById('confetti');

// ---------------------------------------------------------------------------
// Layers, state, audio
// ---------------------------------------------------------------------------
const PS = 1.5;

const hitCanvas = document.createElement('canvas');
const hitCtx = hitCanvas.getContext('2d');

const maskCanvas = document.createElement('canvas');
maskCanvas.width = GW; maskCanvas.height = GH;
const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });

let dpr = 1;
let levelIndex = 0;
let regions = [];
let completedCount = 0;
let state = 'play';           // play | won | lost
let overlayMode = null;
let brushColor = null;
let painting = false;
let activePtr = null;
let lastPos = { x: 0, y: 0 };
let strokeWrong = new Set();
let strokeTouched = false;
let warningActive = false;
let warningRegion = null;
let flash = null;
let tipTimer = null;
let composeQueued = false;

let actx = null, master = null, muted = false;

function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume();
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!actx || muted) return;
  type = type || 'sine'; vol = vol || 0.3; delay = delay || 0;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.03);
}

const SFX = {
  dip() { tone(480, 0.11, 'sine', 0.35, 880); tone(1200, 0.05, 'triangle', 0.12, null, 0.03); },
  fill() { tone(680, 0.1, 'triangle', 0.3); tone(1020, 0.16, 'triangle', 0.3, null, 0.08); },
  wrong() { tone(190, 0.3, 'sawtooth', 0.28, 110); },
  lose() { tone(330, 0.3, 'triangle', 0.35, 190); tone(220, 0.55, 'triangle', 0.35, 90, 0.2); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.32, null, i * 0.11)); },
  final() {
    [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.3, 'triangle', 0.32, null, i * 0.12));
    tone(1047, 0.7, 'sine', 0.2, null, 0.9);
  }
};

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
const blobs = [];
for (const key of PALETTE) {
  const col = COLORS[key];
  const b = document.createElement('button');
  b.className = 'blob';
  b.dataset.color = key;
  b.title = col.name;
  const pos = BLOB_POS[key];
  b.style.left = (pos[0] / 300 * 100) + '%';
  b.style.top = (pos[1] / 420 * 100) + '%';
  b.style.setProperty('--c', col.main);
  b.style.setProperty('--l', col.light);
  b.style.setProperty('--d', col.dark);
  b.addEventListener('click', function () {
    ensureAudio();
    brushColor = key;
    blobs.forEach(x => x.classList.toggle('sel', x === b));
    bristleEl.setAttribute('fill', col.main);
    SFX.dip();
    if (!warningActive) hideTip();
  });
  paletteEl.appendChild(b);
  blobs.push(b);
}

// ---------------------------------------------------------------------------
// Layout / canvas
// ---------------------------------------------------------------------------
function setupCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  art.width = Math.round(W * dpr);
  art.height = Math.round(H * dpr);
}

function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const padX = 28, padTop = 78, padBottom = 26, gap = 26, border = 14;
  let paletteW = Math.max(200, Math.min(320, vw * 0.24));
  let paletteH = Math.min(paletteW * 1.4, vh - padTop - padBottom);
  paletteW = paletteH / 1.4;
  const maxBoardW = vw - padX * 2 - paletteW - gap - border * 2;
  const maxBoardH = vh - padTop - padBottom - border * 2;
  const bw = Math.max(120, Math.min(maxBoardW, maxBoardH * 4 / 3));
  const bh = bw * 3 / 4;
  boardEl.style.width = bw + 'px';
  boardEl.style.height = bh + 'px';
  paletteEl.style.width = paletteW + 'px';
  paletteEl.style.height = paletteH + 'px';
  stageEl.style.gap = gap + 'px';
}

// ---------------------------------------------------------------------------
// Level setup
// ---------------------------------------------------------------------------
function buildMasks() {
  for (const r of regions) {
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, GW, GH);
    mctx.setTransform(GW / W, 0, 0, GH / H, 0, 0);
    mctx.fillStyle = '#000';
    mctx.fill(r.path);
    const data = mctx.getImageData(0, 0, GW, GH).data;
    const m = new Uint8Array(GW * GH);
    let minX = GW, maxX = -1, minY = GH, maxY = -1;
    for (let i = 0; i < GW * GH; i++) {
      if (data[i * 4 + 3] > 100) {
        m[i] = 1;
        const gx = i % GW, gy = (i / GW) | 0;
        if (gx < minX) minX = gx;
        if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy;
        if (gy > maxY) maxY = gy;
      }
    }
    r.mask = m;
    // Bounding box in logical pixels (padded) for this region's paint buffer.
    r.bx = Math.max(0, minX * CS - 6);
    r.by = Math.max(0, minY * CS - 6);
    r.bw = Math.min(W, (maxX + 1) * CS + 6) - r.bx;
    r.bh = Math.min(H, (maxY + 1) * CS + 6) - r.by;
  }
  // Exclude cells hidden under later (foreground) regions.
  const blocked = new Uint8Array(GW * GH);
  for (let i = regions.length - 1; i >= 0; i--) {
    const m = regions[i].mask;
    let total = 0;
    for (let c = 0; c < m.length; c++) {
      if (m[c] && !blocked[c]) total++;
      else m[c] = 0;
    }
    regions[i].total = total;
    for (let c = 0; c < m.length; c++) if (m[c]) blocked[c] = 1;
  }
}

function loadLevel() {
  state = 'play';
  painting = false;
  activePtr = null;
  overlayMode = null;
  warningActive = false;
  warningRegion = null;
  flash = null;
  completedCount = 0;
  strokeWrong = new Set();
  strokeTouched = false;
  overlayEl.classList.add('hidden');
  hideTip();
  const lvl = LEVELS[levelIndex];
  regions = lvl.regions.map(r => ({
    id: r.id,
    color: r.color,
    shapes: r.shapes,
    label: r.label,
    path: makePath(r.shapes),
    complete: false,
    covered: 0,
    total: 0,
    mask: null,
    painted: new Uint8Array(GW * GH),
    bx: 0, by: 0, bw: 0, bh: 0,
    canvas: null, pctx: null
  }));
  buildMasks();
  for (const r of regions) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(r.bw * PS));
    cv.height = Math.max(1, Math.ceil(r.bh * PS));
    const c = cv.getContext('2d');
    c.setTransform(PS, 0, 0, PS, -r.bx * PS, -r.by * PS);
    r.canvas = cv;
    r.pctx = c;
  }
  updateHUD();
  compose();
}

function updateHUD() {
  hudEl.innerHTML = '';
  hudEl.appendChild(document.createTextNode('第 ' + (levelIndex + 1) + ' 幅 · ' + LEVELS[levelIndex].name + ' '));
  const sep = document.createElement('span');
  sep.className = 'sep';
  sep.textContent = '|';
  hudEl.appendChild(sep);
  hudEl.appendChild(document.createTextNode(' ' + completedCount + ' / ' + regions.length + ' 块'));
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function compose() {
  const now = performance.now();
  view.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.clearRect(0, 0, W, H);
  view.fillStyle = PAPER;
  view.fillRect(0, 0, W, H);
  if (!regions.length) return;

  view.lineJoin = 'round';
  view.lineCap = 'round';
  view.strokeStyle = INK;
  view.lineWidth = 8;
  for (const r of regions) {
    // Opaque paper fill hides outlines/details of earlier regions underneath.
    view.save();
    view.clip(r.path);
    view.fillStyle = PAPER;
    view.fillRect(0, 0, W, H);
    view.drawImage(r.canvas, r.bx, r.by, r.bw, r.bh);
    if (flash && flash.region === r && now - flash.t0 < 420) {
      view.fillStyle = 'rgba(255,50,50,.45)';
      view.fillRect(0, 0, W, H);
    }
    view.restore();
    view.stroke(r.path);
  }

  const lvl = LEVELS[levelIndex];
  for (const d of lvl.details) d(view);

  view.textAlign = 'center';
  view.textBaseline = 'middle';
  for (const r of regions) {
    const l = r.label;
    view.font = '900 ' + (l.size || 44) + 'px ' + FONT;
    view.lineWidth = 10;
    view.strokeStyle = '#fffdf6';
    view.strokeText(COLORS[r.color].name, l.x, l.y);
    view.fillStyle = INK;
    view.fillText(COLORS[r.color].name, l.x, l.y);
  }
}

function scheduleCompose() {
  if (composeQueued) return;
  composeQueued = true;
  requestAnimationFrame(function () {
    composeQueued = false;
    compose();
  });
}

// ---------------------------------------------------------------------------
// Tips
// ---------------------------------------------------------------------------
function showTip(text, persistent) {
  clearTimeout(tipTimer);
  tipEl.textContent = text;
  tipEl.classList.add('show');
  tipEl.classList.toggle('warn', !!persistent);
  if (!persistent) {
    tipTimer = setTimeout(hideTip, 1700);
  }
}

function hideTip() {
  clearTimeout(tipTimer);
  tipEl.classList.remove('show', 'warn');
}

function clearWarning() {
  if (!warningActive) return;
  warningActive = false;
  warningRegion = null;
  hideTip();
}

// ---------------------------------------------------------------------------
// Painting logic
// ---------------------------------------------------------------------------
function toLogical(e) {
  const rect = art.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H
  };
}

function regionAt(x, y) {
  for (let i = regions.length - 1; i >= 0; i--) {
    if (hitCtx.isPointInPath(regions[i].path, x, y)) return regions[i];
  }
  return null;
}

function processPoint(x, y) {
  if (x < 0 || y < 0 || x > W || y > H) return;
  const region = regionAt(x, y);
  if (!region || region.complete) return;
  if (brushColor !== region.color) {
    // Only the first region a stroke touches counts as a paint attempt, so
    // sweeping the brush across a neighbouring region never triggers a fault.
    if (!strokeTouched) {
      strokeTouched = true;
      onWrong(region);
    }
    return;
  }
  strokeTouched = true;
  paintDab(region, x, y);
}

function paintDab(region, x, y) {
  const col = COLORS[region.color].main;
  const pc = region.pctx;
  pc.save();
  pc.clip(region.path);
  pc.fillStyle = col;
  pc.beginPath();
  pc.arc(x, y, BRUSH_R, 0, Math.PI * 2);
  pc.fill();
  pc.restore();

  const R = BRUSH_R + 2;
  const gx0 = Math.max(0, Math.floor((x - R) / CS));
  const gx1 = Math.min(GW - 1, Math.floor((x + R) / CS));
  const gy0 = Math.max(0, Math.floor((y - R) / CS));
  const gy1 = Math.min(GH - 1, Math.floor((y + R) / CS));
  const r2 = R * R;
  const m = region.mask, p = region.painted;
  for (let gy = gy0; gy <= gy1; gy++) {
    const cy = (gy + 0.5) * CS;
    for (let gx = gx0; gx <= gx1; gx++) {
      const idx = gy * GW + gx;
      if (!m[idx] || p[idx]) continue;
      const cx = (gx + 0.5) * CS;
      const dx = cx - x, dy = cy - y;
      if (dx * dx + dy * dy <= r2) {
        p[idx] = 1;
        region.covered++;
      }
    }
  }

  if (warningActive && warningRegion === region) clearWarning();
  if (region.covered / region.total >= COMPLETE_RATIO) completeRegion(region);
  scheduleCompose();
}

function completeRegion(region) {
  if (region.complete) return;
  region.complete = true;
  const pc = region.pctx;
  pc.save();
  pc.clip(region.path);
  pc.fillStyle = COLORS[region.color].main;
  pc.fillRect(region.bx - 10, region.by - 10, region.bw + 20, region.bh + 20);
  pc.restore();
  completedCount++;
  SFX.fill();
  updateHUD();
  scheduleCompose();
  if (completedCount === regions.length) levelWon();
}

function onWrong(region) {
  flash = { region: region, t0: performance.now() };
  scheduleCompose();
  setTimeout(compose, 460);
  SFX.wrong();
  if (warningActive) {
    lose();
    return;
  }
  warningActive = true;
  warningRegion = region;
  showTip('⚠️ 这里要涂「' + COLORS[region.color].name + '」哦，你蘸的是「' + COLORS[brushColor].name + '」～', true);
}

// ---------------------------------------------------------------------------
// Win / lose / overlays
// ---------------------------------------------------------------------------
function lose() {
  if (state !== 'play') return;
  state = 'lost';
  painting = false;
  SFX.lose();
  setTimeout(function () { showOverlay('lose'); }, 380);
}

function levelWon() {
  if (state !== 'play') return;
  state = 'won';
  painting = false;
  const isFinal = levelIndex === LEVELS.length - 1;
  setTimeout(function () {
    if (isFinal) { SFX.final(); showOverlay('final'); confetti(130); }
    else { SFX.win(); showOverlay('level'); confetti(70); }
  }, 520);
}

function showOverlay(mode) {
  overlayMode = mode;
  const isLose = mode === 'lose';
  const isFinal = mode === 'final';
  ovBig.textContent = isLose ? '😵' : (isFinal ? '🏆' : '🎉');
  ovTitle.textContent = isLose ? '哎呀，涂错啦！' : (isFinal ? '两幅都画完啦！' : '太棒了！');
  ovSub.textContent = isLose
    ? '看仔细颜色，再试一次吧～'
    : (isFinal ? '你真是涂色小画家！' : '《' + LEVELS[levelIndex].name + '》涂完啦！');
  ovBtn.textContent = isLose ? '再试一次' : (isFinal ? '再玩一次' : '下一幅画');
  overlayEl.classList.remove('hidden');
  brushEl.classList.remove('on');
  ringEl.style.display = 'none';
}

function confetti(count) {
  const cols = ['#ef4b4b', '#ff9426', '#ffd534', '#4fc45a', '#3f9bf0', '#9a63e8', '#ff86b3', '#35c9c2'];
  for (let i = 0; i < count; i++) {
    const d = document.createElement('div');
    d.className = 'cf';
    d.style.left = (Math.random() * 100) + 'vw';
    d.style.background = cols[Math.floor(Math.random() * cols.length)];
    const dur = 1.8 + Math.random() * 1.8;
    d.style.animationDuration = dur + 's';
    d.style.animationDelay = (Math.random() * 0.5) + 's';
    d.style.width = (8 + Math.random() * 7) + 'px';
    d.style.height = (13 + Math.random() * 9) + 'px';
    confettiEl.appendChild(d);
    setTimeout(function () { d.remove(); }, (dur + 0.8) * 1000);
  }
}

// ---------------------------------------------------------------------------
// Pointer input
// ---------------------------------------------------------------------------
function endStroke() {
  painting = false;
  activePtr = null;
  strokeWrong = new Set();
  strokeTouched = false;
}

function strokeTo(p) {
  const dx = p.x - lastPos.x, dy = p.y - lastPos.y;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 7));
  for (let i = 1; i <= steps; i++) {
    if (!painting) break;
    processPoint(lastPos.x + dx * i / steps, lastPos.y + dy * i / steps);
  }
  lastPos = p;
}

art.addEventListener('pointerdown', function (e) {
  if (state !== 'play' || overlayMode) return;
  if (e.button !== undefined && e.button !== 0) return;
  ensureAudio();
  const p = toLogical(e);
  if (!brushColor) {
    showTip('先点右边的颜料蘸一蘸吧～', false);
    return;
  }
  painting = true;
  activePtr = e.pointerId;
  strokeWrong = new Set();
  strokeTouched = false;
  lastPos = p;
  e.preventDefault();
  processPoint(p.x, p.y);
  scheduleCompose();
});

window.addEventListener('pointermove', function (e) {
  const showBrush = state === 'play' && !overlayMode;
  brushEl.classList.toggle('on', showBrush);
  brushEl.style.transform = 'translate(' + (e.clientX - 6) + 'px, ' + (e.clientY - 74) + 'px)';

  const rect = art.getBoundingClientRect();
  const overBoard = showBrush && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  if (overBoard) {
    const size = BRUSH_R * 2 * (rect.width / W);
    ringEl.style.display = 'block';
    ringEl.style.width = size + 'px';
    ringEl.style.height = size + 'px';
    ringEl.style.left = e.clientX + 'px';
    ringEl.style.top = e.clientY + 'px';
  } else {
    ringEl.style.display = 'none';
  }

  if (painting && e.pointerId === activePtr) {
    strokeTo(toLogical(e));
  }
});

window.addEventListener('pointerup', function (e) {
  if (painting && e.pointerId === activePtr) {
    endStroke();
    scheduleCompose();
  }
});
window.addEventListener('pointercancel', function (e) {
  if (painting && e.pointerId === activePtr) endStroke();
});
art.addEventListener('contextmenu', function (e) { e.preventDefault(); });

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
restartBtn.addEventListener('click', function () {
  ensureAudio();
  loadLevel();
});

muteBtn.addEventListener('click', function () {
  ensureAudio();
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

ovBtn.addEventListener('click', function () {
  ensureAudio();
  if (overlayMode === 'lose') {
    loadLevel();
  } else if (overlayMode === 'level') {
    levelIndex++;
    loadLevel();
  } else if (overlayMode === 'final') {
    levelIndex = 0;
    loadLevel();
  }
});

window.addEventListener('resize', function () {
  layout();
  scheduleCompose();
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
setupCanvas();
layout();
loadLevel();
})();
