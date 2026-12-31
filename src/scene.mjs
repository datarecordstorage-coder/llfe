import * as T from 'three';
import { sunlight } from './model.mjs';
import day from '../data/day.jpg';
import night from '../data/night.jpg';
import moonMap from '../data/moon.jpg';
import clouds from '../data/clouds.jpg';

const PI = Math.PI,
  rad = PI / 180;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
export const id = (s) => document.getElementById(s);

// One vsync per visible frame. Paused views sleep until input, resize or a resource finishes loading.
export function animate(el, draw, running = () => true) {
  let visible = false,
    last = 0,
    frame = 0;
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(run);
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function run(t) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    draw(Math.max(0, Math.min(0.05, dt)));
    if (running()) wake();
    else last = 0;
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else stop();
  }).observe(el);
  new ResizeObserver(wake).observe(el);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : wake()));
  el.addEventListener('webglcontextrestored', wake, true);
  return wake;
}

// Reduce fill rate only for sustained frame loss. Brief input stalls must not trigger a resize.
export function resolution(max) {
  let scale = 1,
    frames = 0,
    missed = 0,
    good = 0;
  return (w, h, dt = 0) => {
    if (dt > 0) {
      frames++;
      if (dt > 0.023) missed++;
      if (frames >= 45) {
        if (missed >= 7) {
          scale = Math.max(0.65, scale - 0.15);
          good = 0;
        } else if (!missed && ++good >= 8) {
          scale = Math.min(1, scale + 0.05);
          good = 0;
        } else if (missed) good = 0;
        frames = missed = 0;
      }
    }
    return Math.max(0.7, Math.min(max(), Math.sqrt(1250000 / Math.max(1, w * h))) * scale);
  };
}

export function control(el, s, changed, allowZoom = true) {
  let pointers = new Map(),
    pinch = 0,
    origin,
    travel = 0;
  const separation = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  function rotate(dx, dy) {
    s.yaw += dx;
    s.pitch = clamp(s.pitch + dy, -1.52, 1.52);
    changed();
  }
  function zoom(k) {
    s.zoom = clamp(s.zoom * k, s.min || 0.65, s.max || 2.5);
    changed();
  }
  el.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, e);
    el.setPointerCapture(e.pointerId);
    origin = e;
    travel = 0;
    if (pointers.size === 2) pinch = separation();
  });
  el.addEventListener('pointermove', (e) => {
    const a = pointers.get(e.pointerId);
    if (!a) return;
    pointers.set(e.pointerId, e);
    travel += Math.hypot(a.clientX - e.clientX, a.clientY - e.clientY);
    if (pointers.size === 2 && allowZoom) {
      const d = separation();
      if (pinch > 0) zoom(d / pinch);
      pinch = d;
    } else if (pointers.size === 1)
      rotate(((e.clientX - a.clientX) * 0.006) / s.zoom, ((e.clientY - a.clientY) * 0.006) / s.zoom);
  });
  el.addEventListener('pointerup', (e) => {
    if (travel < 5 && origin?.pointerId === e.pointerId && pointers.size === 1) s.pick?.(e);
    pointers.delete(e.pointerId);
  });
  el.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId));
  el.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') rotate(-0.14, 0);
    else if (e.key === 'ArrowRight') rotate(0.14, 0);
    else if (e.key === 'ArrowUp') rotate(0, -0.12);
    else if (e.key === 'ArrowDown') rotate(0, 0.12);
    else if (allowZoom && ['=', '+', '-'].includes(e.key)) zoom(e.key === '-' ? 1 / 1.15 : 1.15);
    else return;
    e.preventDefault();
  });
  return zoom;
}

