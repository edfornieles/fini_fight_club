/** Everything a Fini can be linked to, for the iPhone: Sources.java and Warning.java in the page's own language, because an iPhone runs this
 *  itself, in the widget too (core.ts). The words and the sums are the same as there. iphone.test.ts asks both the same questions. */
import { FACTS, SPORTS, type Sport } from "../../../../src/components/three/football/sports";
import { partAt } from "../../../../src/lib/dayparts";
import { FOLLOWED } from "../teams";
import type { Config, Holding, Reading, Suggestion } from "../native";
import type { Sky } from "./norway";
import { type Daily, skyOf, spellOf } from "../spell";

export type Get = (url: string) => Promise<string>;
/** A town as the app's own list has it (towns.bin), in forecast.ts's words. */
export type Town = { name: string; admin1: string; country_code: string; country: string; latitude: number; longitude: number; population: number; feature_code: string };
/** Everywhere it can look. `towns` finds them by the start of their name, the likeliest first. */
export type Net = { get: Get; sky: Sky; towns: (q: string, count: number) => Town[] };
export type Phone = { battery: number; charging: boolean };
type Json = Record<string, any>;

const DAY = 86_400_000, HOUR = 3_600_000, PAST = 60, DANGEROUS = 90;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const shortDay = (d: Date) => `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()] === "September" ? "Sept" : MONTHS[d.getMonth()].slice(0, 3)}`;
/** Counts days on this phone's calendar. */
const dayOf = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
/** "2026-12-27" at midnight on this phone's clock, or null when it isn't a day. */
function dateOf(s: unknown): Date | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s ?? "")), d = m && new Date(+m[1], +m[2] - 1, +m[3]);
  return d && d.getDate() === +m![3] && d.getMonth() === +m![2] - 1 ? d : null;
}
const str = (v: unknown) => (v == null ? "" : String(v)), enc = (s: string) => encodeURIComponent(s.trim());
const clean = (s: unknown) => str(s).replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
const join = (by: string, a: string, b: string) => (!a ? b : !b ? a : a + by + b);

const blank = (): Reading => ({ mood: "calm", pose: "", subject: "", headline: "", detail: "", say: "", sky: "", spell: "", warn: false, series: [], at: 0, problem: "" });
const problem = (subject: string, why: string): Reading => ({ ...blank(), subject, problem: why, headline: why, say: "I looked everywhere." });

/** Never fails: when it can't look, it says so. */
export async function read(net: Net, phone: Phone, now: Date, source: string, config: Config): Promise<Reading> {
  const { get } = net;
  let r: Reading;
  try {
    r = source === "weather" ? await weather(net, now, config) : source === "football" ? await team(net, now, config) : source === "company" ? await company(get, now, config)
      : source === "coin" ? await coin(get, now, config) : source === "investments" ? await investments(get, now, config) : source === "steam" ? await steam(get, config) : source === "chess" ? await chess(get, now, config)
      : source === "battery" ? battery(phone) : source === "countdown" ? countdown(now, config) : daylight(now);
  } catch {
    r = { ...problem(config.label ?? "", "Couldn't check just now"), say: "I can't see it from here. I'll keep trying." };
  }
  r.at = now.getTime();
  return r;
}

/** What the chat asks (forecast.ts). It asks in Open-Meteo's words, but Norway's forecast and the app's own list of towns answer. */
export async function look(net: Net, url: string, now: Date): Promise<unknown> {
  const town = url.startsWith("https://geocoding-api.open-meteo.com/v1/search?");
  if (!town && !url.startsWith("https://api.open-meteo.com/v1/forecast?")) throw new Error("not a forecast");
  const asked = (k: string) => { const m = new RegExp(`[?&]${k}=([^&]*)`).exec(url); if (!m) throw new Error(`no ${k}`); return decodeURIComponent(m[1].replace(/\+/g, " ")); };
  return town ? { results: net.towns(asked("name"), Number(asked("count"))) } : net.sky(Number(asked("latitude")), Number(asked("longitude")), 1, Number(asked("forecast_days")), now);
}

const json = async (get: Get, url: string): Promise<Json> => JSON.parse(await get(url));

