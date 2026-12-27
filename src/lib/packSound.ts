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
export const burstSound = () => { hiss(0.5, 0.3, 5200, 420); hiss(0.16, 0.24, 900, 180); };
/** Feet on grass. */
export const landSound = () => hiss(0.12, 0.14, 420, 130);
