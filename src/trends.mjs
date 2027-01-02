import { DAY, speed, planets } from './model.mjs';
import { birthMonths } from './almanac.mjs';
import { series } from './facts.mjs';
import { Illumination } from 'astronomy-engine';

const plotYears = Object.entries(series[0].values)
  .map(([year, n]) => [+year, n])
  .sort(([a], [b]) => a - b);
export function trend(id, state) {
  const { start, now, bpm, path } = state;
  if (id === 2) {
    const ms = Math.max(0, now - start);
    const points = Array.from({ length: 121 }, (_, i) => Math.floor((Math.min(i * 100, ms) * bpm) / 60000));
    return {
      points,
      step: true,
      index: Math.min(120, Math.floor(ms / 100) % 120),
      color: '#b63c53',
      name: 'At this rate · 12 seconds',
      first: '0 s',
      last: '12 s',
      label: (i) => points[i] + ' beats · ' + (i / 10).toFixed(1) + ' s',
    };
  }
  if (id === 4) {
    const year = planets[2].period * DAY;
    const t = start + (now - start) * path;
    const orbit = Math.floor((t - start) / year);
    const t0 = start + orbit * year;
    const dates = Array.from({ length: 97 }, (_, i) => t0 + (year * i) / 96);
    const index = Math.max(
      0,
      dates.findIndex((d) => d >= t),
    );
    if (dates[index] !== t) dates.splice(index, 0, t);
    const points = dates.map(speed);
    return {
      points,
      index,
      positions: dates.map((d) => (d - t0) / year),
      color: '#aa6927',
      name: 'Speed during this orbit',
      dates,
      first: 'Start',
      last: 'One orbit',
      label: (i) => points[i].toFixed(2) + ' km/s',
    };
  }
  if (id === 15) {
    const samples = birthMonths(state.month);
    const found = samples.findIndex((m) => m.year === state.year);
    return {
      samples,
      name: 'Global CO₂ · ' + state.monthName,
      color: '#117269',
      points: samples.map((m) => m.ppm),
      index: found < 0 ? samples.length - 1 : found,
      first: samples[0].year,
      last: samples.at(-1).year,
      label: (i) => samples[i].year + ' · ' + samples[i].ppm.toFixed(2) + ' ppm',
    };
  }
  if (id === 7) {
    const points = plotYears.map((p) => p[1]);
    const target = plotYears.findIndex((p) => p[0] === state.year);
    return {
      points,
      index: target === -1 ? points.length - 1 : target,
      color: '#286ba8',
      name: 'World population',
      years: plotYears,
      first: plotYears[0][0],
      last: plotYears.at(-1)[0],
      label: (i) => plotYears[i][0] + ' · ' + (points[i] / 1e9).toFixed(3) + 'B',
    };
  }
  const points =
    state.lunarPoints ||
    Array.from(
      { length: 61 },
      (_, i) => 100 * Illumination('Moon', new Date(start + (i * DAY) / 2)).phase_fraction,
    );
  return {
    points,
    index: state.lunarIndex || 0,
    color: '#525bb1',
    name: 'Moon phase · first 30 days',
    dates: points.map((_, i) => start + (i * DAY) / 2),
    first: 'Birth',
    last: 'Day 30',
    label: (i) => (i ? '+' + i / 2 + 'd · ' : '') + points[i].toFixed(1) + '% lit',
  };
}
export function renderTrend(element, id, state, onValue) {
  const { key, start, now, bpm, path } = state;
  const stamp =
    key +
    ':' +
    (id === 2
      ? bpm + '|' + Math.min(12, Math.floor((now - start) / 1000))
      : id === 4
        ? path + '|' + Math.floor(now / 60000)
        : id);
  if (element.dataset.stamp !== stamp) {
    const spec = trend(id, state);
    const { name, color, points, first, last, index, step } = spec;
    const min = Math.min(...points),
      max = Math.max(...points);
    const xy = points.map((v, i) => [
      4 + 392 * (spec.positions?.[i] ?? i / (points.length - 1)),
      40 - ((v - min) * 34) / (max - min || 1),
    ]);
    const gradient = 'area' + element.id;
    const pathString =
      'M' +
      xy
        .map(
          ([x, y], i) =>
            (step && i ? 'H' + x.toFixed(2) + ' V' : (i ? 'L' : '') + x.toFixed(2) + ' ') + y.toFixed(2),
        )
        .join(' ');
    element.dataset.stamp = stamp;
    element.innerHTML = `<div class="plot-title"><span>${name}</span><output></output></div>
    <div class="plot-track"><svg viewBox="0 0 400 47" preserveAspectRatio="none" aria-hidden="true">
     <defs><linearGradient id="${gradient}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
     <path d="${pathString}L396 46H4Z" fill="url(#${gradient})"/>
     <path d="${pathString}" vector-effect="non-scaling-stroke" stroke-width="1.65" stroke="${color}" fill="none"/>
    </svg><span class="plot-guide"></span><span class="cursor"></span></div>
    <div class="plot-bounds"><small>${first}</small><small>${last}</small></div>`;
    element.style.setProperty('--hue', color);
    element.setAttribute('role', 'slider');
    element.tabIndex = 0;
    element.setAttribute('aria-label', name);
    element.setAttribute('aria-valuemin', '0');
    element.setAttribute('aria-valuemax', points.length - 1);
    let curr = index,
      focus = false,
      hover = false;
    const mark = (i) => {
      const j = Math.max(0, Math.min(points.length - 1, i));
      curr = j;
      const [x, y] = xy[j],
        c = element.querySelector('.cursor');
      element.querySelector('.plot-guide').style.left = c.style.left = x / 4 + '%';
      c.style.top = (y * 100) / 47 + '%';
      element.querySelector('output').textContent = spec.label(j);
      element.setAttribute('aria-valuenow', j);
      element.setAttribute('aria-valuetext', spec.label(j));
      element.index = j;
      if (id === 8 || id === 15) spec.index = j;
      onValue?.(spec, j);
    };
    const move = (e) => {
      const box = element.getBoundingClientRect();
      hover = true;
      const x = ((e.clientX - box.left) * 400) / box.width;
      let j = 0;
      for (let i = 1; i < xy.length; i++) if (Math.abs(xy[i][0] - x) < Math.abs(xy[j][0] - x)) j = i;
      if (j !== curr) mark(j);
    };
    element.onpointermove = move;
    element.onpointerdown = (e) => {
      element.setPointerCapture?.(e.pointerId);
      element.focus({ preventScroll: true });
      move(e);
    };
    element.onpointerleave = () => {
      hover = false;
      if (!focus) mark(spec.index);
    };
    element.onfocus = () => (focus = true);
    element.mark = mark;
    element.onblur = () => {
      focus = false;
      mark(spec.index);
    };
    element.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      mark(
        e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : curr + (e.key === 'ArrowLeft' ? -1 : 1),
      );
    };
    element.refresh = (i) => {
      spec.index = i;
      if (!hover && !focus && curr !== i) mark(i);
    };
    mark(index);
  }
  if (id === 2 && !state.paused) element.refresh(Math.floor((now - start) / 100) % 120);
}