/** Suggestions while typing. */
export async function search(net: Net, source: string, q: string): Promise<Suggestion[]> {
  const { get } = net;
  if (q.trim().length < 2) return [];
  if (source === "weather") {
    return net.towns(q, 6).map((p) => ({ value: `${p.latitude},${p.longitude}`, label: p.name, detail: p.name === p.country ? "" : join(", ", p.admin1, p.country) }));
  }
  if (source === "football") {
    const out: Suggestion[] = [];
    for (const sport of FOLLOWED) {
      const all: Json[] = (await json(get, `${GAMES}v1/search/?limit=8&sport=${pathOf(sport)}&q=${enc(q)}`)).teams ?? [];
      out.push(...all.filter((t) => !REST.test(str(t.name))).slice(0, 6).map((t) => ({ sport, value: str(t.slug), label: clean(t.name), detail: "" })));
    }
    return out;
  }
  if (source === "company" || source === "investments") {
    const all: Json[] = (await json(get, `https://query1.finance.yahoo.com/v1/finance/search?newsCount=0&quotesCount=12&q=${enc(q)}`)).quotes ?? [];
    return all.flatMap((t) => {
      const name = t.shortname ?? t.longname ?? str(t.symbol);
      return tradable(str(t.quoteType), source === "investments", `${name} ${str(t.longname)}`) ? [{ value: t.symbol, label: name, detail: join(" · ", str(t.symbol), str(t.exchDisp)) }] : [];
    }).slice(0, 6);
  }
  return [];
}
/** Shares and funds only, and none that are really coins in disguise. */
export const tradable = (type: string, fundsToo: boolean, name: string) =>
  !/crypto|bitcoin|ethereum|\bether\b|solana|dogecoin|litecoin|\bxrp\b|blockchain|stablecoin/i.test(name) && (type === "EQUITY" || (fundsToo && (type === "ETF" || type === "MUTUALFUND")));

// ---------------------------------------------------------------- weather

const SKY: Record<string, [string, string, Reading["mood"], string]> = {
  storm: ["Stormy", "storm", "poorly", "There's a storm. Hold my paw."],
  snow: ["Snowing", "snow", "thrilled", "SNOW! Put your boots on!"],
  rain: ["Raining", "rain", "happy", "It's raining! I found a leaf AND a puddle!"],
  fog: ["Foggy", "fog", "calm", "Hello? Is that you, or a bush?"],
  wind: ["Windy", "wind", "happy", "Hold on to your hat! And your sandwiches!"],
  cloud: ["Cloudy", "toast", "calm", "I found a cloud shaped like toast."],
  clear: ["Clear", "sun", "happy", "What a sky! Everybody out!"],
};
const isDark = (now: Date, lat: number, lng: number) => { const p = partAt(now, { lat, lng }); return p === "evening" || p === "night"; };

async function weather({ get, sky }: Net, now: Date, c: Config): Promise<Reading> {
  const at = str(c.value).split(","), place = c.label ?? "", [lat, lng] = at.map(Number);
  if (at.length !== 2 || !Number.isFinite(lat) || !Number.isFinite(lng)) return problem(place, "Pick a town or city");
  const w = await sky(lat, lng, PAST, 7, now);
  const { current } = w, daily = w.daily as Daily, temp = Math.round(current.temperature_2m) || 0, r = blank(), today = Math.max(0, daily.weather_code.length - 7), dark = isDark(now, lat, lng), gusts = current.wind_gusts_10m ?? 0;
  r.subject = place;
  if (w.utc_offset_seconds != null) r.ahead = w.utc_offset_seconds;
  r.sky = windy(skyOf(current.weather_code), current.wind_speed_10m ?? 0, gusts);
  const [word, pose, mood, say] = SKY[r.sky];
  Object.assign(r, { pose: pose === "sun" && dark ? "evening" : pose, mood, say });
  if (temp <= 0 && r.sky !== "snow") Object.assign(r, { mood: "calm", pose: "cold", say: "It's freezing. Can I live in your sleeve?" });
  else if (temp >= 30) Object.assign(r, { mood: "calm", pose: "hot", say: "Too hot. I am mostly soup." });
  else if (!dark || r.sky !== "clear") remember(r, ...spellOf(daily, today, r.sky)); // nobody is tired of the sun at midnight
  r.sky = felt(r.sky, temp, dark);
  r.headline = `${word}, ${temp}°C`;
  const highs = daily.temperature_2m_max, next = skyOf(daily.weather_code[today + 1]);
  r.series = highs.slice(today).filter((v) => v != null);
  if (highs.length > today + 1) r.detail = `Tomorrow: ${next === "storm" ? "storms" : next}, ${Math.round(highs[today + 1]) || 0}°C`;
  await warn(get, r, lat, lng, str(w.timezone), gusts, current.gusts_guessed ? current.wind_speed_10m ?? 0 : 0, now);
  return r;
}
/** Rain, snow and fog come first; otherwise a fresh wind or strong gusts are what you'd notice. */
export const windy = (sky: string, wind: number, gusts: number) => ((sky === "clear" || sky === "cloud") && (wind >= 38 || gusts >= 60) ? "wind" : sky);
/** Under a clear sky, great heat and hard frost are weathers of their own. */
export const felt = (sky: string, temp: number, dark: boolean) => (sky !== "clear" ? sky : temp <= 0 ? "frost" : temp >= 30 && !dark ? "hot" : sky);

