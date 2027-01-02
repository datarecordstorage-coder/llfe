import {
  climate,
  carbon,
  carbonSource,
  nearestEvent,
  nearestMilestone,
  coverage,
  climateSource,
  meteorSource,
  eventCount,
} from './almanac.mjs';
import { renderTrend } from './trends.mjs';
import { Temporal } from '@js-temporal/polyfill';
import { timepiece } from './timepiece.mjs';
import { gallery, fibers } from './sculpture.mjs';
import {
  names,
  format as fmt,
  sky,
  lunarSample,
  calendarFacts,
  birthdays,
  histories,
  worldRows,
  yearsOnPlanet,
  localSky,
} from './facts.mjs';
import { DAY, age, parseBirth, summary, planets, position, speed } from './model.mjs';
import { id, clamp, reduced } from './scene.mjs';
import { icon, hydrate } from './icons.mjs';

const pad = (n) => String(n).padStart(2, '0');
const rows = (pairs) =>
  pairs.map(([k, v]) => `<div class="fact"><span>${k}</span><strong>${v}</strong></div>`).join('');
const link = (u, title) => `<a target="_blank" rel="noreferrer" href="${u}">${title} ↗</a>`;
const artTitles = [
  '',
  'Earth · sunlight at birth',
  'Blood flow · simulated',
  'DNA · double helix',
  'Sun & Earth · scaled for clarity',
  'Orbits · compressed distances',
  'Neuron · illustration',
  'Earth · satellite composite',
  'Moon · phase at birth',
  'Webb · telescope study',
  'Clock · UTC',
  'One dot per week · 5,200 dots',
  'Growth · illustration',
  'Two birth moons',
  'Celestial sphere',
];
const headings = [
  '',
  'The day you <em>arrived.</em>',
  'The rhythm of <em>your heart.</em>',
  'Behind <em>closed eyes.</em>',
  'Always in <em>motion.</em>',
  'A year is <em>relative.</em>',
  'The shape of <em>time.</em>',
  'The world you <em>entered.</em>',
  'Your first <em>Moon.</em>',
  'Your place in <em>history.</em>',
  'Your next <em>birthday.</em>',
  'One week <em>at a time.</em>',
  'A glimpse <em>ahead.</em>',
  'Two lives, <em>side by side.</em>',
  'Behind the <em>numbers.</em>',
];
const buttons = [
  '',
  'Your calendar',
  'Change rates',
  'Explore biology',
  'Explore orbits',
  'All eight planets',
  'Explore time',
  'Compare the world',
  'Your birth sky',
  'View history',
  'All milestones',
  'Explore every week',
  'Projection details',
  'Set second date',
  'Methods & sources',
];
const palette = [
  '',
  '#ddebfd',
  '#fce6e5',
  '#d8f1f1',
  '#ffeed7',
  '#dceaf9',
  '#eee4fc',
  '#d8edf9',
  '#dae5fb',
  '#f2e6d8',
  '#f5e6d3',
  '#dcf0e8',
  '#e2efd6',
  '#e7e1f8',
  '#f4e4cc',
];
const secondaries = [
  '',
  'View dashboard',
  'How it works',
  'Import steps',
  'Distance formula',
  'Time machine',
  'Life milestones',
  'Earthquakes now',
  'Sunrise & sunset',
  'Telescope facts',
  'Life calendar',
  'Compare dates',
  'Life in weeks',
  'Compare ages',
  'Download CSV',
];
const pages = names
  .map((name, k) => {
    const i = k + 1;
    const controls = {
      1: '<div class="birth-week" id="birth-week" aria-label="Your birth week"></div>',
      9: '<div class="flight"><button class="circle" id="prev-flight" aria-label="Earlier mission"><i data-i="ArrowLeft"></i></button><label><output id="flight-date"></output><input type="range" id="flight" min="0" max="0" aria-label="Spaceflight timeline"></label><button class="circle" id="next-flight" aria-label="Later mission"><i data-i="ArrowRight"></i></button></div>',
      4: '<label class="slider-label">Travel through time <output id="orbit-date"></output></label><input type="range" aria-label="Date along the orbit" id="orbit-range" min="0" max="10000" value="10000">',
      5: `<div class="chooser"><select aria-label="Choose a planet" id="pick-planet">${planets.map((p, j) => `<option value="${j}" ${j === 3 ? 'selected' : ''}>${p.name}</option>`).join('')}</select><button id="toggle-epoch">Show today</button><button type="button" id="inspect">Close-up</button></div>`,
      11: '<label for="week-scan" class="slider-label">Week <output id="week-scan-label"></output></label><input id="week-scan" type="range" aria-label="Explore a week of your life" min="1" max="5200" value="1">',
      12: '<label class="slider-label" for="future-year">Years from today <output id="f-label">10</output></label><input id="future-year" type="range" min="1" max="50" value="10">',
    };
    return `<article class="spread spread-${i}" style="--wash:${palette[i]}" id="story-${i}" data-page="${i}">
    <div class="leaf">
      <div class="copy">
        <div class="folio"><span>${pad(i)}</span> ${name}</div>
        <h2>${i === 9 ? '<span id="mission-year"></span> <em>in space.</em>' : headings[i]}</h2>
        <div class="sentence" id="sentence-${i}"></div>
        ${controls[i] || ''}
        <div class="pair" id="pair-${i}"></div>
        ${i === 8 ? '<button type="button" id="lunar-return" hidden>Back to birth</button>' : ''}
        ${[2, 4, 7, 8].includes(i) ? '<div class="chart-wrap"><div id="curve-' + i + '" class="series-chart"></div><button class="chart-open" type="button" aria-label="Explore chart" data-trend="' + i + '"><i data-i="Maximize"></i></button></div>' : ''}
        <div class="links"><button class="ink-btn" id="primary-${i}">${buttons[i]}<i data-i="ArrowUpRight"></i></button><button class="minor" id="minor-${i}">${secondaries[i]}</button></div>
      </div>
      <div class="visual" id="exhibit-${i}" role="group" aria-label="${artTitles[i]}. Drag or use arrow keys to rotate." tabindex="0">
        <div class="celestial-ring"></div>${i === 5 ? '<span id="planet-tag"></span>' : ''}<button class="figure-note" type="button" aria-label="Expand 3D view of ${artTitles[i]}"><i data-i="Maximize"></i>${artTitles[i]}</button>
      </div>
    </div>
  </article>`;
  })
  .join('');
