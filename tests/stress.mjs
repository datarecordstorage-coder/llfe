import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { preview } from './server.mjs';
// Simulated CPU constraint. Chrome continues to use the host GPU.

const { url, close } = await preview();
const b = await chromium.launch({ channel: 'chrome' });
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    timezoneId: 'Asia/Kolkata',
  });
  p.setDefaultTimeout(18000);
  const session = await p.context().newCDPSession(p);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const faults = [];
  p.on('pageerror', (e) => faults.push(e.message.slice(0, 100)));
  p.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.url().slice(-56));
  });
  await p.addInitScript(() => {
    window.tasks = [];
    window.framesAt = [];
    window.clockStart = 0;
    window.drawAt = [];
    const recording = (t) => {
      framesAt.push(t);
      requestAnimationFrame(recording);
    };
    requestAnimationFrame(recording);
    const measure = (c) => {
      if (!c.closest('#clock-piece,.in-view,#viewer[open]')) return;
      if (drawAt.at(-1)?.[1] !== framesAt.length) drawAt.push([performance.now(), framesAt.length]);
    };
    for (let [obj, fn] of [
      [WebGL2RenderingContext.prototype, 'clear'],
      [ImageBitmapRenderingContext.prototype, 'transferFromImageBitmap'],
    ]) {
      const orig = obj[fn];
      obj[fn] = function (...args) {
        if (fn.includes('transfer') && !clockStart) clockStart = performance.now();
        measure(this.canvas);
        return orig.apply(this, args);
      };
    }
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => tasks.push([Math.round(e.startTime), Math.round(e.duration)])),
    ).observe({ type: 'longtask', buffered: true });
  });
  await p.goto(url);
  await p.waitForSelector('#clock-piece:not(.still-clock) canvas');
  await p.waitForTimeout(1400);
  console.log(
    'Version / paint and clock ms / long tasks / KiB transferred',
    await p.evaluate(() => [
      document.querySelector('script[src*="life.js"]')?.src.split('=')[1] || 'offline',
      Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
      Math.round(clockStart),
      tasks,
      Math.round(performance.getEntriesByType('resource').reduce((t, r) => t + r.transferSize, 0) / 1024),
    ]),
  );
  const summary = async (type, start) =>
    p.evaluate(
      ({ type, start }) => {
        const m = (a) => {
          let g = a
            .slice(1)
            .map((t, i) => t - a[i])
            .sort((a, b) => a - b);
          return [
            +((1000 * g.length) / (a.at(-1) - a[0])).toFixed(1),
            Math.round(g.at(-1)),
            g.filter((d) => d > 25).length,
            g.length,
          ];
        };
        return [
          type,
          m(framesAt.filter((t) => t >= start)),
          m(drawAt.map((e) => e[0]).filter((t) => t >= start)),
        ];
      },
      { type, start },
    );
  const now = () => p.evaluate(() => performance.now());
  const results = [],
    trans = [];
  async function record(i, ms) {
    let start = await now();
    await p.waitForTimeout(ms);
    results.push(await summary(i, start));
  }
  await record(0, 2600);
  for (let [key, v] of [
    ['dd', '29'],
    ['mm', '02'],
    ['yyyy', '2000'],
  ])
    await p.fill('#' + key, v);
  const total = await now();
  for (let i = 1; i <= 14; i++) {
    const start = await now();
    await p.tap(i === 1 ? '#begin-form button' : '#next-page');
    await p.waitForFunction(
      (i) =>
        document.querySelector('#exhibit-' + i + ' canvas[data-live]') &&
        Math.abs(document.getElementById('story-' + i).getBoundingClientRect().top) < 2,
      i,
    );
    await p.waitForTimeout(100);
    trans.push(await summary(i, start));
    await record(i, i === 5 ? 2000 : 1350);
  }
  const full = await summary('all', total);
  const js = await p.evaluate((t) => tasks.filter((e) => e[0] >= t), total);
  console.log('360x740 at 4x CPU slowdown. Cover then 1–14', results.map((r) => r[2][0]).join(' '));
  console.log(
    'Navigation + reading: FPS, peak gap ms, gaps over 25ms, intervals. RAF',
    full[1],
    'WebGL',
    full[2],
  );
  console.log('Peak transition RAF gaps (ms)', trans.map((t) => t[1][1]).join(' '));
  console.log(
    'Long tasks after starting (ms)',
    js.map((e) => e[1]),
  );
  assert.deepEqual(faults, []);
  for (const [i, screen, atlas] of results) {
    assert.ok(atlas[3] > 0 && atlas[0] >= Math.min(screen[0], 60) * 0.9, 'rendering slowed in ' + i);
  }
} finally {
  await b.close();
  close();
}
