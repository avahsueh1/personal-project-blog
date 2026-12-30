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

async function checkDestinationNav(page, width, destination) {
  const menu = page.locator('.menu-button');
  const links = page.locator('#nav-links');
  const desktop = width > 880;
  assert.equal(await links.isVisible(), desktop);
  assert.equal(await menu.isVisible(), !desktop);
  if (!desktop) await menu.tap();
  assert.equal(await links.getByRole('link').count(), 6);
  const current = links.locator('a[aria-current="page"]');
  assert.ok(await current.isVisible());
  assert.equal(await current.getAttribute('href'), '/' + destination + '.html');
  await page.keyboard.press('Escape');
  assert.equal(await links.isVisible(), desktop);
}

const cases = [
  { width: 390, height: 844, art: 'portrait' },
  { width: 820, height: 1024, art: 'tablet' },
  { width: 620, height: 556, art: 'square' },
  { width: 1440, height: 900, art: 'wide' },
  { width: 844, height: 390, art: 'wide' },
  { width: 568, height: 320, art: 'wide' },
];

test('Scrolling drives a reversible flight while the animation clock stays independent', async t => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  t.after(() => page.close());
  await localFiles(page);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.route('**/assets/orbit/scene.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.samples = [];
      window.createOrbitScene = () => (time, x, y, w, h, progress) => {
        samples.push({ time, x, y, progress });
        return { summit: [.25,.6], ridge: [.75,.6], fjord: [.35,.8], inlet: [.65,.8] };
      };`
  }));
  await page.goto('https://portfolio.test/');
  await page.clock.runFor(64);
  await page.mouse.move(1430, 450);
  await page.clock.runFor(800);
  assert.ok(await page.evaluate(() => samples.every(s => !s.x && !s.y && s.progress === 0)));

  const scroll = async top => {
    await page.evaluate(top => {
      samples.length = 0;
      window.scrollTo({ top, behavior: 'instant' });
      window.dispatchEvent(new Event('scroll'));
    }, top);
    await page.clock.runFor(800);
    return page.evaluate(() => samples.map(s => s.progress));
  };
  const down = await scroll(450);
  assert.ok(down[0] < .04 && down[2] - down[1] > down[0], 'accelerate gradually');
  assert.ok(down.every((p, i) => p <= .4 && (!i || p >= down[i-1])));
  assert.ok(Math.abs(down.at(-1) - .4) < .001);
  const time = await page.evaluate(() => samples.at(-1).time);
  await page.clock.runFor(600);
  assert.ok(await page.evaluate(time => samples.at(-1).time > time + .5, time));
  const up = await scroll(0);
  assert.ok(up.every((p, i) => p >= 0 && (!i || p <= up[i-1])));
  assert.ok(up.at(-1) < .001);
  await page.getByRole('button', { name: 'Replay flight' }).dispatchEvent('click');
  await page.clock.runFor(80);
  const last = await page.evaluate(() => samples.at(-1));
  assert.equal(last.progress, 0);
  assert.ok(last.time < .1);
});

for (const width of [390, 1440]) {
  test(`Scroll through the live landscape to projects and back at ${width}px`, async t => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'no-preference' });
    t.after(() => page.close());
    page.setDefaultTimeout(6000);
    await localFiles(page);
    // Skip the intro so any movement of the projected links must come from scrolling.
    const scene = await readFile('assets/orbit/scene.js', 'utf8');
    await page.route('**/assets/orbit/scene.js', route => route.fulfill({
      contentType: 'application/javascript',
      body: scene + `
        const createScene = window.createOrbitScene;
        window.createOrbitScene = canvas => {
          const draw = createScene(canvas);
          return draw && ((time, ...view) => draw(window.orbitRig.intro + time, ...view));
        };`
    }));
    await page.goto('https://portfolio.test/');
    if (!await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
      return t.skip('The still landscape has no camera');
    }
    await page.locator('#orbit').waitFor({ state: 'visible' });
    const dot = page.locator('.inlet .landmark-dot');
    const start = await dot.boundingBox();
    await page.mouse.wheel(0, 212);
    await page.waitForFunction(y => {
      const dot = document.querySelector('.inlet .landmark-dot');
      const title = document.querySelector('.coast-title');
      return dot.getBoundingClientRect().y < y - 25 && getComputedStyle(title).opacity < .3;
    }, start.y);
    assert.equal((await page.locator('.coast').boundingBox()).y, 0);
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => document.querySelector('#selected-heading').getBoundingClientRect().y < innerHeight * .65);
    assert.ok(await page.locator('.landmarks').evaluate(n => n.inert));
    await page.getByRole('link', { name: 'Ava Hsueh, home' }).click();
    await page.waitForFunction(y => {
      const dot = document.querySelector('.inlet .landmark-dot');
      return scrollY === 0 && Math.abs(dot.getBoundingClientRect().y - y) < 1;
    }, start.y);
    await page.getByRole('link', { name: 'Scroll to selected projects' }).click();
    await page.waitForFunction(() => {
      const y = document.querySelector('#selected').getBoundingClientRect().y;
      return Math.abs(y - document.querySelector('header').getBoundingClientRect().height) < 2;
    });
    await page.locator('#elodin .card-footer button').click();
    assert.ok(await page.locator('#details-elodin').isVisible());
  });
}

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

    assert.equal(await page.locator('#home').evaluate(home => home.offsetHeight), height);
    await page.getByRole('button', { name: 'Play motion' }).tap();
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
    assert.equal(await links.isVisible(), width > 880);
    await page.locator('.coast-mark').tap();
    await page.waitForURL('**/#home');
    await page.locator('.inlet .landmark-dot').tap();
    await page.waitForURL('**/gallery.html');

    for (const [selector, pageName] of [['.summit', 'projects'], ['.fjord', 'experience'], ['#nav-links a[href="/resume.html"]', 'resume']]) {
      await page.goto('https://portfolio.test/');
      if (pageName === 'resume') await button.tap();
      await page.locator(selector).tap();
      await page.waitForURL('**/' + pageName + '.html');
      await checkDestinationNav(page, width, pageName);
    }
    assert.deepEqual(errors, []);
  });
}

for (const width of [390, 1360]) {
  test(`Destination views, project dialogs and résumé printing at ${width}px`, async t => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce', hasTouch: true });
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
      await checkDestinationNav(page, width, destination);
      if (destination === 'projects') {
        assert.equal(await page.locator('#filter-count').textContent(), '12 projects');
        assert.equal(await page.locator('.project > p:visible').count(), 12);
        const preview = page.locator('.project').first().locator('.project-cover img');
        await preview.evaluate(img => img.decode());
        assert.ok((await preview.boundingBox())?.width > 240, 'The default project preview should be readable');
        await page.getByRole('button', { name: 'Robotics', exact: true }).click();
        assert.equal(await page.locator('#filter-count').textContent(), '3 projects');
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

test('Home and Projects show the original project previews', async t => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  t.after(() => page.close());
  await localFiles(page);
  const featured = {
    elodin: '/assets/drone-preview.png',
    'brighter-finance': '/assets/brighter-finance-screen.png',
    'brighter-robots': '/assets/brighter-robots-screen.png',
  };
  const covers = () => page.locator('.project-cover img:visible').evaluateAll(images =>
    Object.fromEntries(images.map(img => [img.closest('.project').id, img.getAttribute('src')])));
  await page.goto('https://portfolio.test/');
  assert.deepEqual(await covers(), featured);
  await page.goto('https://portfolio.test/projects.html');
  assert.deepEqual(await covers(), {
    ...featured,
    nourishme: '/assets/nourishme-screen.png',
    mujoco: '/assets/orbit/motion-plan.svg',
    retrieval: '/assets/retrieval-coverage.svg',
    'qwen-sft': '/assets/qwen-evaluation.svg',
    yelp: '/assets/yelp-sentiment.png',
    options: '/assets/options-notebook.png',
    automation: '/assets/orbit/draft-review.svg',
    copart: '/assets/copart-weather-forecast.svg',
  });
  assert.ok(await page.locator('#qdrant .project-cover .path-diff').isVisible());
});

test('Project layout, keyboard dialogs and deep links survive filtering and resizing', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  await localFiles(page);
  await page.goto('https://portfolio.test/projects.html');
  const grid = page.locator('[data-layout-mode="grid"]');
  const list = page.locator('[data-layout-mode="list"]');
  const visible = page.locator('.project:visible');
  await page.getByRole('button', { name: 'Software', exact: true }).click();
  await list.press('Enter');
  assert.equal(await list.getAttribute('aria-pressed'), 'true');
  assert.equal(await grid.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.compact [data-category="Software"]:visible').count(), 3);
  assert.equal(await visible.count(), 3);
  const title = page.locator('#brighter-finance .card-footer button');
  await title.press('Enter');
  assert.ok(await page.locator('#details-brighter-finance').isVisible());
  await page.keyboard.press('Escape');
  assert.ok(await title.evaluate(el => el === document.activeElement));

  // A URL for a filtered-out project should restore the complete list.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('https://portfolio.test/projects.html#elodin');
  await page.locator('#elodin').waitFor();
  assert.equal(await visible.count(), 12);
  assert.ok(await page.locator('#elodin .play').isHidden());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await grid.click();
  assert.ok(await page.locator('#elodin .play').isVisible());
  assert.equal(await grid.getAttribute('aria-pressed'), 'true');
  await page.goto('https://portfolio.test/experience.html#mealstretch');
  const entry = page.locator('#mealstretch:target');
  assert.ok(await entry.getByText('MealStretch', { exact: true }).isVisible());
  assert.equal(await entry.locator('img').evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  await entry.locator('summary').press('Enter');
  assert.ok(await entry.locator('details[open] ul').isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('Study navigation follows the current page and adapts to resizing', async t => {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  await localFiles(page);
  await page.goto('https://portfolio.test/elodin.html');
  const toggle = page.locator('.study summary');
  const links = page.locator('.study-nav a:visible');
  await toggle.press('Enter');
  assert.equal(await links.count(), 9);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  assert.equal(await links.count(), 0);
  assert.ok(await toggle.evaluate(node => node === document.activeElement));
  await toggle.click();
  await links.filter({ hasText: 'Replanning' }).click();
  await page.waitForURL('**/continuous-descent.html');
  assert.match(await toggle.textContent(), /Replanning/);
  await page.locator('#batch').selectOption('18433');
  assert.match(await page.locator('#compare').textContent(), /128/);
  await page.setViewportSize({ width: 1280, height: 800 });
  await links.first().waitFor();
  assert.equal(await links.count(), 9);
  assert.equal(await page.locator('.study-nav [aria-current]').textContent(), 'Replanning');
  await page.setViewportSize({ width: 375, height: 667 });
  await toggle.waitFor();
  assert.equal(await links.count(), 0);
  assert.equal(await page.locator('#batch').inputValue(), '18433');
});
