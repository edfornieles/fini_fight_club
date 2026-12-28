/**
 * What happened in the world lately, so a Finiboo can talk about it. From Wikipedia's Current events pages: one page a
 * day, sorted by subject, every story with its source. Free, no key, and its licence (CC BY-SA) allows a site that
 * sells things. Only our server asks for it, and nothing about a player is sent.
 */
const DAYS = 7;
/** Anyone can edit these pages, so we read them as they stood an hour ago, when most mischief has been undone. */
const SETTLED = 60 * 60e3;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Left out altogether: a Finiboo talks to people of 14 and up, and these need more care than a few short sentences. */
const NOT_THIS = /\b(rap(e[ds]?|ist)|sexual\w*|sex (abuse|traffick\w*|offen\w*)|porn\w*|paedophil\w*|pedophil\w*|child abuse|molest\w*|suicides?|self-harm|tortur\w*|behead\w*|dismember\w*|mutilat\w*)\b/i;

const ENTITIES = { nbsp: " ", ndash: "–", mdash: "–", amp: "&", quot: '"', lt: "<", gt: ">" };
const plain = (s) => {
  let t = s.replace(/\[(https?:)?\/\/[^\]]*\]/g, "");
  for (let was = ""; was !== t; ) { was = t; t = t.replace(/\{\{[^{}]*\}\}/g, ""); }
  return t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]*>/g, "")
    .replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? " ").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").trim();
};
/** Cut at the end of a sentence where there is one. */
const short = (s, n = 300) => (s.length <= n ? s : s.slice(0, n).replace(/(?<=[.!?]) [^.!?]*$/, "").replace(/\s\S*$/, (m) => (/[.!?]$/.test(m) ? m : "…")));

/** One day's page, as a list of stories. Only lines that name a source count. */
export function readPage(wikitext, day) {
  const stories = [];
  let section = "", above = [];
  for (const line of wikitext.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").split("\n")) {
    const head = /^\s*(?:'''(.+?)'''|;\s*(.+?)|=+\s*(.+?)\s*=+)\s*$/.exec(line);
    if (head) { section = plain(head[1] ?? head[2] ?? head[3]); above = []; continue; }
    const bullet = /^\s*(\*+)\s*(.+)$/.exec(line);
    if (!bullet) continue;
    const depth = bullet[1].length, text = plain(bullet[2]);
    above = above.slice(0, depth - 1);
    if (!/\[(https?:)?\/\//.test(bullet[2])) { above[depth - 1] = text; continue; }
    const topic = above.filter(Boolean).join(", ");
    if (text.length > 25 && !NOT_THIS.test(`${topic} ${text}`)) stories.push({ day, section, topic: topic.slice(0, 90), text: short(text) });
  }
  return stories;
}

const pages = new Map();
async function page(day, now, get) {
  const had = pages.get(day), old = now - Date.parse(day) > 2 * 864e5;
  if (had && now - had.at < (old ? 12 : 1) * 36e5) return had.stories;
  const [y, m, d] = day.split("-").map(Number);
  const ask = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", prop: "revisions", titles: `Portal:Current events/${y} ${MONTHS[m - 1]} ${d}`,
    rvprop: "content", rvslots: "main", rvlimit: "1", rvdir: "older", rvstart: new Date(now - SETTLED).toISOString().replace(/\.\d+/, ""),
  });
  try {
    const r = await get(`https://en.wikipedia.org/w/api.php?${ask}`, { headers: { "user-agent": "Finiboo/1.0 (https://fini.boo)" }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) throw new Error(String(r.status));
    const stories = readPage((await r.json()).query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? "", day);
    pages.set(day, { at: now, stories });
    return stories;
  } catch (e) {
    console.warn("news: no page for", day, String(e?.message ?? e).slice(0, 80));
    // Yesterday's paper is better than none; ask again in ten minutes, not with every message.
    pages.set(day, { at: now - (old ? 12 : 1) * 36e5 + 6e5, stories: had?.stories ?? [] });
    return had?.stories ?? [];
  }
}

/** The last week's stories, newest day first. Empty when Wikipedia can't be reached. */
export async function theNews(now = Date.now(), get = fetch) {
  const days = Array.from({ length: DAYS }, (_, i) => new Date(now - i * 864e5).toISOString().slice(0, 10));
  return (await Promise.all(days.map((d) => page(d, now, get)))).flat();
}

const COMMON = new Set("about after again also been before being could does doing done ever from give going good have hear heard here into just know latest like make more most much news over please really said should some something tell than that them then there they thing think this today tomorrow very want week were what when where which while will with world would year yesterday your happened happening".split(" "));
const wordsIn = (s) => new Set((s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\d]{3,}/gu) ?? []).filter((w) => !COMMON.has(w)).map((w) => w.replace(/s$/, "")));

/** What it has in mind for this answer: stories from the newest days, a few from each subject so it isn't all war, and
 *  anything from the week that has to do with what was just said. */
export function pickNews(stories, said, { latest = 14, about = 6 } = {}) {
  const asked = wordsIn(said), score = (s) => { const w = wordsIn(`${s.topic} ${s.text}`); return [...asked].filter((x) => w.has(x)).length; };
  const near = asked.size ? stories.map((s) => [score(s), s]).filter(([n]) => n).sort((a, b) => b[0] - a[0]).slice(0, about).map(([, s]) => s) : [];
  const newest = [...new Set(stories.map((s) => s.day))].slice(0, 2), piles = new Map();
  for (const s of stories) if (newest.includes(s.day) && !near.includes(s)) piles.set(s.section, [...(piles.get(s.section) ?? []), s]);
  const mix = [];
  for (let i = 0; mix.length < latest && [...piles.values()].some((p) => p[i]); i++) for (const p of piles.values()) if (p[i] && mix.length < latest) mix.push(p[i]);
  return [...near, ...mix];
}

const dayName = (day, today) => {
  const ago = Math.round((Date.parse(today) - Date.parse(day)) / 864e5);
  return ago <= 0 ? "today" : ago === 1 ? "yesterday" : new Date(day).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
};
export const newsLines = (stories, today) => stories.map((s) => `${dayName(s.day, today)}, ${s.section || "news"}${s.topic ? ` (${s.topic})` : ""}: ${s.text}`);
