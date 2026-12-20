/* ============================================================
   整理桌子 — drag, toss, stash and vacuum until the desk shines.
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#2A2338';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rad = d => d * Math.PI / 180;
  const rotLerp = (a, b, t) => a + (((b - a + 540) % 360) - 180) * t;
  const Ease = { outCubic: t => 1 - Math.pow(1 - t, 3) };
  const fmt = s => {
    s = Math.max(0, Math.floor(s));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  const addSvg = (parent, html) => parent.insertAdjacentHTML('beforeend', html);
  const mkSvg = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  const { P, B, DOCK, MATS } = Art;
  const SUCTION = 92;

  /* ---------- DOM ---------- */
  const game = $('game'), svg = $('stage');
  const bubblesEl = $('bubbles'), chipsEl = $('chips');
  const cueEl = $('cue'), cueText = $('cueText'), cueWho = $('cueWho');
  const timerEl = $('timer'), muteBtn = $('muteBtn'), startBtn = $('startBtn');
  const finaleEl = $('finale'), againBtn = $('againBtn'), finTime = $('finTime');

  /* ---------- view scaling ---------- */
  const view = { left: 0, top: 0, scale: 1 };
  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
    const r = game.getBoundingClientRect();
    view.left = r.left; view.top = r.top; view.scale = r.width / W;
  }
  function toStage(e) {
    return { x: (e.clientX - view.left) / view.scale, y: (e.clientY - view.top) / view.scale };
  }

  /* ---------- items ---------- */
  const ITEM_DEFS = [
    // books -> slots in the mint mat
    { id: 'book1', kind: 'book', label: '语文', color: '#ee5a4f', dark: '#c5382f', w: 52, h: 206,
      home: { x: 440, y: 575, rot: -32 }, slot: { x: 144, y: 218, rot: 0 } },
    { id: 'book2', kind: 'book', label: '数学', color: '#4f8ee8', dark: '#2f68bd', w: 46, h: 188,
      home: { x: 712, y: 628, rot: 12 }, slot: { x: 200, y: 226, rot: 0 } },
    { id: 'book3', kind: 'book', label: '故事书', color: '#57b96c', dark: '#388c4b', w: 42, h: 172,
      home: { x: 215, y: 590, rot: 64 }, slot: { x: 252, y: 236, rot: 0 } },
    // notebooks -> slots in the butter mat
    { id: 'nb1', kind: 'notebook', label: '日记本', color: '#ffcf6b', dark: '#d99a2b', accent: 'heart', w: 136, h: 196,
      home: { x: 520, y: 455, rot: -10 }, slot: { x: 403, y: 225, rot: 0 } },
    { id: 'nb2', kind: 'notebook', label: '作业本', color: '#9fd3f7', dark: '#5a9ed4', accent: 'check', w: 136, h: 196,
      home: { x: 770, y: 425, rot: 22 }, slot: { x: 557, y: 225, rot: 0 } },
    // pencils -> pen cup
    { id: 'pen1', kind: 'pencil', color: '#ef5a52', w: 150, h: 18, home: { x: 372, y: 388, rot: 26 } },
    { id: 'pen2', kind: 'pencil', color: '#ffc93c', w: 150, h: 18, home: { x: 580, y: 545, rot: -62 } },
    { id: 'pen3', kind: 'pencil', color: '#4f91ea', w: 150, h: 18, home: { x: 922, y: 402, rot: -22 } },
    { id: 'pen4', kind: 'pencil', color: '#58bd77', w: 150, h: 18, home: { x: 560, y: 688, rot: 4 } },
    { id: 'pen5', kind: 'pencil', color: '#a47ae8', w: 150, h: 18, home: { x: 140, y: 452, rot: 74 } },
    // ruler -> slot in the pink mat
    { id: 'ruler', kind: 'ruler', color: '#ffcf7d', dark: '#b9791f', w: 224, h: 28,
      home: { x: 858, y: 664, rot: 5 }, slot: { x: 785, y: 158, rot: 0 } },
    // paper balls -> trash bin
    { id: 'paper1', kind: 'paper', variant: 0, w: 62, h: 62, home: { x: 200, y: 388, rot: 10 } },
    { id: 'paper2', kind: 'paper', variant: 1, w: 62, h: 62, home: { x: 650, y: 700, rot: -30 } },
    { id: 'paper3', kind: 'paper', variant: 0, w: 62, h: 62, home: { x: 918, y: 548, rot: 40 } },
    { id: 'paper4', kind: 'paper', variant: 1, w: 62, h: 62, home: { x: 318, y: 684, rot: 75 } }
  ];
  const CUP_SLOTS = [-152, -84, -16, 52, 124];
  const BIN_SPOTS = [{ x: -23, y: -19, r: -20 }, { x: 21, y: -17, r: 35 }, { x: -20, y: 20, r: 60 }, { x: 21, y: 20, r: 10 }];
  const NUDGES = {
    paper: '要扔进垃圾桶哦！', pencil: '放进笔筒里！', book: '书要摆到书架上！',
    notebook: '本子放到本子垫上！', ruler: '尺子放到尺子垫上！'
  };

  /* ---------- tasks & HUD ---------- */
  const CRUMB_PATCHES = [
    { x: 246, y: 500, rx: 78, ry: 42, n: 18 },
    { x: 610, y: 632, rx: 92, ry: 44, n: 18 },
    { x: 905, y: 606, rx: 68, ry: 36, n: 18 }
  ];
  const CRUMB_TOTAL = CRUMB_PATCHES.reduce((s, p) => s + p.n, 0);
  const TASKS = [
    { id: 'paper', label: '废纸', total: 4, cue: '把废纸团扔进垃圾桶！', done: '废纸都扔掉啦！' },
    { id: 'pencil', label: '铅笔', total: 5, cue: '把铅笔都放进笔筒里！', done: '铅笔都回家啦！' },
    { id: 'book', label: '书', total: 3, cue: '把书摆到书架上，排整齐！', done: '书本站得整整齐齐！' },
    { id: 'notebook', label: '本子', total: 2, cue: '把本子也摆整齐！', done: '本子也理齐啦！' },
    { id: 'ruler', label: '尺子', total: 1, cue: '尺子放到它的垫子上！', done: '尺子归位啦！' },
    { id: 'crumb', label: '橡皮屑', total: CRUMB_TOTAL, cue: '按住吸尘器，把橡皮屑吸干净！', done: '亮晶晶，一粒屑都不剩！' }
  ];
  const ICONS = {
    paper: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10.5" fill="#fbf6e8" stroke="${INK}" stroke-width="3"/><path d="M10 13l6 4 4-6M16 17l4 6 4-5" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    pencil: `<svg viewBox="0 0 32 32"><g transform="rotate(-45 16 16)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M5 12h5l-4 4 4 4H5z" fill="#f7d9a8"/><rect x="10" y="12" width="12" height="8" fill="#ffc93c"/><rect x="22" y="11.5" width="3.5" height="9" fill="#cfd6e4"/><path d="M25.5 12h1.8a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-1.8z" fill="#f79ab1"/></g></svg>`,
    book: `<svg viewBox="0 0 32 32"><rect x="8" y="4" width="16" height="24" rx="2.5" fill="#ee5a4f" stroke="${INK}" stroke-width="3"/><path d="M12.5 5v22" stroke="#c5382f" stroke-width="3.5"/><rect x="15" y="9" width="6.5" height="14" rx="2" fill="#fff8e6" stroke="${INK}" stroke-width="2"/></svg>`,
    notebook: `<svg viewBox="0 0 32 32"><rect x="8" y="4" width="17" height="24" rx="2.5" fill="#ffcf6b" stroke="${INK}" stroke-width="3"/><path d="M8 9h-2.2M8 14h-2.2M8 19h-2.2M8 24h-2.2" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><rect x="12" y="9" width="9" height="12" rx="2" fill="#fffdf5" stroke="${INK}" stroke-width="2"/><path d="M14 13h5M14 17h4" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    ruler: `<svg viewBox="0 0 32 32"><g transform="rotate(-30 16 16)"><rect x="2" y="11" width="28" height="10" rx="2.5" fill="#ffcf7d" stroke="${INK}" stroke-width="3"/><path d="M7 12v4M11 12v6M15 12v4M19 12v6M23 12v4" stroke="${INK}" stroke-width="2"/></g></svg>`,
    crumb: `<svg viewBox="0 0 32 32"><g stroke="#c9708f" stroke-width="1.8" stroke-linejoin="round" fill="#f7a3b9"><path d="M5 13q2-5 7-3t1 7q-4 3-7 0t-1-4z"/><path d="M19 5q4-2 6 1t-3 5q-4 0-4-2t1-4z" fill="#f9d3da"/><path d="M17 19q3-3 7-1t-1 6q-5 2-7-1t1-4z" fill="#f4b8c8"/></g></svg>`
  };
  const chipEls = {};
  for (const t of TASKS) {
    const c = document.createElement('div');
    c.className = 'chip'; c.dataset.task = t.id; c.setAttribute('role', 'listitem');
    c.style.width = (t.label.length >= 3 ? 108 : t.label.length === 2 ? 92 : 74) + 'px';
    c.innerHTML = `${ICONS[t.id]}<span class="lab">${t.label}</span><span class="num">0/${t.total}</span><span class="tick">✓</span>`;
    chipsEl.appendChild(c);
    chipEls[t.id] = c;
  }
  const taskById = id => TASKS.find(t => t.id === id);
  const activeTask = () => TASKS.find(t => S.counts[t.id] < t.total) || null;

  /* ---------- scene ---------- */
  const L = Art.buildScene(svg);
  L.vac.insertAdjacentHTML('beforeend', `<g id="vac" class="vac"><g class="art">${Art.vacuumMarkup()}</g></g>`);
  const vacEl = $('vac');
  L.fx.insertAdjacentHTML('beforeend', Art.suctionMarkup());
  const suctionEl = $('suction');
  const cupPencils = $('cupPencils'), binPapers = $('binPapers');

  const items = ITEM_DEFS.map((def, order) => ({
    ...def, order, placed: false, held: false,
    x: def.home.x, y: def.home.y, rot: def.home.rot, sc: 1, el: null
  }));
  const ghostEls = {};
  function artFor(it) {
    if (it.kind === 'book') return Art.bookMarkup(it);
    if (it.kind === 'notebook') return Art.notebookMarkup(it);
    if (it.kind === 'pencil') return Art.pencilMarkup(it.color);
    if (it.kind === 'ruler') return Art.rulerMarkup();
    return Art.paperMarkup(it.variant);
  }
  for (const it of items) {
    const el = mkSvg('g', { class: 'item', 'data-id': it.id });
    el.insertAdjacentHTML('beforeend', `<g class="art">${artFor(it)}</g>`);
    L.items.appendChild(el);
    it.el = el;
    if (it.slot) {
      addSvg(L.ghosts, Art.ghostMarkup(it));
      ghostEls[it.id] = L.ghosts.lastChild;
    }
    renderItem(it);
  }
  function renderItem(it) {
    const sc = Math.abs(it.sc - 1) > 0.001 ? ` scale(${it.sc.toFixed(3)})` : '';
    it.el.setAttribute('transform', `translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) rotate(${it.rot.toFixed(1)})${sc}`);
  }

  /* ---------- crumbs ---------- */
  const CRUMB_COLORS = ['#f7a3b9', '#f4b8c8', '#f9d3da', '#f6c9d4', '#e8dde4'];
  const crumbs = [];
  function makeCrumbs() {
    L.crumbs.innerHTML = '';
    crumbs.length = 0;
    let i = 0;
    for (const p of CRUMB_PATCHES) {
      for (let n = 0; n < p.n; n++, i++) {
        let x = p.x, y = p.y, tries = 0;
        do {
          const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
          x = p.x + Math.cos(a) * p.rx * rr;
          y = p.y + Math.sin(a) * p.ry * rr;
        } while (++tries < 14 && crumbs.some(c => Math.hypot(c.x - x, c.y - y) < 13));
        const c = {
          x, y, rot: rnd(-180, 180),
          shape: (i + Math.floor(rnd(0, 4))) % 4,
          color: CRUMB_COLORS[Math.floor(rnd(0, CRUMB_COLORS.length))],
          sc: rnd(.72, 1.22), vx: 0, vy: 0, gone: false, el: null
        };
        const el = mkSvg('g', { class: 'crumb' });
        addSvg(el, Art.crumbMarkup(c));
        L.crumbs.appendChild(el);
        c.el = el;
        crumbs.push(c);
        renderCrumb(c);
      }
    }
  }
  function renderCrumb(c) {
    c.el.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) rotate(${c.rot.toFixed(0)}) scale(${c.sc.toFixed(2)})`);
  }

  /* ---------- state ---------- */
  const S = { playing: false, finished: false, started: false, startAt: 0, elapsed: 0, gen: 0, drag: null, cueTimer: 0, counts: {} };
  for (const t of TASKS) S.counts[t.id] = 0;
  const vac = { x: DOCK.x, y: DOCK.y, rot: DOCK.rot, sc: DOCK.sc, held: false };
  function renderVac() {
    vacEl.setAttribute('transform', `translate(${vac.x.toFixed(1)} ${vac.y.toFixed(1)}) rotate(${vac.rot.toFixed(1)}) scale(${vac.sc.toFixed(3)})`);
    suctionEl.setAttribute('transform', `translate(${vac.x.toFixed(1)} ${vac.y.toFixed(1)})`);
  }
  renderVac();

  /* ---------- tweens ---------- */
  const anims = [];
  function cancelTag(tag) { for (let i = anims.length - 1; i >= 0; i--) if (anims[i].tag === tag) anims.splice(i, 1); }
  function tween(tag, dur, ease, step, done) {
    cancelTag(tag);
    anims.push({ tag, t0: performance.now(), dur, ease, step, done });
  }
  function stepAnims(now) {
    for (let i = 0; i < anims.length; i++) {
      const a = anims[i];
      let t = (now - a.t0) / a.dur;
      if (t >= 1) { anims.splice(i--, 1); a.step(1); if (a.done) a.done(); }
      else a.step(a.ease(t));
    }
  }

  /* ---------- particles ---------- */
  const parts = [];
  function addPart(html, x, y, o = {}) {
    const el = mkSvg('g', { class: 'part' });
    el.insertAdjacentHTML('beforeend', html);
    L.fx.appendChild(el);
    parts.push({
      el, x, y, vx: o.vx || 0, vy: o.vy || 0, vr: o.vr || 0, rot: o.rot || 0, age: 0,
      life: o.life || .7, grav: o.grav || 0, sc0: o.sc0 ?? 1, sc1: o.sc1 ?? 0, drag: o.drag || 0
    });
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const t = Math.min(1, p.age / p.life);
      p.vy += p.grav * dt;
      if (p.drag) { const k = Math.pow(1 - p.drag, dt * 60); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const sc = lerp(p.sc0, p.sc1, Ease.outCubic(t));
      const op = t < .68 ? 1 : 1 - (t - .68) / .32;
      p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${Math.max(.01, sc).toFixed(3)})`);
      p.el.setAttribute('opacity', op.toFixed(2));
      if (t >= 1) { p.el.remove(); parts.splice(i, 1); }
    }
  }
  const starHtml = color => `<path d="${Art.sparkle(0, 0, 14)}" fill="${color}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const confettiHtml = color => `<rect x="-6" y="-3.5" width="12" height="7" rx="2.2" fill="${color}" stroke="${INK}" stroke-width="2"/>`;
  function burstStars(x, y, color = '#ffd23f', n = 6, power = 1, life = .62) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(70, 170) * power;
      addPart(starHtml(i % 2 ? color : '#ffd23f'), x, y, {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, vr: rnd(-240, 240), rot: rnd(-30, 30),
        life: life * rnd(.8, 1.15), sc0: rnd(.7, 1.1), sc1: 0, drag: .04
      });
    }
  }
  function puff(x, y, color, n = 3) {
    for (let i = 0; i < n; i++) {
      addPart(`<circle r="8" fill="${color}"/>`, x + rnd(-6, 6), y + rnd(-6, 6), {
        vx: rnd(-40, 40), vy: rnd(-50, 10), life: rnd(.35, .5), sc0: .6, sc1: 1.7, drag: .05
      });
    }
  }

  /* ---------- bubbles ---------- */
  function bubble(text, x, y, kind = '', ms = 1200) {
    const b = document.createElement('div');
    b.className = 'bubble ' + kind;
    b.textContent = text;
    bubblesEl.appendChild(b);
    const bw = b.offsetWidth, bh = b.offsetHeight;
    b.style.left = clamp(x, bw / 2 + 8, W - bw / 2 - 8) + 'px';
    b.style.top = clamp(y, bh + 90, H - 6) + 'px';
    while (bubblesEl.children.length > 4) bubblesEl.firstChild.remove();
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 230); }, ms);
  }

  /* ---------- HUD ---------- */
  function updateChip(kind, pop) {
    const t = taskById(kind), c = chipEls[kind];
    const done = S.counts[kind] >= t.total;
    c.querySelector('.num').textContent = S.counts[kind] + '/' + t.total;
    c.classList.toggle('done', done);
    if (pop && done) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  }
  function updateActive() {
    const at = activeTask();
    for (const t of TASKS) chipEls[t.id].classList.toggle('active', !!at && at.id === t.id);
    for (const it of items) {
      it.el.classList.toggle('hint', !it.placed && !it.held && !!at && at.id === it.kind);
      if (it.slot) ghostEls[it.id].classList.toggle('hint', !it.placed && !!at && at.id === it.kind);
    }
    $('ringPaper').classList.toggle('hint', !!at && at.id === 'paper');
    $('ringPencil').classList.toggle('hint', !!at && at.id === 'pencil');
    vacEl.classList.toggle('hint', !vac.held && !!at && at.id === 'crumb');
  }
  function setCue(text, who, cls) {
    cueText.textContent = text;
    cueWho.textContent = who;
    cueEl.className = cls || '';
    void cueEl.offsetWidth;
    cueEl.classList.add('pop');
  }
  function addCount(kind) {
    const t = taskById(kind);
    S.counts[kind]++;
    updateChip(kind, true);
    updateActive();
    if (S.counts[kind] >= t.total) completeTask(t);
  }
  const PRAISE_AT = { paper: [1056, 398], pencil: [1032, 130], book: [195, 100], notebook: [480, 100], ruler: [785, 100], crumb: [1000, 620] };
  function completeTask(t) {
    if (S.finished) return;
    const g = S.gen;
    const [px, py] = PRAISE_AT[t.id];
    bubble('✓ ' + t.done, px, py, 'good', 1700);
    setCue('✓ ' + t.done, '小管家', 'good');
    Snd.taskDone();
    burstStars(px, Math.min(py + 30, 700), '#ffd23f', 8, 1.1, .8);
    clearTimeout(S.cueTimer);
    if (!activeTask()) {
      S.cueTimer = setTimeout(() => { if (S.gen === g) finish(); }, 1100);
    } else {
      S.cueTimer = setTimeout(() => {
        if (S.gen !== g || S.finished) return;
        const n = activeTask();
        if (n) setCue(n.cue, '小管家', '');
      }, 1800);
    }
  }

  /* ---------- finale ---------- */
  function finish() {
    if (S.finished) return;
    S.finished = true;
    S.playing = false;
    S.elapsed = (performance.now() - S.startAt) / 1000;
    timerEl.textContent = fmt(S.elapsed);
    finTime.textContent = fmt(S.elapsed);
    setCue('整——理——完——成！', '小管家', 'good');
    updateActive();
    game.classList.add('done');
    Snd.fanfare();
    Snd.setDuck(.45);
    celebrate();
    const g = S.gen;
    setTimeout(() => { if (S.gen === g && S.finished) finaleEl.classList.add('show'); }, 1100);
  }
  function celebrate() {
    items.forEach((it, i) => { it.el.style.setProperty('--d', (i * 40) + 'ms'); it.el.classList.add('cheer'); });
    const cols = ['#ffd23f', '#ff5a4f', '#4f8ee8', '#57b96c', '#a47ae8', '#ff8fb5'];
    for (let i = 0; i < 42; i++) {
      addPart(confettiHtml(cols[i % cols.length]), rnd(100, 1100), rnd(40, 170), {
        vx: rnd(-70, 70), vy: rnd(90, 230), vr: rnd(-360, 360), rot: rnd(0, 360),
        life: rnd(1.9, 2.9), grav: 55, sc0: 1, sc1: 1, drag: .012
      });
    }
    const g = S.gen;
    [[195, 225], [480, 226], [785, 158], [P.x, P.y], [B.x, B.y], [1060, 700]].forEach(([x, y], i) => {
      setTimeout(() => { if (S.gen === g && S.finished) burstStars(x, y, cols[i % cols.length], 7, 1.5, 1.2); }, 120 + i * 110);
    });
  }

  /* ---------- dragging items ---------- */
  function invPoint(it, px, py) {
    const dx = px - it.x, dy = py - it.y;
    const c = Math.cos(rad(-it.rot)), s = Math.sin(rad(-it.rot));
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }
  function itemAt(p) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.placed || it.el.style.display === 'none') continue;
      const q = invPoint(it, p.x, p.y);
      if (Math.abs(q.x) <= it.w / 2 + 10 && Math.abs(q.y) <= it.h / 2 + 10) return it;
    }
    return null;
  }
  function vacAt(p) {
    const dx = p.x - vac.x, dy = p.y - vac.y;
    const c = Math.cos(rad(-vac.rot)), s = Math.sin(rad(-vac.rot));
    const x = dx * c - dy * s, y = dx * s + dy * c;
    return x > -34 * vac.sc && x < 136 * vac.sc && Math.abs(y) < 48 * vac.sc;
  }
  function grabItem(it, p) {
    cancelTag('item:' + it.id);
    S.drag = { type: 'item', it, ox: it.x - p.x, oy: it.y - p.y, moved: false };
    it.held = true;
    it.backup = { x: it.x, y: it.y, rot: it.rot };
    items.splice(items.indexOf(it), 1);
    items.push(it);
    L.items.appendChild(it.el);
    it.el.classList.add('drag');
    it.el.classList.remove('hint');
    it.sc = 1.06;
    game.classList.add('grabbing');
    Snd.pop();
    renderItem(it);
  }
  function clearHot() {
    $('ringPaper').classList.remove('over');
    $('ringPencil').classList.remove('over');
    for (const id in ghostEls) ghostEls[id].classList.remove('over');
  }
  function dropTarget(it, p) {
    if (it.kind === 'paper') return Math.hypot(p.x - B.x, p.y - B.y) < 104;
    if (it.kind === 'pencil') return Math.hypot(p.x - P.x, p.y - P.y) < 108;
    const m = MATS[it.kind];
    return p.x > m.x - 26 && p.x < m.x + m.w + 26 && p.y > m.y - 26 && p.y < m.y + m.h + 26;
  }
  function showHot(it, on) {
    clearHot();
    if (!on) return;
    if (it.kind === 'paper') $('ringPaper').classList.add('over');
    else if (it.kind === 'pencil') $('ringPencil').classList.add('over');
    else ghostEls[it.id].classList.add('over');
  }
  function flyBack(it, dur) {
    const b = it.backup, sx = it.x, sy = it.y, sr = it.rot, ss = it.sc;
    tween('item:' + it.id, dur, Ease.outCubic, t => {
      it.x = lerp(sx, b.x, t); it.y = lerp(sy, b.y, t);
      it.rot = lerp(sr, b.rot, t); it.sc = lerp(ss, 1, t);
      renderItem(it);
    }, () => { it.sc = 1; renderItem(it); updateActive(); });
  }
  function nudgeBack(it) {
    Snd.wrong();
    bubble(NUDGES[it.kind], clamp(it.x, 130, 1070), clamp(it.y - 46, 150, 712), 'bad', 1250);
    flyBack(it, 240);
  }
  function throwPaper(it) {
    const idx = S.counts.paper;
    const tx = B.x + rnd(-8, 8), ty = B.y + rnd(-8, 8);
    const sx = it.x, sy = it.y, sr = it.rot, ss = it.sc;
    tween('item:' + it.id, 250, Ease.outCubic, t => {
      it.x = lerp(sx, tx, t); it.y = lerp(sy, ty, t);
      it.rot = sr + 200 * t; it.sc = lerp(ss, .42, t);
      renderItem(it);
    }, () => {
      it.placed = true;
      it.el.style.display = 'none';
      const spot = BIN_SPOTS[idx % BIN_SPOTS.length];
      addSvg(binPapers, `<g transform="translate(${spot.x} ${spot.y}) rotate(${spot.r}) scale(.84)"><g class="popIn">${Art.paperMarkup(it.variant)}</g></g>`);
      Snd.paperThrow();
      puff(tx, ty, '#fbf6e8', 4);
      burstStars(B.x, B.y - 30, '#7fd8c0', 4, .8, .5);
      addCount('paper');
    });
  }
  function cupPencil(it) {
    const idx = S.counts.pencil;
    const ang = CUP_SLOTS[idx % CUP_SLOTS.length];
    const sx = it.x, sy = it.y, sr = it.rot, ss = it.sc;
    tween('item:' + it.id, 230, Ease.outCubic, t => {
      it.x = lerp(sx, P.x, t); it.y = lerp(sy, P.y, t);
      it.rot = rotLerp(sr, ang, t); it.sc = lerp(ss, .45, t);
      renderItem(it);
    }, () => {
      it.placed = true;
      it.el.style.display = 'none';
      addSvg(cupPencils, `<g transform="rotate(${ang})"><g class="inCup">${Art.cupPencilMarkup(it.color)}</g></g>`);
      Snd.pencilDrop();
      burstStars(P.x, P.y - 10, '#ffd23f', 4, .8, .5);
      addCount('pencil');
    });
  }
  function placeItem(it) {
    const { x, y, rot } = it.slot;
    const sx = it.x, sy = it.y, sr = it.rot, ss = it.sc;
    tween('item:' + it.id, 240, Ease.outCubic, t => {
      it.x = lerp(sx, x, t); it.y = lerp(sy, y, t);
      it.rot = rotLerp(sr, rot, t); it.sc = lerp(ss, 1, t);
      renderItem(it);
    }, () => {
      it.x = x; it.y = y; it.rot = rot; it.sc = 1;
      it.placed = true;
      renderItem(it);
      it.el.classList.add('placed');
      ghostEls[it.id].classList.add('off');
      Snd[it.kind === 'book' ? 'bookSnap' : it.kind === 'notebook' ? 'notebookSnap' : 'rulerSnap']();
      burstStars(x, y, it.dark || '#ffd23f', 6, .9, .55);
      addCount(it.kind);
    });
  }

  /* ---------- vacuum ---------- */
  function grabVac(p) {
    cancelTag('vac');
    S.drag = { type: 'vac' };
    vac.held = true;
    vac.sc = 1;
    vac.x = clamp(p.x, 20, 1180);
    vac.y = clamp(p.y, 100, 735);
    renderVac();
    suctionEl.classList.add('show');
    vacEl.classList.add('sucking');
    vacEl.classList.remove('hint');
    game.classList.add('grabbing');
    Snd.vacOn();
  }
  function releaseVac() {
    if (S.drag && S.drag.type === 'vac') S.drag = null;
    if (!vac.held) return;
    vac.held = false;
    suctionEl.classList.remove('show');
    vacEl.classList.remove('sucking');
    game.classList.remove('grabbing');
    Snd.vacOff();
    for (const c of crumbs) { c.vx = 0; c.vy = 0; }
    const s = { x: vac.x, y: vac.y, rot: vac.rot, sc: vac.sc };
    tween('vac', 340, Ease.outCubic, t => {
      vac.x = lerp(s.x, DOCK.x, t); vac.y = lerp(s.y, DOCK.y, t);
      vac.rot = rotLerp(s.rot, DOCK.rot, t); vac.sc = lerp(s.sc, DOCK.sc, t);
      renderVac();
    }, () => { vac.rot = DOCK.rot; vac.sc = DOCK.sc; renderVac(); updateActive(); });
  }
  function updateVac(dt) {
    if (!vac.held) return;
    const deg = ((vac.rot % 360) + 360) % 360;
    const onLeft = deg > 100 && deg < 280;
    const want = onLeft ? (vac.x > 700 ? 0 : 180) : (vac.x < 580 ? 180 : 0);
    vac.rot = rotLerp(vac.rot, want, Math.min(1, dt * 12));
    renderVac();
    for (const c of crumbs) {
      if (c.gone) continue;
      const dx = vac.x - c.x, dy = vac.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < SUCTION) {
        const pull = 3200 * (1 - d / SUCTION) + 260;
        c.vx += (dx / d) * pull * dt;
        c.vy += (dy / d) * pull * dt;
      }
      if (c.vx * c.vx + c.vy * c.vy > 4) {
        const damp = Math.pow(0.86, dt * 60);
        c.vx *= damp; c.vy *= damp;
        c.x = clamp(c.x + c.vx * dt, 8, W - 8);
        c.y = clamp(c.y + c.vy * dt, 100, H - 8);
        renderCrumb(c);
      }
      if (d < 24) absorbCrumb(c);
    }
  }
  function absorbCrumb(c) {
    c.gone = true;
    c.el.remove();
    puff(vac.x, vac.y, c.color, 1);
    Snd.crumb();
    addCount('crumb');
  }

  /* ---------- pointer input ---------- */
  let lastP = { x: 0, y: 0 };
  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (!S.playing || S.finished) return;
    e.preventDefault();
    if (e.pointerId !== undefined && game.setPointerCapture) {
      try { game.setPointerCapture(e.pointerId); } catch (err) {}
    }
    const p = toStage(e);
    lastP = p;
    if (vacAt(p)) { grabVac(p); return; }
    const it = itemAt(p);
    if (it) grabItem(it, p);
  }
  function onMove(e) {
    const p = toStage(e);
    lastP = p;
    const d = S.drag;
    if (!d) return;
    if (d.type === 'vac') {
      if (!vac.held) return;
      vac.x = clamp(p.x, 20, 1180); vac.y = clamp(p.y, 100, 735);
      renderVac();
      return;
    }
    const it = d.it;
    if (!it.held) return;
    if (Math.hypot(p.x - (it.x - d.ox), p.y - (it.y - d.oy)) > 2) d.moved = true;
    it.x = clamp(p.x + d.ox, 30, 1170);
    it.y = clamp(p.y + d.oy, 50, 730);
    it.rot = lerp(it.rot, it.backup.rot * 0.3, 0.25);
    renderItem(it);
    showHot(it, dropTarget(it, p));
  }
  function onUp(e) {
    const d = S.drag;
    if (!d) return;
    let p = lastP;
    if (e && e.clientX !== undefined) p = toStage(e);
    if (d.type === 'vac') { releaseVac(); return; }
    S.drag = null;
    const it = d.it;
    it.held = false;
    it.el.classList.remove('drag');
    game.classList.remove('grabbing');
    clearHot();
    if (!S.playing || S.finished) return;
    if (!d.moved) return flyBack(it, 160);
    if (!dropTarget(it, p)) return nudgeBack(it);
    if (it.kind === 'paper') return throwPaper(it);
    if (it.kind === 'pencil') return cupPencil(it);
    return placeItem(it);
  }
  game.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  /* ---------- round setup ---------- */
  function beginRound() {
    S.gen++;
    anims.length = 0;
    clearTimeout(S.cueTimer);
    S.playing = true; S.finished = false; S.drag = null;
    S.startAt = performance.now(); S.elapsed = 0;
    lastTimerTxt = '';
    timerEl.textContent = '00:00';
    finaleEl.classList.remove('show');
    game.classList.remove('done', 'grabbing');
    Snd.setDuck(1);
    for (const t of TASKS) S.counts[t.id] = 0;
    for (const it of items) {
      it.placed = false; it.held = false;
      it.el.style.display = '';
      it.el.classList.remove('placed', 'drag', 'cheer', 'hint');
      it.el.style.removeProperty('--d');
      it.x = clamp(it.home.x + rnd(-8, 8), 30, W - 30);
      it.y = clamp(it.home.y + rnd(-6, 6), 360, H - 24);
      it.rot = it.home.rot + rnd(-6, 6);
      it.sc = 1;
      renderItem(it);
    }
    items.sort((a, b) => a.order - b.order);
    for (const it of items) L.items.appendChild(it.el);
    for (const id in ghostEls) ghostEls[id].classList.remove('off', 'over', 'hint');
    binPapers.innerHTML = '';
    cupPencils.innerHTML = '';
    cancelTag('vac');
    vac.held = false; vac.x = DOCK.x; vac.y = DOCK.y; vac.rot = DOCK.rot; vac.sc = DOCK.sc;
    renderVac();
    suctionEl.classList.remove('show');
    vacEl.classList.remove('sucking', 'hint');
    bubblesEl.innerHTML = '';
    for (const p of parts) p.el.remove();
    parts.length = 0;
    makeCrumbs();
    for (const t of TASKS) updateChip(t.id, false);
    setCue(TASKS[0].cue, '小管家', '');
    updateActive();
  }

  /* ---------- loop ---------- */
  let lastT = performance.now(), lastTimerTxt = '';
  function loop(now) {
    const dt = Math.min(.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    stepAnims(now);
    stepParts(dt);
    updateVac(dt);
    if (S.playing) {
      const txt = fmt((now - S.startAt) / 1000);
      if (txt !== lastTimerTxt) { lastTimerTxt = txt; timerEl.textContent = txt; }
    }
    requestAnimationFrame(loop);
  }

  /* ---------- buttons ---------- */
  function paintMute() { muteBtn.classList.toggle('muted', Snd.muted); }
  startBtn.addEventListener('click', () => {
    if (S.started) return;
    S.started = true;
    Snd.init();
    game.classList.remove('intro');
    beginRound();
    Snd.jingleStart();
  });
  againBtn.addEventListener('click', () => {
    Snd.init(); Snd.pop();
    beginRound();
  });
  muteBtn.addEventListener('click', () => {
    Snd.init(); Snd.setMuted(!Snd.muted); Snd.click(); paintMute();
  });
  window.addEventListener('resize', fit);

  /* ---------- init ---------- */
  fit();
  game.classList.add('intro');
  beginRound();
  S.playing = false; S.finished = false;
  timerEl.textContent = '00:00';
  paintMute();
  requestAnimationFrame(loop);

  /* ---------- debug / test hooks ---------- */
  window.__tidy = {
    get S() { return S; },
    get items() { return items; },
    get crumbs() { return crumbs; },
    get vac() { return vac; },
    get counts() { return S.counts; },
    targets: { P, B, DOCK, MATS },
    activeTask: () => { const t = activeTask(); return t ? t.id : null; },
    item: id => {
      const it = items.find(i => i.id === id);
      return it ? { x: it.x, y: it.y, rot: it.rot, placed: it.placed, kind: it.kind, slot: it.slot || null } : null;
    },
    toClient: (x, y) => ({ x: view.left + x * view.scale, y: view.top + y * view.scale })
  };
})();
