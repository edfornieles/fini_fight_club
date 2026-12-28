/** Keeps the scene moving smoothly on slower phones, by drawing it a little less sharply. */
export const SHARP = [1.75, 1.4, 1.15, 1], FRAMES = 90;
const SLOW = 26; // milliseconds a frame: under about 38 a second

/** Graphics worked out by the processor, as on a simulated phone, start at the bottom. Finding out the slow way can freeze one for seconds. */
export function firstSharp() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2"), who = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = who ? String(gl!.getParameter(who.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    document.documentElement.dataset.graphics = name;
    return /swiftshader|llvmpipe|software/i.test(name) ? SHARP.length - 1 : 0;
  } catch { return 0; }
}

/** Feed it how long each frame took. It answers with a new sharpness when it is time to change. */
export function ease(from = 0) {
  let step = from, before = 0, settled = false, skip = 120, times: number[] = [];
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
