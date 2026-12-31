import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  sample,
  DAY,
  AU,
  sunlight,
  age,
  parseBirth,
  summary,
  orbitDistance,
  speed,
  position,
  planets,
  readQuakes,
  readSteps,
  moon,
} from '../src/model.mjs';
const birth = (date, time = '00:00', zone = 'UTC') => parseBirth({ ...sample, date, time, zone });
const utc = Date.parse('2025-01-01T00:00Z');

test('India offset, absent time, repeated and skipped US local times', () => {
  assert.equal(birth('2000-01-01', '', 'Asia/Kolkata').epochMilliseconds, Date.parse('2000-01-01T06:30Z'));
  assert.throws(() => birth('2024-03-10', '02:30', 'America/New_York'), /skipped/);
  const b = { ...sample, date: '2024-11-03', time: '01:30', zone: 'America/New_York' };
  assert.equal(parseBirth({ ...b, late: true }).epochMilliseconds - parseBirth(b).epochMilliseconds, 3600000);
  assert.throws(() => birth('2001-02-29'));
  assert.throws(() => birth('1899-12-31'));
  assert.throws(() => parseBirth(sample, 0));
});
test('leap and month-end constrained anniversaries use the same rule as birthday countdown', () => {
  const b = birth('2000-02-29');
  const first = age(b, Date.parse('2001-02-28'));
  assert.equal(first.span.years, 1);
  assert.equal(first.span.days, 0);
  assert.equal(first.next.epochMilliseconds, Date.parse('2002-02-28'));
  assert.equal(age(birth('2024-01-31'), Date.parse('2024-02-29')).span.months, 1);
  assert.equal(age(birth('2024-01-31'), Date.parse('2024-03-01')).span.days, 1);
  assert.equal(
    age(birth('2024-03-10', '00:00', 'America/New_York'), Date.parse('2024-03-11T04:00Z')).span.days,
    1,
  );
});
test('zero, full day and partial minutes', () => {
  assert.equal(summary(sample, utc, utc).beats, 0);
  assert.deepEqual(summary(sample, utc, utc + DAY), {
    days: 1,
    seconds: 86400,
    beats: 103680,
    breaths: 21600,
    sleep: 7.5,
  });
  assert.equal(summary({ ...sample, bpm: 80 }, utc, utc + 30500).beats, 40);
});
test('Earth distance under rewind, independent hourly quadrature and lunar range', () => {
  const dist = orbitDistance(utc);
  const year = dist(utc + 365.25 * DAY);
  assert.ok(Math.abs(year / (2 * Math.PI * AU) - 1) < 0.001);
  assert.equal(dist(utc), 0);
  assert.equal(dist(utc + DAY / 2), 43200 * speed(utc + DAY / 4));
  let check = 0;
  for (let i = 0; i < 8766; i++) check += 3600 * speed(utc + (i + 0.5) * 3600000);
  assert.ok(Math.abs(check - year) / year < 1e-5);
  const m = moon(utc);
  assert.ok(m.km > 350000 && m.km < 410000);
});
test('JPL Horizons DE441, 2025-Jan-01 00:00:00 TDB, J2000 ecliptic, Sun center, AU', () => {
  const data = JSON.parse(readFileSync(new URL('./horizons.json', import.meta.url)));
  let max = 0;
  for (const p of planets) {
    const [x, y, z] = data[p.name],
      rho = Math.hypot(x, y, z);
    const v = position(p.name, Date.parse('2024-12-31T23:58:51Z'));
    const arcsec = ((Math.acos((x * v.x + y * v.y + z * v.z) / (rho * v.au)) * 180) / Math.PI) * 3600;
    assert.ok(arcsec < 60, p.name);
    assert.ok(Math.abs(v.au / rho - 1) < 0.0001, p.name);
    max = Math.max(max, arcsec);
  }
  console.log(
    'Maximum angle difference across eight planets at the reference instant',
    max.toFixed(2),
    'arcsec.',
  );
});
test('USGS records and offline snapshot validated. Invalid event links rejected', () => {
  const data = JSON.parse(readFileSync(new URL('../data/usgs.json', import.meta.url)));
  const result = readQuakes(data);
  assert.equal(result.events.length, data.metadata.count);
  assert.ok(result.events.every((e) => e.mag >= 4.5 && Math.abs(e.lat) <= 90));
  for (const f of data.features) f.properties.url = 'javascript:invalid';
  assert.throws(() => readQuakes(data));
});
test('CSV validates dates, nonnegative counts and duplicates', () => {
  const input = (s) => readSteps('date,steps\n' + s, '2000-01-01', '2025-01-01');
  assert.equal(input('2020-02-29,123\r\n2020-03-01,0').get('2020-02-29'), 123);
  for (const s of ['2018-02-29,0', '2018-03-01,-4', '2026-01-01,7', '2020-01-01,12\n2020-01-01,5'])
    assert.throws(() => input(s));
});

test('Subsolar point is near the equator at March equinox and in the correct hemisphere at solstices', () => {
  const pt = sunlight(Date.parse('2025-03-20T12:00Z'));
  assert.ok(Math.abs(pt.lat) < 0.2 && Math.abs(pt.lon) < 3);
  assert.ok(sunlight(Date.parse('2025-06-21T12:00Z')).lat > 23);
  assert.ok(sunlight(Date.parse('2025-12-21T12:00Z')).lat < -23);
});
