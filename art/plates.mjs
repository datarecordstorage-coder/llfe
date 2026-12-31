// Render stills of the same geometry in Chrome for devices without WebGL2.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 860 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.addInitScript(() => {
    const prev = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, opts) {
      return prev.call(this, t, t === 'webgl2' ? { ...opts, preserveDrawingBuffer: true } : opts);
    };
  });
  await page.goto(pathToFileURL(resolve('standalone.html')).href);
  mkdirSync('data/posters', { recursive: true });
  for (let i = 0; i <= 14; i++) {
    if (i) await page.evaluate((i) => document.getElementById('rail').children[i - 1].click(), i);
    const sel = i ? '#exhibit-' + i + ' canvas[data-live]' : '#clock-piece:not(.still-clock) canvas';
    await page.waitForSelector(sel, { timeout: 4000 });
    await page.waitForTimeout(500);
    const url = await page.locator(sel).evaluate((c) => c.toDataURL('image/webp', 0.9));
    const image = Buffer.from(url.split(',')[1], 'base64');
    console.log(i, image.length);
    if (errors.length) throw errors[0];
    if (image.length < 1000) throw Error('Empty render ' + i);
    writeFileSync('data/posters/' + i + '.webp', image);
  }
} finally {
  await browser.close();
}
