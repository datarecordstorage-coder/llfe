import * as T from 'three';
import { axons, backbone, strandPoint as point, unpack } from './fibers.mjs';
export const fibers = {};
import { cellMembrane, goldMirror, shield } from './materials.mjs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import atlas from '../data/light.png';
import { vertex, fragment, control, animate, resolution, id } from './scene.mjs';
import { planets, position, DAY, sunlight } from './model.mjs';
import cells from '../data/blood.glb';
import earthMap from '../data/day.jpg';
import clouds from '../data/clouds.jpg';
import lights from '../data/night.jpg';
import lunarMap from '../data/moon.jpg';
import reliefMap from '../data/lunar-topo.jpg';
import mercury from '../data/2k_mercury.jpg';
import venus from '../data/2k_venus_atmosphere.jpg';
import mars from '../data/2k_mars.jpg';
import jupiter from '../data/2k_jupiter.jpg';
import saturn from '../data/2k_saturn.jpg';
import uranus from '../data/2k_uranus.jpg';
import neptune from '../data/2k_neptune.jpg';
import solarMap from '../data/2k_sun.jpg';
const planetMaps = [mercury, venus, earthMap, mars, jupiter, saturn, uranus, neptune];

const PI = Math.PI,
  tau = PI * 2,
  V = T.Vector3;
const sphere = new T.SphereGeometry(1, 72, 48);
const dot = new T.SphereGeometry(1, 12, 9);
const loader = new T.ImageLoader(),
  textures = new Map();