/** How it feels about today depends on the days before. Fed up is funny, never miserable. */
function remember(r: Reading, kind: Reading["spell"], days: number) {
  r.spell = kind;
  const wet = r.sky === "rain", snow = r.sky === "snow";
  if (kind === "long") Object.assign(r, { mood: "calm", say: wet ? `Rain, day ${days}. Even my ears are wrinkly.` : snow ? `Snow, day ${days}. My boots need boots.` : `Sun, day ${days}. I am mostly toast.` });
  else if (kind === "rainbow") Object.assign(r, { mood: "thrilled", say: `SUN! After ${days} days of rain! EVERYBODY OUT!` });
  else if (kind === "over") Object.assign(r, { mood: "thrilled", say: wet ? "RAIN! At last! The flowers are cheering!" : "Is that... the SUN? I'd forgotten its face!" });
  else if (kind === "first") Object.assign(r, { mood: "thrilled", say: "The first snow! It's here! Boots! BOOTS!" });
}

/** Serious weather takes over from the rest of the news. Official warnings where there are any, and very strong wind everywhere. */
async function warn(get: Get, r: Reading, lat: number, lng: number, zone: string, gusts: number, /** When the gusts are only worked out from it. */ wind: number, now: Date) {
  let w: Warning | null = null;
  if (covered(lat, lng)) try {
    w = worst(await json(get, `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lng.toFixed(4)}`), now);
  } catch { /* the ordinary weather is still worth having */ }
  if (!w && gusts < DANGEROUS) return;
  Object.assign(r, { warn: true, spell: "", mood: "poorly", pose: "storm" });
  if (w) {
    if (w.what === "Tornado warning") r.sky = "tornado";
    Object.assign(r, { headline: w.what, detail: `${until(w.ends, now, zone)}. Follow the National Weather Service.`, say: "This one's real. Please listen to the weather service, not to me." });
  } else {
    if (!["storm", "rain", "snow"].includes(r.sky)) r.sky = "wind";
    if (r.sky !== "storm") r.pose = r.sky;
    Object.assign(r, { headline: "Very strong wind", detail: `${wind > 0 ? `Wind of ${Math.round(wind)}` : `Gusts of ${Math.round(gusts)}`} km/h. Check your local weather warnings.`, say: "That's a LOT of wind. Please check the warnings." });
  }
}
type Warning = { what: string; ends: Date };
/** Where the US service covers, roughly. Nobody else's town is sent to it. */
export const covered = (lat: number, lon: number) => [[24, 50, -125, -66], [51, 72, -180, -129], [18, 23, -161, -154], [17, 19, -68, -64], [13, 15.5, 144, 146]].some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
/** The most serious one going on now. Watches, tests and things due later are left out. */
function worst(alerts: Json, now: Date): Warning | null {
  let out: Warning | null = null, most = 0;
  for (const { properties: p } of (alerts.features ?? []) as Json[]) {
    if (!p || p.status !== "Actual" || p.messageType === "Cancel") continue;
    const time = (k: string) => { const t = p[k] ? new Date(p[k]) : null; return t && !Number.isNaN(t.getTime()) ? t : null; };
    const event = str(p.event), bad = event === "Tornado Warning" ? 3 : p.severity === "Extreme" ? 2 : p.severity === "Severe" ? 1 : 0, from = time("onset"), ends = time("ends") ?? time("expires");
    if (!event.endsWith(" Warning") || bad <= most || !ends || ends <= now || (from && from > now)) continue;
    most = bad;
    out = { what: event[0] + event.slice(1).toLowerCase(), ends };
  }
  return out;
}
/** "Until 18:45", on the clocks there. With the day, if that isn't today. */
function until(ends: Date, now: Date, zone: string) {
  const say = (d: Date, o: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone || undefined }).format(d); } catch { return new Intl.DateTimeFormat("en-GB", o).format(d); } };
  const day: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric" }, time = say(ends, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `Until ${say(ends, day) === say(now, day) ? "" : `${say(ends, { weekday: "short" })} `}${time}`;
}

// ----------------------------------------------------------------- a team

/** SportScore. Free for a small app that shows "Data by SportScore" wherever the scores are: https://sportscore.com/developers/terms/ */
const GAMES = "https://sportscore.com/api/";
/** Youth sides and second teams, when all that was typed is the club's name. */
const REST = /\bU\d\d\b|\(R\)|\b(XI|Reserves?|Youth|II|B)$/i;
const pathOf = (s: Sport) => (s === "soccer" ? "football" : s), bald = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const status = (g: Json) => str(g.status).trim().toLowerCase();
/** When it starts, or null when nobody has said. */
function starts(g: Json): Date | null { const d = new Date(str(g.time)); return Number.isNaN(d.getTime()) ? null : d; }
/** The team's name in its address there. The first club by that name is the men's first team, unless they typed something else. */
async function slugOf(net: Net, team: string, sport: Sport) {
  const found = (await search(net, "football", team)).filter((t) => t.sport === sport), it = found.find((t) => bald(t.label) === bald(team)) ?? found[0];
  if (!it) throw new Error("no such team");
  return it.value;
}

