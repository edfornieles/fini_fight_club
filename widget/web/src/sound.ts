/** Every sound is made on the phone as it plays, so there is nothing to download and no two are quite alike. */
import { babble, setVoiceMuted } from "../../../src/lib/finiBabble";

let ctx: AudioContext | null = null, out: GainNode, room: ConvolverNode, quiet = false, noise: AudioBuffer;

function audio(): AudioContext | null {
  if (quiet) return null;
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    // A small, soft room, so nothing sounds like a beep.
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    room = ctx.createConvolver();
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    room.connect(wet).connect(out);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setQuiet(q: boolean) {
  quiet = q;
  setVoiceMuted(q);
  if (q) void ctx?.suspend();
}
export const pauseSound = () => void ctx?.suspend();

function tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = "sine", slide = 1) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(out);
  g.connect(room);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss(at: number, len: number, vol: number, from: number, to: number, q = 1) {
  const a = audio();
  if (!a) return;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at;
  s.buffer = noise;
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + len + 0.02);
}

/** Air that comes and goes softly: louder to the middle, then away. */
function swell(at: number, len: number, vol: number, from: number, to: number, peak = 0.6) {
  const a = audio();
  if (!a) return;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at;
  s.buffer = noise;
  s.loop = true;
  f.type = "bandpass";
  f.Q.value = 0.7;
  f.frequency.setValueAtTime(from, t);
  f.frequency.linearRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + len * peak);
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t);
  s.stop(t + len + 0.05);
}

/** A wooden thumb-piano note. */
const pluck = (f: number, at = 0, vol = 0.18) => {
  tone(f, at, 0.9, vol);
  tone(f * 2.76, at, 0.16, vol * 0.35);
};
const plip = (at: number, vol: number) => tone(620 + Math.random() * 700, at, 0.09, vol, "sine", 1.9);
const SCALE = [0, 2, 4, 7, 9];
const note = (step: number, root = 392) => root * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);
/** When the claps of a terrace fall. */
const CHANT = [0, 0.42, 0.84, 1.05, 1.26];

