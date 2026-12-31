import { createClock } from './hourglass.mjs';
async function start() {
  const canvas = new OffscreenCanvas(1, 1);
  const draw = await createClock(canvas);
  self.onmessage = ({ data }) => {
    try {
      draw(data);
      const frame = canvas.transferToImageBitmap();
      self.postMessage({ frame }, [frame]);
    } catch {
      self.postMessage({ failed: true });
    }
  };
  self.postMessage({ ready: true });
}
start().catch(() => self.postMessage({ failed: true }));
