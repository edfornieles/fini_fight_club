/** A cute babble voice made on the device (no recordings, no server): each syllable of a line
 *  becomes a tiny sung chirp. Every Fini has its own pitch and wobble, so Nimbus always sounds like Nimbus. */
let ctx: AudioContext | null = null;
const MUTE_KEY = "fini.voice.muted";
export const voiceMuted = () => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } };
export const setVoiceMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* blocked */ } };

/** A Fini's voice: base pitch 330–620 Hz and a little personality, all from the token id. */
export function voiceFor(tokenId: number) {
  let h = Math.imul(tokenId ^ 0x9e3779b9, 2654435761) >>> 0;
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) % 1000) / 1000;
  return { base: 330 + r() * 290, wobble: 0.08 + r() * 0.12, speed: 0.065 + r() * 0.035, round: r() > 0.5 };
}

/** Speak a line as babble. Returns how long it lasts in ms. Quietly does nothing if sound is blocked. */
export function babble(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy"): number {
  const syllables = text.toLowerCase().match(/[aeiouy]+|[!?]/g) ?? [];
  const v = voiceFor(tokenId);
  const n = Math.min(28, syllables.length);
  const ms = n * v.speed * 1000 + 150;
  if (voiceMuted() || !n) return ms;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
    let t = ctx.currentTime + 0.03;
    const lift = mood === "happy" ? 1.08 : mood === "sad" ? 0.86 : 1;
    syllables.slice(0, n).forEach((s, i) => {
      const vowel = "aeiouy".indexOf(s[0]);
      const ask = s === "?" , shout = s === "!";
      const f = v.base * lift * (1 + (vowel >= 0 ? (vowel - 2.5) * v.wobble * 0.5 : 0)) * (ask ? 1.35 : shout ? 1.2 : 1) * (i % 3 === 2 ? 1.06 : 1);
      const len = v.speed * (shout || ask ? 1.6 : 1);
      const o = ctx!.createOscillator(), g = ctx!.createGain(), lp = ctx!.createBiquadFilter();
      o.type = v.round ? "sine" : "triangle";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * (ask ? 1.3 : 0.92), t + len);
      lp.type = "lowpass"; lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.95);
      o.connect(lp).connect(g).connect(out);
      o.start(t); o.stop(t + len);
      t += len;
    });
  } catch { /* no audio on this device */ }
  return ms;
}

/** Say the words out loud in a high, cute voice (the device's own speech voice, free, works offline),
 *  pitched a little differently for each Fini, so kids who can't read fast can still follow.
 *  Falls back to babble if the device has no speech voice. Returns roughly how long it takes, in ms. */
export function speakCute(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy"): number {
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!synth || voiceMuted()) return babble(text, tokenId, mood);
  const voices = synth.getVoices();
  const lang = (navigator.language || "en").slice(0, 2);
  const mine = voices.filter((v) => v.lang.startsWith(lang));
  // Prefer bright, friendly voices where the device has them.
  const nice = mine.find((v) => /samantha|karen|moira|tessa|google uk english female|google us english|female|zira|aria|jenny/i.test(v.name)) ?? mine[0] ?? voices[0];
  const u = new SpeechSynthesisUtterance(text);
  if (nice) u.voice = nice;
  const wobble = ((tokenId * 2654435761) >>> 0) % 100 / 100;
  u.pitch = Math.min(2, (mood === "sad" ? 1.45 : 1.75) + wobble * 0.25);
  u.rate = mood === "sad" ? 0.9 : 1.02 + wobble * 0.08;
  u.volume = 1;
  synth.cancel();
  synth.speak(u);
  return Math.max(1500, text.split(/\s+/).length * 380);
}
