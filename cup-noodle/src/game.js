/* ============================================================
   SLURP! — a very serious cup noodle simulator
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#1F2233';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rad = d => d * Math.PI / 180;
  const Ease = {
    linear: t => t,
    outQuad: t => 1 - (1 - t) * (1 - t),
    inQuad: t => t * t,
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inCubic: t => t * t * t,
    inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    inOutQuad: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  };

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---------- DOM ---------- */
  const game = $('game'), scene = $('scene');
  const stepStrip = $('stepStrip'), instr = $('instr'), muteBtn = $('muteBtn');
  const replayPanel = $('replayPanel'), againBtn = $('againBtn');
  const titleCard = $('titleCard'), startBtn = $('startBtn');
  const d = {};
  ['cup', 'cupWall', 'cupOpening', 'cupBase', 'cupFoot', 'footInset', 'cupBand', 'cupPrint', 'cupStars', 'rimProfile', 'rimShine',
    'cupShadow', 'palm', 'palmShadow', 'cupItems', 'lidRight', 'lidFlap', 'tearLine', 'dryNoodles', 'powderPile', 'waterRect', 'waterTop', 'waterHi', 'soupDetails',
    'noodlesInCup', 'noodleBase', 'noodleMid', 'noodleTop', 'kettle', 'kettleTilt', 'kettleShadow', 'stream', 'clock', 'clockDigits',
    'spoonFree', 'sachetFree', 'sachetStrip', 'person', 'personBob', 'armGroup', 'leftSleeve', 'rightSleeve', 'spoonEat', 'hand',
    'slurpNoodles', 'sn1i', 'sn2i', 'sn3i', 'sn1', 'sn2', 'sn3', 'bubbleGrowl', 'bubbleSniff',
    'hint', 'fxBursts', 'plumeSteam', 'mouthBreath', 'sunburst', 'spoonCup', 'sachetCup', 'pupils',
    'sausage', 'casingLitter', 'sausageInBowl', 'sausageHeld'
  ].forEach(id => { d[id] = $(id); });

  /* ---------- geometry ---------- */
  const K = {
    home: { x: 212, y: 650 }, pivot: { x: -90, y: -120 }, tip: { x: 164, y: -158 },
    pour: { x: 414, y: 350 }, pourAng: 55
  };
  const PT = {
    tabLocal: { x: 601, y: 522 },
    spoonCup: { x: 485, y: 474, rot: 65, sc: 1 },
    sachetCup: { x: 529, y: 435, rot: -76, sc: .9 },
    spoonRest: { x: 344, y: 699, rot: -6, sc: .95 },
    sachetPrep: { x: 786, y: 587, rot: -8, sc: 1.16 },
    sachetRest: { x: 952, y: 643, rot: 5, sc: .85 },
    sachetPour: { x: 543, y: 392, rot: 150, sc: 1.04 },
    cupTop: { x: 560, y: 478 }, clock: { x: 1002, y: 502 }
  };
  const SA = {
    home: { x: 786, y: 686, rot: -4, sc: 1.12 },
    litter: { x: 1006, y: 702, rot: -6, sc: .88 },
    heldScale: .82
  };
  // The diner shifts left and draws the cup right until they share a center.
  const SERVE = { x: 680, dy: 38 };
  const ARM = {
    idle: { hx: 632, hy: 335, ang: 145 },
    tap: { hx: 625, hy: 350, ang: 138 },
    reach: { hx: 505, hy: 351, ang: 188 },
    ready: { hx: 514, hy: 415, ang: 370 },
    scoop: { hx: 550, hy: 446, ang: 398 },
    sausage: { hx: 607, hy: 460, ang: 392 },
    lift: { hx: 546, hy: 420, ang: 377 },
    mouth: { hx: 562, hy: 400, ang: 354 },
    rest: { hx: 506, hy: 407, ang: 369 },
    putSpoon: { hx: 362, hy: 672, ang: 354 },
    cupGrip: { hx: SERVE.x - 109, hy: 548 + SERVE.dy, ang: 250 }
  };
  // Speaker, highlighted action, punchline.
  const TEXT = {
    tearLid: ['面饼', '盖子撕一半', '，给我留个刘海！'],
    spoonOut: ['勺子', '捞我上桌', '，我不会游泳！'],
    sachetOut: ['调料包', '捞我出去', '，我也不会！'],
    tearSachet: ['调料包', '撕个小口', '，别打喷嚏啊…'],
    pourPowder: ['面饼', '倒进调料', '，给我上个妆！'],
    pourWater: ['水壶', '倒开水', '，给面烫个头！'],
    closeLid: ['面饼', '盖好盖子', '，我眯一会儿～'],
    pressAlarm: ['闹钟', '按我一下', '，借你三分钟！'],
    tearOff: ['面条', '撕掉盖子', '，看我的新发型！'],
    takeSausage: ['火腿肠', '把我举高高', '，我要跳水！'],
    peelCasing: ['火腿肠', '先剥皮', '，穿外套怎么跳？'],
    dropSausage: ['火腿肠', '放我进碗', '，水花压得住！']
  };
  const STEP_NAMES = { 2: '拆包奇遇', 3: '面条烫头', 4: '火腿跳水', 5: '吸溜大赛' };
  const NUDGE = {
    tearLid: '先撕开一半的盖子！', spoonOut: '嘿，先拿勺子！', sachetOut: '还有调料包没拿！',
    tearSachet: '先把调料包撕开！', pourPowder: '把调料倒进杯子里！',
    pourWater: '先倒开水！', closeLid: '先把盖子合上！', pressAlarm: '最后按下闹钟！',
    tearOff: '先把盖子撕掉！', takeSausage: '拿起那根火腿肠！', peelCasing: '把火腿肠的外皮撕掉！', dropSausage: '把火腿肠放进碗里！'
  };

  /* ---------- state ---------- */
  function freshState() {
    return {
      screen: 'title', step: 0, stepAt: 0, action: null, actionAt: 0,
      lidOpen: false, lidClosed: false, spoonOut: false, sachetOut: false, torn: false, empty: false,
      powder: 0, powderIn: false, powderPouring: false,
      fill: 0, noodleLevel: 1, sausageStage: 0, eatRound: 0,
      drink: { lift: 0, tip: 0, ty: 0, grip: false },
      pouring: false, kettleBusy: false, kettle: { x: K.home.x, y: K.home.y, ang: 0 },
      flap: { sx: -1, sy: 1, fx: 0, fy: 0, fr: 0 }, lid2: { sx: 1, sy: 1, fx: 0, fy: 0, fr: 0 },
      sg: { x: SA.home.x, y: SA.home.y, rot: SA.home.rot, sc: SA.home.sc },
      litter: { x: SA.litter.x, y: SA.litter.y, rot: SA.litter.rot, sc: SA.litter.sc },
      casingOff: false, sausageIn: false, plopping: false, lidGone: false,
      heldOn: false, heldK: 0, heldRot: 0,
      sp: { x: PT.sachetPrep.x, y: PT.sachetPrep.y, rot: PT.sachetPrep.rot, sc: PT.sachetPrep.sc },
      spo: { x: PT.spoonRest.x, y: PT.spoonRest.y, rot: PT.spoonRest.rot, sc: PT.spoonRest.sc },
      arm: { ...ARM.idle }, reach: 0, pull: 0,
      slurp: null, counting: false, tLeft: 10, finale: false, finished: false
    };
  }
  let S = freshState();
  let drag = null, lastP = { x: 0, y: 0 }, instrText = '', stripTok = 0;

  /* ---------- timers / tweens / particles ---------- */
  let gen = 0, timeouts = [], tweens = [], parts = [];

  function after(ms, fn) {
    const g = gen;
    const id = setTimeout(() => { if (g === gen) fn(); }, ms);
    timeouts.push(id);
    return id;
  }
  function tween(o) {
    tweens.push({
      t0: performance.now() + (o.delay || 0), dur: Math.max(1, o.dur), ease: o.ease || Ease.outCubic,
      update: o.update, done: o.done, tag: o.tag, dead: false
    });
  }
  function cancelTag(tag) { tweens.forEach(t => { if (t.tag === tag) t.dead = true; }); }
  function stepTweens(now) {
    if (!tweens.length) return;
    const list = tweens; tweens = [];
    for (const tw of list) {
      if (tw.dead) continue;
      if (now < tw.t0) { tweens.push(tw); continue; }
      const p = clamp((now - tw.t0) / tw.dur, 0, 1);
      if (tw.update) tw.update(tw.ease(p), p);
      if (p >= 1) { if (tw.done) tw.done(); } else tweens.push(tw);
    }
  }

  function stepParts(now) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const age = (now - p.t0) / 1000;
      if (age >= p.life) { p.el.remove(); parts.splice(i, 1); continue; }
      const x = p.x + p.vx * age;
      const y = p.y + p.vy * age + 0.5 * (p.g || 0) * age * age;
      if (p.killY !== undefined && y > p.killY) { p.el.remove(); parts.splice(i, 1); continue; }
      const k = age / p.life;
      const sc = p.shrink ? Math.max(.3, 1 - k * .6) : 1;
      const op = p.fade === false ? 1 : Math.max(0, 1 - Math.max(0, (k - .6) / .4));
      p.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((p.rot || 0) + (p.vr || 0) * age).toFixed(1)}) scale(${sc})`);
      p.el.setAttribute('opacity', op.toFixed(3));
    }
  }
  function addPart(x, y, vx, vy, life, node, g, extra) {
    const p = Object.assign({ el: node, x, y, vx, vy, life, g: g || 0, t0: performance.now() }, extra || {});
    d.fxBursts.appendChild(node);
    parts.push(p);
  }

  /* ---------- fx helpers ---------- */
  function burst(text, x, y, color, opts) {
    opts = opts || {};
    const size = opts.size || 56;
    const rot = opts.rot !== undefined ? opts.rot : rnd(-7, 7);
    const g = svg('g', { transform: `translate(${x} ${y})` });
    const inner = svg('g', { class: 'fx' }, g);
    inner.style.setProperty('--r', rot + 'deg');
    // Lay out the sound in ems. A narrow, hand-drawn bang ends each shout.
    const chars = [...text];
    const width = ch => ch === '!' ? .52 : ch === '~' ? .75 : 1;
    const span = chars.reduce((sum, ch) => sum + width(ch), 0);
    const word = svg('g', { transform: `scale(${size})`, 'stroke-linejoin': 'round' }, inner);
    let pen = -span / 2;
    if (size >= 50) {
      svg('path', { transform: `translate(${pen - .07} -.62)`, fill: color, stroke: INK,
        'stroke-width': .065, d: 'M0 0L-.33 -.27Q-.37 -.41 -.19 -.41Z M-.07 .13L-.45 .08Q-.51 .2 -.4 .26Z' }, word);
    }
    chars.forEach((ch, i) => {
      const x = pen + width(ch) / 2;
      pen += width(ch);
      const slot = svg('g', { transform: `translate(${x} ${i % 2 ? -.09 : 0}) rotate(${i % 2 ? 5 : -5})` }, word);
      const glyph = svg('g', { class: 'fx-glyph', style: `animation-delay:${i * 42}ms` }, slot);
      if (ch === '!') {
        svg('use', { href: '#bang', transform: 'translate(-.18 -.92) scale(.01)', fill: '#ff5845', stroke: INK, 'stroke-width': 14, 'paint-order': 'stroke' }, glyph);
      } else {
        const letter = svg('text', { 'text-anchor': 'middle', 'font-size': 1, 'paint-order': 'stroke',
          fill: color, stroke: INK, 'stroke-width': .18 }, glyph);
        letter.textContent = ch;
        const shadow = letter.cloneNode(true);
        shadow.setAttribute('y', '.075');
        shadow.setAttribute('fill', INK);
        glyph.prepend(shadow);
      }
    });
    d.fxBursts.appendChild(g);
    after(1350, () => g.remove());
  }

  function spawnBits(x, y, n, colors, power) {
    power = power || 1;
    for (let i = 0; i < n; i++) {
      const g = svg('g');
      const w = rnd(8, 17), h = rnd(6, 13);
      svg('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 2, fill: colors[i % colors.length], stroke: INK, 'stroke-width': 3 }, g);
      const a = rnd(-Math.PI * .92, -Math.PI * .08), sp = rnd(130, 340) * power;
      addPart(x + rnd(-12, 12), y + rnd(-8, 8), Math.cos(a) * sp, Math.sin(a) * sp - 60, rnd(.55, .95), g, 780, { rot: rnd(0, 180), vr: rnd(-420, 420) });
    }
  }
  function spawnPowderDots() {
    const open = poseWorld(S.sp, 46, 0);
    for (let i = 0; i < 2; i++) {
      const g = svg('g');
      svg('circle', { cx: 0, cy: 0, r: rnd(2.6, 5.2), fill: i ? '#C97B2E' : '#E09A4A', stroke: INK, 'stroke-width': 2 }, g);
      addPart(open.x + rnd(-5, 5), open.y + rnd(-3, 3), rnd(-45, 25), rnd(110, 230), rnd(.5, .8), g, 520, { fade: false, killY: 500 });
    }
  }
  function spawnDrops(x, y, n) {
    for (let i = 0; i < n; i++) {
      const g = svg('g');
      svg('circle', { cx: 0, cy: 0, r: rnd(4, 7), fill: i % 2 ? '#8AD6F8' : '#C4ECFF', stroke: INK, 'stroke-width': 3 }, g);
      addPart(x + rnd(-50, 50), y + rnd(-10, 10), rnd(-170, 170), rnd(-340, -130), rnd(.5, .8), g, 950, {});
    }
  }
  function spawnHearts(x, y, n) {
    const HEART = 'M0 6 C-10 -2 -16 -8 -10 -14 C-5 -19 0 -14 0 -10 C0 -14 5 -19 10 -14 C16 -8 10 -2 0 6 Z';
    for (let i = 0; i < n; i++) {
      const g = svg('g');
      svg('path', { d: HEART, fill: i % 2 ? '#FF6B81' : '#FF9EAE', stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round', transform: `scale(${rnd(1.5, 2.2)})` }, g);
      addPart(x + rnd(-60, 60), y + rnd(-20, 30), rnd(-55, 55), rnd(-150, -80), rnd(1.3, 1.9), g, -35, { rot: rnd(-14, 14), vr: rnd(-30, 30) });
    }
  }
  function spawnStars(x, y, n) {
    for (let i = 0; i < n; i++) {
      const g = svg('g');
      svg('use', { href: '#star4', fill: i % 3 ? '#FFD23F' : '#FFF6DC', stroke: INK, 'stroke-width': 4, transform: `scale(${rnd(.5, .85)}) rotate(${rnd(-20, 20)})` }, g);
      const a = rnd(0, Math.PI * 2), sp = rnd(90, 260);
      addPart(x + rnd(-40, 40), y + rnd(-40, 40), Math.cos(a) * sp, Math.sin(a) * sp - 70, rnd(.8, 1.2), g, 260, { vr: rnd(-180, 180) });
    }
  }
  function shake(n) {
    cancelTag('shake');
    tween({ tag: 'shake', dur: 300, ease: Ease.linear, update(t) {
      const k = 1 - t;
      scene.style.transform = `translate(${(Math.sin(t * 50) * n * k).toFixed(2)}px, ${(Math.cos(t * 41) * n * k * .7).toFixed(2)}px)`;
    }, done() { scene.style.transform = ''; } });
  }

  /* ---------- instruction & chrome ---------- */
  function setInstr(speaker, cue, aside = '') {
    instr.classList.remove('off');
    const text = speaker + cue + aside;
    if (instrText === text) return;
    instrText = text;
    $('speaker').textContent = speaker;
    $('cue').textContent = cue;
    $('aside').textContent = aside;
    instr.classList.remove('pop'); void instr.offsetWidth; instr.classList.add('pop');
  }
  function updateStrip(n) {
    stepStrip.innerHTML = Object.keys(STEP_NAMES).map(step =>
      `<i class="${step <= n ? 'done' : ''}"></i>`).join('') + `<b>${STEP_NAMES[n]}</b>`;
  }
  function setClock(txt, pop) {
    if (d.clockDigits.textContent !== txt) {
      d.clockDigits.textContent = txt;
      if (pop) {
        d.clockDigits.classList.remove('pop');
        void d.clockDigits.getBoundingClientRect();
        d.clockDigits.classList.add('pop');
      }
    }
  }
  function setMood(m) {
    d.person.classList.remove('mood-wait', 'mood-hungry', 'mood-yum', 'mood-drink', 'mood-sigh', 'mood-happy');
    d.person.classList.add('mood-' + m);
  }
  function showBubble(g, ms) {
    g.classList.add('show');
    after(ms, () => g.classList.remove('show'));
  }
  function grabCursor(on) {
    game.classList.toggle('grabbing', !!on);
    if (on) game.classList.remove('can-grab');
  }

  /* ---------- hint ---------- */
  function tabWorld() {
    const f = S.flap;
    let x = 560 + f.sx * (PT.tabLocal.x - 560), y = 486 + f.sy * (PT.tabLocal.y - 486);
    const a = rad(f.fr), c = Math.cos(a), s = Math.sin(a);
    const dx = x - 622, dy = y - 486;
    return { x: 622 + dx * c - dy * s + f.fx, y: 486 + dx * s + dy * c + f.fy };
  }
  function flapAnyHit(p) {
    return dist(p, tabWorld()) < 115 ||
      (p.x > 425 && p.x < 705 && p.y > 435 && p.y < 585 && dist(p, { x: 565, y: 490 }) < 155);
  }
  function hintPos(a) {
    switch (a) {
      case 'tearLid': return tabWorld();
      case 'spoonOut': return poseWorld(PT.spoonCup, -54, 0);
      case 'sachetOut': return PT.sachetCup;
      case 'tearSachet': return poseWorld(S.sp, 36, 0);
      case 'pourPowder': return S.sp;
      case 'pourWater': return { x: S.kettle.x + 20, y: S.kettle.y - 100 };
      case 'closeLid': return tabWorld();
      case 'pressAlarm': return { x: PT.clock.x, y: PT.clock.y };
      case 'tearOff': return tabWorld();
      case 'takeSausage': case 'peelCasing': return { x: S.sg.x, y: S.sg.y - 10 };
      case 'dropSausage': return S.sg;
    }
    return null;
  }
  function showHintFor(a) {
    const pos = hintPos(a);
    if (!pos) return;
    d.hint.setAttribute('transform', `translate(${pos.x} ${pos.y})`);
    d.hint.classList.add('show');
  }
  function hideHint() { d.hint.classList.remove('show'); }

  function wiggleTarget(a) {
    let el = null;
    if (a === 'tearLid' || a === 'spoonOut' || a === 'sachetOut' || a === 'closeLid' || a === 'tearOff') el = d.cup;
    else if (a === 'tearSachet' || a === 'pourPowder') el = d.sachetFree;
    else if (a === 'pourWater') el = d.kettle;
    else if (a === 'pressAlarm') el = d.clock;
    else if (a === 'takeSausage' || a === 'peelCasing' || a === 'dropSausage') el = d.sausage;
    if (!el) return;
    el.classList.remove('wig'); void el.getBoundingClientRect(); el.classList.add('wig');
    after(460, () => el.classList.remove('wig'));
  }
  function nudgeBubble(text, x, y) {
    const size = 23, w = text.length * size + 38, h = 46;
    const g = svg('g', { transform: `translate(${x} ${y})` });
    const inner = svg('g', { class: 'fx' }, g);
    inner.style.setProperty('--r', '-2deg');
    svg('path', { d: `M-10 ${-12} L0 5 L10 ${-12} Z`, fill: '#FFFDF5', stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round' }, inner);
    svg('rect', { x: -w / 2, y: -h - 12, width: w, height: h, rx: 15, fill: '#FFFDF5', stroke: INK, 'stroke-width': 5 }, inner);
    const t = svg('text', { x: 0, y: -h / 2 - 12 + 8, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 900, fill: INK }, inner);
    t.textContent = text;
    d.fxBursts.appendChild(g);
    after(1450, () => g.remove());
  }
  function nudgeCurrent(p) {
    const a = S.action;
    if (!a || !NUDGE[a]) return;
    Snd.creak();
    showHintFor(a);
    wiggleTarget(a);
    nudgeBubble(NUDGE[a], clamp(p.x, 190, 1010), clamp(p.y - 4, 120, 690));
  }

  function setAction(name) {
    S.action = name; S.actionAt = performance.now();
    hideHint();
    if (!name) { game.classList.remove('can-grab'); return; }
    if (TEXT[name]) setInstr(...TEXT[name]);
    game.classList.toggle('can-grab', hitActive(lastP));
    after(650, () => {
      if (S.action === name && !drag && S.screen === 'play') showHintFor(name);
    });
  }
  function hitActive(p) {
    switch (S.action) {
      case 'tearLid': case 'closeLid': return flapAnyHit(p);
      case 'spoonOut': return dist(p, PT.spoonCup) < 116;
      case 'sachetOut': return dist(p, PT.sachetCup) < 115;
      case 'tearSachet': case 'pourPowder': return dist(p, S.sp) < 105;
      case 'pourWater': return !S.kettleBusy && dist(p, { x: S.kettle.x, y: S.kettle.y - 95 }) < 165;
      case 'pressAlarm': return dist(p, PT.clock) < 130;
      case 'tearOff': return flapAnyHit(p);
      case 'takeSausage': case 'peelCasing': case 'dropSausage': return dist(p, S.sg) < 105;
      default: return false;
    }
  }

  /* ---------- lid / water / kettle / sachet / arm visuals ---------- */
  function applyFlap() {
    const f = S.flap;
    d.lidFlap.classList.toggle('flipped', f.sx >= 0);
    d.lidFlap.setAttribute('transform', `translate(${f.fx} ${f.fy}) rotate(${f.fr} 622 486) translate(560 486) scale(${f.sx} ${f.sy}) translate(-560 -486)`);
  }
  function applyLidRight() {
    const l = S.lid2;
    d.lidRight.setAttribute('transform', `translate(${l.fx} ${l.fy}) rotate(${l.fr} 622 486) translate(560 486) scale(${l.sx} ${l.sy}) translate(-560 -486)`);
  }
  function setSausageBowlStage(stage) {
    S.sausageStage = stage;
    d.sausageInBowl.classList.remove('stage-0', 'stage-1', 'stage-2');
    d.sausageInBowl.classList.add('stage-' + stage);
  }
  function setSausageHeldStage(stage) {
    d.sausageHeld.classList.remove('bitten', 'stub');
    if (stage === 1) d.sausageHeld.classList.add('bitten');
    else if (stage === 2) d.sausageHeld.classList.add('stub');
  }
  function updateNoodles() {
    const f = S.fill;
    const nl = S.noodleLevel;
    const fillVis = clamp((f - .42) * 2.1, 0, 1);
    const soupSink = (1 - f) * 22;
    const width = .4 + .6 * nl;
    d.noodlesInCup.setAttribute('opacity', (fillVis * clamp(nl * 2.6, 0, 1)).toFixed(3));
    d.noodlesInCup.setAttribute('transform', `translate(560 ${-9 + soupSink}) scale(${width} 1) translate(-560 0)`);
    d.noodleTop.setAttribute('opacity', clamp((nl - .58) / .34, 0, 1).toFixed(3));
    d.noodleMid.setAttribute('opacity', clamp((nl - .28) / .28, 0, 1).toFixed(3));
    d.noodleBase.setAttribute('opacity', clamp(nl * 4, 0, 1).toFixed(3));
    if (S.sausageIn && !S.heldOn) {
      d.sausageInBowl.setAttribute('transform', `translate(0 ${soupSink.toFixed(1)})`);
      d.sausageInBowl.setAttribute('opacity', clamp((f - .25) * 2.2, 0, 1).toFixed(3));
    }
  }
  function updateWater() {
    const f = S.fill;
    const yw = 516 - 24 * f;
    const rw = 58 + 44 * f;
    const op = f > 0.004 ? 1 : 0;
    const soup = S.powderIn;
    // Only the initial pour dissolves the seasoning and covers the dry noodle block.
    const dry = S.step >= 4 ? 0 : clamp(1 - f * 1.5, 0, 1);
    d.dryNoodles.setAttribute('opacity', dry);
    d.powderPile.setAttribute('opacity', S.powder * dry);
    d.waterRect.setAttribute('y', yw); d.waterRect.setAttribute('opacity', op);
    d.waterRect.setAttribute('fill', soup ? '#D9822B' : '#5FBFEF');
    d.waterTop.setAttribute('cy', yw); d.waterTop.setAttribute('rx', rw); d.waterTop.setAttribute('ry', rw * .26);
    d.waterTop.setAttribute('opacity', op); d.waterTop.setAttribute('fill', soup ? '#F2A949' : '#8AD6F8');
    d.waterTop.setAttribute('stroke', soup ? '#C66E1E' : 'none');
    d.waterTop.setAttribute('stroke-width', soup ? '2.5' : '0');
    d.waterHi.setAttribute('cx', 538); d.waterHi.setAttribute('cy', yw + 2);
    d.waterHi.setAttribute('rx', rw * .36); d.waterHi.setAttribute('ry', rw * .08);
    d.waterHi.setAttribute('opacity', op * .78); d.waterHi.setAttribute('fill', soup ? '#FFE4A8' : '#D6F2FF');
    const sc = (rw / 102).toFixed(3);
    d.soupDetails.setAttribute('transform', `translate(560 ${yw.toFixed(1)}) scale(${sc}) translate(-560 0)`);
    d.soupDetails.setAttribute('opacity', soup ? clamp((f - .08) * 1.4, 0, 1).toFixed(3) : 0);
    updateNoodles();
  }
  function kettleTip(bx, by, ang) {
    const a = rad(ang), c = Math.cos(a), s = Math.sin(a);
    const vx = K.tip.x - K.pivot.x, vy = K.tip.y - K.pivot.y;
    return { x: bx + K.pivot.x + vx * c - vy * s, y: by + K.pivot.y + vx * s + vy * c };
  }
  function setKettle() {
    const k = S.kettle;
    d.kettle.setAttribute('transform', `translate(${k.x} ${k.y})`);
    d.kettleTilt.setAttribute('transform', `rotate(${k.ang} ${K.pivot.x} ${K.pivot.y})`);
    const tip = kettleTip(k.x, k.y, k.ang);
    const yw = 516 - 24 * S.fill;
    const sk = clamp((Math.min(493, yw) - (tip.y - 4)) / 74, .16, 1.65);
    d.stream.setAttribute('transform', `translate(${tip.x} ${tip.y - 4}) scale(1 ${sk.toFixed(3)})`);
    d.stream.classList.toggle('go', S.pouring && k.ang > 26 && S.fill < 0.999);
    d.kettle.classList.toggle('pouring', S.pouring || k.ang > 4);
    d.kettleShadow.setAttribute('opacity', dist(k, K.home) > 35 ? 0.3 : 1);
  }
  function setSachetPose(x, y, rot, sc) {
    S.sp = { x, y, rot, sc };
    d.sachetFree.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
  }
  function poseWorld(p, lx, ly) {
    const a = rad(p.rot), c = Math.cos(a), s = Math.sin(a);
    return { x: p.x + (lx * c - ly * s) * p.sc, y: p.y + (lx * s + ly * c) * p.sc };
  }
  function setSpoonPose(x, y, rot, sc) {
    S.spo = { x, y, rot, sc };
    d.spoonFree.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
  }
  function setSausagePose(x, y, rot, sc) {
    S.sg = { x, y, rot, sc };
    d.sausage.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
  }
  function setLitterPose(x, y, rot, sc) {
    S.litter = { x, y, rot, sc };
    d.casingLitter.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
  }
  function syncHeld() {
    if (!S.heldOn) return;
    const bowl = spoonInHand(S.arm).bowl;
    const offX = S.eatRound >= 2 ? 22 : 41;
    const cx = bowl.x + S.heldK * offX, cy = bowl.y - 2 + S.heldK * 5;
    d.sausageHeld.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${S.heldRot.toFixed(1)}) scale(${SA.heldScale})`);
  }
  function tweenPose(from, to, dur, ease, apply, done, tag) {
    const f = { x: from.x, y: from.y, rot: from.rot, sc: from.sc };
    tween({ dur, ease, tag, update(t) { apply(lerp(f.x, to.x, t), lerp(f.y, to.y, t), lerp(f.rot, to.rot, t), lerp(f.sc, to.sc, t)); }, done });
  }
  function spoonInHand({ hx, hy, ang }) {
    const c = Math.cos(rad(ang)), s = Math.sin(rad(ang));
    // Foreshorten the handle only while turning it over during the pull.
    const reach = 1 - .5 * Math.max(0, -s) ** 4;
    const x = hx + 60 * reach * c, y = hy + 60 * reach * s;
    const sc = .92;
    return { x, y, rot: ang, sc, reach,
      bowl: { x: x + 64 * sc * reach * c, y: y + 64 * sc * reach * s } };
  }
  function setArm(hx, hy, ang) {
    S.arm = { hx, hy, ang };
    const spoon = spoonInHand(S.arm);
    d.spoonEat.setAttribute('transform', `translate(${spoon.x} ${spoon.y}) rotate(${ang}) scale(${spoon.sc * spoon.reach} ${spoon.sc})`);
    d.hand.setAttribute('transform', `translate(${hx} ${hy}) rotate(${(ang - 250) * .21})`);
  }
  function syncSleeves() {
    // Both shoulders follow the animated torso, independently of the hands.
    const stage = scene.getCTM(), torso = d.personBob.getCTM();
    if (!stage || !torso || stage.a * stage.d === stage.b * stage.c) return;
    // WebKit returns SVGMatrix, not DOMMatrix. Both expose the six affine
    // coefficients, but only DOMMatrix provides transformPoint().
    const { a, b, c, d: scaleY, e, f } = stage.inverse().multiply(torso);
    const shoulder = x => ({ x: a * x - c * 123 + e, y: b * x - scaleY * 123 + f });
    const left = shoulder(54), right = shoulder(-54);
    const { reach, pull, drink } = S;
    const slide = (SERVE.x - PT.cupTop.x) * pull;
    if (drink.lift || drink.ty) {
      // The drinking mouth sits 172 units above the torso origin, including its idle bob.
      const mouthY = f - scaleY * 172;
      const depth = rimDepth(drink.tip);
      const lip = 486 + SERVE.dy - Math.max(depth, -depth * .7);
      drink.ty = lerp(0, mouthY - lip, drink.lift);
      positionCup(pull);
    }
    const px = lerp(849, 669, reach) + slide + 3 * drink.tip;
    const py = lerp(562, 548, reach) - 34 * Math.sin(Math.PI * reach) + SERVE.dy * pull + drink.ty - 12 * drink.tip;
    const palmRot = reach * 84;
    d.palm.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${palmRot.toFixed(1)})`);
    if (drink.grip) {
      // Mirror the supporting palm and round both sleeves back in towards the cup.
      const opposite = 2 * SERVE.x - px;
      setArm(opposite, py, ARM.cupGrip.ang);
      const wrap = (shoulder, wrist, side) => {
        const elbow = wrist + side * (106 - 24 * drink.lift);
        const bend = 98 * drink.lift;
        return `M${shoulder.x} ${shoulder.y} C${elbow} ${shoulder.y + 12 + bend} ${elbow} ${py + 22 + bend} ${wrist} ${py}`;
      };
      d.leftSleeve.setAttribute('d', wrap(left, px, 1));
      d.rightSleeve.setAttribute('d', wrap(right, opposite, -1));
      return;
    }
    const elbowX = left.x + 47 + 61 * pull;
    const elbowY = Math.min(526 + 23 * pull, Math.max(left.y + 38, py + 22));
    d.leftSleeve.setAttribute('d', `M${left.x} ${left.y} Q${elbowX} ${left.y + 23} ${elbowX} ${elbowY} Q${elbowX} ${py - 12} ${px + 12} ${py}`);

    // One continuous sleeve from shoulder to fist. The moving hand bends it.
    const { hx, hy } = S.arm;
    const { x: sx, y: sy } = right;
    const start = `${sx - 72} ${sy - 30 + 126 * pull}`;
    const end = `${hx - 10 - 96 * pull} ${hy + 74 - 40 * pull}`;
    d.rightSleeve.setAttribute('d', `M${sx} ${sy - 10} C${start} ${end} ${hx} ${hy}`);
  }
  function tweenArm(from, to, dur, ease, done) {
    const f = { hx: from.hx, hy: from.hy, ang: from.ang };
    tween({ tag: 'arm', dur, ease: ease || Ease.inOutCubic, update(t) {
      setArm(lerp(f.hx, to.hx, t), lerp(f.hy, to.hy, t), lerp(f.ang, to.ang, t));
    }, done });
  }

  /* ============================================================
     FLOW
     ============================================================ */
  function enterStep2() {
    S.step = 2; S.stepAt = performance.now(); S.action = null;
    updateStrip(2); Snd.pop();
    d.tearLine.classList.add('show');
    setAction('tearLid');
  }

  /* ---------- step 2 actions ---------- */
  function openLid() {
    S.lidOpen = true; S.action = null; hideHint();
    const f = S.flap, from = { sx: f.sx, sy: f.sy };
    Snd.rip(.26); Snd.creak();
    burst('嘶啦!', 620, 398, '#FFD23F', { size: 60, rot: -6 });
    spawnBits(tabWorld().x, tabWorld().y - 8, 9, ['#E6EBF2', '#C9D2DD', '#FFF3D9'], 1);
    tween({ dur: 270, ease: Ease.outBack, update(t) {
      f.sx = lerp(from.sx, 1, t); f.sy = lerp(from.sy, 1, t); applyFlap();
    }, done() {
      f.sx = 1; f.sy = 1; applyFlap();
      d.tearLine.classList.remove('show');
      d.cupItems.classList.add('show');
      Snd.pop(); spawnStars(540, 450, 4);
      after(300, () => { if (S.step === 2) setAction('spoonOut'); });
    } });
  }
  function snapFlap(target, done) {
    const f = S.flap, from = { sx: f.sx, sy: f.sy };
    tween({ dur: 210, ease: Ease.outBack, update(t) {
      f.sx = lerp(from.sx, target, t); f.sy = lerp(from.sy, 1, t); applyFlap();
    }, done() {
      f.sx = target; f.sy = 1; applyFlap();
      if (done) done(); else Snd.creak();
    } });
  }

  function dropSpoon() {
    S.action = null; hideHint();
    Snd.crinkle();
    tweenPose(S.spo, PT.spoonRest, 300, Ease.outBack, setSpoonPose, () => {
      S.spoonOut = true;
      Snd.clink();
      burst('叮!', 345, 630, '#FFD23F', { size: 46, rot: -6 });
      spawnStars(385, 650, 3);
      setAction('sachetOut');
    }, 'spoon');
  }

  function dropSachet() {
    S.action = null; hideHint();
    const to = S.empty ? PT.sachetRest : PT.sachetPrep;
    Snd.crinkle();
    tweenPose(S.sp, to, 290, Ease.outBack, setSachetPose, () => {
      Snd.thud();
      if (S.empty) {
        burst('啪嗒', 918, 584, '#FFD23F', { size: 40, rot: 6 });
        if (S.step === 2) after(260, () => enterStep3());
      } else {
        S.sachetOut = true;
        setAction(S.torn ? 'pourPowder' : 'tearSachet');
      }
    }, 'sachet');
  }

  function tearSachetNow() {
    S.torn = true; S.action = null; hideHint();
    Snd.ripSmall(); Snd.crinkle();
    const notch = poseWorld(S.sp, 40, -30);
    burst('嘶啦!', notch.x + 34, notch.y - 46, '#FFD23F', { size: 44, rot: 8 });
    spawnBits(notch.x, notch.y + 30, 4, ['#3FAE92', '#7FE0C4'], .6);
    // strip flies off, then the open end shows
    const tk = ++stripTok;
    d.sachetStrip.style.transition = 'transform .2s ease-out, opacity .2s ease-out';
    d.sachetStrip.style.transform = 'translate(48px,-20px) rotate(36deg)';
    d.sachetStrip.style.opacity = '0';
    after(210, () => {
      if (tk !== stripTok) return;
      d.sachetFree.classList.add('torn');
      d.sachetStrip.style.transition = ''; d.sachetStrip.style.transform = ''; d.sachetStrip.style.opacity = '';
    });
    after(300, () => { if (S.step === 2) setAction('pourPowder'); });
  }
  function cancelTearS() {
    const st = d.sachetStrip;
    const tk = ++stripTok;
    st.style.transition = 'transform .2s ease-out';
    st.style.transform = '';
    after(220, () => { if (tk === stripTok) { st.style.transition = ''; st.style.transform = ''; } });
    Snd.crinkle();
  }

  function startPowderPour() {
    if (S.powderPouring || S.powderIn) return;
    S.powderPouring = true; S.action = null; hideHint();
    setInstr('调料包', '抖抖抖！', '最后一粒也要下去！');
    Snd.hiss(1.05); Snd.crinkle();
    tweenPose(S.sp, PT.sachetPour, 170, Ease.outBack, setSachetPose, () => {
      const p0 = S.powder;
      tween({ tag: 'powder', dur: 950, ease: Ease.linear, update(t) {
        S.powder = lerp(p0, 1, t);
        d.powderPile.setAttribute('opacity', S.powder.toFixed(2));
        if (Math.random() < .85) spawnPowderDots();
      }, done() {
        S.powder = 1; d.powderPile.setAttribute('opacity', 1);
        S.powderPouring = false; S.powderIn = true; S.empty = true;
        d.sachetFree.classList.add('empty');
        Snd.pop();
        burst('哗啦!', 640, 372, '#FFD23F', { size: 46, rot: -5 });
        dropSachet();
      } });
    }, 'sachetPour');
  }

  /* ---------- step 3 actions ---------- */
  function enterStep3() {
    if (S.step !== 2) return;
    S.step = 3; S.stepAt = performance.now(); S.action = null;
    updateStrip(3); Snd.whoosh(); Snd.pop();
    burst('泡它!', 880, 326, '#FFD23F', { size: 58, rot: 7 });
    after(220, () => { if (S.step === 3) setAction('pourWater'); });
  }
  function startPourWater() {
    if (S.pouring || S.kettleBusy) return;
    S.pouring = true; S.action = null; hideHint();
    setInstr('面饼', '烫烫烫！', '我要大波浪！');
    Snd.pourStart(); Snd.setDuck(.65);
  }
  function finishPour() {
    S.pouring = false; S.fill = 1; S.kettleBusy = true; S.action = null; hideHint();
    updateWater(); Snd.pourStop(); Snd.setDuck(1);
    Snd.pop();
    burst('咕嘟咕嘟!', 566, 396, '#8AD6F8', { size: 54, rot: -4 });
    spawnDrops(560, 505, 9);
    const from = { x: S.kettle.x, y: S.kettle.y, ang: S.kettle.ang };
    cancelTag('kettle');
    tween({ tag: 'kettle', dur: 720, ease: Ease.inOutCubic, update(t) {
      S.kettle.x = lerp(from.x, K.home.x, t); S.kettle.y = lerp(from.y, K.home.y, t); S.kettle.ang = lerp(from.ang, 0, t); setKettle();
    }, done() {
      S.kettleBusy = false; setKettle();
      if (S.step === 3) setAction('closeLid');
    } });
  }
  function returnKettleHome(dur) {
    if (S.kettleBusy) return;
    S.kettleBusy = true; S.pouring = false; Snd.pourStop(); Snd.setDuck(1);
    d.stream.classList.remove('go');
    const from = { x: S.kettle.x, y: S.kettle.y, ang: S.kettle.ang };
    cancelTag('kettle');
    tween({ tag: 'kettle', dur, ease: Ease.inOutCubic, update(t) {
      S.kettle.x = lerp(from.x, K.home.x, t); S.kettle.y = lerp(from.y, K.home.y, t); S.kettle.ang = lerp(from.ang, 0, t); setKettle();
    }, done() {
      S.kettleBusy = false; setKettle();
      if (S.step === 3 && S.fill < 1) setAction('pourWater');
    } });
  }
  function updatePouring(dt) {
    const k = S.kettle;
    const kf = 1 - Math.exp(-dt * 9);
    k.x = lerp(k.x, K.pour.x, kf); k.y = lerp(k.y, K.pour.y, kf); k.ang = lerp(k.ang, K.pourAng, kf);
    if (k.ang > 45) {
      S.fill = Math.min(1, S.fill + dt / 1.3);
      updateWater();
      Snd.pourUpdate(S.fill);
      if (S.fill >= 1) {
        setKettle();
        finishPour();
        return;
      }
    }
    setKettle();
  }
  function closeLidDone() {
    S.lidClosed = true; S.action = null; hideHint();
    Snd.snap(); shake(7);
    burst('啪!', 570, 408, '#FFD23F', { size: 64, rot: -6 });
    spawnBits(560, 486, 5, ['#FFF3D9'], .5);
    d.cup.classList.add('simmering');
    after(320, () => { if (S.step === 3) setAction('pressAlarm'); });
  }

  /* ---------- time-lapse ---------- */
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function startTimelapse() {
    if (S.action !== 'pressAlarm') return;
    S.action = null; hideHint();
    Snd.click(); Snd.timelapse(); Snd.setDuck(.8);
    d.clock.classList.add('ticking');
    setInstr('闹钟', '三分钟快进中', '，眨眼算作弊！');
    after(1000, () => { if (S.step === 3) burst('滴答滴答…', 680, 330, '#FFD23F', { size: 46, rot: -5 }); });
    tween({ dur: 4500, ease: Ease.linear, update(t) {
      const rem = Math.max(0, Math.round(180 * (1 - t)));
      setClock(fmt(rem), false);
    }, done() {
      setClock('0:00', false);
      d.clock.classList.remove('ticking');
      if (S.step === 3) enterStep4();
    } });
  }

  /* ---------- step 4: rip the lid off, add the sausage, final 10s wait ---------- */
  function enterStep4() {
    if (S.step !== 3) return;
    S.step = 4; S.stepAt = performance.now(); S.action = null;
    updateStrip(4); Snd.pop(); Snd.whoosh();
    setInstr(...TEXT.tearOff);
    burst('泡好啦!', 600, 330, '#FFD23F', { size: 62, rot: -5 });
    after(280, () => { if (S.step === 4) setAction('tearOff'); });
  }

  function ripLidOff() {
    S.action = null; hideHint();
    Snd.rip(.4); Snd.whoosh(); shake(6);
    burst('嘶啦——!', 648, 372, '#FFD23F', { size: 64, rot: -5 });
    const f = S.flap, from = { sx: f.sx, sy: f.sy };
    tween({ dur: 140, ease: Ease.outQuad, update(t) {
      f.sx = lerp(from.sx, 1, t); f.sy = lerp(from.sy, 1, t); applyFlap();
    }, done() { f.sx = 1; f.sy = 1; applyFlap(); flyLidOff(); } });
  }
  function flyLidOff() {
    if (S.lidGone) return;
    S.lidGone = true;
    spawnBits(560, 470, 13, ['#E6EBF2', '#C9D2DD', '#FFF3D9'], 1.1);
    spawnDrops(560, 492, 9);
    d.cup.classList.remove('simmering');
    d.plumeSteam.classList.add('go');
    const f = S.flap, l2 = S.lid2;
    Snd.whoosh();
    tween({ dur: 700, ease: Ease.outCubic, update(t) {
      f.fx = l2.fx = 720 * t;
      f.fy = l2.fy = -500 * t - Math.sin(Math.PI * t) * 44;
      f.fr = l2.fr = 440 * t;
      applyFlap(); applyLidRight();
    } });
    after(420, () => { if (S.step === 4) setAction('takeSausage'); });
  }

  function liftSausage() {
    S.action = null; hideHint();
    Snd.crinkle();
    tweenPose(S.sg, { x: 780, y: 464, rot: -14, sc: 1.36 }, 280, Ease.outBack, setSausagePose, () => {
      setAction(S.casingOff ? 'dropSausage' : 'peelCasing');
    }, 'sausage');
  }
  function peelCasingNow() {
    S.action = null; hideHint(); S.casingOff = true;
    Snd.crack(); Snd.crinkle();
    burst('噗!', S.sg.x + 30, S.sg.y - 86, '#FFD23F', { size: 50, rot: 8 });
    spawnBits(S.sg.x, S.sg.y, 5, ['#EF4B3E', '#FFD23F'], .65);
    d.sausage.classList.add('peeled');
    d.casingLitter.classList.add('show');
    setLitterPose(S.sg.x, S.sg.y, S.sg.rot, S.sg.sc);
    after(70, () => {
      tweenPose(S.litter, SA.litter, 430, Ease.outBack, setLitterPose, () => { Snd.thud(); }, 'litter');
    });
    after(380, () => { if (S.step === 4) setAction('dropSausage'); });
  }
  function startSausagePlop() {
    if (S.sausageIn || S.plopping) return;
    S.plopping = true; S.action = null; hideHint();
    Snd.whoosh();
    tweenPose(S.sg, { x: 592, y: 492, rot: -16, sc: .7 }, 230, Ease.inQuad, setSausagePose, () => {
      d.sausage.style.opacity = 0;
      S.sausageIn = true; S.plopping = false;
      d.sausageInBowl.setAttribute('opacity', 1);
      Snd.plop(); shake(4);
      burst('扑通!', 616, 390, '#8AD6F8', { size: 58, rot: -5 });
      spawnDrops(566, 494, 12);
      spawnRipple(588, 502);
      after(480, () => enterFinalCountdown());
    }, 'sausage');
  }
  function spawnRipple(x, y) {
    const g = svg('g', { transform: `translate(${x} ${y})` });
    const inner = svg('g', { class: 'fx' }, g);
    svg('ellipse', { cx: 0, cy: 0, rx: 64, ry: 17, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 6, opacity: '.9' }, inner);
    d.fxBursts.appendChild(g);
    after(1300, () => g.remove());
  }

  function enterFinalCountdown() {
    if (S.step !== 4) return;
    S.action = null; hideHint();
    S.counting = true; S.tLeft = 10; setClock('10', true);
    setInstr('火腿肠', '满分入水！', '裁判在流口水…');
    d.cup.classList.add('impatient');
    Snd.pop(); Snd.whoosh(); Snd.setDuck(1);
    d.person.classList.add('show'); setMood('wait');
    setArm(ARM.idle.hx, ARM.idle.hy, ARM.idle.ang);
    const from = S.spo, to = spoonInHand(ARM.idle);
    tween({ dur: 680, ease: Ease.outBack, update(t, elapsed) {
      const u = Ease.inOutQuad(elapsed);
      setSpoonPose(lerp(from.x, to.x, u), lerp(from.y, to.y, u) - 104 * Math.sin(Math.PI * u),
        lerp(from.rot, to.rot, u), lerp(from.sc, to.sc, u));
      d.person.setAttribute('transform', `translate(800 ${(560 + lerp(290, 0, t)).toFixed(1)})`);
    }, done() {
      d.person.setAttribute('transform', 'translate(800 560)');
      d.spoonFree.classList.remove('show');
      d.armGroup.classList.add('show');
    } });
    for (let k = 1; k <= 10; k++) after(k * 410, () => onCountTick(10 - k));
  }

  function onCountTick(rem) {
    if (!S.counting) return;
    S.tLeft = rem;
    setClock(String(rem), true);
    if (rem > 0) Snd.tick(rem <= 3);
    if (rem === 7) {
      showBubble(d.bubbleGrowl, 1900); Snd.growl();
      d.person.classList.remove('tummy');
      requestAnimationFrame(() => d.person.classList.add('tummy'));
      after(650, () => d.person.classList.remove('tummy'));
    } else if (rem === 6) {
      setMood('hungry'); d.person.classList.add('lean'); Snd.pop();
    } else if (rem === 4) {
      drumSpoon();
    } else if (rem === 3) {
      showBubble(d.bubbleSniff, 1800); Snd.pop();
      d.armGroup.classList.add('eager');
    } else if (rem === 1) {
      setInstr('裁判', '预备——');
    } else if (rem === 0) {
      finale();
    }
  }
  function drumSpoon() {
    const tap = i => {
      if (!S.counting) return;
      tweenArm(ARM.idle, ARM.tap, 90, Ease.outQuad, () => {
        Snd.tick(false);
        burst('哒!', 365 + i * 61, 410 - i * 19, '#FFD23F', { size: 30 + i * 4, rot: i % 2 ? 8 : -8 });
        tweenArm(ARM.tap, ARM.idle, 110, Ease.outQuad, () => { if (i < 2) after(60, () => tap(i + 1)); });
      });
    };
    tap(0);
  }

  function positionCup(pull) {
    S.pull = pull;
    const baseX = (SERVE.x - PT.cupTop.x) * pull, baseY = SERVE.dy * pull;
    const { ty } = S.drink;
    const move = `translate(${baseX} ${baseY + ty})`;
    d.cup.setAttribute('transform', move);
    d.plumeSteam.setAttribute('transform', move);
    d.cupShadow.setAttribute('transform', `translate(${baseX} ${baseY})`);
    d.cupShadow.setAttribute('opacity', clamp(.15 * (1 + ty / 150), .04, .15).toFixed(3));
  }

  // Positive depth shows the soup; past edge-on we see only the near lip and the foot.
  const rimDepth = tip => 36 - 54 * tip;
  function setCupDrink(lift, tip) {
    S.drink.lift = lift; S.drink.tip = tip;
    if (S.drink.grip) d.person.setAttribute('transform', `translate(${SERVE.x} ${560 - 20 * tip * tip})`);
    const depth = rimDepth(tip), underside = Math.max(0, -depth);
    const round = Math.max(0, depth) / 36;
    // A single rounded stroke replaces the ellipse as its two edges meet.
    const crest = `Q560 ${486 - 2 * underside}`;
    const rim = depth > 2 ? `A126 ${depth} 0 0 1 686 486 A126 ${depth} 0 0 1 434 486Z` : `${crest} 686 486`;
    d.rimProfile.setAttribute('d', `M434 486 ${rim}`);
    const pivot = scale => `translate(0 486) scale(1 ${scale}) translate(0 -486)`;
    d.cupOpening.setAttribute('transform', pivot(round));
    d.rimShine.setAttribute('transform', pivot(Math.abs(depth) / 36));

    // Keep the walls tall and let the base come forward a little as the wrists turn.
    const y = 640 - 8 * tip * tip, r = 92 + 6 * tip;
    const left = 560 - r, right = 560 + r;
    const bottom = `C${left + 4} ${y + 16 * round} 492 ${y + 22 * round} 560 ${y + 22 * round}
      S${right - 4} ${y + 16 * round} ${right} ${y}`;
    d.cupWall.setAttribute('d', `M434 486 L${left} ${y} ${bottom} L686 486 ${crest} 434 486Z`);
    d.cupBase.setAttribute('visibility', underside ? 'visible' : 'hidden');
    if (underside) {
      d.cupBase.setAttribute('transform', `translate(560 ${y})`);
      d.cupFoot.setAttribute('rx', r);
      d.cupFoot.setAttribute('ry', underside);
      d.footInset.setAttribute('transform', `scale(${r / 98} ${underside / 18})`);
    }

    // Bend the band around the cup, but slide its artwork without squashing the face.
    const top = 539 - 19 * tip, curve = depth / 36;
    d.cupBand.setAttribute('d', `M420 ${top} Q560 ${top + 27 * curve} 700 ${top}
      v62 Q560 ${top + 62 + 29 * curve} 420 ${top + 62}Z`);
    d.cupPrint.setAttribute('transform', `translate(0 ${-40 * tip})`);
    d.cupStars.setAttribute('transform', `translate(0 ${-31 * tip})`);
  }

  function bringCupOver(done) {
    const from = S.arm;
    tween({ dur: 450, ease: Ease.inOutQuad, update(t) {
      S.reach = t;
      d.person.setAttribute('transform', `translate(${lerp(800, SERVE.x, t)} 560)`);
      d.palmShadow.setAttribute('opacity', .25 * (1 - t));
      setArm(lerp(from.hx, ARM.reach.hx, t), lerp(from.hy, ARM.reach.hy, t), lerp(from.ang, ARM.reach.ang, t));
    }, done() {
      Snd.whoosh();
      tween({ dur: 530, ease: Ease.inOutQuad, update(t) {
        positionCup(t);
        // Swing wide while turning the spoon so it clears the eyes.
        setArm(lerp(ARM.reach.hx, ARM.ready.hx, t) - 37 * Math.sin(Math.PI * t),
          lerp(ARM.reach.hy, ARM.ready.hy, t), lerp(ARM.reach.ang, ARM.ready.ang, t));
      }, done() {
        Snd.thud(); done();
      } });
    } });
  }

  function finale() {
    if (S.finale) return;
    S.finale = true; S.counting = false; S.action = null; hideHint();
    S.step = 5; updateStrip(5);
    d.sunburst.classList.add('show');
    cancelTag('arm'); cancelTag('shake');
    d.armGroup.classList.remove('eager');
    d.person.classList.remove('lean', 'tummy');
    d.bubbleGrowl.classList.remove('show'); d.bubbleSniff.classList.remove('show');
    setInstr('裁判', '开吃！', '勺子选手率先出发！'); Snd.setDuck(.45);

    /* 1) the alarm goes berserk */
    d.clock.classList.add('ring'); Snd.alarm();
    burst('叮铃铃铃!', 1000, 318, '#FFD23F', { size: 62, rot: -5 });
    after(2450, () => { d.clock.classList.remove('ring'); Snd.setDuck(1); });

    /* 2) the open bowl steams up, the bean person lights up */
    d.cup.classList.remove('impatient');
    d.plumeSteam.classList.add('go');
    setMood('yum'); Snd.ding(); shake(4);
    spawnDrops(560, 496, 10);

    /* 3) eat twice (noodles + sausage each round), then drink soup, then sigh! */
    bringCupOver(() => runEatRound(1));
  }

  function runEatRound(round) {
    if (S.step !== 5) return;
    S.eatRound = round;
    if (round === 2) setInstr('面条', '等等我！', '我还挂在勺子上！');
    const targetNoodle = round === 1 ? 0.52 : 0.22;
    const startNoodle = S.noodleLevel;
    tweenArm(S.arm, ARM.scoop, 350, Ease.inOutCubic, () => {
      const scoop = ARM.scoop;
      const dip = { hx: scoop.hx + 6, hy: scoop.hy + 7, ang: scoop.ang + 4 };
      tweenArm(scoop, dip, 100, Ease.outQuad, () => {
        Snd.pop();
        const lift = ARM.lift;
        tweenArm(dip, lift, 150, Ease.outQuad, () => {
          Snd.slurp();
          burst(round === 1 ? '吸溜~!' : '嗦嗦嗦!', 418, 318, '#FFD23F', { size: round === 1 ? 68 : 62, rot: round === 1 ? -7 : 6 });
          d.slurpNoodles.setAttribute('opacity', 1);
          S.slurp = { on: true, retract: false, retractFrom: 0 };
          // Noodles visibly go down while slurping; soup level stays unchanged!
          tween({ tag: 'noodleEat', dur: 600, ease: Ease.inOutQuad, update(t) {
            S.noodleLevel = lerp(startNoodle, targetNoodle, t);
            updateNoodles();
          } });
          tweenArm(lift, ARM.mouth, 600, Ease.inOutQuad, () => {
            S.slurp.retract = true; S.slurp.retractFrom = performance.now();
            after(280, () => {
              S.slurp.on = false; d.slurpNoodles.setAttribute('opacity', 0);
              spawnStars(SERVE.x - 40, 332, 3);
              after(160, () => sausageBeat(round));
            });
          });
        });
      });
    });
  }

  function sausageBeat(round) {
    if (S.step !== 5) return;
    const beforeStage = round - 1; // 0 in round 1, 1 in round 2
    const afterStage = round;      // 1 in round 1, 2 in round 2
    tweenArm(S.arm, ARM.sausage, 430, Ease.inOutQuad, () => {
      const scoop = ARM.sausage;
      const dip = { hx: scoop.hx + 6, hy: scoop.hy + 8, ang: scoop.ang + 4 };
      tweenArm(scoop, dip, 110, Ease.outQuad, () => {
        /* fish the sausage out of the soup */
        d.sausageInBowl.setAttribute('opacity', 0);
        setSausageHeldStage(beforeStage);
        d.sausageHeld.classList.add('show');
        S.heldOn = true; S.heldK = 0; S.heldRot = -24;
        Snd.pop();
        const lift = { hx: 590, hy: 425, ang: 381 };
        tweenArm(dip, lift, 160, Ease.outQuad, () => {
          Snd.whoosh();
          const fromArm = { hx: S.arm.hx, hy: S.arm.hy, ang: S.arm.ang };
          tween({ tag: 'arm', dur: 560, ease: Ease.inOutQuad, update(t) {
            setArm(lerp(fromArm.hx, ARM.mouth.hx, t), lerp(fromArm.hy, ARM.mouth.hy, t), lerp(fromArm.ang, ARM.mouth.ang, t));
            S.heldK = t; S.heldRot = lerp(-24, 12, t);
          }, done() {
            /* crunch! sausage visibly shrinks */
            Snd.crunch(); shake(5);
            setSausageHeldStage(afterStage);
            burst(round === 1 ? '咔滋!' : '啊呜!', 454, 318, '#FFD23F', { size: round === 1 ? 66 : 56, rot: round === 1 ? -7 : 5 });
            spawnBits(SERVE.x, 392, 6, ['#FFC6AC', '#F9967F', '#FFE27A'], .55);
            after(240, () => {
              /* lower the smaller sausage back into the soup */
              const backFrom = { hx: S.arm.hx, hy: S.arm.hy, ang: S.arm.ang };
              tween({ tag: 'arm', dur: 360, ease: Ease.inOutQuad, update(t) {
                setArm(lerp(backFrom.hx, ARM.sausage.hx, t), lerp(backFrom.hy, ARM.sausage.hy, t), lerp(backFrom.ang, ARM.sausage.ang, t));
                S.heldK = lerp(1, 0, t); S.heldRot = lerp(12, -18, t);
              }, done() {
                S.heldOn = false;
                d.sausageHeld.classList.remove('show');
                setSausageBowlStage(afterStage);
                d.sausageInBowl.setAttribute('opacity', 1);
                Snd.plop();
                spawnDrops(SERVE.x + 12, 520, 5);
                if (round === 1) {
                  after(220, () => runEatRound(2));
                } else {
                  after(260, putDownSpoonAndDrink);
                }
              } });
            });
          } });
        });
      });
    });
  }

  function putDownSpoonAndDrink() {
    if (S.step !== 5) return;
    setInstr('勺子', '我下班啦！');
    tweenArm(S.arm, ARM.putSpoon, 480, Ease.inOutCubic, () => {
      // Release the spoon onto the counter
      const sp = spoonInHand(S.arm);
      setSpoonPose(sp.x, sp.y, sp.rot, sp.sc);
      $('fg').insertBefore(d.spoonFree, d.armGroup);
      d.spoonFree.classList.add('show');
      d.armGroup.classList.add('no-spoon');
      Snd.clink();
      burst('叮!', sp.x, sp.y - 54, '#FFD23F', { size: 42, rot: -8 });
      after(180, () => {
        // Right hand swings up to grip the left side of the cup
        tweenArm(S.arm, ARM.cupGrip, 360, Ease.outCubic, () => {
          S.drink.grip = true;
          drinkSoup();
        });
      });
    });
  }

  function drinkSoup() {
    if (S.step !== 5) return;
    setInstr('汤', '说好一口闷', '，怎么分三口？');
    setMood('drink');
    d.person.classList.add('drink-tilt');
    Snd.whoosh();
    // Both sleeves now pass behind the cup, with just the hands over the rim.
    $('supportArm').appendChild($('spoonSleeve'));
    tween({ tag: 'drink', dur: 600, ease: Ease.inOutCubic, update(t) {
      setCupDrink(t, .25 * t);
    }, done() {
      const gulps = [
        { targetFill: .70, text: '咕咚!', bx: 466, by: 340, tip: .5 },
        { targetFill: .42, text: '咕咚!', bx: 894, by: 328, tip: .83 },
        { targetFill: .15, text: '咕咚~!', bx: 456, by: 314, tip: 1 }
      ];
      const doGulp = i => {
        if (S.step !== 5) return;
        const g = gulps[i];
        const f0 = S.fill, tip = S.drink.tip;
        Snd.gulp();
        burst(g.text, g.bx, g.by, '#8AD6F8', { size: 52, rot: i % 2 ? 7 : -7 });
        if (i === 2) d.plumeSteam.classList.remove('go');
        tween({ tag: 'drink', dur: 380, ease: Ease.inOutQuad, update(t) {
          setCupDrink(1, lerp(tip, g.tip, t));
          S.fill = lerp(f0, g.targetFill, t);
          updateWater();
        }, done() {
          if (i + 1 < gulps.length) after(80, () => doGulp(i + 1));
          else after(120, putDownCupAndSigh);
        } });
      };
      doGulp(0);
    } });
  }

  function putDownCupAndSigh() {
    if (S.step !== 5) return;
    d.person.classList.remove('drink-tilt');
    tween({ tag: 'drink', dur: 560, ease: Ease.inOutCubic, update(t) {
      setCupDrink(1 - t, (1 - t) ** 2);
    }, done() {
      Snd.thud(); shake(4);
      burst('咚!', SERVE.x, 476, '#FFD23F', { size: 48, rot: -5 });
      after(260, sighFinale);
    } });
  }

  function sighFinale() {
    if (S.step !== 5) return;
    setInstr('肚子', '饱了饱了！', '一根面都塞不下了！');
    setMood('sigh');
    d.person.classList.add('sigh-tilt');
    d.mouthBreath.classList.add('go');
    Snd.sigh();
    burst('啊——!', 432, 334, '#FFD23F', { size: 70, rot: -7 });
    after(900, () => {
      if (S.step !== 5) return;
      Snd.yum();
      burst('嗝~!', 458, 306, '#FFD23F', { size: 68, rot: -7 });
      spawnHearts(880, 430, 5); spawnStars(862, 330, 6);
      d.person.classList.add('wiggle');
      after(2000, () => d.person.classList.remove('wiggle'));
    });
    after(2100, () => {
      if (S.step !== 5) return;
      d.mouthBreath.classList.remove('go');
      d.person.classList.remove('sigh-tilt');
      setMood('happy');
      showReplay();
    });
  }

  function updateSlurp(now) {
    const sl = S.slurp;
    if (!sl || !sl.on) return;
    const bowl = spoonInHand(S.arm).bowl;
    let u = 0;
    if (sl.retract) u = clamp((now - sl.retractFrom) / 280, 0, 1);
    const A = { x: lerp(SERVE.x - 24, bowl.x, u), y: lerp(496 + SERVE.dy, bowl.y, u) };
    const B = bowl;
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const tt = now / 1000;
    for (let i = 0; i < 3; i++) {
      const wob = Math.sin(tt * 15 + i * 2.1) * 13 * (1 - u * .5);
      const base = (i - 1) * 17;
      const o1 = base + wob, o2 = base - wob;
      const ax = A.x + (i - 1) * 7, ay = A.y + (i - 1) * 2;
      const c1x = lerp(ax, B.x, .32) + nx * o1, c1y = lerp(ay, B.y, .32) + ny * o1 + 10;
      const c2x = lerp(ax, B.x, .66) + nx * o2, c2y = lerp(ay, B.y, .66) + ny * o2 - 8;
      const path = `M${ax.toFixed(1)} ${ay.toFixed(1)} C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`;
      d['sn' + (i + 1)].setAttribute('d', path);
      d['sn' + (i + 1) + 'i'].setAttribute('d', path);
    }
  }

  function showReplay() {
    if (S.finished) return;
    S.finished = true; S.action = null;
    instr.classList.add('off');
    replayPanel.classList.add('show');
    Snd.pop();
  }

  /* ============================================================
     POINTER INPUT
     ============================================================ */
  function toStage(e) {
    const r = game.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (S.screen !== 'play' || drag || !S.action || e.isPrimary === false) return;
    const p = lastP = toStage(e);
    e.preventDefault();
    if (!hitActive(p)) return nudgeCurrent(p);
    game.classList.remove('can-grab');
    if (S.action === 'pressAlarm') return startTimelapse();
    if (e.isTrusted) game.setPointerCapture?.(e.pointerId);
    hideHint(); grabCursor(true);
    const origins = { spoonOut: PT.spoonCup, sachetOut: PT.sachetCup, pourPowder: S.sp,
      pourWater: S.kettle, takeSausage: S.sg, peelCasing: S.sg, dropSausage: S.sg };
    const from = origins[S.action] || p;
    drag = { id: e.pointerId, type: S.action, start: p, lastX: p.x, moved: 0,
      from: { ...from }, off: { x: from.x - p.x, y: from.y - p.y } };
    if (S.action === 'spoonOut' || S.action === 'sachetOut') {
      // Swap only the picked item for its unclipped, draggable counterpart.
      const spoon = S.action === 'spoonOut';
      (spoon ? d.spoonCup : d.sachetCup).setAttribute('visibility', 'hidden');
      const item = spoon ? d.spoonFree : d.sachetFree;
      $('fg').insertBefore(item, $('fxLayer')); // Keep dragged items above the kettle.
      item.classList.add('show');
      (spoon ? setSpoonPose : setSachetPose)(from.x, from.y, from.rot, from.sc);
      Snd.pop();
    } else if (['tearLid', 'tearOff', 'closeLid', 'pourWater'].includes(S.action)) Snd.creak();
    else Snd.crinkle();
  }

  function onMove(e) {
    if (S.screen !== 'play' || (drag && drag.id !== e.pointerId)) return;
    const p = lastP = toStage(e);
    const gaze = Math.atan2(p.y - S.kettle.y + 91, p.x - S.kettle.x);
    d.pupils.setAttribute('transform', `translate(${5 * Math.cos(gaze)} ${8 * Math.sin(gaze)})`);
    const dr = drag;
    if (!dr) {
      if (S.action) game.classList.toggle('can-grab', hitActive(p));
      return;
    }
    const delta = dist(p, dr.start);
    dr.moved = Math.max(dr.moved, delta);
    const x = clamp(p.x + dr.off.x, 90, W - 90), y = clamp(p.y + dr.off.y, 110, H - 42);
    const k = clamp(delta / 145, 0, 1);
    if (['tearLid', 'closeLid', 'tearOff'].includes(dr.type)) {
      const prog = clamp(delta / 92, 0, 1);
      S.flap.sx = (dr.type === 'closeLid' ? -1 : 1) * (2 * prog - 1);
      S.flap.sy = 1 + .24 * Math.sin(Math.PI * prog);
      applyFlap();
      if (prog > .06 && Math.abs(p.x - dr.lastX) > 26) {
        dr.lastX = p.x; Snd.creak();
        const tw = tabWorld(); spawnBits(tw.x, tw.y - 6, 1, ['#E6EBF2', '#FFF3D9'], .5);
      }
    } else if (dr.type === 'spoonOut') {
      setSpoonPose(x, y, lerp(dr.from.rot, -6, k), dr.from.sc);
    } else if (dr.type === 'sachetOut' || dr.type === 'pourPowder') {
      setSachetPose(x, y, lerp(dr.from.rot, dr.type === 'sachetOut' ? -8 : 48, k), lerp(dr.from.sc, 1.16, k));
    } else if (dr.type === 'tearSachet') {
      const t = Math.min(1, delta / 48);
      d.sachetStrip.style.transform = `translate(${25*t}px,${-12*t}px) rotate(${18*t}deg)`;
    } else if (dr.type === 'pourWater') {
      S.kettle = { x, y, ang: 12 * k }; setKettle();
    } else if (dr.type === 'peelCasing') {
      setSausagePose(S.sg.x, S.sg.y, -14 + k * 12, 1.36 + .1 * k);
    } else {
      setSausagePose(x, y, lerp(dr.from.rot, -10, k), lerp(dr.from.sc, 1.25, k));
    }
    // Snap as soon as the item reaches the cup; no need to keep holding.
    if (dr.moved > 20 && nearCup(dr.type, p)) finishGesture(dr);
  }
  function nearCup(type, p) {
    if (type === 'pourWater') return dist(p, PT.cupTop) < 205 || dist(kettleTip(S.kettle.x, S.kettle.y, S.kettle.ang), PT.cupTop) < 106;
    if (type === 'pourPowder' || type === 'dropSausage') {
      return Math.min(dist(p, PT.cupTop), dist(type === 'pourPowder' ? S.sp : S.sg, PT.cupTop)) < 137;
    }
    return false;
  }
  function onUp(e) {
    if (!drag || (e && drag.id !== e.pointerId)) return;
    if (!e || e.type === 'pointercancel') return cancelGesture(drag);
    onMove(e); // A quick flick may have no intermediate pointermove.
    if (drag) finishGesture(drag);
  }
  function cancelGesture(dr) {
    drag = null; grabCursor(false);
    const { x, y, rot, sc } = dr.from;
    switch (dr.type) {
      case 'spoonOut': case 'sachetOut': {
        const spoon = dr.type === 'spoonOut';
        (spoon ? d.spoonFree : d.sachetFree).classList.remove('show');
        (spoon ? d.spoonCup : d.sachetCup).removeAttribute('visibility');
        break;
      }
      case 'tearSachet': cancelTearS(); break;
      case 'pourPowder': setSachetPose(x, y, rot, sc); break;
      case 'pourWater': S.kettle = dr.from; setKettle(); break;
      case 'takeSausage': case 'dropSausage': case 'peelCasing': setSausagePose(x, y, rot, sc); break;
      default: S.flap.sx = dr.type === 'closeLid' ? 1 : -1; S.flap.sy = 1; applyFlap();
    }
    showHintFor(dr.type);
  }
  function finishGesture(dr) {
    const commit = dr.moved <= 32 || nearCup(dr.type, lastP);
    drag = null; grabCursor(false); setAction(null);
    switch (dr.type) {
      case 'tearLid': return openLid();
      case 'spoonOut': return dropSpoon();
      case 'sachetOut': return dropSachet();
      case 'tearSachet': return tearSachetNow();
      case 'pourPowder': return commit ? startPowderPour() : dropSachet();
      case 'pourWater': return commit ? startPourWater() : returnKettleHome(320);
      case 'closeLid': return snapFlap(-1, closeLidDone);
      case 'tearOff': return ripLidOff();
      case 'takeSausage': return liftSausage();
      case 'peelCasing': return peelCasingNow();
      case 'dropSausage': return commit ? startSausagePlop() : liftSausage();
    }
  }

  /* ============================================================
     RESET / START / BOOT
     ============================================================ */
  function resetScene() {
    gen++;
    timeouts.forEach(clearTimeout); timeouts = [];
    tweens = [];
    parts.forEach(p => { try { p.el.remove(); } catch (err) {} }); parts = [];
    d.fxBursts.innerHTML = '';
    Snd.stopLoops(); Snd.setDuck(1);
    S = freshState();
    drag = null; instrText = ''; lastP = { x: 0, y: 0 };
    game.classList.remove('can-grab', 'grabbing');
    scene.style.transform = '';
    replayPanel.classList.remove('show'); instr.classList.remove('off', 'pop');
    // cup
    setCupDrink(0, 0);
    positionCup(0);
    d.cup.classList.remove('simmering', 'impatient');
    d.sunburst.classList.remove('show');
    d.cupItems.classList.remove('show');
    for (const id of ['spoonCup', 'sachetCup']) {
      const { x, y, rot, sc } = PT[id];
      d[id].setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
      d[id].removeAttribute('visibility');
    }
    d.spoonFree.classList.remove('show');
    d.sachetFree.classList.remove('show', 'torn', 'empty');
    d.sachetStrip.style.cssText = ''; d.sachetStrip.removeAttribute('transform');
    setSachetPose(PT.sachetPrep.x, PT.sachetPrep.y, PT.sachetPrep.rot, PT.sachetPrep.sc);
    setSpoonPose(PT.spoonRest.x, PT.spoonRest.y, PT.spoonRest.rot, PT.spoonRest.sc);
    applyFlap(); applyLidRight();
    d.tearLine.classList.remove('show');
    d.powderPile.setAttribute('opacity', 0);
    updateWater();
    // sausage & casing litter
    d.sausage.classList.remove('peeled', 'wig'); d.sausage.style.opacity = '';
    d.sausageHeld.classList.remove('show', 'bitten', 'stub'); d.sausageHeld.setAttribute('transform', 'translate(0 0)');
    setSausageBowlStage(0);
    d.sausageInBowl.setAttribute('transform', 'translate(0 0)');
    d.sausageInBowl.setAttribute('opacity', 0);
    d.casingLitter.classList.remove('show');
    setSausagePose(SA.home.x, SA.home.y, SA.home.rot, SA.home.sc);
    setLitterPose(SA.litter.x, SA.litter.y, SA.litter.rot, SA.litter.sc);
    // kettle
    S.kettle = { x: K.home.x, y: K.home.y, ang: 0 };
    d.pupils.setAttribute('transform', 'translate(5 -2)');
    setKettle();
    // clock
    d.clock.classList.remove('ticking', 'ring');
    setClock('3:00', false);
    d.clockDigits.classList.remove('pop');
    // person & arm
    d.person.classList.remove('show', 'lean', 'drink-tilt', 'sigh-tilt', 'tummy', 'wiggle', 'mood-wait', 'mood-hungry', 'mood-yum', 'mood-drink', 'mood-sigh', 'mood-happy');
    d.cup.classList.remove('wig'); d.kettle.classList.remove('wig'); d.clock.classList.remove('wig'); d.sachetFree.classList.remove('wig');
    d.person.setAttribute('transform', 'translate(800 860)');
    $('armShake').prepend($('spoonSleeve'));
    d.leftSleeve.removeAttribute('d');
    d.palmShadow.setAttribute('opacity', .25);
    d.armGroup.classList.remove('show', 'eager', 'no-spoon');
    setArm(ARM.idle.hx, ARM.idle.hy, ARM.idle.ang);
    d.slurpNoodles.setAttribute('opacity', 0);
    d.plumeSteam.classList.remove('go');
    d.mouthBreath.classList.remove('go');
    d.bubbleGrowl.classList.remove('show'); d.bubbleSniff.classList.remove('show');
    hideHint();
  }

  function startGame() {
    resetScene();
    S.screen = 'play';
    instr.classList.remove('off');
    enterStep2();
  }

  function beginGame() {
    if (S.screen === 'play') return;
    Snd.init(); Snd.jingleStart();
    titleCard.classList.add('gone');
    titleCard.inert = true;
    game.classList.remove('intro');
    startGame();
  }

  function buildSunburst() {
    const cx = 560, cy = 430, n = 18;
    let html = '';
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.5) / n) * Math.PI * 2;
      const rIn = 155, rOut = 470 + (i % 2) * 46;
      const x0 = cx + Math.cos(a0) * rIn, y0 = cy + Math.sin(a0) * rIn;
      const x1 = cx + Math.cos(a0) * rOut, y1 = cy + Math.sin(a0) * rOut;
      const x2 = cx + Math.cos(a1) * rOut, y2 = cy + Math.sin(a1) * rOut;
      const x3 = cx + Math.cos(a1) * rIn, y3 = cy + Math.sin(a1) * rIn;
      html += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} Z" fill="#FFE5A9" opacity="${i % 2 ? .5 : .8}"/>`;
    }
    d.sunburst.innerHTML = html;
  }

  function fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  /* ---------- main loop ---------- */
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
    stepTweens(now);
    stepParts(now);
    if (S.pouring) updatePouring(dt);
    if (S.slurp && S.slurp.on) updateSlurp(now);
    if (S.heldOn) syncHeld();
    if (d.armGroup.classList.contains('show')) syncSleeves();
    requestAnimationFrame(frame);
  }

  /* ---------- wire up ---------- */
  buildSunburst();
  d.person.before(d.plumeSteam); // Keep drifting steam behind the guest's face.
  resetScene();
  fit();
  window.addEventListener('resize', fit);
  requestAnimationFrame(frame);

  startBtn.addEventListener('click', beginGame);
  againBtn.addEventListener('click', () => { Snd.init(); Snd.pop(); replayPanel.classList.remove('show'); startGame(); });
  muteBtn.addEventListener('click', e => {
    e.stopPropagation();
    Snd.init(); Snd.setMuted(!Snd.muted); syncMute();
  });
  function syncMute() {
    muteBtn.classList.toggle('muted', Snd.muted);
    muteBtn.setAttribute('aria-pressed', Snd.muted ? 'false' : 'true');
  }
  syncMute();

  game.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('blur', () => onUp());
  window.addEventListener('contextmenu', e => { if (S.screen === 'play') e.preventDefault(); });

  /* debug hook (harmless, used for automated checks) */
  window.__slurp = { get S() { return S; }, get drag() { return drag; }, PT, K, ARM };
})();
