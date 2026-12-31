import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { preview } from './server.mjs';
const { url, close } = await preview();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
const screenshots = !!process.env.CAPTURE;
async function capture(page, name) {
  if (screenshots) await page.screenshot({ path: '../' + name + '.jpg', quality: 96 });
}
async function pageFor(width, height, opts = {}) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'dark', ...opts });
  page.on('pageerror', (e) => {
    console.log(e.stack.slice(0, 410));
    errors.push(e.message);
  });
  page.setDefaultTimeout(5500);
  return page;
}
try {
  const page = await pageFor(1440, 1024);
  const get = (sel) => page.locator(sel).innerText(),
    click = (sel) => page.locator(sel).first().click();
  async function lab(p) {
    await p.click('#chapters');
    await p.click('#details-view');
    await p.waitForSelector('#globe canvas');
  }
  await page.goto(url);
  await lab(page);
  await page.waitForSelector('#globe canvas');
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'light');
  await capture(page, 'Life-Engine');
  await click('#pause');
  await click('#sunlight');
  assert.match(await get('#sun-label'), /UTC/);
  await click('#sunlight');
  await click('#in');
  await click('#out');
  await click('#expand');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#stage.big').count(), 0);
  await click('#launch');
  await page.fill('#date', '2000-02-29');
  await page.fill('#birth-time', '21:15:00');
  await page.selectOption('#zone', 'Asia/Kolkata');
  await page.check('#remember');
  await click('#profile .primary');
  await page.waitForSelector('#modal', { state: 'hidden' });
  assert.match(await get('#born'), /29 Feb 2000/);
  assert.ok(!page.url().includes('2000'));
  await click('#start-time');
  assert.equal(await get('#val0'), '0');
  assert.equal(await get('#val1'), '0');
  assert.equal(await get('#val3'), '0 km');
  await click('#now-time');
  await click('[data-card="1"]');
  await click('#content [data-action="settings"]');
  await page.fill('#bpm', '80');
  await click('#preferences .primary');
  assert.match(await get('#detail1'), /80 beats/);
  await page.reload();
  await lab(page);
  await page.waitForSelector('#cards button');
  assert.match(await get('#detail1'), /80 beats/);
  await page.setInputFiles('#upload', {
    name: 'daily.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('date,steps\n2020-02-29,10\n2020-03-02,20'),
  });
  await page.waitForFunction(() => document.getElementById('step-totals').innerText.startsWith('30 '));
  await click('#drop');
  const downloaded = page.waitForEvent('download');
  await click('#save');
  const file = await downloaded;
  assert.match(readFileSync(await file.path(), 'utf8'), /Heartbeats \(estimated\)/);
  await click('[data-planet="5"]');
  assert.match(await get('#planet-heading'), /SATURN/i);
  await click('#ss-start');
  await click('#play-orbits');
  await page.waitForTimeout(450);
  await click('#play-orbits');
  assert.notEqual(await get('#val0'), '0');
  await click('#ss-now');
  await click('#scale');
  assert.match(await get('#solar-note'), /Linear/);
  await click('#more');
  await click('#home');
  await click('[data-action="compare"]');
  await page.fill('#date', '2000-03-01');
  await click('#compare button');
  assert.match(await get('#comparison'), /older/);
  await click('#close');
  await page.selectOption('#span', '100');
  await page.locator('#weekmap').press('ArrowRight');
  assert.match(await get('#week-label'), /Week /);
  await click('.sources');
  assert.match(await get('#content'), /JPL/);
  await click('#close');
  await click('nav [data-action="earth"]');
  await page.waitForFunction(() => !document.querySelector('#refresh').disabled, null, { timeout: 15000 });
  console.log('USGS online check', await get('#feed'));
  if ((await page.locator('.event').count()) > 1) await page.locator('.event').nth(1).click();
  await page.waitForTimeout(450);
  await capture(page, 'events');
  await click('#close-events');
  await page.route('https://earthquake.usgs.gov/**', (r) => r.abort());
  await click('nav [data-action="earth"]');
  await page.waitForFunction(() => document.querySelector('#feed').innerText.includes('Saved snapshot'));
  assert.ok((await page.locator('.event').count()) > 0);
  await page.keyboard.press('Escape');
  await click('footer [data-action=reset]');
  await click('#clear');
  assert.match(await get('#sample'), /Sample/);
  assert.equal(await page.evaluate(() => localStorage.getItem('lifeEngine.v2')), null);
  console.log(
    'Desktop profile, rewind, estimates, CSV, orbits, milestones, comparison, live and offline paths passed.',
  );
  await page.close();
  const mobile = await pageFor(390, 844, { isMobile: true, hasTouch: true });
  await mobile.goto(url);
  await lab(mobile);
  await mobile.waitForTimeout(850);
  await capture(mobile, 'Mobile');
  await mobile.locator('#menu').click();
  await mobile.locator('nav [data-action="earth"]').click();
  await mobile.waitForSelector('#events canvas');
  await mobile.waitForTimeout(450);
  await capture(mobile, 'mobile-events');
  await mobile.locator('#close-events').click();
  await mobile.locator('#launch').click();
  await mobile.fill('#date', '2012-01-13');
  await capture(mobile, 'mobile-form');
  await mobile.locator('#profile .primary').click();
  assert.match(await mobile.locator('#time-note').innerText(), /assumed noon/);
  for (const width of [320, 375, 412, 720, 768, 900, 1024, 1280]) {
    await mobile.setViewportSize({ width, height: 850 });
    await mobile.waitForTimeout(120);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), width);
    const over = await mobile.evaluate(() =>
      [
        ...document.querySelectorAll(
          'button.metric,.rate,.block,.timebar,.under,.planet,.intro,.actions,.milestones,#world,.bar',
        ),
      ]
        .filter((e) => e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className),
    );
    assert.deepEqual(over, [], 'Overflow at ' + width + ': ' + over.join(','));
  }
  await mobile.close();
  console.log('Touch profile and responsive layouts passed.');
  const classic = await pageFor(1250, 820);
  await classic.goto(url + '#classic');
  await classic.waitForSelector('#f-date', { state: 'attached' });
  await classic.fill('#f-date', '2000-02-29');
  await classic.click('#launch-btn');
  await classic.waitForSelector('#dashboard.on');
  await classic.waitForTimeout(600);
  assert.equal(await classic.evaluate(() => document.documentElement.dataset.theme), 'light');
  assert.ok(!classic.url().includes('2000'));
  await classic.close();
  console.log('Classic view passed.');
  const basic = await pageFor(900, 800, { reducedMotion: 'reduce' });
  await basic.addInitScript(() => {
    window.Worker = undefined;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...args) {
      return t === 'webgl2' ? null : get.call(this, t, ...args);
    };
  });
  await basic.goto(url);
  async function checkStill(sel) {
    const still = basic.locator(sel);
    await still.waitFor();
    assert.ok(
      await still.evaluate(async (el) => {
        const match = getComputedStyle(el).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/);
        if (!match) return false;
        const img = new Image();
        img.src = match[1];
        await img.decode();
        return img.naturalWidth > 100;
      }),
      sel + ' must have a usable poster',
    );
  }
  await checkStill('#clock-piece.still-clock');
  await basic.click('#read-sample');
  await checkStill('#exhibit-1.no-gl');
  await lab(basic);
  await basic.waitForSelector('#globe canvas');
  await basic.waitForTimeout(500);
  assert.equal(await basic.locator('#pause').getAttribute('aria-label'), 'Play rotation');
  assert.match(await basic.locator('#status').innerText(), /lightweight/);
  await basic.close();
  assert.deepEqual(errors, []);
  console.log('Reduced motion and no-WebGL fallback passed.');
} finally {
  close();
  await browser.close();
}
