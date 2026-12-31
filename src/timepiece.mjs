import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { control, animate, resolution } from './scene.mjs';

const PI = Math.PI;
const vertex = `
varying vec3 n;
varying vec3 p;
varying vec3 local;
void main(){
  n=normalize(normalMatrix*normal);
  local=position;
  p=(modelViewMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const common = `
varying vec3 n;
varying vec3 p;
varying vec3 local;
float noise(vec2 a){
 return fract(sin(dot(a,vec2(12.9898,78.233)))*43758.5453);
}
float band(float u,float ctr,float w){
 return 1.-smoothstep(0.,w,abs(u-ctr));
}
vec3 studio(vec3 r){
  float a=atan(r.x,r.z);
  float t=r.y+.065*sin(a*3.)-.03*cos(a*11.);
  vec3 sky=mix(vec3(1.,.95,.86),vec3(.35,.63,.92),smoothstep(.05,.75,t));
  vec3 lake=mix(vec3(.028,.06,.095),vec3(.96,.79,.62),smoothstep(-.37,-.10,t));
  vec3 light=mix(lake,sky,smoothstep(-.02,.05,t));
  light*=1.-.92*band(t,-.028,.073);
  light*=1.-.92*band(a,.85,.26);
  light*=1.-.72*band(a,-1.1,.49);
  light*=1.-.88*band(a,2.22,.6);
  light+=vec3(1.7,1.6,1.55)*(band(a,-.58,.23)+band(a,1.4,.28)+band(a,-2.48,.5));
  light+=vec3(3.,2.8,2.4)*pow(max(0.,dot(r,normalize(vec3(-.63,.42,.6)))),14.);
  return light;
}`;

function sandMaterial() {
  return new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    void main(){
      vec3 norm=normalize(n);
      float grain=noise(floor((local.xy+local.zy*.4)*285.));
      float f=dot(norm,normalize(vec3(-.69,.73,.38)))*.43+.52;
      vec3 c=mix(vec3(.47,.23,.066),vec3(1.06,.78,.32),f);
      c+=(grain-.5)*.24+pow(grain,13.)*.42+vec3(.15,.11,.05)*abs(norm.y);
      gl_FragColor=vec4(c,1.);
    }`,
  });
}

