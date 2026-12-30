/** More things a Finiboo can be linked to: companies, coins, the Moon, the northern lights, the sea, the ground, the space station,
 *  anything with a page on Wikipedia, and a day you're waiting for. All of it is real, and none of it needs a key.
 *  Prices are only ever something to feel, like weather. Never add buying, tips or amounts anybody owns. */
import type { DiaryEntry, MoodReading, MoodSource } from "./moodSources";
import type { FiniLiveMood } from "./finiMood";
import type { Money } from "../components/three/money/moods";
import { against, clamp, moves } from "./form";
import { moonAt, shapeOf } from "./moon";
import { tooHeavy } from "./tooHeavy";
export { moonAt };

const DAY = 864e5;
async function getJson(url: string): Promise<any> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
const dayName = (at: number) => new Date(at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const nothing = (headline: string, subject?: string): MoodReading => ({ mood: "neutral", headline, subject });

/* ------------------------------------------------------- companies and coins */
const falls = (v: readonly number[]) => { let n = 0; for (let i = v.length - 2; i > 0 && v[i] < v[i - 1]; i--) n++; return n; };
/** Which of the garden's eight kinds of day it is, as in the app (Sources.java). `wild` is how big an ordinary move is: coins jump about more. */
export function moneyDay(closes: readonly number[], shut: boolean, wild = 1): Money {
  if (shut) return "shut";
  const all = moves(closes).map((m) => m / wild), c = all.at(-1) ?? 0, last = all.slice(-5);
  const turns = last.slice(1).filter((m, i) => m * last[i] < 0).length, far = last.reduce((a, b) => a + Math.abs(b), 0), net = Math.abs(last.reduce((a, b) => a + b, 0));
  return c >= 3 ? "bigup" : c <= -3 ? "bigdown" : c >= 0.3 && falls(closes) >= 3 ? "rebound" : turns >= 3 && far > 7.5 && net < far * 0.25 ? "swing" : c >= 0.3 ? "up" : c > -0.3 ? "level" : "down";
}
const MONEY_MOOD: Record<Money, FiniLiveMood> = { bigup: "happy", up: "happy", rebound: "happy", level: "neutral", swing: "neutral", shut: "neutral", down: "sad", bigdown: "sad" };
const moved = (c: number) => (Math.abs(c) < 0.05 ? "didn't move" : `${c > 0 ? "went up" : "went down"} ${Math.abs(c).toFixed(1)}%`);

/** `at`: when each price is from. */
export function priceReading(subject: string, closes: number[], at: number[], shut: boolean, wild: number, now = Date.now()): MoodReading {
  if (closes.length < 2) return nothing(`Couldn't find a price for ${subject}`, subject);
  const each = moves(closes), c = each.at(-1)!, pose = moneyDay(closes, shut, wild), from = at.at(-1) ?? now;
  const when = now - from < 1.2 * DAY && !shut ? "today" : `on ${new Date(from).toLocaleDateString("en-GB", { weekday: "long" })}`;
  const diary: DiaryEntry[] = each.map((m, i) => ({ when: dayName(at[i + 1]), at: at[i + 1], emoji: "", text: `${subject} ${moved(m)}`, mood: MONEY_MOOD[moneyDay(closes.slice(0, i + 2), false, wild)], page: m / wild > 0.3 ? "up" : m / wild < -0.3 ? "down" : "level" } as DiaryEntry)).slice(-6).reverse();
  return { mood: MONEY_MOOD[pose], subject, headline: `${subject} ${moved(c)} ${when}`, now: `${subject} ${moved(c)} ${when}.`, series: closes, pose, diary, form: shut ? 0 : against(each.slice(0, -1), c) };
}

export const company: MoodSource = {
  id: "company", label: "A company", emoji: "", blurb: "Its share price is their weather.", fields: [],
  async resolve({ symbol, name }) {
    if (!symbol) return nothing("Pick a company");
    const q = await getJson(`/api/company?symbol=${encodeURIComponent(symbol)}`);
    if (!Array.isArray(q?.closes)) return nothing(`Couldn't find ${name || symbol}`, name || symbol);
    return priceReading(name || q.name || symbol, q.closes, q.at, !!q.shut, 1);
  },
};
export const coin: MoodSource = {
  id: "coin", label: "A coin", emoji: "", blurb: "Never sleeps, never sits still.", fields: [],
  credit: { words: "Price data by CoinGecko", href: "https://www.coingecko.com" },
  async resolve({ coin: id, name }) {
    if (!id) return nothing("Pick a coin");
    const q = await getJson(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=21&interval=daily`);
    // One price for each midnight, which is how the day before it ended, and the one now.
    const prices: [number, number][] = (q?.prices ?? []).filter((p: unknown) => Array.isArray(p) && Number.isFinite(p[1]) && (p[1] as number) > 0);
    return priceReading(name || id, prices.map((p) => p[1]), prices.map((p, i) => (i < prices.length - 1 ? p[0] - DAY / 2 : p[0])), false, 2);
  },
};

/* --------------------------------- chip shares, for two who can feel nothing else (world/fixedLinks.ts) */
/** `down`: feels it upside down, so a bad day for chips is a lovely one. Never a number, a company, or a word about buying. */
export function chipsReading(closes: number[], at: number[], shut: boolean, down: boolean): MoodReading {
  const subject = "Chip shares";
  if (closes.length < 2) return nothing("Couldn't hear how chip shares are doing", subject);
  const felt = down ? closes.map((c) => 1e4 / c) : closes, each = moves(felt), pose = moneyDay(felt, shut), good = MONEY_MOOD[pose];
  const words = (i: number) => { const m = moves(closes.slice(i, i + 2))[0]; return m >= 3 ? "shot up" : m >= 0.3 ? "went up" : m <= -3 ? "fell a long way" : m <= -0.3 ? "went down" : "hardly moved"; };
  const from = at.at(-1)!, on = new Date(from).toLocaleDateString("en-GB", { weekday: "long" }), headline = shut ? "Chip shares are having a rest" : `Chip shares ${words(closes.length - 2)} on ${on}`;
  const after = shut ? "" : good === "happy" ? (down ? " Isn't that a shame. I've put my good shoes on." : " I've polished my glasses twice.") : good === "sad" ? (down ? " I'm not sulking. I'm facing the wall." : " I'll make a better one. Give me a minute.") : "";
  const diary: DiaryEntry[] = each.map((m, i) => ({ when: dayName(at[i + 1]), at: at[i + 1], emoji: "", text: `Chip shares ${words(i)}`, mood: MONEY_MOOD[moneyDay(felt.slice(0, i + 2), false)], page: m > 0.3 ? (down ? "chipsdown" : "up") : m < -0.3 ? (down ? "chipsup" : "down") : "level" } as DiaryEntry)).slice(-6).reverse();
  return { mood: good, subject, headline, now: `${headline}.${after}`, series: felt, pose, diary, form: shut ? 0 : against(each.slice(0, -1), each.at(-1)!) };
}
export const chips: MoodSource = {
  id: "chips", label: "Chip shares", emoji: "", blurb: "How computer chip shares are doing, all together.", fields: [],
  async resolve({ way }) {
    const q = await getJson("/api/chips");
    return Array.isArray(q?.closes) ? chipsReading(q.closes, q.at, !!q.shut, way === "down") : nothing("Couldn't hear how chip shares are doing", "Chip shares");
  },
};

/* ------------------------------------------------------------------ the Moon */
const rad = Math.PI / 180;
/** Days until it is next full. */
export function toFull(at: number): number {
  for (let h = 0; h < 30 * 24; h++) if (moonAt(at + h * 36e5).growing && !moonAt(at + (h + 1) * 36e5).growing) return h / 24;
  return 0;
}
export function moonReading(at = Date.now()): MoodReading {
  const m = moonAt(at), is = shapeOf(m), full = Math.round(toFull(at)), per = Math.round(m.lit * 100);
  const next = is === "full" ? "It's full tonight" : full < 1 ? "It's full by tomorrow" : `Full in ${full} ${full === 1 ? "day" : "days"}`;
  const diary: DiaryEntry[] = Array.from({ length: 5 }, (_, i) => { const d = at - i * DAY, x = moonAt(d); return { when: dayName(d), at: d, emoji: "", text: `The Moon was ${Math.round(x.lit * 100)}% lit`, mood: "neutral" as const, page: shapeOf(x) === "full" ? "moonfull" : "moon" }; });
  return { mood: m.lit > 0.5 ? "happy" : "neutral", subject: "The Moon", headline: `The Moon is ${per}% lit. ${next}`, now: is === "new" ? "The Moon is new tonight. You can't see it, but it's there." : `The Moon is ${per}% lit. ${next}.`, kind: is, moon: m, diary, form: clamp(m.lit * 2 - 1) };
}
export const moon: MoodSource = { id: "moon", label: "The Moon", emoji: "", blurb: "Grows, shrinks, and pulls the sea about.", fields: [], resolve: async () => moonReading() };

/* ------------------------------------------------------- the northern lights */
/** The service used to send rows with a heading on top, and now sends objects. */
export function kpOf(raw: unknown): { at: number; kp: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const time = Array.isArray(r) ? r[0] : r?.time_tag, kp = Number(Array.isArray(r) ? r[1] : r?.Kp ?? r?.kp ?? r?.kp_index), at = Date.parse(`${String(time).replace(" ", "T").replace(/(\.\d+)?Z?$/, "")}Z`);
    return Number.isFinite(at) && Number.isFinite(kp) ? [{ at, kp }] : [];
  });
}
export function lightsReading(all: { at: number; kp: number }[], now = Date.now()): MoodReading {
  const recent = all.filter((k) => now - k.at < DAY);
  if (!recent.length) return nothing("Couldn't see the northern lights just now", "The northern lights");
  const top = Math.max(...recent.map((k) => k.kp)), is = top >= 5 ? "storm" : top >= 4 ? "lively" : top >= 2.5 ? "soft" : "quiet";
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ at: now - d * DAY, kp: Math.max(...all.filter((k) => now - k.at >= d * DAY && now - k.at < (d + 1) * DAY).map((k) => k.kp)) })).filter((d) => Number.isFinite(d.kp));
  const words = { storm: "There's a storm coming off the Sun. The lights are out much further south than usual.", lively: "The Sun is restless. Good lights over the Arctic.", soft: "Some lights over the Arctic. Nothing wild.", quiet: "The Sun is quiet today, so the lights are faint." }[is];
  return { mood: top >= 4 ? "happy" : "neutral", subject: "The northern lights", headline: `The northern lights are ${{ storm: "wild", lively: "lively", soft: "soft", quiet: "faint" }[is]}: ${top.toFixed(0)} out of 9`, now: `The lights are ${top.toFixed(0)} out of 9. ${words}`, kind: is,
    diary: days.slice(0, 6).map((d) => ({ when: dayName(d.at), at: d.at, emoji: "", text: `The lights reached ${d.kp.toFixed(0)} out of 9`, mood: "neutral", page: d.kp >= 4 ? "lights" : "lightsquiet" })), form: against(days.slice(1).map((d) => d.kp), top) };
}
export const lights: MoodSource = {
  id: "lights", label: "The northern lights", emoji: "", blurb: "Storms on the Sun, felt on Earth two days later.", fields: [],
  credit: { words: "Data from NOAA", href: "https://www.swpc.noaa.gov" },
  resolve: async () => lightsReading(kpOf(await getJson("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"))),
};

/* ----------------------------------------------------------------- the ground */
export type Quake = { at: number; size: number; where: string; lat: number; lng: number; /** It hurt people, or may have. */ bad: boolean };
export const quakesOf = (raw: any): Quake[] => ((raw?.features ?? []) as any[]).map((f) => ({ at: Number(f?.properties?.time), size: Number(f?.properties?.mag), where: String(f?.properties?.place ?? "").replace(/^.*?\bof\s+/, ""), lng: Number(f?.geometry?.coordinates?.[0]), lat: Number(f?.geometry?.coordinates?.[1]), bad: /orange|red/.test(f?.properties?.alert ?? "") || Number(f?.properties?.mag) >= 7 })).filter((q) => Number.isFinite(q.at) && Number.isFinite(q.size));
export function groundReading(all: Quake[], now = Date.now()): MoodReading {
  const on = (d: number) => all.filter((q) => now - q.at >= d * DAY && now - q.at < (d + 1) * DAY), today = on(0), big = [...today].sort((a, b) => b.size - a.size)[0];
  const each = [1, 2, 3, 4, 5, 6].map((d) => on(d).length), grave = all.filter((q) => q.bad && now - q.at < 3 * DAY).sort((a, b) => b.size - a.size)[0], usual = each.reduce((a, b) => a + b, 0) / 6;
  const n = today.length, many = `${n || "No"} strong ${n === 1 ? "earthquake" : "earthquakes"} in the last day`;
  // A Finiboo doesn't joke about a day when people were hurt.
  if (grave) return { mood: "sad", subject: "The ground", kind: "grave", headline: `A ${grave.size.toFixed(1)} earthquake near ${grave.where}`, now: `There was a very big earthquake near ${grave.where}. I'm thinking of everyone there.`, quakes: all, diary: [], form: 0 };
  const is = n > usual * 1.35 ? "restless" : n < usual * 0.65 ? "still" : "usual";
  return { mood: is === "restless" ? "neutral" : "happy", subject: "The ground", kind: is, headline: big ? `${many}. The biggest was ${big.size.toFixed(1)}, near ${big.where}` : many, now: big ? `${many}, all round the world. The biggest was ${big.size.toFixed(1)}, near ${big.where}.` : `${many}, anywhere. That's rare.`, quakes: all,
    diary: [0, 1, 2, 3, 4].map((d) => ({ when: dayName(now - d * DAY), at: now - d * DAY, emoji: "", text: `${on(d).length} strong earthquakes in the world`, mood: "neutral", page: on(d).length > usual * 1.35 ? "groundloud" : "ground" })), form: -against(each, n) };
}
export const ground: MoodSource = {
  id: "ground", label: "The ground", emoji: "", blurb: "Every big rumble on the planet, as it happens.", fields: [],
  credit: { words: "Data from the US Geological Survey", href: "https://earthquake.usgs.gov" },
  resolve: async () => groundReading(quakesOf(await getJson("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson"))),
};

/* ---------------------------------------------------------- the space station */
const PLACES: [string, number, number][] = [
  ["the North Atlantic", 40, -40], ["the North Atlantic", 48, -25], ["the Atlantic", 5, -28], ["the South Atlantic", -25, -15], ["the South Atlantic", -45, -30], ["the North Pacific", 35, -160], ["the North Pacific", 42, 170], ["the North Pacific", 30, -135], ["the Pacific", 0, -140], ["the Pacific", 5, 170], ["the South Pacific", -30, -120], ["the South Pacific", -45, -150], ["the South Pacific", -40, -95],
  ["the Indian Ocean", -10, 75], ["the Indian Ocean", -35, 85], ["the Indian Ocean", -45, 60], ["the Southern Ocean", -50, 120], ["the Tasman Sea", -40, 160], ["the Arabian Sea", 13, 63], ["Canada", 50, -100], ["Canada", 49, -75], ["the United States", 39, -98], ["the United States", 37, -82], ["the United States", 40, -115], ["Mexico", 23, -102], ["the Caribbean", 16, -74], ["Colombia", 4, -73], ["Peru", -10, -75], ["Brazil", -10, -50], ["Brazil", -22, -47], ["Argentina", -35, -65],
  ["Britain", 52, -2], ["Spain", 40, -4], ["France", 47, 2], ["Germany", 51, 10], ["Italy", 42, 13], ["Ukraine", 49, 32], ["Turkey", 39, 35], ["Egypt", 27, 30], ["the Sahara", 23, 5], ["Nigeria", 9, 8], ["the Congo", -3, 23], ["Kenya", 0, 38], ["Angola", -12, 18], ["South Africa", -30, 24], ["Madagascar", -19, 47], ["Saudi Arabia", 24, 45], ["Iran", 32, 54], ["Kazakhstan", 48, 67], ["Russia", 51, 95], ["India", 22, 79], ["China", 35, 103], ["China", 30, 115], ["Mongolia", 47, 104], ["Japan", 36, 138], ["Thailand", 15, 101], ["Borneo", 1, 114], ["the Philippines", 13, 122], ["New Guinea", -6, 143], ["Australia", -25, 134], ["Australia", -33, 147], ["New Zealand", -42, 172],
];
export function near(lat: number, lng: number): string {
  const far = ([, a, b]: [string, number, number]) => Math.acos(clamp(Math.sin(a * rad) * Math.sin(lat * rad) + Math.cos(a * rad) * Math.cos(lat * rad) * Math.cos((b - lng) * rad)));
  return PLACES.reduce((best, p) => (far(p) < far(best) ? p : best))[0];
}
export const station: MoodSource = {
  id: "station", label: "The space station", emoji: "", blurb: "Sixteen sunrises a day, and people inside.", fields: [],
  credit: { words: "Position from wheretheiss.at", href: "https://wheretheiss.at" },
  async resolve() {
    const s = await getJson("https://api.wheretheiss.at/v1/satellites/25544"), lit = s?.visibility === "daylight", over = near(Number(s?.latitude), Number(s?.longitude));
    if (!Number.isFinite(Number(s?.latitude))) return nothing("Couldn't find the space station just now", "The space station");
    return { mood: lit ? "happy" : "neutral", subject: "The space station", kind: lit ? "day" : "night", headline: `The space station is near ${over}, in ${lit ? "sunlight" : "the dark"}`, now: `Right now it's flying near ${over}, in ${lit ? "full sunlight" : "the dark"}. It's back here in about 90 minutes.`, form: lit ? 0.5 : -0.5 };
  },
};

/* -------------------------------------------------------------------- the sea */
export function seaReading(beach: string, w: any): MoodReading {
  const high = Number(w?.current?.wave_height), daily: number[] = (w?.daily?.wave_height_max ?? []).map(Number), days: string[] = w?.daily?.time ?? [];
  if (w?.current?.wave_height == null || !Number.isFinite(high)) return nothing(`Couldn't find any sea at ${beach}`, beach);
  const is = high >= 4 ? "huge" : high >= 1.5 ? "big" : high >= 0.5 ? "fair" : "flat", m = `${high.toFixed(1)} metres`, feel = against(daily.slice(0, -1), daily.at(-1) ?? NaN);
  return { mood: is === "huge" ? "neutral" : is === "flat" ? "neutral" : "happy", subject: `The sea at ${beach}`, kind: is, headline: `Waves of ${m} out at sea off ${beach}`, now: `Out at sea off ${beach}, the waves are ${m} right now.${feel > 0.4 ? " Bigger than most days this week." : feel < -0.4 ? " Smaller than most days this week." : ""}`,
    diary: days.map((d, i) => ({ when: dayName(Date.parse(d)), at: Date.parse(d), emoji: "", text: `Waves up to ${daily[i].toFixed(1)} metres off ${beach}`, mood: "neutral" as const, page: daily[i] >= 1.5 ? "sea" : "seaflat" })).filter((_, i) => Number.isFinite(daily[i])).slice(-6).reverse(), form: feel };
}
export const sea: MoodSource = {
  id: "sea", label: "The sea", emoji: "", blurb: "The real waves at a beach you like.", fields: [], credit: { words: "Waves from PacIOOS", href: "https://www.pacioos.org" },
  async resolve({ beach, at }) {
    const [lat, lng] = (at ?? "").split(",").map(Number);
    if (!beach || !Number.isFinite(lat) || !Number.isFinite(lng)) return nothing("Pick a beach");
    return seaReading(beach, await getJson(`/api/sea?at=${lat.toFixed(2)},${lng.toFixed(2)}`)); // out at sea, never at the beach itself
  },
};

/* ---------------------------------------------------------- anything you love */
const crowd = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n >= 2000 ? `${Math.round(n / 1000)} thousand` : `${n}`);
export function wonderReading(what: string, views: { at: number; n: number }[]): MoodReading {
  if (views.length < 5) return nothing(`Couldn't find enough people reading about ${what}`, what);
  const last = views.at(-1)!, before = views.slice(0, -1).map((v) => v.n), sorted = [...before].sort((a, b) => a - b), usual = sorted[sorted.length >> 1], times = last.n / Math.max(1, usual);
  // Crowds multiply rather than add up, so they are compared that way.
  const form = against(before.map((n) => Math.log(n + 1)), Math.log(last.n + 1)), is = times >= 1.6 ? "roaring" : times <= 0.7 ? "hushed" : "steady";
  const busy = is === "roaring" ? `That's ${times >= 10 ? Math.round(times) : times.toFixed(1)} times more than usual.` : is === "hushed" ? "That's quieter than usual." : "That's about normal.";
  return { mood: is === "hushed" ? "neutral" : "happy", subject: what, kind: is, headline: `${crowd(last.n)} people looked up ${what} in a day`, now: `${crowd(last.n)} people looked up ${what} in the last day we can count. ${busy}`,
    diary: views.slice(-5).reverse().map((v) => ({ when: dayName(v.at), at: v.at, emoji: "", text: `${crowd(v.n)} people looked up ${what}`, mood: "neutral", page: v.n > usual * 1.3 ? "wonder" : "wonderquiet" })), form };
}
const stamp = (at: number) => new Date(at).toISOString().slice(0, 10).replace(/-/g, "");
export const wonder: MoodSource = {
  id: "wonder", label: "Anything you love", emoji: "", blurb: "Feels it when the whole world is thinking about it.", fields: [],
  credit: { words: "Counted by Wikipedia", href: "https://en.wikipedia.org" },
  async resolve({ page }) {
    if (!page) return nothing("Pick anything");
    if (tooHeavy(page)) return nothing("Couldn't carry that one. It's too heavy for a Finiboo", page);
    const now = Date.now(), v = await getJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(page.replace(/ /g, "_"))}/daily/${stamp(now - 30 * DAY)}/${stamp(now)}`);
    return wonderReading(page.replace(/ \(.*\)$/, ""), ((v?.items ?? []) as any[]).map((i) => ({ n: Number(i.views), at: Date.UTC(+i.timestamp.slice(0, 4), +i.timestamp.slice(4, 6) - 1, +i.timestamp.slice(6, 8)) })));
  },
};

/* --------------------------------------------------- a day you're waiting for */
/** Days from now until that date: this year's or the next, unless it was less than a week ago. */
export function daysTo(date: string, now = new Date()): number | null {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), gap = (year: number) => Math.round((Date.UTC(year, m - 1, d) - today) / DAY);
  if (gap(y) >= -7) return gap(y);
  return [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(gap).find((g) => g >= -7) ?? null;
}
export function bigDayReading(what: string, date: string, now = new Date()): MoodReading {
  const n = daysTo(date, now);
  if (n === null) return nothing("Couldn't read that date");
  const days = (x: number) => (x === 1 ? "1 day" : `${x} days`), words = n === 0 ? `${what} is today` : n > 0 ? `${days(n)} until ${what}` : `${what} was ${days(-n)} ago`;
  // As long missing it as looking forward to it, so a date is never simply an advantage.
  return { mood: n < 0 ? "sad" : n <= 7 ? "happy" : "neutral", subject: what, kind: n === 0 ? "today" : n < 0 ? "over" : n <= 7 ? "soon" : "far", headline: words, now: `${words}.`, form: n > 0 && n <= 7 ? (8 - n) / 8 : n < 0 ? -(8 + n) / 8 : n === 0 ? 1 : 0 };
}
export const bigday: MoodSource = { id: "bigday", label: "A day you can't wait for", emoji: "", blurb: "Counts down. Gets worse at hiding it.", fields: [], resolve: async ({ what, date }) => (date ? bigDayReading(what || "the big day", date) : nothing("Pick a day")) };

export const MORE_SOURCES: MoodSource[] = [company, coin, chips, moon, lights, sea, ground, station, wonder, bigday];
