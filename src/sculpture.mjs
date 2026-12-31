import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { vertex, fragment, control, animate, id } from './scene.mjs';
import { planets, position, DAY, sunlight } from './model.mjs';
import cells from '../data/blood.glb';
import earthMap from '../data/day.jpg';
import clouds from '../data/clouds.jpg';
import lights from '../data/night.jpg';
import lunarMap from '../data/moon.jpg';

const PI = Math.PI,
  tau = PI * 2,
  V = T.Vector3;
const sphere = new T.SphereGeometry(1, 72, 48);
const dot = new T.SphereGeometry(1, 12, 9);
const loader = new T.TextureLoader(),
  textures = new Map();
function texture(url) {
  if (textures.has(url)) return textures.get(url);
  const t = loader.load(url);
  t.anisotropy = 4;
  t.wrapS = T.RepeatWrapping;
  textures.set(url, t);
  return t;
}
function paint(color, metal = 0.24, rough = 0.31) {
  return new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
}
function add(g, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  g.add(object);
  return object;
}
function ball(g, rad, mat, x = 0, y = 0, z = 0) {
  const b = add(g, new T.Mesh(rad > 0.1 ? sphere : dot, mat), x, y, z);
  b.scale.setScalar(rad);
  return b;
}
function hoop(g, r, w, mat, a = 0, b = 0) {
  const o = add(g, new T.Mesh(new T.TorusGeometry(r, w, 8, 164), mat));
  o.rotation.set(a, b, 0);
  return o;
}
function rod(g, a, b, r, mat) {
  const u = new V(...a),
    v = new V(...b),
    d = v.clone().sub(u),
    mid = u.clone().lerp(v, 0.5);
  const o = add(g, new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 12), mat), ...mid.toArray());
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
  return o;
}
function seed(n = 3) {
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
function makeDust(g, n, color, spread = 2) {
  const a = [],
    random = seed();
  for (let i = 0; i < n; i++)
    a.push((random() - 0.5) * spread * 2, (random() - 0.5) * spread * 2, (random() - 0.5) * spread * 2);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(a, 3));
  const pts = add(
    g,
    new T.Points(geo, new T.PointsMaterial({ color, size: 0.012, transparent: true, opacity: 0.42 })),
  );
  return pts;
}
function globe(g, time, night = false) {
  const sun = sunlight(time),
    lon = (sun.lon * PI) / 180,
    lat = (sun.lat * PI) / 180;
  const v = new V(Math.cos(lon) * Math.cos(lat), Math.sin(lat), -Math.sin(lon) * Math.cos(lat));
  const mat = new T.ShaderMaterial({
    uniforms: {
      land: { value: texture(earthMap) },
      lights: { value: texture(lights) },
      vapor: { value: texture(clouds) },
      incoming: { value: v.clone() },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const o = ball(g, 1, mat);
  const edge = new T.ShaderMaterial({
    vertexShader: vertex,
    transparent: true,
    side: T.BackSide,
    depthWrite: false,
    fragmentShader: `varying vec3 normalV;void main(){float p=smoothstep(0.,.25,-normalize(normalV).z);gl_FragColor=vec4(.12,.5,1.,p*.78);}`,
  });
  ball(g, 1.037, edge);
  const q = new T.Quaternion();
  return (t) => {
    o.rotation.set(0.18, -PI / 2 - lon + (night ? 1.61 : 0.83) + t * 0.075, 0, 'XYZ');
    o.getWorldQuaternion(q);
    mat.uniforms.incoming.value.copy(v).applyQuaternion(q);
  };
}
function moon(g, f, r = 1, x = 0) {
  const a = (f.angle * PI) / 180,
    sgn = f.phase < 180 ? 1 : -1;
  const mat = new T.ShaderMaterial({
    uniforms: {
      mapMoon: { value: texture(lunarMap) },
      sun: { value: new V(sgn * Math.sin(a), 0.0, Math.cos(a)) },
    },
    vertexShader: vertex,
    fragmentShader: `uniform sampler2D mapMoon;uniform vec3 sun;varying vec2 vUv;varying vec3 normalV;
    void main(){
      float l=texture2D(mapMoon,vUv).r;vec3 n=normalize(normalV);
      vec2 pix=vec2(.00049,.00098);
      float e=texture2D(mapMoon,vUv+vec2(pix.x,0.)).r-l;
      float d=texture2D(mapMoon,vUv+vec2(0.,pix.y)).r-l;
      vec3 bump=normalize(n+vec3(-e,-d,0.)*.68);
      float k=max(0.,dot(sun,bump));
      float b=l*(.13+1.42*pow(k,.45));
      gl_FragColor=vec4(vec3(.028,.06,.103)+b*vec3(1.06,1.0,.935),1.);
    }`,
  });
  const o = ball(g, r, mat, x);
  o.rotation.y = -PI / 2;
  return o;
}
function blood(g) {
  let mixer;
  new GLTFLoader().parse(
    cells.buffer.slice(cells.byteOffset, cells.byteOffset + cells.byteLength),
    '',
    (obj) => {
      const m = new T.MeshPhysicalMaterial({
        color: 0xa8001d,
        roughness: 0.55,
        clearcoat: 0.13,
        clearcoatRoughness: 0.33,
        sheen: 0.28,
        sheenColor: 0xe65058,
      });
      obj.scene.traverse((o) => {
        if (o.isMesh) o.material = m;
      });
      obj.scene.scale.setScalar(0.77);
      g.add(obj.scene);
      mixer = new T.AnimationMixer(obj.scene);
      for (const a of obj.animations) mixer.clipAction(a).play();
    },
  );
  makeDust(g, 260, 0xda3854, 1.42);
  return (t, v) => {
    mixer?.setTime(t);
    g.rotation.z = 0.12 * Math.sin(t * 0.48);
    const a = (t * tau * v.bpm) / 60;
    g.position.z = 0.053 * Math.pow(Math.max(0, Math.sin(a)), 4);
  };
}
function helix(g) {
  const colors = [0x148794, 0x2a459c, 0xffaf5e, 0xae75cc, 0xe66863, 0x74bddd];
  const mats = colors.map((c) => paint(c, 0.19, 0.27));
  const silver = paint(0xe8fbff, 0.48, 0.24);
  const pts = [[], []];
  const point = (j, i) => {
    const a = (i * tau) / 10.5 + j * 2.72;
    return new V(Math.cos(a) * 0.395, i * 0.12, Math.sin(a) * 0.395);
  };
  const gems = colors.map((c, i) => new T.InstancedMesh(dot, mats[i], 200));
  const counts = gems.map(() => 0);
  const matrix = new T.Matrix4();
  function bead(k, p, r) {
    matrix.makeScale(r, r, r);
    matrix.setPosition(p);
    gems[k].setMatrixAt(counts[k]++, matrix);
  }
  for (let i = -12; i <= 12; i++) {
    const k = Math.abs((i * 5 + 13) % 4);
    for (let j = 0; j < 2; j++) {
      const p = point(j, i),
        other = point(1 - j, i);
      pts[j].push(p);
      bead(j, p, 0.069);
      for (let l = 1; l < 6; l++) {
        const pt = p.clone().lerp(other, l / 11);
        bead(2 + ((k + j * 2) % 4), pt, 0.038);
      }
      if (i < 12) for (let f = 1; f <= 3; f++) bead(j, point(j, i + f / 4), 0.04);
    }
  }
  for (let j = 0; j < 2; j++) {
    const path = new T.CatmullRomCurve3(pts[j]);
    add(g, new T.Mesh(new T.TubeGeometry(path, 240, 0.025, 10), silver));
  }
  gems.forEach((m, i) => {
    m.count = counts[i];
    g.add(m);
  });
  return (t) => {
    g.rotation.z = -0.58;
    g.rotation.y = t * 0.33;
  };
}
function planetary(g, all, f) {
  const sun = new T.MeshBasicMaterial({ color: 0xffc443 });
  const root = add(g, new T.Group());
  root.rotation.set(all ? 1.2 : 0.89, 0, -0.23);
  const radiance = ball(root, all ? 0.107 : 0.17, sun);
  const sunShader = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: `varying vec3 normalV;varying vec2 vUv;void main(){float u=fract(sin(dot(floor(vUv*700.),vec2(23.91,82.44)))*1234.13);float x=pow(abs(normalize(normalV).z),.75);gl_FragColor=vec4(1.,.48+.31*x+u*.12,.03+.36*x+u*.08,1.);}`,
  });
  radiance.material = sunShader;
  for (let i = 0; i < 7; i++) {
    const m = new T.MeshBasicMaterial({
      color: 0xffb429,
      transparent: true,
      opacity: 0.1 / (i + 1),
      depthWrite: false,
      side: T.BackSide,
    });
    ball(root, (all ? 0.107 : 0.17) * (1 + (i + 1) * 0.21), m);
  }
  let chosen = -1;
  const markers = [];
  for (const [i, p] of planets.entries()) {
    if (!all && i !== 2) continue;
    const r = all ? 0.23 + i * 0.144 : 1.03;
    const pathMat = new T.MeshBasicMaterial({ color: 0x6788af, transparent: true, opacity: 0.63 });
    const path = hoop(root, r, all ? 0.002 : 0.003, pathMat, PI / 2);
    const mesh = add(root, new T.Group());
    const size = all ? [0.026, 0.045, 0.05, 0.032, 0.087, 0.071, 0.058, 0.054][i] : 0.215;
    if (i === 2) {
      globe(mesh, f.start);
      mesh.scale.setScalar(size);
    } else {
      const planet = ball(
        mesh,
        size,
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: `
          varying vec2 vUv;varying vec3 normalV;uniform vec3 tint;uniform float giant;
          void main(){
            float band=sin(vUv.y*82.+sin(vUv.x*35.)*.31)+.57*cos(vUv.y*189.+sin(vUv.x*15.));
            float lit=dot(normalize(normalV),normalize(vec3(-.7,.48,.56)));
            vec3 rgb=pow(tint,vec3(.4545))*(.94+band*.12*giant);
            gl_FragColor=vec4(rgb*(.21+.92*sqrt(max(.0,lit)))+vec3(.008,.021,.046),1.);
          }`,
          uniforms: {
            tint: { value: new T.Color(p.color) },
            giant: { value: i === 4 || i === 5 ? 1 : 0.23 },
          },
        }),
      );
      if (i === 5) hoop(planet, 1.44, 0.155, paint(0xd5ab70), 1.05, 0.1);
    }
    markers.push({ i, r, mesh, path });
  }
  const angle = f.start;
  return (t, v) => {
    const epoch = all ? (v.present ? v.now : angle) : angle + (v.now - angle) * v.path;
    for (const { i, r, mesh, path } of markers) {
      const a = position(planets[i].name, epoch);
      mesh.position.set(a.x, a.z, -a.y).multiplyScalar(r / a.au);
      if (i === 2) {
        mesh.children[0].rotation.y = t * 0.23;
        mesh.children[0].material.uniforms.incoming.value
          .copy(mesh.position)
          .negate()
          .normalize()
          .applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));
      }
      if (chosen !== v.planet) {
        path.material.color.set(all && v.planet === i ? 0xd17c19 : 0x46648c);
        path.material.opacity = all && v.planet === i ? 1 : 0.52;
        if (all && i !== 2) mesh.scale.setScalar(v.planet === i ? 1.38 : 1);
        if (all && i === 2) mesh.scale.setScalar(v.planet === i ? 0.071 : 0.05);
      }
    }
    chosen = v.planet;
    g.rotation.y = 0.135 * Math.sin(t * 0.29);
  };
}
function neuron(g) {
  const mat = paint(0x8164c7, 0.38, 0.29),
    nucleus = paint(0xff9865),
    random = seed(35);
  const core = ball(g, 0.23, mat);
  core.scale.z *= 0.8;
  ball(g, 0.107, nucleus, -0.03, 0.02, 0.161);
  const pulse = paint(0xffbf5d);
  pulse.emissive.set(0xff7800);
  pulse.emissiveIntensity = 0.65;
  const light = [];
  const strands = [];
  function branch(start, dir, length, depth) {
    const vertices = [start.clone()];
    let last = start;
    for (let i = 0; i < 7; i++) {
      dir.add(new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.37)).normalize();
      last = last.clone().addScaledVector(dir, length / 7);
      vertices.push(last);
    }
    const curve = new T.CatmullRomCurve3(vertices);
    const tube = new T.TubeGeometry(curve, 15, 0.004 * depth ** 1.61, 6);
    strands.push(tube);
    if (depth >= 2 && random() < 0.65) light.push([ball(g, 0.018, pulse), curve, random()]);
    if (depth > 1)
      for (let k = 0; k < 2; k++) {
        branch(
          last,
          dir
            .clone()
            .add(new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.6))
            .normalize(),
          length * 0.68,
          depth - 1,
        );
      }
  }
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11;
    branch(new V(), new V(Math.cos(a), Math.sin(a), random() - 0.5).normalize(), 0.52, 4);
  }
  add(g, new T.Mesh(mergeGeometries(strands), mat));
  strands.forEach((s) => s.dispose());
  return (t) => {
    for (const [o, c, x] of light) o.position.copy(c.getPoint((x + t * 0.63) % 1));
    g.rotation.y = Math.sin(t * 0.35) * 0.55;
    g.rotation.z = t * 0.04;
  };
}
function webb(g) {
  const gold = paint(0xd79939, 0.91, 0.17),
    carbon = paint(0x1e2637, 0.46, 0.32),
    foil = paint(0xb8c3df, 0.8, 0.34);
  const mirror = add(g, new T.Group(), 0, 0.27, 0);
  const hex = new T.CylinderGeometry(0.197, 0.197, 0.062, 6);
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      if (Math.abs(a + b) > 2 || (!a && !b)) continue;
      const x = 0.354 * (a + b / 2),
        y = 0.305 * b;
      const m = add(mirror, new T.Mesh(hex, gold), x, y, 0.06 * (x * x + y * y));
      m.rotation.set(PI / 2 + y * 0.09, -x * 0.09, 0);
      m.rotation.order = 'YXZ';
      add(mirror, new T.Mesh(hex, carbon), x, y, -0.064).rotation.x = PI / 2;
    }
  for (const [x, y] of [
    [0, 0.77],
    [0.69, -0.31],
    [-0.69, -0.31],
  ])
    rod(mirror, [x, y, 0.03], [0, 0, 0.82], 0.018, carbon);
  ball(mirror, 0.076, carbon, 0, 0, 0.82);
  for (let j = 0; j < 5; j++) {
    const s = 1 - j * 0.024;
    const p = [
      [-1.24, -0.68, 0],
      [-0.35, -0.53, -0.83],
      [0.35, -0.53, -0.83],
      [1.24, -0.68, 0],
      [0.39, -0.57, 0.92],
      [-0.39, -0.57, 0.92],
    ];
    const pos = [];
    for (let i = 0; i < 6; i++) pos.push(0, -0.7, 0, ...p[i], ...p[(i + 1) % 6]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    foil.side = T.DoubleSide;
    add(g, new T.Mesh(geo, foil), 0, -0.044 * j, 0).scale.set(s, 1, s);
  }
  add(g, new T.Mesh(new T.BoxGeometry(0.64, 0.26, 0.46), carbon), 0, -0.89, -0.12);
  return (t) => g.rotation.set(0.21, 0.52 * Math.sin(0.43 * t) + 0.18, -0.21);
}
function weeks(g) {
  const count = 5200;
  const dots = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), paint(0xffffff, 0.22, 0.33), count);
  const matrix = new T.Matrix4(),
    rgb = new T.Color();
  let shown = -1;
  for (let i = 0; i < count; i++) {
    const angle = (i / 104) * tau;
    const h = (i / count) * 1.96 - 0.98;
    const r = 0.94 + 0.09 * Math.sin(h * 4);
    matrix.makeScale(0.019, 0.019, 0.019);
    matrix.setPosition(Math.cos(angle) * r, h, Math.sin(angle) * r);
    dots.setMatrixAt(i, matrix);
  }
  dots.instanceMatrix.needsUpdate = true;
  g.add(dots);
  return (t, d) => {
    if (d.weeks !== shown) {
      for (let i = 0; i < count; i++)
        dots.setColorAt(i, rgb.set(i < d.weeks ? 0x147963 : i === d.weeks ? 0xfe8d16 : 0xc0ded9));
      shown = d.weeks;
      dots.instanceColor.needsUpdate = true;
    }
    g.rotation.set(0.29, t * 0.146, -0.34, 'ZXY');
  };
}
function celestial(g, page) {
  const mat = paint(0xe1a147, 0.92, 0.19),
    ink = paint(0x173b62, 0.62, 0.21);
  const nest = add(g, new T.Group());
  hoop(nest, 1.06, 0.025, mat);
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60,
      r = i % 5 === 0 ? 0.86 : 0.94;
    rod(
      nest,
      [Math.sin(a) * r, Math.cos(a) * r, 0],
      [Math.sin(a) * 1.01, Math.cos(a) * 1.01, 0],
      i % 5 === 0 ? 0.011 : 0.004,
      ink,
    );
  }
  if (page === 10) {
    const hand = rod(nest, [0, -0.12, 0.07], [0, 0.84, 0.07], 0.014, mat);
    const second = add(nest, new T.Group());
    second.add(hand);
    const minutes = add(nest, new T.Group());
    minutes.add(rod(nest, [0, 0, 0.03], [0, 0.72, 0.03], 0.022, ink));
    const hours = add(nest, new T.Group());
    hours.add(rod(nest, [0, 0, 0.02], [0, 0.49, 0.02], 0.034, ink));
    ball(nest, 0.065, mat, 0, 0, 0.09);
    return (t, d) => {
      const s = d.now / 1000;
      second.rotation.z = (-s * tau) / 60;
      minutes.rotation.z = (-s * tau) / 3600;
      hours.rotation.z = (-s * tau) / 43200;
      g.rotation.y = Math.sin(t * 0.41) * 0.43;
    };
  }
  const r1 = hoop(nest, 0.94, 0.021, mat, 0, 1);
  const r2 = hoop(nest, 0.88, 0.022, mat, 1, 0);
  const r3 = hoop(nest, 0.62, 0.015, mat, 0.6, 0.8);
  const o = ball(nest, 0.35, ink);
  rod(nest, [0, -1.16, 0], [0, 1.16, 0], 0.015, mat);
  for (const k of [-1, 1]) ball(nest, 0.055, mat, 0, k * 1.16, 0);
  ball(r3, 0.09, mat, 0.62, 0, 0);
  return (t) => {
    r1.rotation.y = t * 0.32;
    r2.rotation.x = t * 0.51;
    r3.rotation.y = -t * 0.4;
    g.rotation.set(0.35, Math.sin(t * 0.27) * 0.81, -0.47);
  };
}
function future(g) {
  const rand = seed(56),
    leaves = [],
    wood = paint(0x785231, 0.14, 0.5),
    leaf = paint(0x3b9567, 0.13, 0.4);
  const twigs = [];
  function sprout(a, dir, h, depth) {
    const b = a.clone().addScaledVector(dir, h);
    const m = rod(g, a.toArray(), b.toArray(), 0.003 * depth ** 1.58, wood);
    m.updateMatrix();
    twigs.push(m.geometry.applyMatrix4(m.matrix));
    g.remove(m);
    if (depth === 1) {
      for (let i = 0; i < 5; i++)
        leaves.push([
          b.clone().addScaledVector(new V(rand() - 0.5, rand() - 0.5, rand() - 0.5), 0.22),
          rand(),
        ]);
      return;
    }
    for (let j = 0; j < (depth === 6 ? 4 : 3); j++) {
      const angle = j * 2.1 + rand() * 1.25;
      const v = dir
        .clone()
        .multiplyScalar(0.7)
        .add(new V(Math.cos(angle), 0.05 + rand() * 0.62, Math.sin(angle)))
        .normalize();
      sprout(b, v, h * 0.72, depth - 1);
    }
  }
  sprout(new V(0, -1.07, 0), new V(0, 1, 0), 0.63, 6);
  add(g, new T.Mesh(mergeGeometries(twigs), wood));
  twigs.forEach((t) => t.dispose());
  const m = new T.InstancedMesh(dot, leaf, leaves.length),
    col = new T.Color(),
    matrix = new T.Matrix4();
  leaves.forEach(([b, r], i) => {
    matrix
      .makeRotationFromEuler(new T.Euler(r * 15, r * 4, r * 8))
      .scale(new V(0.043, 0.075, 0.015))
      .setPosition(b);
    m.setMatrixAt(i, matrix);
    m.setColorAt(i, col.setHSL(0.21 + r * 0.19, 0.55, 0.31 + r * 0.39));
  });
  g.add(m);
  return (t, d) => {
    g.rotation.y = t * 0.18;
    g.scale.setScalar(0.75 + Math.sqrt(d.future / 50) * 0.31);
    m.rotation.z = 0.009 * Math.sin(t * 1.6);
  };
}
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function gallery(motion) {
  let renderer,
    pmrem,
    env,
    stage,
    model,
    run,
    active = 0,
    lastSize = '',
    time = 0,
    frame,
    pausedAt = null;
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 40);
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xfff9ef, 0xc5d5ff, 1.32));
  add(scene, new T.DirectionalLight(0xffefe4, 2), -3, 4, 3);
  add(scene, new T.DirectionalLight(0xadcfff, 1.8), 2.2, 1, -2);
  const root = add(scene, new T.Group());
  const canvas = document.createElement('canvas');
  const s = { pitch: 0, yaw: 0, zoom: 1, min: 0.58, max: 2.15 };
  control(canvas, s, () => {});
  function clear() {
    if (!model) return;
    const geometries = new Set(),
      materials = new Set();
    model.traverse((o) => {
      if (o.geometry && o.geometry !== sphere && o.geometry !== dot) geometries.add(o.geometry);
      if (o.material) materials.add(o.material);
      if (o.isInstancedMesh) o.dispose();
    });
    root.remove(model);
    geometries.forEach((o) => o.dispose());
    materials.forEach((o) => o.dispose());
    run = null;
    model = null;
  }
  function draw(dt) {
    if (!active || !stage.clientWidth || !renderer) return;
    const w = stage.clientWidth,
      h = stage.clientHeight,
      key = w + 'x' + h;
    if (lastSize !== key) {
      lastSize = key;
      renderer.setPixelRatio(Math.min(1.72, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (motion()) time += dt;
    camera.position.z = Math.max(4.38, 4.56 / camera.aspect) / s.zoom;
    root.rotation.set(s.pitch, s.yaw, 0, 'XYZ');
    run?.(time, frame);
    renderer.render(scene, camera);
  }
  return function renderPage(i, data) {
    frame = data;
    if (i === active && stage?.dataset.key === data.key) return;
    active = i;
    clear();
    canvas.remove();
    if (!i) return;
    stage = id('exhibit-' + i);
    stage.dataset.key = data.key;
    stage.onkeydown = (e) => {
      if (e.key.startsWith('Arrow') || ['-', '+', '='].includes(e.key)) {
        e.preventDefault();
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: e.key }));
      }
    };
    if (!renderer) {
      try {
        renderer = new T.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        });
        pmrem = new T.PMREMGenerator(renderer);
        const envRoom = new RoomEnvironment();
        env = pmrem.fromScene(envRoom, 0.045);
        scene.environment = env.texture;
        envRoom.dispose();
        pmrem.dispose();
        scene.environmentIntensity = 0.53;
        animate(canvas, draw);
      } catch (e) {
        stage.classList.add('no-gl');
        stage.setAttribute('aria-label', 'Illustration only. 3D is unavailable on this device.');
        stage.querySelector('.figure-note').textContent = 'Sample illustration · 3D unavailable';
        return;
      }
    }
    canvas.setAttribute('aria-hidden', 'true');
    stage.prepend(canvas);
    s.pitch = s.yaw = 0;
    s.zoom = 1;
    time = 0;
    model = add(root, new T.Group());
    if (i === 1 || i === 7) run = globe(model, i === 1 ? data.start : data.now, i === 7);
    if (i === 2) run = blood(model);
    if (i === 3) {
      model.scale.setScalar(0.796);
      run = helix(model);
    }
    if (i === 4 || i === 5) run = planetary(model, i === 5, data);
    if (i === 6) {
      model.scale.setScalar(0.84);
      run = neuron(model);
    }
    if (i === 8) {
      moon(model, data.sky);
      run = (t) => {
        model.rotation.y = 0.08 * Math.sin(t * 0.4);
      };
    }
    if (i === 9) run = webb(model);
    if (i === 10 || i === 14) run = celestial(model, i);
    if (i === 11) {
      model.scale.setScalar(0.82);
      run = weeks(model);
    }
    if (i === 12) run = future(model);
    if (i === 13) {
      moon(model, data.sky, 0.63, -0.57).position.y = 0.27;
      const m = moon(model, data.second || data.sky, 0.5, 0.61);
      m.position.y = -0.33;
      run = (t) => (model.rotation.z = 0.085 * Math.sin(t * 0.51));
    }
    draw(0);
  };
}
