import { SPY, BOSS } from "./names.js";
// All the sound, made here as it plays. No recordings, no voices: each Finiboo talks in little notes of its own.
let ac = null, out, wet, on = true, mode = "", nextAt = 0, beat = 0, quiet = 1;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export const isOn = () => on;
export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    wet = ac.createConvolver(); const n = ac.sampleRate * 1.8, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    wet.buffer = b; const g = ac.createGain(); g.gain.value = .35; wet.connect(g); g.connect(out);
  }
  if (on) ac.resume().catch(() => {});
  loadTape();
}
/** The tape's voice: a real recording, cut into its lines. */
let tape = null, tapeData = null, speaking = null; const tapeFile = fetch(new URL("tape.json", import.meta.url)).then((r) => r.json()).then((d) => { tapeData = d; }).catch(() => {});
async function loadTape() { await tapeFile; if (!tapeData || tape) return; const s = atob(tapeData.mp3), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); tape = await new Promise((yes) => ac.decodeAudioData(b.buffer, yes, () => yes(null))); }
/** Plays one line and says how long it lasts, or 0 if it can't be heard. */
export function line(i) { hushVoice(); if (!ac || !on || !tape || (ac.state !== "running" && !window.FILM)) return 0; const [a, b] = tapeData.at[i], s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = .85; s.buffer = tape; s.connect(g); g.connect(out); s.start(0, a, b - a); speaking = s; return b - a; }
export function hushVoice() { try { speaking?.stop(); } catch {} speaking = null; }
export function toggle() { on = !on; if (ac) (on ? ac.resume() : ac.suspend()).catch(() => {}); return on; }
/** Quiet while the page is hidden. */
export function pause(away) { if (ac && on) (away ? ac.suspend() : ac.resume()).catch(() => {}); }
function tone(f, at, { long = .5, loud = .05, type = "sine", soft = .005, to = 0, cut = 0, echo = .5 } = {}) {
  if (!ac || !on) return;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + long);
  g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(loud, at + soft); g.gain.exponentialRampToValueAtTime(.0001, at + long);
  let last = o; if (cut) { const l = ac.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = cut; o.connect(l); last = l; }
  last.connect(g); g.connect(out); if (echo) { const s = ac.createGain(); s.gain.value = echo; g.connect(s); s.connect(wet); }
  o.start(at); o.stop(at + long + .05);
}
const bell = (n, at, loud) => { tone(hz(n), at, { long: 1.2, loud }); tone(hz(n) * 3.98, at, { long: .25, loud: loud * .3 }); };
const pluck = (n, at, loud) => tone(hz(n), at, { long: .32, loud, type: "triangle", cut: 1500, echo: .35 });
const brush = (at, loud) => { if (!ac || !on) return; const n = ac.sampleRate * .09, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = "highpass"; h.frequency.value = 5000; g.gain.value = loud; s.buffer = b; s.connect(h); h.connect(g); g.connect(out); s.start(at); };
const t = () => ac.currentTime;
/** The tunes: a slow one for being alone, a sneaky walking bass, a waltz, a clock, and one for the heart. */
const TUNES = {
  alone: { step: .62, play: (b, at, q) => { const c = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]][(b >> 2) % 4]; if (b % 4 === 0) pluck(c[0] - 12, at, .09 * q); bell(c[[0, 1, 2, 1][b % 4]] + 12, at, .03 * q); } },
  sneak: { step: .27, play: (b, at, q) => { const w = [45, 0, 48, 0, 50, 0, 51, 52, 45, 0, 43, 0, 40, 0, 43, 44]; const n = w[b % 16]; if (n) pluck(n, at, .15 * q); if (b % 4 === 2) brush(at, .07 * q); if (b % 32 === 12) bell(76, at, .025 * q); if (b % 32 === 14) bell(75, at, .025 * q); if (b % 32 === 28) bell(69, at, .025 * q); } },
  waltz: { step: .34, play: (b, at, q) => { const c = [[50, 65, 69], [55, 65, 71], [48, 64, 67], [53, 64, 69], [46, 62, 65], [52, 62, 68], [45, 60, 64], [45, 61, 67]][Math.floor(b / 3) % 8]; if (b % 3 === 0) pluck(c[0], at, .14 * q); else { pluck(c[1], at, .045 * q); pluck(c[2], at, .045 * q); } const m = [77, 0, 76, 74, 0, 0, 72, 0, 71, 69, 0, 0, 70, 0, 74, 76, 0, 74, 72, 0, 0, 73, 0, 0][b % 24]; if (m) bell(m, at, .04 * q); } },
  clock: { step: .5, play: (b, at, q) => { tone(b % 2 ? 1500 : 1900, at, { long: .04, loud: .05 * q, type: "square", cut: 3000, echo: .3 }); if (b % 8 === 0) tone(hz(33), at, { long: 3.6, loud: .1 * q, type: "sawtooth", cut: 260, soft: .5 }); } },
  chase: { step: .125, play: (b, at, q) => { const r = [45, 45, 48, 43][(b >> 4) % 4], w = [0, 12, 7, 12, 0, 12, 10, 7]; pluck(r + w[b % 8], at, (b % 4 ? .07 : .13) * q); if (b % 4 === 2) brush(at, .08 * q); if (b % 8 === 0) tone(62, at, { long: .12, loud: .16 * q, to: 42, echo: .05 }); const m = [76, 0, 75, 76, 0, 72, 0, 69, 0, 0, 71, 72, 0, 74, 0, 71][b % 16]; if (m && (b >> 5) % 2) bell(m, at, .026 * q); } },
  coup: { step: .44, play: (b, at, q) => { const c = [[38, 57, 60, 65], [37, 55, 58, 64], [36, 55, 60, 63], [33, 55, 61, 64]][(b >> 3) % 4]; if (b % 8 === 0) tone(hz(c[0]), at, { long: 3.4, loud: .1 * q, type: "sawtooth", cut: 320, soft: .3 }); if (b % 2) pluck(c[1 + (b >> 1) % 3], at, .05 * q); if (b % 8 === 4) bell(c[3] + 12, at, .025 * q); } },
  morning: { step: .3, play: (b, at, q) => { const c = [[48, 64, 67, 72], [53, 65, 69, 72], [50, 65, 69, 74], [55, 65, 71, 74]][(b >> 3) % 4]; if (b % 8 === 0) pluck(c[0], at, .12 * q); if (b % 8 === 4) pluck(c[0] + 7, at, .06 * q); if (b % 2) pluck(c[1 + (b >> 1) % 3], at, .04 * q); const m = [79, 0, 0, 76, 0, 74, 72, 0, 77, 0, 0, 76, 0, 0, 72, 0][b % 16]; if (m) bell(m, at, .03 * q); } },
  heart: { step: .5, play: (b, at, q) => { const c = [[53, 60, 64, 69], [52, 59, 62, 67], [50, 57, 60, 65], [55, 59, 65, 69]][(b >> 3) % 4]; if (b % 8 === 0) for (const n of c) tone(hz(n), at, { long: 4.4, loud: .022 * q, type: "sawtooth", cut: 900, soft: 1.2 }); if (b % 2 === 0) bell(c[[3, 1, 2, 1][(b >> 1) % 4]] + 12, at, .028 * q); } },
};
export const tune = (m) => { if (m !== mode) { mode = m; beat = 0; if (ac) nextAt = t() + .08; } };
export const hush = (q) => { quiet = q; };
export function music() { if (!ac || !on || (ac.state !== "running" && !window.FILM) || !TUNES[mode]) return; if (nextAt < t()) nextAt = t() + .05; while (nextAt < t() + .2) { TUNES[mode].play(beat++, nextAt, quiet); nextAt += TUNES[mode].step; } }
const VOICE = { [SPY]: [72, "triangle"], [BOSS]: [57, "triangle"], Doorman: [45, "sawtooth"], Tape: [52, "square"], Tiara: [72, "triangle"], Jeni: [62, "triangle"], Regal: [48, "triangle"], Prince: [79, "triangle"], Montague: [50, "sawtooth"], Newsreader: [64, "square"], Senator: [41, "sawtooth"] };
export function speak(who, text) { if (!ac || !on || !VOICE[who]) return; const [n, type] = VOICE[who], words = text.replace(/[^a-z ]/gi, ""); let at = t() + .02; for (let i = 0; i < Math.min(words.length, 100); i += 2) { const c = words.charCodeAt(i); if (words[i] !== " ") tone(hz(n + [0, 2, 4, 7, 5][c % 5]), at, { long: .075, loud: .035, type, cut: 1700, echo: .12 }); at += .062; } }
const hiss = (at, long, loud, from, to) => { const n = ac.sampleRate * long, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "bandpass"; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long); g.gain.value = loud; s.buffer = b; s.connect(f); f.connect(g); g.connect(out); s.start(at); };
const go = (f) => () => { if (ac && on) f(t()); };
export const sfx = {
  tap: go((a) => pluck(76, a, .05)), glow: go((a) => { bell(81, a, .05); bell(84, a + .09, .05); }), lid: go((a) => { bell(88, a, .04); tone(600, a, { long: .1, loud: .05, to: 900 }); }),
  honey: go((a) => [0, 4, 7, 12, 16].forEach((n, i) => bell(69 + n, a + i * .08, .06))),
  stuck: go((a) => { tone(300, a, { long: .5, loud: .16, to: 70, type: "triangle" }); tone(180, a + .3, { long: .35, loud: .1, to: 320, type: "triangle" }); }),
  empty: go((a) => [64, 63, 62].forEach((n, i) => pluck(n, a + i * .18, .08))),
  key: go((a) => { bell(91, a, .05); bell(96, a + .07, .05); }), caught: go((a) => { tone(hz(75), a, { long: .5, loud: .09, type: "triangle" }); tone(hz(76), a, { long: .5, loud: .07, type: "triangle" }); }),
  buzz: go((a) => { for (const d of [0, .22]) tone(72, a + d, { long: .16, loud: .15, type: "square", cut: 420, echo: .1 }); }),
  tick: (near) => ac && on && tone(700 + near * 900, t(), { long: .035, loud: .03 + near * .07, type: "square", cut: 3500, echo: .2 }),
  pin: go((a) => { tone(120, a, { long: .25, loud: .25, to: 60 }); bell(81, a, .07); }),
  open: go((a) => { tone(70, a, { long: 1.4, loud: .2, to: 42, type: "sawtooth", cut: 500 }); [57, 61, 64, 69].forEach((n, i) => bell(n + 12, a + .4 + i * .1, .05)); }),
  strike: go((a) => { for (let i = 0; i < 4; i++) { bell(57, a + i * .75, .12); tone(hz(45), a + i * .75, { long: 1.4, loud: .1 }); } }),
  light: go((a) => tone(1200, a, { long: .05, loud: .15, type: "square", echo: .6 })),
  shove: go((a) => { hiss(a, .34, .5, 380, 900); tone(120, a, { long: .32, loud: .16, to: 210, type: "triangle", echo: .1 }); tone(230, a + .2, { long: .3, loud: .08, to: 480 }); }),
  domino: go((a) => { tone(260, a, { long: .22, loud: .12, to: 640, type: "sine" }); }),
  oof: go((a) => { tone(140, a, { long: .25, loud: .3, to: 60, type: "triangle" }); hiss(a, .15, .35, 600, 200); }),
  seen: go((a) => { bell(76, a, .045); bell(83, a + .08, .045); }),
  spark: (n) => go((a) => [0, 4, 7, 12].slice(0, 2 + Math.min(2, n >> 1)).forEach((k, i) => bell(72 + n * 2 + k, a + i * .06, .05)))(),
  rival: go((a) => { bell(71, a, .03); bell(68, a + .1, .03); }),
  press: go((a) => { hiss(a, .05, .7, 1800, 900); tone(90, a, { long: .08, loud: .2, type: "square", cut: 400 }); }),
  boom: go((a) => { hiss(a, 1.1, 1, 700, 90); tone(95, a, { long: .7, loud: .3, to: 34 }); }),
  snap: go((a) => { hiss(a, .05, .35, 5200, 3000); hiss(a + .07, .06, .25, 3800, 2400); }),
  heart: go((a) => { tone(58, a, { long: .16, loud: .3, to: 44 }); tone(54, a + .2, { long: .18, loud: .22, to: 40 }); }),
  cheer: go((a) => { for (let i = 0; i < 16; i++) hiss(a + i * .055 + Math.random() * .03, .05, .16, 2200, 1500); }),
  toss: go((a) => tone(420, a, { long: .12, loud: .02, to: 760, echo: .1 })),
  catch: (worth, combo) => go((a) => { const n = [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, Math.floor(combo / 2))] + 72; if (worth > 9) { [0, 4, 7, 12].forEach((k, i) => bell(n + k, a + i * .045, .055)); } else { bell(n + (worth > 1 ? 7 : 0), a, worth > 1 ? .055 : .035); tone(2400, a, { long: .04, loud: .02, type: "triangle", echo: .1 }); } })(),
  combo: (m) => go((a) => [0, 5, 9].forEach((n, i) => pluck(60 + m * 2 + n, a + i * .05, .08)))(),
  clink: go((a) => { tone(1500, a, { long: .06, loud: .03, type: "triangle" }); tone(1150, a + .08, { long: .05, loud: .02, type: "triangle" }); }),
  flop: go((a) => { hiss(a, .2, .5, 700, 180); [64, 60, 55].forEach((n, i) => pluck(n, a + .1 + i * .1, .1)); }),
  pour: go((a) => { for (let i = 0; i < 12; i++) tone(500 + i * 45 + Math.random() * 120, a + i * .06, { long: .06, loud: .03, to: 900 + i * 40 }); }),
  crunch: go((a) => { for (let i = 0; i < 4; i++) hiss(a + i * .045, .04, .4, 2600 - i * 300, 1200); }),
  hum: (n) => go((a) => { tone(hz(n), a, { long: .3, loud: .05, type: "triangle", cut: 1300, soft: .04, echo: .5 }); })(),
  step: go((a) => { hiss(a, .04, .12, 1500, 700); tone(190, a, { long: .05, loud: .03, to: 120, type: "triangle", echo: .4 }); }),
  tummy: go((a) => { for (let i = 0; i < 5; i++) tone(70 + i % 2 * 34, a + i * .13, { long: .2, loud: .15, to: 52 + i * 9, type: "sawtooth", cut: 260, soft: .03, echo: .05 }); }),
  splash: go((a) => { hiss(a, .3, .4, 1400, 3200); for (let i = 0; i < 5; i++) tone(700 + i * 160, a + .05 + i * .05, { long: .05, loud: .025, to: 1200 + i * 90 }); }),
  buzz: go((a) => { for (let i = 0; i < 3; i++) tone(120, a + i * .07, { long: .05, loud: .03, type: "square", cut: 1800 }); }),
  scrape: go((a) => { hiss(a, .16, .5, 500, 900); tone(130, a, { long: .1, loud: .05, type: "square", cut: 300 }); }),
  pop: go((a) => { tone(220, a, { long: .12, loud: .2, to: 620, type: "triangle" }); hiss(a, .08, .4, 900, 400); }),
  thud: go((a) => { tone(110, a, { long: .2, loud: .3, to: 48 }); hiss(a, .14, .5, 420, 140); }),
  paper: go((a) => { hiss(a, .3, .3, 2400, 4200); }),
  click: go((a) => tone(1900, a, { long: .03, loud: .07, type: "square", cut: 4000, echo: .4 })),
  squeak: go((a) => { tone(620, a, { long: .09, loud: .16, to: 1900, type: "triangle", echo: .15 }); tone(1500, a + .1, { long: .13, loud: .1, to: 700, type: "triangle", echo: .15 }); hiss(a, .05, .5, 900, 400); }),
  up: go((a) => tone(260, a, { long: .09, loud: .035, to: 520, type: "triangle", echo: .1 })),
  away: go((a) => { tone(540, a, { long: .3, loud: .07, to: 150, type: "sawtooth", cut: 1200 }); }),
  meow: go((a) => { tone(700, a, { long: .16, loud: .09, to: 1050, type: "sawtooth", cut: 1900, soft: .04 }); tone(1050, a + .16, { long: .3, loud: .08, to: 520, type: "sawtooth", cut: 1700, soft: .02 }); }),
  ring: go((a) => { for (let i = 0; i < 8; i++) bell(i % 2 ? 88 : 85, a + i * .07, .03); }),
  jingle: go((a) => { [60, 60, 67, 65, 72].forEach((n, i) => { pluck(n, a + [0, .12, .24, .42, .54][i], .12); bell(n + 12, a + [0, .12, .24, .42, .54][i], .035); }); }),
  gasp: go((a) => { hiss(a, .35, .5, 500, 2600); for (const n of [300, 380, 470]) tone(n, a + .03, { long: .3, loud: .03, to: n * 1.5, type: "triangle", soft: .08 }); }),
  laugh: go((a) => { for (let p = 0; p < 9; p++) { const f = 170 + Math.random() * 300, s = a + Math.random() * .22, n = 4 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(f * (1.15 - i * .05), s + i * .15, { long: .12, loud: .03 * (1 - i / (n + 2)), to: f * (.85 - i * .04), type: "sawtooth", cut: 1300, soft: .015 }); } for (let i = 0; i < 14; i++) hiss(a + .35 + i * .06 + Math.random() * .03, .05, .06, 2200, 1500); }),
  murmur: go((a) => { for (let i = 0; i < 12; i++) tone(120 + Math.random() * 130, a + Math.random() * .8, { long: .16, loud: .022, type: "sawtooth", cut: 600, soft: .04 }); }),
  gavel: go((a) => { for (const d of [0, .22]) { tone(210, a + d, { long: .12, loud: .35, to: 90, type: "triangle" }); hiss(a + d, .06, .6, 1400, 500); } }),
  phew: go((a) => hiss(a, .5, .28, 1500, 500)),
  sting: go((a) => { [51, 57, 60, 66].forEach((n) => tone(hz(n), a, { long: 1.5, loud: .055, type: "sawtooth", cut: 1300, soft: .02 })); }),
  claps: go((a) => { for (let i = 0; i < 44; i++) hiss(a + i * .055 + Math.random() * .04, .05, .15, 2300, 1500); }),
  creak: go((a) => tone(150, a, { long: .32, loud: .06, to: 240, type: "sawtooth", cut: 700, soft: .05 })),
  snore: go((a) => { hiss(a, .8, .16, 300, 700); tone(80, a, { long: .7, loud: .05, to: 60, type: "sawtooth", cut: 240, soft: .2 }); }),
  boing: go((a) => tone(160, a, { long: .4, loud: .16, to: 620 })),
};
