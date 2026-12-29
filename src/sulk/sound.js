// All the sound, made here as it plays: a music box, soft strings, a drum when the Big Sulk comes. No recordings.
let ac = null, out, wet, on = false, nextAt = 0, beat = 0, mode = "storm", bar = 0;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SONG = {
  storm: { tempo: 0.27, chords: [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64]] },
  sunny: { tempo: 0.23, chords: [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]] },
  boss: { tempo: 0.185, chords: [[50, 57, 62, 65, 69], [50, 56, 62, 65, 68], [46, 53, 58, 62, 65], [45, 52, 57, 61, 67]] },
  party: { tempo: 0.19, chords: [[50, 57, 62, 66, 69], [55, 59, 62, 67, 71], [57, 61, 64, 69, 73], [50, 57, 62, 66, 74]] },
};
const PATTERN = [0, 2, 3, 4, 3, 2, 4, 3];
function tone(f, at, { long = 0.6, loud = 0.05, type = "sine", soft = 0.004, to = 0, cut = 0, echo = 0.5 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + long);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + soft); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  let last = o; if (cut) { const l = ac.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = cut; o.connect(l); last = l; }
  last.connect(g); g.connect(out); if (echo) { const s = ac.createGain(); s.gain.value = echo; g.connect(s); s.connect(wet); } o.start(at); o.stop(at + long + 0.05);
}
const bell = (n, at, loud) => { tone(hz(n), at, { long: 1.1, loud }); tone(hz(n) * 3.98, at, { long: 0.28, loud: loud * 0.3 }); };
export function toggle() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const v = ac.createGain(); v.gain.value = 0.9; out.connect(v); v.connect(ac.destination); wet = ac.createConvolver(); const n = ac.sampleRate * 2.4, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } wet.buffer = b; const w = ac.createGain(); w.gain.value = 0.32; wet.connect(w); w.connect(out); }
  on = !on; if (on) { ac.resume().catch(() => {}); nextAt = ac.currentTime + 0.1; } else ac.suspend().catch(() => {});
  return on;
}
/** Called every frame: keeps the next quarter of a second of music ready. */
export function music(want) {
  if (!on || ac.state !== "running") return;
  if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
  while (nextAt < ac.currentTime + 0.25) {
    if (beat % 8 === 0) { mode = want; bar++; }
    const s = SONG[mode], ch = s.chords[bar % 4], b = beat % 8, long = s.tempo * 8;
    if (b === 0) for (const n of ch.slice(1, 4)) { tone(hz(n), nextAt, { long: long * 1.25, loud: 0.022, type: "sawtooth", soft: long * 0.35, cut: mode === "boss" ? 900 : 1300 }); tone(hz(n) * 1.004, nextAt, { long: long * 1.25, loud: 0.016, type: "sawtooth", soft: long * 0.4, cut: 1100 }); }
    if (b === 0 || (b === 4 && mode !== "storm")) tone(hz(ch[0] - 12), nextAt, { long: s.tempo * 3.4, loud: 0.1, type: "triangle", echo: 0.1 });
    if (mode !== "storm" || b % 2 === 0) bell(ch[PATTERN[b]] + 12, nextAt, 0.03 + (b === 0) * 0.012);
    if (bar % 2 && [0, 3, 6].includes(b) && mode !== "boss") bell(ch[[4, 3, 2][b / 3]] + 24, nextAt, 0.022);
    if (mode === "boss" && [0, 3, 4, 6].includes(b)) tone(b === 0 ? 92 : 74, nextAt, { long: 0.38, loud: b ? 0.13 : 0.24, to: 38, echo: 0.4 });
    if (mode === "party" && b % 2) tone(hz(ch[3] + 12), nextAt, { long: 0.09, loud: 0.02, type: "triangle" });
    nextAt += s.tempo; beat++;
  }
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; let step = 0;
const now = () => ac.currentTime; let waved = -9, hush = 0;
export const sfx = {
  hit: () => on && tone(hz(74 + SCALE[step++ % 5]), now(), { long: 0.09, loud: 0.018, type: "triangle", echo: 0.2 }),
  cheer: () => { if (!on) return; const k = SCALE[step++ % 6]; [0, 4, 7].forEach((n, i) => bell(74 + k + n, now() + i * 0.05, 0.05)); },
  wet: () => on && tone(420, now(), { long: 0.5, loud: 0.07, to: 130 }),
  // A soft hum, a new note each time. Mash the button and it gets quieter, never louder.
  wave: () => { if (!on || now() - waved < 0.22) return; hush = now() - waved < 1.5 ? Math.min(6, hush + 1) : 0; waved = now(); tone(hz(62 + SCALE[step++ % 5]), waved, { long: 0.55, loud: 0.034 / (1 + hush * 0.8), soft: 0.05, cut: 900, echo: 0.8 }); },
  lost: () => on && [69, 65, 62, 57].forEach((n, i) => tone(hz(n), now() + i * 0.26, { long: 1.1, loud: 0.055, soft: 0.05, type: "triangle", cut: 1200, echo: 0.9 })),
  prize: () => on && [0, 4, 7, 12].forEach((n, i) => bell(78 + n, now() + 0.9 + i * 0.08, 0.04)),
  dry: () => on && [0, 5, 9].forEach((n, i) => bell(78 + n, now() + i * 0.06, 0.05)),
  count: (i) => { if (!on) return; tone(110, now(), { long: 0.3, loud: 0.22, to: 48, echo: 0.3 }); bell([74, 74, 79, 86][i] ?? 74, now(), 0.07); },
  wish: () => { if (!on) return; for (let i = 0; i < 16; i++) bell(62 + SCALE[i % 8] + (i > 7 ? 12 : 0), now() + i * 0.09, 0.05); [50, 57, 62, 66, 69, 74].forEach((n) => tone(hz(n), now() + 1.7, { long: 2.6, loud: 0.05, type: "sawtooth", soft: 0.02, cut: 2200 })); tone(70, now() + 1.7, { long: 1, loud: 0.35, to: 30 }); },
  thunder: () => { if (!on) return; const n = ac.sampleRate * 2.2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.4; const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; l.type = "lowpass"; l.frequency.setValueAtTime(420, now()); l.frequency.exponentialRampToValueAtTime(50, now() + 2); g.gain.value = 0.75; s.connect(l).connect(g).connect(out); s.start(); },
  special: () => on && [0, 2, 4, 7, 9, 12, 16, 19].forEach((n, i) => bell(74 + n, now() + i * 0.045, 0.055)),
  sun: () => on && [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bell(62 + n, now() + i * 0.11, 0.08)),
};
