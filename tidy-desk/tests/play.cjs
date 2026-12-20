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

    const item = id => page.evaluate(id => {
      const i = __tidy.item(id);
      const p = __tidy.toClient(i.x, i.y);
      return { ...i, cx: p.x, cy: p.y };
    }, id);
    const at = (x, y) => page.evaluate(([x, y]) => __tidy.toClient(x, y), [x, y]);
    const counts = () => page.evaluate(() => __tidy.counts);
    const T = await page.evaluate(() => ({
      cup: __tidy.toClient(__tidy.targets.P.x, __tidy.targets.P.y),
      bin: __tidy.toClient(__tidy.targets.B.x, __tidy.targets.B.y)
    }));
    async function drag(from, to) {
      await page.mouse.move(from.cx, from.cy);
      await page.mouse.down();
      await page.mouse.move((from.cx + to.x) / 2, (from.cy + to.y) / 2, { steps: 5 });
      await page.mouse.move(to.x, to.y, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(420);
    }
    async function dragSlot(id) {
      const it = await item(id);
      await drag(it, await at(it.slot.x, it.slot.y));
    }
    const ZERO = { paper: 0, pencil: 0, book: 0, notebook: 0, ruler: 0, crumb: 0 };

    // Nothing tidies itself: the desk waits for the player.
    await page.click('#startBtn');
    await page.waitForTimeout(700);
    assert.deepEqual(await counts(), ZERO);
    assert.equal(await page.evaluate(() => __tidy.crumbs.length), 54);

    // A wrong drop is refused: the item flies back and nothing is counted.
    const home = await item('book1');
    await drag(home, await at(660, 480));
    const back = await item('book1');
    assert.equal(back.placed, false);
    assert.equal((await counts()).book, 0);
    assert.ok(Math.hypot(back.x - home.x, back.y - home.y) < 6, 'Book returns to where it was picked up');
    assert.equal(await page.locator('.bubble.bad').count(), 1, 'A nudge bubble explains the wrong drop');

    // Paper balls go in the bin one by one.
    for (const id of ['paper1', 'paper2', 'paper3', 'paper4']) await drag(await item(id), T.bin);
    assert.equal((await counts()).paper, 4);
    await page.waitForSelector('.chip[data-task="paper"].done');

    // Pencils go in the pen cup.
    for (const id of ['pen1', 'pen2', 'pen3', 'pen4', 'pen5']) await drag(await item(id), T.cup);
    assert.equal((await counts()).pencil, 5);
    assert.equal(await page.locator('#cupPencils > g').count(), 5, 'Pen cup shows all five pencils');

    // Books, notebooks and the ruler snap into their ghost slots.
    for (const id of ['book1', 'book2', 'book3', 'nb1', 'nb2', 'ruler']) await dragSlot(id);
    const c = await counts();
    assert.deepEqual([c.book, c.notebook, c.ruler], [3, 2, 1]);
    assert.equal(await page.locator('.ghost.off').count(), 6, 'All six ghosts are covered');

    // Vacuuming is player-driven: hold the vacuum and sweep across the crumbs.
    const v = await page.evaluate(() => ({ ...__tidy.vac }));
    const grip = await at(v.x + 78 * Math.cos(v.rot * Math.PI / 180) * v.sc, v.y + 78 * Math.sin(v.rot * Math.PI / 180) * v.sc);
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.waitForTimeout(120);
    for (let n = 0; n < 120; n++) {
      const crumb = await page.evaluate(() => { const c = __tidy.crumbs.find(c => !c.gone); return c ? __tidy.toClient(c.x, c.y) : null; });
      if (!crumb) break;
      await page.mouse.move(crumb.x, crumb.y, { steps: 6 });
      await page.waitForTimeout(120);
    }
    await page.mouse.up();
    assert.equal((await counts()).crumb, 54, 'Every eraser crumb gets sucked up');
    assert.equal(await page.locator('#crumbs .crumb').count(), 0);
    assert.equal(await page.locator('#finale.show').count(), 0, 'Finale waits for the vacuum to settle');
    await page.waitForFunction(() => Math.abs(__tidy.vac.x - __tidy.targets.DOCK.x) < 1 && !__tidy.vac.held);

    // All clean -> finale, timer frozen, replay works.
    await page.waitForSelector('#finale.show');
    assert.equal(await page.evaluate(() => __tidy.S.finished), true);
    assert.equal(await page.locator('#chips .chip.done').count(), 6);
    assert.ok(/^\d\d:\d\d$/.test(await page.textContent('#finTime')));
    const frozen = await page.textContent('#timer');
    await page.waitForTimeout(1100);
    assert.equal(await page.textContent('#timer'), frozen, 'Timer stops at the finale');
    await page.click('#againBtn');
    await page.waitForTimeout(500);
    assert.deepEqual(await counts(), ZERO);
    assert.equal(await page.locator('#finale.show').count(), 0);
    assert.equal(await page.evaluate(() => __tidy.crumbs.length), 54);
    assert.equal(await page.evaluate(() => __tidy.items.filter(i => i.placed).length), 0);

    assert.deepEqual(errors, []);
    console.log('整理桌子: drag/drop, wrong-drop nudge, vacuum, finale and replay passed');
  } finally {
    await browser.close();
  }
}

play().catch(error => { console.error(error); process.exitCode = 1; });
