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

/** Say the words out loud in the Finis' own voice (Kyutai "alba", pitched up to sound small and cute,
 *  a little differently for each Fini) so kids who can't read fast can follow. If the voice server
 *  can't be reached, they babble instead. Returns a guess of how long it takes, in ms. */
let current: HTMLAudioElement | null = null;
const cache = new Map<string, Promise<Blob | null>>();

function toWav(buf: AudioBuffer): Blob {
  const data = buf.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  w(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
  return new Blob([out], { type: "audio/wav" });
}

async function cuteClip(text: string, pitch: number): Promise<Blob | null> {
  const r = await fetch("/api/bud-voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
  if (!r.ok) return null;
  const Ctx = window.OfflineAudioContext;
  const probe = new AudioContext();
  const src = await probe.decodeAudioData(await r.arrayBuffer());
  void probe.close();
  // Play it faster to raise the pitch (this also speeds it up; the <audio> element slows it back down).
  const off = new Ctx(1, Math.ceil(src.length / pitch), src.sampleRate);
  const node = off.createBufferSource();
  node.buffer = src;
  node.playbackRate.value = pitch;
  node.connect(off.destination);
  node.start();
  return toWav(await off.startRendering());
}

export function speakCute(text: string, tokenId: number, mood: "happy" | "calm" | "sad" = "happy"): number {
  if (voiceMuted() || typeof window === "undefined") return 0;
  const wobble = (((tokenId * 2654435761) >>> 0) % 100) / 100;
  const pitch = (mood === "sad" ? 1.12 : 1.2) + (wobble - 0.5) * 0.08;
  const key = `${pitch.toFixed(2)}|${text}`;
  if (!cache.has(key)) cache.set(key, cuteClip(text, pitch).catch(() => null));
  const guess = Math.max(1500, text.split(/\s+/).length * 420);
  void cache.get(key)!.then((blob) => {
    if (!blob) { cache.delete(key); babble(text, tokenId, mood); return; }
    current?.pause();
    const a = new Audio(URL.createObjectURL(blob));
    a.preservesPitch = true;
    a.playbackRate = (mood === "sad" ? 0.92 : 1) / pitch; // back to normal speed, just a little higher
    current = a;
    void a.play().catch(() => {});
  });
  return guess;
}
