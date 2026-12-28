/**
 * POST /api/bud-chat: your Fini talks back, as a real friend who remembers what you did together.
 *
 * Needs these environment variables, set in Vercel (never in code):
 *   ANTHROPIC_API_KEY   a Claude API key. Without it this returns 503 and the game uses its built-in replies.
 *   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY   already set for the site
 *
 * Signed-in players get 50 messages a day each: chat_turn() in the database counts them (0042_chat_limit.sql).
 * Anyone else gets a few free ones, inside a limit for each network and one for everybody: guest_chat_turn() (0048_guest_chat.sql).
 * Cheap on purpose: a small fast model, short replies, the last few messages only, and small limits on input.
 * Players are 14 and over.
 */
import { createHmac } from "node:crypto";
import { answerShape, firstWords, honest, readAnswer } from "./_lib/keep.js";
import { systemPrompt } from "./_lib/prompt.js";
import { turnedTo } from "./_lib/turns.js";
import { newsLines, pickNews, theNews } from "./_lib/news.js";

export { systemPrompt, voiceFor } from "./_lib/prompt.js";

const MODEL = "claude-haiku-5-5";
const MAX_IN = 400;

/** The longest reply shown. The page tells anything over a few lines as several bubbles. */
const MAX_OUT = 300;

const clip = (v, n) => String(v ?? "").slice(0, n);

