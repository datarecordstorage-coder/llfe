// Reduce GPU pixel cost before removing detail from the scene.
// On an overloaded cover worker rAF can still run at full speed.
export function resolution(max, device = globalThis.navigator) {
  const modest = (device?.deviceMemory || 8) <= 4 || (device?.hardwareConcurrency || 8) <= 4;
  let scale = 1,
    samples = 0,
    misses = 0,
    good = 0;
  return (width, height, dt = 0, fullQueue = false) => {
    if (dt > 0) {
      samples++;
      if (dt > 0.023 || fullQueue) misses++;
      if (samples >= 12 && misses >= 6 && misses * 2 >= samples) {
        scale = Math.max(0.5, scale - 0.2);
        samples = misses = good = 0;
      } else if (samples >= 45) {
        if (misses >= 6) {
          scale = Math.max(0.5, scale - 0.12);
          good = 0;
        } else if (!misses && ++good >= 8) {
          scale = Math.min(1, scale + 0.05);
          good = 0;
        } else if (misses) good = 0;
        samples = misses = 0;
      }
    }
    const cap = modest ? 740000 : 1250000;
    const density = Math.min(max(), modest ? 1.4 : 2);
    return Math.max(0.62, Math.min(density, Math.sqrt(cap / Math.max(1, width * height))) * scale);
  };
}
