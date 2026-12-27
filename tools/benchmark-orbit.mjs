// Run with node --test tools/benchmark-orbit.mjs. Only load local assets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';

test('Homepage frame timing during the opening flight and scrolling', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1878, height: 950 }, reducedMotion: 'no-preference' });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://portfolio.test') return route.abort();
    return route.fulfill({ path: path.resolve(url.pathname.slice(1) || 'index.html') });
  });
  await page.goto('https://portfolio.test/');
  await page.locator('#orbit').waitFor({ state: 'visible', timeout: 10000 });
  const stats = await page.evaluate(async () => {
    const canvas = document.querySelector('#orbit');
    const gl = canvas.getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
    const timings = [], widths = [];
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
    let start = await tick(), last = start;
    while (last - start < 12000) {
      const now = await tick(), elapsed = now - start;
      if (elapsed > 4000) {
        const angle = (elapsed - 4000) * Math.PI / 2000;
        window.scrollTo({ top: innerHeight * .45 * (1 - Math.cos(angle)), behavior: 'instant' });
      }
      timings.push({ at: elapsed, ms: now - last });
      if (widths.at(-1)?.width !== canvas.width) widths.push({ at: Math.round(elapsed), width: canvas.width });
      last = now;
    }
    function summary(begin, end) {
      const times = timings.filter(t => t.at > begin && t.at <= end).map(t => t.ms).sort((a, b) => a - b);
      const round = v => Math.round(v * 10) / 10;
      return {
        frames: times.length,
        fps: round(1000 * times.length / times.reduce((a, b) => a + b, 0)),
        medianMs: round(times[Math.floor(times.length * .5)]),
        p95Ms: round(times[Math.floor(times.length * .95)]),
        slowFrames: times.filter(ms => ms > 25).length,
        stalls: timings.filter(t => t.at > begin && t.at <= end && t.ms > 50)
          .map(t => ({ at: Math.round(t.at), ms: round(t.ms) })).slice(0, 10),
        longestMs: round(times.at(-1))
      };
    }
    return { renderer, widths, flight: summary(0, 4000), scroll: summary(4000, Infinity), error: gl.getError() };
  });
  t.diagnostic(JSON.stringify(stats));
  assert.equal(stats.error, 0);
});