async function team(net: Net, now: Date, c: Config): Promise<Reading> {
  let id = str(c.value);
  const us = c.label ?? "";
  if (!id) return problem(us, "Pick a team");
  const sport: Sport = SPORTS.includes(c.sport as Sport) ? c.sport! : "soccer", facts = FACTS[sport], over = facts.over[0] + facts.over.slice(1).toLowerCase(), all: Json[] = [];
  if (!FOLLOWED.includes(sport)) return problem(us, `No ${facts.name.toLowerCase()} scores just now`);
  if (/^\d+$/.test(id)) id = await slugOf(net, us, sport); // picked by its number, from our own list or an older app
  // Only the ones that are really happening, once each.
  for (const g of ((await json(net.get, `${GAMES}widget/team/?limit=20&sport=${pathOf(sport)}&slug=${enc(id)}`)).matches ?? []) as Json[])
    if (g && (id === g.home_slug || id === g.away_slug) && starts(g) && !/^(postponed|cancelled|abandoned|interrupted)$/.test(status(g)) && !(g.url && all.some((x) => x.url === g.url))) all.push(g);
  all.sort((a, b) => +starts(a)! - +starts(b)!);

  const home = (g: Json) => id === g.home_slug, foe = (g: Json) => clean((home(g) ? g.away : g.home) ?? "someone");
  const isGoals = (v: unknown) => /^\d+$/.test(str(v)), scored = (g: Json) => isGoals(g.home_score) && isGoals(g.away_score), goals = (g: Json, ours: boolean) => Number(home(g) === ours ? g.home_score : g.away_score);
  const age = (g: Json) => dayOf(now) - dayOf(starts(g)!), told = (g: Json) => status(g) === "live" && scored(g);
  // Going on now, as far as the clock can tell. Extra time and penalties can take another hour, when they say it is still live.
  const ends = (g: Json) => +starts(g)! + (facts.long + (status(g) === "live" ? 1 : 0)) * HOUR;
  const on = (g: Json) => status(g) !== "finished" && +now >= +starts(g)! && +now < ends(g);
  const ended = (g: Json) => status(g) === "finished" || +now >= ends(g);
  const result = (g: Json) => { const a = goals(g, true), b = goals(g, false); return `${a > b ? "Beat " : a < b ? "Lost to " : "Drew with "}${foe(g)} ${a}-${b}`; };

  // Where we are among them: the last one with a score, one going on now, one that has ended without a score yet, and the next.
  let last: Json | null = null, live: Json | null = null, waiting: Json | null = null, next: Json | null = null, form = "";
  for (const g of all) {
    if (ended(g) && scored(g)) { last = g; const by = goals(g, true) - goals(g, false); form += by > 0 ? "W" : by < 0 ? "L" : "D"; }
    else if (on(g)) live = g; else if (ended(g)) waiting = g; else next ??= g;
  }
  if (waiting && (age(waiting) > 1 || (last && +starts(last)! > +starts(waiting)!))) waiting = null;
  const nights = next ? -age(next) : -1, since = last ? age(last) : Infinity, r = blank();
  let board = next;
  r.subject = us;
  if (next) r.detail = `Next: ${foe(next)}, ${shortDay(starts(next)!)}`;
  if (live) {
    board = live;
    Object.assign(r, { pose: "playing", mood: "happy", headline: `Playing ${foe(live)} now`, detail: sport === "soccer" ? "Score at full time" : "Score when it's over", say: "I can't look. Tell me. No, don't." });
    if (told(live)) { // it is about a minute behind, and a widget looks again only every half hour: so say when it was
      const a = goals(live, true), b = goals(live, false), minute = str(live.live_minute);
      r.headline = `${a}-${b}${a > b ? " up against " : a < b ? " down to " : " with "}${foe(live)}`;
      r.detail = /^[1-9]\d{0,2}$/.test(minute) && sport === "soccer" ? `After ${minute} minute${minute === "1" ? "" : "s"}` : "Still playing";
      if (a !== b) Object.assign(r, { mood: a > b ? "happy" : "sad", say: a > b ? "We're WINNING! Shh. Don't scare it off." : "We can still do this. I'm wearing both scarves." });
    }
  } else if (waiting) {
    board = waiting;
    Object.assign(r, { pose: "match", headline: over, detail: `Waiting for the score against ${foe(waiting)}`, say: "It's finished! Has anyone got the score?" });
  } else if (nights === 0 && since !== 0) {
    Object.assign(r, { pose: "matchday", mood: "thrilled", headline: `${foe(next!)} today`, detail: `${facts.begins} ${hhmm(starts(next!)!)}`, say: "IT'S TODAY! I've got my scarf on. Both ends." });
  } else if (!last || since >= 14) { // nothing worth remembering: it is about the next one, if there is one
    const soon = nights >= 0 && nights <= 21;
    r.pose = soon ? "match" : "rest";
    r.headline = next ? `Next: ${foe(next)}` : "No games just now";
    r.detail = next ? `${shortDay(starts(next)!)}, ${hhmm(starts(next)!)}` : "";
    r.say = soon ? "I'm knitting a scarf while we wait." : "Just me and the ball. It's a good listener.";
    if (!next) board = null;
  } else {
    board = last;
    const a = goals(last, true), b = goals(last, false), big = Math.abs(a - b) >= facts.big;
    r.headline = result(last);
    if (a > b) Object.assign(r, { mood: big ? "thrilled" : "happy", pose: big ? "bigwin" : "win", say: big ? `${sport === "soccer" || sport === "hockey" ? `${a} goals!` : `By ${a - b}!`} I've lost my voice!` : "We WON! I'm doing a lap of the garden!" });
    else if (a < b) Object.assign(r, { mood: big ? "poorly" : "sad", pose: big ? "bigloss" : "loss", say: big ? "Let's never speak of it." : "We lost. I need a minute. And a snack." });
    else Object.assign(r, { pose: "draw", say: "A draw. I don't know what to do with my face." });
    if (since >= 4) { // An old result should not keep a Fini sad for a week.
      Object.assign(r, { mood: "calm", pose: "match", say: next ? `Practising my chants for ${foe(next)}.` : "I'm knitting a scarf while we wait." });
      if (next) board = next;
    }
  }
  const millis = (g: Json | null) => (g ? +starts(g)! : 0);
  r.game = {
    kind: r.pose, us, foe: board ? foe(board) : "", home: !board || home(board), score: board && (board === last || (board === live && told(board))) ? [goals(board, true), goals(board, false)] : null,
    kick: millis(board), next: millis(next), sleeps: nights, form: form.slice(-5), colours: colours(str(c.colours)), sport,
  } as Reading["game"];
  return r;
}

