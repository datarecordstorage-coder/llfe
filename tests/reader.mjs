import { chromium } from 'playwright-core';
import { preview } from './server.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
const { url, close } = await preview();
const errs = [];
async function open(width, height, flags = {}) {
  const page = await browser.newPage({ viewport: { width, height }, timezoneId: 'Asia/Kolkata', ...flags });
  page.on('pageerror', (e) => {
    errs.push(e.message);
    console.error(e.message.slice(0, 160));
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|WebGLProgram/i.test(m.text()))
      errs.push(m.text().slice(0, 140));
  });
  page.on('response', (r) => {
    if (r.url().startsWith(url) && r.status() >= 400) errs.push(r.url());
  });
  page.setDefaultTimeout(7000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#clock-piece canvas');
  return page;
}
async function enter(page, date) {
  await page.locator('#dd').click();
  await page.keyboard.type(date, { delay: 30 });
  await page.click('#begin-form button');
}
async function chapter(p, i) {
  await p.waitForSelector('#story-' + i + '.in-view canvas');
  await p.waitForFunction(
    (i) => Math.abs(document.querySelector('#story-' + i).getBoundingClientRect().top) < 2,
    i,
  );
}
async function jump(p, i) {
  await p.click('#chapters');
  await p
    .locator('#all-chapters button')
    .nth(i - 1)
    .click();
  await chapter(p, i);
}
async function checkSize(p) {
  return p.evaluate(() => {
    const list = [];
    const w = innerWidth;
    const box = (sel) => document.querySelector(sel).getBoundingClientRect();
    const a = box('#cover h1 span:first-child'),
      b = box('#cover h1 span:last-child'),
      c = box('#clock-piece');
    if (
      a.left < 0 ||
      b.right > w + 2 ||
      ((a.right > c.left + c.width * 0.2 || b.left < c.right - c.width * 0.2) &&
        c.top < a.bottom &&
        c.bottom > a.top)
    )
      list.push('title');
    for (const item of document.querySelectorAll(
      '.spread .leaf,.spread h2,.spread .pair,.date-box,#mast,#begin-form,.links>.ink-btn,.copy,.links,#reader .visual',
    )) {
      const rect = item.getBoundingClientRect();
      if (rect.x < -2 || rect.right > w + 2 || item.scrollWidth > item.clientWidth + 3)
        list.push(
          (item.closest('article')?.dataset.page || 0) +
            '-' +
            item.className +
            ':' +
            (item.scrollWidth - item.clientWidth),
        );
    }
    return list;
  });
}
try {
  const d = await open(1440, 900);
  await d.waitForTimeout(700);
  const face = await d.evaluate(async () => {
    await document.fonts.ready;
    const el = document.querySelector('#cover h1');
    return [
      getComputedStyle(el).fontWeight,
      [...document.fonts].filter((f) => f.family === 'EngineDisplay').map((f) => f.status),
    ];
  });
  console.log('Headline', face);
  assert.equal(face[0], '700');
  await enter(d, '31022000');
  assert.ok((await d.innerText('#begin-error')).length > 0);
  await d.fill('#dd', '');
  await enter(d, '29022000');
  await chapter(d, 1);
  assert.match(await d.innerText('#sentence-1'), /Tuesday/);
  assert.ok(!d.url().includes('2000'));
  await d.click('#primary-1');
  assert.match(await d.innerText('#content'), /2028/);
  await d.keyboard.press('Escape');
  await d.click('#next-page');
  await chapter(d, 2);
  await d.click('[data-trend="2"]');
  await d.locator('#big-chart').press('End');
  assert.match(await d.innerText('#plot-reading'), /12.0 s/);
  await d.keyboard.press('Escape');
  await d.click('#primary-2');
  await d.fill('#bpm', '83');
  await d.click('#preferences .primary');
  await d.waitForFunction(() => document.getElementById('sentence-2').textContent.includes('83 beats'));
  await d.locator('#curve-2').press('End');
  assert.match(await d.innerText('#curve-2 output'), /16 beats/);
  await d.click('#motion');
  for (let i = 3; i <= 14; i++) {
    await jump(d, i);
    const label = await d.innerText('#sentence-' + i);
    assert.ok(label && !/undefined|NaN|Infinity/.test(label));
    await d.waitForTimeout(210);
    assert.equal(await d.locator('.visual canvas[data-live]').count(), 1);
    if ([4, 7, 8].includes(i)) {
      await d.click('[data-trend="' + i + '"]');
      await d.locator('#big-chart').press('Home');
      const first = await d.innerText('#plot-reading');
      await d.click('#plot-more');
      assert.notEqual(await d.innerText('#plot-reading'), first);
      await d.keyboard.press('Escape');
    }
    if (i === 4) {
      await d.locator('#orbit-range').press('Home');
      assert.match(await d.innerText('#sentence-4'), /0 km/);
      assert.equal(
        await d.innerText('#curve-4 output'),
        await d.innerText('#pair-4 strong:first-of-type').catch(() => ''),
      );
      await d.locator('#orbit-range').press('End');
    }
    if (i === 5) {
      await d.click('#exhibit-5 .figure-note');
      await d.waitForSelector('#viewer[open] canvas[data-live]');
      await d.click('#viewer-in');
      await d.click('#viewer-home');
      await d.keyboard.press('Escape');
      await chapter(d, 5);
      await d.selectOption('#pick-planet', '5');
      assert.match(await d.innerText('#sentence-5'), /Saturn/);
      await d.click('#toggle-epoch');
      assert.match(await d.innerText('#pair-5'), /Today/);
    }
    if (i === 8) {
      await d.click('#minor-8');
      await d.selectOption('#city', { label: 'New Delhi' });
      await d.click('#horizon-form button');
      const delhi = await d.innerText('#rise-results');
      assert.match(delhi, /Sunrise/);
      await d.selectOption('#city', { label: 'Mumbai' });
      assert.notEqual(await d.innerText('#rise-results'), delhi);
      await d.selectOption('#city', { label: 'New York' });
      assert.match(await d.innerText('#rise-results'), /America\/New_York/);
      await d.fill('#lat', '12.2');
      assert.equal(await d.innerText('#rise-results'), '');
      await d.keyboard.press('Escape');
    }
    if (i === 12) {
      await d.locator('#future-year').press('End');
      assert.equal(await d.innerText('#f-label'), '50');
    }
    if ([3, 4, 11].includes(i)) {
      await d.click('#primary-' + i);
      await d.waitForSelector('body:not(.reading)');
      await d.click('#to-story');
      await chapter(d, i);
    } else {
      await d.click('#primary-' + i);
      await d.waitForSelector('#modal[open]');
      if (i === 13) {
        await d.fill('#other-day', '1999-06-01');
        await d.click('#pair-form button');
        assert.match(await d.innerText('#sentence-13'), /days apart/);
      } else await d.keyboard.press('Escape');
    }
  }
  console.log('14 chapters, calculations, profile, charts, chapter links and dashboard returns passed.');
  for (const [w, h] of [
    [1920, 1080],
    [1366, 768],
    [1024, 768],
    [900, 900],
    [820, 1180],
    [768, 1024],
    [430, 932],
    [390, 844],
    [375, 667],
    [360, 740],
    [320, 640],
  ]) {
    await d.setViewportSize({ width: w, height: h });
    await d.waitForTimeout(130);
    const issues = await checkSize(d);
    if (issues.length) errs.push(w + 'px overflow ' + issues.join(','));
  }
  await d.close();
  const m = await open(390, 844, { isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await m.fill('#dd', '01');
  await m.fill('#mm', '03');
  await m.fill('#yyyy', '2001');
  await m.click('#precise');
  await m.fill('#birth-time', '17:45:00');
  await m.selectOption('#zone', 'Asia/Kolkata');
  await m.click('#profile .primary');
  await chapter(m, 1);
  assert.match(await m.innerText('#sentence-1'), /17:45/);
  await jump(m, 7);
  await m.tap('[data-trend="7"]');
  for (const w of [390, 320]) {
    await m.setViewportSize({ width: w, height: 740 });
    assert.ok(await m.locator('#modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  await m.setViewportSize({ width: 390, height: 844 });
  await m.tap('#close');
  await m.click('#primary-7');
  assert.match(await m.innerText('#content'), /No data/);
  await m.click('#close');
  await jump(m, 8);
  await m.tap('#exhibit-8 .figure-note');
  await m.waitForSelector('#viewer[open] canvas[data-live]');
  await m.tap('#viewer-in');
  await m.tap('#viewer-close');
  await chapter(m, 8);
  await m.click('#primary-8');
  assert.match(await m.innerText('#content'), /Moon illumination/);
  await m.click('#close');
  await m.click('#back-cover');
  await m.waitForSelector('#cover.in-view');
  await m.close();
  assert.deepEqual(errs, []);
  console.log('11 viewport checks, mobile time, independent sky and world checks passed.');
} finally {
  await browser.close();
  close();
}
