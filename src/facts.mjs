import { missions } from './almanac.mjs';
import { Temporal } from '@js-temporal/polyfill';
import {
  Illumination,
  SearchMoonPhase,
  SearchLunarEclipse,
  SearchGlobalSolarEclipse,
  GeoVector,
  EquatorFromVector,
  Constellation,
  SearchRiseSet,
  Observer,
} from 'astronomy-engine';
import { moon, DAY, AU, position, planets } from './model.mjs';
import world from '../data/world.json' with { type: 'json' };
export const format = (n) => n.toLocaleString('en-US');
export const names = [
  'Time alive',
  'Vital signs',
  'Biology',
  'Motion',
  'Solar system',
  'Mind & time',
  'World',
  'Birth sky',
  'History',
  'Milestones',
  'Life in weeks',
  'Future you',
  'Two lives',
  'Sources',
];
export const histories = [
  ...missions,
  [
    '1969-07-20',
    'Apollo 11 landed on the Moon',
    'https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html',
  ],
  ['1977-09-05', 'Voyager 1 left Earth', 'https://science.nasa.gov/mission/voyager/voyager-1/'],
  [
    '1990-04-24',
    'Hubble launched into orbit',
    'https://science.nasa.gov/mission/hubble/observatory/missions-to-hubble/deployment/',
  ],
  ['2021-02-18', 'Perseverance landed on Mars', 'https://science.nasa.gov/mission/mars-2020-perseverance/'],
  ['2021-12-25', 'The James Webb Space Telescope launched', 'https://science.nasa.gov/mission/webb/launch/'],
].sort((a, b) => a[0].localeCompare(b[0]));
export function lunarSample(ms) {
  const t = new Date(ms),
    m = moon(ms);
  const label = [
    'New moon',
    'Waxing crescent',
    'First quarter',
    'Waxing gibbous',
    'Full moon',
    'Waning gibbous',
    'Last quarter',
    'Waning crescent',
  ][Math.round(m.phase / 45) % 8];
  const illuminated = Illumination('Moon', t);
  return { ...m, label, lit: illuminated.phase_fraction * 100, angle: illuminated.phase_angle, ms };
}
export function sky(ms) {
  const t = new Date(ms);
  const constellation = (body) => {
    const v = EquatorFromVector(GeoVector(body, t, true));
    return Constellation(v.ra, v.dec).name;
  };
  return {
    ...lunarSample(ms),
    full: SearchMoonPhase(180, t, 32).date.valueOf(),
    newMoon: SearchMoonPhase(0, t, 32).date.valueOf(),
    solarEclipse: +SearchGlobalSolarEclipse(t).peak.date,
    lunarEclipse: +SearchLunarEclipse(t).peak.date,
    moonSign: constellation('Moon'),
    sunSign: constellation('Sun'),
    sunKm: position('Earth', ms).au * AU,
  };
}
export function localSky(b, lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    throw Error('Enter a valid latitude and longitude.');
  const start = b.startOfDay(),
    end = start.add({ days: 1 }).epochMilliseconds;
  const obs = new Observer(lat, lon, 0);
  function crossing(name, dir) {
    const t = SearchRiseSet(name, obs, dir, new Date(start.epochMilliseconds), 1.1);
    return t && +t.date < end ? +t.date : null;
  }
  return [crossing('Sun', 1), crossing('Sun', -1), crossing('Moon', 1), crossing('Moon', -1)];
}
export function calendarFacts(b, ms) {
  const birth = b.toPlainDate(),
    date = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(b.timeZoneId).toPlainDate();
  const count = birth.until(date).days + 1;
  const weekdays = Array.from(
    { length: 7 },
    (_, i) => Math.floor(count / 7) + Number((i + 1 - b.dayOfWeek + 7) % 7 < count % 7),
  );
  const firstYear = b.year - (b.month < 3 ? 1 : 0),
    lastYear = date.year - (date.month < 3 && !(date.day === 29 && date.month === 2) ? 1 : 0);
  const leaps = (y) => Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
  const leapdays = leaps(lastYear) - leaps(firstYear);
  // Treat these as civil dates. UTC here is just a Gregorian day counter.
  const today = Date.UTC(date.year, date.month - 1, date.day);
  const weekday = b.dayOfWeek % 7;
  let match = 0,
    nextSame;
  for (let yr = b.year + 1; yr <= date.year + 400; yr++) {
    const d = new Date(Date.UTC(yr, b.month - 1, b.day));
    if (d.getUTCDate() !== b.day || d.getUTCDay() !== weekday) continue;
    if (+d <= today) match++;
    else {
      nextSame = yr;
      break;
    }
  }
  return {
    weekdays,
    leapdays,
    match,
    nextSame,
    count,
    weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][b.dayOfWeek - 1],
    weekend: weekdays[5] + weekdays[6],
  };
}
export const series = world;
export function worldRows(year) {
  return world.map(({ values, id, updated }, i) => {
    const last = +Object.keys(values).at(-1);
    const print = (v) =>
      v == null ? 'No data' : i === 0 ? format(v) : v.toFixed(1) + (i === 3 ? ' yr' : '%');
    return {
      title: ['World population', 'Living in cities', 'Internet users', 'Life expectancy at birth'][i],
      original: values[year],
      current: values[last],
      at: print(values[year]),
      now: print(values[last]),
      last,
      id,
      updated,
    };
  });
}
export function birthdays(b, end) {
  const elapsed = end - b.epochMilliseconds;
  const seconds = elapsed / 1000,
    days = elapsed / DAY;
  const series = [
    [1000, DAY, 'days'],
    [10000, DAY, 'days'],
    [1000, 7 * DAY, 'weeks'],
    [100000, 3600000, 'hours'],
    [1000000, 60000, 'minutes'],
    [1e8, 1000, 'seconds'],
    [1e9, 1000, 'seconds'],
  ];
  const seen = new Set();
  return series
    .map(([step, scale, label]) => {
      const value = (Math.floor(elapsed / scale / step) + 1) * step;
      return [format(value) + ' ' + label, b.epochMilliseconds + scale * value];
    })
    .sort((a, b) => a[1] - b[1])
    .filter(([name]) => !seen.has(name) && seen.add(name));
}
export function yearsOnPlanet(start, end, i) {
  return (end - start) / DAY / planets[i].period;
}