export function stars() {
  const c = id('stars'),
    ctx = c.getContext('2d');
  new ResizeObserver(() => {
    const w = (c.width = c.clientWidth * 1.5),
      h = (c.height = c.clientHeight * 1.5);
    let seed = 64;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < (w * h) / 2800; i++) {
      const x = w * rand(),
        y = h * rand(),
        size = 0.24 + Math.pow(rand(), 5) * 1.16;
      const intensity = (0.065 + 0.36 * rand()) * (x < 0.41 * w && w > 1100 ? 0.45 : 1);
      ctx.fillStyle = 'rgba(74,121,193,' + intensity + ')';
      ctx.beginPath();
      ctx.arc(x, y, size, 0, 2 * PI);
      ctx.fill();
      if (size > 1.34 && x > w * 0.42) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 8);
        glow.addColorStop(0, 'rgba(57,112,203,' + intensity * 0.52 + ')');
        glow.addColorStop(1, 'rgba(80,156,249,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 8, y - 8, 16, 16);
        if (intensity > 0.3) {
          ctx.fillStyle = 'rgba(255,255,255,.92)';
          ctx.beginPath();
          for (let t = 0; t < 8; t++) {
            const a = (t * PI) / 4,
              r = t % 2 ? 1.8 : 7;
            ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
          }
          ctx.fill();
        }
      }
    }
  }).observe(c);
}

export const vertex = `
varying vec2 vUv;
varying vec3 normalV;
void main(){
 vUv=uv;
 normalV=normalize(normalMatrix*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const fragment = `
