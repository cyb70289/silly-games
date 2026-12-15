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
  ['cup', 'cupItems', 'lidRight', 'lidFlap', 'tearLine', 'powderPile', 'waterRect', 'waterTop', 'waterHi',
    'noodlesInCup', 'kettle', 'kettleTilt', 'kettleShadow', 'stream', 'clock', 'clockDigits',
    'spoonFree', 'sachetFree', 'sachetStrip', 'person', 'armGroup', 'armInk', 'armFill', 'spoonEat', 'hand',
    'slurpNoodles', 'sn1i', 'sn2i', 'sn3i', 'sn1', 'sn2', 'sn3', 'bubbleGrowl', 'bubbleSniff',
    'hint', 'fxBursts', 'plumeSteam', 'sunburst', 'spoonCup',
    'sausage', 'casingLitter', 'sausageInBowl', 'sausageHeld'
  ].forEach(id => { d[id] = $(id); });

  /* ---------- geometry ---------- */
  const K = {
    home: { x: 212, y: 650 }, pivot: { x: -90, y: -120 }, tip: { x: 164, y: -158 },
    pour: { x: 418, y: 386 }, pourAng: 55
  };
  const PT = {
    tabLocal: { x: 601, y: 522 },
    spoonCup: { x: 470, y: 452 }, sachetCup: { x: 548, y: 440 },
    spoonRest: { x: 296, y: 668, rot: -6, sc: .95 },
    sachetPrep: { x: 735, y: 624, rot: -8, sc: .9 },
    sachetRest: { x: 876, y: 624, rot: 5, sc: .88 },
    sachetPour: { x: 609, y: 427, rot: 150, sc: .92 },
    cupTop: { x: 560, y: 478 }, clock: { x: 1002, y: 502 },
    shoulder: { x: 744, y: 468 }
  };
  const SA = {
    home: { x: 760, y: 680, rot: -4, sc: .92 },
    litter: { x: 856, y: 684, rot: -12, sc: .88 },
    heldScale: .82
  };
  const ARM = {
    idle: { hx: 722, hy: 432, ang: 170 },
    scoop: { hx: 681, hy: 441, ang: 150 },
    mouth: { hx: 698, hy: 462, ang: -38 },
    rest: { hx: 676, hy: 512, ang: -6 }
  };
  const TEXT = {
    tearLid: '撕开一半的盖子',
    spoonOut: '把勺子拿出来，放到桌上',
    sachetOut: '拿出调料包',
    tearSachet: '撕开调料包',
    pourPowder: '把调料倒进杯子里',
    sachetDrop: '把空袋子放到桌上',
    pourWater: '把开水倒进杯子里',
    closeLid: '把盖子合上',
    pressAlarm: '按下闹钟，等 3 分钟',
    tearOff: '撕掉盖子',
    takeSausage: '拿起火腿肠',
    peelCasing: '撕掉火腿肠的外皮',
    dropSausage: '把火腿肠放进碗里'
  };
  const STEP_NAMES = ['', '准备中', '开吃前准备', '泡它！', '开盖加肠！', '开吃！'];
  const NUDGE = {
    tearLid: '先撕开一半的盖子！', spoonOut: '嘿，先拿勺子！', sachetOut: '还有调料包没拿！',
    tearSachet: '先把调料包撕开！', pourPowder: '把调料倒进杯子里！', sachetDrop: '把空袋子放到桌上！',
    pourWater: '先倒开水！', closeLid: '先把盖子合上！', pressAlarm: '最后按下闹钟！',
    tearOff: '先把盖子撕掉！', takeSausage: '拿起那根火腿肠！', peelCasing: '把火腿肠的外皮撕掉！', dropSausage: '把火腿肠放进碗里！'
  };

  /* ---------- state ---------- */
  function freshState() {
    return {
      screen: 'title', step: 0, stepAt: 0, action: null, actionAt: 0, hintedOnce: false,
      lidOpen: false, lidClosed: false, spoonOut: false, sachetOut: false, torn: false, empty: false,
      powder: 0, powderIn: false, powderPouring: false, holding: false,
      fill: 0, pouring: false, kettleBusy: false, kettle: { x: K.home.x, y: K.home.y, ang: 0 },
      flap: { sx: -1, sy: 1, fx: 0, fy: 0, fr: 0 }, lid2: { sx: 1, sy: 1, fx: 0, fy: 0, fr: 0 },
      sg: { x: SA.home.x, y: SA.home.y, rot: SA.home.rot, sc: SA.home.sc },
      litter: { x: SA.litter.x, y: SA.litter.y, rot: SA.litter.rot, sc: SA.litter.sc },
      casingOff: false, sausageIn: false, plopping: false, lidGone: false,
      heldOn: false, heldK: 0, heldRot: 0,
      sp: { x: PT.sachetPrep.x, y: PT.sachetPrep.y, rot: PT.sachetPrep.rot, sc: PT.sachetPrep.sc },
      spo: { x: PT.spoonRest.x, y: PT.spoonRest.y, rot: PT.spoonRest.rot, sc: PT.spoonRest.sc },
      arm: { hx: ARM.idle.hx, hy: ARM.idle.hy, ang: ARM.idle.ang },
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
    const t = svg('text', {
      'text-anchor': 'middle', 'font-size': size, 'font-weight': 900, 'letter-spacing': 2,
      fill: color, stroke: INK, 'stroke-width': Math.max(8, size * .22), 'stroke-linejoin': 'round',
      'paint-order': 'stroke fill'
    }, inner);
    t.textContent = text;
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
  function setInstr(t, pop) {
    instr.classList.remove('off');
    if (instrText === t) return;
    instrText = t; instr.textContent = t;
    if (pop !== false) {
      instr.classList.remove('pop'); void instr.offsetWidth; instr.classList.add('pop');
    }
  }
  function updateStrip(n) {
    stepStrip.innerHTML = `第 <b>${n}</b> 步 / 共 5 步 · ${STEP_NAMES[n]}`;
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
    d.person.classList.remove('mood-wait', 'mood-hungry', 'mood-yum', 'mood-happy');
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
      case 'spoonOut': return { x: 470, y: 452 };
      case 'sachetOut': return { x: 548, y: 440 };
      case 'tearSachet': return poseWorld(S.sp, 36, 0);
      case 'pourPowder': return { x: 560, y: 470 };
      case 'sachetDrop': return { x: S.sp.x, y: S.sp.y };
      case 'pourWater': return { x: S.kettle.x + 20, y: S.kettle.y - 100 };
      case 'closeLid': return tabWorld();
      case 'pressAlarm': return { x: PT.clock.x, y: PT.clock.y };
      case 'tearOff': return tabWorld();
      case 'takeSausage': case 'peelCasing': return { x: S.sg.x, y: S.sg.y - 10 };
      case 'dropSausage': return { x: 560, y: 468 };
    }
    return null;
  }
  function showHintFor(a) {
    const pos = hintPos(a);
    if (!pos) return;
    d.hint.setAttribute('transform', `translate(${pos.x} ${pos.y})`);
    d.hint.classList.add('show');
    S.hintedOnce = true;
  }
  function hideHint() { d.hint.classList.remove('show'); }

  function wiggleTarget(a) {
    let el = null;
    if (a === 'tearLid' || a === 'spoonOut' || a === 'sachetOut' || a === 'closeLid' || a === 'tearOff') el = d.cup;
    else if (a === 'tearSachet' || a === 'pourPowder' || a === 'sachetDrop') el = d.sachetFree;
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
    if (TEXT[name]) setInstr(TEXT[name]);
    const delay = S.hintedOnce ? 4000 : 1800;
    after(delay, () => {
      if (S.action === name && !S.drag && !drag && S.screen === 'play') showHintFor(name);
    });
  }
  function hitActive(p) {
    switch (S.action) {
      case 'tearLid': case 'closeLid': return flapAnyHit(p);
      case 'spoonOut': return dist(p, PT.spoonCup) < 130;
      case 'sachetOut': return dist(p, PT.sachetCup) < 125;
      case 'tearSachet': return dist(p, poseWorld(S.sp, 36, 0)) < 120;
      case 'pourPowder': case 'sachetDrop': return dist(p, S.sp) < 145;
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
    d.lidFlap.setAttribute('transform', `translate(${f.fx} ${f.fy}) rotate(${f.fr} 622 486) translate(560 486) scale(${f.sx} ${f.sy}) translate(-560 -486)`);
  }
  function applyLidRight() {
    const l = S.lid2;
    d.lidRight.setAttribute('transform', `translate(${l.fx} ${l.fy}) rotate(${l.fr} 622 486) translate(560 486) scale(${l.sx} ${l.sy}) translate(-560 -486)`);
  }
  function updateWater() {
    const f = S.fill;
    const yw = 516 - 24 * f;
    const rw = 58 + 44 * f;
    const op = f > 0.004 ? 1 : 0;
    const soup = S.powderIn;
    d.waterRect.setAttribute('y', yw); d.waterRect.setAttribute('opacity', op);
    d.waterRect.setAttribute('fill', soup ? '#E39A45' : '#5FBFEF');
    d.waterTop.setAttribute('cy', yw); d.waterTop.setAttribute('rx', rw); d.waterTop.setAttribute('ry', rw * .26);
    d.waterTop.setAttribute('opacity', op); d.waterTop.setAttribute('fill', soup ? '#F2B86A' : '#8AD6F8');
    d.waterHi.setAttribute('cx', 538); d.waterHi.setAttribute('cy', yw + 2);
    d.waterHi.setAttribute('rx', rw * .36); d.waterHi.setAttribute('ry', rw * .08);
    d.waterHi.setAttribute('opacity', op * .75); d.waterHi.setAttribute('fill', soup ? '#FFD9A0' : '#D6F2FF');
    d.noodlesInCup.setAttribute('opacity', f >= 0.999 ? 1 : 0);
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
    const sk = clamp((yw + 6 - (tip.y - 4)) / 74, .16, 1);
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
    const a = rad(S.arm.ang), c = Math.cos(a), s = Math.sin(a);
    const bx = S.arm.hx + 119 * c, by = S.arm.hy + 119 * s;
    const cx = bx + S.heldK * 58, cy = by - 2 + S.heldK * 14;
    d.sausageHeld.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${S.heldRot.toFixed(1)}) scale(${SA.heldScale})`);
  }
  function tweenPose(from, to, dur, ease, apply, done, tag) {
    const f = { x: from.x, y: from.y, rot: from.rot, sc: from.sc };
    tween({ dur, ease, tag, update(t) { apply(lerp(f.x, to.x, t), lerp(f.y, to.y, t), lerp(f.rot, to.rot, t), lerp(f.sc, to.sc, t)); }, done });
  }
  function setArm(hx, hy, ang) {
    S.arm = { hx, hy, ang };
    const a = rad(ang), c = Math.cos(a), s = Math.sin(a);
    d.spoonEat.setAttribute('transform', `translate(${(hx + 60 * c).toFixed(1)} ${(hy + 60 * s).toFixed(1)}) rotate(${ang.toFixed(1)}) scale(.92)`);
    d.hand.setAttribute('transform', `translate(${hx.toFixed(1)} ${hy.toFixed(1)})`);
    const sx = PT.shoulder.x, sy = PT.shoulder.y;
    const dx = hx - sx, dy = hy - sy, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const bend = clamp(len * .38, 16, 62);
    const cx = (sx + hx) / 2 + nx * bend, cy = (sy + hy) / 2 + ny * bend + 5;
    const path = `M${sx} ${sy} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`;
    d.armInk.setAttribute('d', path); d.armFill.setAttribute('d', path);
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
  function enterStep1() {
    if (S.step !== 0) return;
    S.step = 1; S.stepAt = performance.now(); S.action = null;
    updateStrip(1); setInstr('看看就好，别动手~'); hideHint();
    d.kettle.classList.add('hot');
    after(650, () => Snd.tick()); after(1500, () => Snd.tick());
    after(2800, () => {
      if (S.step !== 1) return;
      burst('轮到你啦!', 600, 336, '#FFD23F', { size: 66, rot: -5 }); Snd.pop();
      after(430, () => { if (S.step === 1) enterStep2(); });
    });
  }

  function enterStep2() {
    if (S.step !== 1) return;
    S.step = 2; S.stepAt = performance.now(); S.action = null;
    d.kettle.classList.remove('hot');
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
      after(280, () => { if (S.step === 2) setAction('sachetOut'); });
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
        after(220, () => { if (S.step === 2) setAction('tearSachet'); });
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
    if (drag) drag.locked = true;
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
        if (S.holding && drag && drag.type === 'sachetPour') {
          drag.locked = false;
          drag.off = { x: S.sp.x - lastP.x, y: S.sp.y - lastP.y };
          drag.freeRot = S.sp.rot;
          if (S.step === 2) setAction('sachetDrop');
        } else {
          drag = null;
          autoDropSachet();
        }
      } });
    }, 'sachetPour');
  }
  function autoDropSachet() {
    S.action = null; hideHint();
    tweenPose(S.sp, PT.sachetRest, 360, Ease.outBack, setSachetPose, () => {
      Snd.thud();
      burst('啪嗒', 918, 584, '#FFD23F', { size: 40, rot: 6 });
      if (S.step === 2) after(260, () => enterStep3());
    }, 'sachet');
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
    Snd.pourStart(); Snd.setDuck(.65);
  }
  function finishPour() {
    S.pouring = false; S.fill = 1; S.kettleBusy = true; S.action = null; hideHint();
    drag = null; S.holding = false;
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
      S.fill = Math.min(1, S.fill + dt / 1.75);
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
    setInstr('3 分钟后…');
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
    setInstr('撕掉盖子');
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
    d.plumeSteam.classList.add('go');
    const f = S.flap, l2 = S.lid2;
    Snd.whoosh();
    tween({ dur: 700, ease: Ease.outCubic, update(t) {
      f.fx = 720 * t; f.fy = -500 * t + Math.sin(Math.PI * t) * -44; f.fr = 440 * t; applyFlap();
    } });
    tween({ dur: 760, ease: Ease.outCubic, update(t) {
      l2.fx = 660 * t; l2.fy = -480 * t + Math.sin(Math.PI * t) * -30; l2.fr = -340 * t; applyLidRight();
    } });
    after(420, () => { if (S.step === 4) setAction('takeSausage'); });
  }

  function clampCounter(x, y) {
    return { x: clamp(x, 160, 1040), y: clamp(y, 626, 686) };
  }
  function takeSausageDone() {
    S.action = null; hideHint();
    const to = clampCounter(S.sg.x, S.sg.y);
    Snd.crinkle();
    tweenPose(S.sg, { x: to.x, y: to.y, rot: -6, sc: SA.home.sc }, 240, Ease.outBack, setSausagePose, () => {
      Snd.thud();
      after(220, () => { if (S.step === 4) setAction('peelCasing'); });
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
    if (drag) drag.locked = true;
    Snd.whoosh();
    tweenPose(S.sg, { x: 588, y: 498, rot: 70, sc: .3 }, 230, Ease.inQuad, setSausagePose, () => {
      d.sausage.style.opacity = 0;
      S.sausageIn = true; S.plopping = false;
      drag = null; S.holding = false;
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
    setInstr('等 10 秒，让火腿肠热透~');
    d.cup.classList.add('impatient');
    Snd.pop(); Snd.whoosh(); Snd.setDuck(1);
    d.person.classList.add('show'); setMood('wait');
    setArm(ARM.idle.hx, ARM.idle.hy, ARM.idle.ang);
    tween({ dur: 680, ease: Ease.outBack, update(t) {
      d.person.setAttribute('transform', `translate(800 ${(560 + lerp(290, 0, t)).toFixed(1)})`);
    }, done() {
      d.person.setAttribute('transform', 'translate(800 560)');
      d.armGroup.classList.add('show');
    } });
    for (let k = 1; k <= 10; k++) after(k * 1000, () => onCountTick(10 - k));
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
      setInstr('准备开吃！');
    } else if (rem === 0) {
      finale();
    }
  }
  function drumSpoon() {
    const base = { hx: ARM.idle.hx, hy: ARM.idle.hy, ang: ARM.idle.ang };
    const down = { hx: ARM.idle.hx - 4, hy: ARM.idle.hy + 15, ang: ARM.idle.ang - 7 };
    const tap = i => {
      if (!S.counting) return;
      tweenArm(base, down, 90, Ease.outQuad, () => {
        Snd.tick(false);
        burst('哒!', 588, 418, '#FFD23F', { size: 30, rot: i % 2 ? 8 : -8 });
        tweenArm(down, base, 110, Ease.outQuad, () => { if (i < 2) after(60, () => tap(i + 1)); });
      });
    };
    tap(0);
  }

  function finale() {
    if (S.finale) return;
    S.finale = true; S.counting = false; S.action = null; hideHint();
    S.step = 5; updateStrip(5);
    cancelTag('arm'); cancelTag('shake');
    d.armGroup.classList.remove('eager');
    d.person.classList.remove('lean', 'tummy');
    d.bubbleGrowl.classList.remove('show'); d.bubbleSniff.classList.remove('show');
    setInstr('开吃！'); Snd.setDuck(.45);

    /* 1) the alarm goes berserk */
    d.clock.classList.add('ring'); Snd.alarm();
    burst('叮铃铃铃!', 1000, 318, '#FFD23F', { size: 62, rot: -5 });
    after(2450, () => { d.clock.classList.remove('ring'); Snd.setDuck(1); });

    /* 2) the open bowl steams up, the bean person lights up */
    d.cup.classList.remove('impatient');
    d.plumeSteam.classList.add('go');
    setMood('yum'); Snd.ding(); shake(4);
    spawnDrops(560, 496, 10);

    /* 3) noodle slurp, then the sausage */
    after(420, () => {
      tweenArm(S.arm, ARM.scoop, 360, Ease.inOutCubic, () => {
        const scoop = { hx: ARM.scoop.hx, hy: ARM.scoop.hy, ang: ARM.scoop.ang };
        const dip = { hx: scoop.hx + 6, hy: scoop.hy + 7, ang: scoop.ang + 4 };
        tweenArm(scoop, dip, 100, Ease.outQuad, () => {
          Snd.pop();
          const lift = { hx: scoop.hx - 6, hy: scoop.hy - 14, ang: scoop.ang - 10 };
          tweenArm(dip, lift, 150, Ease.outQuad, () => {
            Snd.slurp();
            burst('吸溜~!', 512, 318, '#FFD23F', { size: 68, rot: -7 });
            d.slurpNoodles.setAttribute('opacity', 1);
            S.slurp = { on: true, retract: false, retractFrom: 0 };
            tweenArm(lift, ARM.mouth, 540, Ease.inOutCubic, () => {
              S.slurp.retract = true; S.slurp.retractFrom = performance.now();
              after(280, () => {
                S.slurp.on = false; d.slurpNoodles.setAttribute('opacity', 0);
                spawnStars(760, 332, 3);
                after(170, sausageBeat);
              });
            });
          });
        });
      });
    });
  }

  function sausageBeat() {
    if (S.step !== 5) return;
    tweenArm(S.arm, ARM.scoop, 340, Ease.inOutCubic, () => {
      const scoop = { hx: ARM.scoop.hx, hy: ARM.scoop.hy, ang: ARM.scoop.ang };
      const dip = { hx: scoop.hx + 6, hy: scoop.hy + 8, ang: scoop.ang + 4 };
      tweenArm(scoop, dip, 110, Ease.outQuad, () => {
        /* fish the sausage out of the soup */
        d.sausageInBowl.setAttribute('opacity', 0);
        d.sausageHeld.classList.add('show');
        d.sausageHeld.classList.remove('bitten');
        S.heldOn = true; S.heldK = 0; S.heldRot = -24;
        Snd.pop();
        const lift = { hx: scoop.hx - 6, hy: scoop.hy - 16, ang: scoop.ang - 8 };
        tweenArm(dip, lift, 170, Ease.outQuad, () => {
          Snd.whoosh();
          const fromArm = { hx: S.arm.hx, hy: S.arm.hy, ang: S.arm.ang };
          tween({ tag: 'arm', dur: 560, ease: Ease.inOutCubic, update(t) {
            setArm(lerp(fromArm.hx, ARM.mouth.hx, t), lerp(fromArm.hy, ARM.mouth.hy, t), lerp(fromArm.ang, ARM.mouth.ang, t));
            S.heldK = t; S.heldRot = lerp(-24, 12, t);
          }, done() {
            /* crunch! */
            Snd.crunch(); shake(5);
            d.sausageHeld.classList.add('bitten');
            burst('咔滋!', 652, 318, '#FFD23F', { size: 66, rot: -7 });
            spawnBits(800, 392, 6, ['#FFC6AC', '#F9967F', '#FFE27A'], .55);
            after(240, () => {
              setMood('happy'); Snd.yum();
              burst('真香!', 906, 240, '#FFD23F', { size: 74, rot: 8 });
              spawnHearts(880, 430, 5); spawnStars(862, 330, 6);
              d.person.classList.add('wiggle');
              after(2100, () => d.person.classList.remove('wiggle'));
              tweenArm(S.arm, ARM.rest, 380, Ease.outBack);
              tween({ dur: 380, ease: Ease.outCubic, update(t) { S.heldK = lerp(1, 0, t); S.heldRot = lerp(12, 72, t); } });
              after(3500, () => { if (S.step === 5) showReplay(); });
            });
          } });
        });
      });
    });
  }

  function updateSlurp(now) {
    const sl = S.slurp;
    if (!sl || !sl.on) return;
    const a = rad(S.arm.ang);
    const bowl = { x: S.arm.hx + 122 * Math.cos(a), y: S.arm.hy + 122 * Math.sin(a) };
    let u = 0;
    if (sl.retract) u = clamp((now - sl.retractFrom) / 280, 0, 1);
    const A = { x: lerp(572, bowl.x, u), y: lerp(506, bowl.y, u) };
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
    if (S.screen !== 'play') return;
    const p = toStage(e); lastP = p;
    if (S.step === 1) {
      e.preventDefault();
      if (performance.now() - S.stepAt > 300) enterStep2();
      return;
    }
    if (drag || !S.action) return;
    e.preventDefault();
    const A = S.action;
    let handled = false;

    if (A === 'tearLid' && flapAnyHit(p)) {
      handled = true;
      drag = { type: 'lid', start: p, prog: 0, lastX: p.x };
      Snd.creak(); hideHint(); grabCursor(true);
    } else if (A === 'spoonOut' && dist(p, PT.spoonCup) < 130) {
      handled = true;
      const off = { x: 508 - p.x, y: 500 - p.y };
      drag = { type: 'spoon', start: p, off };
      d.cupItems.classList.remove('show');
      d.spoonFree.classList.add('show');
      setSpoonPose(p.x + off.x, p.y + off.y, 72, .95);
      Snd.pop(); hideHint(); grabCursor(true);
    } else if (A === 'sachetOut' && dist(p, PT.sachetCup) < 125) {
      handled = true;
      const off = { x: 534 - p.x, y: 458 - p.y };
      drag = { type: 'sachetOut', start: p, off };
      d.cupItems.classList.remove('show');
      d.sachetFree.classList.add('show');
      setSachetPose(p.x + off.x, p.y + off.y, -72, .84);
      Snd.crinkle(); hideHint(); grabCursor(true);
    } else if (A === 'tearSachet' && dist(p, poseWorld(S.sp, 36, 0)) < 120) {
      handled = true;
      drag = { type: 'tearS', start: p, prog: 0, moved: 0 };
      Snd.crinkle(); hideHint(); grabCursor(true);
    } else if ((A === 'pourPowder' || A === 'sachetDrop') && dist(p, S.sp) < 145) {
      handled = true;
      drag = { type: 'sachetPour', start: p, off: { x: S.sp.x - p.x, y: S.sp.y - p.y }, freeRot: S.sp.rot };
      S.holding = true; Snd.crinkle(); hideHint(); grabCursor(true);
    } else if (A === 'pourWater' && !S.kettleBusy && dist(p, { x: S.kettle.x, y: S.kettle.y - 95 }) < 165) {
      handled = true;
      drag = { type: 'kettle', start: p, off: { x: S.kettle.x - p.x, y: S.kettle.y - p.y } };
      S.holding = true; hideHint(); grabCursor(true); Snd.creak();
    } else if (A === 'closeLid' && flapAnyHit(p)) {
      handled = true;
      drag = { type: 'lid2', start: p, prog: 0, lastX: p.x };
      Snd.creak(); hideHint(); grabCursor(true);
    } else if (A === 'pressAlarm' && dist(p, PT.clock) < 130) {
      handled = true;
      startTimelapse();
    } else if (A === 'tearOff' && flapAnyHit(p)) {
      handled = true;
      drag = { type: 'lid3', start: p, prog: 0, lastX: p.x };
      Snd.creak(); hideHint(); grabCursor(true);
    } else if (A === 'takeSausage' && dist(p, S.sg) < 110) {
      handled = true;
      drag = { type: 'sausageTake', start: p, off: { x: S.sg.x - p.x, y: S.sg.y - p.y }, moved: 0 };
      Snd.crinkle(); hideHint(); grabCursor(true);
    } else if (A === 'peelCasing' && dist(p, S.sg) < 115) {
      handled = true;
      drag = { type: 'peel', start: p, prog: 0, moved: 0 };
      Snd.creak(); hideHint(); grabCursor(true);
    } else if (A === 'dropSausage' && dist(p, S.sg) < 115) {
      handled = true;
      drag = { type: 'sausageDrop', start: p, off: { x: S.sg.x - p.x, y: S.sg.y - p.y }, moved: 0 };
      Snd.crinkle(); hideHint(); grabCursor(true);
    }
    if (!handled && !drag) nudgeCurrent(p);
  }

  function onMove(e) {
    if (S.screen !== 'play') return;
    const p = toStage(e); lastP = p;
    const dr = drag;
    if (!dr) {
      if (S.action) game.classList.toggle('can-grab', hitActive(p));
      return;
    }
    if (dr.type === 'lid') {
      const prog = clamp((p.x - dr.start.x) / 92, 0, 1);
      dr.prog = prog;
      S.flap.sx = -1 + 2 * prog;
      S.flap.sy = 1 + .24 * Math.sin(Math.PI * prog);
      applyFlap();
      if (prog > .06 && Math.abs(p.x - dr.lastX) > 26) {
        dr.lastX = p.x; Snd.creak();
        const tw = tabWorld(); spawnBits(tw.x, tw.y - 6, 1, ['#E6EBF2', '#FFF3D9'], .5);
      }
    } else if (dr.type === 'spoon') {
      const k = clamp((p.y - dr.start.y) / 130, 0, 1);
      setSpoonPose(p.x + dr.off.x, p.y + dr.off.y, lerp(72, -6, k), .95);
    } else if (dr.type === 'sachetOut') {
      const k = clamp((p.y - dr.start.y) / 125, 0, 1);
      setSachetPose(p.x + dr.off.x, p.y + dr.off.y, lerp(-72, -10, k), lerp(.84, .92, k));
    } else if (dr.type === 'sachetPour') {
      if (dr.locked) return;
      dr.freeRot = lerp(dr.freeRot, -22, .3);
      setSachetPose(p.x + dr.off.x, p.y + dr.off.y, dr.freeRot, .92);
      if (!S.powderIn && !S.powderPouring) {
        const open = poseWorld(S.sp, 46, 0);
        if (dist(open, { x: 560, y: 460 }) < 155) startPowderPour();
      }
    } else if (dr.type === 'tearS') {
      dr.prog = clamp((p.x - dr.start.x) / 55, 0, 1);
      dr.moved = Math.max(dr.moved, Math.hypot(p.x - dr.start.x, p.y - dr.start.y));
      d.sachetStrip.setAttribute('transform', `translate(${(dr.prog * 14).toFixed(1)} ${(dr.prog * 4).toFixed(1)}) rotate(${(dr.prog * 12).toFixed(1)} 48 0)`);
    } else if (dr.type === 'kettle') {
      if (S.kettleBusy) return;
      if (S.pouring) {
        if (dist(p, PT.cupTop) > 300) {
          S.pouring = false; Snd.pourStop(); Snd.setDuck(1);
          dr.off.x = S.kettle.x - p.x; dr.off.y = S.kettle.y - p.y;
          setKettle();
        }
        return;
      }
      const k = S.kettle; k.x = p.x + dr.off.x; k.y = p.y + dr.off.y; k.ang = 0; setKettle();
      if (dist(p, PT.cupTop) < 245) startPourWater();
    } else if (dr.type === 'lid2') {
      const prog = clamp((dr.start.x - p.x) / 92, 0, 1);
      dr.prog = prog;
      S.flap.sx = 1 - 2 * prog;
      S.flap.sy = 1 + .22 * Math.sin(Math.PI * prog);
      applyFlap();
      if (prog > .06 && Math.abs(p.x - dr.lastX) > 26) {
        dr.lastX = p.x; Snd.creak();
        const tw = tabWorld(); spawnBits(tw.x, tw.y - 6, 1, ['#E6EBF2', '#FFF3D9'], .5);
      }
    } else if (dr.type === 'lid3') {
      const prog = clamp((p.x - dr.start.x) / 96, 0, 1);
      dr.prog = prog;
      S.flap.sx = -1 + 2 * prog;
      S.flap.sy = 1 + .24 * Math.sin(Math.PI * prog);
      applyFlap();
      if (prog > .06 && Math.abs(p.x - dr.lastX) > 26) {
        dr.lastX = p.x; Snd.creak();
        const tw = tabWorld(); spawnBits(tw.x, tw.y - 6, 1, ['#E6EBF2', '#FFF3D9'], .5);
      }
    } else if (dr.type === 'sausageTake') {
      dr.moved = Math.max(dr.moved, Math.hypot(p.x - dr.start.x, p.y - dr.start.y));
      setSausagePose(clamp(p.x + dr.off.x, 130, 1070), clamp(p.y + dr.off.y, 380, 692), -10, SA.home.sc + .05);
    } else if (dr.type === 'peel') {
      dr.prog = clamp((p.x - dr.start.x) / 46, 0, 1);
      dr.moved = Math.max(dr.moved, Math.hypot(p.x - dr.start.x, p.y - dr.start.y));
    } else if (dr.type === 'sausageDrop') {
      if (dr.locked) return;
      dr.moved = Math.max(dr.moved, Math.hypot(p.x - dr.start.x, p.y - dr.start.y));
      setSausagePose(clamp(p.x + dr.off.x, 130, 1070), clamp(p.y + dr.off.y, 380, 692), -10, SA.home.sc + .05);
      if (dist(p, PT.cupTop) < 175) startSausagePlop();
    }
  }
  function onUp(e) {
    game.classList.remove('grabbing');
    const dr = drag;
    if (!dr) return;
    if (e && e.clientX !== undefined) lastP = toStage(e);
    if (dr.type === 'lid') {
      drag = null;
      if (dr.prog > .42) openLid(); else { Snd.creak(); snapFlap(-1); }
    } else if (dr.type === 'spoon') {
      drag = null; dropSpoon();
    } else if (dr.type === 'sachetOut') {
      drag = null; dropSachet();
    } else if (dr.type === 'sachetPour') {
      S.holding = false;
      if (!dr.locked) { drag = null; dropSachet(); }
    } else if (dr.type === 'tearS') {
      drag = null;
      if (dr.prog > .3 || dr.moved < 8) tearSachetNow(); else cancelTearS();
    } else if (dr.type === 'lid2') {
      drag = null;
      if (dr.prog > .42) snapFlap(-1, closeLidDone); else snapFlap(1);
    } else if (dr.type === 'kettle') {
      drag = null; S.holding = false;
      if (S.kettleBusy) return;
      if (S.pouring && S.fill >= .93) { finishPour(); return; }
      if (S.pouring) { S.pouring = false; Snd.pourStop(); Snd.setDuck(1); }
      if (S.fill < 1) returnKettleHome(430);
    } else if (dr.type === 'lid3') {
      drag = null;
      if (dr.prog > .42) ripLidOff(); else snapFlap(-1);
    } else if (dr.type === 'sausageTake') {
      drag = null; S.holding = false;
      if (dr.moved > 22) takeSausageDone();
      else {
        Snd.crinkle(); showHintFor('takeSausage');
        nudgeBubble('拖一下，把火腿肠拿起来！', clamp(S.sg.x, 200, 1000), S.sg.y - 40);
      }
    } else if (dr.type === 'peel') {
      drag = null;
      if (dr.prog > .3 || dr.moved < 8 || dr.moved > 34) peelCasingNow();
      else { Snd.creak(); showHintFor('peelCasing'); }
    } else if (dr.type === 'sausageDrop') {
      if (dr.locked) { S.holding = false; return; }
      drag = null; S.holding = false;
      if (!S.sausageIn && !S.plopping) {
        const to = clampCounter(S.sg.x, S.sg.y);
        Snd.thud();
        tweenPose(S.sg, { x: to.x, y: to.y, rot: -6, sc: SA.home.sc }, 240, Ease.outBack, setSausagePose, null, 'sausage');
        showHintFor('dropSausage');
        nudgeBubble(NUDGE.dropSausage, clamp(to.x, 200, 1000), to.y - 38);
      }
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
    d.cup.classList.remove('simmering', 'impatient');
    d.cupItems.classList.remove('show');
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
    d.sausageHeld.classList.remove('show', 'bitten'); d.sausageHeld.setAttribute('transform', 'translate(0 0)');
    d.sausageInBowl.setAttribute('opacity', 0);
    d.casingLitter.classList.remove('show');
    setSausagePose(SA.home.x, SA.home.y, SA.home.rot, SA.home.sc);
    setLitterPose(SA.litter.x, SA.litter.y, SA.litter.rot, SA.litter.sc);
    // kettle
    S.kettle = { x: K.home.x, y: K.home.y, ang: 0 };
    d.kettle.classList.remove('hot');
    setKettle();
    // clock
    d.clock.classList.remove('ticking', 'ring');
    setClock('3:00', false);
    d.clockDigits.classList.remove('pop');
    // person & arm
    d.person.classList.remove('show', 'lean', 'tummy', 'wiggle', 'mood-wait', 'mood-hungry', 'mood-yum', 'mood-happy');
    d.cup.classList.remove('wig'); d.kettle.classList.remove('wig'); d.clock.classList.remove('wig'); d.sachetFree.classList.remove('wig');
    d.person.setAttribute('transform', 'translate(800 860)');
    d.armGroup.classList.remove('show', 'eager');
    setArm(ARM.idle.hx, ARM.idle.hy, ARM.idle.ang);
    d.slurpNoodles.setAttribute('opacity', 0);
    d.plumeSteam.classList.remove('go');
    d.bubbleGrowl.classList.remove('show'); d.bubbleSniff.classList.remove('show');
    hideHint();
  }

  function startGame() {
    resetScene();
    S.screen = 'play';
    instr.classList.remove('off');
    enterStep1();
  }

  function beginGame() {
    if (S.screen === 'play') return;
    Snd.init(); Snd.jingleStart();
    titleCard.classList.add('gone');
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
    requestAnimationFrame(frame);
  }

  /* ---------- wire up ---------- */
  buildSunburst();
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
  window.addEventListener('blur', () => { if (S.drag || drag) onUp(); });
  window.addEventListener('contextmenu', e => { if (S.screen === 'play') e.preventDefault(); });

  /* debug hook (harmless, used for automated checks) */
  window.__slurp = { get S() { return S; }, get drag() { return drag; }, PT, K, ARM };
})();
