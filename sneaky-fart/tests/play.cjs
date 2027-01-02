// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Run after ./build.sh: node tests/play.cjs
// Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome instead of the bundled Chromium.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function play() {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);

    const state = () => page.evaluate(() => __fart.state);
    const info = () => page.evaluate(() => ({
      farts: __fart.farts, heard: __fart.heard, meter: __fart.meter,
      cause: __fart.cause, car: __fart.car, bubble: __fart.bubble,
      jia: __fart.jiaClasses, yi: __fart.yiClasses
    }));
    const fresh = async () => {
      await page.evaluate(() => { __fart.start(); __fart.clearCar(); });
      await page.waitForFunction(() => __fart.state === 'play');
    };
    const mistake = () => page.evaluate(() => { __fart.clearCar(); __fart.press(); });
    const sneak = () => page.evaluate(() => { __fart.placeCar(600); __fart.press(); __fart.clearCar(); });

    // Title waits for the player; only the control hint is shown, no rule chips.
    assert.equal(await state(), 'title');
    assert.equal(await page.locator('#titleCard').isVisible(), true);
    assert.equal(await page.locator('#fartCount').textContent(), '0 / 10');
    assert.equal(await page.locator('#startBtn').textContent(), '开始憋屁');
    assert.equal(await page.locator('#titleCard .tc-list').count(), 0, 'rule list removed from title');
    assert.equal((await page.locator('#titleCard .tc-tip').textContent()).trim(), '空格 / 点击屏幕 = 放屁');
    assert.ok(!(await page.locator('#titleCard').textContent()).includes('乙'), 'no 乙 on the title card');

    // Difficulty picker exists on both the title card and the restart banner.
    assert.equal(await page.locator('#titleCard .diff-btn').count(), 2);
    assert.equal(await page.locator('#banner .diff-btn').count(), 2);
    assert.equal(await page.locator('#titleCard .diff-btn.selected').getAttribute('data-diff'), 'normal');
    assert.equal(await page.evaluate(() => __fart.difficulty), 'normal');
    await page.locator('#titleCard .diff-btn[data-diff="hell"]').click();
    assert.equal(await page.evaluate(() => __fart.difficulty), 'hell');
    assert.equal(await page.evaluate(() => __fart.redWindow), 0.1);
    assert.equal(await page.locator('#titleCard .diff-btn.selected').getAttribute('data-diff'), 'hell');
    const hellEdge = await page.evaluate(() => ({
      half: __fart.redHalf,
      edgeIn: __fart.dbAt(600 + __fart.redHalf - 0.3),
      edgeOut: __fart.dbAt(600 + __fart.redHalf + 0.3),
      peak: __fart.dbAt(600)
    }));
    assert.ok(Math.abs(hellEdge.half - 22.5) < 1e-9, 'hell window is 0.1 s');
    assert.ok(hellEdge.edgeIn >= 90 && hellEdge.edgeOut < 90, 'hell red starts at the 0.1 s edge');
    assert.ok(Math.abs(hellEdge.peak - 120) < 1e-9, 'hell peak still 120 dB');
    await page.locator('#titleCard .diff-btn[data-diff="normal"]').click();
    assert.equal(await page.evaluate(() => __fart.difficulty), 'normal');
    assert.equal(await page.locator('#titleCard .diff-btn.selected').getAttribute('data-diff'), 'normal');

    // Start button begins play.
    await page.locator('#startBtn').click({ force: true });
    await page.waitForFunction(() => __fart.state === 'play');
    await page.waitForSelector('#titleCard', { state: 'hidden' });

    // Constants follow the agreed rules.
    const C = await page.evaluate(() => __fart.constants);
    assert.equal(C.TOTAL_FARTS, 10);
    assert.equal(C.MAX_HEARD, 2);
    assert.equal(C.METER_TIME, 10);
    assert.equal(C.SPAWN_GAP_MIN, 4);
    assert.equal(C.SPAWN_GAP_MAX, 6);
    assert.equal(C.DIFFICULTIES.normal.window, 0.3);
    assert.equal(C.DIFFICULTIES.hell.window, 0.1);
    const redHalf = await page.evaluate(() => __fart.redHalf);
    assert.ok(Math.abs((redHalf * 2) / C.CAR_SPEED - 0.3) < 1e-9, 'red window is 0.3 s');
    assert.deepEqual([C.QUIET_DB, C.MAX_DB, C.GREEN_DB, C.RED_DB], [30, 120, 60, 90]);
    // Decibel curve: 30 when quiet, 120 at the peak, 90 exactly at the red-window edge.
    const db = x => page.evaluate(v => __fart.dbAt(v), x);
    const dbs = {
      quiet: await db(1500), far: await db(-400), edgeIn: await db(600 + redHalf - 0.5),
      edgeOut: await db(600 + redHalf + 0.5), peak: await db(600)
    };
    assert.ok(Math.abs(dbs.quiet - 30) < 1e-9, 'quiet is 30 dB');
    assert.ok(Math.abs(dbs.far - 30) < 1e-9, 'no car is 30 dB');
    assert.ok(dbs.edgeIn >= 90 && dbs.edgeOut < 90, 'red starts at the 0.3 s window edge');
    assert.ok(Math.abs(dbs.peak - 120) < 1e-9, 'peak is 120 dB');
    assert.equal(await page.locator('#nowCue').count(), 0, '放 cue text is removed');
    assert.equal(await page.locator('#noiseValue').textContent(), '30');
    assert.equal(await page.locator('#noiseFill').getAttribute('fill'), '#5FD068');

    // A silent fart (no car) is heard: 1st time the guy glances, bubble 嗯？
    await page.evaluate(() => __fart.setMeter(0.6));
    await mistake();
    let a = await info();
    assert.equal(a.farts, 1);
    assert.equal(a.heard, 1);
    assert.ok(a.meter < 0.02, 'fart empties the meter');
    assert.equal(a.bubble, '嗯？');
    assert.ok(/\bglance\b/.test(a.yi), 'he glances after hearing once');
    assert.equal(await page.locator('#anger0.filled').count(), 1);
    assert.equal(await page.locator('#anger1.filled').count(), 0);
    assert.equal(await page.locator('#fartCount').textContent(), '1 / 10');

    // Red-zone boundary: 65px off peak is covered, 70px off is heard.
    await fresh();
    await page.evaluate(() => { __fart.placeCar(665); __fart.press(); __fart.clearCar(); });
    a = await info();
    assert.equal(a.farts, 1);
    assert.equal(a.heard, 0, 'inside the 0.3 s window is sneaky');
    await page.evaluate(() => { __fart.placeCar(670); __fart.press(); __fart.clearCar(); });
    a = await info();
    assert.equal(a.farts, 2);
    assert.equal(a.heard, 1, 'just outside the window is heard');
    await page.waitForFunction(() => __fart.bubble === null, null, { timeout: 2500 });

    // Decibel meter colors: green < 60, yellow 60-90, red >= 90 (with pink card).
    await fresh();
    await page.evaluate(() => __fart.placeCar(1000));
    await page.waitForTimeout(45);
    assert.equal(await page.locator('#noiseFill').getAttribute('fill'), '#5FD068', 'green below 60 dB');
    await page.evaluate(() => __fart.placeCar(720));
    await page.waitForTimeout(45);
    assert.equal(await page.locator('#noiseFill').getAttribute('fill'), '#FFC93C', 'yellow 60-90 dB');
    assert.ok(!/red/.test(await page.locator('#noiseCard').getAttribute('class')), 'card not red in yellow zone');
    await page.evaluate(() => __fart.clearCar());
    await page.waitForTimeout(60);
    assert.equal(await page.locator('#noiseValue').textContent(), '30', 'quiet again at 30 dB');
    assert.equal(await page.locator('#noiseFill').getAttribute('fill'), '#5FD068');

    // A loud red-zone car covers the next fart; meter empties and no reaction.
    await page.evaluate(() => __fart.placeCar(600));
    await page.waitForTimeout(50);
    assert.ok(/red/.test(await page.locator('#noiseCard').getAttribute('class')), 'noise card turns red');
    assert.equal(await page.locator('#noiseFill').getAttribute('fill'), '#FF4D4D', 'bar turns red at >= 90 dB');
    assert.equal(await page.locator('#noiseValue').getAttribute('fill'), '#FF4D4D', 'number turns red');
    const noiseW = await page.locator('#noiseFill').getAttribute('width');
    assert.ok(parseFloat(noiseW) > 200, 'meter high in red zone');
    const noiseNum = parseInt(await page.locator('#noiseValue').textContent(), 10);
    assert.ok(noiseNum >= 90 && noiseNum <= 120, `red-zone dB reads ${noiseNum}`);
    await sneak();
    a = await info();
    assert.equal(a.farts, 1);
    assert.equal(a.heard, 0, 'sneaky fart is not heard');
    assert.ok(a.meter < 0.02);
    await page.waitForTimeout(100);
    assert.ok(!/red/.test(await page.locator('#noiseCard').getAttribute('class')), 'red flash ends after the car passes');
    assert.equal(await page.locator('#noiseValue').textContent(), '30');

    // 2nd heard: he gets angry with fire on his head; persists.
    await fresh();
    await mistake();
    await mistake();
    a = await info();
    assert.equal(a.farts, 2);
    assert.equal(a.heard, 2);
    assert.equal(a.bubble, '哼！！');
    assert.ok(/\bangry\b/.test(a.yi), 'he is angry after the 2nd mistake');
    assert.equal(await page.locator('#anger1.filled').count(), 1);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#yi .yi-fire')).visibility), 'visible');

    // Meter fills at 1/10 per second; face turns redder as it fills.
    await fresh();
    await page.evaluate(() => __fart.setMeter(0.1));
    await page.waitForTimeout(60);
    const faceLo = await page.evaluate(() => document.getElementById('jiaFace').getAttribute('fill'));
    const wLo = parseFloat(await page.locator('#meterFill').getAttribute('width'));
    const m1 = await page.evaluate(() => __fart.meter);
    await page.waitForTimeout(600);
    const m2 = await page.evaluate(() => __fart.meter);
    assert.ok(m2 - m1 > 0.04 && m2 - m1 < 0.08, `meter fills ~0.06 in 0.6s (got ${(m2 - m1).toFixed(3)})`);
    await page.evaluate(() => __fart.setMeter(0.9));
    await page.waitForTimeout(80);
    const faceHi = await page.evaluate(() => document.getElementById('jiaFace').getAttribute('fill'));
    const wHi = parseFloat(await page.locator('#meterFill').getAttribute('width'));
    assert.notEqual(faceHi, faceLo, 'face gets redder');
    assert.ok(wHi > wLo + 100, 'meter bar grows');
    assert.ok(/\bdanger\b/.test(await page.locator('#meterCard').getAttribute('class')), 'meter card warns when nearly full');

    // Pain face morphs continuously: eyes squeeze, mouth grits, brows worry, sweat & tear grow.
    const painSample = async () => page.evaluate(() => ({
      squeeze: parseFloat(document.getElementById('jiaEyesSqueeze').getAttribute('opacity')),
      openMouth: parseFloat(document.getElementById('jiaMouthOpen').getAttribute('opacity')),
      grit: parseFloat(document.getElementById('jiaMouthGrit').getAttribute('opacity')),
      sweat: parseFloat(document.getElementById('jiaSweat1').getAttribute('opacity')),
      tear: parseFloat(document.getElementById('jiaTear').getAttribute('opacity')),
      brow: parseFloat(document.getElementById('jiaBrows').getAttribute('opacity'))
    }));
    await fresh();
    const pain = [];
    for (const v of [0.1, 0.35, 0.6, 0.9]) {
      await page.evaluate(m => __fart.setMeter(m), v);
      await page.waitForTimeout(70);
      pain.push(await painSample());
    }
    for (let i = 1; i < pain.length; i++) {
      assert.ok(pain[i].squeeze > pain[i - 1].squeeze, 'eyes squeeze progressively');
      assert.ok(pain[i].openMouth < pain[i - 1].openMouth, 'mouth closes progressively');
      assert.ok(pain[i].grit > pain[i - 1].grit, 'gritted teeth grow progressively');
      assert.ok(pain[i].sweat >= pain[i - 1].sweat, 'sweat grows progressively');
      assert.ok(pain[i].tear >= pain[i - 1].tear, 'tear grows progressively');
      assert.ok(pain[i].brow >= pain[i - 1].brow, 'brows furrow progressively');
    }
    assert.ok(pain[1].squeeze > 0.05 && pain[1].squeeze < 0.95, 'mid meter is an in-between pain face, not a hard switch');
    assert.ok(pain[2].sweat > 0 && pain[2].sweat < 1, 'sweat fades in gradually');
    assert.ok(pain[3].tear > 0, 'tear wells up near full meter');

    // Letting the meter fill up launches the farter into the sky.
    await page.evaluate(() => __fart.setMeter(0.97));
    await page.waitForFunction(() => __fart.state === 'lose', null, { timeout: 2000 });
    a = await info();
    assert.equal(a.cause, 'burst');
    assert.ok(/\bfly-burst\b/.test(a.jia), 'farter flies off after holding too long');
    await page.waitForSelector('#banner.show');
    assert.equal(await page.locator('#bnMsg').textContent(), '噗——！被自己的屁顶飞啦！');
    await page.waitForSelector('#banner.ready');
    // Space restarts once the banner is ready.
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __fart.state === 'play');
    a = await info();
    assert.deepEqual([a.farts, a.heard], [0, 0]);
    assert.ok(a.meter < 0.02);
    assert.equal(await page.locator('#banner.show').count(), 0);
    assert.equal(await page.locator('#anger0.filled').count(), 0);

    // Cars arrive on their own roughly every 4-6 seconds and drive right to left.
    await page.evaluate(() => __fart.start());
    await page.waitForFunction(() => __fart.car !== null, null, { timeout: 2500 });
    const gap = await page.evaluate(() => __fart.nextCarIn);
    assert.ok(gap > 3.8 && gap <= 6.0, `next car in 4-6s (got ${gap.toFixed(2)})`);
    const x1 = (await info()).car.x;
    await page.waitForTimeout(150);
    const x2 = (await info()).car.x;
    assert.ok(x2 < x1 - 30, 'car drives right to left');
    await page.evaluate(() => __fart.clearCar());

    // 3rd heard: he dashes in and lands an uppercut; restart with the banner button.
    await fresh();
    await mistake();
    await mistake();
    await mistake();
    await page.waitForFunction(() => __fart.state === 'lose');
    a = await info();
    assert.equal(a.cause, 'punch');
    assert.equal(a.farts, 3);
    assert.ok(/\bpunch\b/.test(a.yi), 'he lunges at the farter');
    assert.ok(/\bfly-punch\b/.test(a.jia), 'farter is punched into the sky');
    assert.ok(await page.locator('#impactStar.go').count() === 1, 'impact star pops');
    // Uppercut choreography: he slides next to the farter and swings his fist upward.
    await page.waitForFunction(() => document.getElementById('yiArmArt').getAttribute('transform') === 'rotate(24.0)', null, { timeout: 1500 });
    const arm = await page.evaluate(() => ({
      body: document.querySelector('#yi .char-body').getAttribute('transform'),
      opacity: document.querySelector('#yi .yi-arm').style.opacity,
      rot: document.getElementById('yiArmArt').getAttribute('transform'),
      crossed: getComputedStyle(document.querySelector('#yi .yi-arms-crossed')).opacity
    }));
    assert.ok(/-125/.test(arm.body), 'he slides next to the farter');
    assert.equal(arm.opacity, '1', 'fist arm is shown during the punch');
    assert.equal(arm.rot, 'rotate(24.0)', 'arm swings up into the uppercut');
    assert.ok(parseFloat(arm.crossed) < 1, 'crossed arms hide during the punch');
    await page.waitForSelector('#banner.ready', { timeout: 3000 });
    assert.equal(await page.locator('#bnMsg').textContent(), '砰！被人一拳打上天啦！');
    const after = await page.evaluate(() => ({
      body: document.querySelector('#yi .char-body').getAttribute('transform'),
      armOpacity: document.querySelector('#yi .yi-arm').style.opacity,
      crossed: getComputedStyle(document.querySelector('#yi .yi-arms-crossed')).opacity
    }));
    assert.ok(/translate\(0\.0,0\)/.test(after.body), 'he returns to his spot');
    assert.equal(after.armOpacity, '0', 'punch arm hidden again');
    assert.ok(parseFloat(after.crossed) > 0.9, 'crossed arms are back');
    await page.locator('#bnBtn').click({ force: true });
    await page.waitForFunction(() => __fart.state === 'play');
    a = await info();
    assert.deepEqual([a.farts, a.heard], [0, 0]);
    assert.equal(await page.locator('#impactStar.go').count(), 0);
    assert.ok(!/\b(angry|punch)\b/.test(a.yi));

    // Clicking anywhere on the stage also releases a fart.
    await fresh();
    await page.mouse.click(600, 350);
    await page.waitForTimeout(60);
    a = await info();
    assert.equal(a.farts, 1);
    assert.equal(a.heard, 1);

    // Mute button toggles without releasing a fart.
    await page.locator('#muteBadge').click();
    assert.equal(await page.locator('#muteBadge.muted').count(), 1);
    assert.equal((await info()).farts, 1);
    await page.locator('#muteBadge').click();
    assert.equal(await page.locator('#muteBadge.muted').count(), 0);

    // 10th fart that is also the 3rd heard is a loss.
    await fresh();
    await mistake();
    await mistake();
    for (let i = 0; i < 7; i++) await sneak();
    a = await info();
    assert.deepEqual([a.farts, a.heard], [9, 2]);
    assert.equal(await state(), 'play');
    await mistake();
    await page.waitForFunction(() => __fart.state === 'lose');
    a = await info();
    assert.equal(a.farts, 10);
    assert.equal(a.cause, 'punch', '10th fart heard as the 3rd is still a loss');

    // 10 farts with only 2 heard wins: celebration + confetti + restart via space.
    await fresh();
    await mistake();
    await mistake();
    for (let i = 0; i < 7; i++) await sneak();
    await page.waitForFunction(() => __fart.bubble === null, null, { timeout: 2500 });
    await sneak();
    await page.waitForFunction(() => __fart.state === 'win');
    a = await info();
    assert.deepEqual([a.farts, a.heard, a.cause], [10, 2, null]);
    assert.ok(/\bcheer\b/.test(a.jia), 'the farter celebrates');
    assert.equal(await page.locator('#fartCount').textContent(), '10 / 10');
    await page.waitForTimeout(150);
    assert.ok(await page.locator('#fx .confetti-piece').count() >= 30, 'confetti falls on win');
    await page.waitForSelector('#banner.ready', { timeout: 3000 });
    assert.equal(await page.locator('#bnMsg').textContent(), '耶！偷偷放完 10 个屁！');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __fart.state === 'play');
    a = await info();
    assert.deepEqual([a.farts, a.heard], [0, 0]);
    assert.ok(a.meter < 0.02);

    // Hell difficulty is playable: 20px off peak sneaks, 26px off is heard.
    await fresh();
    await page.evaluate(() => __fart.setDifficulty('hell'));
    assert.equal(await page.evaluate(() => __fart.redWindow), 0.1);
    await page.evaluate(() => { __fart.placeCar(620); __fart.press(); __fart.clearCar(); });
    a = await info();
    assert.deepEqual([a.farts, a.heard], [1, 0], '20px off peak sneaks in hell mode');
    await page.evaluate(() => { __fart.placeCar(626); __fart.press(); __fart.clearCar(); });
    a = await info();
    assert.deepEqual([a.farts, a.heard], [2, 1], '26px off peak is heard in hell mode');
    await mistake();
    await mistake();
    await page.waitForFunction(() => __fart.state === 'lose');
    assert.equal((await info()).cause, 'punch');

    // Restart banner also offers the difficulty picker and keeps the chosen level for next round.
    await page.waitForSelector('#banner.ready', { timeout: 3000 });
    assert.equal(await page.locator('#banner .diff-btn').count(), 2);
    assert.equal(await page.locator('#banner .diff-btn.selected').getAttribute('data-diff'), 'hell');
    assert.equal(await page.locator('#bnMsg').textContent(), '砰！被人一拳打上天啦！');
    await page.locator('#banner .diff-btn[data-diff="normal"]').click({ force: true });
    assert.equal(await page.evaluate(() => __fart.state), 'lose', 'switching difficulty on banner does not restart');
    assert.equal(await page.evaluate(() => __fart.difficulty), 'normal');
    assert.equal(await page.locator('#banner .diff-btn.selected').getAttribute('data-diff'), 'normal');
    await page.locator('#bnBtn').click({ force: true });
    await page.waitForFunction(() => __fart.state === 'play');
    assert.equal(await page.evaluate(() => __fart.difficulty), 'normal');
    await page.evaluate(() => { __fart.placeCar(640); __fart.press(); __fart.clearCar(); });
    a = await info();
    assert.deepEqual([a.farts, a.heard], [1, 0], 'back to normal: 40px off peak is sneaky again');
    assert.ok(!(await page.locator('#game').textContent()).includes('乙'), 'no 乙 anywhere in game text');

    assert.deepEqual(errors, []);
    console.log('sneaky-fart: all checks passed');
  } finally {
    await browser.close();
  }
}
play().catch(e => { console.error(e); process.exit(1); });