uniform sampler2D land,lights,vapor;
uniform vec3 incoming;
varying vec2 vUv;
varying vec3 normalV;
void main(){
 vec3 n=normalize(normalV);
 vec3 sun=normalize(incoming);
 float light=dot(n,sun);
 float day=smoothstep(-.20,.28,light);
 vec3 albedo=texture2D(land,vUv).rgb;
 float ocean=smoothstep(.02,.14,albedo.b-albedo.g);
 vec3 ground=mix(albedo*vec3(.76,.92,.96),albedo*vec3(.47,.82,.82)+vec3(.008,.089,.195),ocean);
 float c=texture2D(vapor,vUv).r;
 float cloud=smoothstep(.025,.87,c);
 float shade=texture2D(vapor,vUv+vec2(.0016,.0012)).r;
 ground*=1.-.33*shade*(1.-cloud);
 vec3 diffuse=mix(ground,vec3(.97,.984,1.),cloud*.99);
 vec3 dayCol=(diffuse*(.36+.72*sqrt(max(.0,light)))+vec3(.012,.047,.094))*day;
 float shine=max(0.,dot(reflect(-sun,n),vec3(0.,0.,1.)));
 float spec=.42*pow(shine,19.)+.62*pow(shine,126.);
 dayCol+=vec3(.46,.67,.89)*spec*ocean*day*(1.-cloud);
 vec3 nightTex=texture2D(lights,vUv).rgb;
 float urban=pow(max(0.,nightTex.r-nightTex.b*.52-.035),.77);
 vec3 nightCol=vec3(.012,.05,.117)+nightTex.b*vec3(.018,.046,.105)+diffuse*vec3(.11,.21,.32);
 nightCol+=vec3(2.4,1.48,.63)*urban*(1.-cloud*.55);
 float edge=1.-max(0.,n.z);
 vec3 glow=vec3(.16,.46,.81)*pow(edge,2.9)*(.12+day*.84);
 glow+=vec3(.53,.9,1.)*pow(edge,10.)*(.08+day*.88);
 vec3 result=dayCol+nightCol*(1.-day)+glow;
 gl_FragColor=vec4(result,1.);
}`;
function halo(scene) {
  const p = new T.Mesh(
    new T.PlaneGeometry(3.6, 3.6),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      vertexShader: vertex,
      fragmentShader: `varying vec2 vUv;
    void main(){
      vec2 v=(vUv-.5)*3.6;
      float h=length(v)-1.;
      float d=clamp(dot(normalize(v),vec2(-.85,.52))+.27,.065,1.);
      vec3 c=vec3(.05,.3,.7)*(.51*exp(-h*21.)+.22*exp(-h*4.8)) + vec3(.58,.83,1.)*exp(-h*86.);
      gl_FragColor=vec4(c*d,clamp(c.b*d,0.,1.));
    }`,
    }),
  );
  p.position.z = -1.2;
  scene.add(p);
}
function flare(color, radius) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, c0] of [
    [0, 'white'],
    [0.065, 'white'],
    [0.145, color],
    [0.22, color + '60'],
    [0.52, color + '20'],
    [1, color + '00'],
  ])
    grad.addColorStop(i, c0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      blending: T.NormalBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(radius);
  return sprite;
}
function orbit(parent, r, theta, tilt, dashed) {
  function point(a) {
    const x = Math.cos(a) * r,
      y = Math.sin(a) * tilt * r;
    return new T.Vector3(
      x * Math.cos(theta) - y * Math.sin(theta),
      x * Math.sin(theta) + y * Math.cos(theta),
      -r * Math.sin(a) * Math.sqrt(1 - tilt * tilt),
    );
  }
  const path = Array.from({ length: 385 }, (_, i) => point((i * PI) / 192));
  const material = dashed
    ? new T.LineDashedMaterial({ dashSize: 0.009, gapSize: 0.018, color: 0x355596, opacity: 0.59 })
    : new T.LineBasicMaterial({ color: 0xb38538, opacity: 0.84 });
  material.transparent = true;
  material.depthWrite = false;
  const line = new T.Line(new T.BufferGeometry().setFromPoints(path), material);
  line.computeLineDistances();
  parent.add(line);
  return point;
}

function worldRenderer(el, wake) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  el.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2, 2, 1.45, -1.45, 0.1, 30);
  camera.position.set(0, 0, 6);
  const load = new T.TextureLoader();
  let dirty = true;
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    dirty = true;
    wake();
  });
  const uniform = (url) => {
    const value = load.load(url, () => {
      dirty = true;
      wake();
    });
    value.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    value.wrapS = T.RepeatWrapping;
    return { value };
  };
  const material = new T.ShaderMaterial({
    uniforms: {
      incoming: { value: new T.Vector3() },
      land: uniform(day),
      lights: uniform(night),
      vapor: uniform(clouds),
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const earth = new T.Mesh(new T.SphereGeometry(1, 144, 96), material);
  const decor = new T.Group();
  scene.add(earth, decor);
  halo(scene);
  const m = new T.Mesh(
    new T.SphereGeometry(0.107, 48, 32),
    new T.ShaderMaterial({
      uniforms: { surface: uniform(moonMap) },
      vertexShader: vertex,
      fragmentShader: `varying vec2 vUv;varying vec3 normalV;uniform sampler2D surface;
      void main(){float beam=dot(normalize(normalV),normalize(vec3(-.88,.52,.48)));
      float a=texture2D(surface,vUv).r*(.45+1.01*sqrt(max(.0,beam)));
      gl_FragColor=vec4(vec3(.96,.99,1.06)*a,1.);}`,
    }),
  );
  m.position.set(1.09, 0.85, 0.5);
  m.rotation.y = -PI * 0.5;
  decor.add(m);
  const path = orbit(decor, 1.56, 0.36, 0.245, false),
    secondary = orbit(decor, 1.35, -0.58, 0.43, true);
  const node = flare('#ffad33', 0.29),
    node2 = flare('#347bff', 0.23),
    node3 = flare('#2161e0', 0.17);
  decor.add(node, node2, node3);
  const pin = flare('#ff9b3b', 0.34);
  scene.add(pin);
  const ring = new T.Mesh(
    new T.RingGeometry(0.047, 0.052, 36),
    new T.MeshBasicMaterial({ color: 0xffb660, transparent: true, opacity: 0.9, side: T.DoubleSide }),
  );
  scene.add(ring);
  let lastSize = '',
    lastPose = '';
  return (s, w, h) => {
    const key = [w, h, devicePixelRatio, s.zoom, s.expanded, !!s.event].join('-');
    const pose = [key, s.pitch, s.yaw, s.clock, s.solar?.lon, s.solar?.lat, !!s.solar].join();
    if (!dirty && lastPose === pose) return;
    dirty = false;
    lastPose = pose;
    if (lastSize !== key) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
      renderer.setSize(w, h, false);
      const half = Math.max(s.expanded || s.event ? 1.41 : 1.34, ((w < 600 ? 1.45 : 1.72) * h) / w) / s.zoom;
      const offset = (s.expanded || s.event ? 0.045 : 0.07) * half;
      camera.left = (-half * w) / h;
      camera.right = -camera.left;
      camera.top = half - offset;
      camera.bottom = -half - offset;
      camera.updateProjectionMatrix();
      lastSize = key;
    }
    earth.rotation.set(s.pitch, s.yaw, 0, 'XYZ');
    const sun = material.uniforms.incoming.value;
    if (s.solar) {
      const a = s.solar.lon * rad,
        b = s.solar.lat * rad;
      sun
        .set(Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b))
        .applyQuaternion(earth.quaternion);
    } else sun.set(-0.8, 0.48, 0.46);
    decor.visible = !s.event && !s.solar;
    pin.visible = ring.visible = !!s.event;
    if (s.event) {
      const a = s.event.lon * rad,
        b = s.event.lat * rad;
      pin.position
        .set(Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b))
        .multiplyScalar(1.012)
        .applyQuaternion(earth.quaternion);
      ring.position.copy(pin.position);
      ring.lookAt(pin.position.clone().multiplyScalar(2));
    }
    node.position.copy(path(3.87 + s.clock * 0.042));
    node2.position.copy(path(5.59 + s.clock * 0.042));
    node3.position.copy(secondary(3.65 + s.clock * 0.025));
    renderer.render(scene, camera);
  };
}

// A software-projected, draggable sphere for browsers without WebGL2.
function fallback(el, notify, wake) {
  id('sunlight').hidden = true;
  notify('Using the lightweight Earth view on this browser.');
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  el.append(canvas);
  let pixels;
  const img = new Image();
  img.onload = () => {
    const tmp = document.createElement('canvas');
    tmp.width = 1024;
    tmp.height = 512;
    const g = tmp.getContext('2d');
    g.drawImage(img, 0, 0, 1024, 512);
    pixels = g.getImageData(0, 0, 1024, 512).data;
    wake();
  };
  img.src = day;
  let last = '';
  return (s, w, h) => {
    const key = [s.yaw.toFixed(2), s.pitch.toFixed(2), s.zoom, w, h, s.event?.lat].join();
    if (!pixels || last === key) return;
    last = key;
    canvas.width = Math.min(w, 700);
    canvas.height = Math.round((h * canvas.width) / w);
    w = canvas.width;
    h = canvas.height;
    const r = Math.min(w / 3.45, h / 2.65) * s.zoom;
    const out = ctx.createImageData(w, h),
      sn = Math.sin(s.pitch),
      cs = Math.cos(s.pitch);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = (i - w / 2) / r,
          y = (0.47 * h - j) / r,
          z2 = 1 - x * x - y * y;
        if (z2 < 0) continue;
        const z = Math.sqrt(z2),
          yy = y * cs + z * sn,
          zz = z * cs - y * sn;
        const a = -Math.atan2(zz, x) - s.yaw;
        const u = (((a / PI / 2 + 0.5) % 1) + 1) % 1;
        const q =
            4 * (Math.floor(u * 1024) + 1024 * clamp(Math.floor(512 * (0.5 - Math.asin(yy) / PI)), 0, 511)),
          k = (i + w * j) * 4;
        const light = 0.25 + 0.9 * Math.max(0, y * 0.42 - x * 0.72 + z * 0.42);
        for (let c = 0; c < 3; c++) out.data[k + c] = pixels[q + c] * light + [9, 66, 160][c] * (1 - z) ** 2;
        out.data[k + 3] = 255;
      }
    ctx.putImageData(out, 0, 0);
    if (s.event) {
      const a = s.event.lon * rad + s.yaw,
        b = s.event.lat * rad;
      const y = Math.sin(b),
        z = -Math.sin(a) * Math.cos(b);
      if (y * sn + z * cs > 0) {
        ctx.fillStyle = '#ff903d';
        ctx.beginPath();
        ctx.arc(w / 2 + r * Math.cos(a) * Math.cos(b), h * 0.47 - r * (y * cs - z * sn), 6, 0, 2 * PI);
        ctx.fill();
      }
    }
  };
}

export function globe(notify, icon) {
  const el = id('globe'),
    stage = id('stage');
  const s = {
    zoom: 1,
    yaw: -PI / 2 - 67 * rad,
    pitch: 24 * rad,
    running: !reduced,
    clock: 0,
    expanded: false,
  };
  let render,
    old,
    wake = () => {},
    asOf = Date.now();
  function initRenderer() {
    try {
      render = worldRenderer(el, wake);
    } catch {
      render = fallback(el, notify, wake);
    }
  }
  const motion = () => {
    wake();
    const name = s.running ? 'Pause rotation' : 'Play rotation';
    id('pause').replaceChildren(icon(s.running ? 'Pause' : 'Play'));
    id('pause').title = name;
    id('pause').setAttribute('aria-label', name);
  };
  const zoom = control(el, s, () => {
    wake();
    if (s.running) {
      s.running = false;
      motion();
    }
  });
  id('pause').onclick = () => {
    s.running = !s.running;
    motion();
  };
  id('out').onclick = () => zoom(1 / 1.18);
  id('in').onclick = () => zoom(1.18);
  function expand(on) {
    s.expanded = on;
    stage.classList.toggle('big', on);
    document.body.classList.toggle('max', on);
    id('return').hidden = !on;
    id('expand').hidden = on;
    for (const node of document.querySelectorAll('header,.intro,main>.wrap:last-child')) node.inert = on;
    (on ? id('return') : id('expand')).focus({ preventScroll: true });
  }
  id('expand').onclick = () => expand(true);
  id('return').onclick = () => expand(false);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && s.expanded) expand(false);
  });
  function setSun(ms, active) {
    wake();
    asOf = ms;
    id('sun-label').hidden = !active;
    id('sunlight').setAttribute('aria-pressed', String(active));
    s.solar = active ? sunlight(ms) : null;
    if (active)
      id('sun-label').textContent =
        'Sunlight · ' + new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
  id('sunlight').onclick = () => {
    setSun(asOf, !s.solar);
    if (s.solar) {
      s.running = false;
      motion();
    }
  };
  motion();
  wake = animate(
    el,
    (dt) => {
      if (s.running) {
        s.yaw += dt * 0.009;
        s.clock += dt;
      }
      if (el.clientWidth && el.clientHeight) {
        if (!render) initRenderer();
        render(s, el.clientWidth, el.clientHeight);
      }
    },
    () => s.running,
  );
  return {
    date(ms) {
      if (!s.solar) {
        asOf = ms;
        return;
      }
      if (Math.abs(ms - asOf) > 5000) setSun(ms, true);
    },
    open() {
      old = { ...s };
      setSun(asOf, false);
      id('atlas').append(stage);
      s.zoom = 1;
      s.running = false;
      motion();
    },
    locate(e) {
      s.event = e;
      s.running = false;
      s.yaw = -PI / 2 - e.lon * rad;
      s.pitch = e.lat * rad;
      motion();
    },
    close() {
      document.querySelector('.hero').append(stage);
      Object.assign(s, old, { event: null });
      setSun(asOf, !!old.solar);
      motion();
    },
  };
}
