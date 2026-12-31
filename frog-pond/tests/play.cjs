// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Run after ./build.sh: node tests/play.cjs
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function play() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);

    const state = () => page.evaluate(() => __frog.state);
    const frog = () => page.evaluate(() => __frog.frog);
    const rows = () => page.evaluate(() => __frog.rows);

    // Title waits for the player; pad layout matches the agreed rules.
    assert.equal(await state(), 'title');
    assert.equal(await page.locator('#titleCard').isVisible(), true);
    const level = await rows();
    assert.equal(level.length, 8);
    for (const row of level) {
      assert.equal(row.pads.length, 5);
      assert.ok(row.speed >= 55 && row.speed <= 105, 'row speed in range');
      const xs = row.pads.slice().sort((a, b) => a - b);
      for (let i = 0; i < 5; i++) {
        const gap = (i < 4 ? xs[i + 1] - xs[i] : xs[0] + 1320 - xs[i]) - 120;
        assert.ok(gap >= 79 && gap <= 161, `pad gap ${gap.toFixed(1)} stays within 80..160`);
      }
    }
    const treeCount = await page.evaluate(() => __frog.trees.length);
    assert.ok(treeCount >= 3 && treeCount <= 4, 'three or four trees on the bank');
    assert.equal((await frog()).row, 0);

    // Space starts the game; frog rides its pad.
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'play');
    await page.waitForSelector('#titleCard', { state: 'hidden' });
    const p1 = await frog();
    await page.waitForTimeout(200);
    const p2 = await frog();
    assert.ok(Math.abs(p2.x - p1.x) > 1, 'frog drifts along with the lily pad');
    assert.equal(p1.jumping, false);

    // Jump lands on a pad directly overhead, one row up.
    const hop = async () => {
      const before = (await frog()).row;
      await page.evaluate(() => {
        const f = __frog.frog;
        __frog.placePad(f.row + 1, 0, f.x);
      });
      await page.keyboard.press('Space');
      await page.waitForFunction(b => __frog.frog.row === b + 1 && __frog.state === 'play', before, { timeout: 2000 });
    };
    await hop();
    assert.equal((await frog()).row, 1);

    // Jumping where there is no pad makes the frog fall into the water.
    await page.evaluate(() => {
      const f = __frog.frog;
      for (let i = 0; i < 5; i++) __frog.placePad(f.row + 1, i, f.x + 200 + i * 230);
    });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'lose');
    assert.equal(await page.evaluate(() => __frog.message), 'water');
    assert.equal(await page.locator('#bnMsg').textContent(), '扑通！掉水里啦！');
    await page.waitForSelector('#banner.show');
    // Locked briefly so mashing space can't skip the message.
    await page.keyboard.press('Space');
    assert.equal(await state(), 'lose');
    await page.waitForSelector('#banner.ready');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'play');
    assert.equal((await frog()).row, 0);

    // Standing still for 5 seconds sinks the pad.
    await page.waitForSelector('.pad.danger', { timeout: 4000 });
    await page.waitForFunction(() => __frog.state === 'lose', null, { timeout: 3000 });
    assert.equal(await page.evaluate(() => __frog.message), 'sink');
    assert.equal(await page.locator('#bnMsg').textContent(), '荷叶沉下去啦！');
    await page.waitForSelector('#banner.ready');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'play');

    // Slide the pad the frog is riding so the frog sits at x (test helper).
    const rideTo = async x => {
      await page.evaluate(tx => {
        const f = __frog.frog;
        const row = __frog.rows[f.row];
        let idx = 0, bd = 1e9;
        row.pads.forEach((px, i) => { const d = Math.abs(px - f.x); if (d < bd) { bd = d; idx = i; } });
        __frog.placePad(f.row, idx, tx);
      }, x);
      await page.waitForTimeout(60);
    };

    // Climb to the top row, then bonk into a tree.
    for (let i = 0; i < 7; i++) await hop();
    assert.equal((await frog()).row, 7);
    const treeXs = await page.evaluate(() => __frog.trees);
    await rideTo(treeXs[0]);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'lose');
    assert.equal(await page.evaluate(() => __frog.message), 'tree');
    assert.equal(await page.locator('#bnMsg').textContent(), '咚！撞到树上啦！');
    await page.waitForSelector('#banner.ready');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'play');

    // Climb again and land on free grass: win + celebration with trophy.
    for (let i = 0; i < 7; i++) await hop();
    const treeXs2 = await page.evaluate(() => __frog.trees);
    const grassX = (() => {
      let best = 600, span = 0;
      const edges = [0, ...treeXs2.slice().sort((a, b) => a - b), 1200];
      for (let i = 0; i + 1 < edges.length; i++) {
        const l = edges[i] + (i === 0 ? 0 : 55), r = edges[i + 1] - (i + 1 === edges.length - 1 ? 0 : 55);
        if (r - l > span) { span = r - l; best = (l + r) / 2; }
      }
      return best;
    })();
    await rideTo(grassX);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'win');
    await page.waitForSelector('#game.celebrate-on');
    assert.ok(await page.locator('#winFrog .trophy').count() === 1, 'frog holds a trophy');
    assert.ok(await page.locator('#flowers .flower').count() >= 12, 'flowers bloom on the meadow');
    assert.ok(await page.locator('#confetti > g').count() >= 30, 'confetti falls');
    assert.equal(await page.locator('#winTitle').textContent(), '你赢啦！');
    await page.waitForSelector('#winHint', { state: 'visible' });
    // Space is locked until the celebration has been shown for a moment.
    await page.waitForTimeout(1000);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __frog.state === 'play');
    assert.equal((await frog()).row, 0);
    assert.equal(await page.locator('#game.celebrate-on').count(), 0);

    assert.deepEqual(errors, []);
    console.log('frog-pond: all checks passed');
  } finally {
    await browser.close();
  }
}
play().catch(e => { console.error(e); process.exit(1); });
