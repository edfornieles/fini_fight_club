/**
 * POST /api/voice
 *
 * Optional server-side AI voice proxy for playful, kid-safe 1-line Fini quips.
 * Returns 204 when no provider key is configured so the client immediately uses
 * its zero-cost local `finiVoiceLine` engine with zero errors.
 *
 * Supported env vars (server-only — never prefix with VITE_):
 *   OPENAI_API_KEY       (+ optional OPENAI_MODEL, defaults to gpt-4o-mini)
 */
const SYSTEM =
  "You write ONE short, cozy, playful, kid-safe sentence (max 12 words) spoken in first person by a tiny plushie-like digital creature reacting to its owner's world. No hashtags, no quotes, no violence, no financial advice, modern Jellycat charm.";

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return new Response(null, { status: 405 });
  }
  const apiKey = env && env.OPENAI_API_KEY;
  if (!apiKey) {
    return new Response(null, { status: 204 });
  }
  try {
    const body = await request.json();
    const prompt = JSON.stringify({
      name: String(body?.name || "Finiboo").slice(0, 24),
      mood: String(body?.mood || "happy").slice(0, 16),
      source: body?.sourceId ? String(body.sourceId).slice(0, 24) : null,
      subject: body?.subject ? String(body.subject).slice(0, 48) : null,
      headline: body?.headline ? String(body.headline).slice(0, 120) : null,
      care: body?.care ? String(body.care).slice(0, 16) : null,
    });
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: (env && env.OPENAI_MODEL) || "gpt-4o-mini",
        max_tokens: 40,
        temperature: 0.9,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!r.ok) return new Response(null, { status: 204 });
    const data = await r.json();
    const line = String(data?.choices?.[0]?.message?.content || "").trim().slice(0, 120);
    if (!line) return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ line }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  } catch {
    return new Response(null, { status: 204 });
  }
}
