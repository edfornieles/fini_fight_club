/**
 * POST /api/letters: join the mailing list, in two steps, so nobody can sign up somebody else.
 *   { email, old: true }  sends one email with a link to /letters
 *   { yes: token }        the button on that page: only now does the address go on the list
 *
 * The list itself lives at Resend, which also puts the unsubscribe link in each letter and keeps to it.
 * Nothing about it is stored in our database. An address that is never confirmed is never on the list.
 *
 * Needs these environment variables, set in Vercel (never in code). Without them it answers 503:
 *   RESEND_API_KEY     from resend.com, with fini.boo set up there as a sending domain
 *   LETTERS_SEGMENT    the id of the segment the letters go to
 * The box on the site only shows when the site is built with VITE_LETTERS=on.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const FROM = "Finiboo <letters@fini.boo>";
const HELP = "help@fini.boo";
const PAGE = "https://fini.boo/letters";
const DAYS = 3;
const ADDRESS = /^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/;

const sign = (words, key) => createHmac("sha256", `letters:${key}`).update(words).digest("base64url");

/** The address and when the link runs out, signed. Nothing has to be kept until they say yes. */
export function makeToken(email, key, now = Date.now()) {
  const words = Buffer.from(JSON.stringify([email, now + DAYS * 864e5])).toString("base64url");
  return `${words}.${sign(words, key)}`;
}

/** The address, or null if the link was changed or is too old. */
export function readToken(token, key, now = Date.now()) {
  const [words, mark] = String(token ?? "").split(".");
  if (!words || !mark) return null;
  const mine = Buffer.from(sign(words, key)), theirs = Buffer.from(mark);
  if (mine.length !== theirs.length || !timingSafeEqual(mine, theirs)) return null;
  const [email, until] = JSON.parse(Buffer.from(words, "base64url").toString());
  return until > now ? email : null;
}

/** Only what's needed to answer the request: news in here would be marketing to someone who hasn't said yes. */
export function confirmEmail(link) {
  const text = `Hello,

Somebody, hopefully you, asked for letters from Finiboos at this address. Open this and press the button if that's right:

${link}

The link works for ${DAYS} days. If it wasn't you, do nothing. You won't be on the list.

Finiboo, from Ed Fornieles Studios, Ltd.
Questions: ${HELP}`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:32px 20px;background:#ffffff;color:#16121d;font:17px/1.5 Helvetica,Arial,sans-serif"><div style="max-width:460px;margin:0 auto">
<p>Hello,</p><p>Somebody, hopefully you, asked for letters from Finiboos at this address.</p>
<p style="margin:28px 0"><a href="${link}" style="display:inline-block;padding:14px 22px;border-radius:10px;background:#ffd95f;color:#16121d;font-weight:bold;text-decoration:none">Yes, that was me</a></p>
<p>The link works for ${DAYS} days. If it wasn't you, do nothing. You won't be on the list.</p>
<p style="margin-top:32px;font-size:14px;color:#625c6d">Finiboo, from Ed Fornieles Studios, Ltd.<br>Questions: <a href="mailto:${HELP}" style="color:#625c6d">${HELP}</a></p></div></body></html>`;
  return { text, html };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const { RESEND_API_KEY: key, LETTERS_SEGMENT: segment } = process.env;
  if (!key || !segment) return res.status(503).json({ error: "The list isn't open yet" });
  const resend = (method, path, body, headers = {}) =>
    fetch(`https://api.resend.com${path}`, { method, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

  if (req.body?.yes) {
    const email = readToken(req.body.yes, key);
    if (!email) return res.status(410).json({ error: "That link has run out" });
    const added = await resend("POST", "/contacts", { email, unsubscribed: false, segments: [{ id: segment }] });
    // Somebody who left and came back is already there: this turns their letters on again.
    const on = await resend("PATCH", `/contacts/${encodeURIComponent(email)}`, { unsubscribed: false });
    if (!on.ok) {
      console.error("[letters] join", added.status, on.status);
      return res.status(502).json({ error: "That didn't save" });
    }
    return res.status(200).json({ ok: true });
  }

  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (email.length > 254 || !ADDRESS.test(email)) return res.status(400).json({ error: "Not an email address" });
  if (req.body.old !== true) return res.status(400).json({ error: "Only for people old enough" });
  // Same words and same key all day, so Resend sends an address one of these a day, however often someone presses.
  const midnight = Math.floor(Date.now() / 864e5) * 864e5;
  const sent = await resend("POST", "/emails",
    { from: FROM, to: [email], reply_to: HELP, subject: "Shall we write to you?", ...confirmEmail(`${PAGE}#${makeToken(email, key, midnight + 864e5)}`) },
    { "Idempotency-Key": `letters-${midnight}-${sign(email, key)}` });
  if (!sent.ok) {
    console.error("[letters] confirm", sent.status);
    return res.status(502).json({ error: "That didn't send" });
  }
  return res.status(200).json({ ok: true });
}
