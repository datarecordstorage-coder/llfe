import { control, animate, resolution } from './scene.mjs';
import { createClock } from './hourglass.mjs';

// Keep WebGL setup and shader linking out of the input path. Frames are transferred
// by ownership, never read back into a CPU pixel array.
export function timepiece(el, motion) {
  let worker,
    out,
    draw,
    playing = false,
    busy = 0,
    skipped = 0,
    target = 0,
    blobUrl,
    local = false;
  const s = { pitch: 0.036, yaw: -0.18, zoom: 1, min: 0.87, max: 1.05 };
  const quality = resolution(() => Math.min(2, devicePixelRatio * 1.45));
  let canvas = document.createElement('canvas');
  function ready() {
    if (!canvas.isConnected) el.append(canvas);
    playing = true;
    wake();
  }
  function show() {
    el.classList.remove('still-clock');
  }
  function cleanup() {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }
  async function fallback() {
    if (local) return;
    local = true;
    worker?.terminate();
    worker = null;
    cleanup();
    playing = false;
    el.classList.add('still-clock');
    canvas.remove();
    canvas = document.createElement('canvas');
    try {
      draw = await createClock(canvas);
      ready();
    } catch {
      el.setAttribute('aria-label', 'Hourglass illustration');
      el.removeAttribute('tabindex');
    }
  }
  const wake = animate(
    el,
    (dt) => {
      if (!playing) return;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const q = quality(w, h, dt, !local && busy >= 2);
      if (!local && busy >= 2) {
        skipped = Math.min(0.05, skipped + dt);
        return;
      }
      const data = {
        dt: Math.min(0.05, dt + skipped),
        w,
        h,
        q,
        playing: motion(),
        target,
        pitch: s.pitch,
        yaw: s.yaw,
      };
      skipped = 0;
      if (draw) {
        draw(data);
        show();
      } else if (worker && busy < 2) {
        busy++;
        worker.postMessage(data);
      }
    },
    () => playing && motion(),
  );
  control(
    el,
    s,
    () => {
      s.pitch = Math.max(-0.29, Math.min(0.29, s.pitch));
      wake();
    },
    false,
  );
  el.addEventListener(
    'pointermove',
    (e) => (target = (e.clientX - el.getBoundingClientRect().left) / el.clientWidth - 0.5),
  );
  el.addEventListener('pointerleave', () => (target = 0));
  try {
    if (!window.Worker || !window.OffscreenCanvas || !(out = canvas.getContext('bitmaprenderer')))
      throw Error();
    const script = CLOCK_CODE;
    if (script) blobUrl = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
    worker = new Worker(blobUrl || CLOCK_URL);
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    worker.onmessage = ({ data }) => {
      if (data.failed) return fallback();
      if (data.ready) {
        cleanup();
        ready();
        return;
      }
      busy = Math.max(0, busy - 1);
      if (!data.frame || local) return;
      if (canvas.width !== data.frame.width) canvas.width = data.frame.width;
      if (canvas.height !== data.frame.height) canvas.height = data.frame.height;
      out.transferFromImageBitmap(data.frame);
      show();
    };
  } catch {
    fallback();
  }
  return wake;
}
