import { control, animate, id, reduced, clamp } from './scene.mjs';
import { DAY, planets, position } from './model.mjs';
const PI = Math.PI;

function viewport(key, s, draw, update) {
  const el = id(key),
    canvas = document.createElement('canvas');
  el.append(canvas);
  const c = canvas.getContext('2d');
  let stale = true,
    w,
    h;
  const redraw = () => {
    stale = true;
    wake();
  };
  const zoom = control(el, s, () => {
    s.running = false;
    update?.();
    redraw();
  });
  new ResizeObserver(redraw).observe(el);
  const wake = animate(
    el,
    (dt) => {
      if (!stale && !s.running) return;
      stale = false;
      if (w !== el.clientWidth || h !== el.clientHeight) {
        w = el.clientWidth;
        h = el.clientHeight;
        const dpr = Math.min(devicePixelRatio, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      c.clearRect(0, 0, w, h);
      c.save();
      c.translate(w / 2, h / 2);
      const a = Math.cos(s.yaw),
        b = Math.sin(s.yaw),
        p = Math.cos(s.pitch),
        q = Math.sin(s.pitch);
      // Orthogonal camera transform from world space to canvas space.
      const project = (x, y, z) => {
        const depth = z * a - x * b;
        return { x: x * a + z * b, y: y * p - depth * q, z: y * q + depth * p };
      };
      for (let i = 0; i < 270; i++) {
        c.fillStyle = 'rgba(133,165,219,' + (0.08 + (i % 5) / 16) + ')';
        c.fillRect(Math.sin(i * 346) * w * 0.52, Math.cos(i * 3773) * h * 0.53, 1.2, 1.2);
      }
      draw(c, project, w, h, dt);
      c.restore();
    },
    () => s.running,
  );
  return { redraw, zoom };
}

function bead(c, v, r, color) {
  const gradient = c.createRadialGradient(v.x - r * 0.34, v.y - r * 0.34, 0, v.x, v.y, r);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.32, color);
  gradient.addColorStop(1, '#091225');
  c.fillStyle = gradient;
  c.beginPath();
  c.arc(v.x, v.y, r, 0, PI * 2);
  c.fill();
}
function line(c, a, b, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
}
export function helix(icon) {
  const s = { yaw: 0.4, pitch: 0, zoom: 1, running: !reduced };
  const toggle = () => {
    id('spin').replaceChildren(icon(s.running ? 'Pause' : 'Play'));
    id('spin').setAttribute('aria-label', s.running ? 'Pause helix' : 'Rotate helix');
  };
  const dna = viewport(
    'dna',
    s,
    (c, toView, w, h, dt) => {
      const scale = Math.min(w, h) * 0.132 * s.zoom;
      const segments = [];
      if (s.running) s.yaw += dt * 0.34;
      // Two strands with 10.5 base pairs per turn, drawn from back to front.
      function point(i, side, r = 1) {
        const theta = (i * 2 * PI) / 10.5 + side * PI,
          x = r * Math.sin(theta),
          z = r * Math.cos(theta),
          y = i * 0.34;
        const v = toView(x * scale, y * scale, z * scale);
        return { x: 0.819 * v.x - 0.574 * v.y, y: 0.574 * v.x + 0.819 * v.y, z: v.z };
      }
      for (let i = -18; i <= 18; i++) {
        for (let side = 0; side < 2; side++) {
          const color = side ? '#3471dc' : '#23c6b0';
          const a = point(i, side),
            b = point(i, side, 0);
          segments.push({
            z: a.z,
            paint: () => {
              c.shadowColor = color;
              c.shadowBlur = scale * 0.21;
              bead(c, a, scale * 0.116, color);
              c.shadowBlur = 0;
            },
          });
          const bar = (i + side) % 2 === 0 ? '#fba695' : '#b095ff';
          segments.push({
            z: a.z * 0.5 - 0.01,
            paint: () => {
              line(c, a, b, scale * 0.08, bar + '9c');
              for (let j = 1; j <= 5; j++) bead(c, point(i, side, j / 6), scale * 0.063, bar);
            },
          });
          if (i === 18) continue;
          for (let j = 0; j < 6; j++) {
            const l = point(i + j / 6, side),
              r = point(i + (j + 1) / 6, side);
            segments.push({
              z: (l.z + r.z) / 2 - 1,
              paint: () => {
                line(c, l, r, scale * 0.104, color + 'ad');
                line(c, l, r, scale * 0.034, '#d2ffffbb');
              },
            });
          }
        }
      }
      for (const part of segments.sort((a, b) => a.z - b.z)) {
        c.globalAlpha = clamp(0.71 + (part.z / scale) * 0.36, 0.25, 1);
        part.paint();
      }
    },
    toggle,
  );
  toggle();
  id('spin').onclick = () => {
    s.running = !s.running;
    toggle();
    dna.redraw();
  };
}

export function orrery(select) {
  const s = { yaw: -0.8, pitch: 1.03, zoom: 1, min: 0.6, max: 36 };
  let current = Date.now(),
    chosen = 2,
    linear = false,
    paths,
    epoch,
    points = [];
  const world = (v, k, project, r) => {
    const radius = linear ? v.au / 31.3 : (0.21 + k * 0.107) * Math.pow(v.au / planets[k].axis, 0.55);
    const factor = (radius * r) / v.au;
    return project(v.x * factor, -v.z * factor, v.y * factor);
  };
  function rebuild() {
    epoch = current;
    paths = planets.map((planet, i) =>
      Array.from({ length: 161 }, (_, n) =>
        position(planet.name, epoch + planet.period * DAY * (n / 160 - 0.5)),
      ),
    );
  }
  const { redraw, zoom } = viewport('orrery', s, (c, toView, w, h) => {
    if (!paths || Math.abs(epoch - current) > 365 * DAY) rebuild();
    const r = Math.min(w * 0.466, h * 0.518) * s.zoom;
    paths.forEach((path, i) => {
      c.beginPath();
      for (const v of path) {
        const p = world(v, i, toView, r);
        c.lineTo(p.x, p.y);
      }
      c.closePath();
      c.strokeStyle = i === chosen ? planets[i].color + 'ad' : '#325d9a72';
      c.lineWidth = i === chosen ? 1.35 : 0.8;
      c.stroke();
    });
    const size = linear ? 6 : Math.min(15, w * 0.022);
    points = planets.map((planet, i) => ({ ...world(position(planet.name, current), i, toView, r), i }));
    const objects = [...points, { x: 0, y: 0, z: 0, i: -1 }].sort((a, b) => a.z - b.z);
    for (const p of objects) {
      if (p.i === -1) {
        const gradient = c.createRadialGradient(0, 0, 0, 0, 0, size * 4);
        gradient.addColorStop(0, '#ffffd6');
        gradient.addColorStop(0.2, '#ffbb4f');
        gradient.addColorStop(0.31, '#ff962251');
        gradient.addColorStop(1, '#ff9d0000');
        c.fillStyle = gradient;
        c.fillRect(-size * 4, -size * 4, 8 * size, 8 * size);
        continue;
      }
      const k = p.i,
        color = planets[k].color;
      const radius = [3, 5, 6, 4, 10, 8, 6, 6][k] * (w < 480 ? 0.73 : 1);
      if (k === 5) {
        c.beginPath();
        c.strokeStyle = '#ffeeab';
        c.lineWidth = 1.4;
        c.ellipse(p.x, p.y, radius * 1.7, radius * 0.54, -0.45, 0, PI * 2);
        c.stroke();
      }
      c.shadowColor = color;
      c.shadowBlur = 9;
      bead(c, p, radius, color);
      c.shadowBlur = 0;
    }
    const p = points[chosen];
    c.strokeStyle = planets[chosen].color;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(p.x, p.y, 14, 0, PI * 2);
    c.stroke();
    c.fillStyle = '#122546';
    c.textAlign = 'center';
    c.font = '500 12px Inter';
    c.fillText(planets[chosen].name, p.x, p.y - 21);
  });
  s.pick = (e) => {
    const b = id('orrery').getBoundingClientRect();
    const d = (p) =>
      Math.hypot(p.x + b.left + b.width / 2 - e.clientX, p.y + b.top + b.height / 2 - e.clientY);
    const closest = points.slice().sort((p, q) => d(p) - d(q))[0];
    if (closest && d(closest) < 19) select(closest.i);
  };
  id('scale').onclick = () => {
    linear = !linear;
    s.zoom = 1;
    id('scale').textContent = linear ? 'Compress distances' : 'Use true distances';
    id('solar-note').textContent =
      (linear ? 'Linear distances' : 'Distances compressed') + ' · Sizes illustrative';
    redraw();
  };
  id('less').onclick = () => zoom(1 / 1.5);
  id('more').onclick = () => zoom(1.5);
  id('home').onclick = () => {
    s.zoom = 1;
    s.yaw = -0.8;
    s.pitch = 1.03;
    redraw();
  };
  return (t, k) => {
    if (k !== chosen) {
      s.zoom = 1;
      chosen = k;
    }
    if (Math.abs(t - current) > 60000 || !paths || k !== s.selected) {
      current = t;
      s.selected = k;
      redraw();
    }
  };
}
