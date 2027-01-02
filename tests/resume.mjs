import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from './server.mjs';
const { url, close } = await preview();
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    timezoneId: 'Asia/Kolkata',
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url().slice(0, 120));
  });
  p.on('console', (m) => {
    if (/GL_INVALID|WebGLProgram|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 180));
  });
  await p.addInitScript(() => {
    window.slow = [];
    new PerformanceObserver((l) => slow.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({
      type: 'longtask',
    });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, o) {
      return get.call(this, t, t === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o);
    };
  });
  await p.goto(url);
  await p.waitForSelector('#clock-piece:not(.still-clock) canvas');
  await p.waitForTimeout(1150);
  console.log('Cold load main thread tasks >=50ms', await p.evaluate(() => slow.slice(0, 8)));
  await p.tap('#motion');
  for (const [key, value] of [
    ['dd', '29'],
    ['mm', '02'],
    ['yyyy', '2000'],
  ])
    await p.fill('#' + key, value);
  await p.tap('#begin-form button');
  const chapter = (i) => p.waitForSelector('#story-' + i + '.in-view canvas[data-live]');
  async function jump(i) {
    await p.click('#chapters');
    await p
      .locator('#all-chapters button')
      .nth(i - 1)
      .click();
    await chapter(i);
  }
  const get = (s) => p.innerText(s);
  await chapter(1);
  const duplicates = await p.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    return ids.filter((value, i) => ids.indexOf(value) !== i);
  });
  assert.deepEqual(duplicates, [], 'The reader and dashboard must have unique IDs');
  assert.equal(await get('#birth-week [aria-current] b'), '29');
  assert.equal(await p.evaluate(() => localStorage.getItem('lifeEngine.v2')), null);
  const sample = (chapter = 8) =>
    p.locator('#exhibit-' + chapter + ' canvas[data-live]').evaluate((c) => {
      const d = document.createElement('canvas');
      d.width = d.height = 64;
      const ctx = d.getContext('2d');
      ctx.drawImage(c, 0, 0, 64, 64);
      return ctx.getImageData(0, 0, 64, 64).data.reduce((s, x, i) => s + (i % 4 === 1 ? x : 0), 0);
    });
  await p.waitForTimeout(350);
  const february = await sample(1);
  async function changeMonth(mm) {
    await p.tap('#back-cover');
    await p.fill('#mm', mm);
    await p.tap('#begin-form button');
    await chapter(1);
    await p.waitForTimeout(350);
    return sample(1);
  }
  const june = await changeMonth('06');
  assert.ok(Math.abs(june - february) > 500, 'Earth did not reflect the new birth month');
  const restored = await changeMonth('02');
  assert.ok(Math.abs(restored - february) < Math.abs(june - february) / 4, 'Earth lighting was not restored');
  await p.locator('#page-scrub').press('ArrowRight');
  await chapter(2);
  assert.equal(await p.inputValue('#page-scrub'), '2');
  await jump(11);
  await p.locator('#week-scan').press('Home');
  assert.match(await get('#week-scan-label'), /1 · 29 Feb 2000/);
  await p.locator('#week-scan').press('ArrowRight');
  assert.match(await get('#week-scan-label'), /2 · 7 Mar 2000/);
  await p.reload();
  await chapter(11);
  assert.equal(await p.inputValue('#week-scan'), '2');
  await jump(5);
  await p.selectOption('#pick-planet', '5');
  await p.tap('#inspect');
  await p.waitForSelector('#viewer.inspecting canvas[data-live]');
  assert.equal(await get('#viewer-name'), 'Saturn');
  for (let i = 0; i < 8; i++) {
    await p.tap('#body-next');
    await p.waitForTimeout(80);
  }
  assert.equal(await get('#viewer-name'), 'Saturn');
  await p.tap('#viewer-close');
  await chapter(5);
  await jump(7);
  await p.click('#primary-7');
  assert.match(await get('#content'), /0\.56 °C above/);
  assert.match(await get('#air-reading'), /369\.65 ppm/);
  await p.tap('#air-next');
  assert.match(await get('#air-reading'), /Feb 2001/);
  await p.locator('#air-trend').press('Home');
  assert.match(await get('#air-reading'), /Feb 1979/);
  await p.tap('#close');
  await jump(9);
  assert.match(await get('#sentence-9'), /first resident crew/);
  await p.tap('#next-flight');
  assert.match(await get('#sentence-9'), /Kalpana-1/);
  assert.equal(await get('#mission-year'), '2002');
  await p.tap('#primary-9');
  assert.match(await get('#content'), /Peak brightness/);
  await p.tap('#close');
  await jump(8);
  await p.waitForTimeout(600);
  const night = await sample();
  await p.locator('#curve-8').press('Home');
  for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(200);
  assert.match(await get('#curve-8 output'), /72\.0%/);
  assert.match(await get('#sentence-8'), /72\.0%/);
  assert.ok((await sample()) > night * 1.15, 'Moon should brighten as the illuminated fraction increases');
  await p.tap('[data-trend="8"]');
  await p.tap('#plot-more');
  await p.tap('#close');
  const value = await get('#curve-8 output');
  assert.match(value, /15\.5d/);
  await p.reload();
  await chapter(8);
  assert.equal(await get('#curve-8 output'), value);
  assert.equal(await p.inputValue('#dd'), '29');
  assert.ok(!p.url().includes('2000'));
  await p.tap('#lunar-return');
  assert.match(await get('#curve-8 output'), /30\.7%/);
  await p.tap('#chapters');
  await p.tap('#forget-tab');
  await p.tap('#clear');
  await p.reload();
  await p.waitForSelector('#clock-piece:not(.still-clock) canvas');
  assert.equal(await p.inputValue('#dd'), '');
  assert.deepEqual(errors, []);
  console.log('Close-ups, observations, timeline, Earth and lunar pixels, tab resume and clear passed.');
} finally {
  await b.close();
  close();
}
