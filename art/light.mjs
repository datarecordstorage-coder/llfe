// Bake Three's room lights once. The browser uses this linear, 8x range cubemap with prefiltered mip levels directly.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const r = new T.WebGLRenderer();
const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.045,.1,100,{size:128});
const w=env.width;
const c=document.createElement('canvas'); c.width=w*6;c.height=2*w;
const ctx=c.getContext('2d'),gl=r.getContext();
let y=0;
for(let level=0;level<env.texture.mipmaps.length;level++){
  const n=w>>level;
  for(let face=0;face<6;face++){
    r.setRenderTarget(env,face,level);
    const values=new Float32Array(n*n*4);
    gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,values);
    const image=ctx.createImageData(n,n);
    for(let i=0;i<values.length;i++)image.data[i]=i%4===3?255:255*values[i]/8;
    ctx.putImageData(image,face*n,y);
  }
  y+=n;
}
window.atlas=c.toDataURL('image/png');
`,
  },
  bundle: true,
  write: false,
});
const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.error(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 120));
  });
  await p.addScriptTag({ content: outputFiles[0].text });
  const image = Buffer.from((await p.evaluate(() => window.atlas)).split(',')[1], 'base64');
  if (image.length < 2048) throw Error('Missing lighting atlas');
  writeFileSync('data/light.png', image);
  console.log('Baked lighting atlas', image.length);
} finally {
  await b.close();
}