let texturesChanged = () => {};
const uploads = [];
const smallMaps = new Map();
function nextUpload() {
  // Let the compositor finish its turn before staging another image.
  requestAnimationFrame(() => {
    if (window.requestIdleCallback) requestIdleCallback(uploadNext, { timeout: 110 });
    else setTimeout(uploadNext, 0);
  });
}
function queueUpload(fn) {
  uploads.push(fn);
  if (uploads.length === 1) nextUpload();
}
function uploadNext() {
  const job = uploads.shift();
  job?.();
  if (uploads.length) nextUpload();
}
function texture(url, preview = false) {
  const bank = preview ? smallMaps : textures;
  if (bank.has(url)) return bank.get(url);
  const t = new T.Texture();
  // Decode off the main thread. Keep the high-resolution source for the large dashboard globe.
  const load = async () => {
    if (typeof createImageBitmap !== 'function') throw Error('Use image decoder');
    const response = await fetch(url);
    if (!response.ok) throw Error('Texture unavailable');
    const blob = await response.blob();
    const width = preview ? 256 : url === solarMap ? 768 : url === lights ? 2048 : 0;
    const size = width ? { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' } : {};
    const bitmap = await createImageBitmap(blob, {
      imageOrientation: 'flipY',
      colorSpaceConversion: 'none',
      ...size,
    });
    t.flipY = false;
    t.image = bitmap;
  };
  const done = () => {
    queueUpload(() => {
      t.needsUpdate = true;
      texturesChanged(t);
    });
  };
  load().then(done, () =>
    loader.load(
      url,
      (image) => {
        t.image = image;
        done();
      },
      undefined,
      () => {
        t.userData.failed = true;
        texturesChanged();
      },
    ),
  );
  t.anisotropy = 4;
  t.wrapS = T.RepeatWrapping;
  bank.set(url, t);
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
  const v = new V();
  let lon;
  // Birth date changes the light direction, not the geometry or GPU programs.
  g.userData.relight = (instant) => {
    const sun = sunlight(instant),
      lat = (sun.lat * PI) / 180;
    lon = (sun.lon * PI) / 180;
    v.set(Math.cos(lon) * Math.cos(lat), Math.sin(lat), -Math.sin(lon) * Math.cos(lat));
  };
  g.userData.relight(time);
  const mat = new T.ShaderMaterial({
    uniforms: {
      land: { value: texture(earthMap) },
      lights: { value: texture(lights) },
      vapor: { value: texture(clouds) },
      incoming: { value: v.clone() },
      drift: { value: 0 },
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
    mat.uniforms.drift.value = (t * 0.00087) % 1;
  };
}
function moon(g, f, r = 1, x = 0) {
  const a = (f.angle * PI) / 180,
    sgn = f.phase < 180 ? 1 : -1;
  const mat = new T.ShaderMaterial({
    uniforms: {
      mapMoon: { value: texture(lunarMap) },
      elevation: { value: texture(reliefMap) },
      sun: { value: new V(sgn * Math.sin(a), 0.0, Math.cos(a)) },
    },
    vertexShader: vertex,
    fragmentShader: `uniform sampler2D mapMoon,elevation;uniform vec3 sun;
    varying vec2 vUv;varying vec3 normalV;
    void main(){
      vec3 color=texture2D(mapMoon,vUv).rgb;
      vec3 n=normalize(normalV);
      // A surface gradient in view space keeps the relief fixed on the Moon when dragged.
      vec3 a=dFdx(n),b=dFdy(n);
      vec3 u=cross(b,n),v=cross(n,a);
      float det=dot(a,u);
      float height=texture2D(elevation,vUv).r;
      vec3 grad=(u*dFdx(height)+v*dFdy(height))*sign(det)/max(.0000001,abs(det));
      vec3 bn=normalize(n-.022*grad);
      float mu=max(0.,dot(sun,bn));
      float visible=smoothstep(-.045,.04,dot(n,sun));
      float earthshine=.071+.068*max(0.,-sun.z);
      float light=visible*pow(mu,.46)*1.42;
      vec3 shade=vec3(.019,.036,.069)+earthshine*color*vec3(.68,.87,1.1);
      gl_FragColor=vec4(shade+color*light*vec3(1.06,1.,.935),1.);
    }`,
  });
  const o = ball(g, r, mat, x);
  o.rotation.y = -PI / 2;
  return o;
}
function blood(g) {
  let mixer;
  const ready = new Promise((resolve) =>
    new GLTFLoader().parse(
      cells.buffer.slice(cells.byteOffset, cells.byteOffset + cells.byteLength),
      '',
      (obj) => {
        const m = cellMembrane();
        obj.scene.traverse((o) => {
          if (o.isMesh) o.material = m;
        });
        obj.scene.scale.setScalar(0.79);
        g.add(obj.scene);
        mixer = new T.AnimationMixer(obj.scene);
        for (const a of obj.animations) mixer.clipAction(a).play();
        resolve();
      },
      resolve,
    ),
  );
  g.userData.ready = ready;
  const particles = makeDust(g, 260, 0xda3854, 1.42);
  particles.material.size = 0.021;
  particles.material.opacity = 0.38;
  return (t, v) => {
    mixer?.setTime(t);
    particles.rotation.set(t * 0.07, -t * 0.14, t * 0.023);
    g.rotation.z = 0.12 * Math.sin(t * 0.48);
    const a = (t * tau * v.bpm) / 60;
    g.position.z = 0.053 * Math.pow(Math.max(0, Math.sin(a)), 4);
  };
}
function helix(g) {
  const colors = [0x148794, 0x2a459c, 0xffaf5e, 0xae75cc, 0xe66863, 0x74bddd];
  const mats = colors.map((c) => paint(c, 0.19, 0.27));
  const silver = paint(0xe8fbff, 0.48, 0.24);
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
      bead(j, p, 0.069);
      for (let l = 1; l < 6; l++) {
        const pt = p.clone().lerp(other, l / 11);
        bead(2 + ((k + j * 2) % 4), pt, 0.038);
      }
      if (i < 12) for (let f = 1; f <= 3; f++) bead(j, point(j, i + f / 4), 0.04);
    }
  }
  for (let j = 0; j < 2; j++) {
    add(g, new T.Mesh(unpack(fibers.dna?.[j] || backbone(j)), silver));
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
    uniforms: { surface: { value: texture(solarMap) } },
    fragmentShader: `varying vec3 normalV;varying vec2 vUv;uniform sampler2D surface;
    void main(){
      float edge=pow(max(0.,normalize(normalV).z),.43);
      vec3 raw=texture2D(surface,vUv).rgb;
      float lum=dot(raw,vec3(.45,.4,.15));
      vec3 hot=mix(vec3(1.,.36,.045),vec3(1.,.97,.73),smoothstep(.14,.94,lum));
      gl_FragColor=vec4(hot*(.72+.42*edge)+vec3(.09,.014,.0),1.);
    }`,
  });
  radiance.material = sunShader;
  radiance.geometry = sphere;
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
    const width = all ? 0.0025 : 0.003;
    pathMat.side = T.DoubleSide;
    pathMat.forceSinglePass = true;
    const path = add(root, new T.Mesh(new T.RingGeometry(r - width, r + width, 160), pathMat));
    path.rotation.x = PI / 2;
    const mesh = add(root, new T.Group());
    const size = all ? [0.032, 0.047, 0.05, 0.039, 0.092, 0.074, 0.061, 0.056][i] : 0.215;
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
          varying vec2 vUv;varying vec3 normalV;uniform vec3 tint,lightDir;uniform sampler2D surface;uniform float mapped;
          void main(){
            vec3 n=normalize(normalV);
            float mu=dot(n,normalize(lightDir));
            vec3 albedo=mix(pow(tint,vec3(.4545)),texture2D(surface,vUv).rgb,mapped);
            float rim=pow(1.-max(0.,n.z),3.2);
            vec3 col=albedo*(.18+.91*pow(max(.0,mu),.52)) + vec3(.024,.038,.065);
            gl_FragColor=vec4(col+rim*vec3(.14,.18,.23)*(.46+max(0.,mu)),1.);
          }`,
          uniforms: {
            surface: { value: null },
            mapped: { value: 0 },
            lightDir: { value: new V(0, 0, 1) },
            tint: { value: new T.Color(p.color) },
          },
        }),
      );
      planet.geometry = sphere;
      if (i === 5) {
        // Radial variation across the rings, the Cassini Division and the globe's shadow.
        const disk = new T.Mesh(
          new T.RingGeometry(1.17, 2.28, 144),
          new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: T.DoubleSide,
            forceSinglePass: true,
            uniforms: { lightDir: planet.material.uniforms.lightDir },
            vertexShader: `varying vec3 radial;
            void main(){radial=normalize(normalMatrix*position)*length(position);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader: `varying vec3 radial;uniform vec3 lightDir;
            void main(){
              float d=length(radial),w=max(.003,fwidth(d));
              vec3 s=normalize(lightDir);
              float eclipse=smoothstep(0.,.15,-dot(s,radial))*(1.-smoothstep(.96,1.03,length(cross(s,radial))));
              float band=sin(d*173.)*.085+cos(d*64.)*.09+sin(d*317.)*.055;
              float density=.5+.34*smoothstep(1.49,1.59,d)-.21*smoothstep(1.91,2.02,d);
              float division=1.-.9*(1.-smoothstep(.021,.022+w,abs(d-1.99)));
              vec3 col=mix(vec3(.63,.52,.41),vec3(.99,.91,.74),density+band);
              col*=1.-.75*eclipse;
              float alpha=clamp((density+band*.8)*division,0.,1.);
              gl_FragColor=vec4(col,alpha);
            }`,
          }),
        );
        planet.add(disk);
        disk.rotation.x = PI / 2;
      }
    }
    const portrait = all ? mesh.clone() : null;
    if (portrait) {
      portrait.visible = false;
      g.add(portrait);
    }
    markers.push({ i, r, mesh, path, portrait });
  }
  if (all) g.userData.planets = markers;
  const angle = f.start,
    rotation = new T.Quaternion();
  const incident = new V();
  let lastEpoch,
    closeup = -1,
    entered = 0;
  return (t, v) => {
    radiance.rotation.y = t * 0.037;
    const focus = all && v.inspect ? v.planet : -1;
    const picked = all ? markers[v.planet].mesh.children[0] : null;
    if (picked && v.planet !== 2) {
      const source = planetMaps[v.planet];
      const surface = picked.material.uniforms.surface;
      const map = textures.get(source);
      if (map?.image) surface.value = map;
      else if (focus >= 0) {
        const full = texture(source);
        if (!surface.value) surface.value = full;
      } else if (!surface.value) surface.value = texture(source, true);
    }
    for (const m of markers) {
      if (m.i === 2) continue;
      const u = m.mesh.children[0].material.uniforms;
      u.mapped.value = u.surface.value?.image ? 1 : 0;
    }
    if (closeup !== focus) {
      entered = t;
      closeup = focus;
      root.visible = focus < 0;
      for (const m of markers) if (m.portrait) m.portrait.visible = m.i === focus;
    }
    if (focus >= 0) {
      const portrait = markers[focus].portrait;
      const obj = portrait.children[0],
        earth = focus === 2;
      const travel = v.still ? 1 : 1 - Math.exp(-5.6 * (t - entered));
      const r = (focus === 5 ? 0.48 : 0.99) * (0.83 + 0.17 * travel);
      g.rotation.y = 0;
      portrait.scale.setScalar(r / (earth ? 1 : obj.scale.x));
      portrait.rotation.set(
        earth ? 0.22 : focus === 5 ? 0.37 : 0.09,
        -0.19 * (1 - travel),
        [0.001, 0.046, 0.41, 0.44, 0.055, 0.466, 1.43, 0.49][focus] * 0.67,
      );
      obj.rotation.set(0, -PI / 2 + t * 0.092 + (1 - travel) * 0.28, 0);
      if (earth) portrait.children[1].rotation.copy(obj.rotation);
      const u = obj.material.uniforms;
      (earth ? u.incoming : u.lightDir).value.set(-0.72, 0.28, 0.62).normalize();
      return;
    }
    const epoch = all ? (v.present ? v.now : angle) : angle + (v.now - angle) * v.path;
    g.rotation.y = 0.135 * Math.sin(t * 0.29);
    root.getWorldQuaternion(rotation);
    for (const { i, r, mesh, path } of markers) {
      if (lastEpoch !== epoch) {
        const a = position(planets[i].name, epoch);
        mesh.position.set(a.x, a.z, -a.y).multiplyScalar(r / a.au);
      }
      if (i === 2) {
        mesh.children[0].rotation.y = t * 0.23;
        mesh.children[0].material.uniforms.incoming.value
          .copy(mesh.position)
          .negate()
          .normalize()
          .applyQuaternion(rotation);
      } else {
        const body = mesh.children[0];
        body.rotation.set([0.001, 0.046, 0, 0.44, 0.055, 0.466, 1.43, 0.49][i], t * 0.07, 0);
        body.material.uniforms.lightDir.value.copy(
          incident.copy(mesh.position).negate().normalize().applyQuaternion(rotation),
        );
      }
      if (chosen !== v.planet) {
        path.material.color.set(all && v.planet === i ? 0xd17c19 : 0x46648c);
        path.material.opacity = all && v.planet === i ? 1 : 0.52;
        if (all && i !== 2) mesh.scale.setScalar(v.planet === i ? 1.38 : 1);
        if (all && i === 2) mesh.scale.setScalar(v.planet === i ? 0.071 : 0.05);
      }
    }
    chosen = v.planet;
    lastEpoch = epoch;
  };
}
function neuron(g) {
  const mat = paint(0x8164c7, 0.38, 0.29),
    nucleus = paint(0xff9865);
  const core = ball(g, 0.23, mat);
  core.scale.z *= 0.8;
  ball(g, 0.107, nucleus, -0.03, 0.02, 0.161);
  const pulse = paint(0xffbf5d);
  pulse.emissive.set(0xff7800);
  pulse.emissiveIntensity = 0.65;
  const source = fibers.axons || axons();
  const light = source.light.map(([vertices, x]) => [
    ball(g, 0.018, pulse),
    new T.CatmullRomCurve3(vertices.map((p) => new V(...p))),
    x,
  ]);
  add(g, new T.Mesh(unpack(source.geometry), mat));
  return (t) => {
    for (const [o, c, x] of light) o.position.copy(c.getPoint((x + t * 0.63) % 1));
    g.rotation.y = Math.sin(t * 0.35) * 0.55;
    g.rotation.z = t * 0.04;
  };
}
function webb(g) {
  const gold = goldMirror(),
    carbon = paint(0x192032, 0.55, 0.3),
    foil = shield();
  const mirror = add(g, new T.Group(), 0, 0.27, 0);
  const hex = new T.CylinderGeometry(0.199, 0.199, 0.062, 6);
  const sockets = new T.InstancedMesh(hex, carbon, 18);
  const holder = new T.Object3D();
  let k = 0;
  mirror.add(sockets);
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      if (Math.abs(a + b) > 2 || (!a && !b)) continue;
      const x = 0.354 * (a + b / 2),
        y = 0.305 * b;
      const m = add(mirror, new T.Mesh(hex, gold), x, y, 0.06 * (x * x + y * y));
      m.rotation.set(PI / 2 + y * 0.09, -x * 0.09, 0);
      m.rotation.order = 'YXZ';
      holder.rotation.copy(m.rotation);
      holder.position.copy(m.position);
      holder.position.z -= 0.065;
      holder.scale.set(1.025, 1.33, 1.025);
      holder.updateMatrix();
      sockets.setMatrixAt(k++, holder.matrix);
    }
  for (const [x, y] of [
    [0, 0.77],
    [0.69, -0.31],
    [-0.69, -0.31],
  ])
    rod(mirror, [x, y, 0.03], [0, 0, 0.82], 0.018, carbon);
  const secondary = add(
    mirror,
    new T.Mesh(new T.CylinderGeometry(0.074, 0.102, 0.15, 18), carbon),
    0,
    0,
    0.84,
  );
  secondary.rotation.x = PI / 2;
  add(mirror, new T.Mesh(new T.ConeGeometry(0.098, 0.32, 12), carbon), 0, 0, 0.13).rotation.x = PI / 2;
  const girder = paint(0x343443, 0.55, 0.3);
  for (const side of [-1, 1]) {
    rod(g, [side * 0.16, -0.69, 0], [side * 0.33, -0.07, -0.13], 0.028, girder);
    rod(g, [side * 0.13, -0.69, 0.06], [side * 1.23, -0.68, 0], 0.011, girder);
  }
  const box = new T.BoxGeometry();
  const panel = add(g, new T.Mesh(box, girder), 0, -0.93, -0.23);
  panel.scale.set(0.66, 0.24, 0.44);
  const seam = paint(0xddb355, 0.71, 0.33);
  for (let i = 0; i < 6; i++) {
    const tile = add(g, new T.Mesh(box, i % 2 ? seam : carbon), -0.26 + i * 0.103, -0.93, 0.012);
    tile.scale.set(0.094, 0.145, 0.054);
  }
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
    add(g, new T.Mesh(geo, foil), 0, -0.058 * j, 0).scale.set(s, 1, s);
  }
  return (t) => g.rotation.set(0.09 + 0.095 * Math.sin(t * 0.32), 0.47 * Math.sin(0.38 * t) + 0.26, -0.17);
}
function weeks(g) {
  const count = 5200;
  const dots = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), paint(0xffffff, 0.22, 0.33), count);
  const matrix = new T.Matrix4(),
    rgb = new T.Color();
  let shown = -1,
    marker = -1;
  const amber = paint(0xf9a322, 0.62, 0.24);
  amber.emissive.set(0x873100);
  const pointer = ball(g, 0.052, amber);
  const light = ball(
    g,
    0.085,
    new T.MeshBasicMaterial({ color: 0xffac30, opacity: 0.26, transparent: true, depthWrite: false }),
  );
  for (let i = 0; i < count; i++) {
    const angle = (i / 104) * tau;
    const h = (i / count) * 1.96 - 0.98;
    const r = 0.94 + 0.09 * Math.sin(h * 4);
    matrix.makeScale(0.019, 0.019, 0.019);
    matrix.setPosition(Math.cos(angle) * r, h, Math.sin(angle) * r);
    dots.setMatrixAt(i, matrix);
  }
  dots.instanceMatrix.needsUpdate = true;
  // Compile with the instance color attribute present, even before the first date arrives.
  dots.setColorAt(0, rgb);
  g.add(dots);
  return (t, d) => {
    if (d.weeks !== shown) {
      for (let i = 0; i < count; i++)
        dots.setColorAt(i, rgb.set(i < d.weeks ? 0x147963 : i === d.weeks ? 0xfe8d16 : 0xc0ded9));
      shown = d.weeks;
      dots.instanceColor.needsUpdate = true;
    }
    const selected = Math.min(count - 1, d.weekIndex ?? d.weeks, d.weeks);
    if (selected !== marker) {
      marker = selected;
      dots.getMatrixAt(selected, matrix);
      pointer.position.setFromMatrixPosition(matrix);
      light.position.copy(pointer.position);
    }
    light.scale.setScalar(0.084 + 0.01 * Math.sin(t * 3));
    g.rotation.set(0.23, (marker / 104) * tau - PI / 2 + Math.sin(t * 0.26) * 0.48, -0.34, 'ZXY');
  };
}
function celestial(g, page) {
  const mat = paint(0xe1a147, 0.92, 0.19),
    ink = paint(0x173b62, 0.62, 0.21);
  const nest = add(g, new T.Group());
  hoop(nest, 1.06, 0.025, mat);
  const index = new T.InstancedMesh(new T.BoxGeometry(), ink, 60);
  const matrix = new T.Object3D();
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60;
    const major = i % 5 === 0;
    matrix.scale.set(major ? 0.024 : 0.008, major ? 0.13 : 0.055, 0.018);
    matrix.position.set(Math.sin(a) * (major ? 0.932 : 0.97), Math.cos(a) * (major ? 0.932 : 0.97), 0);
    matrix.rotation.z = -a;
    matrix.updateMatrix();
    index.setMatrixAt(i, matrix.matrix);
  }
  nest.add(index);
  if (page === 10) {
    const body = add(nest, new T.Mesh(new T.CylinderGeometry(1.072, 1.046, 0.138, 100), mat), 0, 0, -0.099);
    body.rotation.x = PI / 2;
    const dial = add(
      nest,
      new T.Mesh(
        new T.CircleGeometry(1.04, 96),
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: `varying vec2 vUv;
      void main(){
        vec2 p=vUv*2.-1.;
        float r=length(p);
        float angle=atan(p.y,p.x);
        float brushed=(.5+.5*cos(355.*r))*.014;
        float shine=pow(abs(cos(angle-1.1)),3.)*.062;
        float line=1.-smoothstep(.001,.006,abs(r-.795));
        vec3 c=vec3(.932,.914,.862)+brushed+shine-vec3(.30,.26,.22)*(line*.7+smoothstep(.92,1.,r)*.72);
        c+=smoothstep(.787,.807,r)*.038;
        gl_FragColor=vec4(c,1.);
      }`,
        }),
      ),
      0,
      0,
      -0.022,
    );
    dial.renderOrder = -1;
    hoop(nest, 0.817, 0.006, mat);
    hoop(nest, 1.022, 0.011, ink);
    const pin = ball(nest, 0.022, ink, 0, 0, 0.149);
    pin.scale.z = 0.014;
    const hand = rod(nest, [0, -0.12, 0.07], [0, 0.84, 0.07], 0.014, mat);
    const second = add(nest, new T.Group());
    second.add(hand);
    const minutes = add(nest, new T.Group());
    minutes.add(rod(nest, [0, 0, 0.03], [0, 0.72, 0.03], 0.022, ink));
    const hours = add(nest, new T.Group());
    hours.add(rod(nest, [0, 0, 0.02], [0, 0.49, 0.02], 0.034, ink));
    ball(nest, 0.065, mat, 0, 0, 0.09);
    return (t, d) => {
      const s = ((d.wallClock || d.now) % 43200000) / 1000;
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
  // One trunk, four limbs, then four levels of three-way branching.
  const twigs = new T.InstancedMesh(
    new T.CylinderGeometry(0.83, 1, 1, 10),
    wood,
    1 + 4 * (1 + 3 + 9 + 27 + 81),
  );
  const branch = new T.Object3D(),
    up = new V(0, 1, 0);
  let next = 0;
  function sprout(a, dir, h, depth) {
    const b = a.clone().addScaledVector(dir, h);
    const r = 0.003 * depth ** 1.58;
    branch.position.copy(a).lerp(b, 0.5);
    branch.quaternion.setFromUnitVectors(up, dir);
    branch.scale.set(r, h, r);
    branch.updateMatrix();
    twigs.setMatrixAt(next++, branch.matrix);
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
  twigs.count = next;
  g.add(twigs);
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

function buildModel(i, data) {
  const model = new T.Group();
  let run;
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
    const body = moon(model, data.sky);
    let last;
    run = (t, v) => {
      const phase = v.lunarView || v.sky;
      if (last !== phase) {
        const a = (phase.angle * PI) / 180;
        body.material.uniforms.sun.value.set((phase.phase < 180 ? 1 : -1) * Math.sin(a), 0, Math.cos(a));
        body.scale.setScalar(Math.min(1.07, 384400 / phase.km));
        last = phase;
      }
      model.rotation.y = 0.059 * Math.sin(t * 0.32);
      model.rotation.x = 0.032 * Math.sin(t * 0.19);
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
  return { model, run };
}

// A single live WebGL canvas follows the reader. Neighboring chapters keep GPU-copied
// frames of their own models so a swipe can show two different scenes at once.
export function gallery(motion) {
  const pushes = [0, 0.18, 0.23, 0.08, 0.12, 0.1, 0.19, 0.13, 0.16, 0.21, 0.1, 0.16, 0.09, 0.12, 0.13],
    turns = [0, 0.28, -0.32, 0.38, -0.21, 0.19, -0.32, -0.21, 0, -0.55, 0.24, 0.41, -0.37, 0, 0.25];
  const canvas = document.createElement('canvas');
  canvas.dataset.live = 'true';
  canvas.setAttribute('aria-hidden', 'true');
  const s = { pitch: 0, yaw: 0, zoom: 1, min: 0.58, max: 2.15 };
  const quality = resolution(() => Math.min(devicePixelRatio, 1.72));
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 40);
  const scene = new T.Scene(),
    cache = new Map();
  scene.add(new T.HemisphereLight(0xfff9ef, 0xc5d5ff, 1.32));
  add(scene, new T.DirectionalLight(0xffefe4, 2), -3, 4, 3);
  add(scene, new T.DirectionalLight(0xadcfff, 1.8), 2.2, 1, -2);
  const root = add(scene, new T.Group());
  let renderer,
    failed = false,
    current = null,
    frame,
    wake = () => {},
    size = '',
    density = 0,
    generation = 0;
  const redraw = (texture) => {
    if (texture?.isTexture) renderer.initTexture(texture);
    generation++;
    if (current) wake();
    renderPage.onready?.();
  };
  texturesChanged = redraw;
  const zoom = control(canvas, s, () => wake());
  // Resize notifications arrive after layout. During a page turn, avoid forcing
  // a new layout just to size a canvas that has moved to a different parent.
  const boxes = new WeakMap();
  const sizeWatcher = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      boxes.set(target, { w: Math.round(contentRect.width), h: Math.round(contentRect.height) });
      if (target === current?.stage) wake();
    }
  });
  const dimensions = (stage) => boxes.get(stage) || { w: stage.clientWidth, h: stage.clientHeight };
  const point = new V();
  function screenPosition(marker) {
    const p = marker.mesh.getWorldPosition(point).project(camera);
    const { w, h } = dimensions(current.stage);
    return [(p.x + 1) * 0.5 * w, (1 - p.y) * 0.5 * h];
  }
  s.pick = (e) => {
    if (!current?.model.userData.planets || frame?.inspect) return;
    const box = canvas.getBoundingClientRect();
    let best = -1,
      limit = Math.max(23, box.width * 0.038);
    for (const marker of current.model.userData.planets) {
      const [x, y] = screenPosition(marker),
        d = Math.hypot(e.clientX - box.left - x, e.clientY - box.top - y);
      if (d < limit) {
        best = marker.i;
        limit = d;
      }
    }
    if (best >= 0) renderPage.onplanet?.(best);
  };
  function init() {
    if (renderer || failed) return;
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      failed = true;
      return;
    }
    for (const stage of document.querySelectorAll('.visual[id^="exhibit-"]')) sizeWatcher.observe(stage);
    new T.ImageLoader().load(atlas, (image) => {
      const width = image.width / 6,
        levels = [];
      let y = 0;
      for (let n = width; n >= 4; n >>= 1) {
        const faces = [];
        for (let side = 0; side < 6; side++) {
          const face = document.createElement('canvas');
          face.width = face.height = n;
          face
            .getContext('2d')
            .drawImage(
              image,
              side * Math.max(8, n),
              n === 4 ? y - 8 : y,
              Math.max(8, n),
              Math.max(8, n),
              0,
              0,
              n,
              n,
            );
          faces.push(face);
        }
        levels.push({ image: faces, width, height: width });
        y += n;
      }
      const env = new T.CubeTexture(levels[0].image);
      env.mipmaps = levels.slice(1);
      env.generateMipmaps = false;
      env.isPMREMTexture = true;
      env.needsUpdate = true;
      scene.environment = env;
      scene.environmentIntensity = 0.53 * 8;
      redraw();
    });
    wake = animate(canvas, draw, () => !!current && motion());
  }
  function release(entry) {
    entry.preview?.remove();
    entry.model.removeFromParent();
    cache.delete(entry.i);
    // Driver cleanup can block the next camera move. Release detached meshes
    // after the page turn and before the next group of previews accumulates.
    const dispose = () => {
      const resources = new Set();
      entry.model.traverse((o) => {
        if (o.geometry && o.geometry !== sphere && o.geometry !== dot) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
        if (o.isInstancedMesh) resources.add(o);
      });
      for (const r of resources) r.dispose();
    };
    if (window.requestIdleCallback) requestIdleCallback(dispose, { timeout: 550 });
    else setTimeout(dispose, 60);
  }
  function get(i, data) {
    const key = i === 13 ? data.key : data.start;
    let entry = cache.get(i);
    if (entry?.key === key) return entry;
    if (i === 1 && entry) {
      entry.model.userData.relight(data.start);
      entry.key = key;
      entry.time = 0;
      entry.settled = false;
      entry.pose = { pitch: 0, yaw: 0, zoom: 1 };
      entry.version = -1;
      return entry;
    }
    if (entry) release(entry);
    const stage = id('exhibit-' + i);
    stage.onkeydown = (e) => {
      if (e.key.startsWith('Arrow') || ['-', '+', '='].includes(e.key)) {
        e.preventDefault();
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: e.key }));
      }
    };
    entry = { ...buildModel(i, data), i, key, stage, time: 0, pose: { pitch: 0, yaw: 0, zoom: 1 } };
    cache.set(i, entry);
    entry.model.userData.ready?.then(() => {
      if (current === entry) wake();
    });
    return entry;
  }
  function paint(entry, data, aspect, pose) {
    const { model, run, time } = entry;
    if (root.children[0] !== model) {
      root.clear();
      root.add(model);
    }
    // Move through genuine perspective on entry, preserving the user's final view.
    if (entry === current && !motion() && time === 0) entry.settled = true;
    const moving = !entry.settled && motion() && !data.inspect;
    const ease = moving ? Math.pow(Math.max(0, 1 - time / 1.42), 3) : 0;
    const push = pushes[entry.i],
      turn = turns[entry.i];
    const z = (Math.max(4.38, 4.56 / aspect) * (1 + (entry.i % 2 ? 1 : -0.58) * push * ease)) / pose.zoom;
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    camera.position.z = z;
    root.rotation.set(pose.pitch + ease * turn * 0.25, pose.yaw + ease * turn, 0, 'XYZ');
    run?.(time, data);
    renderer.render(scene, camera);
  }
  // Adjacent stages have slightly different heights. Use their CSS aspect for
  // projection, keeping the same backing store until resolution changes materially.
  function fit(w, h, dt) {
    const q = quality(w, h, dt);
    const key = w + 'x' + h + '@' + q;
    if (size === key) return;
    const x = canvas.width / (w * q),
      y = canvas.height / (h * q);
    if (q !== density || x < 0.94 || y < 0.94 || x > 1.32 || y > 1.32) {
      renderer.setDrawingBufferSize(w, h, q);
      density = q;
    }
    size = key;
  }
  function draw(dt) {
    if (!current || !renderer) return;
    const { w, h } = dimensions(current.stage);
    if (!w || !h) return;
    fit(w, h, dt);
    if (motion()) current.time += dt;
    if (current.i === 10 && motion()) frame.wallClock = Date.now();
    paint(current, frame, w / h, s);
    if (current.capture) {
      current.capture = false;
      copyFrame(current, w / h);
      current.copiedAt = performance.now();
    }
    if (current.i === 5 && !frame.inspect) {
      const marker = current.model.userData.planets[frame.planet];
      const [x, y] = screenPosition(marker);
      const tag = id('planet-tag');
      tag.style.transform =
        'translate3d(' +
        Math.max(44, Math.min(w - 44, x)) +
        'px,' +
        Math.max(20, y - Math.min(w, h) * 0.072) +
        'px,0) translate(-50%,-100%)';
    }
  }
  function freeze(entry, data) {
    const { stage, pose } = entry;
    const { w, h } = dimensions(stage);
    if (!w || !h) return;
    const aspect = w / h;
    if (!current) fit(w, h, 0);
    if (!entry.copiedAt || performance.now() - entry.copiedAt > 180 || entry.version !== generation) {
      paint(entry, data, aspect, pose);
      copyFrame(entry, aspect);
    }
    entry.copiedAt = 0;
    entry.capture = false;
    stage.prepend(entry.preview);
  }
  function copyFrame(entry, aspect) {
    const pic = (entry.preview ??= document.createElement('canvas'));
    pic.className = 'held-frame';
    pic.setAttribute('aria-hidden', 'true');
    const width = Math.min(960, canvas.width),
      height = Math.min(960, Math.round(width / aspect));
    if (pic.width !== width) pic.width = width;
    if (pic.height !== height) pic.height = height;
    const target = pic.getContext('2d');
    target.globalCompositeOperation = 'copy';
    target.drawImage(canvas, 0, 0, pic.width, pic.height);
    entry.version = generation;
  }
  function renderPage(i, data) {
    if (i) init();
    if (failed && i) {
      const stage = id('exhibit-' + i);
      stage.classList.add('no-gl');
      stage.setAttribute('aria-label', 'Sample illustration. 3D is unavailable on this device.');
      const note = stage.querySelector('.figure-note');
      note.textContent = 'Sample illustration · 3D unavailable';
      note.removeAttribute('aria-label');
      note.disabled = true;
      return;
    }
    const controls = [
      data.path,
      data.planet,
      data.present,
      data.future,
      data.weeks,
      data.weekIndex,
      data.bpm,
      data.lunarIndex,
      data.inspect,
    ].join('|');
    if (current && i === current.i && current.key === (i === 13 ? data.key : data.start)) {
      frame = data;
      if (current.controls !== controls) {
        current.controls = controls;
        wake();
      }
      return;
    }
    if (current) {
      current.pose = { yaw: s.yaw, pitch: s.pitch, zoom: s.zoom };
      if (Math.abs(i - current.i) === 1 && (current.i === 13 ? frame.key : frame.start) === current.key)
        freeze(current, frame);
    }
    frame = data;
    current = null;
    for (const entry of [...cache.values()]) {
      if (entry.i === 1 && i === 1) continue;
      if (Math.abs(entry.i - i) > 2 || entry.key !== (entry.i === 13 ? data.key : data.start)) release(entry);
    }
    if (!i) {
      canvas.remove();
      return;
    }
    current = get(i, data);
    current.controls = controls;
    current.preview?.remove();
    Object.assign(s, current.pose);
    current.stage.prepend(canvas);
    draw(0);
    wake();
  }
  renderPage.preview = async (i, data) => {
    if (failed || i === current?.i || !i) return;
    init();
    if (failed) return;
    const entry = get(i, data);
    if (entry.preview?.isConnected && entry.version === generation) return;
    if (entry.pending) return;
    entry.pending = true;
    try {
      if (entry.model.userData.ready) await entry.model.userData.ready;
      if (entry !== cache.get(i) || entry === current) return;
      await new Promise((resume) => {
        if (window.requestIdleCallback) requestIdleCallback(resume, { timeout: 100 });
        else requestAnimationFrame(resume);
      });
      if (entry !== cache.get(i) || entry === current) return;
      await renderer.compileAsync(entry.model, camera, scene);
      // Do not upload buffers and copy the preview in the program-link completion task.
      await new Promise((resolve) => {
        if (window.requestIdleCallback) requestIdleCallback(resolve, { timeout: 90 });
        else requestAnimationFrame(resolve);
      });
      if (entry !== cache.get(i) || entry === current || Math.abs((current?.i || 0) - i) > 1) return;
      if (entry.version === generation && entry.preview?.isConnected) return;
      freeze(entry, data);
      if (current) draw(0);
    } finally {
      entry.pending = false;
    }
  };
  // Reuse the outgoing draw for the adjacent page instead of rendering it
  // twice at the midpoint. The synchronous path still handles instant jumps.
  renderPage.capture = () => {
    if (current && motion() && (!current.copiedAt || performance.now() - current.copiedAt > 160))
      current.capture = true;
  };
  renderPage.wake = () => wake();
  renderPage.zoom = zoom;
  renderPage.reset = () => {
    s.zoom = 1;
    s.yaw = s.pitch = 0;
    wake();
  };
  return renderPage;
}
