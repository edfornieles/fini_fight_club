/**
 * POST /api/errand  { fini: { name }, history: [{ role, text }] }  ->  { text, cards }
 * A Fini that helps: gets an Uber ready, finds cinema times. The player always makes the last tap.
 *
 * Adults only, and private for now. Needs migration 0039 and, in Vercel:
 *   ANTHROPIC_API_KEY
 *   FINI_ERRAND_EMAILS    who may use it, comma separated. Empty means nobody.
 *   SHOWTIMES_API_KEY     cinema listings (showtimes-api.com)
 *   UBER_CLIENT_ID        optional
 *   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY   already set for the site
 */
import { TOOLS, runTool } from "./_lib/errands.js";

const MODEL = "claude-haiku-5-5";
const ROUNDS = 4;
const clip = (v, n) => String(v ?? "").slice(0, n);

/** "ok" for a signed-in adult on the list, otherwise why not. All of it comes from Supabase, never from the request. */
async function standing(req, env) {
  const list = (env.FINI_ERRAND_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  const token = /^Bearer (\S+)$/.exec(req.headers?.authorization ?? "")?.[1];
  if (!token || !list.length || !env.VITE_SUPABASE_URL) return "not on the list";
  const headers = { authorization: `Bearer ${token}`, apikey: env.VITE_SUPABASE_ANON_KEY ?? "" };
  const r = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/user`, { headers });
  if (!r.ok) return "not on the list";
  const user = await r.json();
  if (!user.email_confirmed_at || !list.includes(String(user.email ?? "").toLowerCase())) return "not on the list";
  // Their own row, answered once through fini_check_age (migration 0039).
  const a = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/fini_adults?select=adult`, { headers });
  return a.ok && (await a.json())[0]?.adult === true ? "ok" : "adults only";
}

const system = (name) => `You are ${name}, a tiny, cute creature called a Finiboo, helping your person with a real errand. They are an adult.
Now: ${new Date().toLocaleString("en-GB", { timeZone: "Europe/London", dateStyle: "full", timeStyle: "short" })} in London.
You can do two things: get an Uber ready, and find cinema times. Use the tools; never make up a place, price or time.
You prepare, they decide: never say something is booked, ordered or paid for. The choices appear as buttons under your words, so don't list them or write links.
If something you need is missing, ask one short question. If they want something else, say you can't do that yet.
Speak in one or two short, warm sentences. Be clear first, cute second. No markdown.`;

export default async function handler(req, res) {
  const env = process.env;
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "not set up" });
  try {
    const who = await standing(req, env);
    if (who !== "ok") return res.status(403).json({ error: who });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
    const messages = (Array.isArray(body.history) ? body.history : []).slice(-12)
      .filter((m) => (m?.role === "user" || m?.role === "assistant") && m.text)
      .map((m) => ({ role: m.role, content: clip(m.text, 400) }));
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (messages.at(-1)?.role !== "user") return res.status(400).json({ error: "say something" });

    const cards = [];
    for (let round = 0; round < ROUNDS; round++) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: MODEL, max_tokens: 400, thinking: { type: "disabled" }, system: system(clip(body.fini?.name, 24).replace(/[^\p{L}\p{N} '-]/gu, "") || "Finiboo"), tools: TOOLS, messages }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) return res.status(502).json({ error: "asleep" });
      const data = await r.json();
      const calls = (data.content ?? []).filter((c) => c.type === "tool_use");
      if (!calls.length) {
        const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join(" ").trim();
        return res.status(200).json({ text: clip(text, 400) || "Here you go.", cards });
      }
      messages.push({ role: "assistant", content: data.content });
      const results = await Promise.all(calls.map((c) => runTool(c.name, c.input, env)));
      cards.push(...results.map((x) => x.card).filter(Boolean));
      messages.push({ role: "user", content: calls.map((c, i) => ({ type: "tool_result", tool_use_id: c.id, content: results[i].say })) });
    }
    return res.status(200).json({ text: cards.length ? "Here's what I found." : "I got in a muddle. Can you ask me another way?", cards });
  } catch (e) {
    console.warn("[errand]", String(e));
    return res.status(502).json({ error: "asleep" });
  }
}
