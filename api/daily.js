/**
 * GET /api/daily — run each morning by the Vercel cron in vercel.json.
 * Posts Fini of the day to one Discord channel, plus a word about the cup of the day on Mondays.
 *
 * Needs two environment variables, and does nothing until both are set:
 *   CRON_SECRET          Vercel sends this with each cron request
 *   DISCORD_WEBHOOK_URL  the channel's webhook (it can post there and nothing else)
 */
import { FINIS } from "./_lib/share.js";

const SITE = "https://fini.boo";

/** Everyone appears once every 30 days, in a mixed-up order. */
export function finiFor(date) {
  const ids = Object.keys(FINIS);
  return ids[(Math.floor(date.getTime() / 864e5) * 7) % ids.length];
}

export function messages(date) {
  const id = finiFor(date);
  const [name, line] = FINIS[id];
  const posts = [
    {
      embeds: [
        { title: `Finiboo of the day: ${name}`, description: line, url: `${SITE}/fini/${id}`, color: 0xf4a6c4, image: { url: `${SITE}/og/${id}.jpg` } },
      ],
    },
  ];
  if (date.getUTCDay() === 1)
    posts.push({ content: `**There's a new cup every day.** Everyone gets the same three Finiboos and the same boss. Post how many of yours were still standing.\n${SITE}/puzzle` });
  return posts.map((p) => ({ ...p, allowed_mentions: { parse: [] } }));
}

export async function GET(request) {
  const { CRON_SECRET, DISCORD_WEBHOOK_URL } = process.env;
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`)
    return new Response("Not allowed", { status: 401 });
  if (!DISCORD_WEBHOOK_URL) return new Response("No webhook set, so nothing was posted");
  for (const body of messages(new Date())) {
    const res = await fetch(DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return new Response(`Discord said ${res.status}`, { status: 502 });
  }
  return new Response("Posted");
}