/** Two colours to paint a ground in. Ours when there are none, and never two that look the same. */
export function colours(both: string): [string, string] {
  const [x = "", y = ""] = both.split(","), ok = (s: string) => /^#[0-9a-f]{6}$/i.test(s), parts = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const a = ok(x) ? x.toLowerCase() : "#e5395c", b = ok(y) ? y.toLowerCase() : "#ffffff", p = parts(a), q = parts(b);
  return p.reduce((n, v, i) => n + Math.abs(v - q[i]), 0) >= 120 ? [a, b] : [a, p[0] + p[1] + p[2] > 480 ? "#33415c" : "#ffffff"];
}

// ------------------------------------------------- companies, investments

type Quote = { price: number; before: number; currency: string; closes: number[]; /** The day this price is from, when that isn't today where it is traded. */ old: number | null };
const change = (q: Quote) => (q.before ? (q.price / q.before - 1) * 100 : 0);

async function quote(get: Get, now: Date, symbol: string): Promise<Quote> {
  const q = (await json(get, `https://query1.finance.yahoo.com/v8/finance/chart/${enc(symbol)}?interval=1d&range=1mo`)).chart.result[0], { meta } = q;
  const closes = (q.indicators.quote[0].close as (number | null)[]).filter((v): v is number => v != null), pence = meta.currency === "GBp", price = Number(meta.regularMarketPrice);
  if (!Number.isFinite(price)) throw new Error("no price");
  // The last close in the list is today's (or the latest day's), so the one before it is what "today" is measured from.
  const before = closes.length > 1 ? closes[closes.length - 2] : meta.chartPreviousClose ?? price, ahead = meta.gmtoffset ?? 0, day = (s: number) => Math.floor((s + ahead) / 86400);
  const from = meta.regularMarketTime == null ? null : day(meta.regularMarketTime);
  return { price: pence ? price / 100 : price, before: pence ? before / 100 : before, currency: pence ? "GBP" : str(meta.currency), closes, old: from !== null && from < day(Math.floor(+now / 1000)) ? from : null };
}
const when = (old: number | null) => (old === null ? " today" : ` on ${DAYS[new Date(old * DAY).getUTCDay()]}`);

