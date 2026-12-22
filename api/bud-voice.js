/**
 * POST /api/bud-voice  { text }  ->  audio/wav
 * The Finis' voice: Kyutai Pocket-TTS "alba", made on the owner's own voice server (no per-line cost).
 * The browser pitches it up to make it small and cute. If the server is down, the game falls back to babble.
 *   POCKET_TTS_URL   optional, defaults to the owner's stable tunnel
 */
const BASE = (process.env.POCKET_TTS_URL || "https://tts.edfornieles.com").replace(/\/+$/, "");
const VOICE = process.env.FINI_TTS_VOICE || "alba";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
  const text = String(body.text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!text) return res.status(400).json({ error: "nothing to say" });
  try {
    const form = new FormData();
    form.set("text", text);
    form.set("voice_url", VOICE);
    const r = await fetch(`${BASE}/tts`, { method: "POST", body: form, signal: AbortSignal.timeout(9000) });
    if (!r.ok) return res.status(502).json({ error: "voice asleep" });
    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader("content-type", "audio/wav");
    res.setHeader("cache-control", "public, max-age=86400");
    return res.status(200).send(audio);
  } catch {
    return res.status(502).json({ error: "voice asleep" });
  }
}
