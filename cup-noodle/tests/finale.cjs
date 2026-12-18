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
    const upright = await page.locator('#cupBody').evaluate(el => el.getBoundingClientRect().height);
    assert.ok(Math.abs(cup.x + cup.width / 2 - mouth.x - mouth.width / 2) < 10, 'Cup centered below mouth');
    assert.ok(fingers.x < cup.x + cup.width && fingers.x + fingers.width > cup.x + cup.width &&
      fingers.y > cup.y && fingers.y < cup.y + 100, 'Left hand grips the side of the cup');
    const bowl = () => page.evaluate(() => ({
      soupY: document.querySelector('#waterTop').cy.baseVal.value,
      noodles: document.querySelector('#noodleBase').getBoundingClientRect().width,
      sausage: document.querySelector('#sausageInBowl').getBoundingClientRect().width
    }));
    let previous = await bowl();
    for (const piece of ['.sg-bitten', '.sg-stub']) {
      await page.waitForSelector('#sausageInBowl ' + piece);
      const current = await bowl();
      assert.ok(current.noodles < previous.noodles, 'Noodle portion shrinks each round');
      assert.ok(current.sausage < previous.sausage, 'Sausage shrinks each round');
      assert.equal(current.soupY, previous.soupY, 'Eating leaves the soup level unchanged');
      previous = current;
    }
    await page.waitForSelector('#spoonFree.show');
    await page.waitForFunction(() => window.__slurp.S.fill < 0.95);
    assert.ok(!await page.locator('#spoonEat').isVisible(), 'Spoon released before drinking');
    const raised = await page.locator('#cup').boundingBox();
    for (const id of ['#palm', '#hand']) {
      const hand = await page.locator(id).boundingBox();
      assert.ok(hand.y < cup.y && hand.x < raised.x + raised.width && hand.x + hand.width > raised.x,
        'Both hands lift with the cup');
    }
    const firstRim = await page.locator('#rimColor').evaluate(el => el.getBoundingClientRect().height);
    await page.waitForFunction(() => window.__slurp.S.fill < .2);
    // Sample the animated paths together, without the extra bounds of the thick SVG strokes.
    const gulp = await page.evaluate(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect();
      const rim = bounds('#rimColor'), lips = bounds('.mouth-drink ellipse');
      return { touching: rim.top >= lips.top && rim.top <= lips.bottom,
        rimHeight: rim.height, bodyHeight: bounds('#cupBody').height };
    });
    assert.ok(gulp.touching, 'Rim touches the lips during the last gulp');
    assert.ok(gulp.rimHeight < firstRim, 'Cup tips up as the soup runs out');
    assert.ok(gulp.bodyHeight > .85 * upright, 'The cup stays tall through the last gulp');
    await page.waitForSelector('#person.mood-sigh');
    await page.waitForSelector('#mouthBreath.go');
    assert.ok((await bowl()).soupY > previous.soupY, 'Soup level drops after drinking');
    assert.equal(await page.evaluate(() => window.__slurp.S.drink.ty), 0, 'Cup is back on the table for the sigh');
    await page.waitForSelector('#person.mood-happy');
    const left = await page.locator('#palm').boundingBox();
    const right = await page.locator('#hand').boundingBox();
    const rim = await page.locator('#rimColor').boundingBox();
    assert.ok(Math.abs(left.y - right.y) < 2 && Math.abs(left.width - right.width) < 2 &&
      Math.abs(left.x + right.x + right.width - (2 * rim.x + rim.width)) < 2,
      'Both hands stay mirrored on the sides of the cup');
    await page.click('#againBtn');
    await page.waitForFunction(() => window.__slurp.S.action === 'tearLid');
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('#cup').getAttribute('transform'), 'translate(0 0)');
    assert.equal(await page.locator('#dryNoodles').getAttribute('opacity'), '1');
    console.log('WebKit: waiting pose, sleeves, two rounds, soup, sigh and replay passed');
  } finally {
    await browser.close();
  }
}

play().catch(error => { console.error(error); process.exitCode = 1; });