async function company(get: Get, now: Date, c: Config): Promise<Reading> {
  const symbol = str(c.value), name = shortName(c.label ?? "");
  if (!symbol) return problem(name, "Pick a company");
  const q = await quote(get, now, symbol), r = blank();
  Object.assign(r, { subject: name, series: q.closes, headline: move(change(q)) + when(q.old), detail: `${money(q.price, q.currency)} a share` });
  feel(r, change(q), 1, q.old !== null);
  return r;
}

/** How a coin has been, from our own website, which asks CoinLore: every phone shares one answer, and it can find another source without a new app. */
async function coin(get: Get, now: Date, c: Config): Promise<Reading> {
  const name = c.label ?? "";
  if (!c.value) return problem(name, "Pick a coin");
  const q = await json(get, `https://fini.boo/api/coin?coin=${enc(str(c.value))}`), closes = (q.closes as (number | null)[]).filter((v): v is number => v != null); // oldest first, and the last one is now
  const price = closes[closes.length - 1], from = new Date(q.at[q.at.length - 1]);
  if (closes.length < 2 || Number.isNaN(from.getTime())) throw new Error("no prices");
  const change = (price / closes[closes.length - 2] - 1) * 100, r = blank();
  Object.assign(r, { subject: name, series: closes, headline: move(change) + when(+now - +from < 12 * HOUR ? null : dayOf(from)), detail: `One costs ${price < 1 ? `$${price.toFixed(4)}` : money(price, "USD")}` });
  feel(r, change, 2, false); // coins jump about more, so it takes more to move a flower, and their market never shuts
  return r;
}

async function investments(get: Get, now: Date, c: Config): Promise<Reading> {
  const list = c.holdings ?? [];
  if (!list.length) return problem("Your investments", "Add something you own");
  let home: string | null = null, series: number[] = [], missing = 0;
  const got: { q: Quote; worth: number; name: string }[] = [];
  for (const h of list as Holding[]) try {
    const q = await quote(get, now, h.value), shares = Math.max(0, h.shares ?? 1);
    home ??= q.currency;
    const worth = shares * (q.currency === home ? 1 : (await quote(get, now, `${q.currency}${home}=X`)).price);
    got.push({ q, worth, name: shortName(h.label ?? "") });
    const scale = q.closes.length ? (q.price * worth) / q.closes[q.closes.length - 1] : 0, n = series.length ? Math.min(series.length, q.closes.length) : q.closes.length;
    series = Array.from({ length: n }, (_, i) => (series.length ? series[series.length - n + i] : 0) + q.closes[q.closes.length - n + i] * scale);
  } catch { missing++; }
  if (!got.length) throw new Error("no prices");
  const old = got.some(({ q }) => q.old === null) ? null : Math.max(...got.map(({ q }) => q.old!));
  let is = 0, was = 0, most = 0, best = "";
  for (const { q, worth, name } of got) {
    const asleep = q.old !== null && q.old !== old, moved = asleep ? 0 : change(q); // its market hasn't opened yet: yesterday's move is not part of today's
    is += q.price * worth;
    was += (asleep ? q.price : q.before) * worth;
    if (Math.abs(moved) >= Math.abs(most)) { most = moved; best = name; }
  }
  const all = was ? (is / was - 1) * 100 : 0, r = blank();
  Object.assign(r, { subject: "Your investments", series, headline: move(all) + when(old), detail: missing ? `Couldn't check ${missing} of ${list.length}` : `Biggest move: ${best}, ${move(most).toLowerCase()}` });
  feel(r, all, 0.7, old !== null);
  return r;
}

/** Which of the garden's nine kinds of day it is. A whole portfolio moves less than one company does. */
function feel(r: Reading, moved: number, scale: number, shut: boolean) {
  const c = moved / scale, v = r.series;
  let falls = 0;
  for (let i = v.length - 2; i > 0 && v[i] < v[i - 1]; i--) falls++;
  const [pose, mood, say]: [string, Reading["mood"], string] = shut ? ["shut", "calm", "The market's shut. The flowers are having a lie-in."]
    : c >= 3 ? ["bigup", "thrilled", "Look at it GO! It's taller than me!"]
    : c <= -7 ? ["tears", "poorly", "That was a big one. I had a little cry. Sit with me a minute?"] // rare, and never anybody's fault
    : c <= -3 ? ["bigdown", "poorly", "It's all blowing about. I'm holding on to our flower."]
    : c >= 0.3 && falls >= 3 ? ["rebound", "happy", `It's UP again! After ${falls} days of down!`]
    : wobbly(v, scale) ? ["swing", "calm", "Up, down, up, down. I feel a bit seasick."]
    : c >= 0.3 ? ["up", "happy", "It's growing! I've been watering it."]
    : c > -0.3 ? ["level", "calm", "Nothing's happening. I quite like that."]
    : ["down", "sad", "It went down a bit. I'm holding its head up."];
  Object.assign(r, { pose, mood, say });
}
/** Five big days in different directions that go nowhere much. */
function wobbly(v: number[], scale: number) {
  if (v.length <= 5) return false;
  let far = 0, last = 0, turns = 0;
  for (let i = v.length - 5; i < v.length; i++) { const step = v[i] / v[i - 1] - 1; far += Math.abs(step); if (step * last < 0) turns++; last = step; }
  return turns >= 3 && (far * 100) / 5 >= 2 * scale && Math.abs(v[v.length - 1] / v[v.length - 6] - 1) < far / 3;
}
const move = (pct: number) => (Math.abs(pct) < 0.05 ? "Flat" : `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct).toFixed(1)}%`);
const money = (v: number, currency: string) => (({ GBP: "£", USD: "$", EUR: "€" })[currency] ?? `${currency} `) + v.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",");
/** "Apple Inc." reads better on a small card as "Apple". */
export function shortName(s: string) {
  const out = s.replace(/[, ]+(inc|incorporated|corp|corporation|plc|ltd|limited|n\.v|s\.a|ag|se|holdings?|group|co|company|&)\.?(?=$|[, ])/gi, "").trim();
  return out || s;
}

