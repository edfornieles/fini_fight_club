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
const NOT_THIS = /\b(rap(e[ds]?|ist)|sexual\w*|sex (abuse|traffick\w*|offen\w*)|porn\w*|paedophil\w*|pedophil\w*|child abuse|molest\w*|suicides?(?! (bomb|attack|vest))|self-harm|tortur\w*|behead\w*|dismember\w*|mutilat\w*)\b/i;

const ENTITIES = { nbsp: " ", ndash: "–", mdash: "–", amp: "&", quot: '"', lt: "<", gt: ">" };
const plain = (s) => {
  let t = s.replace(/\[(https?:)?\/\/[^\]]*\]/g, "")
    .replace(/\{\{\s*(?:convert|cvt)\s*\|([^|{}]*)\|([^|{}]*)[^{}]*\}\}/gi, "$1 $2").replace(/\{\{\s*(?:nowrap|abbr|nobr)\s*\|([^|{}]*)[^{}]*\}\}/gi, "$1").replace(/\{\{\s*lang\s*\|[^|{}]*\|([^|{}]*)[^{}]*\}\}/gi, "$1");
  for (let was = ""; was !== t; ) { was = t; t = t.replace(/\{\{[^{}]*\}\}/g, ""); }
  return t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]*>/g, "")
    .replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? " ").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").trim();
};
/** Cut at the end of a sentence where there is one. */
const short = (s, n = 480) => (s.length <= n ? s : s.slice(0, n).replace(/(?<=[.!?]) [^.!?]*$/, "").replace(/\s\S*$/, (m) => (/[.!?]$/.test(m) ? m : "…")));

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

const COMMON = new Set(`a about after again all also and any anything are around as at been before being big but by came can come could day days did do does doing done else ever everything for from gave get give goes going good got had happen happened happening has have hear heard her here him his how into its just know last latest like let made make many may more most much new news not nothing now off our out over please read really said saw say see she should some someone something story such tell than that the their them then there these they thing things think this those today tomorrow tonight too took two very want was way week well went were what when where which while who why will with world would year yesterday yet you your`.split(" "));
const wordsIn = (s) => new Set((s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\d]{3,}/gu) ?? []).filter((w) => !COMMON.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)));

/** What people call a subject, and the page's heading for it. */
const SUBJECTS = [
  [/\b(sports?|football|soccer|match(es)?|cup|league|teams?|rugby|cricket|tennis|olympics?|basketball|boxing|f1|formula one)\b/i, /sport/i],
  [/\b(science|space|nasa|rockets?|planets?|tech(nology)?|computers?|a\.?i|robots?|discover(y|ies|ed)|invent\w*)\b/i, /science|tech/i],
  [/\b(arts?|culture|music|songs?|films?|movies?|books?|tv|celebrit(y|ies)|actors?|singers?|awards?)\b/i, /\barts?\b|culture/i],
  [/\b(nature|animals?|environment|climate|health|vaccines?|diseases?)\b/i, /health|environment/i],
  [/\b(business|money|econom(y|ics)|jobs?|strikes?|compan(y|ies)|shops?|prices?)\b/i, /business|econom/i],
  [/\b(politics?|elections?|president|prime minister|government|vot(e|es|ing))\b/i, /politic|election/i],
  [/\b(wars?|fighting|conflicts?|peace|ceasefire|truce)\b/i, /conflict/i],
  [/\b(disasters?|accidents?|earthquakes?|storms?|floods?|crash(es)?|volcano(e?s)?)\b/i, /disaster|accident/i],
  [/\b(crimes?|courts?|trials?|police|laws?)\b/i, /law|crime/i],
];
/** Most days, most of the page is these. They matter, but they aren't all that happened. */
const GRIM = /conflict|disaster|crime/i;

/** What it has in mind for this answer: first whatever has to do with what was just said, then a mix. The mix takes a few
 *  from every subject, the newest first. Grim ones only from the last two days, the others from the whole week, because
 *  Wikipedia writes down far fewer of them. `least`: how many words a story must share with what was said. */
export function pickNews(stories, said, { latest = 14, about = 7, least = 1 } = {}) {
  const asked = wordsIn(said), wanted = SUBJECTS.filter(([word]) => word.test(said)).map(([, section]) => section);
  // "Sports news" means the sport, not a storm at a sports field: a subject's own name counts only under its heading.
  const names = new Set(!wanted.length ? [] : [...asked].filter((x) => SUBJECTS.some(([word]) => word.test(x))));
  const score = (s) => {
    const w = wordsIn(`${s.topic} ${s.text}`), right = wanted.some((r) => r.test(s.section));
    return [...asked].filter((x) => w.has(x) && (right || !names.has(x))).length + (right ? 2 : 0);
  };
  const near = stories.map((s) => [score(s), s]).filter(([n]) => n >= least).sort((a, b) => b[0] - a[0]).slice(0, about).map(([, s]) => s);
  const newest = [...new Set(stories.map((s) => s.day))].slice(0, 2), piles = new Map();
  for (const s of stories) {
    const grim = GRIM.test(s.section), pile = piles.get(s.section) ?? [];
    if (!near.includes(s) && (!grim || newest.includes(s.day)) && pile.length < (grim ? 2 : 4)) piles.set(s.section, [...pile, s]);
  }
  const mix = [];
  if (latest) for (let i = 0; i < 4; i++) for (const p of piles.values()) if (p[i] && mix.length < latest) mix.push(p[i]);
  return [...near, ...mix];
}

/** Good, clever or odd, so a Finiboo can end on it. Told by the heading, and by no sad word in the story. */
const LIGHT = /science|tech|sport|\barts?\b|culture|health|environment/i;
const HEAVY = /\b(dead(ly|liest)?|deaths?|die[sd]?|dying|kill\w*|murder\w*|fatal\w*|injur\w*|wound\w*|victims?|casualt\w*|war|bomb\w*|missiles?|attack\w*|shot|shooting|shoots|arrest\w*|jail\w*|prison\w*|sentenced?|convict\w*|charged|guilty|abus\w*|assault\w*|doping|crash\w*|explo(des?|ded|sions?)|collaps\w*|disaster\w*|famine|outbreaks?|epidemics?|pandemics?|extinct\w*|missing|resigns?|sues?|lawsuits?|banned|bans?|funerals?)\b/i;
export const isLight = (s) => LIGHT.test(s.section) && !HEAVY.test(`${s.topic} ${s.text}`);

const dayName = (day, today) => {
  const ago = Math.round((Date.parse(today) - Date.parse(day)) / 864e5);
  return ago <= 0 ? "today" : ago === 1 ? "yesterday" : new Date(day).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
};
export const newsLines = (stories, today) => stories.map((s) => `${isLight(s) ? "★ " : ""}${dayName(s.day, today)}, ${s.section || "news"}${s.topic ? ` (${s.topic})` : ""}: ${s.text}`);
