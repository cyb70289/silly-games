/* ============================================================
   偷偷放屁 — wait at the bus stop, hold it in, and let each fart
   out only while a passing car is loud enough to cover it.
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#2A2338';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mkSvg = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

  /* ---------- tuning ---------- */
  const CAR_SPEED = 450;                      // px per second
  const SPAWN_X = 1380, PEAK_X = 600, EXIT_X = -190;
  const DIFFICULTIES = {
    normal: { label: '普通级', window: 0.3 },
    hell: { label: '地狱级', window: 0.1 }
  };
  let difficulty = 'normal';
  const redWindow = () => DIFFICULTIES[difficulty].window;
  const redHalf = () => CAR_SPEED * redWindow() / 2; // |x - PEAK_X| <= redHalf() counts as sneaky
  const SPAWN_GAP_MIN = 4, SPAWN_GAP_MAX = 6; // seconds between car spawns
  const FIRST_CAR_DELAY = 1.0;
  const METER_TIME = 10;                      // seconds to fill the fart meter
  const TOTAL_FARTS = 10, MAX_HEARD = 2;
  const PUNCH = { slide: 125, dashEnd: 0.18, hit: 0.28, hold: 0.44, back: 0.9 };
  const BANNER_DELAY = 0.75, PUNCH_BANNER_DELAY = 0.95, END_LOCK = 1.3;
  const SHIVER_AT = 0.12, DANGER_AT = 0.8;
  const CAR_COLORS = ['#E8504F', '#4FA8E8', '#9B6BE8', '#F2A03D', '#3DBF8F'];
  const SKIN = [255, 217, 179], FACE_RED = [255, 98, 84];
  const YELLOW = [255, 210, 63], ORANGE = [255, 159, 28], BAR_RED = [255, 77, 77];

  /* decibel meter: 30 dB when quiet, 120 dB at the peak; red (>= 90 dB) matches the current red window */
  const QUIET_DB = 30, MAX_DB = 120, GREEN_DB = 60, RED_DB = 90;
  const RAMP_HALF = 810;                      // px from the peak where the sound starts rising
  const dbExp = () => Math.log((RED_DB - QUIET_DB) / (MAX_DB - QUIET_DB)) / Math.log(1 - redHalf() / RAMP_HALF);
  const DB_GREEN = '#5FD068', DB_YELLOW = '#FFC93C', DB_RED = '#FF4D4D';
  const BANNER = {
    win: { msg: '耶！偷偷放完 10 个屁！', sub: '完全没人发现～屁王就是你！' },
    burst: { msg: '噗——！被自己的屁顶飞啦！', sub: '憋太久啦，要记得按时放屁！' },
    punch: { msg: '砰！被人一拳打上天啦！', sub: '被听见 3 次啦，下次小心点！' }
  };

  /* ---------- DOM ---------- */
  const game = $('game'), jia = $('jia'), yi = $('yi');
  const jiaFace = $('jiaFace'), jiaBlush = $('jiaBlush');
  const jiaBrows = $('jiaBrows'), jiaBrowL = $('jiaBrowL'), jiaBrowR = $('jiaBrowR');
  const jiaEyesOpen = $('jiaEyesOpen'), jiaEyesSqueeze = $('jiaEyesSqueeze');
  const jiaMouthOpen = $('jiaMouthOpen'), jiaMouthGrit = $('jiaMouthGrit'), jiaTeethScale = $('jiaTeethScale');
  const jiaSweat1 = $('jiaSweat1'), jiaSweat2 = $('jiaSweat2'), jiaTear = $('jiaTear');
  const carEl = $('car'), fx = $('fx'), impactStar = $('impactStar');
  const yiBubble = $('yiBubble'), yiBubbleText = $('yiBubbleText');
  const yiBodyEl = yi.querySelector('.char-body'), yiArmEl = yi.querySelector('.yi-arm'), yiArmArt = $('yiArmArt');
  const yiCrossedEl = yi.querySelector('.yi-arms-crossed');
  const meterFill = $('meterFill'), meterCard = $('meterCard');
  const noiseFill = $('noiseFill'), noiseCard = $('noiseCard'), noiseValue = $('noiseValue');
  const fartCount = $('fartCount');
  const angerSlots = [$('anger0'), $('anger1'), $('anger2')];
  const banner = $('banner'), bnMsg = $('bnMsg'), bnSub = $('bnSub'), bnBtn = $('bnBtn');
  const startBtn = $('startBtn'), muteBadge = $('muteBadge');

  /* ---------- state ---------- */
  let state = 'title';            // 'title' | 'play' | 'win' | 'lose'
  let meter = 0, farts = 0, heard = 0;
  let car = null, nextCarIn = FIRST_CAR_DELAY;
  let reliefT = 0, glanceT = 0, bubbleT = 0;
  let endT = 0, bannerShown = false, cause = null;
  let last = performance.now();

  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  /* ---------- car helpers ---------- */
  const isRed = x => Math.abs(x - PEAK_X) <= redHalf();
  const dbAt = x => QUIET_DB + (MAX_DB - QUIET_DB) * Math.pow(clamp(1 - Math.abs(x - PEAK_X) / RAMP_HALF, 0, 1), dbExp());
  const levelAt = x => clamp((dbAt(x) - QUIET_DB) / (MAX_DB - QUIET_DB), 0, 1);

  function spawnCar() {
    if (car) return;
    car = { t: 0, x: SPAWN_X };
    const paint = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    carEl.querySelectorAll('[data-paint]').forEach(el => el.setAttribute('fill', paint));
    carEl.style.visibility = 'visible';
    carEl.setAttribute('transform', `translate(${SPAWN_X},712)`);
    nextCarIn = rnd(SPAWN_GAP_MIN, SPAWN_GAP_MAX);
    Snd.carStart();
  }

  function removeCar() {
    if (!car) return;
    car = null;
    carEl.style.visibility = 'hidden';
    Snd.carStop();
  }

  /* ---------- speech bubble ---------- */
  function showBubble(text, dur) {
    yiBubbleText.textContent = text;
    yiBubble.classList.add('show');
    bubbleT = dur;
  }
  function hideBubble() {
    yiBubble.classList.remove('show');
    bubbleT = 0;
  }

  /* ---------- fx ---------- */
  function spawnFartFx(sneak) {
    const g = mkSvg('g', { transform: 'translate(542,505)' });
    const puffs = sneak
      ? [{ x: 0, y: 0, r: 12, dx: -70, dy: -26, sc: 1.1 },
         { x: -6, y: 8, r: 9, dx: -96, dy: -6, sc: 1.0 },
         { x: 4, y: -8, r: 8, dx: -56, dy: -44, sc: 1.0 }]
      : [{ x: 0, y: 0, r: 20, dx: -120, dy: -30, sc: 1.7 },
         { x: -10, y: 10, r: 16, dx: -160, dy: 6, sc: 1.5 },
         { x: 6, y: -12, r: 14, dx: -96, dy: -64, sc: 1.6 },
         { x: 14, y: 2, r: 11, dx: -190, dy: -30, sc: 1.4 }];
    for (const p of puffs) {
      const inner = mkSvg('g', { class: 'fx-puff' });
      inner.style.setProperty('--dx', p.dx + 'px');
      inner.style.setProperty('--dy', p.dy + 'px');
      inner.style.setProperty('--sc', p.sc);
      inner.style.animationDelay = rnd(0, 0.08).toFixed(2) + 's';
      inner.appendChild(mkSvg('circle', {
        cx: p.x, cy: p.y, r: p.r,
        fill: sneak ? '#D9F2B4' : '#C9EE9C',
        stroke: INK, 'stroke-width': sneak ? 2.5 : 3.5,
        opacity: sneak ? 0.75 : 0.95
      }));
      g.appendChild(inner);
    }
    const word = mkSvg('g', { transform: `translate(${sneak ? -80 : -112},${sneak ? -53 : -76})` });
    const wt = mkSvg('text', {
      x: 0, y: 0, 'text-anchor': 'middle', 'font-family': 'ZCOOL KuaiLe, sans-serif',
      'font-size': sneak ? 26 : 40,
      fill: sneak ? '#4F8F2F' : '#E8433F', stroke: '#FFFDF5',
      'stroke-width': sneak ? 5 : 7, 'paint-order': 'stroke', 'stroke-linejoin': 'round',
      class: 'fx-word'
    });
    wt.textContent = sneak ? '噗～' : '噗！！';
    word.appendChild(wt);
    g.appendChild(word);
    fx.appendChild(g);
    setTimeout(() => g.remove(), 1300);
  }

  function spawnBlastFx() {
    const g = mkSvg('g', { transform: 'translate(566,548)' });
    const puffs = [
      { x: 0, y: 0, r: 36, dx: -26, dy: 44, sc: 2.3 },
      { x: -28, y: 6, r: 26, dx: -130, dy: 52, sc: 2.0 },
      { x: 28, y: 6, r: 26, dx: 70, dy: 46, sc: 2.0 },
      { x: 0, y: -26, r: 22, dx: 0, dy: -20, sc: 1.7 }
    ];
    for (const p of puffs) {
      const inner = mkSvg('g', { class: 'fx-puff' });
      inner.style.setProperty('--dx', p.dx + 'px');
      inner.style.setProperty('--dy', p.dy + 'px');
      inner.style.setProperty('--sc', p.sc);
      inner.appendChild(mkSvg('circle', {
        cx: p.x, cy: p.y, r: p.r, fill: '#C9EE9C', stroke: INK, 'stroke-width': 4, opacity: 0.95
      }));
      g.appendChild(inner);
    }
    const word = mkSvg('g', { transform: 'translate(-116,-98)' });
    const wt = mkSvg('text', {
      x: 0, y: 0, 'text-anchor': 'middle', 'font-family': 'ZCOOL KuaiLe, sans-serif',
      'font-size': 50, fill: '#E8433F', stroke: '#FFFDF5', 'stroke-width': 8,
      'paint-order': 'stroke', 'stroke-linejoin': 'round', class: 'fx-word'
    });
    wt.textContent = '噗——！';
    word.appendChild(wt);
    g.appendChild(word);
    fx.appendChild(g);
    setTimeout(() => g.remove(), 1400);
  }

  function spawnConfetti() {
    const colors = ['#FFD23F', '#FF6B8A', '#4F8FF7', '#7CD44A', '#FF9F1C', '#A66BE8'];
    for (let i = 0; i < 34; i++) {
      const outer = mkSvg('g', { transform: `translate(${rnd(80, 1120).toFixed(1)},-24)` });
      const piece = mkSvg('rect', { x: -7, y: -5, width: 14, height: 10, rx: 2, fill: colors[i % colors.length], class: 'confetti-piece' });
      piece.style.animationDuration = rnd(2.2, 3.6).toFixed(2) + 's';
      piece.style.animationDelay = rnd(0, 0.9).toFixed(2) + 's';
      piece.style.setProperty('--drift', rnd(-120, 120).toFixed(0) + 'px');
      piece.style.setProperty('--spin', (rnd(360, 1080) | 0) + 'deg');
      outer.appendChild(piece);
      fx.appendChild(outer);
    }
  }

  /* ---------- HUD / visuals ---------- */
  function updateHud() {
    fartCount.textContent = `${farts} / ${TOTAL_FARTS}`;
    for (let i = 0; i < 3; i++) angerSlots[i].classList.toggle('filled', heard > i);
  }

  function updateVisuals() {
    /* fart meter */
    const mt = clamp(meter, 0, 1);
    meterFill.setAttribute('width', (mt * 176).toFixed(1));
    const mc = mt < 0.5 ? mix(YELLOW, ORANGE, mt / 0.5) : mix(ORANGE, BAR_RED, (mt - 0.5) / 0.5);
    meterFill.setAttribute('fill', mc);
    meterCard.classList.toggle('danger', state === 'play' && meter >= DANGER_AT);

    /* face gets redder as the meter fills */
    const redness = clamp(meter, 0, 1);
    jiaFace.setAttribute('fill', mix(SKIN, FACE_RED, Math.pow(redness, 1.15)));
    jiaBlush.setAttribute('opacity', (redness * 0.4).toFixed(3));

    /* farter expression: relief/shock override the pain face; otherwise pain morphs continuously */
    jia.classList.remove('relief', 'shock');
    if (state === 'lose') jia.classList.add('shock');
    else if (state === 'win' || reliefT > 0) jia.classList.add('relief');

    const pain = clamp(meter, 0, 1);
    const eyeP = sstep(0.12, 0.72, pain);
    jiaEyesOpen.setAttribute('opacity', (1 - eyeP).toFixed(3));
    jiaEyesSqueeze.setAttribute('opacity', eyeP.toFixed(3));
    jiaEyesSqueeze.setAttribute('transform', `scale(${(0.65 + 0.35 * eyeP).toFixed(3)})`);

    const browP = sstep(0.08, 0.85, pain);
    jiaBrows.setAttribute('opacity', (browP * 0.95).toFixed(3));
    const browOuterY = -12 + 4 * browP, browInnerY = -12 - 7 * browP;
    jiaBrowL.setAttribute('d', `M-24 ${browOuterY.toFixed(2)} L-8 ${browInnerY.toFixed(2)}`);
    jiaBrowR.setAttribute('d', `M24 ${browOuterY.toFixed(2)} L8 ${browInnerY.toFixed(2)}`);

    const mouthP = sstep(0.1, 0.78, pain);
    jiaMouthOpen.setAttribute('opacity', (1 - mouthP).toFixed(3));
    jiaMouthGrit.setAttribute('opacity', mouthP.toFixed(3));
    const teethScale = 0.35 + 0.65 * mouthP;
    jiaTeethScale.setAttribute('transform', `translate(0,18) scale(${teethScale.toFixed(3)}) translate(0,-18)`);

    const s1 = sstep(0.25, 0.7, pain), s2 = sstep(0.6, 0.95, pain), tearP = sstep(0.72, 0.98, pain);
    jiaSweat1.setAttribute('opacity', s1.toFixed(3));
    jiaSweat1.setAttribute('transform', `translate(31,-34) scale(${(0.7 + 0.5 * s1).toFixed(3)})`);
    jiaSweat2.setAttribute('opacity', s2.toFixed(3));
    jiaSweat2.setAttribute('transform', `translate(-34,-40) scale(${(0.7 + 0.4 * s2).toFixed(3)})`);
    jiaTear.setAttribute('opacity', (tearP * 0.95).toFixed(3));
    jiaTear.setAttribute('transform', `translate(-28,8) scale(${(0.6 + 0.5 * tearP).toFixed(3)})`);

    const shake = 0.25 + 2.0 * Math.pow(pain, 1.6);
    jia.style.setProperty('--shake', shake.toFixed(2) + 'px');
    jia.classList.toggle('hot', state === 'play' && pain >= SHIVER_AT);

    /* waiting guy expression */
    const angry = heard >= 2;
    yi.classList.toggle('angry', angry);
    yi.classList.toggle('glance', !angry && glanceT > 0 && state === 'play');

    /* decibel meter */
    const active = state === 'play' && car;
    const db = active ? dbAt(car.x) : QUIET_DB;
    const red = !!(active && isRed(car.x));
    const dbColor = red || db >= RED_DB - 1e-6 ? DB_RED : db >= GREEN_DB ? DB_YELLOW : DB_GREEN;
    noiseFill.setAttribute('width', (clamp(db, 0, MAX_DB) / MAX_DB * 282).toFixed(1));
    noiseFill.setAttribute('fill', dbColor);
    noiseValue.textContent = String(Math.round(db));
    noiseValue.setAttribute('fill', dbColor);
    noiseCard.classList.toggle('red', red);

    updateHud();
  }

  /* ---------- game flow ---------- */
  function startGame() {
    state = 'play';
    meter = 0; farts = 0; heard = 0; cause = null;
    car = null; nextCarIn = FIRST_CAR_DELAY;
    reliefT = 0; glanceT = 0; bubbleT = 0;
    endT = 0; bannerShown = false;
    carEl.style.visibility = 'hidden';
    Snd.carStop();
    hideBubble();
    fx.innerHTML = '';
    impactStar.classList.remove('go');
    jia.classList.remove('hot', 'relief', 'shock', 'fly-burst', 'fly-punch', 'cheer');
    yi.classList.remove('glance', 'angry', 'punch');
    yiBodyEl.setAttribute('transform', 'translate(0,0) rotate(0)');
    yiArmEl.style.opacity = '0';
    yiArmArt.setAttribute('transform', 'rotate(0)');
    yiCrossedEl.style.opacity = '1';
    banner.classList.remove('show', 'ready');
    game.classList.remove('intro');
    updateVisuals();
  }

  function doFart() {
    if (state !== 'play') return;
    meter = 0;
    farts++;
    const sneak = !!(car && isRed(car.x));
    reliefT = 0.55;
    spawnFartFx(sneak);
    if (sneak) {
      Snd.fartSneak();
      if (farts >= TOTAL_FARTS) winGame();
      else updateVisuals();
      return;
    }
    heard++;
    Snd.fartLoud();
    if (heard > MAX_HEARD) {
      loseGame('punch');
      return;
    }
    if (heard === 1) {
      showBubble('嗯？', 1.1);
      glanceT = 1.4;
      Snd.hmm();
    } else {
      showBubble('哼！！', 1.3);
      Snd.angry();
    }
    if (farts >= TOTAL_FARTS) winGame();
    else updateVisuals();
  }

  function loseGame(c) {
    if (state !== 'play') return;
    state = 'lose';
    cause = c;
    endT = 0;
    bannerShown = false;
    hideBubble();
    banner.classList.remove('show', 'ready');
    if (c === 'burst') {
      Snd.fartBlast();
      Snd.flyAway(0.02);
      jia.classList.add('fly-burst');
      spawnBlastFx();
    } else {
      Snd.punch();
      Snd.flyAway(PUNCH.hit);
      yi.classList.add('punch');
      jia.classList.add('fly-punch');
      impactStar.classList.add('go');
      updatePunchAnim();
    }
    if (car) Snd.carStop();
    updateVisuals();
  }

  function winGame() {
    if (state !== 'play') return;
    state = 'win';
    cause = null;
    endT = 0;
    bannerShown = false;
    jia.classList.add('cheer');
    Snd.win();
    if (car) Snd.carStop();
    banner.classList.remove('show', 'ready');
    spawnConfetti();
    updateVisuals();
  }

  /* ---------- uppercut choreography (driven by endT) ---------- */
  function updatePunchAnim() {
    const t = endT;
    let dx = 0, rot = 0;
    if (t < PUNCH.dashEnd) {
      const p = clamp(t / PUNCH.dashEnd, 0, 1);
      const e = 1 - Math.pow(1 - p, 2.2);
      dx = -PUNCH.slide * e;
      rot = -7 * e;
    } else if (t < PUNCH.hold) {
      dx = -PUNCH.slide;
      if (t < PUNCH.hit) rot = -7 + 9 * (t - PUNCH.dashEnd) / (PUNCH.hit - PUNCH.dashEnd);
      else rot = 2 * (1 - (t - PUNCH.hit) / (PUNCH.hold - PUNCH.hit));
    } else if (t < PUNCH.back) {
      const p = clamp((t - PUNCH.hold) / (PUNCH.back - PUNCH.hold), 0, 1);
      const e = p * p * (3 - 2 * p);
      dx = -PUNCH.slide * (1 - e);
    }
    yiBodyEl.setAttribute('transform', `translate(${dx.toFixed(1)},0) rotate(${rot.toFixed(1)})`);
    let ang;
    if (t < PUNCH.dashEnd) ang = -20 - 28 * clamp(t / PUNCH.dashEnd, 0, 1);
    else if (t < PUNCH.hit) {
      const p = clamp((t - PUNCH.dashEnd) / (PUNCH.hit - PUNCH.dashEnd), 0, 1);
      ang = -48 + 72 * Math.pow(p, 1.5);
    } else ang = 24;
    yiArmArt.setAttribute('transform', `rotate(${ang.toFixed(1)})`);
    const showArm = t >= 0.03 && t <= PUNCH.hold + 0.06;
    yiArmEl.style.opacity = showArm ? '1' : '0';
    yiCrossedEl.style.opacity = showArm ? '0' : '1';
  }

  /* ---------- per-frame update ---------- */
  function tick(dt) {
    /* fart meter fills during play */
    if (state === 'play') {
      meter += dt / METER_TIME;
      if (meter >= 1) {
        meter = 1;
        loseGame('burst');
      }
    }

    /* car spawning & motion */
    if (state === 'play') {
      nextCarIn -= dt;
      if (!car && nextCarIn <= 0) spawnCar();
    }
    if (car) {
      car.t += dt;
      car.x = SPAWN_X - CAR_SPEED * car.t;
      carEl.setAttribute('transform', `translate(${car.x.toFixed(2)},712)`);
      if (state === 'play') {
        Snd.carSet(levelAt(car.x), clamp((car.x - PEAK_X) / 520, -1, 1));
      }
      if (car.x < EXIT_X) removeCar();
    }

    /* short-lived timers */
    if (reliefT > 0) reliefT = Math.max(0, reliefT - dt);
    if (glanceT > 0) glanceT = Math.max(0, glanceT - dt);
    if (bubbleT > 0) {
      bubbleT -= dt;
      if (bubbleT <= 0) hideBubble();
    }

    /* result banner countdown */
    if (state === 'win' || state === 'lose') {
      endT += dt;
      if (state === 'lose' && cause === 'punch') updatePunchAnim();
      const bannerDelay = (state === 'lose' && cause === 'punch') ? PUNCH_BANNER_DELAY : BANNER_DELAY;
      if (!bannerShown && endT >= bannerDelay) {
        bannerShown = true;
        const b = state === 'win' ? BANNER.win : BANNER[cause];
        bnMsg.textContent = b.msg;
        bnSub.textContent = b.sub;
        banner.classList.add('show');
      }
      if (bannerShown && endT >= END_LOCK && !banner.classList.contains('ready')) {
        banner.classList.add('ready');
      }
    }

    updateVisuals();
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */
  function paintMute() { muteBadge.classList.toggle('muted', Snd.muted); }

  function paintDifficulty() {
    document.querySelectorAll('.diff-btn').forEach(btn => {
      const on = btn.dataset.diff === difficulty;
      btn.classList.toggle('selected', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setDifficulty(d) {
    if (!DIFFICULTIES[d]) return;
    difficulty = d;
    paintDifficulty();
  }

  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      Snd.init(); Snd.click();
      setDifficulty(btn.dataset.diff);
    });
  });

  function onSpace() {
    if (state === 'title') startGame();
    else if (state === 'play') doFart();
    else if (endT >= END_LOCK) startGame();
  }

  startBtn.addEventListener('click', e => {
    e.stopPropagation();
    Snd.init(); Snd.click();
    startGame();
  });
  bnBtn.addEventListener('click', e => {
    e.stopPropagation();
    if ((state === 'win' || state === 'lose') && endT >= END_LOCK) {
      Snd.init(); Snd.click();
      startGame();
    }
  });
  muteBadge.addEventListener('click', e => {
    e.stopPropagation();
    Snd.init();
    Snd.toggle();
    paintMute();
  });
  game.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    Snd.init();
    if (state === 'play') doFart();
  });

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

  /* ---------- test hooks ---------- */
  window.__fart = {
    get state() { return state; },
    get meter() { return meter; },
    get farts() { return farts; },
    get heard() { return heard; },
    get cause() { return cause; },
    get endT() { return endT; },
    get car() { return car ? { x: car.x, t: car.t, red: isRed(car.x), db: dbAt(car.x) } : null; },
    get nextCarIn() { return nextCarIn; },
    get difficulty() { return difficulty; },
    get redWindow() { return redWindow(); },
    get redHalf() { return redHalf(); },
    get bubble() { return yiBubble.classList.contains('show') ? yiBubbleText.textContent : null; },
    get jiaClasses() { return jia.getAttribute('class'); },
    get yiClasses() { return yi.getAttribute('class'); },
    start: startGame,
    press: doFart,
    placeCar(x) {
      if (!car) spawnCar();
      car.t = (SPAWN_X - x) / CAR_SPEED;
      car.x = x;
      carEl.setAttribute('transform', `translate(${x},712)`);
    },
    clearCar() { removeCar(); nextCarIn = 999; },
    setMeter(v) { meter = clamp(v, 0, 1); },
    setDifficulty,
    setNextCarIn(v) { nextCarIn = v; },
    dbAt,
    constants: {
      W, H, CAR_SPEED, SPAWN_X, PEAK_X, EXIT_X, DIFFICULTIES,
      QUIET_DB, MAX_DB, GREEN_DB, RED_DB, RAMP_HALF,
      SPAWN_GAP_MIN, SPAWN_GAP_MAX, FIRST_CAR_DELAY, METER_TIME,
      TOTAL_FARTS, MAX_HEARD, PUNCH, BANNER_DELAY, PUNCH_BANNER_DELAY, END_LOCK
    }
  };

  /* ---------- boot ---------- */
  function boot() {
    fit();
    paintMute();
    paintDifficulty();
    updateVisuals();
    last = performance.now();
    requestAnimationFrame(frame);
  }
  boot();
})();
