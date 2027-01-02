import { Temporal } from '@js-temporal/polyfill';
import {
  HelioState,
  HelioVector,
  RotateVector,
  Rotation_EQJ_ECL,
  GeoMoon,
  MoonPhase,
  GeoVector,
  Rotation_EQJ_EQD,
  SiderealTime,
} from 'astronomy-engine';

export const DAY = 86400000;
export const AU = 149597870.7;
export const sample = { date: '2000-01-01', time: '00:00', zone: 'UTC', bpm: 72, rpm: 15, sleep: 7.5 };
// Mean radii in km from JPL Solar System Dynamics, Planetary Physical Parameters.
const radii = [2439.4, 6051.8, 6371.0084, 3389.5, 69911, 58232, 25362, 24622];
export const planets = [
  // Sidereal periods in Julian years, NASA/JPL Planetary Physical Parameters.
  ['Mercury', 0.2408467, '#cbc1b1', 0.387],
  ['Venus', 0.61519726, '#f0bb7d', 0.723],
  ['Earth', 1.0000174, '#69c7ff', 1],
  ['Mars', 1.8808476, '#ff805e', 1.524],
  ['Jupiter', 11.862615, '#edbd93', 5.203],
  ['Saturn', 29.447498, '#ffd384', 9.54],
  ['Uranus', 84.016846, '#95e8e2', 19.2],
  ['Neptune', 164.79132, '#7399ff', 30.1],
].map(([name, years, color, axis], i) => ({ name, period: years * 365.25, color, axis, radius: radii[i] }));