export const sound = {
  tap: () => { tone(620, 0, 0.09, 0.12, "sine", 1.3); },
  /** One little rip of foil. `along` is how far the tear has got, 0 to 1. */
  rip: (along: number) => { hiss(0, 0.07, 0.35, 2600 + along * 2400, 5200 + along * 1800, 0.8); hiss(0, 0.03, 0.25, 900, 500, 2); },
  burst: () => { hiss(0, 0.7, 0.5, 400, 6000, 0.6); tone(98, 0, 0.7, 0.4, "sine", 0.5); [0, 2, 4, 5, 7].forEach((s, i) => pluck(note(s), 0.08 + i * 0.05, 0.12)); },
  swish: () => { hiss(0, 0.22, 0.14, 700, 2600, 1.2); },
  /** More notes, and higher, for rarer cards. */
  reveal: (stars: number) => {
    const n = 2 + stars * 2;
    for (let i = 0; i < n; i++) pluck(note(i + (stars > 3 ? 2 : 0)), i * 0.07, 0.17);
    if (stars >= 3) for (let i = 0; i < 9; i++) tone(2000 + Math.random() * 2600, n * 0.07 + i * 0.05, 0.4, 0.035);
    if (stars >= 5) [0, 2, 4].forEach((s) => tone(note(s, 196), n * 0.07, 2.2, 0.13, "triangle"));
  },
  munch: () => { hiss(0, 0.09, 0.4, 1500, 500, 1.4); hiss(0.1, 0.06, 0.25, 1100, 400, 1.6); },
  boing: (n = 0) => { tone(220 + n * 12, 0, 0.22, 0.25, "sine", 1.7); pluck(note(n), 0.01, 0.16); },
  miss: () => { tone(300, 0, 0.4, 0.16, "sine", 0.45); },
  heart: (n = 0) => { pluck(note(5 + (n % 6)), 0, 0.09); },
  purr: () => { hiss(0, 0.18, 0.16, 110, 90, 4); },
  /** One quick breath, in or out. */
  pant: (out: boolean) => { hiss(0, 0.17, out ? 0.075 : 0.045, out ? 1150 : 700, out ? 520 : 1300, 1.1); if (out) tone(300, 0, 0.12, 0.018, "triangle", 0.8); },
  /** Pulling at something much too heavy. `n` is how hard. */
  strain: (n = 1) => { for (let i = 0; i < 9; i++) tone(210 + n * 22 + i * 5, i * 0.045, 0.06, 0.05 + n * 0.012, "triangle", 1.04); },
  /** Something very heavy, landing. */
  drop: () => { tone(92, 0, 0.42, 0.42, "sine", 0.42); hiss(0, 0.12, 0.34, 900, 240, 0.8); tone(520, 0.01, 0.5, 0.05, "triangle", 0.98); tone(505, 0.17, 0.4, 0.03, "triangle", 0.98); tone(105, 0.17, 0.2, 0.16, "sine", 0.6); },
  /** A stiff back, or an old gate. */
  creak: (n = 0) => { for (let i = 0; i < 7; i++) tone(330 + n * 60 + i * 24 + (i % 2) * 30, i * 0.034, 0.045, 0.05, "sawtooth", 1.08); },
  /** Two soft beats of a heart. */
  pulse: () => { tone(74, 0, 0.16, 0.2, "sine", 0.7); tone(62, 0.19, 0.2, 0.13, "sine", 0.7); },
  /** Jumping in a puddle. `hard` is 0 to 1. */
  splash: (hard = 1) => { hiss(0, 0.1 + hard * 0.12, 0.3 + hard * 0.25, 900, 2600, 0.7); hiss(0.05, 0.3 + hard * 0.35, 0.16 + hard * 0.12, 3200, 1100, 0.6); tone(170, 0, 0.16, 0.2 * hard + 0.05, "sine", 0.45); for (let i = 0; i < 3 + hard * 5; i++) plip(0.16 + Math.random() * 0.5, 0.05); },
  /** One drop caught in a paw. */
  plip: () => plip(0, 0.16),
  /** Wings by your ear. */
  flutter: () => { for (let i = 0; i < 6; i++) hiss(i * 0.055, 0.04, 0.05, 1500, 900, 1.5); pluck(note(7), 0.05, 0.05); },
  giggle: () => { [6, 8, 7, 9].forEach((s, i) => pluck(note(s), i * 0.11, 0.05)); },
  /** One of the three little breaths in, each higher. */
  ah: (n = 0) => { hiss(0, 0.2, 0.07, 700 + n * 260, 1500 + n * 420, 1.3); tone(330 * 1.14 ** n, 0.02, 0.17, 0.05, "triangle", 1.18); },
  choo: () => { hiss(0, 0.05, 0.3, 4200, 2600, 0.8); hiss(0.03, 0.4, 0.34, 2600, 620, 0.7); tone(760, 0, 0.32, 0.16, "triangle", 0.42); },
  /** Humming to itself. Each time you hear one, the tune has got a little further. */
  hum: (n = 0) => { const s = [4, 5, 7, 5, 4, 2, 4][n % 7]; tone(note(s, 262), 0, 0.42, 0.09, "triangle", 1.01); tone(note(s, 262) * 2, 0.01, 0.3, 0.016); },
  /** One long breath out. */
  /** One foot of a march: a little drum, and the tune it has in its head. */
  march: (n = 0) => { tone(118, 0, 0.13, 0.22, "sine", 0.55); hiss(0, 0.05, 0.1, 1900, 1200, 0.8); if (n % 2) hiss(0.2, 0.035, 0.05, 2600, 1800, 0.8); pluck(note([4, 4, 5, 7, 5, 4, 2, 4][n % 8]), 0.01, 0.12); },
  /** One light foot of a run. */
  step: (n = 0) => { tone(150 + (n % 2) * 18, 0, 0.07, 0.13, "sine", 0.6); hiss(0, 0.04, 0.06, 1700, 900, 0.9); },
  /** Standing very straight. */
  salute: () => { pluck(note(4), 0, 0.12); pluck(note(4), 0.12, 0.1); pluck(note(9), 0.24, 0.16); },
  /** Blowing on something hot. */
  blow: () => { swell(0, 0.55, 0.09, 900, 1500, 0.4); },
  /** A long sip. */
  sip: () => { for (let i = 0; i < 7; i++) hiss(i * 0.1, 0.09, 0.035, 2400 + i * 160, 3300 + i * 160, 3); },
  gulp: (n = 0) => { tone(240 + n * 26, 0, 0.12, 0.17, "sine", 0.6); plip(0.07, 0.05); },
  hic: () => { tone(430, 0, 0.09, 0.2, "triangle", 2.1); hiss(0, 0.04, 0.09, 2200, 1400, 1); },
  /** A paw on the inside of the glass. */
  knock: (n = 0) => { tone(1180 + (n % 2) * 90, 0, 0.09, 0.15, "triangle", 0.82); tone(330, 0, 0.07, 0.2, "sine", 0.7); hiss(0, 0.02, 0.12, 3000, 2000, 1); },
  /** In, and out again: as long as its breath is. */
  breath: (way: "in" | "out") => { if (way === "in") { swell(0, 4, 0.05, 420, 1100, 0.75); [0, 2, 4].forEach((s, i) => tone(note(s, 196), i * 1.1, 3.4, 0.022, "sine", 1)); } else { swell(0, 5.6, 0.055, 900, 300, 0.18); [5, 2, 0].forEach((s, i) => tone(note(s, 196), i * 1.5, 3.6, 0.018, "sine", 1)); } },
  /** Something very old and very light, in your paws. */
  moon: () => { [0, 4, 7, 9, 12].forEach((s, i) => tone(note(s, 523), i * 0.13, 1.7, 0.035)); tone(note(0, 131), 0, 2.4, 0.05, "triangle", 1); },
  /** A page coming off. */
  tear: () => { for (let i = 0; i < 6; i++) hiss(i * 0.028, 0.045, 0.2, 2300 + i * 380, 3600 + i * 380, 0.8); },
  /** The lights, going by overhead. */
  shimmer: () => { for (let i = 0; i < 9; i++) tone(note(5 + Math.floor(Math.random() * 8), 392), i * 0.23, 1.5, 0.012); },
  sigh: () => { hiss(0, 0.8, 0.05, 900, 380, 0.7); },
  /** A star going over. */
  shoot: () => { for (let i = 0; i < 14; i++) tone(note(14 - (i % 7)) * 1.5, i * 0.085, 0.5, 0.02 * (1 - i / 18)); hiss(0, 1.3, 0.03, 5200, 1500, 0.8); },
  wish: () => { [5, 7, 9, 12].forEach((s, i) => pluck(note(s), i * 0.16, 0.07)); },
  /** Patting snow. */
  crunch: () => { for (let i = 0; i < 4; i++) hiss(i * 0.022, 0.05, 0.16, 1900 - i * 260, 700, 1.1); tone(140, 0, 0.09, 0.12, "sine", 0.6); },
  poof: () => { hiss(0, 0.5, 0.2, 2400, 500, 0.5); },
  /** A flake turning into a drop. */
  melt: () => { tone(1900, 0, 0.35, 0.035); tone(2540, 0.07, 0.4, 0.025); },
  /** A big gust. */
  gust: () => { hiss(0, 1.5, 0.2, 240, 1500, 0.9); hiss(0.25, 1.2, 0.08, 1600, 500, 0.7); },
  /** A firework, a long way off. */
  firework: (big: number) => { tone(82, 0, 0.5, 0.09 * big, "sine", 0.5); hiss(0, 0.5, 0.05 * big, 700, 160, 0.7); for (let i = 0; i < 9; i++) hiss(0.35 + Math.random() * 0.9, 0.03, 0.02, 3800, 2400, 1.4); },
  /** Going down like ice cream. */
  blop: () => { tone(210, 0, 0.4, 0.24, "sine", 0.42); tone(120, 0.16, 0.3, 0.16, "sine", 0.7); },
  /** The cold going straight to its head. */
  freeze: () => { for (let i = 0; i < 6; i++) tone(2100 + i * 330, i * 0.035, 0.5, 0.03); hiss(0, 0.25, 0.06, 3000, 6500, 1.2); },
  /** Feet that have gone somewhere without you. */
  slip: () => { hiss(0, 0.45, 0.12, 1400, 4600, 1.3); tone(430, 0, 0.35, 0.08, "sine", 1.8); },
  /** Oh! Something has changed. */
  notice: () => { pluck(note(4), 0, 0.09); pluck(note(7), 0.09, 0.1); },
  /** One... two... */
  count: (n: number) => { pluck(note(2 + n), 0, 0.11); },
  /** `near` is 0 to 1. Far off it only grumbles. */
  thunder: (near: number) => { hiss(0, 1.4 + near, 0.1 + near * 0.4, 190, 46, 0.6); hiss(0.12, 2.2, 0.08 + near * 0.16, 95, 40, 0.8); if (near > 0.6) { hiss(0, 0.16, 0.22, 1500, 280, 0.6); tone(62, 0, 1.3, 0.3, "sine", 0.6); } },
  /** A string pulled tight. */
  twang: (n = 0) => { tone(note(2 + n, 196), 0, 0.5, 0.12, "triangle", 1.06); },
  rustle: () => { for (let i = 0; i < 5; i++) hiss(i * 0.07, 0.06, 0.09, 2600 + Math.random() * 1500, 1400, 1.2); },
  /** Something green going up, and the flower opening at the top. */
  grow: (high = 1) => { const n = 5 + Math.round(high * 5); for (let i = 0; i < n; i++) pluck(note(i, 294), i * 0.06, 0.09); hiss(0, 0.5, 0.05, 700, 2600, 1.4); for (let i = 0; i < 5 * high; i++) tone(2100 + Math.random() * 2200, n * 0.06 + i * 0.06, 0.4, 0.022); },
  /** Something green coming down. */
  wilts: (low = 1) => { for (let i = 0; i < 4 + low * 2; i++) tone(note(5 - i, 294), i * 0.15, 0.6, 0.075, "triangle", 0.94); hiss(0.1, 1, 0.03, 900, 320, 0.8); },
  /** Water out of a can. */
  pour: () => { hiss(0, 1.5, 0.07, 2300, 3300, 0.8); for (let i = 0; i < 12; i++) plip(0.12 + i * 0.12 + Math.random() * 0.05, 0.035); },
  /** Tin on earth. */
  clank: () => { tone(840, 0, 0.16, 0.05, "triangle", 0.96); tone(1390, 0, 0.1, 0.03); },
  /** A whole terrace at once. `much` is 0 to 1. */
  roar: (much = 1) => {
    hiss(0, 1.2 + much * 1.6, 0.1 + much * 0.2, 420, 950, 0.7);
    hiss(0.08, 1 + much * 1.4, 0.05 + much * 0.12, 1100, 700, 0.8);
    for (let i = 0; i < 4 + much * 8; i++) tone(260 + Math.random() * 340, Math.random() * 0.5, 0.5 + Math.random() * 0.6, 0.012 + much * 0.012, "triangle", 1.25);
  },
  /** The same terrace, when it hasn't gone in. */
  groan: (much = 1) => { hiss(0, 1.3, 0.05 + much * 0.09, 620, 240, 0.8); for (let i = 0; i < 3 + much * 5; i++) tone(250 + Math.random() * 130, Math.random() * 0.2, 0.9, 0.014 * (0.5 + much), "triangle", 0.62); },
  /** The referee's. */
  whistle: () => { for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) tone(2050 + (j % 2) * 130, i * 0.34 + j * 0.03, 0.045, 0.03); },
  clap: (vol = 1) => { hiss(0, 0.05, 0.22 * vol, 1500, 900, 0.9); },
  /** Clap, clap, clap-clap-clap. */
  chant: () => { for (const t of CHANT) { hiss(t, 0.07, 0.14, 1400, 800, 0.8); hiss(t + 0.012, 0.09, 0.08, 900, 600, 0.8); tone(92, t, 0.18, 0.16, "sine", 0.6); } },
  /** One note of a song with no words, for two paws and a scarf. The seventh is the long one. */
  sing: (n: number, low = false) => {
    const step = [4, 5, 7, 5, 4, 2, 7][n % 7], root = low ? 220 : 294;
    [step, step - 2].forEach((s, i) => tone(note(s, root), 0, n === 6 ? 1.2 : 0.55, i ? 0.03 : 0.06, "triangle", 1.01));
    pluck(note(step, root), 0, 0.06);
  },
  /** A boot on a ball. */
  thump: (vol = 1) => { tone(150, 0, 0.16, 0.34 * vol, "sine", 0.45); hiss(0, 0.05, 0.22 * vol, 1200, 500, 1); },
  /** A ball coming off the middle of the bat. */
  crack: () => { tone(980, 0, 0.09, 0.2, "triangle", 0.55); tone(410, 0, 0.13, 0.22, "square", 0.6); hiss(0, 0.06, 0.34, 2600, 1100, 1.1); },
  /** A stick on the ice, and on the puck. */
  clack: (vol = 1) => { tone(620, 0, 0.06, 0.13 * vol, "triangle", 0.7); hiss(0, 0.045, 0.26 * vol, 2100, 1200, 1.4); hiss(0.03, 0.22, 0.06 * vol, 5200, 3000, 0.7); },
  /** Nothing but net. */
  net: () => { hiss(0, 0.2, 0.17, 3200, 1500, 1); hiss(0.07, 0.17, 0.09, 1800, 900, 1.2); },
  /** A number turning over on the scoreboard. */
  flip: () => { hiss(0, 0.05, 0.2, 2200, 900, 1.3); tone(330, 0.03, 0.09, 0.09, "triangle", 0.8); tone(520, 0.11, 0.06, 0.05, "triangle", 0.9); },
  /** Two wooden needles. */
  needles: () => { tone(1250 + Math.random() * 300, 0, 0.05, 0.022, "triangle", 0.9); tone(1500, 0.09, 0.04, 0.014, "triangle", 0.9); },
  cheer: () => { [0, 2, 4, 5, 4, 5, 7].forEach((s, i) => pluck(note(s), i * 0.09, 0.15)); },
};

