import { journal } from './journal.mjs';
import { Temporal } from '@js-temporal/polyfill';
import {
  DAY,
  sample,
  age,
  parseBirth,
  summary,
  orbitDistance,
  planets,
  position,
  moon,
  speed,
  readQuakes,
  readSteps,
} from './model.mjs';
import { id, stars, globe, clamp } from './scene.mjs';
import { icon, hydrate, lines } from './icons.mjs';
import { helix, orrery } from './models.mjs';
import snapshot from '../data/usgs.json';

if (location.hash === '#classic' || new URLSearchParams(location.search).has('d')) classic();
else {
  // Never let a native GET form submit personal details while the bundle starts.
  id('begin-form').addEventListener('submit', (e) => e.preventDefault());
  dashboard();
}
const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
async function dashboard() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  const store = 'lifeEngine.v2';
  const resumeKey = store + '.tab:' + location.pathname;
  let restored;
  // Only resume the same tab on reload. Neither the name nor the URL contains profile data.
  try {
    if (performance.getEntriesByType('navigation')[0]?.type === 'reload')
      restored = JSON.parse(sessionStorage.getItem(resumeKey));
    else sessionStorage.removeItem(resumeKey);
  } catch {}
  function checkpoint(options) {
    try {
      if (!options) sessionStorage.removeItem(resumeKey);
      else
        sessionStorage.setItem(
          resumeKey,
          JSON.stringify({ options, profile: isDemo() || saved ? null : profile }),
        );
    } catch {}
  }
  const fmt = (n) => n.toLocaleString('en-US');
  const pad = (n) => String(n).padStart(2, '0');
  const local = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC').replace(
    'Asia/Calcutta',
    'Asia/Kolkata',
  );
  const dateFormats = new Map();
  const short = (ms, timeZone = profile.zone) => {
    if (!dateFormats.has(timeZone))
      dateFormats.set(
        timeZone,
        new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone }),
      );
    return dateFormats.get(timeZone).format(ms);
  };
  const full = (ms, timeZone = profile.zone) =>
    new Date(ms).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium', timeZone });
  const calendar = (ms) => Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(profile.zone);
  const text = (key, value) => {
    const el = id(key);
    if (el && el.textContent !== String(value)) el.textContent = value;
  };
  const on = (key, cb) => id(key).addEventListener('click', cb);
  let timer;
  function notify(msg) {
    clearTimeout(timer);
    text('status', msg);
    id('status').hidden = false;
    timer = setTimeout(() => (id('status').hidden = true), 4400);
  }
  const cards = [
    ['Days alive', 'Clock3', '#2b67e0'],
    ['Heartbeats', 'HeartPulse', '#db4670'],
    ['Breaths', 'Wind', '#008d91'],
    ['Orbital distance', 'Orbit', '#b37a27'],
  ];
  id('cards').innerHTML = cards
    .map(
      ([label, symbol, color], i) =>
        `<button class="metric" style="--c:${color}" data-card="${i}"><span class="label"><i data-i="${symbol}"></i>${label}<i data-i="ArrowUpRight"></i></span><strong id="val${i}"></strong><small id="detail${i}"></small>${lines(i)}</button>`,
    )
    .join('');
  hydrate();
  await yieldTask();
  stars();
  const earth = globe(notify, icon);
  let profile,
    birth,
    start,
    travel,
    current = null,
    stats,
    km,
    clock,
    cal,
    steps = null,
    saved = false,
    playing = false;
  const isDemo = () => profile === sample || !!profile.demo;
  const now = () => current ?? Date.now();

  function setup(p, parsed) {
    birth = parsed || parseBirth(p);
    profile = p;
    start = birth.epochMilliseconds;
    travel = orbitDistance(start);
    const job = travel,
      end = Date.now();
    function warm() {
      if (job === travel && !job.warm(end)) setTimeout(warm, 26);
    }
    // Only fill on the main thread if the background import hasn't arrived.
    setTimeout(warm, window.Worker ? 1850 : 140);
    current = null;
    text('sample', isDemo() ? 'Sample profile' : 'Born');
    text('born', short(start));
    id('launch').querySelector('span').textContent = isDemo() ? 'Enter birth date' : 'Edit birth date';
    id('explore').querySelector('span').textContent = isDemo() ? 'Explore demo' : 'View my stats';
    id('explore')
      .querySelector('svg')
      .replaceWith(icon(isDemo() ? 'CirclePlay' : 'ArrowDown'));
  }
  try {
    const p = restored?.profile || JSON.parse(localStorage.getItem(store));
    if (
      ![p?.bpm, p?.rpm, p?.sleep].every(Number.isFinite) ||
      p.bpm < 1 ||
      p.bpm > 300 ||
      p.rpm < 1 ||
      p.rpm > 100 ||
      p.sleep < 0 ||
      p.sleep > 24 ||
      typeof p.zone !== 'string'
    )
      throw Error();
    setup(p);
    saved = !restored?.profile;
  } catch {
    setup(sample);
  }

  await yieldTask();
  function tick() {
    clock = now();
    earth.date(clock);
    stats = summary(profile, start, clock);
    km = travel(clock);
    cal = age(birth, clock);
    const a = cal.span;
    text('val0', fmt(stats.days));
    text(
      'detail0',
      `${a.years}y ${a.months}m ${a.days}d · ${pad(a.hours)}:${pad(a.minutes)}:${pad(a.seconds)}`,
    );
    text('val1', fmt(stats.beats));
    text('detail1', `Estimated · ${profile.bpm} beats/min`);
    text('val2', fmt(stats.breaths));
    text('detail2', `Estimated · ${profile.rpm} breaths/min`);
    text(
      'val3',
      km >= 1e9
        ? (km / 1e9).toFixed(2) + 'B km'
        : km >= 1e6
          ? (km / 1e6).toFixed(2) + 'M km'
          : fmt(Math.floor(km)) + ' km',
    );
    text('detail3', 'Modeled · Around the Sun');
    text(
      'time-note',
      `${isDemo() ? 'Demo starts' : 'Birth'} · ${short(start)}, ${profile.time || '12:00 (assumed noon, about ±12 h)'} · ${profile.zone} · ${fmt(stats.seconds)} elapsed seconds`,
    );
    moreStats();
  }

  let selected = 2,
    stepCache = '',
    weekCache = '',
    weekPos = -1,
    weekColumns = 1,
    weekCount = 1,
    playTimer;
  const solar = orrery((i) => {
    selected = i;
    renderPlanets();
  });
  helix(icon);
  id('planet-list').innerHTML = planets
    .map(
      (p, i) =>
        `<button class="planet" style="--c:${p.color}" data-planet="${i}"><span><b></b>${p.name}</span><small id="aged${i}"></small></button>`,
    )
    .join('');
  for (const b of document.querySelectorAll('.planet'))
    b.onclick = () => {
      selected = +b.dataset.planet;
      renderPlanets();
    };
  id('planet-read').innerHTML =
    '<div id="planet-heading" class="mono"></div><h3 id="planet-age"></h3><p id="position"></p>';
  function renderPlanets() {
    const years = (p) => (clock - start) / DAY / p.period;
    const p = planets[selected],
      v = position(p.name, clock);
    text('planet-heading', p.name + ' · Orbital age');
    text('planet-age', years(p).toFixed(3) + ' years');
    text('position', `${v.au.toFixed(4)} AU from the Sun · ${fmt(+p.period.toFixed(2))} days per orbit`);
    for (const [i, b] of [...document.querySelectorAll('.planet')].entries()) {
      b.setAttribute('aria-pressed', String(i === selected));
      text('aged' + i, years(planets[i]).toFixed(3) + ' years');
    }
    solar(clock, selected);
  }
  id('rates').innerHTML = ['Heartbeats', 'Breaths', 'Hours asleep']
    .map(
      (name, i) =>
        `<div class="rate"><i data-i="${['HeartPulse', 'Wind', 'Moon'][i]}"></i><span>${name}<small id="rate${i}"></small></span><strong id="sum${i}"></strong></div>`,
    )
    .join('');
  hydrate(id('rates'));
  function moreStats() {
    const live = current === null;
    id('live').classList.toggle('past', !live);
    const liveLabel = live ? 'Live' : playing ? 'Playback' : 'Rewind';
    if (id('live').textContent !== liveLabel)
      id('live').innerHTML = (live ? '<b class="led"></b>' : '') + liveLabel;
    const frac = live ? 1 : clamp((clock - start) / Math.max(1, Date.now() - start), 0, 1);
    for (const key of ['travel', 'ss-time']) {
      const input = id(key);
      input.value = String(Math.round(frac * 1000000));
      input.style.setProperty('--pct', frac * 100 + '%');
      input.setAttribute('aria-valuetext', full(clock));
    }
    text('instant', full(clock));
    text('ss-date', short(clock));
    id('reset-time').disabled = live;
    [profile.bpm + ' beats/min', profile.rpm + ' breaths/min', profile.sleep + ' h/day'].forEach((v, i) =>
      text('rate' + i, v),
    );
    [stats.beats, stats.breaths, Math.floor(stats.sleep)].forEach((v, i) => text('sum' + i, '≈ ' + fmt(v)));
    renderPlanets();
    const remaining = Math.ceil((cal.next.epochMilliseconds - clock) / 1000);
    text('birthday', short(cal.next.epochMilliseconds));
    text(
      'count',
      `${Math.floor(remaining / 86400)} ${Math.floor(remaining / 86400) === 1 ? 'day' : 'days'}, ${pad(Math.floor(remaining / 3600) % 24)}h ${pad(Math.floor(remaining / 60) % 60)}m ${pad(remaining % 60)}s`,
    );
    const goals = [
      [Math.floor(stats.days / 10000 + 1) * 10000, DAY, 'days'],
      [Math.floor(stats.seconds / 1e9 + 1) * 1e9, 1000, 'seconds'],
      [Math.floor(stats.days / 7000 + 1) * 1000, 7 * DAY, 'weeks'],
    ].sort(([a, b], [c, d]) => a * b - c * d);
    id('milestones').innerHTML = goals
      .map(
        ([v, unit, name]) =>
          `<div class="between"><b>${fmt(v)} ${name}</b><span class="small">${short(start + v * unit)}</span></div>`,
      )
      .join('');
    drawWeeks();
    if (steps) {
      const day = calendar(clock).toPlainDate().toString();
      if (stepCache !== day) {
        stepCache = day;
        const totals = [...steps].filter(([d]) => d <= day);
        text(
          'step-totals',
          fmt(totals.reduce((a, [, v]) => a + v, 0)) +
            ' recorded steps over ' +
            totals.length +
            ' logged days through ' +
            day +
            '. Daily totals include the whole selected day.',
        );
      }
    }
  }
  function labelWeek(i) {
    const d = start + 7 * DAY * i;
    text(
      'week-label',
      `Week ${fmt(i + 1)} · ${short(d)} – ${short(d + 6 * DAY)} · ${clock < d ? 'Upcoming' : clock < d + 7 * DAY ? 'Selected time' : 'Completed'}`,
    );
  }
  function drawWeeks() {
    const c = id('weekmap'),
      w = c.clientWidth;
    if (!w) return;
    const length = +id('span').value;
    const windowEnd = birth.add({ years: length }).epochMilliseconds;
    const lived = Math.floor(stats.days / 7);
    const key = [start, w, length, lived, weekPos, profile.zone].join();
    if (weekCache === key) return;
    weekCache = key;
    weekCount = Math.ceil((windowEnd - start) / (DAY * 7));
    weekColumns = w < 555 ? 52 : 104;
    const cell = w / weekColumns,
      h = Math.ceil(weekCount / weekColumns) * cell;
    c.width = Math.ceil(w * 2);
    c.height = Math.ceil(h * 2);
    c.style.height = h + 'px';
    const g = c.getContext('2d');
    g.scale(2, 2);
    for (let i = 0; i < weekCount; i++) {
      g.fillStyle = i === weekPos ? '#b37518' : i < lived ? '#3060c8' : i === lived ? '#149586' : '#dce6f6';
      const x = (i % weekColumns) * cell,
        y = Math.floor(i / weekColumns) * cell;
      g.beginPath();
      g.roundRect(x + 0.5, y + 0.5, cell * 0.77, cell * 0.77, cell * 0.18);
      g.fill();
    }
    text(
      'week-totals',
      fmt(lived) +
        ' full weeks lived · ' +
        length +
        '-year display window. This is not a lifespan prediction.',
    );
    if (weekPos >= 0) labelWeek(weekPos);
  }
  new ResizeObserver(drawWeeks).observe(id('weekmap'));
  id('span').onchange = () => {
    weekPos = -1;
    text('week-label', 'Select a week to see its dates.');
    drawWeeks();
  };
  id('weekmap').onclick = (e) => {
    const cell = id('weekmap').clientWidth / weekColumns;
    weekPos = clamp(
      Math.floor(e.offsetY / cell) * weekColumns + Math.floor(e.offsetX / cell),
      0,
      weekCount - 1,
    );
    drawWeeks();
  };
  id('weekmap').onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: weekColumns, ArrowUp: -weekColumns }[e.key];
    if (!d) return;
    e.preventDefault();
    weekPos = clamp(weekPos < 0 ? Math.floor(stats.days / 7) : weekPos + d, 0, weekCount - 1);
    drawWeeks();
  };
  function stop() {
    playing = false;
    clearInterval(playTimer);
    id('play-orbits').replaceChildren(icon('Play'), 'Play 30 days/s');
  }
  function seek(t) {
    stop();
    current = t;
    if (!document.body.classList.contains('reading')) tick();
  }
  for (const key of ['travel', 'ss-time'])
    id(key).oninput = (e) => {
      const f = Number(e.target.value) / 1000000;
      seek(f === 1 ? null : start + Math.round(f * (Date.now() - start)));
    };
  for (const key of ['now-time', 'reset-time', 'ss-now']) on(key, () => seek(null));
  for (const key of ['start-time', 'ss-start']) on(key, () => seek(start));
  on('play-orbits', () => {
    if (playing) return seek(current);
    if (current === null) current = start;
    playing = true;
    id('play-orbits').replaceChildren(icon('Pause'), 'Pause playback');
    let last = performance.now();
    playTimer = setInterval(() => {
      const t = performance.now();
      current += Math.round(((t - last) * 30 * DAY) / 1000);
      last = t;
      if (current >= Date.now()) seek(null);
      else tick();
    }, 80);
  });
  function clearSteps() {
    steps = null;
    stepCache = '';
    id('drop').hidden = true;
    id('upload').value = '';
    text('step-totals', 'Use a file of daily totals to see only the steps you recorded.');
  }
  on('pick', () => id('upload').click());
  on('drop', clearSteps);
  id('upload').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 2000000) throw Error('Use a CSV under 2 MB.');
      const data = readSteps(await file.text(), profile.date, calendar(Date.now()).toPlainDate().toString());
      steps = data;
      stepCache = '';
      id('drop').hidden = false;
      tick();
      notify('Loaded ' + data.size + ' daily totals for this session.');
    } catch (error) {
      notify(error.message);
    }
    e.target.value = '';
  };
  on('format', () =>
    show(
      'Step file format',
      '<p>Use a CSV with two columns. Enter one row per day, with an ISO date and a whole step count.</p><pre>date,steps\n2025-01-01,6250\n2025-01-02,7120</pre><p>Missing days stay uncounted. Use the time zone of your profile. The file stays in this tab and is discarded when you reload or change profile.</p>',
    ),
  );

  const modal = id('modal'),
    content = id('content');
  function show(title, body) {
    if (playing) seek(current);
    text('dialog-title', title);
    content.innerHTML = body;
    hydrate(content);
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  on('close', () => modal.close());
  modal.onclick = (e) => {
    if (e.target === modal) {
      const b = modal.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        modal.close();
    }
  };
  const fields = () => `<div class="row">
  <label>Birth date<input required type="date" id="date" min="1900-01-01" max="${shortMax()}" autofocus></label>
  <label>Time (optional)<input type="time" step="1" id="birth-time"></label>
</div>
<label>Birth time zone<select id="zone"></select></label>
<label class="check" id="repeat" hidden><input type="checkbox" id="late">Use the second occurrence of this repeated time</label>
<p class="small" id="uncertainty">If you leave the time blank, estimates start at noon in the chosen zone (about ±12 hours).</p>`;
  function shortMax() {
    return new Date(Date.now() + DAY).toISOString().slice(0, 10);
  }
  function zones(p) {
    const zones = new Set([
      p?.zone || local,
      'UTC',
      local,
      'Asia/Kolkata',
      ...(Intl.supportedValuesOf?.('timeZone') || []),
    ]);
    for (const zone of zones) id('zone').add(new Option(zone.replaceAll('_', ' '), zone));
    if (p) {
      id('date').value = p.date;
      id('birth-time').value = p.time;
      id('late').checked = !!p.late;
    }
    const check = () => {
      id('repeat').hidden = true;
      try {
        const v = values(),
          a = parseBirth({ ...v, late: false }),
          b = parseBirth({ ...v, late: true });
        id('repeat').hidden = a.epochMilliseconds === b.epochMilliseconds;
      } catch {}
    };
    for (const key of ['zone', 'date', 'birth-time']) id(key).oninput = check;
    check();
  }
  function values() {
    return {
      date: id('date').value,
      time: id('birth-time').value,
      zone: id('zone').value,
      late: id('late').checked,
    };
  }
  function submit(form, fn) {
    id(form).onsubmit = (e) => {
      e.preventDefault();
      try {
        fn();
      } catch (error) {
        text('err', error.message);
      }
    };
  }
  function remember() {
    try {
      if (saved && !isDemo()) localStorage.setItem(store, JSON.stringify(profile));
      else localStorage.removeItem(store);
    } catch {
      saved = false;
      notify('Browser storage unavailable. Changes apply to this session.');
    }
  }
  function birthForm() {
    show(
      'Enter your birth details',
      `<form id="profile">
    ${fields()}
    <label class="check"><input id="remember" type="checkbox" ${saved ? 'checked' : ''}> Remember on this device</label>
    <p class="small">This tab keeps your place on refresh. Remember on this device saves your profile for later visits. Clear it from Chapters.</p>
    <div class="error" role="alert" id="err"></div>
    <button class="primary" type="submit">Show my life <i data-i="ArrowRight"></i></button>
    </form>`,
    );
    zones(isDemo() ? null : profile);
    submit('profile', () => {
      const p = { ...profile, ...values(), demo: false };
      parseBirth(p);
      setup(p);
      saved = id('remember').checked;
      remember();
      clearSteps();
      weekPos = -1;
      text('week-label', 'Select a week to see its dates. Use the arrow keys to move.');
      modal.close();
      seek(null);
      if (document.body.classList.contains('reading')) story.changed();
      else id('snapshot').scrollIntoView();
    });
  }
  function preferences() {
    show(
      'Adjust the estimates',
      `<form id="preferences"><p>Set your own averages or try a different scenario. These values apply to the entire time since birth.</p>
    ${[
      ['bpm', 'Heartbeats per minute', 1, 300, 1],
      ['rpm', 'Breaths per minute', 1, 100, 1],
      ['sleep', 'Hours asleep per day', 0, 24, 0.1],
    ]
      .map(
        ([key, label, min, max, step]) =>
          `<label>${label}<input id="${key}" type="number" min="${min}" max="${max}" step="${step}" value="${profile[key]}" required></label>`,
      )
      .join('')}
    <div class="error" id="err" role="alert"></div>
    <button class="primary">Apply rates</button>
    <button type="button" class="text" id="defaults">Restore sample rates</button>
    <button type="button" data-action="reset" class="text">Clear my data</button>
    </form>`,
    );
    on('defaults', () => {
      for (const k of ['bpm', 'rpm', 'sleep']) id(k).value = sample[k];
    });
    submit('preferences', () => {
      profile = {
        ...profile,
        demo: isDemo(),
        bpm: +id('bpm').value,
        rpm: +id('rpm').value,
        sleep: +id('sleep').value,
      };
      remember();
      if (!document.body.classList.contains('reading')) tick();
      modal.close();
      notify('Rates updated.');
    });
  }
  function compare() {
    show(
      'Compare two lives',
      `<form id="compare">${fields()}<p class="small">Compare your profile with a second birth date as of now. The second date is never saved.</p><div class="error" role="alert" id="err"></div><button class="primary">Compare dates</button><div id="comparison" role="status"></div></form>`,
    );
    zones(null);
    submit('compare', () => {
      const other = parseBirth(values()),
        t = Date.now();
      const gap = other.epochMilliseconds - start,
        days = Math.abs(gap) / DAY;
      const years = (v) => age(v, t).span.years;
      text(
        'comparison',
        `Profile A is ${years(birth)} years old. Profile B is ${years(other)}. ${gap === 0 ? 'Both start at the same instant.' : 'A is ' + fmt(+days.toFixed(3)) + ' days ' + (gap > 0 ? 'older.' : 'younger.')}`,
      );
    });
  }
  function reset() {
    show(
      'Clear your data?',
      `<p>This removes the saved birth details, rates, Classic preferences and any step totals in this tab. The sample profile will return.</p><button id="clear" class="primary">Clear and reset</button>`,
    );
    on('clear', () => {
      saved = false;
      remember();
      clearSteps();
      setup(sample);
      checkpoint(null);
      try {
        for (const key of ['lifeEnginePrefs', 'lifeEngineAudioOn', 'lifeEngineVol', 'lifeEngineTheme'])
          localStorage.removeItem(key);
      } catch {}
      id('span').value = '80';
      weekPos = -1;
      text('week-label', 'Select a week to see its dates.');
      modal.close();
      seek(null);
      story.clear();
      notify('Sample profile restored.');
    });
  }

  const link = (url, title) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
  const engine = link('https://github.com/cosinekitty/astronomy', 'Astronomy Engine');
  const med = link('https://medlineplus.gov/ency/article/002341.htm', 'MedlinePlus');
  const feedURL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
  function sources() {
    show(
      'Data & methodology',
      `
  <h4>Elapsed time · Calculated</h4>
  <p>We use your device clock and the time zone at birth. Days here are complete 24-hour periods. Calendar age and birthdays follow the chosen zone, including clock changes. A February 29 birthday falls on February 28 in shorter years. Leap seconds are excluded. Time-zone history depends on your browser.</p>
  <h4>Biology · Estimates</h4>
  <p>Multiply elapsed minutes by the rates you choose. The sample rates of 72 heartbeats and 15 breaths per minute fall within adult resting ranges from ${med}. They are examples, not measured lifetime averages. Sleep uses a configurable 7.5-hour example. The DNA model and waveforms are illustrations. Imported step totals come only from your file.</p>
  <h4>Space · Calculated models</h4>
  <p>${engine} supplies heliocentric vectors in the J2000 ecliptic frame, lunar distances and orbital speeds. Earth's distance traveled integrates its speed relative to the Sun at daily midpoints. The result approximates path length, not displacement.</p>
  <p>Age on each planet divides elapsed days by the ${link('https://ssd.jpl.nasa.gov/planets/phys_par.html', 'JPL sidereal period')}. One Julian year equals 365.25 days and one AU equals 149,597,870.7 km. ${link('https://ssd.jpl.nasa.gov/astro_par.html', 'JPL units')}</p>
  <p>Planet markers are enlarged. Orbital tracks sample a period near the selected date. Select true distances for a linear scale. The overview uses artistic lighting, accelerated rotation and decorative paths. The sun button switches to the modeled Sun direction at the time selected on the slider. It uses apparent solar coordinates and Greenwich sidereal time. Its Moon placement, scale and clouds are illustrative.</p>
  <h4>3D artwork and observations</h4>
  <p>Planetary surfaces and the Sun use maps by ${link('https://www.solarsystemscope.com/textures/', 'Solar System Scope')} under ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. We applied them to rotating spheres with simulated light. The close-ups illustrate the planets, with exaggerated size and motion. Lunar shading uses ${link('https://svs.gsfc.nasa.gov/4720/', 'NASA’s CGI Moon Kit')} color and elevation maps.</p>
  <h4>Birth sky and world history</h4>
  <p>Global monthly carbon dioxide measurements come from Xin Lan and the ${link('https://gml.noaa.gov/ccgg/trends/global.html', 'NOAA GML')} cooperative network. The chart compares your birth month across years from January 1979 to September 2026. The spaceflight timeline includes ${link('https://www.isro.gov.in/Timeline.html', 'ISRO')} and ${link('https://www.nasa.gov/specials/timeline/', 'NASA')} mission dates.</p>
  <p>Monthly global temperature anomalies come from ${link('https://data.giss.nasa.gov/gistemp/', 'NASA GISTEMP v4')}. Fireball reports use ${link('https://ssd-api.jpl.nasa.gov/doc/fireball.html', 'NASA/JPL CNEOS')} times of peak brightness and estimated impact energies. The record is incomplete.</p>
  <p>Moonlight and rise or set times come from ${engine}. Rise and set estimates use the chosen location at sea level in the selected time zone. Mountains, buildings and weather can shift what you see.</p>
  <p>World comparisons use annual ${link('https://data.worldbank.org/indicator/SP.POP.TOTL', 'World Bank indicators')}. Select Compare the world to see the individual series and years. NASA event dates are listed in History.</p>
  <p>The chapter graphs plot cumulative beats at the selected constant rate over a repeating 12-second interval, modeled Earth speed during one orbit, annual population and the Moon’s illuminated fraction in the first 30 days. The red cells, DNA, neuron, clock and tree are illustrations.</p>
  <h4>Imagery · NASA</h4>
  <p>${link('https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/', 'Blue Marble')} by Reto Stöckli and Robert Simmon, NASA GSFC. ${link('https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/', 'Black Marble 2016')} by NASA Earth Observatory. ${link('https://svs.gsfc.nasa.gov/4720/', 'Lunar map')} by NASA GSFC, Arizona State University and MIT. These are historical maps.</p>
  <h4>Earth Now · Observations</h4>
  <p>Earth Now requests the public ${link('https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php', 'USGS earthquake feed')} when opened or refreshed. Catalog entries can be revised. If offline, a dated snapshot appears. Events are independent of your birth date and the time slider.</p>
  <h4>Privacy</h4><p>Your main profile and chapter stay in this tab’s session storage for reloads. Choose Remember to keep your profile for later visits. Use Chapters → Clear my data to remove it. Earth Now sends a request for the same public feed for everyone. No personal fields are attached. Classic mode has separate settings and stores its form locally.</p>`,
    );
  }
  function card(i) {
    if (document.body.classList.contains('reading')) tick();
    const q = moon(clock),
      time = full(clock);
    const details = [
      [
        fmt(stats.days) + ' full days',
        `${fmt(stats.seconds)} elapsed seconds. We divide the difference between the selected instant and birth by 86,400 seconds and count full days. Your calendar age may differ around leap years and clock changes.`,
      ],
      [
        '≈ ' + fmt(stats.beats) + ' beats',
        `Elapsed minutes × ${profile.bpm} beats per minute. This is a constant-rate estimate. A birth date cannot tell us your historical heart rate. The default is one example within the adult resting range in ${med}.`,
      ],
      [
        '≈ ' + fmt(stats.breaths) + ' breaths',
        `Elapsed minutes × ${profile.rpm} breaths per minute. Your actual breathing changes with sleep, exercise and age. The default is an example within the adult resting range in ${med}.`,
      ],
      [
        '≈ ' + fmt(Math.round(km)) + ' km',
        `Earth’s estimated path around the Sun since birth. We integrate modeled orbital speed with daily midpoint samples, including the final partial day. Speed at the selected time is ${speed(clock).toFixed(2)} km/s. The Moon is approximately ${fmt(Math.round(q.km))} km from Earth’s center. Computed with ${engine}.`,
      ],
    ];
    show(
      cards[i][0],
      `<h3 class="accent">${details[i][0]}</h3><p>${time} · ${profile.zone}</p><p>${details[i][1]}</p><p class="small">${profile.time ? '' : 'Birth time assumed at noon, about ±12 hours.'}</p><button class="secondary" data-action="${['birth', 'settings', 'settings', 'sources'][i]}">${['Change birth details', 'Adjust rates', 'Adjust rates', 'Data & methodology'][i]}</button>`,
    );
  }
  for (const b of document.querySelectorAll('.metric')) b.onclick = () => card(+b.dataset.card);
  on('save', () => {
    if (document.body.classList.contains('reading')) tick();
    const csv = [
      ['As of (UTC)', new Date(clock).toISOString()],
      ['Profile', isDemo() ? 'Sample' : 'Personal'],
      ['Birth time precision', profile.time ? 'Provided' : 'Assumed noon'],
      ['Elapsed seconds', stats.seconds],
      ['Full days', stats.days],
      ['Heartbeats (estimated)', stats.beats],
      ['Beats per minute', profile.bpm],
      ['Breaths (estimated)', stats.breaths],
      ['Breaths per minute', profile.rpm],
      ['Earth orbit path in km (model)', Math.round(km)],
      ...planets.map((p) => [p.name + ' years (model)', ((clock - start) / DAY / p.period).toFixed(6)]),
    ];
    if (steps)
      csv.push([
        'Recorded steps through selected calendar day',
        [...steps].reduce(
          (sum, [day, n]) => sum + (day <= calendar(clock).toPlainDate().toString() ? n : 0),
          0,
        ),
      ]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = 'Life-Engine.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  });

  const events = id('events');
  let activeRequest,
    latest = readQuakes(snapshot),
    bundled = true;
  function showCatalog(msg) {
    const { generated, events: list } = latest;
    text('feed', `${msg} · ${full(generated, 'UTC')} UTC · ${list.length} events`);
    const parent = id('event-list');
    parent.replaceChildren();
    if (!list.length) {
      text('event-list', 'No M4.5+ events in this period.');
      return;
    }
    let previous, oldLink;
    list.forEach((quake, i) => {
      const b = document.createElement('button');
      b.className = 'event';
      b.innerHTML = '<b></b><span><span></span><small></small></span>';
      b.querySelector('b').textContent = 'M ' + quake.mag.toFixed(1);
      b.querySelector('span span').textContent = quake.place;
      b.querySelector('small').textContent =
        full(quake.time, 'UTC') + ' UTC · ' + quake.depth.toFixed(1) + ' km deep';
      b.setAttribute('aria-pressed', 'false');
      const a = document.createElement('a');
      a.className = 'record';
      a.textContent = 'USGS record ↗';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.href = quake.url;
      a.hidden = true;
      b.onclick = () => {
        if (previous) {
          previous.setAttribute('aria-pressed', 'false');
          oldLink.hidden = true;
        }
        b.setAttribute('aria-pressed', 'true');
        a.hidden = false;
        previous = b;
        oldLink = a;
        earth.locate(quake);
      };
      parent.append(b, a);
      if (!i) b.click();
    });
  }
  async function refresh() {
    const req = new AbortController();
    activeRequest?.abort();
    activeRequest = req;
    const timeout = setTimeout(() => req.abort(), 9000);
    id('refresh').disabled = true;
    showCatalog(bundled ? 'Saved snapshot · Checking USGS' : 'Last result · Checking USGS');
    try {
      const response = await fetch(feedURL, {
        cache: 'no-store',
        signal: req.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw Error('Feed unavailable');
      const data = readQuakes(await response.json());
      if (activeRequest !== req) return;
      if (!bundled && data.generated < latest.generated) throw Error('Older record');
      latest = data;
      bundled = false;
      const diff = Date.now() - data.generated;
      showCatalog(diff >= -60000 && diff < 15 * 60000 ? 'USGS feed' : 'Dated USGS snapshot');
    } catch {
      if (activeRequest === req) showCatalog('Refresh unavailable · Saved snapshot');
    } finally {
      if (activeRequest === req) id('refresh').disabled = false;
      clearTimeout(timeout);
    }
  }
  function openEvents() {
    if (playing) seek(current);
    events.showModal();
    earth.open();
    refresh();
  }
  on('refresh', refresh);
  on('close-events', () => events.close());
  events.addEventListener('close', () => {
    activeRequest?.abort();
    activeRequest = null;
    earth.close();
  });

  function nav(open) {
    id('menu').setAttribute('aria-expanded', String(open));
    id('nav').classList.toggle('open', open);
  }
  on('menu', () => nav(!id('nav').classList.contains('open')));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu')) nav(false);
    const name = e.target.closest('[data-action]')?.dataset.action;
    if (name)
      ({ birth: birthForm, settings: preferences, earth: openEvents, sources, compare, reset })[name]();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') nav(false);
  });
  function spy() {
    const keys = ['overview', 'biology', 'space', 'timeline'];
    let key = keys[0];
    for (const k of keys.slice(1)) if (id(k).getBoundingClientRect().top < innerHeight * 0.38) key = k;
    for (const a of id('nav').querySelectorAll('a')) {
      const match = a.hash === '#' + key;
      a.classList.toggle('selected', match);
      if (match) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', spy, { passive: true });
  spy();
  on('classic', () => {
    show(
      'Classic dashboard',
      `<p>This opens the original 14-section dashboard in a separate tab. Its biological values, world counters and orbits are illustrative. Classic uses your device time zone and saves its form on this device.</p><button id="go-classic" class="primary">Open Classic ↗</button>`,
    );
    on('go-classic', () => {
      modal.close();
      window.open(
        location.pathname ? location.href.split('#')[0].split('?')[0] + '#classic' : '#classic',
        '_blank',
        'noopener',
      );
    });
  });
  await yieldTask();
  const story = journal({
    read: () => ({ p: profile, b: birth, start, demo: isDemo() }),
    path: (ms) => travel(ms),
    short,
    local,
    show,
    preferences,
    compare,
    card,
    earth: openEvents,
    birthForm,
    reset,
    checkpoint,
    resume: restored?.options,
    seek,
    sources,
    importOrbit(epoch, values) {
      if (epoch === start) travel.import(values);
    },
    use(p, parsed) {
      setup(p, parsed);
      saved = false;
      remember();
      clearSteps();
      weekPos = -1;
      seek(null);
    },
  });
  setInterval(() => {
    if (!document.hidden && !document.body.classList.contains('reading') && current === null) tick();
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !document.body.classList.contains('reading') && current === null) tick();
  });
}

function classic() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let last = '',
    span;
  window.calendarSpan = (b, now) => {
    const key = b.getTime() + '-' + Math.floor(now.getTime() / 1000);
    if (key !== last) {
      span = age(Temporal.Instant.fromEpochMilliseconds(+b).toZonedDateTimeISO(zone), +now).span;
      last = key;
    }
    return span;
  };
  document.open();
  document.write(CLASSIC);
  document.close();
}
