import { keepAwake, rouse } from "./audio";

/** A cute babble voice made on the device (no recordings, no server): each syllable of a line
 *  becomes a tiny sung chirp. Every Fini has its own pitch and wobble, so Nimbus always sounds like Nimbus. */
let ctx: AudioContext | null = null;
const MUTE_KEY = "fini.voice.muted";
export const voiceMuted = () => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } };
export const setVoiceMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* blocked */ } };
/** The one the voice and the packs share. Made at the first tap, so that later sounds are allowed. */
export const voiceAudio = () => (voiceMuted() || typeof AudioContext === "undefined" ? null : (ctx ??= new AudioContext()));
keepAwake(voiceAudio);

/** A Fini's voice: base pitch 330–620 Hz and a little personality, all from the token id. */
export function voiceFor(tokenId: number) {
  let h = Math.imul(tokenId ^ 0x9e3779b9, 2654435761) >>> 0;
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) % 1000) / 1000;
  return { base: 330 + r() * 290, wobble: 0.08 + r() * 0.12, speed: 0.065 + r() * 0.035, round: r() > 0.5 };
}

type Note = { at: number; len: number; f: number; to: number };
/** The tune of a line, in seconds: a chirp for each syllable, a breath between words and a longer one after a comma or full
 *  stop. `within` is how long the words are on show, in ms: it slows down or hurries a little so the two end together. */
export function tune(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy", within?: number): { notes: Note[]; long: number } {
  const v = voiceFor(tokenId), lift = mood === "happy" ? 1.08 : mood === "sad" ? 0.86 : 1, notes: Note[] = [];
  let t = 0, i = 0;
  for (const word of text.toLowerCase().split(/\s+/)) {
    for (const s of word.match(/[aeiouy]+|\d|[!?]/g) ?? []) {
      const vowel = "aeiouy".indexOf(s[0]), ask = s === "?", shout = s === "!";
      const f = v.base * lift * (1 + (vowel >= 0 ? (vowel - 2.5) * v.wobble * 0.5 : 0)) * (ask ? 1.35 : shout ? 1.2 : 1) * (i++ % 3 === 2 ? 1.06 : 1);
      const len = v.speed * 1.45 * (shout || ask ? 1.6 : 1); // a bit slower than it could, easier to follow
      notes.push({ at: t, len, f, to: f * (ask ? 1.3 : 0.92) });
      t += len + 0.03;
    }
    t += /[.!?…]["'”’)]*$/.test(word) ? 0.22 : /[,;:]$/.test(word) ? 0.14 : 0.05;
  }
  const last = notes[notes.length - 1], long = last ? last.at + last.len : 0;
  const pace = within && long ? Math.min(1.7, Math.max(0.7, within / 1000 / long)) : 1;
  return { notes: notes.map((n) => ({ ...n, at: n.at * pace, len: n.len * Math.min(1.25, pace) })), long: long * pace };
}

let now: GainNode | null = null;
/** Stop talking, this instant. */
export function hush() {
  if (!now || !ctx) return;
  const g = now;
  now = null;
  g.gain.cancelScheduledValues(ctx.currentTime);
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
  setTimeout(() => g.disconnect(), 120);
}

/** Speak a line as babble, in place of anything still being said. Returns how long it lasts in ms. Quietly does nothing if sound is blocked. */
export function babble(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy", within?: number): number {
  const { notes, long } = tune(text, tokenId, mood, within), ms = long * 1000 + 150;
  hush();
  const a = notes.length ? voiceAudio() : null;
  if (!a) return ms;
  try {
    rouse(a);
    const out = a.createGain(), from = a.currentTime + 0.03, round = voiceFor(tokenId).round;
    out.gain.value = 0.16;
    out.connect(a.destination);
    now = out;
    for (const { at, len, f, to } of notes) {
      const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(), t = from + at;
      o.type = round ? "sine" : "triangle";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(to, t + len);
      lp.type = "lowpass"; lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.95);
      o.connect(lp).connect(g).connect(out);
      o.start(t); o.stop(t + len);
    }
  } catch { /* no audio on this device */ }
  return ms;
}

/** Finis talk in cute beeps and babble, never real words, so it stays sweet; the words go in the speech bubble. */
export function speakCute(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy", within?: number): number {
  return babble(text, tokenId, mood, within);
}