/** Shortened to its last whole sentence that fits. `cut`: the model ran out of room, so the end may be half a sentence. */
export function whole(text, n, cut = false) {
  if (text.length <= n && !cut) return text;
  const room = text.slice(0, n + 1);
  const ends = [...room.matchAll(/[.!?…]["'”’)]?(?=\s|$)/g)].filter((m) => m.index + m[0].length <= n);
  const last = ends[ends.length - 1];
  if (last) return room.slice(0, last.index + last[0].length);
  return `${room.slice(0, n - 1).replace(/[\s,;:–-]*\s\S*$/, "")}…`;
}

/** A reply that sends someone to a helpline is never shortened. */
const HELPLINE = /116 ?123|0800 ?1111|findahelpline/i;

/** Things a Finiboo never gets into, asked or not. Ordinary talk ("this is killing me") and history lessons go through to the prompt's own rules. */
const HEAVY = /\b((make|build|buy|get) (a |an |some )?(bombs?|guns?|weapons?|explosives?|cocaine|heroin|meth|ketamine|mdma)|porn\w*|nudes?)\b/i;
/** Someone may be in danger. The pages catch this before sending (src/lib/crisis.ts); this is for anything that slips past. */
const CRISIS = /suicid|kill(ing)? myself|\bkms\b|end my life|self[- ]?harm|(want|wanna|going) (to )?die\b|hurt(ing)? myself|cut(ting)? myself|(want|wanna|wish i could) (to )?(just )?(disappear|vanish)|wish i (was|were) ?(n'?t|never) (here|alive|born)|can'?t go on( like this| any ?more)?[.!]*$/i;
const CARE = "I'm really glad you told me. Please talk to a person now: Samaritans, 116 123, or findahelpline.com.";
const NOT_ME = [
  "That one's beyond me. Ask someone who really knows.",
  "I'm the wrong creature for that. Ask someone you trust.",
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Reads the model's answer, as it is written if it comes that way: `sofar` gets all of the text each time there is more. */
async function hear(r, sofar) {
  if (!/event-stream/.test(r.headers.get("content-type") ?? "")) {
    const data = await r.json();
    return { raw: (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim(), stop: data.stop_reason };
  }
  const letters = new TextDecoder();
  let raw = "", stop = null, line = "";
  for await (const bytes of r.body) {
    const lines = (line + letters.decode(bytes, { stream: true })).split("\n");
    line = lines.pop();
    for (const l of lines) {
      if (!l.startsWith("data:")) continue;
      const e = JSON.parse(l.slice(5));
      if (e.type === "error") throw new Error(e.error?.type);
      if (e.type === "message_delta") stop = e.delta?.stop_reason ?? stop;
      if (e.type === "content_block_delta" && e.delta?.type === "text_delta") sofar(raw += e.delta.text);
    }
  }
  if (!stop) throw new Error("broken off");
  return { raw: raw.trim(), stop };
}
const spoken = (s) => s.replace(/\*[^*]{1,60}\*/g, "").replace(/\s+/g, " ").trim();

/** Counts this message against today's. How many are left, "signed-out", "used-up", or "down" when the count can't be reached. */
export async function takeTurn(token, env = process.env, get = fetch) {
  if (!token) return "signed-out";
  try {
    const r = await get(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/chat_turn`, {
      method: "POST",
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(5000),
    });
    if (r.status === 401 || r.status === 403) return "signed-out";
    const left = r.ok ? await r.json() : null;
    return typeof left !== "number" ? "down" : left < 0 ? "used-up" : left;
  } catch {
    return "down";
  }
}

/** Where a guest writes from, as a code that changes every day and can't be turned back into the address. One home
 *  connection has a whole block of the longer (IPv6) addresses, so only the part they share counts. */
export function visitorCode(ip, secret, now = new Date()) {
  let from = String(ip ?? "").trim().toLowerCase().replace(/^::ffff:(?=[\d.]+$)/, "");
  if (!from || !secret) return null;
  if (from.includes(":")) {
    const [front, back] = from.split("::"), a = front ? front.split(":") : [], b = back ? back.split(":") : [];
    from = [...a, ...(back === undefined ? [] : Array(Math.max(0, 8 - a.length - b.length)).fill("0")), ...b].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
  }
  const key = createHmac("sha256", secret).update("finiboo guest chat").digest();
  return createHmac("sha256", key).update(`${now.toISOString().slice(0, 10)} ${from}`).digest("hex").slice(0, 32);
}

/** Whether there is a free answer for someone who isn't signed in. No count, no answer. */
export async function takeGuestTurn(ip, env = process.env, get = fetch) {
  const visitor = visitorCode(ip, env.ANTHROPIC_API_KEY);
  if (!visitor) return false;
  try {
    const r = await get(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/guest_chat_turn`, {
      method: "POST",
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, "content-type": "application/json" },
      body: JSON.stringify({ visitor }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  // The page asks this when someone goes to say something, so that this is awake and has read the paper by the time they have.
  if (req.method === "GET") { await theNews().catch(() => []); res.setHeader("cache-control", "no-store"); return res.status(204).end(); }
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: "chat not set up" });
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
  const fini = body.fini ?? {};
  const history = (Array.isArray(body.history) ? body.history : []).slice(-14)
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.text)
    .map((m) => ({ role: m.role, content: m.role === "assistant" ? clip(m.text, 400) : clip(m.text, MAX_IN) }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return res.status(400).json({ error: "say something" });

  const last = history[history.length - 1].content;
  if (CRISIS.test(last)) return res.status(200).json({ text: CARE });
  if (HEAVY.test(last)) return res.status(200).json({ text: pick(NOT_ME) });

  // Vercel sets x-real-ip itself, whatever the sender wrote there.
  const reading = theNews().catch(() => []);
  const token = /^Bearer (.+)$/.exec(req.headers?.authorization ?? "")?.[1];
  const left = token ? await takeTurn(token) : (await takeGuestTurn(req.headers?.["x-real-ip"])) ? null : "signed-out";
  if (left === "signed-out") return res.status(401).json({ error: "sign in" });
  if (left === "used-up") return res.status(429).json({ error: "enough for today" });
  if (left === "down") return res.status(503).json({ error: "friend is napping" });

  let first = "";
  const finish = (status, out) => (first ? res.end(JSON.stringify(status === 200 ? out : { ...out, status })) : res.status(status).json(out));
  try {
    const today = /^\d{4}-\d\d-\d\d$/.test(fini.today ?? "") ? fini.today : new Date().toISOString().slice(0, 10);
    const asked = history.filter((m) => m.role === "user").slice(-2).map((m) => m.content).join(" ");
    // What they've turned to, going by their last two messages, and by the last answer when they only say "why?".
    const topic = last.length < 25 && history.length > 1 ? `${asked} ${history[history.length - 2].content}` : asked;
    const wantsNews = turnedTo("news", topic), paper = await (wantsNews ? reading : Promise.race([reading, new Promise((r) => setTimeout(r, 150, []))]));
    const news = newsLines(pickNews(paper, asked, wantsNews ? {} : { latest: 0, about: 3, least: 2 }), new Date().toISOString().slice(0, 10));
    const parts = body.parts === true;
    const answer = (more) => fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, thinking: { type: "disabled" }, system: systemPrompt(fini, news, topic), messages: history, ...(parts ? { stream: true } : {}), ...more }),
    });
    let r = await answer({ output_config: { format: { type: "json_schema", schema: answerShape(fini.mayKeep !== false, fini.talks) } } });
    // Better a friend who takes no notes than no friend.
    if (r.status === 400) { console.warn("bud-chat: answer shape refused", clip(await r.text(), 300)); r = await answer(); }
    if (!r.ok) return res.status(502).json({ error: "friend is napping" });
    // The first sentence goes out as soon as it's written, if there's nothing in it that has to wait for the whole answer.
    const { raw, stop } = await hear(r, (sofar) => {
      if (first) return;
      const s = spoken(firstWords(sofar));
      if (!s || /^SILENT\b/i.test(s) || HEAVY.test(s) || HELPLINE.test(s)) return;
      first = s;
      res.setHeader("content-type", "application/x-ndjson; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.status(200).write(`${JSON.stringify({ first })}\n`);
    });
    if (stop === "refusal") return finish(200, { text: pick(NOT_ME) });
    const cut = stop === "max_tokens";
    const got = readAnswer(raw, today);
    if (!got) { console.warn("bud-chat: unreadable answer", stop); return finish(502, { error: "friend is napping" }); }
    const { notes, dropped, confessed } = got, mayWrite = fini.mayKeep !== false;
    const said = honest(got.said, { kept: mayWrite && notes.some((n) => n.do === "keep"), dropped, mayWrite, asked: last, hasNotes: !!fini.notes?.length });
    // How many, never what they say.
    console.log(`bud-chat: notes ${notes.length}, dropped ${dropped}`);
    const text = spoken(said);
    if (/^SILENT\b/i.test(text)) return finish(200, { text: null, silent: true });
    if (HEAVY.test(text)) return finish(200, { text: pick(NOT_ME) });
    if (!text) return finish(502, { error: "friend is napping" });
    if (!first) res.setHeader("cache-control", "no-store");
    // Nothing is written down from a talk that ends with a helpline.
    if (HELPLINE.test(text)) return finish(200, { text, left });
    return finish(200, { text: whole(text, MAX_OUT, cut), notes: mayWrite ? notes : [], confessed, left });
  } catch {
    return finish(502, { error: "friend is napping" });
  }
}