export function parseBirth(p, now = Date.now()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(p.date) || p.date < '1900-01-01')
    throw Error('Choose a date from 1900 onwards.');
  if (p.time && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(p.time))
    throw Error('Enter a valid birth time.');
  const local = Temporal.PlainDateTime.from(p.date + 'T' + (p.time || '12:00'));
  const birth = local.toZonedDateTime(p.zone, { disambiguation: p.late ? 'later' : 'earlier' });
  if (!birth.toPlainDateTime().equals(local))
    throw Error('This time was skipped when the local clocks changed. Choose another time.');
  if (birth.epochMilliseconds > now)
    throw Error('Choose a birth date and time in the past. A blank time uses noon.');
  return birth;
}
export function age(b, ms) {
  const d = Temporal.Instant.fromEpochMilliseconds(Math.trunc(ms)).toZonedDateTimeISO(b.timeZoneId);
  // Use the same constrained anniversary for age and the next birthday.
  // Subtracting dates directly treats 29 Feb → 28 Feb as only 11 months.
  let years = d.year - b.year;
  if (b.add({ years }).epochMilliseconds > ms) years--;
  let months = Math.min(11, (d.year - b.year - years) * 12 + d.month - b.month);
  if (months > 0 && b.add({ years, months }).epochMilliseconds > ms) months--;
  const anchor = b.add({ years, months });
  // Anchor to calendar days, then subtract instants. Identical local times
  // on either side of a fall-back transition can be an hour apart.
  let days = anchor.toPlainDate().until(d.toPlainDate()).days;
  let midnight = days ? anchor.add({ days }).epochMilliseconds : anchor.epochMilliseconds;
  if (days > 0 && midnight > ms) {
    days--;
    midnight = days ? anchor.add({ days }).epochMilliseconds : anchor.epochMilliseconds;
  }
  const delta = Math.floor((ms - midnight) / 1000);
  const hours = Math.floor(delta / 3600),
    minutes = Math.floor(delta / 60) % 60,
    seconds = delta % 60;
  return { span: { years, months, days, hours, minutes, seconds }, next: b.add({ years: years + 1 }) };
}
export function summary(p, birth, now) {
  const diff = Math.max(0, now - birth);
  return {
    days: Math.floor(diff / DAY),
    seconds: Math.floor(diff / 1000),
    beats: Math.floor((diff * p.bpm) / 60000),
    breaths: Math.floor((diff * p.rpm) / 60000),
    sleep: (diff / DAY) * p.sleep,
  };
}
export function position(name, ms) {
  const v = RotateVector(Rotation_EQJ_ECL(), HelioVector(name, new Date(ms)));
  return { x: v.x, y: v.y, z: v.z, au: v.Length() };
}
// Apparent subsolar point in the same signed longitude system as the map.
export function sunlight(ms) {
  const t = new Date(ms);
  const v = RotateVector(Rotation_EQJ_EQD(t), GeoVector('Sun', t, true));
  const hourAngle = (Math.atan2(v.y, v.x) * 180) / Math.PI - SiderealTime(t) * 15;
  return {
    lon: ((hourAngle + 540) % 360) - 180,
    lat: (Math.atan2(v.z, Math.hypot(v.x, v.y)) * 180) / Math.PI,
  };
}
export function moon(ms) {
  const t = new Date(ms);
  return { km: GeoMoon(t).Length() * AU, phase: MoonPhase(t) };
}
export function speed(ms) {
  const s = HelioState('Earth', new Date(ms));
  return (Math.hypot(s.vx, s.vy, s.vz) * AU) / 86400;
}
// Midpoint quadrature of heliocentric speed, cached at full elapsed days.
// Fractional days use a separate sample so that the first and last day count only once.
export function orbitDistance(start) {
  let sums = [0];
  function measure(end) {
    const t = Math.max(0, end - start),
      n = Math.floor(t / DAY);
    for (let i = sums.length; i <= n; i++) sums.push(sums[i - 1] + 86400 * speed(start + (i - 0.5) * DAY));
    const rest = t - n * DAY;
    return sums[n] + (rest / 1000) * speed(start + n * DAY + rest / 2);
  }
  // Populate the exact same daily samples in small slices while the reader is on earlier chapters.
  measure.warm = (end, budget = 3) => {
    const count = Math.floor((end - start) / DAY);
    const until = performance.now() + budget;
    while (sums.length <= count) {
      measure(start + Math.min(count, sums.length + 63) * DAY);
      if (performance.now() >= until) return false;
    }
    return true;
  };
  // The worker uses exactly the same ephemeris and integration rule.
  measure.export = (end) => {
    measure(end);
    return Float64Array.from(sums);
  };
  measure.import = (sequence) => {
    if (sequence?.length > sums.length && sequence[0] === 0) sums = Array.from(sequence);
  };
  return measure;
}
export function readQuakes(json) {
  if (!Number.isFinite(json?.metadata?.generated) || !Array.isArray(json.features))
    throw Error('Invalid feed');
  const events = json.features.flatMap((f) => {
    const [lon, lat, depth] = f?.geometry?.coordinates || [],
      p = f?.properties;
    if (
      ![lon, lat, depth, p?.mag, p?.time].every(Number.isFinite) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      p.mag < 4.5 ||
      !/^https:\/\/earthquake\.usgs\.gov\//.test(p.url)
    )
      return [];
    return [
      { lon, lat, depth, place: String(p.place || 'Unknown location'), mag: p.mag, time: p.time, url: p.url },
    ];
  });
  if (json.features.length && !events.length) throw Error('Missing data');
  return { generated: json.metadata.generated, events: events.sort((a, b) => b.time - a.time) };
}
export function readSteps(raw, first, last) {
  const [header, ...lines] = raw.trim().split(/\r?\n/);
  if (!/^date,steps$/i.test(header.trim()) || !lines.length)
    throw Error('Use date,steps on the first line, then one row per day.');
  const rows = new Map();
  for (const line of lines) {
    const fields = /^(\d{4}-\d\d-\d\d),\s*(\d{1,6})$/.exec(line.trim());
    if (!fields) throw Error('Expected YYYY-MM-DD and a whole step count separated by a comma.');
    const [, day, count] = fields;
    Temporal.PlainDate.from(day);
    if (day < first || day > last)
      throw Error('Use dates between birth and today in your selected time zone.');
    if (rows.has(day)) throw Error('Duplicate date ' + day + '. Use one total per day.');
    rows.set(day, Number(count));
  }
  return rows;
}
