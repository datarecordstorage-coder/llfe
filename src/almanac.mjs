import records from '../data/observations.json' with { type: 'json' };
import air from '../data/atmosphere.json' with { type: 'json' };
export const carbonSource = 'https://gml.noaa.gov/ccgg/trends/global.html';
export function carbon(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
  const pair = air[(year - 1979) * 12 + month - 1];
  return pair ? { ppm: pair[0] / 100, uncertainty: pair[1] / 100 } : null;
}
export function birthMonths(month) {
  const result = [];
  for (let year = 1979; year < 1979 + Math.ceil(air.length / 12); year++) {
    const sample = carbon(year, month);
    if (sample) result.push({ year, ...sample });
  }
  return result;
}
const isro = 'https://www.isro.gov.in/Timeline.html';
const nasa = 'https://www.nasa.gov/specials/timeline/';
export const missions = [
  ['1975-04-19', 'India launched its first satellite, Aryabhata', isro],
  ['1979-06-07', 'Bhaskara was launched for Earth observation', isro],
  ['1988-03-17', 'India launched its remote sensing satellite IRS-1A', isro],
  ['1990-06-12', 'INSAT-1D launched', isro],
  ['1992-07-10', 'INSAT-2A launched', isro],
  ['1994-10-15', 'IRS-P2 lifted off from Sriharikota', isro],
  ['2002-09-12', 'India launched the weather satellite Kalpana-1', isro],
  ['2003-10-17', 'Resourcesat-1 launched', isro],
  ['2004-09-20', 'India launched EDUSAT for satellite-based education', isro],
  ['2005-05-05', 'Cartosat-1 and HAMSAT lifted off together', isro],
  ['2007-01-22', 'India recovered the SRE-1 spacecraft', isro],
  ['2008-10-22', 'Chandrayaan-1 began its journey to the Moon', isro],
  ['2009-09-23', 'Oceansat-2 launched', isro],
  ['2011-10-12', 'Megha-Tropiques launched to observe the tropical atmosphere', isro],
  ['2013-11-05', 'India launched its Mars Orbiter Mission', isro],
  [
    '2014-09-24',
    'India’s Mars Orbiter entered orbit around Mars',
    'https://www.isro.gov.in/MarsOrbiterMissionSpacecraft.html',
  ],
  ['2019-07-22', 'Chandrayaan-2 lifted off', isro],
  ['2023-07-14', 'Chandrayaan-3 lifted off for the Moon', isro],
  ['2023-09-02', 'Aditya-L1 launched to study the Sun', isro],
  ['2024-01-01', 'India launched XPoSat to study X-ray polarization', isro],
  ['2024-12-30', 'The SpaDeX docking experiment lifted off', isro],
  ['2025-07-30', 'The NASA–ISRO radar satellite NISAR launched', isro],
  ['1958-07-29', 'The US signed the act establishing NASA'],
  ['1960-08-12', 'Echo 1 carried a radio reflector into orbit'],
  ['1961-05-05', 'Alan Shepard flew aboard Freedom 7'],
  ['1962-02-20', 'John Glenn orbited Earth'],
  ['1962-12-14', 'Mariner 2 flew past Venus'],
  ['1965-06-03', 'Ed White made the first US spacewalk'],
  ['1968-12-24', 'Apollo 8 photographed Earthrise'],
  ['1971-11-13', 'Mariner 9 reached Mars'],
  ['1972-07-23', 'Landsat 1 launched'],
  ['1972-12-07', 'Apollo 17 photographed the Blue Marble'],
  ['1973-05-14', 'Skylab launched into orbit'],
  ['1975-07-17', 'Apollo and Soyuz docked in orbit'],
  ['1976-07-20', 'Viking 1 landed on Mars'],
  ['1981-04-12', 'Columbia began the first shuttle flight'],
  [
    '1997-07-04',
    'Pathfinder landed on Mars',
    'https://www.nasa.gov/history/25-years-of-continuous-robotic-mars-exploration-from-pathfinder-to-perseverance/',
  ],
  [
    '1997-10-15',
    'Cassini began its voyage to Saturn',
    'https://science.nasa.gov/mission/cassini/the-journey/timeline/',
  ],
  ['1998-10-29', 'John Glenn returned to space'],
  ['1999-05-29', 'A space shuttle docked at the ISS for the first time'],
  ['2000-11-02', 'The first resident crew arrived at the ISS'],
  ['2005-01-14', 'Huygens landed on Titan'],
  ['2006-01-15', 'Stardust returned samples from comet Wild 2'],
  ['2012-08-25', 'Voyager 1 entered interstellar space'],
  ['2014-12-05', 'Orion made its first test flight in space'],
  ['2015-07-14', 'New Horizons flew past Pluto'],
  ['2022-09-26', 'DART struck the asteroid moon Dimorphos', 'https://science.nasa.gov/mission/dart/'],
  [
    '2023-09-24',
    'OSIRIS-REx delivered asteroid samples to Earth',
    'https://science.nasa.gov/mission/osiris-rex/',
  ],
  [
    '2024-10-14',
    'Europa Clipper began its journey to Jupiter',
    'https://science.nasa.gov/blogs/europa-clipper/2024/10/14/liftoff-of-nasas-europa-clipper-2/',
  ],
  [
    '2025-03-11',
    'SPHEREx and PUNCH lifted off',
    'https://science.nasa.gov/blogs/spherex/2025/03/11/liftoff-of-spherex-punch-missions-2/',
  ],
].map(([date, name, url = nasa]) => [date, name, url]);
export const climateSource = 'https://data.giss.nasa.gov/gistemp/';
export const meteorSource = 'https://cneos.jpl.nasa.gov/fireballs/';
export const coverage = [records.events[0][0], records.events.at(-1)[0]].map((s) =>
  new Date(s * 1000).toISOString().slice(0, 10),
);
export const eventCount = records.events.length;
export function climate(year, month) {
  const sample = records.monthly[year]?.[month - 1];
  return sample == null ? null : sample / 100;
}
export function nearestEvent(ms) {
  const arr = records.events,
    t = ms / 1000;
  if (t < arr[0][0] || t > arr.at(-1)[0]) return null;
  let lo = 0,
    hi = arr.length - 1;
  while (hi - lo > 1) {
    const k = (hi + lo) >> 1;
    if (arr[k][0] < t) lo = k;
    else hi = k;
  }
  const [seconds, energy] = t - arr[lo][0] <= arr[hi][0] - t ? arr[lo] : arr[hi];
  return { time: seconds * 1000, energy };
}
export function nearestMilestone(list) {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (Math.abs(list[i].diff) < Math.abs(list[best].diff)) best = i;
  return best;
}