// ------------------------------------------------------------------ steam

async function steam(get: Get, c: Config): Promise<Reading> {
  const who = steamPath(str(c.value));
  if (!who) return problem("Steam", "Type your Steam name");
  const profile = await get(`https://steamcommunity.com/${who}/?xml=1`), r = blank();
  if (!profile.includes("<profile>")) return problem("Steam", "Couldn't find that Steam profile");
  r.subject = tag(profile, "steamID");
  if (tag(profile, "privacyState") !== "public") return Object.assign(r, { problem: "That Steam profile is private", headline: "That Steam profile is private", detail: "Steam's privacy settings can make it public", say: "The curtains are shut. I can't see in." });
  r.pose = "game";
  const playing = tag(tag(profile, "inGameInfo"), "gameName"), games = tag(profile, "mostPlayedGames"), first = tag(games, "mostPlayedGame"), game = tag(first, "gameName");
  const hours = [...games.matchAll(/<hoursPlayed>([\d.,]+)<\/hoursPlayed>/g)].reduce((n, m) => n + Number(m[1].replace(/,/g, "")), 0), whole = Math.round(hours);
  if (playing) Object.assign(r, { mood: "thrilled", headline: `Playing ${playing} now`, say: "Go on! Left! LEFT!" });
  else if (hours > 0) Object.assign(r, { mood: hours > 60 ? "sleepy" : "happy", headline: `${whole < 1 ? "Under an hour" : whole === 1 ? "1 hour" : `${whole} hours`} in two weeks`, say: hours > 60 ? "My thumbs hurt and I don't have thumbs." : "One more go. Then bed. Then one more go." });
  else Object.assign(r, { headline: "Nothing played in two weeks", say: "I've been keeping the controller warm." });
  if (game) r.detail = await trophies(get, first, game);
  return r;
}
async function trophies(get: Get, game: string, name: string) {
  const stats = tag(game, "statsLink"), total = tag(game, "hoursOnRecord");
  if (/^https?:\/\/steamcommunity\.com\//.test(stats)) try {
    const xml = await get(`${stats.replace("http:", "https:")}/?xml=1`), all = xml.split("<achievement ").length - 1, won = xml.split('closed="1"').length - 1;
    if (all > 0) return `${name}: ${won} of ${all} achievements`;
  } catch { /* the hours will do */ }
  return total ? `${name}: ${total} hours in all` : name;
}
/** Takes a Steam name, a 17-digit number or a whole profile link. */
export function steamPath(typed: string) {
  const s = typed.trim(), link = /steamcommunity\.com\/(id|profiles)\/([^/?#\s]+)/.exec(s);
  return link ? `${link[1]}/${enc(link[2])}` : !s ? "" : (/^\d{17}$/.test(s) ? "profiles/" : "id/") + enc(s);
}
/** Text of the first <name> in some XML, with any CDATA wrapper taken off. */
function tag(xml: string, name: string) {
  const a = xml.indexOf(`<${name}>`), b = a < 0 ? -1 : xml.indexOf(`</${name}>`, a);
  if (b < 0) return "";
  let s = xml.slice(a + name.length + 2, b).trim();
  if (s.startsWith("<![CDATA[") && s.indexOf("]]>") === s.length - 3) s = s.slice(9, -3);
  return clean(s);
}

// ------------------------------------------------------------------ chess

async function chess(get: Get, now: Date, c: Config): Promise<Reading> {
  const who = str(c.value).trim().toLowerCase();
  if (!who) return problem("Chess", "Type your Chess.com name");
  const months: string[] = (await json(get, `https://api.chess.com/pub/player/${enc(who)}/games/archives`)).archives, r = blank();
  Object.assign(r, { subject: str(c.value).trim(), pose: "chess" });
  if (!months.length) return Object.assign(r, { headline: "No games yet", say: "I've set out the little horses." });
  const games: Json[] = (await json(get, months[months.length - 1])).games, kind = str(games[games.length - 1]?.time_class), same = games.filter((g) => str(g.time_class) === kind).slice(-10);
  if (!same.length) return Object.assign(r, { headline: "No games lately", say: "I've set out the little horses." });
  const mine = same.map((g) => (str(g.white.username).toLowerCase() === who ? g.white : g.black)), won = mine.filter((m) => m.result === "win").length;
  const drawn = mine.filter((m) => /^(agreed|repetition|stalemate|insufficient|50move|timevsinsufficient)$/.test(str(m.result))).length, lost = mine.length - won - drawn, ended = Math.max(...same.map((g) => g.end_time ?? 0));
  r.series = mine.map((m) => m.rating ?? 0);
  r.headline = `Won ${won}, lost ${lost}${drawn ? `, drew ${drawn}` : ""}`;
  r.detail = `${kind.charAt(0).toUpperCase()}${kind.slice(1)} rating ${Math.round(r.series[r.series.length - 1])}`;
  if (ended > 0 && +now - ended * 1000 >= 7 * DAY) r.say = "I've set out the little horses. Fancy a game?";
  else if (won >= lost * 2 && won >= 3) Object.assign(r, { pose: "checkmate", mood: "thrilled", say: "They never see your horses coming!" });
  else if (won > lost) Object.assign(r, { pose: "checkmate", mood: "happy", say: "Checkmate! I love that word." });
  else if (lost > won) Object.assign(r, { mood: "sad", say: "The bishops let us down. Again." });
  else r.say = "Even. Very tense. I ate a pawn.";
  return r;
}

// ----------------------------------------------------- things on the phone

function battery({ battery: b, charging }: Phone): Reading {
  const [pose, mood, say]: [string, Reading["mood"], string] = charging ? ["plugged", b >= 95 ? "thrilled" : "happy", b >= 95 ? "I'm FULL. I could run to France." : "Mmm. Electricity."]
    : b > 60 ? ["charged", "happy", "Plenty of beans in me."] : b > 30 ? ["halfway", "calm", "Ticking along nicely."] : ["flat", b > 12 ? "sleepy" : "poorly", b > 12 ? "Getting sleepy. Got a cable?" : "Tell the charger I loved it."];
  return { ...blank(), pose, mood, say, subject: "Your phone", headline: `${b}% battery`, detail: charging ? "Plugged in" : b <= 20 ? "Needs a charge" : "Running on its own" };
}

function countdown(now: Date, c: Config): Reading {
  const what = str(c.label).trim(), day = dateOf(c.value);
  if (!day) return problem(what, "Pick a day to look forward to");
  const days = dayOf(day) - dayOf(now), r = blank();
  Object.assign(r, { pose: days === 0 ? "cake" : days > 0 && days <= 3 ? "packed" : "balloon", subject: what || "The big day", detail: `${DAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}` });
  if (days < 0) return Object.assign(r, { headline: days === -1 ? "That was yesterday" : `${-days} days ago`, say: "That was lovely. What's next?" });
  if (days === 0) return Object.assign(r, { headline: "It's today!", mood: "thrilled", say: "IT'S TODAY! IT'S TODAY! IT'S TODAY!" });
  return Object.assign(r, {
    headline: days === 1 ? "1 sleep to go" : `${days} sleeps to go`, mood: days <= 3 ? "thrilled" : days <= 30 ? "happy" : "calm",
    say: days === 1 ? "TOMORROW! I can't feel my ears!" : days <= 3 ? "I've packed. I packed snacks. Only snacks." : days <= 30 ? "I'm counting on my toes. I ran out." : "Ages yet. I've started a chart.",
  });
}

function daylight(now: Date): Reading {
  const h = now.getHours();
  const [pose, mood, headline, say]: [string, Reading["mood"], string, string] = h >= 6 && h < 11 ? ["morning", "happy", "Good morning", "You're up! I'm up! Let's do something!"] : h >= 11 && h < 17 ? ["sun", "happy", "Good afternoon", "I found a warm patch. Come and sit."]
    : h >= 17 && h < 21 ? ["evening", "calm", "Good evening", "Evening. My favourite bit."] : ["asleep", "sleepy", "Sleepy time", h >= 21 ? "I'm not tired. You're ti... zzz" : "Why are we awake?"];
  return { ...blank(), subject: "Day and night", pose, mood, headline, say };
}
