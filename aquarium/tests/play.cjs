// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Run after ./build.sh: node tests/play.cjs   (PW_CHANNEL=chrome uses the installed Chrome)
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function play() {
  const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);
    await page.waitForTimeout(300);

    const mouse = page.mouse;
    const state = () => page.evaluate(() => ({
      step: __tank.step, phase: __tank.phase, won: __tank.won,
      sandErr: __tank.sand.err, poured: __tank.sand.poured,
      placed: __tank.placed, water: __tank.waterLevel,
      fish: __tank.fish, pellets: __tank.pellets
    }));
    const slot = id => page.evaluate(i => __tank.slotRects[i], id);
    const dragTo = async (id, x, y) => {
      const s = await slot(id);
      assert.ok(s, `slot ${id} exists`);
      await mouse.move(s.cx, s.cy);
      await mouse.down();
      await mouse.move(x, y, { steps: 10 });
      await mouse.up();
      await page.waitForTimeout(60);
    };

    // ---- Step 1: empty tank, pour gravel, brush a front-low/back-high slope
    let s = await state();
    assert.equal(s.step, 1);
    assert.equal(s.phase, 'pour');
    assert.equal(s.placed.woods.length + s.placed.stones.length + s.placed.plants.length, 0);
    assert.equal(await page.locator('#clList li.active .cl-label').textContent(), '倒底砂');
    await page.locator('#muteBtn').click();
    assert.equal(await page.locator('#muteBtn.muted').count(), 1, 'mute toggles on');
    await page.locator('#muteBtn').click();
    assert.equal(await page.locator('#muteBtn.muted').count(), 0, 'mute toggles off');

    const bag = await slot('sandbag');
    await mouse.move(bag.cx, bag.cy);
    await mouse.down();
    await mouse.move(600, 250, { steps: 12 });
    await page.waitForFunction(() => __tank.phase === 'brush', null, { timeout: 6000 });
    await mouse.up();
    await page.waitForTimeout(120);
    s = await state();
    assert.ok(s.poured >= 3.4, 'gravel bag emptied');
    assert.ok(s.sandErr.maxB > 8, 'freshly poured gravel is lumpy');
    assert.equal(await page.locator('#toast.show').count(), 1);

    const brush = await slot('brush');
    await mouse.move(brush.cx, brush.cy);
    await mouse.down();
    await mouse.move(350, 500, { steps: 8 });
    for (let pass = 0; pass < 12; pass++) {
      await mouse.move(pass % 2 === 0 ? 825 : 350, 500, { steps: 30 });
      if ((await state()).step === 2) break;
    }
    await mouse.up();
    await page.waitForFunction(() => __tank.step === 2);
    s = await state();
    assert.ok(s.sandErr.avgB < 2 && s.sandErr.avgF < 1.5, 'slope brushed flat');

    // ---- Step 2: two branches + four pebbles
    const drops = [['wood0', 450, 470], ['wood1', 700, 480],
      ['stone0', 390, 535], ['stone1', 530, 545], ['stone2', 645, 545], ['stone3', 790, 520]];
    await dragTo('wood0', 450, 470);
    // a placed branch can be picked up and adjusted before the step ends
    await mouse.move(460, 455);
    await mouse.down();
    await mouse.move(430, 505, { steps: 10 });
    await mouse.up();
    await page.waitForTimeout(60);
    assert.equal((await state()).placed.woods.includes('wood0'), true, 'placed wood can be moved');
    for (const [id, x, y] of drops.slice(1)) await dragTo(id, x, y);
    await page.waitForFunction(() => __tank.step === 3);
    s = await state();
    assert.equal(s.placed.woods.length, 2);
    assert.equal(s.placed.stones.length, 4);
    assert.equal(await page.locator('#clList li.done').count(), 2);

    // ---- Step 3: plants only stick to the wood
    const anchors = await page.evaluate(() => __tank.anchorPoints());
    await dragTo('plant0', 610, 560);
    s = await state();
    assert.equal(s.placed.plants.length, 0, 'plant rejected off the wood');
    assert.match(await page.locator('#toast').textContent(), /木头/);
    for (let i = 0; i < 3; i++) await dragTo('plant' + i, anchors[i].x, anchors[i].y);
    await page.waitForFunction(() => __tank.step === 4);
    assert.equal((await state()).placed.plants.length, 3);

    // ---- Step 4: pour water until full
    const bucket = await slot('bucket');
    await mouse.move(bucket.cx, bucket.cy);
    await mouse.down();
    await mouse.move(600, 250, { steps: 12 });
    await page.waitForFunction(() => __tank.waterLevel > 0.25, null, { timeout: 4000 });
    await page.waitForFunction(() => __tank.waterLevel >= 1, null, { timeout: 7000 });
    await mouse.up();
    await page.waitForFunction(() => __tank.step === 5);

    // ---- Step 5: fish bag pours four fish that start swimming
    await dragTo('fishbag', 600, 220);
    await page.waitForFunction(() => __tank.step === 6, null, { timeout: 6000 });
    await page.waitForFunction(() => __tank.fish.length === 4 && __tank.fish.every(f => f.state === 'swim'), null, { timeout: 4000 });
    s = await state();
    assert.equal(new Set(s.fish.map(f => f.idx)).size, 4);
    const p0 = await page.evaluate(() => __tank.fish.map(f => [f.x, f.y]));
    await page.waitForTimeout(500);
    const p1 = await page.evaluate(() => __tank.fish.map(f => [f.x, f.y]));
    assert.ok(p0.some(([x, y], i) => Math.hypot(p1[i][0] - x, p1[i][1] - y) > 5), 'fish swim on their own');

    // ---- Step 6: exactly four pellets (3 clicks + 1 drag), one per fish
    for (const x of [460, 560, 650]) {
      await mouse.move(x, 320);
      await mouse.down();
      await mouse.up();
      await page.waitForTimeout(120);
    }
    s = await state();
    assert.equal(s.pellets.spawned, 3);
    assert.equal(await page.locator('#traySlots [data-drag-id="pellet"]').count(), 1, 'jar still draggable');
    await dragTo('pellet', 730, 330);
    s = await state();
    assert.equal(s.pellets.spawned, 4);
    assert.equal(await page.locator('#traySlots [data-drag-id="pellet"]').count(), 0, 'jar is empty');
    // extra clicks must not add a fifth pellet
    await mouse.move(500, 330);
    await mouse.down();
    await mouse.up();
    assert.equal((await state()).pellets.spawned, 4, 'no extra food');

    await page.waitForFunction(() => __tank.won, null, { timeout: 12000 });
    s = await state();
    assert.equal(s.step, 7);
    assert.equal(s.pellets.eaten, 4);
    assert.ok(s.fish.every(f => f.fed && f.size > 1.6), 'every fish ate one pellet and grew big');
    assert.equal(await page.locator('#winOverlay.show').count(), 1);
    assert.equal(await page.locator('#winOverlay .win-title').textContent(), '通关啦！');
    assert.equal(await page.locator('#checklist li.done').count(), 6);

    // ---- Replay resets to the empty tank
    await page.locator('#replayBtn').click();
    await page.waitForTimeout(300);
    s = await state();
    assert.equal(s.step, 1);
    assert.equal(s.phase, 'pour');
    assert.equal(s.won, false);
    assert.equal(s.water, 0);
    assert.equal(s.fish.length, 0);
    assert.equal(s.placed.woods.length + s.placed.stones.length + s.placed.plants.length, 0);
    assert.equal(await page.locator('#winOverlay.show').count(), 0);
    assert.equal(await page.locator('#clList li.active .cl-label').textContent(), '倒底砂');

    assert.deepEqual(errors, []);
    console.log('aquarium: all checks passed');
  } finally {
    await browser.close();
  }
}
play().catch(e => { console.error(e); process.exit(1); });
