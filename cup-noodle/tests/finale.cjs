// Test-only setup: npm install --no-save --package-lock=false playwright && npx playwright install webkit
// Run after ./build.sh: node tests/finale.cjs
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { webkit } = require('playwright');

async function checkSleeves(page) {
  // Sample the rendered sleeves outside the torso, not just the SVG attributes.
  const png = await page.screenshot();
  const visible = await page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    function mintPixels(x, y) {
      const row = ctx.getImageData(x, y, 24, 1).data;
      let count = 0;
      for (let i = 0; i < row.length; i += 4) {
        if (row[i] < 175 && row[i + 1] > 200 && row[i + 2] > 175) count++;
      }
      return count;
    }
    return { spoonArm: mintPixels(508, 458), support: mintPixels(830, 537) };
  }, png.toString('base64'));
  assert.ok(visible.spoonArm > 8, 'Missing curved sleeve below the spoon hand');
  assert.ok(visible.support > 8, 'Missing arm supporting the cup');
}

async function play() {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(join(__dirname, '..', 'index.html')).href);
    await page.click('#startBtn');
    for (const [action, x, y] of [
      ['tearLid', 520, 520], ['spoonOut', 455, 412], ['sachetOut', 529, 436],
      ['tearSachet', 837, 582], ['pourPowder', 785, 587], ['pourWater', 195, 570],
      ['closeLid', 615, 511], ['pressAlarm', 1002, 501], ['tearOff', 512, 518],
      ['takeSausage', 785, 690], ['peelCasing', 795, 462], ['dropSausage', 785, 460]
    ]) {
      await page.waitForFunction(name => window.__slurp.S.action === name, action);
      await page.mouse.click(x, y);
    }
    await page.waitForSelector('#armGroup.show');
    assert.deepEqual(errors, []);
    await page.waitForSelector('#armGroup.eager');
    const connected = await page.locator('#rightSleeve').evaluate(sleeve => {
      const tip = sleeve.getPointAtLength(sleeve.getTotalLength());
      const wrist = new DOMPoint(tip.x, tip.y).matrixTransform(sleeve.getScreenCTM());
      const hand = document.querySelector('#hand').getBoundingClientRect();
      return wrist.x >= hand.left && wrist.x <= hand.right && wrist.y >= hand.top && wrist.y <= hand.bottom;
    });
    assert.ok(connected, 'While waiting, the sleeve should run all the way to the spoon hand');
    await page.waitForFunction(() => {
      const strand = document.querySelector('#sn2');
      if (!strand.getTotalLength() || !Number(getComputedStyle(strand.parentNode).opacity)) return false;
      const tip = strand.getPointAtLength(strand.getTotalLength());
      const mouth = document.querySelector('.mouth-eat ellipse').getBoundingClientRect();
      return tip.x >= mouth.left && tip.x <= mouth.right && tip.y >= mouth.top && tip.y <= mouth.bottom;
    });
    await checkSleeves(page);
    const cup = await page.locator('#waterTop').boundingBox();
    const mouth = await page.locator('.mouth-eat ellipse').first().boundingBox();
    const fingers = await page.locator('#palm').boundingBox();
    assert.ok(Math.abs(cup.x + cup.width / 2 - mouth.x - mouth.width / 2) < 10, 'Cup centered below mouth');
    assert.ok(fingers.x < cup.x + cup.width && fingers.x + fingers.width > cup.x + cup.width &&
      fingers.y > cup.y && fingers.y < cup.y + 100, 'Left hand grips the side of the cup');
    await page.waitForSelector('#sausageHeld.bitten .bittenPart');
    await page.click('#againBtn');
    await page.waitForFunction(() => window.__slurp.S.action === 'tearLid');
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('#cup').getAttribute('transform'), 'translate(0 0)');
    console.log('WebKit: waiting pose, centered cup, grip, curved sleeve, slurp, bite and replay passed');
  } finally {
    await browser.close();
  }
}

play().catch(error => { console.error(error); process.exitCode = 1; });
