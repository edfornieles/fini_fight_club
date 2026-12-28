/** The Dance-off's band, made as it plays: nothing to download. The drums and the bass play on; the tune is yours, and is
 *  only heard when you hit the note. It follows the game's own clock, so it never drifts away from the notes. */
import { band, BEAT } from "../game/party/dance";
import type { Player } from "../game/party/party";
import { voiceMuted } from "./finiBabble";

let ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
const HALF = BEAT / 2, SOON = 0.18;

/** A phone only lets sound start from a press, so the Play button calls this. */
export function wakeBand() {
  if (voiceMuted()) return;
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "interactive" });
      out = ctx.createGain();
      out.gain.value = 0.7;
      out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const n = noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== "running") void ctx.resume();
  } catch { /* no sound here: the notes can be played by eye */ }
}

function tone(type: OscillatorType, from: number, to: number, at: number, len: number, vol: number, dull = 0) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + len * 0.6);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  if (dull) {
    const f = ctx!.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = dull;
    o.connect(f).connect(g).connect(out);
  } else o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.02);
}
function brush(at: number, len: number, vol: number, hz: number) {
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = noise;
  f.type = "bandpass";
  f.frequency.value = hz;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random() * 0.2);
  s.stop(at + len);
}

/** Up to which half beat the band has been told, and which hits have been heard, for the game it belongs to. */
const heard = new WeakMap<Player, { half: number; hit: number }>();
/** Called on every frame. */
export function playAlong(game: Player) {
  if (!ctx || ctx.state !== "running" || voiceMuted()) return;
  const h = heard.get(game) ?? { half: Math.max(0, Math.ceil(game.t / HALF)), hit: 0 };
  heard.set(game, h);
  if (game.winner) return;
  const now = ctx.currentTime, slow = ctx.outputLatency || ctx.baseLatency || 0;
  for (; h.half * HALF - slow < game.t + SOON; h.half++) {
    const at = now + h.half * HALF - slow - game.t;
    // Away for a while: skip what should have been heard then.
    if (at < now - 0.05) continue;
    const { kick, clap, hat, bass } = band(h.half), t = Math.max(now, at);
    if (kick) tone("sine", 150, 44, t, 0.26, 0.9);
    if (clap) brush(t, 0.16, 0.5, 1700);
    if (hat) brush(t, 0.045, 0.22, 8200);
    if (bass) tone("sawtooth", bass, bass, t, HALF * 0.9, 0.34, 420);
  }
  const { told } = game.dancer, hits = game.dancer.hits;
  if (hits > h.hit) {
    let i = told.length - 1;
    while (i >= 0 && (!told[i] || told[i] === "miss")) i--;
    const note = game.tune[i];
    if (note) {
      tone("triangle", note.hz * 2, note.hz * 2, now, 0.34, told[i] === "neat" ? 0.42 : 0.26);
      if (told[i] === "neat") tone("sine", note.hz * 4, note.hz * 4, now, 0.5, 0.12);
    }
  }
  h.hit = hits;
}