export const speak = (text: string, fini: number, mood: "happy" | "calm" | "sad") => (quiet ? 0 : babble(text, fini, mood));

/** What a place sounds like when nothing is happening: a soft bed of air, and small things over the top of it. */
type Bed = { from: number; to: number; loud: number; every: [number, number]; also: () => void };
const AIR = {
  /** Rain on grass, and drops tapping on a leaf. */
  rain: { from: 700, to: 5200, loud: 0.028, every: [180, 440], also: () => { for (let i = 0; i < 2; i++) tone(240 + Math.random() * 190, Math.random() * 0.3, 0.05, 0.012 + Math.random() * 0.02, "triangle", 0.7); } },
  /** A warm breeze, and birds a little way off. */
  sun: { from: 250, to: 900, loud: 0.012, every: [1800, 4200], also: () => { const f = 2500 + Math.random() * 1300, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(f * (1 + (i % 2) * 0.14), i * 0.13, 0.09, 0.011, "sine", i % 2 ? 0.86 : 1.2); } },
  /** Crickets, taking turns. */
  stars: { from: 180, to: 600, loud: 0.009, every: [650, 1500], also: () => { const f = 4100 + Math.random() * 350; for (let i = 0; i < 4; i++) tone(f, i * 0.055, 0.035, 0.007, "triangle"); } },
  /** So hot it sings: crickets in the long grass, all day. */
  hot: { from: 300, to: 1100, loud: 0.01, every: [900, 1900], also: () => { const f = 3700 + Math.random() * 500; for (let i = 0; i < 9; i++) tone(f, i * 0.06, 0.045, 0.006, "triangle"); } },
  /** Hardly a sound, but for ice. */
  frost: { from: 140, to: 480, loud: 0.012, every: [1500, 3600], also: () => { const f = 2300 + Math.random() * 1700; tone(f, 0, 0.7, 0.012); tone(f * 1.5, 0.09, 0.6, 0.007); } },
  /** Rain on a blanket roof, and wind round it. */
  storm: { from: 260, to: 3400, loud: 0.034, every: [700, 2200], also: () => { hiss(0, 1.6, 0.03, 260, 720, 1.4); for (let i = 0; i < 4; i++) tone(170 + Math.random() * 90, Math.random() * 0.6, 0.06, 0.018, "triangle", 0.7); } },
  /** A long low roar, a very long way off. */
  tornado: { from: 40, to: 420, loud: 0.07, every: [1400, 3200], also: () => { hiss(0, 2.4, 0.05, 110, 260, 1); hiss(0.4, 1.5, 0.025, 300, 760, 1.4); } },
  /** Snow makes a hush. */
  snow: { from: 120, to: 520, loud: 0.02, every: [2600, 5200], also: () => { hiss(0, 1.8, 0.012, 380, 760, 1.6); } },
  /** Wind that comes and goes, and whistles a little round the corners. */
  wind: { from: 160, to: 780, loud: 0.034, every: [1300, 3000], also: () => { hiss(0, 1.5 + Math.random(), 0.05, 260, 900, 1.4); tone(520 + Math.random() * 160, 0.2, 1.3, 0.004, "sine", 1.25); } },
  /** Fog swallows everything: a hush, a drip, and an owl who can't see either. */
  fog: { from: 100, to: 360, loud: 0.016, every: [2600, 6000], also: () => { if (Math.random() < 0.6) plip(0, 0.02); else { tone(392, 0, 0.32, 0.012, "sine", 0.94); tone(370, 0.42, 0.6, 0.014, "sine", 0.9); } } },
  /** A crowd finding its place: a murmur, and somebody starting to clap. */
  terrace: { from: 220, to: 720, loud: 0.028, every: [2600, 5200], also: () => { if (Math.random() < 0.45) for (const t of CHANT) hiss(t, 0.07, 0.02, 1400, 800, 0.8); else tone(note(Math.floor(Math.random() * 4), 220), 0, 0.7, 0.006, "triangle", 1.03); } },
  /** The same crowd with something to shout about. */
  match: { from: 200, to: 1050, loud: 0.05, every: [2000, 4400], also: () => { if (Math.random() < 0.5) hiss(0, 1.5, 0.035, 480, 850, 0.8); else [4, 5, 7, 5].forEach((s, i) => tone(note(s, 220), i * 0.4, 0.5, 0.011, "triangle", 1.01)); } },
  /** People going home. */
  after: { from: 180, to: 460, loud: 0.02, every: [3200, 6800], also: () => { if (Math.random() < 0.5) hiss(0, 0.9, 0.012, 500, 260, 0.9); else [4, 2, 0].forEach((s, i) => tone(note(s, 196), i * 0.6, 0.8, 0.007, "triangle", 0.99)); } },
} satisfies Record<string, Bed>;
export type Air = keyof typeof AIR;
export type Weather = Exclude<Air, "terrace" | "match" | "after">;
/** Returns a way to stop it. */
export function ambience(kind: Air) {
  const air: Bed = AIR[kind];
  let bed: { s: AudioBufferSourceNode; g: GainNode } | null = null;
  const go = () => {
    const a = document.hidden ? null : audio();
    if (a && !bed) {
      const s = a.createBufferSource(), high = a.createBiquadFilter(), low = a.createBiquadFilter(), g = a.createGain();
      s.buffer = noise;
      s.loop = true;
      high.type = "highpass";
      high.frequency.value = air.from;
      low.type = "lowpass";
      low.frequency.value = air.to;
      g.gain.setValueAtTime(0.0001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(air.loud, a.currentTime + 2.5);
      s.connect(high).connect(low).connect(g).connect(out);
      s.start();
      bed = { s, g };
    }
    if (a && a.state === "running") air.also();
    timer = setTimeout(go, air.every[0] + Math.random() * (air.every[1] - air.every[0]));
  };
  let timer = setTimeout(go, 400);
  return () => {
    clearTimeout(timer);
    if (!bed || !ctx) return;
    bed.g.gain.cancelScheduledValues(ctx.currentTime);
    bed.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    bed.s.stop(ctx.currentTime + 1.5);
  };
}

/** A few slow notes now and then, sleepier after dark. Never loops, never nags. */
export function music(night: boolean) {
  let step = 5, stop = false;
  const go = () => {
    if (stop) return;
    if (!document.hidden && ctx?.state === "running") {
      for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
        step = Math.max(0, Math.min(9, step + Math.floor(Math.random() * 5) - 2));
        pluck(note(step, night ? 262 : 330), i * (night ? 0.62 : 0.42), 0.035);
      }
      if (!night && Math.random() < 0.4) for (let i = 0; i < 3; i++) tone(2900 + Math.random() * 500, 1.6 + i * 0.13, 0.09, 0.012, "sine", 1.25); // a bird
    }
    timer = setTimeout(go, 3200 + Math.random() * 3600);
  };
  let timer = setTimeout(go, 1500);
  return () => {
    stop = true;
    clearTimeout(timer);
  };
}
