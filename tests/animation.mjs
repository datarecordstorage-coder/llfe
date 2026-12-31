import { chromium } from 'playwright-core';
import { preview } from './server.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
const { url, close } = await preview();
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 770 },
    reducedMotion: 'no-preference',
  });
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message));
  await page.addInitScript(() => {
    const prev = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, opts) {
      return prev.call(this, t, t === 'webgl2' ? { ...opts, preserveDrawingBuffer: true } : opts);
    };
  });
  await page.goto(url);
  await page.waitForSelector('#clock-piece canvas');
  const widths = [
    [1100, 770],
    [390, 844],
    [320, 640],
  ];
  const sample = () =>
    page.evaluate(() => {
      const c = document.querySelector('.in-view canvas');
      if (!c) return { mark: 0, count: 0 };
      const d = document.createElement('canvas');
      d.width = 140;
      d.height = 140;
      const ctx = d.getContext('2d');
      ctx.drawImage(c, 0, 0, 140, 140);
      const pixels = ctx.getImageData(0, 0, 140, 140).data;
      let count = 0,
        mark = 0;
      for (let i = 3; i < pixels.length; i += 4)
        if (pixels[i] > 40) {
          count++;
          mark += pixels[i - 2] * ((i % 11) + 1);
        }
      return { mark, count };
    });
  for (let i = 0; i <= 14; i++) {
    if (i) {
      await page.evaluate((i) => {
        document.getElementById('story-' + i).scrollIntoView({ behavior: 'instant' });
      }, i);
      await page.waitForSelector('#story-' + i + '.in-view canvas', { timeout: 4000 });
    }
    await page.waitForTimeout(450);
    const a = await sample();
    await page.waitForTimeout(i === 10 ? 1400 : 430);
    const b = await sample();
    if (a.count < 100 || b.count < 100) faults.push('Missing render ' + i);
    if (a.mark === b.mark) faults.push('Unchanged frames ' + i);
  }
  console.log('Checked WebGL pixels across 15 scenes', faults);
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(130);
    const result = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.spread'))
        .map((e) => {
          const s = e.getBoundingClientRect(),
            l = e.querySelector('.links').getBoundingClientRect();
          const visible = s.height - l.bottom + s.top;
          return [e.dataset.page, Math.round(visible), Math.round(s.height - innerHeight)];
        })
        .filter(([i, pad, extra]) => pad < 54 || extra > 1),
    );
    if (result.length) console.log('Scroll and footer check', width, JSON.stringify(result));
    for (const [i, pad] of result) if (pad < 54) faults.push('Footer covers a control ' + i);
  }
  assert.deepEqual(faults, []);
  await page.close();
} finally {
  await browser.close();
  close();
}
