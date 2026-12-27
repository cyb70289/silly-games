// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Run after ./build.sh: node tests/play.cjs   (set CHROME_PATH to reuse an existing Chromium)
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function play() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);

    const scene = () => page.evaluate(() => __takeout.scene);
    const cart = () => page.evaluate(() => ({ cart: __takeout.cart, total: __takeout.total, count: __takeout.count }));
    const dishes = () => page.evaluate(() => __takeout.foods.map(f => `${f.kind}:${f.rem}`));
    const heat = () => page.evaluate(() => ({ heat: __takeout.heat, fire: __takeout.fire }));
    const hands = () => page.evaluate(() => JSON.parse(JSON.stringify(__takeout.S.hands)));
    const toast = () => page.textContent('#toast');
    const idle = () => page.waitForFunction(() => __takeout.S.action === null && __takeout.foods.every(f => !f.busy));
    const clickFood = async (kind, nth = 0) => {
      const pos = await page.evaluate(([kind, nth]) => {
        const f = __takeout.foods.filter(f => f.kind === kind && f.rem > 0)[nth];
        return f ? __takeout.toClient(f.x, f.y) : null;
      }, [kind, nth]);
      assert.ok(pos, `no ${kind} left to click`);
      await page.mouse.click(pos.x, pos.y);
    };
    const eat = async (kind, nth = 0) => {
      await clickFood(kind, nth);
      await page.waitForFunction(() => __takeout.S.action !== null && __takeout.S.action.kind !== undefined);
      await idle();
    };

    // ---- title -> sofa (skippable) -> phone ordering
    await page.click('#startBtn');
    assert.equal(await scene(), 'sofa');
    await page.waitForTimeout(400);
    await page.mouse.click(1000, 620);
    await page.waitForFunction(() => __takeout.scene === 'order');
    assert.equal(await page.evaluate(() => document.getElementById('pClock').textContent), '12:00');

    // ---- ordering rules: non-empty, max 2 per item, total <= 50
    await page.click('#confirmBtn');
    assert.equal(await scene(), 'order');
    assert.equal(await toast(), '先选点吃的吧～');

    await page.click('#plus-burger');
    await page.click('#plus-burger');
    await page.click('#plus-burger');
    assert.equal((await cart()).cart.burger, 2);
    assert.equal(await toast(), '每样最多点 2 份哦～');

    await page.click('#plus-cola');
    await page.click('#plus-cola');
    await page.click('#plus-wing');
    assert.equal((await cart()).total, 50);
    await page.click('#plus-wing');
    assert.equal((await cart()).cart.wing, 1);
    assert.equal((await cart()).total, 50);
    assert.equal(await toast(), '超过 50 块啦！');

    // ---- settle on the classic combo: burger + 2 wings + cola = 37
    await page.click('#minus-burger');
    await page.click('#minus-cola');
    await page.click('#plus-wing');
    assert.deepEqual((await cart()), {
      cart: { burger: 1, wing: 2, cola: 1, fries: 0, nuggets: 0, mcflurry: 0 },
      total: 37, count: 4
    });
    await page.click('#confirmBtn');
    assert.equal(await scene(), 'map');

    // ---- delivery: 10 real seconds = 30 phone minutes, then the doorbell
    await page.waitForFunction(() => __takeout.mapInfo.stage === 0);
    assert.equal(await page.evaluate(() => document.getElementById('mapKitchen') !== null), true);
    await page.waitForFunction(() => __takeout.mapInfo.stage === 2);
    await page.waitForTimeout(2200);
    assert.equal(await page.evaluate(() => __takeout.mapInfo.stageName), '正在配送中…');
    const ticksMid = await page.evaluate(() => Snd.ticksPlayed);
    const tapsMid = await page.evaluate(() => Snd.tapsPlayed);
    assert.ok(ticksMid >= 8, 'clock keeps ticking while waiting');
    assert.ok(tapsMid >= 8, 'impatient finger drumming keeps going while waiting');
    await page.waitForFunction(() => __takeout.mapInfo.stage >= 3);
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => __takeout.mapInfo.stageName), '到达小区啦！');
    await page.waitForFunction(() => __takeout.scene === 'door', null, { timeout: 6000 });
    const ticksEnd = await page.evaluate(() => Snd.ticksPlayed);
    assert.ok(ticksEnd >= 16, 'clock ticked through the whole 10 second wait');
    assert.ok(await page.evaluate(() => Snd.tapsPlayed) > tapsMid, 'finger drumming continued to the end');
    assert.equal(await page.evaluate(() => __takeout.mapInfo.clock), 30);
    assert.equal(await page.evaluate(() => document.getElementById('pClock').textContent), '12:30');
    assert.equal(await page.evaluate(() => __takeout.foods.length), 0, 'nothing is eaten before the bag arrives');

    // ---- doorway: bag only comes after the door opens and the courier offers it
    await page.waitForFunction(() => __takeout.S.offering === true);
    await page.locator('#bagOffer').click({ force: true }); // the bag bounces, skip stability wait
    await page.waitForFunction(() => __takeout.scene === 'table');
    await page.waitForTimeout(900);
    assert.deepEqual(await dishes(), ['burger:2', 'wing:1', 'wing:1', 'cola:4']);
    // hands resting on the table, centred in front of him
    assert.deepEqual(await hands(), { L: { x: 486, y: 488 }, R: { x: 714, y: 488 } });

    // ---- clicking an empty spot does nothing
    await page.mouse.click(650, 390);
    await page.waitForTimeout(300);
    assert.deepEqual(await dishes(), ['burger:2', 'wing:1', 'wing:1', 'cola:4']);
    assert.equal(await page.evaluate(() => __takeout.S.action), null);

    // ---- the scripted feast: click a dish, he picks it up and eats it himself
    await clickFood('burger');
    await page.waitForFunction(() => __takeout.S.action !== null);
    await page.waitForTimeout(420);
    h = await hands();
    assert.ok(Math.hypot(h.L.x - 486, h.L.y - 488) > 20 && Math.hypot(h.R.x - 714, h.R.y - 488) > 20, 'burger is held with two hands');
    await clickFood('cola'); // ignored: his hands are busy with the burger
    await idle();
    assert.deepEqual(await heat(), { heat: 25, fire: false });
    assert.deepEqual(await dishes(), ['burger:1', 'wing:1', 'wing:1', 'cola:4']);
    assert.deepEqual(await hands(), { L: { x: 486, y: 488 }, R: { x: 714, y: 488 } });

    await clickFood('cola');
    await page.waitForFunction(() => __takeout.S.action !== null);
    await page.waitForTimeout(360);
    h = await hands();
    assert.ok(Math.hypot(h.L.x - 486, h.L.y - 488) > 20 && Math.abs(h.R.x - 714) < 1 && Math.abs(h.R.y - 488) < 1, 'cola is drunk one-handed (left hand)');
    await idle();
    assert.deepEqual(await heat(), { heat: 5, fire: false });
    assert.deepEqual(await dishes(), ['burger:1', 'wing:1', 'wing:1', 'cola:3']);
    assert.equal(await page.evaluate(() => document.getElementById('tGuy').className.baseVal), '', 'mouth goes back to normal after sipping');

    await eat('burger');
    assert.deepEqual(await heat(), { heat: 30, fire: false });
    assert.equal((await dishes())[0], 'burger:0');

    await eat('cola');
    assert.deepEqual(await heat(), { heat: 10, fire: false });

    await eat('wing');
    assert.deepEqual(await heat(), { heat: 50, fire: false });
    assert.equal((await dishes())[1], 'wing:0'); // in as a wing, back as a bone

    await eat('cola');
    assert.deepEqual(await heat(), { heat: 30, fire: false });

    // last wing: nose + ears catch fire
    await clickFood('wing');
    await page.waitForFunction(() => __takeout.S.action !== null);
    await page.waitForFunction(() => __takeout.fire === true);
    assert.equal(await page.evaluate(() => document.getElementById('scTable').classList.contains('fire')), true);
    assert.equal(await page.evaluate(() => document.getElementById('finale').classList.contains('show')), false);
    await idle();
    assert.deepEqual(await heat(), { heat: 70, fire: true });
    assert.equal((await dishes())[2], 'wing:0');

    await eat('cola');
    assert.deepEqual(await heat(), { heat: 50, fire: false }); // cola puts the fire out
    assert.deepEqual(await dishes(), ['burger:0', 'wing:0', 'wing:0', 'cola:0']);

    // ---- full belly: burp, finale, order summary
    await page.waitForSelector('#finale.show');
    assert.equal(await page.evaluate(() => __takeout.S.finished), true);
    assert.equal(await page.textContent('#finOrder'), '本次点单：麦辣鸡腿堡 ×1 · 麦辣鸡翅 ×2 · 可乐 ×1');

    // ---- replay resets everything and runs the sofa intro again
    await page.click('#againBtn');
    await page.waitForTimeout(200);
    assert.equal(await scene(), 'sofa');
    assert.deepEqual(await cart(), {
      cart: { burger: 0, wing: 0, cola: 0, fries: 0, nuggets: 0, mcflurry: 0 },
      total: 0, count: 0
    });
    assert.equal((await heat()).heat, 0);
    await page.waitForFunction(() => __takeout.scene === 'order', null, { timeout: 7000 });
    assert.equal(await page.evaluate(() => document.getElementById('finale').classList.contains('show')), false);
    assert.equal(await page.evaluate(() => __takeout.foods.length), 0);

    assert.deepEqual(errors, [], 'no page errors');
    console.log('takeout: all checks passed');
  } finally {
    await browser.close();
  }
}

play().catch(err => { console.error(err); process.exit(1); });
