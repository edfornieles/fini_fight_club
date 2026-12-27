/** The sound of foil tearing, made as it plays: nothing to download. Quiet when voices are muted. */
import { voiceMuted } from "./finiBabble";

let ctx: AudioContext | null = null, noise: AudioBuffer;

function hiss(len: number, vol: number, from: number, to: number) {
  if (voiceMuted()) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const n = noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") void ctx.resume();
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise;
    f.type = "bandpass";
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(t, Math.random() * 0.5);
    s.stop(t + len);
  } catch { /* no sound here */ }
}

/** One crackle of the tear. `along` is how far it has got, 0 to 1. */
export const tearSound = (along: number) => hiss(0.07, 0.16, 2600 + along * 2600, 4200 + along * 2200);
/** Something building up inside. */
export const chargeSound = () => hiss(0.55, 0.1, 240, 1500);
export const burstSound = () => {
  hiss(0.6, 0.34, 5200, 420);
  hiss(0.2, 0.3, 900, 120);
  [659, 784, 988, 1175, 1568].forEach((hz, i) => ring(hz, 0.06 + i * 0.07));
};
/** One small bell, a moment from now. */
function ring(hz: number, wait: number) {
  if (voiceMuted() || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait;
  o.type = "triangle";
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.75);
}
/** Feet on grass. */
export const landSound = () => hiss(0.12, 0.14, 420, 130);
