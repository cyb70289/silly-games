// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Run after ./build.sh: node tests/play.cjs   (PW_CHANNEL=chrome uses the installed Chrome)
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function play() {
  const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);
    await page.waitForTimeout(300);

    const mouse = page.mouse;
    const state = () => page.evaluate(() => ({
      hud: document.getElementById('hud').textContent,
      tip: document.getElementById('tip').textContent,
      tipShown: document.getElementById('tip').classList.contains('show'),
      tipWarn: document.getElementById('tip').classList.contains('warn'),
      overlayHidden: document.getElementById('overlay').classList.contains('hidden'),
      ovTitle: document.getElementById('ovTitle').textContent,
      ovBtn: document.getElementById('ovBtn').textContent
    }));

    const rect = () => page.evaluate(() => {
      const c = document.getElementById('art').getBoundingClientRect();
      return [c.left, c.top, c.width, c.height];
    });
    const blobCenter = color => page.evaluate(col => {
      const r = document.querySelector(`.blob[data-color="${col}"]`).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, color);
    const btnCenter = id => page.evaluate(i => {
      const r = document.getElementById(i).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, id);
    const click = async ([x, y]) => { await mouse.move(x, y); await mouse.down(); await mouse.up(); };
    const pick = async color => { await click(await blobCenter(color)); await page.waitForTimeout(40); };

    // Drag a dense zigzag across a logical artboard box (1000x750).
    const zigzag = async (r, x0, y0, x1, y1, spacing = 20, step = 12) => {
      const toScreen = (lx, ly) => [r[0] + lx / 1000 * r[2], r[1] + ly / 750 * r[3]];
      const pts = [];
      let dir = 1;
      for (let y = y0; y <= y1; y += spacing) {
        if (dir > 0) for (let x = x0; x <= x1; x += step) pts.push([x, y]);
        else for (let x = x1; x >= x0; x -= step) pts.push([x, y]);
        dir *= -1;
      }
      let [sx, sy] = toScreen(pts[0][0], pts[0][1]);
      await mouse.move(sx, sy);
      await mouse.down();
      for (let i = 1; i < pts.length; i++) {
        [sx, sy] = toScreen(pts[i][0], pts[i][1]);
        await mouse.move(sx, sy);
      }
      await mouse.up();
      await page.waitForTimeout(40);
    };

    // Empty brush: friendly transient tip, nothing painted.
    let r = await rect();
    await click([r[0] + r[2] * 0.5, r[1] + r[3] * 0.4]);
    let s = await state();
    assert.ok(s.tipShown && /蘸/.test(s.tip), 'empty brush shows tip');

    // Wrong color on the sun warns once; repeating it loses.
    await pick('blue');
    await zigzag(r, 780, 90, 880, 170, 40, 20);
    s = await state();
    assert.ok(s.tipWarn && s.tip.includes('橙') && s.tip.includes('蓝'), 'wrong color warning');
    assert.ok(s.hud.includes('0 / 6'), 'wrong color does not paint');
    await zigzag(r, 780, 90, 880, 170, 40, 20);
    await page.waitForTimeout(600);
    s = await state();
    assert.equal(s.ovTitle, '哎呀，涂错啦！');
    assert.equal(s.ovBtn, '再试一次');

    // Retry clears the warning and resets the level.
    await click(await btnCenter('ovBtn'));
    await page.waitForTimeout(200);
    s = await state();
    assert.ok(s.overlayHidden && s.hud.includes('0 / 6') && !s.tipShown);

    // Correcting the wronged region clears the warning.
    await pick('blue');
    await zigzag(r, 780, 90, 880, 170, 40, 20);
    await pick('orange');
    await zigzag(r, 766, 70, 895, 190, 18, 10);
    s = await state();
    assert.ok(!s.tipShown && s.hud.includes('1 / 6'), 'warning clears when region corrected');

    // Mute and restart buttons.
    await click(await btnCenter('muteBtn'));
    assert.equal(await page.locator('#muteBtn').textContent(), '🔇');
    await click(await btnCenter('muteBtn'));
    assert.equal(await page.locator('#muteBtn').textContent(), '🔊');
    await click(await btnCenter('restartBtn'));
    await page.waitForTimeout(150);
    s = await state();
    assert.ok(s.hud.includes('0 / 6'), 'restart resets level');

    // Finish picture 1.
    for (const [col, x0, y0, x1, y1] of [
      ['orange', 766, 70, 895, 190],
      ['green', 10, 650, 990, 738],
      ['red', 150, 150, 850, 370],
      ['yellow', 235, 392, 765, 630],
      ['blue', 278, 438, 386, 546],
      ['brown', 438, 465, 562, 634]
    ]) {
      await pick(col);
      await zigzag(r, x0, y0, x1, y1);
    }
    await page.waitForTimeout(700);
    s = await state();
    assert.ok(s.hud.includes('6 / 6'));
    assert.equal(s.ovTitle, '太棒了！');
    assert.equal(s.ovBtn, '下一幅画');

    // Finish picture 2 (cat).
    await click(await btnCenter('ovBtn'));
    await page.waitForTimeout(250);
    r = await rect();
    s = await state();
    assert.ok(s.hud.includes('第 2 幅') && s.hud.includes('0 / 7'));
    for (const [col, x0, y0, x1, y1] of [
      ['purple', 680, 540, 815, 700],
      ['orange', 300, 400, 640, 690],
      ['red', 380, 530, 560, 680],
      ['pink', 305, 30, 635, 195],
      ['yellow', 385, 205, 600, 400],
      ['yellow', 400, 145, 545, 205],
      ['blue', 370, 410, 572, 450],
      ['green', 560, 395, 730, 465]
    ]) {
      await pick(col);
      await zigzag(r, x0, y0, x1, y1, 18, 10);
    }
    await page.waitForTimeout(800);
    s = await state();
    assert.ok(s.hud.includes('7 / 7'));
    assert.equal(s.ovTitle, '两幅都画完啦！');
    assert.equal(s.ovBtn, '再玩一次');
    await click(await btnCenter('ovBtn'));
    await page.waitForTimeout(200);
    s = await state();
    assert.ok(s.hud.includes('第 1 幅') && s.hud.includes('0 / 6'), 'replay restarts from picture 1');

    assert.deepEqual(errors, [], 'no page errors');
  } finally {
    await browser.close();
  }
}

play().then(() => console.log('palette play: ok')).catch(err => { console.error(err); process.exit(1); });
