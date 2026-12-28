/** The sound of CRUMBS: every voice is the one that Finiboo has on the site, and the rest is made here from noise and notes. Nothing is recorded or bought. */
import { tune, voiceFor } from "../../src/lib/finiBabble";
import { CAST, FPS, SHOTS, starts } from "./episode";

const RATE = 48000, END = 4.2, LONG = starts[starts.length - 1] + SHOTS[SHOTS.length - 1].long + END;
const at = (name: string, t = 0) => starts[SHOTS.findIndex((s) => s.name === name)] + t;

async function make() {
  const a = new OfflineAudioContext(2, Math.ceil(LONG * RATE), RATE), master = a.createDynamicsCompressor(), hall = a.createConvolver(), wet = a.createGain();
  master.threshold.value = -14; master.ratio.value = 4; master.connect(a.destination);
  const ir = a.createBuffer(2, RATE * 1.8, RATE);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / RATE / 0.38); }
  hall.buffer = ir; wet.gain.value = 0.22; hall.connect(wet).connect(master);
  const noise = a.createBuffer(1, RATE * 6, RATE), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const music = a.createGain(); music.connect(master); music.connect(hall);

  const note = (t: number, f: number, long: number, loud: number, type: OscillatorType = "triangle", attack = 0.01, to = f, bright = 2400, out: AudioNode = music) => {
    const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + long);
    lp.type = "lowpass"; lp.frequency.value = bright;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + long + 0.02);
  };
  const hiss = (t: number, long: number, loud: number, type: BiquadFilterType, f: number, to = f, q = 0.8, attack = 0.005) => {
    const s = a.createBufferSource(), g = a.createGain(), w = a.createBiquadFilter();
    s.buffer = noise; w.type = type; w.Q.value = q; w.frequency.setValueAtTime(f, t); if (to !== f) w.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(w).connect(g); g.connect(master); g.connect(hall); s.start(t, (t * 1.7) % 3); s.stop(t + long + 0.02);
  };
  /** The organ that tells you something terrible has happened. */
  const organ = (t: number, chord: number[], long: number, loud = 0.075) => { for (const f of chord) for (const [k, v] of [[1, 1], [2, 0.5], [3, 0.22], [4, 0.14]]) note(t, f * k, long, loud * v, "sawtooth", 0.02, f * k, 1700); note(t, chord[0] / 2, long, loud * 2.2, "sine", 0.01); };
  const thunder = (t: number, loud = 0.5) => { hiss(t + 0.05, 0.25, loud * 0.7, "lowpass", 1800, 300); hiss(t + 0.1, 2.6, loud, "lowpass", 240, 60, 0.7, 0.05); };
  const slap = (t: number, k: number) => { hiss(t - 0.16 * k, 0.16 * k, 0.16, "bandpass", 500, 2600 / k, 1.4, 0.1 * k); hiss(t, 0.09 * k, 1.1, "highpass", 1500 / k, 700 / k); hiss(t, 0.2 * k, 0.7, "bandpass", 900 / k, 400 / k, 0.6); note(t, 190 / k, 0.16 * k, 0.7, "sine", 0.003, 60 / k); };
  const heart = (t: number, loud = 0.5) => { note(t, 62, 0.16, loud, "sine", 0.01, 42); note(t + 0.23, 56, 0.2, loud * 0.75, "sine", 0.01, 38); };
  const gasp = (t: number, n = 5) => { for (let i = 0; i < n; i++) { const f = 420 + i * 97; note(t + i * 0.035, f, 0.34, 0.07, "triangle", 0.05, f * 1.7, 2600, master); } hiss(t, 0.38, 0.16, "bandpass", 1200, 3200, 1.2, 0.12); };

  // Rain on the window, all the way through.
  const rain = a.createBufferSource(), rf = a.createBiquadFilter(), rg = a.createGain(); rain.buffer = noise; rain.loop = true; rf.type = "bandpass"; rf.frequency.value = 2600; rf.Q.value = 0.35; rg.gain.value = 0.013; rain.connect(rf).connect(rg).connect(master); rain.start(0); rain.stop(LONG);

  // A small, worried tune in D minor, plucked. It stops when things get serious.
  const D = 146.83, st = (n: number) => D * 2 ** (n / 12), quiet: [number, number][] = [[at("taste", 0.9), at("gasp", 0.6)], [at("staff", 1.5), at("stuck", 3.6)], [at("cough", 0.6), at("stand")], [at("royal", 5.2), LONG]];
  const line = [0, 7, 12, 7, 3, 7, 12, 7, -2, 5, 10, 5, 1, 5, 8, 5];
  for (let i = 0, t = 0.1; t < LONG; i++, t += 0.27) { if (quiet.some(([x, y]) => t >= x && t < y)) continue; note(t, st(line[i % 16]) , 0.3, 0.075, "triangle", 0.004, st(line[i % 16]), 1500); if (i % 8 === 0) note(t, st(line[i % 16] - 12), 1.2, 0.11, "sine", 0.01); if (i % 4 === 2) hiss(t, 0.05, 0.025, "highpass", 6000); }

  organ(at("crumbs", 0.02), [D, st(3), st(6)], 1.3); 
  hiss(at("taste", 0.98), 0.09, 0.3, "bandpass", 2300, 1500, 2); hiss(at("taste", 1.2), 0.08, 0.26, "bandpass", 2600, 1700, 2); hiss(at("taste", 1.42), 0.07, 0.22, "bandpass", 2300, 1500, 2);
  note(at("taste", 1.9), st(24), 1.1, 0.05, "sine", 0.3, st(25.5));
  organ(at("bought", 0.1), [D, st(3), st(6)], 1.1, 0.1); thunder(at("bought", 0.1), 0.45);
  organ(at("bought", 1.28), [st(-2), st(1), st(6)], 1.8, 0.12); thunder(at("bought", 1.3), 0.6);
  gasp(at("gasp", 0.05), 6); 
  hiss(at("oven", 0.0), 0.3, 0.05, "highpass", 4000);
  note(at("staff", 0.25), 70, 0.4, 0.5, "sine", 0.005, 40);
  for (const t of [0.15, 1.0]) heart(at("silence", t), 0.6);
  slap(at("slap 1", 0.46), 1); slap(at("slap 2", 0.46), 1.05); slap(at("slap 3", 0.46 / 0.36), 2.3); organ(at("slap 3", 1.35), [D, st(3), st(6), st(12)], 1.3, 0.09);
  gasp(at("slap 1", 0.58), 4);
  note(at("stuck", 3.05), st(7), 0.5, 0.09, "sine", 0.02, st(5)); 
  organ(at("name", 0.28), [st(-7), st(0), st(5)], 1.7, 0.09);
  hiss(at("cough", 0.85), 0.12, 0.3, "bandpass", 700, 400, 1.5); hiss(at("cough", 1.1), 0.16, 0.34, "bandpass", 650, 350, 1.5);
  gasp(at("cough", 1.7), 5);
  organ(at("royal", 5.6), [D, st(3), st(6), st(9)], 1.6, 0.1); thunder(at("royal", 5.6), 0.55);
  for (let i = 0; i < 4; i++) heart(at("royal", 5.3 + i * 0.82), 0.65);
  note(at("royal", 5.4), st(12), 2.9, 0.06, "sawtooth", 2.4, st(24), 1400);
  // It cuts, and rings.
  const cut = at("royal", 8.35); organ(cut, [st(-12), D, st(3), st(6), st(12)], 2.6, 0.13); thunder(cut, 0.7);
  for (const [i, n] of [12, 15, 19, 24].entries()) note(cut + 1.5 + i * 0.13, st(n), 0.9, 0.09, "triangle", 0.005);

  // The voices. Louder than the site's, because phones are in kitchens.
  SHOTS.forEach((s, i) => s.lines.forEach((l) => {
    const v = voiceFor(CAST[l.who].id), out = a.createGain(), from = starts[i] + l.at; out.gain.value = 0.34; out.connect(master); out.connect(hall);
    for (const n of tune(l.text, CAST[l.who].id, l.mood, l.long * 1000).notes) {
      const deep = l.who === "marxboo" ? 0.62 : l.who === "regal" ? 0.8 : 1; // the two grand ones, a little lower than on the site
      note(from + n.at, n.f * deep, n.len, 1, v.round ? "sine" : "triangle", 0.012, n.to * deep, 2600, out);
      if (deep < 1) note(from + n.at, n.f * deep * 2, n.len, 0.25, "sine", 0.012, n.to * deep * 2, 2600, out);
    }
  }));

  const buf = await a.startRendering(), n = buf.length, l = buf.getChannelData(0), r = buf.getChannelData(1), v = new DataView(new ArrayBuffer(44 + n * 4));
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i]));
  const k = 0.93 / top, w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, l[i] * k * 32767, true); v.setInt16(46 + i * 4, r[i] * k * 32767, true); }
  let s = ""; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}
const script = { fps: FPS, cut: at("royal", 8.35), end: LONG, shots: SHOTS.map((s, i) => ({ name: s.name, start: starts[i], long: s.long, tint: s.tint, lines: s.lines.map((l) => ({ ...l, name: CAST[l.who].name, colour: CAST[l.who].colour, words: words(l.text, CAST[l.who].id, l.mood, l.long) })) })) };
/** When each word starts, so that the words can light up as they're said. */
function words(text: string, id: number, mood: "happy" | "calm" | "sad" | undefined, long: number) {
  const { notes } = tune(text, id, mood, long * 1000); let k = 0;
  return text.split(" ").map((w) => { const t = notes[Math.min(k, notes.length - 1)]?.at ?? 0; k += (w.toLowerCase().match(/[aeiouy]+|\d|[!?]/g) ?? []).length; return [w, t]; });
}
Object.assign(window, { wav: make, script });
