/**
 * GET /api/daily — run each morning by the Vercel cron in vercel.json.
 * Posts Fini of the day to one Discord channel, plus a word about the cup of the day on Mondays.
 *
 * Also posts any notice dated today (api/_lib/news.js) to the news channel.
 *
 * Needs these environment variables. Each kind of post stays off until its own webhook is set:
 *   CRON_SECRET               Vercel sends this with each cron request
 *   DISCORD_WEBHOOK_URL       the daily channel's webhook (it can post there and nothing else)
 *   DISCORD_NEWS_WEBHOOK_URL  the news channel's webhook
 */
import { newsFor, newsPost } from "./_lib/news.js";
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
  const { CRON_SECRET, DISCORD_WEBHOOK_URL, DISCORD_NEWS_WEBHOOK_URL } = process.env;
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`)
    return new Response("Not allowed", { status: 401 });
  if (!DISCORD_WEBHOOK_URL && !DISCORD_NEWS_WEBHOOK_URL) return new Response("No webhook set, so nothing was posted");
  const now = new Date();
  const posts = [
    ...(DISCORD_NEWS_WEBHOOK_URL ? newsFor(now).map((n) => [DISCORD_NEWS_WEBHOOK_URL, newsPost(n, SITE)]) : []),
    ...(DISCORD_WEBHOOK_URL ? messages(now).map((body) => [DISCORD_WEBHOOK_URL, body]) : []),
  ];
  let failed = 0;
  for (const [to, body] of posts) {
    const res = await fetch(to, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) failed = res?.status ?? 500;
  }
  return failed ? new Response(`Discord said ${failed}`, { status: 502 }) : new Response("Posted");
}
