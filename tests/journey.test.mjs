import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import { parseBirth, sample, speed, age, DAY, orbitDistance } from '../src/model.mjs';
import { sky, localSky, calendarFacts, worldRows, yearsOnPlanet, birthdays } from '../src/facts.mjs';
import { trend } from '../src/trends.mjs';

const born = (date, time = '12:00', zone = 'UTC') => parseBirth({ ...sample, date, time, zone });
const at = Date.parse('2026-11-04T18:03Z');
test('Calendar counts match independently enumerated dates through leap years and month ends', () => {
  for (const d of [
    '1900-01-01',
    '1928-02-29',
    '1999-12-31',
    '2000-02-29',
    '2001-02-28',
    '2004-03-01',
    '2026-11-04',
  ]) {
    const facts = calendarFacts(born(d), at);
    let leaps = 0;
    const weekdays = Array(7).fill(0);
    for (let t = Date.parse(d); t <= at; t += DAY) {
      const day = new Date(t);
      weekdays[(day.getUTCDay() + 6) % 7]++;
      if (day.getUTCMonth() === 1 && day.getUTCDate() === 29) leaps++;
    }
    assert.deepEqual(facts.weekdays, weekdays);
    assert.equal(facts.leapdays, leaps);
    assert.equal(
      facts.count,
      weekdays.reduce((a, b) => a + b, 0),
    );
  }
});
test('US Naval Observatory data, Delhi 2024-04-08, daylight and lunar crossings within 90 seconds', () => {
  // https://aa.usno.navy.mil/api/rstt/oneday?date=2024-04-08&coords=28.6139,77.2090&tz=5.5
  const b = born('2024-04-08', '12:00', 'Asia/Kolkata');
  const rise = localSky(b, 28.6139, 77.209);
  const observed = ['06:03', '18:43', '05:40', '18:24'].map((t) =>
    Date.parse('2024-04-08T' + t + ':00+05:30'),
  );
  for (const i of observed.keys()) assert.ok(Math.abs(rise[i] - observed[i]) < 90000);
  assert.ok(sky(b.epochMilliseconds).lit < 0.5);
  assert.throws(() => localSky(b, 91, 0));
  assert.deepEqual(localSky(born('2024-06-20'), 89, 0).slice(0, 2), [null, null]);
});
test('Birth sky, eclipse day, planetary ages and milestone ordering', () => {
  const b = born('2024-04-08', '12:00');
  const v = sky(b.epochMilliseconds);
  assert.ok(v.full > b.epochMilliseconds && v.newMoon > b.epochMilliseconds);
  assert.equal(new Date(v.solarEclipse).toISOString().slice(0, 10), '2024-04-08');
  assert.ok(v.lit < 1);
  for (const date of ['1900-01-01', '1955-04-30', '2000-02-29', '2019-01-31']) {
    const start = born(date);
    const goals = birthdays(start, at);
    // 300 million seconds and 5 million minutes can coincide.
    assert.ok(goals.length >= 5 && goals[0][1] > at && goals.every((p, i) => !i || p[1] >= goals[i - 1][1]));
    assert.equal(new Set(goals.map(([name]) => name)).size, goals.length);
    const today = age(start, at);
    assert.ok(today.span.days >= 0 && today.span.months >= 0 && today.next.epochMilliseconds > at);
    assert.ok(yearsOnPlanet(start.epochMilliseconds, at, 0) > yearsOnPlanet(start.epochMilliseconds, at, 1));
  }
});
test('Missing World Bank records stay absent. No substitution of a later year.', () => {
  assert.ok(worldRows(1933).every((r) => r.at === 'No data'));
  assert.equal(worldRows(2000)[2].at, 'No data');
  assert.ok(worldRows(2000)[0].original > 6e9);
  assert.ok(worldRows(2024).every((r) => Number.isFinite(r.original)));
});
test('Chart cursors follow date and rates, including a point between orbit samples', () => {
  const s = { start: Date.parse('2000-02-29T03:14Z'), now: at, bpm: 80, path: 0.5281, year: 2000 };
  const pulse = trend(2, s);
  assert.equal(pulse.points.at(-1), 16);
  assert.equal(trend(2, { ...s, bpm: 60 }).points.at(-1), 12);
  const orbit = trend(4, s);
  assert.equal(orbit.points[orbit.index], speed(s.start + (s.now - s.start) * s.path));
  const pop = trend(7, s);
  assert.equal(pop.points[pop.index], worldRows(s.year)[0].original);
  assert.equal(trend(8, s).points[0], sky(s.start).lit);
});
test('A repeated birth time is one hour apart, even at the same wall time', () => {
  const b = born('2024-11-03', '01:30', 'America/New_York');
  const later = Temporal.ZonedDateTime.from('2024-11-03T01:30-05:00[America/New_York]');
  assert.equal(age(b, later.epochMilliseconds).span.hours, 1);
});
test('Incremental distance cache produces identical results in forward and reverse order', () => {
  const start = Date.UTC(1900, 0, 1);
  const warm = orbitDistance(start),
    sync = orbitDistance(start);
  while (!warm.warm(at, 2)) {}
  for (const t of [at, start + 42.8 * DAY, start, at - 1, at + 6 * DAY]) assert.equal(warm(t), sync(t));
});
test('A city uses its own civil date and zone including DST changes', () => {
  const date = Temporal.PlainDate.from('2024-03-10');
  const ny = localSky(date.toZonedDateTime('America/New_York'), 40.713, -74.006);
  const local = (t) => Temporal.Instant.fromEpochMilliseconds(t).toZonedDateTimeISO('America/New_York');
  assert.ok(ny[0] < ny[1]);
  assert.equal(local(ny[0]).hour, 7);
  assert.equal(local(ny[0]).toPlainDate().toString(), date.toString());
  assert.equal(local(ny[0]).offset, '-04:00');
});
test('The lunar chart follows both light and distance without changing birth facts', async () => {
  const { lunarSample } = await import('../src/facts.mjs');
  const start = Date.parse('2000-02-29T06:30Z'),
    chart = trend(8, { start, lunarIndex: 30 });
  assert.equal(chart.index, 30);
  for (const i of [0, 1, 30, 59, 60]) {
    const result = lunarSample(chart.dates[i]);
    assert.equal(result.lit, chart.points[i]);
    assert.ok(result.km > 350000 && result.km < 410000);
    assert.ok(Math.abs(result.lit - (1 + Math.cos((result.angle * Math.PI) / 180)) * 50) < 1e-6);
  }
});
test('Climate, history and fireball lookups handle missing dates and the nearest actual observation', async () => {
  const { climate, nearestEvent, nearestMilestone } = await import('../src/almanac.mjs');
  const { histories } = await import('../src/facts.mjs');
  assert.equal(climate(2000, 2), 0.56);
  assert.equal(climate(1900, 13), null);
  assert.equal(nearestEvent(Date.UTC(1980, 0, 1)), null);
  const first = Date.parse('1988-04-15T03:03:10Z');
  assert.deepEqual(nearestEvent(first + 60000), { time: first, energy: 14 });
  assert.equal(nearestMilestone([{ diff: -17 }, { diff: 0 }, { diff: 9 }]), 1);
  assert.ok(histories.length >= 33);
  assert.ok(
    histories.every(
      ([d, , url], i) =>
        !Number.isNaN(Date.parse(d)) && url.startsWith('https://') && (!i || d > histories[i - 1][0]),
    ),
  );
});

