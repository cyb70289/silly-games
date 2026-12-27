/* ============================================================
   干饭啦！ — order takeout, wait, grab it at the door, then
   click every dish and let him eat it with his own hands.
   ============================================================ */
(() => {
  'use strict';

  const W = 1200, H = 750, INK = '#2A2338';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- menu ---------- */
  const MENU = [
    { id: 'burger',   name: '麦辣鸡腿堡', price: 14, limit: 2, bites: 2, heat: 25,  tag: '辣',   tagCls: '' },
    { id: 'wing',     name: '麦辣鸡翅',   price: 8,  limit: 2, bites: 1, heat: 40,  tag: '辣',   tagCls: '' },
    { id: 'cola',     name: '可乐',       price: 7,  limit: 2, sips: 4,  heat: -20, tag: '解辣', tagCls: 'cool' },
    { id: 'fries',    name: '薯条',       price: 9,  limit: 2, bites: 2, heat: 0,   tag: '不辣', tagCls: 'plain' },
    { id: 'nuggets',  name: '麦乐鸡',     price: 11, limit: 2, bites: 3, heat: 0,   tag: '不辣', tagCls: 'plain' },
    { id: 'mcflurry', name: '麦旋风',     price: 12, limit: 2, bites: 2, heat: 0,   tag: '不辣', tagCls: 'plain' }
  ];
  const MENU_BY = Object.fromEntries(MENU.map(m => [m.id, m]));
  const BUDGET = 50, MAX_HEAT = 100, FIRE_AT = 70;
  const MOUTH = { x: 600, y: 302 };
  const TWO_HAND = { burger: true, wing: true };

  // 3 columns x 2 rows in front of the guy; at most 6 dishes fit under ¥50.
  const SLOTS = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) SLOTS.push({ x: 410 + c * 190, y: 540 + r * 112 });

  const SHOULDER = { L: { x: 516, y: 402 }, R: { x: 684, y: 402 } };
  const REST = { L: { x: 486, y: 488 }, R: { x: 714, y: 488 } };

  /* ---------- DOM ---------- */
  const game = $('game'), bubblesEl = $('bubbles');
  const scSofa = $('scSofa'), scDoor = $('scDoor'), scTable = $('scTable');
  const tGuy = $('tGuy'), faceRed = $('faceRed'), heatBox = $('heatBox'), heatFill = $('heatFill');
  const foodLayer = $('foodLayer'), heldLayer = $('heldLayer'), foodFx = $('foodFx');
  const armEls = {
    L: { outline: $('armLOutline'), sleeve: $('armLSleeve'), hand: $('handL') },
    R: { outline: $('armROutline'), sleeve: $('armRSleeve'), hand: $('handR') }
  };
  const bagOffer = $('bagOffer');
  const phone = $('phone'), pClock = $('pClock'), menuGrid = $('menuGrid'), toastEl = $('toast');
  const cartChips = $('cartChips'), cartCountEl = $('cartCount'), cartTotalEl = $('cartTotal'), confirmBtn = $('confirmBtn');
  const mapView = $('mapView'), mapSvg = $('mapSvg'), mapStatus = $('mapStatus'), mapSub = $('mapSub'), mapBar = $('mapBar'), rider = $('rider');
  const routePath = $('routePath');
  const cueEl = $('cue'), cueText = $('cueText');
  const finaleEl = $('finale'), finOrder = $('finOrder'), startBtn = $('startBtn'), againBtn = $('againBtn'), muteBtn = $('muteBtn');
  const stepEls = [...mapView.querySelectorAll('.step')];

  /* ---------- state ---------- */
  const S = {
    scene: 'title', started: false, finished: false,
    cart: Object.fromEntries(MENU.map(m => [m.id, 0])),
    order: [], round: 0,
    sofaT: 0, sofaStep: 0,
    mapT: 0, mapStage: -1, clockMin: 0, mapDone: false, mapBeat: -1, mapTapIdx: 0, mapTaps: [],
    heat: 0, fire: false, lastKind: null,
    foods: [], action: null,
    hands: { L: { ...REST.L }, R: { ...REST.R } },
    offering: false, bagTaken: false,
    burping: false
  };

  /* ---------- timers / bubbles / cue / toast ---------- */
  const Timers = {
    ids: [],
    set(fn, ms) {
      const id = setTimeout(() => { this.ids = this.ids.filter(i => i !== id); fn(); }, ms);
      this.ids.push(id); return id;
    },
    clear() { this.ids.forEach(clearTimeout); this.ids = []; }
  };
  function clearBubbles() { bubblesEl.innerHTML = ''; }
  function bubble(text, x, y, cls = '', ms = 1600) {
    const b = document.createElement('div');
    b.className = 'bubble ' + cls;
    b.textContent = text;
    b.style.left = x + 'px'; b.style.top = y + 'px';
    bubblesEl.appendChild(b);
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 260); }, ms);
    return b;
  }
  let cueShown = '';
  function cueShow(text) {
    if (!text) { cueHide(); return; }
    if (cueEl.classList.contains('show') && cueShown === text) return;
    cueShown = text; cueText.textContent = text;
    cueEl.classList.add('show');
    cueEl.classList.remove('pop'); void cueEl.offsetWidth; cueEl.classList.add('pop');
  }
  function cueHide() { cueShown = ''; cueEl.classList.remove('show'); }
  let toastTimer = 0;
  function showToast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1500);
  }

  /* ---------- view scaling ---------- */
  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    game.style.transform = `translate(-50%,-50%) scale(${s})`;
  }
  function toStage(e) {
    const r = game.getBoundingClientRect(), s = r.width / W;
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  function toClient(x, y) {
    const r = game.getBoundingClientRect(), s = r.width / W;
    return { x: r.left + x * s, y: r.top + y * s };
  }
  function setScene(name) { S.scene = name; game.dataset.scene = name; }

  /* ============================================================
     PHONE — ordering
     ============================================================ */
  function cartCount() { return MENU.reduce((n, m) => n + (S.cart[m.id] || 0), 0); }
  function cartTotal() { return MENU.reduce((n, m) => n + (S.cart[m.id] || 0) * m.price, 0); }

  function renderMenu() {
    menuGrid.innerHTML = MENU.map(m => `
      <div class="m-card" data-id="${m.id}">
        <div class="m-art">${Art.icon(m.id, 'card')}</div>
        <div class="m-name"><span>${m.name}</span><span class="m-tag ${m.tagCls}">${m.tag}</span></div>
        <div class="m-row">
          <span class="m-price">¥${m.price}</span>
          <div class="m-step zero">
            <button class="step-btn minus" id="minus-${m.id}" data-act="minus" aria-label="${m.name} 减一份">−</button>
            <span class="m-qty">0</span>
            <button class="step-btn plus" id="plus-${m.id}" data-act="plus" aria-label="${m.name} 加一份">+</button>
          </div>
        </div>
      </div>`).join('');
  }

  function refreshCart() {
    const total = cartTotal();
    MENU.forEach(m => {
      const card = menuGrid.querySelector(`.m-card[data-id="${m.id}"]`);
      const qty = S.cart[m.id] || 0;
      card.querySelector('.m-qty').textContent = qty;
      card.querySelector('.m-step').classList.toggle('zero', qty === 0);
      const can = qty < m.limit && total + m.price <= BUDGET;
      card.querySelector('.plus').classList.toggle('off', !can);
      card.querySelector('.minus').classList.toggle('off', qty === 0);
    });
    const n = cartCount();
    if (n === 0) {
      cartChips.innerHTML = '<span class="cart-empty">先选点吃的吧～</span>';
      cartCountEl.textContent = '还没选东西';
    } else {
      cartChips.innerHTML = MENU.filter(m => S.cart[m.id] > 0)
        .map(m => `<span class="cart-chip">${m.name} <b>×${S.cart[m.id]}</b></span>`).join('');
      cartCountEl.textContent = `已选 ${n} 件`;
    }
    cartTotalEl.textContent = `¥${total}`;
    confirmBtn.classList.toggle('off', n === 0);
  }

  function deny(card, msg) {
    Snd.blocked(); showToast(msg);
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  }

  menuGrid.addEventListener('click', e => {
    const btn = e.target.closest('.step-btn');
    if (!btn) return;
    const card = btn.closest('.m-card');
    const id = card.dataset.id, m = MENU_BY[id];
    const qty = S.cart[id] || 0;
    if (btn.dataset.act === 'plus') {
      if (qty >= m.limit) { deny(card, '每样最多点 2 份哦～'); return; }
      if (cartTotal() + m.price > BUDGET) { deny(card, '超过 50 块啦！'); return; }
      S.cart[id] = qty + 1; Snd.add(); refreshCart();
      card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump');
    } else {
      if (qty <= 0) return;
      S.cart[id] = qty - 1; Snd.remove(); refreshCart();
    }
  });

  confirmBtn.addEventListener('click', () => {
    if (cartCount() === 0) {
      showToast('先选点吃的吧～'); Snd.blocked();
      confirmBtn.classList.remove('shake'); void confirmBtn.offsetWidth; confirmBtn.classList.add('shake');
      return;
    }
    S.order = [];
    MENU.forEach(m => { for (let i = 0; i < S.cart[m.id]; i++) S.order.push(m.id); });
    Snd.confirm();
    startMap();
  });

  /* ============================================================
     PHONE — map / delivery
     ============================================================ */
  const MAP_STAGES = [
    { status: '商家制作中…', sub: '预计 12:30 送达', tip: '🍔 厨师正在做汉堡…' },
    { status: '骑手已取餐！', sub: '马上出发', tip: '🛵 骑手拿到外卖啦！' },
    { status: '正在配送中…', sub: '预计 12:30 送达', tip: '🛵 外卖正在飞奔而来…' },
    { status: '到达小区啦！', sub: '马上到你家门口', tip: '🏠 到小区啦，准备开门！' }
  ];
  const mapTip = mapView.querySelector('.map-tip');
  let pathLen = 0;
  function pathPoint(p) {
    if (!pathLen) pathLen = routePath.getTotalLength();
    return routePath.getPointAtLength(clamp(p, 0, 1) * pathLen);
  }

  function startMap() {
    Snd.whoosh();
    Snd.setDuck(0.55);
    setScene('map');
    S.mapT = 0; S.mapStage = -1; S.clockMin = 0; S.mapDone = false;
    S.mapBeat = -1; S.mapTapIdx = 0;
    S.mapTaps = [];
    for (let slot = 0.7; slot < 9; slot += 1.6) for (const d of [0, 0.11, 0.22, 0.34]) S.mapTaps.push(slot + d);
    pClock.textContent = '12:00';
    mapView.dataset.stage = '';
    mapBar.style.width = '0%';
    mapStatus.textContent = MAP_STAGES[0].status;
    mapSub.textContent = MAP_STAGES[0].sub;
    mapTip.textContent = MAP_STAGES[0].tip;
    stepEls.forEach(el => el.classList.remove('on', 'done'));
    const pt = pathPoint(0.02);
    rider.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
    // restart the kitchen build animation from the top
    void mapSvg.getBoundingClientRect();
    setMapStage(0);
  }

  function setMapStage(stage) {
    S.mapStage = stage;
    mapView.dataset.stage = String(stage);
    const info = MAP_STAGES[stage];
    mapStatus.textContent = info.status;
    mapSub.textContent = info.sub;
    mapTip.textContent = info.tip;
    stepEls.forEach((el, i) => {
      el.classList.toggle('on', i === stage);
      el.classList.toggle('done', i < stage);
    });
    if (stage === 3) Snd.arrive();
  }

  function tickMap(dt) {
    S.mapT = Math.min(10, S.mapT + dt);
    const t = S.mapT;
    const stage = t < 2.2 ? 0 : t < 4.2 ? 1 : t < 8.4 ? 2 : 3;
    if (stage !== S.mapStage) setMapStage(stage);

    const mins = Math.floor(t / 10 * 30);
    if (mins !== S.clockMin) {
      S.clockMin = mins;
      pClock.textContent = '12:' + String(mins).padStart(2, '0');
    }
    mapBar.style.width = (t / 10 * 100).toFixed(1) + '%';

    // waiting sounds: clock tick-tock + impatient finger drumming
    const beat = Math.floor(t / 0.5);
    if (beat !== S.mapBeat && t < 9.9) { S.mapBeat = beat; Snd.tick(beat % 2 === 0); }
    while (S.mapTapIdx < S.mapTaps.length && S.mapTaps[S.mapTapIdx] <= t) { S.mapTapIdx += 1; Snd.tap(); }

    if (stage >= 1 && stage <= 3) {
      let p = 1;
      if (stage === 1) p = 0.02;
      else if (stage === 2) p = 0.02 + (t - 4.2) / (8.4 - 4.2) * 0.98;
      const pt = pathPoint(p);
      const bob = stage === 2 ? Math.sin(t * 17) * 2.2 : 0;
      rider.style.transform = `translate(${pt.x}px, ${pt.y + bob}px)`;
    }
    if (t >= 10 && !S.mapDone) finishMap();
  }

  function finishMap() {
    S.mapDone = true;
    Snd.setDuck(1);
    S.clockMin = 30;
    pClock.textContent = '12:30';
    mapBar.style.width = '100%';
    setScene('door');
    startDoor();
  }

  /* ============================================================
     DOORWAY
     ============================================================ */
  function startDoor() {
    Timers.clear(); clearBubbles();
    scDoor.classList.remove('open', 'ringing', 'offering');
    bagOffer.classList.remove('taken');
    S.offering = false; S.bagTaken = false;
    Snd.whoosh();
    cueHide();
    scDoor.classList.add('ringing');
    Snd.doorbell();
    bubble('叮咚～', 258, 178, 'ding', 1300);
    Timers.set(() => scDoor.classList.remove('ringing'), 1500);
    Timers.set(() => scDoor.classList.add('open'), 460);
    Timers.set(() => {
      bubble('您的外卖，请拿好！', 840, 150, 'note', 2600);
      cueShow('点一下外卖袋，接过来！');
      scDoor.classList.add('offering');
      S.offering = true;
    }, 1380);
  }

  function takeBag() {
    if (S.scene !== 'door' || !S.offering || S.bagTaken) return;
    S.bagTaken = true; S.offering = false;
    scDoor.classList.remove('offering');
    bagOffer.classList.add('taken');
    Snd.rustle();
    cueHide();
    bubble('祝您用餐愉快！', 850, 150, 'note', 1900);
    Timers.set(() => { scDoor.classList.remove('open'); Snd.click(); }, 430);
    Timers.set(goTable, 1180);
  }
  bagOffer.addEventListener('click', takeBag);

  /* ============================================================
     TABLE — arms, hands and tweens
     ============================================================ */
  const Ease = {
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    inOutQuad: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
  };
  let tweens = [];
  function tween(dur, ease, fn, done) {
    tweens.push({ t: 0, dur, ease, fn, done });
  }
  function cancelTweens() { tweens = []; }
  function updateTweens(dt) {
    if (!tweens.length) return;
    const list = tweens; tweens = [];
    for (const tw of list) {
      tw.t += dt;
      const u = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ease(u), u);
      if (u >= 1) { if (tw.done) tw.done(); }
      else tweens.push(tw);
    }
  }

  function paintHands() {
    for (const side of ['L', 'R']) {
      const sh = SHOULDER[side], h = S.hands[side], e = armEls[side];
      const mx = (sh.x + h.x) / 2, my = (sh.y + h.y) / 2 + 34;
      const d = `M${sh.x} ${sh.y} Q${mx} ${my} ${h.x} ${h.y}`;
      e.outline.setAttribute('d', d);
      e.sleeve.setAttribute('d', d);
      e.hand.style.transform = `translate(${h.x}px, ${h.y}px)`;
    }
  }
  function setRestHands() {
    S.hands.L = { ...REST.L }; S.hands.R = { ...REST.R };
    paintHands();
  }
  function setHandsLerp(from, to, u) {
    S.hands.L = { x: lerp(from.L.x, to.L.x, u), y: lerp(from.L.y, to.L.y, u) };
    S.hands.R = { x: lerp(from.R.x, to.R.x, u), y: lerp(from.R.y, to.R.y, u) };
    paintHands();
  }
  /** Where the hands sit for a dish whose centre is (fx, fy). */
  function poseFor(act, fx, fy) {
    if (act.two) return { L: { x: fx - 42, y: fy + 18 }, R: { x: fx + 42, y: fy + 18 } };
    return act.side === 'L'
      ? { L: { x: fx + 4, y: fy + 26 }, R: null }
      : { L: null, R: { x: fx + 4, y: fy + 26 } };
  }
  function restTargets(pose) {
    return { L: pose.L || REST.L, R: pose.R || REST.R };
  }
  /** Move the held dish to (fx, fy); the holding hand(s) follow. */
  function setHeld(act, fx, fy) {
    const it = act.item;
    it.x = fx; it.y = fy;
    it.el.style.transform = `translate(${fx}px, ${fy}px)`;
    const pose = poseFor(act, fx, fy);
    S.hands.L = pose.L || { ...REST.L };
    S.hands.R = pose.R || { ...REST.R };
    paintHands();
  }

  /* ============================================================
     TABLE — scene setup
     ============================================================ */
  function goTable() {
    Timers.clear(); clearBubbles();
    cueHide();
    setScene('table');
    Snd.whoosh();
    startTable();
  }

  function redrawFood(item) {
    item.el.innerHTML = Art.food(item.kind, item.rem, item.total, item.uid, !item.held);
  }
  function placeFood(item, x, y) {
    item.x = x; item.y = y;
    item.el.style.transform = `translate(${x}px, ${y}px)`;
  }

  function startTable() {
    S.round += 1;
    cancelTweens();
    foodLayer.innerHTML = ''; heldLayer.innerHTML = ''; foodFx.innerHTML = '';
    S.foods = []; S.heat = 0; S.fire = false; S.lastKind = null; S.finished = false;
    S.action = null; S.burping = false;
    setRestHands();

    scTable.classList.remove('fire', 'sweat', 'burping');
    tGuy.setAttribute('class', '');
    faceRed.setAttribute('opacity', '0');
    heatFill.style.width = '0%';
    heatBox.classList.remove('hot', 'fire');

    S.order.forEach((id, i) => {
      const m = MENU_BY[id];
      const total = id === 'cola' ? m.sips : m.bites;
      const slot = SLOTS[i] || { x: 600, y: 640 };
      const uid = `${id}-${i}-r${S.round}`;
      const el = document.createElementNS(SVGNS, 'g');
      el.setAttribute('class', 'food pop');
      el.dataset.uid = uid;
      el.style.setProperty('--d', (i * 70) + 'ms');
      const item = { uid, kind: id, rem: total, total, slot, x: slot.x, y: slot.y, el, busy: false, held: false };
      el.innerHTML = Art.food(id, total, total, uid);
      el.style.transform = `translate(${slot.x}px, ${slot.y}px)`;
      foodLayer.appendChild(el);
      el.addEventListener('click', e => { e.stopPropagation(); startEat(item); });
      setTimeout(() => el.classList.remove('pop'), 560 + i * 70);
      S.foods.push(item);
    });
    updateHint();
  }

  /* ---------- mouth / face helpers ---------- */
  function mouthSet(mode, happy) {
    tGuy.classList.remove('mo-yum', 'mo-chew', 'mo-open', 'mo-o', 'mo-burp', 'mo-sip', 'eyes-happy');
    if (mode) tGuy.classList.add('mo-' + mode);
    if (happy) tGuy.classList.add('eyes-happy');
  }

  function crumbs(x, y, n) {
    const colors = ['#e8a04c', '#7cc45a', '#7a3b22', '#ffcf3f', '#fff3d9'];
    for (let i = 0; i < n; i++) {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', x + (Math.random() * 36 - 18));
      c.setAttribute('cy', y + (Math.random() * 18 - 9));
      c.setAttribute('r', (3 + Math.random() * 3).toFixed(1));
      c.setAttribute('fill', colors[i % colors.length]);
      c.setAttribute('class', 'crumb');
      c.style.setProperty('--dx', (Math.random() * 110 - 55).toFixed(0) + 'px');
      c.style.setProperty('--dy', (Math.random() * 80 - 60).toFixed(0) + 'px');
      foodFx.appendChild(c);
      setTimeout(() => c.remove(), 680);
    }
  }
  function steamPuffs() {
    for (let i = 0; i < 4; i++) {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', 600 + (Math.random() * 100 - 50));
      c.setAttribute('cy', 200 + (Math.random() * 60 - 30));
      c.setAttribute('r', 14 + Math.random() * 10);
      c.setAttribute('fill', '#ffffff');
      c.setAttribute('class', 'steam-puff');
      c.style.setProperty('--dx', (Math.random() * 50 - 25).toFixed(0) + 'px');
      c.style.setProperty('--dy', (-50 - Math.random() * 30).toFixed(0) + 'px');
      foodFx.appendChild(c);
      setTimeout(() => c.remove(), 820);
    }
  }

  function afterHeat() {
    const prevFire = S.fire;
    const nowFire = S.heat >= FIRE_AT;
    faceRed.setAttribute('opacity', (S.heat / 100 * 0.66).toFixed(3));
    heatFill.style.width = S.heat + '%';
    heatBox.classList.toggle('hot', S.heat >= 40 && !nowFire);
    heatBox.classList.toggle('fire', nowFire);
    scTable.classList.toggle('sweat', S.heat >= 40 && !nowFire);
    scTable.classList.toggle('fire', nowFire);
    S.fire = nowFire;
    if (nowFire && !prevFire) {
      Snd.fire();
      bubble('辣辣辣——！', 770, 190, 'fire', 1700);
      mouthSet('open', false);
      Timers.set(() => { if (S.fire && !S.finished && S.action) mouthSet('', false); }, 900);
    } else if (!nowFire && prevFire) {
      Snd.steam();
      steamPuffs();
      bubble('呼～得救了', 770, 190, 'note', 1500);
    }
  }

  function pulseHint(item) {
    S.foods.forEach(f => f.el.classList.toggle('hintPulse', !!item && f === item));
  }
  function updateHint() {
    if (S.scene !== 'table' || S.finished) { pulseHint(null); return; }
    const cola = S.foods.find(f => f.kind === 'cola' && f.rem > 0);
    const solids = S.foods.filter(f => f.kind !== 'cola' && f.rem > 0);
    const burger = solids.find(f => f.kind === 'burger');
    let rec = null, text = '';
    if (S.heat >= FIRE_AT) {
      if (cola) { rec = cola; text = '着火啦！快点可乐灭火！'; }
      else { rec = solids[0] || null; text = '没点可乐…只能硬扛啦！'; }
    } else if (S.lastKind === 'solid' && cola && S.heat >= 20) {
      rec = cola; text = '辣得脸都红了，点可乐喝一口解解辣～';
    } else if (S.lastKind === 'cola' && solids.length) {
      rec = burger || solids[0]; text = '再来一口！点一下吃的～';
    } else if (!solids.length && cola) {
      rec = cola; text = '点一下可乐，喝光它！';
    } else if (solids.length) {
      rec = burger || solids[0]; text = S.lastKind === 'solid' ? '再来一口！点一下吃的～' : '点一下吃的，他就自己拿起来吃！';
    } else if (cola) {
      rec = cola; text = '点一下可乐，喝光它！';
    }
    pulseHint(rec);
    if (text) cueShow(text); else cueHide();
  }

  /* ============================================================
     TABLE — click a dish, he eats it by himself
     ============================================================ */
  function startEat(item) {
    if (S.scene !== 'table' || S.finished || S.action || !item || item.busy || item.rem <= 0) return;
    const kind = item.kind;
    const two = !!TWO_HAND[kind];
    const side = two ? null : (item.slot.x < 560 ? 'L' : 'R');
    const act = { item, kind, two, side };
    S.action = act;
    item.busy = true;
    pulseHint(null);
    item.el.classList.remove('hintPulse');

    const fromHands = { L: { ...S.hands.L }, R: { ...S.hands.R } };
    const reachTo = restTargets(poseFor(act, item.slot.x, item.slot.y));
    Snd.click();
    // 1) hands reach for the dish
    tween(0.22, Ease.outCubic, u => setHandsLerp(fromHands, reachTo, u), () => {
      item.el.classList.add('held', 'bump');
      item.held = true;
      heldLayer.appendChild(item.el);
      redrawFood(item);
      Snd.pop();
      if (kind === 'cola') eatDrink(act); else eatSolid(act);
    });
  }

  function eatSolid(act) {
    const { item, kind } = act;
    const m = MENU_BY[kind];
    const from = { x: item.slot.x, y: item.slot.y };
    const to = { x: MOUTH.x, y: MOUTH.y - 6 };
    mouthSet('open', false);
    // 2) lift it to the mouth
    tween(0.28, Ease.inOutCubic,
      u => setHeld(act, lerp(from.x, to.x, u), lerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 8),
      () => {
        // bite
        item.rem -= 1;
        S.lastKind = 'solid';
        S.heat = clamp(S.heat + m.heat, 0, MAX_HEAT);
        Snd.chomp();
        crumbs(MOUTH.x + (Math.random() * 36 - 18), MOUTH.y + 16, item.rem === 0 ? 8 : 5);
        redrawFood(item);
        item.el.classList.remove('bump'); void item.el.offsetWidth; item.el.classList.add('bump');
        mouthSet(m.heat > 0 ? 'yum' : 'chew', true);
        afterHeat(); updateHint();
        if (item.rem <= 0) item.el.classList.add('untouchable');
        // 3) chew at the mouth
        tween(0.28, Ease.inOutQuad, u => {
          setHeld(act, to.x, to.y + Math.sin(u * Math.PI * 2) * 4);
        }, () => {
          // 4) put it back on the table
          tween(0.28, Ease.inOutCubic,
            u => setHeld(act, lerp(to.x, from.x, u), lerp(to.y, from.y, u) - Math.sin(u * Math.PI) * 8),
            () => placeDown(act, from));
        });
      });
  }

  function eatDrink(act) {
    const { item } = act;
    const from = { x: item.slot.x, y: item.slot.y };
    // cup sits low: the straw tip lands right at his mouth
    const to = { x: MOUTH.x - 8, y: MOUTH.y + 68 };
    mouthSet('sip', true);
    // 2) lift the cup to the mouth
    tween(0.26, Ease.inOutCubic, u => setHeld(act, lerp(from.x, to.x, u), lerp(from.y, to.y, u)), () => {
      // 3) tip the cup and sip
      item.el.classList.add('sipping');
      Snd.sip();
      tween(0.22, Ease.inOutQuad, u => setHeld(act, to.x, to.y - Math.sin(u * Math.PI) * 3), () => {
        Snd.gulp();
        item.rem -= 1;
        S.lastKind = 'cola';
        S.heat = clamp(S.heat + MENU_BY.cola.heat, 0, MAX_HEAT);
        redrawFood(item);
        afterHeat(); updateHint();
        if (item.rem <= 0) item.el.classList.add('untouchable');
        tween(0.2, Ease.inOutQuad, u => setHeld(act, to.x, to.y), () => {
          // 4) straighten up and put it back
          item.el.classList.remove('sipping');
          tween(0.16, Ease.inOutQuad, u => setHeld(act, to.x, to.y), () => {
            tween(0.26, Ease.inOutCubic, u => setHeld(act, lerp(to.x, from.x, u), lerp(to.y, from.y, u)), () => placeDown(act, from));
          });
        });
      });
    });
  }

  function placeDown(act, from) {
    const item = act.item;
    setHeld(act, from.x, from.y);
    item.el.classList.remove('held', 'sipping', 'bump');
    item.held = false;
    redrawFood(item);
    foodLayer.appendChild(item.el);
    item.el.style.transform = `translate(${from.x}px, ${from.y}px)`;
    void item.el.offsetWidth; item.el.classList.add('bump');
    setTimeout(() => item.el.classList.remove('bump'), 360);
    Snd.click();
    // 5) hands return to rest
    const fromHands = { L: { ...S.hands.L }, R: { ...S.hands.R } };
    const rest = { L: { ...REST.L }, R: { ...REST.R } };
    tween(0.22, Ease.outCubic, u => setHandsLerp(fromHands, rest, u), () => {
      S.action = null; item.busy = false; mouthSet('', false); checkDone();
    });
  }

  function checkDone() {
    if (S.finished || S.scene !== 'table') return;
    if (S.foods.some(f => f.rem > 0)) return;
    finishMeal();
  }

  function orderSummary() {
    const counts = {};
    S.order.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
    return MENU.filter(m => counts[m.id]).map(m => `${m.name} ×${counts[m.id]}`).join(' · ');
  }

  function finishMeal() {
    S.finished = true; S.burping = true;
    pulseHint(null);
    cueHide();
    Timers.set(() => {
      scTable.classList.add('burping');
      mouthSet('burp', true);
      bubble('嗝～～', 768, 176, 'burp', 2300);
      Snd.burp();
      Snd.setDuck(0.35);
    }, 320);
    Timers.set(() => Snd.fanfare(), 1150);
    Timers.set(() => {
      finOrder.textContent = '本次点单：' + orderSummary();
      finaleEl.classList.add('show');
      Snd.setDuck(1);
    }, 1750);
  }

  /* ============================================================
     SOFA
     ============================================================ */
  function goSofa() {
    Timers.clear(); clearBubbles(); cueHide();
    setScene('sofa');
    S.sofaT = 0; S.sofaStep = 0;
    scSofa.classList.remove('growling', 'phoneout', 'hungry');
    Snd.setDuck(1);
  }

  function tickSofa(dt) {
    S.sofaT += dt;
    const t = S.sofaT;
    if (S.sofaStep === 0 && t >= 0.75) {
      S.sofaStep = 1;
      Snd.growl(1);
      scSofa.classList.add('growling', 'hungry');
      bubble('咕噜噜～', 606, 436, 'growl', 1300);
      Timers.set(() => scSofa.classList.remove('growling'), 900);
    }
    if (S.sofaStep === 1 && t >= 2.05) {
      S.sofaStep = 2;
      Snd.growl(0.8);
      scSofa.classList.add('growling');
      bubble('咕噜噜噜……', 606, 436, 'growl', 1000);
      Timers.set(() => scSofa.classList.remove('growling'), 700);
    }
    if (S.sofaStep === 2 && t >= 2.85) {
      S.sofaStep = 3;
      bubble('好饿啊！', 474, 206, 'hungry', 1300);
      scSofa.classList.add('phoneout');
      Snd.pop();
    }
    // let him stare at the phone hungrily for a second before the screen opens
    if (S.sofaStep === 3 && t >= 3.95) {
      S.sofaStep = 4;
      openOrder();
    }
  }

  function skipSofa() {
    if (S.scene !== 'sofa' || S.sofaStep >= 4) return;
    S.sofaStep = 4;
    clearBubbles();
    scSofa.classList.remove('growling');
    scSofa.classList.add('phoneout');
    Snd.click();
    openOrder();
  }

  function openOrder() {
    setScene('order');
    Snd.whoosh();
    cueHide();
    refreshCart();
  }

  /* ============================================================
     ROUND CONTROL
     ============================================================ */
  function resetRound() {
    Timers.clear(); clearBubbles(); cueHide();
    cancelTweens();
    Snd.setDuck(1);
    S.cart = Object.fromEntries(MENU.map(m => [m.id, 0]));
    S.order = []; S.finished = false; S.burping = false;
    S.heat = 0; S.fire = false; S.lastKind = null;
    S.foods = []; S.action = null;
    S.mapT = 0; S.mapStage = -1; S.clockMin = 0; S.mapDone = false;
    S.offering = false; S.bagTaken = false;

    foodLayer.innerHTML = ''; heldLayer.innerHTML = ''; foodFx.innerHTML = '';
    scTable.classList.remove('fire', 'sweat', 'burping');
    tGuy.setAttribute('class', '');
    faceRed.setAttribute('opacity', '0');
    heatFill.style.width = '0%';
    heatBox.classList.remove('hot', 'fire');
    setRestHands();

    scDoor.classList.remove('open', 'ringing', 'offering');
    bagOffer.classList.remove('taken');
    scSofa.classList.remove('growling', 'phoneout', 'hungry');

    mapView.dataset.stage = '';
    mapBar.style.width = '0%';
    pClock.textContent = '12:00';
    stepEls.forEach(el => el.classList.remove('on', 'done'));

    finaleEl.classList.remove('show');
    refreshCart();
  }

  /* ============================================================
     EVENTS
     ============================================================ */
  startBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (S.started) return;
    S.started = true;
    Snd.init(); Snd.jingleStart();
    game.classList.remove('intro');
    resetRound();
    goSofa();
  });

  againBtn.addEventListener('click', e => {
    e.stopPropagation();
    Snd.init(); Snd.pop();
    resetRound();
    goSofa();
  });

  muteBtn.addEventListener('click', e => {
    e.stopPropagation();
    Snd.init(); Snd.setMuted(!Snd.muted); Snd.click();
    paintMute();
  });
  function paintMute() { muteBtn.classList.toggle('muted', Snd.muted); }

  game.addEventListener('click', e => {
    if (e.target.closest('#startBtn,#muteBtn,#againBtn,#titleCard,#phone,#finale,#bagOffer')) return;
    if (S.started && S.scene === 'sofa') skipSofa();
  });

  window.addEventListener('resize', fit);

  /* ============================================================
     LOOP + INIT
     ============================================================ */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.started) {
      updateTweens(dt);
      if (S.scene === 'sofa') tickSofa(dt);
      else if (S.scene === 'map') tickMap(dt);
    }
    requestAnimationFrame(frame);
  }

  fit();
  game.classList.add('intro');
  renderMenu();
  refreshCart();
  paintMute();
  setRestHands();
  requestAnimationFrame(frame);

  /* ---------- debug / test hooks ---------- */
  window.__takeout = {
    get S() { return S; },
    get scene() { return S.scene; },
    get menu() { return MENU; },
    get cart() { return { ...S.cart }; },
    get total() { return cartTotal(); },
    get count() { return cartCount(); },
    get foods() {
      return S.foods.map(f => ({ uid: f.uid, kind: f.kind, rem: f.rem, total: f.total, x: f.x, y: f.y, slot: f.slot, busy: f.busy, held: f.held }));
    },
    get heat() { return S.heat; },
    get fire() { return S.fire; },
    get mapInfo() { return { t: S.mapT, stage: S.mapStage, clock: S.clockMin, stageName: S.mapStage >= 0 ? MAP_STAGES[S.mapStage].status : '' }; },
    mouth: MOUTH,
    toClient
  };
})();