export function timepiece(el, motion) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    el.classList.add('still-clock');
    return;
  }
  el.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(29, 1, 0.05, 80);
  camera.position.z = 4.38;
  const scene = new T.Scene(),
    g = new T.Group();
  scene.add(g);
  const gold = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    void main(){
      vec3 v=normalize(-p),norm=normalize(n);
      vec3 r=reflect(-v,norm);
      vec3 env=studio(r);
      float m=dot(env,vec3(.32,.57,.11));
      float fr=pow(1.-max(0.,dot(norm,v)),3.);
      vec3 bronze=mix(vec3(.30,.129,.033),vec3(1.1,.77,.39),clamp(m,.0,1.));
      bronze+=clamp(m-.7,0.,1.)*vec3(.34,.4,.55);
      bronze*=.64+.34*smoothstep(-1.,.16,norm.y)+.16*fr;
      bronze+=mix(vec3(.01,.0,.0),vec3(.22,.255,.19),smoothstep(1.6,2.6,m));
      gl_FragColor=vec4(bronze,1.);
    }`,
  });
  const dark = new T.MeshStandardMaterial({ color: 0x966121, roughness: 0.25, metalness: 0.15 });
  scene.add(new T.HemisphereLight(0xfff2dc, 0x5487bf, 2));
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    void main(){
      vec3 v=normalize(-p),norm=normalize(n);
      float rim=pow(1.-clamp(dot(v,norm),0.,1.),1.85);
      vec3 reflectDir=reflect(-v,norm);
      float a=atan(reflectDir.x,reflectDir.z);
      vec3 env=studio(reflectDir);
      float highlight=band(a,-1.63,.28)+band(a,1.36,.12)+band(a,2.1,.35);
      float edge=band(rim,.42,.22);
      float glint=pow(max(0.,dot(reflectDir,normalize(vec3(-.6,.17,.56)))),55.);
      float opacity=.065+rim*.78+highlight*.61+edge*.17+glint;
      vec3 c=mix(vec3(.69,.87,.99),env,.67);
      c=mix(c,vec3(.15,.29,.39),edge*.59);
      c+=highlight*.51+glint;
      float seam=band(rim,.73,.12);
      c=mix(c,vec3(1.),seam*.86);
      gl_FragColor=vec4(c,clamp(opacity+seam*.2,.0,.99));
    }`,
  });
  function mesh(geometry, material, y = 0, parent = g) {
    const obj = new T.Mesh(geometry, material);
    obj.position.y = y;
    parent.add(obj);
    return obj;
  }
  function ring(r, w, y, mat = gold) {
    const o = mesh(new T.TorusGeometry(r, w, 12, 112), mat, y);
    o.rotation.x = PI / 2;
    return o;
  }
  function lathe(profile, material) {
    return mesh(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        112,
      ),
      material,
    );
  }
  const side = [
    [0.031, 0],
    [0.034, 0.047],
    [0.089, 0.105],
    [0.25, 0.22],
    [0.346, 0.324],
    [0.403, 0.452],
    [0.411, 0.565],
    [0.394, 0.666],
    [0.35, 0.761],
    [0.269, 0.844],
    [0.222, 0.872],
  ];
  const curve = new T.CatmullRomCurve3(side.map(([x, y]) => new T.Vector3(x, y, 0))).getPoints(58);
  const half = curve.map((v) => [v.x, v.y]);
  lathe(
    [
      ...half
        .slice(1)
        .reverse()
        .map(([x, y]) => [x, -y]),
      ...half,
    ],
    glass,
  ).renderOrder = 3;
  const grain = sandMaterial();
  const upper = half.filter(([x, y]) => y < 0.45).map(([x, y]) => [x - 0.011, y]);
  lathe(
    [[0, 0.002], ...upper, [0.387, 0.449], [0.25, 0.44], [0.16, 0.429], [0.065, 0.406], [0, 0.377]],
    grain,
  );
  const base = half
    .filter(([x, y]) => y > 0.699)
    .reverse()
    .map(([x, y]) => [x - 0.01, -y]);
  lathe(
    [[0, -0.876], ...base, [0.361, -0.69], [0.29, -0.68], [0.17, -0.614], [0.058, -0.555], [0, -0.545]],
    grain,
  );
  for (const sign of [-1, 1]) {
    for (const [r, h, y, mat] of [
      [0.47, 0.056, 0.917, gold],
      [0.452, 0.022, 0.956, dark],
      [0.48, 0.029, 0.979, gold],
      [0.284, 0.033, 0.873, gold],
      [0.24, 0.021, 0.851, gold],
    ]) {
      mesh(new T.CylinderGeometry(r, r, h, 112), mat, y * sign);
    }
    for (const [r, w, y] of [
      [0.474, 0.012, 0.889],
      [0.47, 0.008, 0.944],
      [0.48, 0.009, 0.969],
      [0.476, 0.009, 0.99],
      [0.437, 0.005, 0.994],
      [0.289, 0.007, 0.876],
      [0.46, 0.004, 0.957],
    ])
      ring(r, w, y * sign);
    const bars = new T.InstancedMesh(new T.CylinderGeometry(0.0024, 0.0024, 0.035, 5), dark, 120);
    const matrix = new T.Matrix4();
    for (let i = 0; i < 120; i++)
      bars.setMatrixAt(
        i,
        matrix.makeTranslation(0.47 * Math.cos((i * PI) / 60), sign * 0.917, 0.47 * Math.sin((i * PI) / 60)),
      );
    g.add(bars);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3 + PI / 2,
      post = new T.Group();
    post.position.set(Math.cos(a) * 0.447, 0, -Math.sin(a) * 0.447);
    g.add(post);
    mesh(new T.CylinderGeometry(0.012, 0.012, 1.79, 24), gold, 0, post);
    for (const sign of [-1, 1]) {
      mesh(new T.CylinderGeometry(0.019, 0.019, 0.135, 24), gold, 0.807 * sign, post);
      for (const [d, r, h] of [
        [0.871, 0.037, 0.021],
        [0.845, 0.026, 0.012],
        [0.752, 0.023, 0.016],
        [0.719, 0.02, 0.012],
        [0.084, 0.018, 0.014],
        [0.062, 0.015, 0.01],
      ]) {
        mesh(new T.CylinderGeometry(r, r, h, 24), gold, d * sign, post);
      }
      mesh(new T.SphereGeometry(0.026, 24, 16), gold, 0.801 * sign, post);
    }
  }
  // The frame moves as a single solid object. Batch its brass and enamel pieces.
  g.updateMatrixWorld(true);
  for (const material of [gold, dark]) {
    const parts = [];
    g.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.material === material) parts.push(o);
    });
    const geometry = mergeGeometries(parts.map((o) => o.geometry.applyMatrix4(o.matrixWorld)));
    for (const o of parts) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    g.add(new T.Mesh(geometry, material));
  }
  const particles = new T.BufferGeometry(),
    N = 720,
    pos = new Float32Array(N * 3),
    seed = [];
  particles.setAttribute('position', new T.BufferAttribute(pos, 3));
  const sand = new T.Points(
    particles,
    new T.PointsMaterial({ color: 0xdf9b32, size: 0.0085, opacity: 0.91, transparent: true }),
  );
  sand.renderOrder = 2;
  g.add(sand);
  for (let i = 0; i < N; i++) seed.push([Math.random(), Math.random() * PI * 2, Math.random()]);
  let t = 0,
    width = 0,
    height = 0,
    density = 0,
    hover = 0,
    target = 0;
  const s = { pitch: 0.036, yaw: -0.18, zoom: 1, min: 0.87, max: 1.05 };
  const quality = resolution(() => Math.min(2, devicePixelRatio * 1.45));
  control(
    el,
    s,
    () => {
      s.pitch = Math.max(-0.29, Math.min(0.29, s.pitch));
      wake();
    },
    false,
  );
  el.addEventListener('pointermove', (e) => {
    target = (e.clientX - el.getBoundingClientRect().left) / el.clientWidth - 0.5;
  });
  el.addEventListener('pointerleave', () => (target = 0));
  let ready = false;
  renderer.compileAsync(scene, camera).then(() => {
    ready = true;
    wake();
  });
  const wake = animate(
    el,
    (dt) => {
      if (!ready) return;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const q = quality(w, h, dt);
      if (w !== width || h !== height || density !== q) {
        width = w;
        height = h;
        density = q;
        renderer.setDrawingBufferSize(w, h, q);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      if (motion()) {
        t += dt;
        hover += (target - hover) * (1 - Math.exp(-2.7 * dt));
      }
      g.rotation.y = s.yaw + Math.sin(t * 0.49) * 0.088 + hover * 0.49;
      g.rotation.x = s.pitch + 0.038 * Math.sin(t * 0.66);
      g.position.y = 0.027 * Math.sin(t * 1.31);
      for (let i = 0; i < N; i++) {
        const [start, a, r] = seed[i],
          u = (start + t * 1.16) % 1;
        const d = 0.004 + u * u * 0.982,
          radius = (0.005 + 0.009 * d) * r;
        pos[i * 3] = Math.cos(a) * radius;
        pos[i * 3 + 1] = -0.56 * d;
        pos[i * 3 + 2] = Math.sin(a) * radius;
      }
      sand.geometry.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
      if (el.classList.contains('still-clock')) el.classList.remove('still-clock');
    },
    () => ready && motion(),
  );
  return wake;
}
