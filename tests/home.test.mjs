import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
after(() => browser.close());

// Exercise the real files without requesting live analytics, fonts or gallery storage.
async function localFiles(page) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://portfolio.test') return route.abort();
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    return route.fulfill({ path: path.resolve(file) });
  });
}

const cases = [
  { width: 390, height: 844, art: 'portrait' },
  { width: 820, height: 1024, art: 'tablet' },
  { width: 620, height: 556, art: 'square' },
  { width: 1440, height: 900, art: 'wide' },
  { width: 844, height: 390, art: 'wide' },
  { width: 568, height: 320, art: 'wide' },
];

test('Camera eases through a reversal and clears momentum on replay', async t => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  t.after(() => page.close());
  await localFiles(page);
  // Use a fixed clock and record the real camera inputs independently of GPU speed.
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.route('**/assets/orbit/scene.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.samples = [];
      window.createOrbitScene = () => (time, x, y) => {
        samples.push({ time, x, y });
        return { summit: [.25,.6], ridge: [.75,.6], fjord: [.35,.8], inlet: [.65,.8] };
      };`
  }));
  await page.goto('https://portfolio.test/');
  await page.clock.runFor(64);
  await page.mouse.move(1430, 450);
  await page.clock.runFor(800);
  const right = await page.evaluate(() => samples.at(-1).x);
  assert.ok(right > 1.75);
  await page.evaluate(() => { samples.length = 0; });
  await page.mouse.move(10, 450);
  await page.clock.runFor(800);
  const path = await page.evaluate(() => samples.map(s => s.x));
  const steps = path.map((x, i) => (i ? path[i - 1] : right) - x);
  assert.ok(steps[0] < .1 && steps[2] > steps[0], 'accelerate gradually');
  assert.ok(steps.every(d => d >= -1e-6 && d < .3), 'no snap or bounce');
  assert.ok(Math.abs(path.at(-1) + right) < .001, 'retain full travel');
  await page.mouse.move(980, 90);
  await page.clock.runFor(48);
  await page.getByRole('button', { name: 'Replay flight' }).dispatchEvent('click');
  await page.clock.runFor(80);
  const last = await page.evaluate(() => samples.at(-1));
  assert.deepEqual([last.x, last.y], [0, 0]);
  assert.ok(last.time < .1);
});

test('Small mouse movements shift the landscape and corner movements keep links visible', async t => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  t.after(() => page.close());
  await localFiles(page);
  // Hold the flight at its resting pose to measure only the mouse movement.
  const scene = await readFile('assets/orbit/scene.js', 'utf8');
  await page.route('**/assets/orbit/scene.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: scene + `
      const createScene = window.createOrbitScene;
      window.createOrbitScene = canvas => {
        const draw = createScene(canvas);
        return draw && ((time, ...view) => draw(window.orbitRig.intro, ...view));
      };`
  }));
  await page.goto('https://portfolio.test/');
  if (!await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    return t.skip('The still landscape has no camera');
  }
  await page.locator('#orbit').waitFor({ state: 'visible', timeout: 5000 });
  const dot = page.locator('.inlet .landmark-dot');
  const start = await dot.boundingBox();
  await page.mouse.move(738, 468);
  await page.waitForFunction(({ x, y }) => {
    const rect = document.querySelector('.inlet .landmark-dot').getBoundingClientRect();
    return x - rect.x > 5 && y - rect.y > 4;
  }, start, { timeout: 4000 });
  // The two channel lights are at the same depth. Their midpoint measures
  // camera travel, while their separation measures the widened field of view.
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    await page.mouse.move(720 + dx * 719, 450 + dy * 449);
    await page.waitForFunction(({ dx, dy }) => {
      const point = selector => document.querySelector(selector + ' .landmark-dot').getBoundingClientRect();
      const left = point('.fjord'), right = point('.inlet');
      const center = (left.x + right.x) / 2 + left.width / 2;
      const moved = dx ? dx * (720 - center) > 200 : dy * (537 - point('.summit').y) > 40;
      return moved && right.x - left.x < 1440 * .25;
    }, { dx, dy }, { timeout: 5000 });
  }
  for (const side of [-1, 1]) {
    await page.mouse.move(720 + side * 719, 450 + side * 449);
    await page.waitForFunction(({ x, y, side }) => {
      const rect = document.querySelector('.inlet .landmark-dot').getBoundingClientRect();
      return (x - rect.x) * side > 100 && (y - rect.y) * side > 54;
    }, { ...start, side }, { timeout: 4000 });
    for (const label of await page.locator('.landmark-sign').all()) {
      const box = await label.boundingBox();
      assert.ok(box.x > 0 && box.y > 0 && box.x + box.width < 1440 && box.y + box.height < 900);
    }
  }
});

for (const { width, height, art } of cases) {
  test(`Landscape and menu at ${width}×${height}`, async t => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: true });
    t.after(() => page.close());
    page.setDefaultTimeout(5000);
    if (width === 820) {
      // Verify the entire navigation path with WebGL unavailable.
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...opts) {
          return type === 'webgl2' ? null : get.call(this, type, ...opts);
        };
      });
    }
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await localFiles(page);
    await page.goto('https://portfolio.test/');
    await page.evaluate(() => document.fonts.ready);
    const scene = page.locator('.coast');
    const supports3D = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
    if (supports3D) {
      await page.locator('#orbit').waitFor({ state: 'visible' });
      assert.ok(await page.locator('#orbit').evaluate(canvas => canvas.width >= 320 && canvas.height >= 320));
    } else {
      assert.equal(await page.locator('#orbit').isVisible(), false);
    }
    t.diagnostic(supports3D ? 'Rendered with WebGL 2' : 'Rendered with still frame');
    assert.equal((await scene.boundingBox()).height, height);
    assert.ok(await scene.locator('picture img').evaluate((img, file) =>
      img.naturalWidth > 0 && img.currentSrc.endsWith(file + '.webp'), art));
    assert.equal(await page.locator('.landmark').count(), 4);
    for (const sign of await page.locator('.landmark-sign').all()) {
      const box = await sign.boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
      assert.ok((await sign.locator('svg').boundingBox()).width > 12);
    }

    const button = page.getByRole('button', { name: 'Menu' });
    const links = page.locator('#nav-links');
    assert.equal(await links.isVisible(), false);
    await button.tap();
    assert.equal(await links.getByRole('link').count(), 5);
    assert.equal(await links.isVisible(), true);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.ok(await button.evaluate(el => el === document.activeElement));
    await button.tap();
    await page.touchscreen.tap(width * .5, height * .48);
    assert.equal(await links.isVisible(), false);

    const summit = page.locator('.summit .landmark-dot');
    const start = await summit.boundingBox();
    await page.getByRole('button', { name: 'Play motion' }).tap();
    if (supports3D && width === 620) {
      await page.mouse.move(598, 200);
      await page.waitForFunction(x => document.querySelector('.summit .landmark-dot').getBoundingClientRect().x < x - 5, start.x);
    }
    await page.getByRole('button', { name: 'Pause motion' }).tap();
    if (supports3D && [390, 568, 1440].includes(width)) {
      const dots = page.locator('.landmark-dot');
      const rest = await dots.evaluateAll(nodes => nodes.map(node => {
        const { x, y } = node.getBoundingClientRect();
        return [x, y];
      }));
      // The opening flight alone must move every link, without any pointer input.
      await page.getByRole('button', { name: 'Replay flight' }).tap();
      await page.waitForFunction(previous => [...document.querySelectorAll('.landmark-dot')].every((dot, i) => {
        const rect = dot.getBoundingClientRect();
        return Math.hypot(rect.x - previous[i][0], rect.y - previous[i][1]) > 3;
      }), rest);
      assert.ok(await dots.evaluateAll(nodes => nodes.every(dot => {
        const link = dot.closest('a');
        const label = link.querySelector('.landmark-sign');
        return [dot, label].every(part => {
          const box = part.getBoundingClientRect();
          return link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        });
      })));
      await page.getByRole('button', { name: 'Pause motion' }).tap();
    }
    await page.getByRole('button', { name: 'Hide labels' }).tap();
    assert.equal(await page.locator('.summit').isVisible(), false);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.summit').isVisible(), true);

    // Taps on the glowing markers should work just like taps on the labels.
    await page.locator('.ridge .landmark-dot').tap();
    await page.waitForURL('**/#about');
    await page.waitForSelector('body.past-coast');
    assert.ok((await page.locator('#about').boundingBox()).y < height);
    await page.locator('.coast-mark').tap();
    await page.waitForURL('**/#home');
    await page.locator('.inlet .landmark-dot').tap();
    await page.waitForURL('**/gallery.html');

    for (const [selector, pageName] of [['.summit', 'projects'], ['.fjord', 'experience'], ['#nav-links a[href="/resume.html"]', 'resume']]) {
      await page.goto('https://portfolio.test/');
      if (pageName === 'resume') await button.tap();
      await page.locator(selector).tap();
      await page.waitForURL('**/' + pageName + '.html');
      assert.equal(await links.isVisible(), false);
      await button.tap();
      await links.locator('a[aria-current="page"]').waitFor();
    }
    assert.deepEqual(errors, []);
  });
}

for (const width of [390, 1360]) {
  test(`Destination views, project dialogs and résumé printing at ${width}px`, async t => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    t.after(() => page.close());
    await localFiles(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const destination of ['projects', 'experience', 'gallery', 'resume']) {
      await page.goto(`https://portfolio.test/${destination}.html`);
      await page.evaluate(() => document.fonts.ready);
      const still = await page.locator('.vista').evaluate(async element => {
        const image = new Image();
        image.src = getComputedStyle(element).backgroundImage.slice(5, -2);
        await image.decode();
        return image.src;
      });
      assert.ok(still.endsWith(destination + (width === 390 ? '-mobile' : '') + '.webp'));
      assert.equal(await page.locator('.vista canvas.ready').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('.menu-button').click();
      assert.equal(await page.locator('.coast-menu [aria-current]').getAttribute('href'), '/' + destination + '.html');
      await page.keyboard.press('Escape');
      if (destination === 'projects') {
        await page.getByRole('button', { name: 'Robotics', exact: true }).click();
        assert.equal(await page.locator('.project:visible:not([data-category="Robotics"])').count(), 0);
        await page.locator('#elodin .card-footer button').click();
        assert.ok(await page.locator('#details-elodin').isVisible());
        await page.keyboard.press('Escape');
        assert.ok(await page.locator('#details-elodin').isHidden());
      } else if (destination === 'experience') {
        await page.locator('summary').first().click();
        assert.ok(await page.locator('details[open] ul').isVisible());
      }
    }
    await page.locator('.resume-preview button').click();
    assert.equal(await page.locator('.resume-preview button').getAttribute('aria-pressed'), 'true');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator(':is(.site-header,.vista,.section-heading,.site-footer):visible').count(), 0);
    assert.ok(await page.locator('.resume-preview img').isVisible());
    assert.deepEqual(errors, []);
  });
}