test('Global monthly CO2 is indexed by civil month, with no extrapolation', async () => {
  const { carbon, birthMonths } = await import('../src/almanac.mjs');
  assert.deepEqual(carbon(2000, 2), { ppm: 369.65, uncertainty: 0.14 });
  assert.equal(carbon(1979, 1).ppm, 336.56);
  assert.equal(carbon(1978, 12), null);
  assert.equal(carbon(2025, 13), null);
  assert.equal(carbon(2026, 10), null);
  assert.equal(birthMonths(10).at(-1).year, 2025);
  const chart = trend(15, { year: 2000, month: 2, monthName: 'Feb' });
  assert.equal(chart.points[chart.index], 369.65);
  assert.equal(chart.label(chart.index), '2000 · 369.65 ppm');
});
test('Worker orbit samples match the daily integration through the last partial day', () => {
  const t = Date.UTC(1996, 1, 29, 6, 25);
  const source = orbitDistance(t),
    client = orbitDistance(t);
  client.import(source.export(t + 5234 * DAY));
  for (const days of [0, 0.4, 135, 4055, 5233.8, 5234, 5389.3])
    assert.equal(client(t + days * DAY), source(t + days * DAY));
});
test('Civil weekday matches include leap birthdays across a century', () => {
  const b = born('1972-02-29', '12:00', 'Asia/Kolkata');
  const through = Date.UTC(2101, 4, 1);
  const reference = [];
  for (let yr = 1973; yr <= 2200; yr++) {
    const date = Temporal.PlainDate.from({ year: yr, month: 2, day: 29 });
    if (date.day === 29 && date.dayOfWeek === b.dayOfWeek) reference.push(yr);
  }
  const facts = calendarFacts(b, through);
  assert.equal(facts.match, reference.filter((d) => d <= 2101).length);
  assert.equal(
    facts.nextSame,
    reference.find((d) => d > 2101),
  );
});

test('Quality adapts to sustained GPU pressure, ignores an isolated stall and recovers', async () => {
  const { resolution } = await import('../src/quality.mjs');
  const modest = resolution(() => 2, { deviceMemory: 4 });
  assert.equal(modest(360, 400), 1.4);
  const normal = resolution(() => 2, { deviceMemory: 8, hardwareConcurrency: 8 });
  const frame = (dt = 1 / 60, busy = false) => normal(360, 400, dt, busy);
  assert.equal(frame(0.05), 2);
  for (let i = 0; i < 44; i++) assert.equal(frame(), 2);
  for (let i = 0; i < 12; i++) frame(1 / 60, true);
  assert.equal(frame(), 1.6);
  for (let i = 0; i < 360; i++) frame();
  assert.ok(frame() > 1.6);
});
