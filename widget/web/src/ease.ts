/** Keeps the scene moving smoothly on slower phones, by drawing it a little less sharply. */
export const SHARP = [1.75, 1.4, 1.15, 1], FRAMES = 90;
const SLOW = 26; // milliseconds a frame: under about 38 a second

/** Feed it how long each frame took. It answers with a new sharpness when it is time to change. */
export function ease() {
  let step = 0, before = 0, settled = false, skip = 120, times: number[] = [];
  return (ms: number): number | undefined => {
    if (settled || ms > 500) return; // been away, not slow
    if (skip > 0) { skip--; return; } // everything is slow while it opens
    if (times.push(ms) < FRAMES) return;
    const usual = times.sort((a, b) => a - b)[FRAMES >> 1];
    times = [];
    if (before && usual > before * 0.9) { // it made no odds: a phone saving its battery draws at half speed whatever it is given
      settled = true;
      return SHARP[--step];
    }
    if (usual <= SLOW || step === SHARP.length - 1) { settled = usual > SLOW; before = 0; return; }
    before = usual;
    skip = 20;
    return SHARP[++step];
  };
}
