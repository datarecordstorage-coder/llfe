// Measure actual WebGL submissions in Chrome. Pixel change is covered by animation.mjs.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { preview } from './server.mjs';
const { url, close } = await preview();
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
try {
  const phone = !!process.env.PHONE;
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    deviceScaleFactor: phone ? 2 : 1,
    hasTouch: phone,
    isMobile: phone,
    timezoneId: 'Asia/Kolkata',
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/GL_INVALID|WebGLProgram|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 180));
  });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype,
      clear = gl.clear;
    window.frames = [];
    window.stalls = [];
    window.raf = [];
    // The neighboring preview and the active scene can share a render tick.
    // Only one frame can be presented per refresh interval.
    let lastTick = -1;
    const submit = () => {
      if (lastTick === raf.length) return;
      lastTick = raf.length;
      frames.push(performance.now());
    };
    const record = (t) => {
      raf.push(t);
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
    if (window.ImageBitmapRenderingContext) {
      const proto = ImageBitmapRenderingContext.prototype,
        transfer = proto.transferFromImageBitmap;
      proto.transferFromImageBitmap = function (...args) {
        if (this.canvas.closest('#clock-piece')) submit();
        return transfer.apply(this, args);
      };
    }
    gl.clear = function (...args) {
      if (this.canvas.closest('.in-view,#viewer[open]')) submit();
      return clear.apply(this, args);
    };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) stalls.push([e.startTime, Math.round(e.duration)]);
    }).observe({ type: 'longtask' });
  });
  await page.goto(url);
  await page.waitForSelector('#clock-piece:not(.still-clock) canvas');
  await page.waitForTimeout(1350);
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const driver = gl.getExtension('WEBGL_debug_renderer_info');
    return driver ? gl.getParameter(driver.UNMASKED_RENDERER_WEBGL) : 'WebGL 2';
  });
  console.log(phone ? 'Mobile viewport' : 'Desktop', gpu);
  async function measure(ms) {
    return page.evaluate(async (ms) => {
      const t = performance.now();
      await new Promise((resolve) => setTimeout(resolve, ms));
      const durations = (times) => times.slice(1).map((v, i) => v - times[i]);
      const r = raf.filter((x) => x >= t);
      const f = frames.filter((x) => x >= t);
      const gaps = durations(f).sort((a, b) => a - b);
      const rate = (seq) => (seq.length < 2 ? 0 : (1000 * (seq.length - 1)) / (seq.at(-1) - seq[0]));
      return {
        fps: +rate(f).toFixed(1),
        screen: +rate(r).toFixed(1),
        draws: f.length,
        p95: +(gaps[Math.floor(gaps.length * 0.95)] || 0).toFixed(1),
        max: Math.round(gaps.at(-1) || 0),
      };
    }, ms);
  }
  async function pause() {
    await page.click('#motion');
    await page.waitForTimeout(320);
    const { draws } = await measure(1100);
    assert.equal(draws, 0, 'Rendering continued while paused');
    await page.click('#motion');
  }
  const results = [await measure(1100)];
  await pause();
  await page.fill('#dd', '23');
  await page.fill('#mm', '08');
  await page.fill('#yyyy', '1980');
  const start = await page.evaluate(() => performance.now());
  await page.click('#begin-form button');
  for (let i = 1; i <= 14; i++) {
    if (i > 1) await page.click('#next-page');
    await page.waitForFunction(
      (i) =>
        document.querySelector('#exhibit-' + i + ' canvas[data-live]') &&
        Math.abs(document.getElementById('story-' + i).getBoundingClientRect().top) < 2,
      i,
    );
    await page.waitForTimeout(180);
    results.push(await measure(1050));
    if (i === 2) await pause();
  }
  const stalls = await page.evaluate((t) => window.stalls.filter(([s]) => s >= t).map(([, d]) => d), start);
  console.log('FPS cover then 1–14', results.map((d) => d.fps).join(' '));
  console.log(
    'Worst p95 (ms)',
    Math.max(...results.map((d) => d.p95)),
    'max (ms)',
    Math.max(...results.map((d) => d.max)),
    'tasks >=50ms after date submission (ms)',
    stalls,
  );
  assert.deepEqual(errors, []);
  for (const [i, r] of results.entries())
    assert.ok(r.draws > 0 && r.fps >= 0.9 * Math.min(r.screen, 60), 'Low frame rate in scene ' + i);
  console.log('Cover and chapter pause yielded zero frames.');
} finally {
  await browser.close();
  close();
}