export function journal(api) {
  const book = id('book'),
    menu = id('contents'),
    content = id('content');
  let active = 0,
    paused = reduced,
    key,
    base,
    history,
    secondaryDate,
    profileKey = '',
    entry = null;
  const state = { lunarIndex: 0, planet: 3, path: 1, present: false, future: 10, second: null };
  const run = () => !paused;
  let wakeClock;
  wakeClock = timepiece(id('clock-piece'), run);
  const art = gallery(run);
  let worker;
  const precalculate = () => {
    if (!window.Worker || worker) return;
    let blob;
    const cleanup = () => {
      if (blob) URL.revokeObjectURL(blob);
      blob = null;
    };
    try {
      const code = PREP_CODE;
      if (code) blob = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      worker = new Worker(blob || PREP_URL);
      worker.onerror = () => {
        cleanup();
        worker?.terminate();
        worker = null;
      };
      worker.onmessage = ({ data }) => {
        cleanup();
        if (data.orbit) return api.importOrbit(data.start, data.orbit);
        if (data.fibers) Object.assign(fibers, data.fibers);
        else if (base?.start === data.start) {
          state.sky = data.birth;
          state.lunarPoints = data.lunarPoints;
        }
      };
      worker.postMessage(base.start);
    } catch {
      cleanup();
    }
  };
  setTimeout(precalculate, 950);
  book.insertAdjacentHTML('beforeend', pages);
  hydrate(book);
  const hour = (t, zone = base.p.zone) =>
    new Date(Math.round(t / 60000) * 60000).toLocaleTimeString('en-GB', {
      timeStyle: 'short',
      timeZone: zone,
    });
  const date = (t) => api.short(t);

  const pick = (k, fn) => id(k).addEventListener('click', fn);
  const part = (k) => id(k).value.trim();
  const text = (k, v) => {
    const el = id(k);
    if (el.textContent !== String(v)) {
      el.textContent = v;
      markup.delete(el);
    }
  };
  const markup = new WeakMap();
  const html = (k, v) => {
    const el = id(k);
    if (markup.get(el) !== v) {
      el.innerHTML = v;
      markup.set(el, v);
    }
  };
  function motion() {
    id('motion').replaceChildren(icon(paused ? 'Play' : 'Pause'));
    id('motion').title = paused ? 'Resume motion' : 'Pause motion';
    id('motion').setAttribute('aria-label', id('motion').title);
    id('viewer-play').setAttribute('aria-label', id('motion').title);
    id('viewer-play').replaceChildren(icon(paused ? 'Play' : 'Pause'));
  }
  motion();
  pick('motion', () => {
    paused = !paused;
    state.still = paused;
    motion();
    if (!paused) {
      wakeClock?.();
      art.wake();
    }
  });
  const viewer = id('viewer');
  function setInspection(on) {
    state.inspect = on;
    state.still = paused;
    viewer.classList.toggle('inspecting', on);
    text('body-view', on ? 'All orbits' : 'Close-up');
    if (active === 5) {
      text('viewer-name', on ? planets[state.planet].name : artTitles[5]);
      const pl = planets[state.planet];
      text(
        'viewer-hint',
        on
          ? 'Mean radius ' + fmt(Math.round(pl.radius)) + ' km · Year ' + fmt(+pl.period.toFixed(2)) + ' days'
          : 'Tap a planet · Drag to rotate',
      );
      art.reset();
      data();
    }
  }
  pick('body-previous', () => art.onplanet((state.planet + 7) % 8));
  pick('body-next', () => art.onplanet((state.planet + 1) % 8));
  pick('body-view', () => setInspection(!state.inspect));
  pick('inspect', () => {
    id('exhibit-5').querySelector('.figure-note').click();
    if (viewer.open) setInspection(true);
  });
  pick('viewer-close', () => viewer.close());
  pick('viewer-in', () => art.zoom(1.2));
  pick('viewer-out', () => art.zoom(1 / 1.2));
  pick('viewer-home', art.reset);
  pick('viewer-play', () => id('motion').click());
  for (const el of book.querySelectorAll('.visual')) {
    const button = el.querySelector('.figure-note');
    button.onclick = () => {
      if (viewer.open || el.classList.contains('no-gl')) return;
      const slot = document.createElement('div');
      slot.className = 'viewer-slot';
      slot.style.height = el.clientHeight + 'px';
      el.replaceWith(slot);
      id('viewer-stage').append(el);
      text('viewer-name', active === 8 ? button.innerText : artTitles[active]);
      text(
        'viewer-hint',
        (active === 5 ? 'Tap a planet · ' : '') + 'Drag to rotate · Pinch or use + / − to zoom',
      );
      html('viewer-facts', id('pair-' + active).innerHTML);
      viewer.style.setProperty('--wash', palette[active]);
      id('planet-browser').hidden = active !== 5;
      viewer.showModal();
      art.wake();
      viewer.onclose = () => {
        slot.replaceWith(el);
        if (state.inspect) setInspection(false);
        art.wake();
        button.focus({ preventScroll: true });
      };
    };
  }
  art.onplanet = (i) => {
    id('pick-planet').value = i;
    id('pick-planet').dispatchEvent(new Event('change'));
  };
  function setDate(p) {
    const [yr, mo, d] = p?.date.split('-') || ['', '', ''];
    id('yyyy').value = yr;
    id('dd').value = d;
    id('mm').value = mo;
  }
  function newKey() {
    const { p, b, start, demo } = api.read();
    return [start, p.zone, demo, p.time].join('|');
  }
  function resetFacts() {
    const { p, b, start, demo } = api.read();
    profileKey = newKey();
    key = '';
    base = { p, b, start, demo };
    state.second = null;
    secondaryDate = null;
    if (!demo) setDate(p);
    else setDate();
    text('precise', !demo && p.time ? `${p.time} · ${p.zone} · Edit` : '+ Add birth time & time zone');
    text(
      'index-note',
      demo
        ? 'Sample profile · 1 January 2000. Enter a birth date to make it yours.'
        : 'Born ' + date(start) + ' · ' + (p.time || 'noon assumed') + ' · ' + p.zone,
    );
    text('edit-date', (demo ? 'Sample · ' : '') + date(start) + '  ↗');
    text('new-profile', demo ? 'Enter birth date' : 'Change birth date');
    id('read-sample').firstChild.nodeValue = demo ? 'Explore a sample ' : 'Continue reading ';
    state.sky = null;
    state.lunarPoints = null;
    worker?.postMessage(start);
    state.lunarIndex = 0;
    state.lunarView = null;
    state.mission = null;
    state.weekIndex = null;
    const monday = Date.UTC(b.year, b.month - 1, b.day + 1 - b.dayOfWeek);
    const todayIndex = b.dayOfWeek - 1;
    const names = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    html(
      'birth-week',
      names
        .map((name, i) => {
          const d = new Date(monday + i * DAY);
          return (
            '<span title="' +
            d.toISOString().slice(0, 10) +
            '" ' +
            (i === todayIndex ? 'aria-current="date"' : '') +
            '>' +
            name +
            '<b>' +
            d.getUTCDate() +
            '</b></span>'
          );
        })
        .join(''),
    );
    const heading = id('story-1').querySelector('h2');
    const day = new Date(start).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      timeZone: p.zone,
    });
    heading.innerHTML = day + ' <em>' + b.year + '</em>';
    base.temp = climate(b.year, b.month);
    base.impact = nearestEvent(start);
  }
  resetFacts();
  function prepare() {
    if (profileKey !== newKey()) resetFacts();
    const { p, b, start, demo } = api.read();
    const now = Date.now(),
      elapsed = now - start;
    const s = summary(p, start, now);
    const day =
      now < base.midnight && now >= base.today
        ? key
        : Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(p.zone).toPlainDate().toString();

    if (key !== day) {
      key = day;
      const today = Temporal.PlainDate.from(day).toZonedDateTime(p.zone);
      base.today = today.epochMilliseconds;
      base.midnight = today.add({ days: 1 }).startOfDay().epochMilliseconds;
      base.calendar = calendarFacts(b, now);
      const origin = Date.UTC(b.year, b.month - 1, b.day);
      base.world = worldRows(b.year);
      history = histories
        .map(([d, name, url]) => ({
          date: d,
          title: name,
          url,
          diff: (Date.parse(d) - origin) / DAY,
        }))
        .filter((e) => e.date <= day);
    }
    Object.assign(state, {
      start,
      now,
      bpm: p.bpm,
      weeks: Math.floor(s.days / 7),
      key: profileKey + '|' + (secondaryDate?.epochMilliseconds || ''),
    });
    Object.assign(base, { p, b, start, now, demo, elapsed, s, day });
  }
  function civilAge() {
    if (!base.a || Math.floor(base.checked / 1000) !== Math.floor(base.now / 1000)) {
      base.a = age(base.b, base.now);
      base.checked = base.now;
    }
    return base.a;
  }
  function lunarSelection(index) {
    if (!state.sky) return;
    const m = index ? lunarSample(base.start + (index * DAY) / 2) : state.sky;
    state.lunarIndex = index;
    state.lunarView = m;
    const caption = index ? 'Moon · ' + date(m.ms) + ' · ' + m.lit.toFixed(1) + '% lit' : artTitles[8];
    const button = id('exhibit-8').querySelector('.figure-note');
    if (!button.disabled) {
      button.lastChild.nodeValue = caption;
      button.setAttribute('aria-label', 'Expand 3D view of ' + caption);
    }
    const moment = new Date(m.ms).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: base.p.zone,
    });
    const line = index
      ? `On <b>${moment}</b> in your birth zone, the ${m.label.toLowerCase()} was <b>${m.lit.toFixed(1)}% lit</b>.`
      : `A <b>${m.label.toLowerCase()}</b> marked your arrival. About ${m.lit.toFixed(1)}% of its near side was illuminated ${base.p.time ? 'at your birth time' : 'at the assumed noon birth time'}.`;
    const pairs = rows([
      ['Earth to Moon', fmt(Math.round(m.km)) + ' km'],
      index ? ['Time since birth', index * 12 + ' hours'] : ['First full moon', date(state.sky.full)],
    ]);
    html('sentence-8', line);
    html('pair-8', pairs);
    id('lunar-return').hidden = !index;
    if (active === 8) {
      if (viewer.open) html('viewer-facts', pairs);
      art(8, state);
    }
  }
  function data(page = active, preview = false) {
    prepare();
    if ((page === 8 || page === 13) && !state.sky) state.sky = sky(base.start);
    const { p, b, start, now, s, calendar: c, world: w, elapsed } = base;
    const a = page === 1 || page === 10 ? civilAge() : null;
    const f = state.sky,
      year = b.year;
    const ys = a?.span.years;
    const unit = (n, v) => fmt(n) + ' ' + v + (n === 1 ? '' : 's');
    const info = (line, pairs) => {
      html('sentence-' + page, line);
      html('pair-' + page, rows(pairs));
      if (viewer.open && page === active) html('viewer-facts', rows(pairs));
    };
    const since = elapsed / DAY;
    switch (page) {
      case 1:
        info(
          `It was a <b>${c.weekday}</b>, day ${b.dayOfYear} of ${year}. ${p.time ? 'Your local birth time was ' + p.time + '.' : 'Using noon in ' + p.zone + ' (about ±12 h).'}`,
          [
            ['Time alive', fmt(s.seconds) + ' sec'],
            ['Calendar age', ys + 'y ' + a.span.months + 'm ' + a.span.days + 'd'],
          ],
        );
        break;
      case 2:
        info(
          `At ${p.bpm} beats a minute, your heart would have beaten <b>${fmt(s.beats)} times</b> since birth. This uses a steady rate, so it’s an estimate.`,
          [
            ['Breaths at ' + p.rpm + '/min', '≈ ' + fmt(s.breaths)],
            ['Beats in 24 hours', fmt(p.bpm * 1440)],
          ],
        );
        break;
      case 3:
        info(
          `As you sleep, cells keep working. At <b>${p.sleep} hours a night</b>, you’ve spent an estimated ${fmt(Math.floor(s.sleep))} hours asleep.`,
          [
            ['Days asleep', '≈ ' + fmt(Math.floor(s.sleep / 24))],
            ['Hours awake', '≈ ' + fmt(Math.floor(elapsed / 3600000 - s.sleep))],
          ],
        );
        break;
      case 4: {
        const t = start + Math.floor(elapsed * state.path);
        const dist = api.path(t);
        text('orbit-date', date(t));
        info(
          `Since birth, Earth has carried you roughly <b>${dist > 1e9 ? (dist / 1e9).toFixed(3) + ' billion' : fmt(Math.round(dist))} km</b> around the Sun by this date.`,
          [
            ['Orbital speed', speed(t).toFixed(2) + ' km/s'],
            ['Distance from Sun', position('Earth', t).au.toFixed(4) + ' AU'],
          ],
        );
        break;
      }
      case 5: {
        id('inspect').hidden = id('exhibit-5').classList.contains('no-gl');
        text('planet-tag', planets[state.planet].name);
        const pl = planets[state.planet],
          t = state.present ? now : start;
        info(
          `In ${pl.name} years, your age today is <b>${yearsOnPlanet(start, now, state.planet).toFixed(3)}</b>. A year there lasts ${fmt(+pl.period.toFixed(2))} Earth days.`,
          [
            ['Orbits shown', state.present ? 'Today' : 'At birth'],
            [pl.name + ' to Sun', position(pl.name, t).au.toFixed(4) + ' AU'],
          ],
        );
        break;
      }
      case 6: {
        const part = 100 * Math.min(1, 365.25 / since);
        info(
          since < 365.25
            ? 'Your whole life fits inside one average year. Watch each second become a smaller fraction of it.'
            : `One average year is now <b>${part.toFixed(2)}%</b> of your life. In ten more average years it will be ${(36525 / (since + 3652.5)).toFixed(2)}%.`,
          [
            ['Hours lived', fmt(Math.floor(s.seconds / 3600))],
            ['Minutes lived', fmt(Math.floor(elapsed / 60000))],
          ],
        );
        break;
      }
      case 7: {
        const row = w[0];
        info(
          row.original
            ? `You arrived in a world of <b>${(row.original / 1e9).toFixed(3)} billion people.</b> ${row.last > year ? 'By ' + row.last + ', that estimate had ' + (row.current >= row.original ? 'grown' : 'fallen') + ' by ' + fmt(Math.round(Math.abs(row.current - row.original) / 1e6)) + ' million.' : 'That is the latest year in this series.'}`
            : `The World Bank series has no estimate for ${year}. Its latest global population estimate is <b>${row.now}</b> in ${row.last}.`,
          [
            ['Population in ' + row.last, row.now],
            ['Urban share in ' + (row.original ? year : w[1].last), row.original ? w[1].at : w[1].now],
          ],
        );
        break;
      }
      case 8:
        if (!state.lunarView) lunarSelection(state.lunarIndex);
        break;
      case 9: {
        if (state.mission == null || state.mission >= history.length || state.mission < 0)
          state.mission = nearestMilestone(history);
        const i = state.mission,
          e = history[i];
        text('mission-year', e.date.slice(0, 4));
        const label = api.short(Date.parse(e.date + 'T12:00:00Z'), 'UTC');
        text('flight-date', label);
        const slider = id('flight');
        slider.max = history.length - 1;
        slider.value = i;
        slider.style.setProperty('--pct', (i * 100) / (history.length - 1) + '%');
        slider.setAttribute('aria-valuetext', label + ' · ' + e.title);
        id('prev-flight').disabled = !i;
        id('next-flight').disabled = i === history.length - 1;
        const when =
          e.diff === 0
            ? 'On your birth date'
            : fmt(Math.abs(e.diff)) +
              ' ' +
              (Math.abs(e.diff) === 1 ? 'day' : 'days') +
              (e.diff > 0 ? ' after you were born' : ' before you were born');
        const ageAtEvent =
          e.diff >= 0 ? +e.date.slice(0, 4) - b.year - Number(e.date.slice(5) < p.date.slice(5)) : null;
        info('<b>' + e.title + '.</b> ' + when + '.', [
          ['During your lifetime', history.filter((x) => x.diff >= 0).length + ' of ' + history.length],
          ageAtEvent === null
            ? ['Selected event', pad(i + 1) + ' / ' + history.length]
            : ['Your age that day', ageAtEvent ? unit(ageAtEvent, 'year') : unit(e.diff, 'day')],
        ]);
        break;
      }
      case 10: {
        const gap = Math.ceil((a.next.epochMilliseconds - now) / 1000);
        const next = birthdays(b, now)[0];
        info(
          `You turn <b>${ys + 1}</b> on ${date(a.next.epochMilliseconds)}. Your next milestone comes at <b>${next[0].toLowerCase()}</b>.`,
          [
            [
              'Birthday countdown',
              Math.floor(gap / 86400) +
                'd ' +
                pad(Math.floor(gap / 3600) % 24) +
                'h ' +
                pad(Math.floor(gap / 60) % 60) +
                'm ' +
                pad(gap % 60) +
                's',
            ],
            [next[0], date(next[1])],
          ],
        );
        break;
      }
      case 11: {
        const control = id('week-scan');
        const last = Math.min(state.weeks, 5199);
        const n = state.weekIndex == null ? last : Math.min(last, state.weekIndex);
        const began = start + n * 7 * DAY;
        const until = Math.min(now, began + 7 * DAY - 1);
        const label = fmt(n + 1) + ' · ' + date(began);
        text('week-scan-label', label);
        control.max = last + 1;
        control.disabled = !last;
        control.value = n + 1;
        control.style.setProperty('--pct', (last ? n / last : 0) * 100 + '%');
        control.setAttribute('aria-valuetext', label);
        info(
          state.weekIndex == null
            ? `You’ve lived <b>${unit(state.weeks, 'full week')}</b> and ${unit(s.days % 7, 'day')}. ${state.weeks < 5200 ? 'The gold marker shows this week.' : 'The spiral stops at 5,200 weeks.'}`
            : `Your <b>week ${fmt(n + 1)}</b> began ${unit(7 * n, 'day')} after birth. Each turn of the spiral spans 104 weeks.`,
          state.weekIndex == null
            ? [
                ['Weekend dates', fmt(c.weekend)],
                ['Leap days encountered', fmt(c.leapdays)],
              ]
            : [
                ['Week began', date(began)],
                [until === now ? 'Through today' : 'Last instant', date(until)],
              ],
        );
        break;
      }
      case 12: {
        const t = futureTime(now, p.zone);
        text('f-label', state.future);
        info(
          `On <b>${date(t)}</b>, you’d be ${unit(age(b, t).span.years, 'year')} old. Move the slider to explore another point in your future.`,
          [
            ['Elapsed days', fmt(Math.floor((t - start) / DAY))],
            ['Earth orbits', yearsOnPlanet(start, t, 2).toFixed(3)],
          ],
        );
        break;
      }
      case 13: {
        const first = start,
          other = secondaryDate?.epochMilliseconds;
        info(
          !other && other !== 0
            ? 'Enter a second birth date. See the gap between your lives and <b>compare the two moons</b> that greeted you. Both show your Moon until then.'
            : `Your lives began <b>${fmt(+(Math.abs(first - other) / DAY).toFixed(3))} days apart</b>. The larger Moon shows the illumination on your date.`,
          [
            [date(start), f.lit.toFixed(1) + '% lit'],
            [
              secondaryDate ? date(other) : 'Second date',
              state.second ? state.second.lit.toFixed(1) + '% lit' : 'Choose date',
            ],
          ],
        );
        break;
      }
      case 14:
        info(
          'Your time comes from the clock. Positions come from astronomy models. Body counters are <b>estimates</b>. Open the methods to see how each result was calculated.',
          [
            ['Time zone', p.zone],
            ['Birth time', p.time || '12:00 assumed'],
          ],
        );
        break;
    }
    const graph = id('curve-' + page);
    if (graph)
      renderTrend(
        graph,
        page,
        { ...state, year: b.year, paused },
        page === 8
          ? (_, j) => {
              if (j !== state.lunarIndex) lunarSelection(j);
            }
          : undefined,
      );
    if (preview) {
      const batchId = batch;
      idle(() => {
        if (batchId === batch && active !== page) art.preview(page, state);
      });
    } else art(page, state);
  }
  // Prepare only neighbors. A later navigation supersedes outstanding work.
  function idle(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 180 });
    else setTimeout(fn, 18);
  }
  let batch = 0;
  function stageNearby() {
    const token = ++batch,
      index = active;
    const queue = [index + 1, index - 1].filter((i) => i > 0 && i <= 14);
    function step() {
      if (
        token !== batch ||
        index !== active ||
        document.hidden ||
        !document.body.classList.contains('reading')
      )
        return;
      const next = queue.shift();
      if (next) data(next, true);
      if (queue.length) schedule();
    }
    function schedule() {
      if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 300 });
      else setTimeout(step, 32);
    }
    if (!index && !state.start) setTimeout(schedule, 720);
    else schedule();
  }
  art.onready = stageNearby;
  pick('lunar-return', () => id('curve-8').mark(0));
  for (const btn of book.querySelectorAll('[data-trend]')) {
    btn.onclick = () => {
      const page = Number(btn.dataset.trend);
      prepare();
      const { b, p } = base;
      const descriptions = {
        2:
          'A 12-second example at ' +
          p.bpm +
          ' beats per minute. These beats are estimated from your rate setting.',
        4: 'Earth’s modeled speed around the Sun. Dates after today are projected from the same orbital model.',
        7: 'Annual population estimates from the World Bank. Your birth year is selected when the series includes it.',
        8:
          'Lunar illumination sampled every 12 hours for 30 days from ' +
          (p.time ? 'your birth time.' : 'local noon on your birth date.'),
      };
      api.show(
        [
          '',
          '',
          'Estimated beats',
          '',
          'Earth’s orbital speed',
          '',
          '',
          'World population',
          'Your first lunar month',
        ][page],
        '<div id="big-chart" class="series-chart"></div><div class="plot-controls"><button class="circle" id="plot-less" aria-label="Previous sample"><i data-i="ArrowLeft"></i></button><strong id="plot-reading"></strong><button class="circle" id="plot-more" aria-label="Next sample"><i data-i="ArrowRight"></i></button></div><div id="plot-stats"></div><p class="small">' +
          descriptions[page] +
          '</p>',
      );
      const plot = id('big-chart');
      const when = new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: p.zone,
      });
      let min, max;
      renderTrend(plot, page, { ...state, year: b.year }, (spec, i) => {
        if (page === 8 && id('curve-8').index !== i) id('curve-8').mark(i);
        const values = spec.points;
        const fmtValue = (n) =>
          page === 2
            ? n + ' beats'
            : page === 4
              ? n.toFixed(3) + ' km/s'
              : page === 7
                ? fmt(n)
                : n.toFixed(2) + '%';
        const label = spec.dates
          ? when.format(spec.dates[i])
          : spec.years
            ? spec.years[i][0] + ' · ' + fmtValue(values[i])
            : spec.label(i);
        text('plot-reading', label);
        if (min === undefined) {
          min = Math.min(...values);
          max = Math.max(...values);
          html(
            'plot-stats',
            rows([
              ['Sample minimum', fmtValue(min)],
              ['Sample maximum', fmtValue(max)],
            ]),
          );
        }
        id('plot-less').disabled = i === 0;
        id('plot-more').disabled = i === values.length - 1;
      });
      plot.querySelector('.plot-title span').textContent =
        page === 2
          ? 'Elapsed time'
          : page === 7
            ? 'Annual estimate'
            : page === 8
              ? 'Illuminated fraction'
              : 'Orbital speed';
      plot.focus({ preventScroll: true });
      plot.mark(id('curve-' + page).index);
      pick('plot-less', () => plot.mark(plot.index - 1));
      pick('plot-more', () => plot.mark(plot.index + 1));
    };
  }
  function futureTime(now, zone) {
    return Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(zone).add({ years: state.future })
      .epochMilliseconds;
  }
  function explain(title, pairs, foot = '') {
    api.show(title, '<div class="info-table">' + rows(pairs) + '</div><p>' + foot + '</p>');
  }
  function showRise() {
    api.show(
      'Sky over your birthplace',
      `<form id="horizon-form"><p>Choose a city for its local times. Manual coordinates use ${base.p.zone}. Estimates assume a sea-level horizon.</p>
    <label>City<select id="city"><option value="">Manual coordinates</option><option value="28.6139,77.2090">New Delhi</option><option value="19.076,72.878">Mumbai</option><option value="12.972,77.595">Bengaluru</option><option value="22.573,88.364">Kolkata</option><option value="26.912,75.787">Jaipur</option><option value="26.847,80.946">Lucknow</option><option value="25.594,85.138">Patna</option><option value="17.385,78.487">Hyderabad</option><option value="13.083,80.271">Chennai</option><option value="51.507,-.128" data-zone="Europe/London">London</option><option value="40.713,-74.006" data-zone="America/New_York">New York</option></select></label>
    <div class="row"><label>Latitude<input type="number" step="any" min="-90" max="90" id="lat" required></label><label>Longitude<input id="lon" type="number" step="any" min="-180" max="180" required></label></div>
    <button class="primary">Calculate for ${date(base.start)}</button><div id="rise-results" role="status"></div></form>`,
    );
    const city = id('city'),
      form = id('horizon-form');
    function calculate() {
      text('rise-results', '');
      if (!form.checkValidity()) return;
      const zone = city.value ? city.selectedOptions[0].dataset.zone || 'Asia/Kolkata' : base.p.zone;
      const localDay = base.b.toPlainDate().toZonedDateTime(zone);
      const results = localSky(localDay, Number(part('lat')), Number(part('lon')));
      html(
        'rise-results',
        '<p class="small">' +
          zone +
          ' · ' +
          base.b.toPlainDate().toString() +
          '</p>' +
          rows(
            ['Sunrise', 'Sunset', 'Moonrise', 'Moonset'].map((label, i) => [
              label,
              results[i] === null ? 'No crossing' : hour(results[i], zone),
            ]),
          ),
      );
    }
    city.onchange = () => {
      const [u = '', v = ''] = city.value.split(',');
      id('lat').value = u;
      id('lon').value = v;
      calculate();
    };
    for (const k of ['lat', 'lon'])
      id(k).oninput = () => {
        city.value = '';
        text('rise-results', '');
      };
    form.onsubmit = (e) => {
      e.preventDefault();
      calculate();
    };
  }
  function other() {
    api.show(
      'Second birth date',
      `<form id="pair-form"><p>Use the same time zone, ${base.p.zone}. An empty time uses noon. The comparison stays in memory.</p>
    <div class="row"><label>Date<input id="other-day" type="date" min="1900-01-01" required></label><label>Time (optional)<input type="time" id="other-clock"></label></div><div id="other-err" class="error"></div><button class="primary">Compare these moons</button></form>`,
    );
    id('pair-form').onsubmit = (e) => {
      e.preventDefault();
      try {
        secondaryDate = parseBirth({ date: part('other-day'), time: part('other-clock'), zone: base.p.zone });
        state.second = sky(secondaryDate.epochMilliseconds);
        id('modal').close();
        data();
      } catch (err) {
        text('other-err', err.message);
      }
    };
  }

  function climateNote(b, temp) {
    const month = new Date(b.epochMilliseconds).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: b.timeZoneId,
    });
    const value =
      temp == null
        ? 'No observation in this snapshot.'
        : temp === 0
          ? 'At the 1951–1980 average.'
          : Math.abs(temp).toFixed(2) +
            ' °C ' +
            (temp < 0 ? 'below' : 'above') +
            ' the 1951–1980 average for that month.';
    return (
      '<h4>' +
      link(climateSource, 'NASA GISTEMP · ' + month) +
      '</h4><p>Global surface temperature · ' +
      value +
      '</p><p class="small">This is a global monthly average. Local weather can differ.</p>'
    );
  }
  function atmosphere(b) {
    const name = new Date(Date.UTC(b.year, b.month - 1, 1)).toLocaleString('en-GB', {
      month: 'short',
      timeZone: 'UTC',
    });
    const original = carbon(b.year, b.month);
    const selected = id('air-trend');
    renderTrend(
      selected,
      15,
      { key: base.start, year: b.year, month: b.month, monthName: name },
      (chart, i) => {
        const row = chart.samples[i];
        const change = original ? row.ppm - original.ppm : null;
        const facts = [
          ['Monthly mean', row.ppm.toFixed(2) + ' ppm'],
          ['NOAA uncertainty', '±' + row.uncertainty.toFixed(2) + ' ppm'],
        ];
        const anomaly = climate(row.year, b.month);
        if (anomaly !== null)
          facts.push([
            'Global temperature vs 1951–80',
            (anomaly > 0 ? '+' : '') + anomaly.toFixed(2) + ' °C',
          ]);
        const message =
          change === null
            ? 'Your birth month falls outside the CO₂ series.'
            : row.year === b.year
              ? 'This was your birth month. Drag through the years to compare.'
              : Math.abs(change).toFixed(2) +
                ' ppm ' +
                (Math.abs(change) < 0.005 ? 'change from' : change > 0 ? 'above' : 'below') +
                ' your birth month in ' +
                b.year +
                '.';
        html(
          'air-reading',
          '<strong>' + name + ' ' + row.year + '</strong><p>' + message + '</p>' + rows(facts),
        );
        id('air-back').disabled = !i;
        id('air-next').disabled = i === chart.samples.length - 1;
      },
    );
    id('air-back').onclick = () => selected.mark(selected.index - 1);
    id('air-next').onclick = () => selected.mark(selected.index + 1);
  }
  function meteorNote() {
    const m = base.impact;
    const meta =
      '<p class="small">Snapshot of ' +
      fmt(eventCount) +
      ' reported fireballs from ' +
      coverage.join(' to ') +
      ' UTC. Coverage varies. Events may have occurred far from your birthplace.</p>';
    return (
      '<h4>' +
      link(meteorSource, 'Nearest recorded fireball in time') +
      '</h4>' +
      (m
        ? rows([
            ['Peak brightness · UTC', new Date(m.time).toISOString().slice(0, 19).replace('T', ' ')],
            ['Estimated impact energy', m.energy + ' kt TNT'],
          ]) +
          '<p>About ' +
          fmt(Math.round(Math.abs(m.time - base.start) / 60000)) +
          ' minutes ' +
          (m.time < base.start ? 'before' : 'after') +
          (base.p.time ? ' your birth time.' : ' the assumed noon.') +
          '</p>'
        : '<p>Birth time outside this snapshot.</p>') +
      meta
    );
  }
  function details(i) {
    prepare();
    const { p, b, start, calendar: c, world: w, s, now } = base;
    const a = i === 10 ? civilAge() : undefined;
    const f = state.sky;
    if (i === 1)
      explain(
        'Your calendar',
        [
          ['Born on', c.weekday + ', ' + date(start)],
          ['ISO week of birth', b.weekOfYear],
          ['Day of the year', b.dayOfYear + ' / ' + b.daysInYear],
          ['Completed days', fmt(s.days)],
          ['Leap days encountered', c.leapdays],
          ['Same weekday birthdays', c.match],
          ['Next exact weekday match', c.nextSame],
          ...['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'].map(
            (d, j) => [d, fmt(c.weekdays[j])],
          ),
        ],
        'Weekday counts include the dates of birth and today in ' +
          p.zone +
          '. A February 29 weekday match requires another February 29.',
      );
    if (i === 2) api.preferences();
    if (i === 3) lab('biology');
    if (i === 4) lab('space');
    if (i === 5)
      explain(
        'Your age across the planets',
        planets.map((d, k) => [d.name, yearsOnPlanet(start, now, k).toFixed(4) + ' years']),
        'Each age divides the same elapsed time by that planet’s sidereal orbital period. Marker sizes, distances and spin are illustrative. Solar and planetary maps by <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">Solar System Scope</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, mapped to spheres with simulated lighting.',
      );
    if (i === 6)
      explain(
        'A different sense of time',
        [
          ['Seconds lived', fmt(s.seconds)],
          ['Minutes lived', fmt(Math.floor(s.seconds / 60))],
          ['Hours lived', fmt(Math.floor(s.seconds / 3600))],
          ['Days lived', fmt(s.days)],
          ['Full weeks', fmt(state.weeks)],
          [
            'One day as a share of life',
            s.days ? ((100 * DAY) / (now - start)).toFixed(5) + '%' : 'Less than a day lived',
          ],
          ['At age 20, one year is', '5%'],
          ['At age 50, one year is', '2%'],
        ],
        'These fractions are arithmetic. They cannot reveal how fast time actually feels to you.',
      );
    if (i === 7) {
      api.show(
        'The world in ' + b.year,
        climateNote(b, base.temp) +
          '<h4>' +
          link(carbonSource, 'NOAA · A lifetime of changing air') +
          '</h4>' +
          '<p>Compare the same month each year. Carbon dioxide is measured in parts per million of dry air across a global network of marine sites.</p>' +
          '<div class="series-chart" id="air-trend"></div><div class="air-pager"><button class="circle" id="air-back" aria-label="Previous year">←</button><button class="circle" id="air-next" aria-label="Next year">→</button></div><div id="air-reading" aria-live="polite"></div>' +
          '<p class="small">NOAA GML · Jan 1979 to Sep 2026. Latest values may be revised. Temperatures are NASA global monthly anomalies.</p>' +
          `<p>Compare your birth year with the latest annual estimates in these four World Bank series. Missing observations stay blank.</p>` +
          w
            .map(
              (r) =>
                `<h4>${link('https://data.worldbank.org/indicator/' + r.id, r.title)}</h4>${rows([
                  [b.year, r.at],
                  ['Latest · ' + r.last, r.now],
                ])}`,
            )
            .join('') +
          '<p>Annual global estimates can be revised. Life expectancy describes a population, not your personal future.</p>',
      );
      atmosphere(b);
    }
    if (i === 8)
      explain(
        'The sky at birth',
        [
          ['At', date(start) + ' · ' + (p.time || 'noon assumed')],
          ['Phase', f.label],
          ['Moon illumination', f.lit.toFixed(2) + '%'],
          ['Moon distance', fmt(Math.round(f.km)) + ' km'],
          ['Sun distance', fmt(Math.round(f.sunKm)) + ' km'],
          ['Moon constellation', f.moonSign],
          ['Sun constellation', f.sunSign],
          ['First new moon after birth', date(f.newMoon)],
          ['First full moon after birth', date(f.full)],
          ['Next solar eclipse after birth', date(f.solarEclipse)],
          ['Next lunar eclipse after birth', date(f.lunarEclipse)],
        ],
        'Geocentric calculations at ' +
          (p.time || 'assumed noon') +
          ' in ' +
          p.zone +
          '. Phase names use eight equal sectors. Eclipse dates are global peak dates in your zone. Local visibility varies. The Moon view starts with a schematic orientation.',
      );
    if (i === 9)
      api.show(
        'Your life and spaceflight',
        meteorNote() +
          '<h4>Selected spaceflights</h4>' +
          history
            .map(
              (e) =>
                `<h4>${link(e.url, e.title)}</h4><p>${e.date} · ${e.diff === 0 ? 'Your birth date' : fmt(Math.abs(e.diff)) + ' calendar days ' + (e.diff > 0 ? 'after' : 'before') + ' your birth date'}</p>`,
            )
            .join('') +
          '<p>Selected NASA and ISRO milestones use their published calendar dates, without time-of-day adjustments.</p>',
      );
    if (i === 10)
      explain(
        'Upcoming milestones',
        [['Birthday', date(a.next.epochMilliseconds)], ...birthdays(b, now).map(([n, ms]) => [n, date(ms)])],
        'Elapsed-day milestones use complete 24-hour intervals. Your birthday follows the local calendar.',
      );
    if (i === 11) lab('timeline');
    if (i === 12) {
      const t = futureTime(now, p.zone),
        v = summary(p, start, t);
      explain(
        'On ' + date(t),
        [
          ['Years old', age(b, t).span.years],
          ['Elapsed days', fmt(v.days)],
          ['Full weeks', fmt(Math.floor(v.days / 7))],
          ['Seconds', fmt(v.seconds)],
          ['Heartbeats at ' + p.bpm + ' bpm', '≈ ' + fmt(v.beats)],
          ['Breaths at ' + p.rpm + '/min', '≈ ' + fmt(v.breaths)],
          ['Estimated path around Sun', fmt(Math.round(api.path(t))) + ' km'],
        ],
        'This scenario uses your selected rates and a modeled Earth orbit. It cannot predict health or lifespan.',
      );
    }
    if (i === 13) other();
    if (i === 14) api.sources();
  }
  const smallActions = [
    null,
    () => lab('snapshot'),
    () => api.card(1),
    () => {
      lab('biology');
      id('pick').click();
    },
    () => api.card(3),
    () => lab('space'),
    () => go(10),
    () => api.earth(),
    showRise,
    () =>
      explain(
        'The Webb telescope',
        [
          ['Launch date', '25 Dec 2021'],
          ['Launch vehicle', 'Ariane 5'],
          ['Launch location', 'French Guiana'],
        ],
        link('https://science.nasa.gov/mission/webb/launch/', 'NASA mission guide') +
          ' · The rotating model is a stylized study.',
      ),
    () => go(11),
    () => go(13),
    () => go(11),
    () => api.compare(),
    () => id('save').click(),
  ];
  for (let i = 1; i <= 14; i++) {
    pick('primary-' + i, () => details(i));
    pick('minor-' + i, smallActions[i]);
  }
  const shiftMission = (delta) => {
    state.mission = clamp(state.mission + delta, 0, history.length - 1);
    data();
    queueSave();
  };
  id('flight').oninput = (e) => {
    state.mission = +e.target.value;
    data();
  };
  pick('prev-flight', () => shiftMission(-1));
  pick('next-flight', () => shiftMission(1));
  id('pick-planet').onchange = (e) => {
    state.planet = Number(e.target.value);
    if (state.inspect) setInspection(true);
    else data();
  };
  pick('toggle-epoch', () => {
    state.present = !state.present;
    text('toggle-epoch', state.present ? 'Show at birth' : 'Show today');
    data();
  });
  id('orbit-range').oninput = (e) => {
    state.path = +e.target.value / 10000;
    e.target.style.setProperty('--pct', state.path * 100 + '%');
    data();
  };
  id('week-scan').oninput = (e) => {
    const n = +e.target.value - 1;
    state.weekIndex = n === +e.target.max - 1 ? null : n;
    data();
  };
  id('future-year').style.setProperty('--pct', '18.37%');
  id('future-year').oninput = (e) => {
    state.future = +e.target.value;
    e.target.style.setProperty('--pct', ((state.future - 1) / 49) * 100 + '%');
    data();
  };
  pick('forget-tab', () => {
    menu.close();
    api.reset();
  });
  function lab(target) {
    if (menu.open) menu.close();
    entry = active;
    document.body.classList.remove('reading');
    api.seek(null);
    requestAnimationFrame(() => id(target).scrollIntoView({ behavior: 'instant', block: 'start' }));
  }
  pick('to-story', () => {
    api.seek(null);
    document.body.classList.add('reading');
    if (profileKey !== newKey()) resetFacts();
    go(entry || 1, true);
    entry = null;
  });
  for (const [k, name] of names.entries()) {
    const i = k + 1;
    const row = document.createElement('button');
    row.innerHTML = '<span>' + pad(i) + '</span>' + name;
    row.onclick = () => {
      menu.close();
      go(i);
    };
    id('all-chapters').append(row);
    const dot = document.createElement('button');
    dot.title = name;
    dot.setAttribute('aria-label', name);
    dot.onclick = () => go(i);
    id('rail').append(dot);
  }
  const scrub = id('page-scrub');
  const markPage = (i) => {
    scrub.value = i;
    scrub.style.setProperty('--pct', ((i - 1) / 13) * 100 + '%');
    const label = pad(i) + ' / 14';
    if (scrub.previousElementSibling.textContent !== label) scrub.previousElementSibling.textContent = label;
    scrub.setAttribute('aria-valuetext', names[i - 1]);
  };
  scrub.oninput = () => markPage(+scrub.value);
  scrub.onchange = () => go(+scrub.value, true);
  scrub.onpointercancel = () => markPage(active || 1);
  function activate(i, force = false) {
    if (!force && active === i) return;
    active = i;
    if (i) markPage(i);
    queueSave();
    id('mast').classList.toggle('inside', !!i);
    id('book-foot').inert = !i;
    id('edit-date').inert = !i;
    const next = id('next-page').firstElementChild;
    const label = i === 14 ? 'Restart' : 'Next';
    if (next.textContent !== label) next.textContent = label;
    for (const [j, el] of [...id('rail').children].entries()) {
      const marker = String(j + 1 === i);
      if (el.getAttribute('aria-current') !== marker) el.setAttribute('aria-current', marker);
    }
    for (const [j, el] of [...book.children].entries()) {
      if (el.inert === (j === i) || el.classList.contains('in-view') !== (j === i)) {
        el.classList.toggle('in-view', i === j);
        el.inert = i !== j;
      }
    }
    if (i) data();
    else art(0, state);
    stageNearby();
  }
  function go(i, instant = false) {
    if (viewer.open) return;
    const target = book.children[i];
    if (!target) return;
    const top = target.offsetTop;
    if (instant || paused || Math.abs(active - i) > 1) {
      book.scrollTo({ top, behavior: 'instant' });
      activate(i, true);
    } else book.scrollTo({ top, behavior: 'smooth' });
  }
  function visible() {
    const mid = book.scrollTop + book.clientHeight * 0.5;
    let i = 0;
    while (i < 14 && book.children[i + 1].offsetTop <= mid) i++;
    if (i === active && i && !paused) {
      const distance = Math.abs(book.scrollTop - book.children[i].offsetTop) / book.clientHeight;
      if (distance > 0.21 && distance < 0.5) art.capture();
    }
    activate(i);
  }
  let queued = false;
  book.addEventListener(
    'scroll',
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          visible();
        });
      }
    },
    { passive: true },
  );
  pick('back-cover', () => go(0));
  pick('prev-page', () => go(active - 1));
  pick('next-page', () => go((active + 1) % 15));
  pick('chapters', () => menu.showModal());
  pick('dismiss', () => menu.close());
  pick('details-view', () => lab('snapshot'));
  pick('new-profile', () => {
    menu.close();
    go(0, true);
    id('dd').focus({ preventScroll: true });
  });
  pick('read-sample', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (
      !document.body.classList.contains('reading') ||
      document.querySelector('dialog[open]') ||
      e.target.closest('input,select,textarea,.visual,#clock-piece')
    )
      return;
    const key = e.key;
    if (key === 'ArrowDown' || key === 'PageDown' || key === 'ArrowRight') {
      e.preventDefault();
      go(Math.min(14, active + 1));
    }
    if (key === 'ArrowUp' || key === 'PageUp' || key === 'ArrowLeft') {
      e.preventDefault();
      go(Math.max(0, active - 1));
    }
    if (key === 'Home') {
      e.preventDefault();
      go(0);
    }
    if (key === 'End') {
      e.preventDefault();
      go(14);
    }
  });
  const fields = ['dd', 'mm', 'yyyy'];
  const entered = () => part('yyyy') + '-' + part('mm').padStart(2, '0') + '-' + part('dd').padStart(2, '0');
  fields.forEach((k, i) => {
    id(k).oninput = (e) => {
      const el = e.target;
      el.value = el.value.replace(/\D/g, '');
      text('begin-error', '');
      if (el.value.length === 2 && i < 2) {
        id(fields[i + 1]).focus({ preventScroll: true });
        id(fields[i + 1]).select();
      }
    };
    id(k).onkeydown = (e) => {
      if (e.key === 'Backspace' && !e.target.value && i > 0) {
        e.preventDefault();
        id(fields[i - 1]).focus({ preventScroll: true });
        id(fields[i - 1]).select();
      }
    };
    id(k).onpaste = (e) => {
      let nums = e.clipboardData
        .getData('text')
        .trim()
        .split(/[./ -]/);
      if (nums.length === 3) {
        e.preventDefault();
        if (nums[0].length === 4) nums = nums.reverse();
        fields.forEach(
          (q, j) => (id(q).value = nums[j].replace(/\D/g, '').padStart(2, '0').slice(0, id(q).maxLength)),
        );
      }
    };
  });
  pick('precise', () => {
    api.birthForm();
    if (part('yyyy').length === 4) id('date').value = entered();
    id('date').dispatchEvent(new Event('input'));
  });
  pick('edit-date', () => api.birthForm());
  id('begin-form').onsubmit = (e) => {
    e.preventDefault();
    try {
      if (!part('dd') || !part('mm') || part('yyyy').length !== 4)
        throw Error('Enter day, month and a four-digit year.');
      const t = entered();
      if (base.demo || t !== base.p.date) {
        const p = {
          ...base.p,
          date: t,
          zone: base.demo ? api.local : base.p.zone,
          time: '',
          late: false,
          demo: false,
        };
        api.use(p, parseBirth(p));
      }
      text('begin-error', '');
      resetFacts();
      document.activeElement?.blur();
      if (!paused && !active) {
        // Refresh the previous sample before it scrolls into view.
        idle(() => {
          if (!active && profileKey === newKey()) data(1, true);
        });
      }
      if (!paused && !active) {
        requestAnimationFrame(() => {
          if (!active) go(1);
        });
      } else go(1);
    } catch (e) {
      text('begin-error', e instanceof RangeError ? 'Check the date, month and year.' : e.message);
    }
  };
  function changed() {
    if (!document.body.classList.contains('reading')) return;
    resetFacts();
    go(active || 1, true);
  }
  const resume = api.resume;
  let timer,
    cleared = false;
  function saveTab() {
    if (cleared) return;
    const { planet, path, present, future, lunarIndex, mission, weekIndex } = state;
    api.checkpoint({ page: active, planet, path, present, future, lunarIndex, mission, weekIndex, paused });
  }
  window.addEventListener('pagehide', saveTab);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveTab();
  });
  function queueSave() {
    cleared = false;
    clearTimeout(timer);
    timer = setTimeout(saveTab, 140);
  }
  book.addEventListener('input', queueSave);
  const returning = Number.isInteger(resume?.page) && resume.page >= 0 && resume.page <= 14;
  if (returning) {
    if (Number.isInteger(resume.planet) && planets[resume.planet]) {
      state.planet = resume.planet;
      id('pick-planet').value = state.planet;
    }
    if (Number.isInteger(resume.future)) state.future = clamp(resume.future, 1, 50);
    if (Number.isFinite(resume.path)) state.path = clamp(resume.path, 0, 1);
    if (Number.isInteger(resume.lunarIndex)) state.lunarIndex = clamp(resume.lunarIndex, 0, 60);
    if (Number.isInteger(resume.mission)) state.mission = resume.mission;
    if (Number.isInteger(resume.weekIndex)) state.weekIndex = clamp(resume.weekIndex, 0, 5199);
    state.present = !!resume.present;
    paused = !!resume.paused || reduced;
    motion();
    text('toggle-epoch', state.present ? 'Show at birth' : 'Show today');
    id('future-year').value = state.future;
    id('future-year').style.setProperty('--pct', ((state.future - 1) / 49) * 100 + '%');
    id('orbit-range').value = state.path * 10000;
    id('orbit-range').style.setProperty('--pct', state.path * 100 + '%');
    window.history.scrollRestoration = 'manual';
    go(resume.page, true);
    requestAnimationFrame(() => {
      if (active === resume.page) book.scrollTop = book.children[active].offsetTop;
    });
  } else activate(0, true);
  setInterval(() => {
    if (document.hidden || !document.body.classList.contains('reading')) return;
    if (profileKey !== newKey()) resetFacts();
    if (active) data();
  }, 1000);
  setInterval(() => {
    if (active === 2 && !paused && !document.hidden && document.body.classList.contains('reading'))
      id('curve-2').refresh?.(Math.floor((Date.now() - state.start) / 100) % 120);
  }, 100);
  return {
    changed,
    clear() {
      resetFacts();
      go(0, true);
      cleared = true;
      clearTimeout(timer);
      api.checkpoint(null);
    },
  };
}
