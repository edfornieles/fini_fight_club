/**
 * Mood sources — the "connect your Fini to a piece of data" catalogue.
 *
 * Each source turns some real-world (or in-game) signal into a Fini mood:
 *   happy  — things are good / sunny / winning
 *   neutral— calm / ordinary
 *   sad    — gloomy / losing / cold
 *   sick   — rough / stormy  (rare; strongest downbeat)
 *
 * The mood feeds the animation pipeline, so a linked Fini bounces when its thing is happy and mopes when it isn't. All
 * feeds are free, no-API-key, child-friendly, and fail soft to "neutral" so a
 * flaky network never breaks the Fini. Adding a new feed = add one entry here.
 */
import type { FiniLiveMood } from "./finiMood";
import type { Game } from "../components/three/football/days";
import { FACTS, type Sport, sportOf } from "../components/three/football/sports";
import { askFor, look, teamCalled } from "../components/three/football/teams";
import { gameOf } from "./football";
import { fromSportScore, SPORTSCORE } from "./sportscore";
import { aboutWeather, type WeatherKind } from "./weather";
import { dayKind, findTowns, forecastFor, hourNow } from "./forecast";
import { rememberSky } from "./pastSky";
import type { Money } from "../components/three/money/moods";
import { against, clamp } from "./form";
import { MORE_SOURCES, type Quake } from "./moreSources";

export interface DiaryEntry {
  when: string;   // "Sat 20 Dec"
  emoji: string;
  text: string;   // "Beat Manchester United 3–2"
  mood: FiniLiveMood;
  /** What the sky did that day, for a page about the weather. */
  weather?: WeatherKind;
  /** Which lines in lore.ts it is written with, when it isn't weather or a match. */
  page?: string;
  /** The day it is written about, for putting pages in order. */
  at?: number;
}

export interface MoodReading {
  mood: FiniLiveMood;
  headline: string; // short line shown under the Fini, e.g. "☀️ Sunny · 22° in Lisbon"
  /** The thing this Fini represents, named explicitly — "Arsenal", "Lisbon". */
  subject?: string;
  /** Live numeric temperature (°C) when sourced from weather. */
  tempC?: number;
  /** What the sky is doing. Only the weather link sets it. */
  weather?: WeatherKind;
  /** Where that sky is, so its light can be right too. Only the weather link sets it. */
  spot?: { lat: number; lng: number };
  /** The strongest gusts there right now, in km/h, when somebody has said. */
  gust?: number;
  /** A team whose sport has a ground of its own here. */
  football?: boolean;
  /** What the football ground shows today. */
  game?: Game;
  /** Recent important events for the diary, newest first. */
  diary?: DiaryEntry[];
  detail?: string;
  /** Who these numbers came from, when it isn't who the source always asks. */
  credit?: { words: string; href: string };
  /** Today's truth in a whole sentence, for the Finiboo to say. */
  now?: string;
  /** Which kind of day it is having, in the source's own words. */
  kind?: string;
  /** How today compares with what is usual for it, -1 to 1. See form.ts. */
  form?: number;
  /** Prices, oldest first, and the garden's kind of day. */
  series?: number[];
  pose?: Money;
  moon?: { lit: number; growing: boolean };
  quakes?: Quake[];
}

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export interface MoodSourceField {
  key: string;
  label: string;
  placeholder: string;
  /** Optional one-tap suggestions for kids & mobile users. */
  presets?: string[];
  /** Live suggestions while typing (shown as a dropdown). */
  suggest?: (query: string) => Promise<{ value: string; detail?: string }[]>;
}

export interface ResolveCtx {
  tokenId: number;
  /** Supplied by the caller for the in-game "your success" feed. */
  gameRecord?: { wins: number; losses: number; draws: number };
}

export interface MoodSource {
  id: string;
  label: string;
  emoji: string;
  blurb: string;
  /** User-filled config fields (empty = connect with one tap). */
  fields: MoodSourceField[];
  /** Who has to be thanked for the numbers, where they are shown. */
  credit?: { words: string; href: string };
  resolve: (config: Record<string, string>, ctx: ResolveCtx) => Promise<MoodReading>;
}

/** A headline without the little picture in front. */
export const plain = (headline: string | null) => (headline ?? "").replace(/^[^\p{L}\p{N}"']+/u, "");

const neutral = (headline: string): MoodReading => ({ mood: "neutral", headline });

async function getJson(url: string, signal?: AbortSignal): Promise<any> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/* ------------------------------------------------------------------ Weather */
function currentPosition(timeoutMs = 5000): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    );
  });
}

const PLEASANT: Record<string, number> = { happy: 1, neutral: 0, sad: -1, angry: -1, sick: -1.5 };
const niceness = (k: WeatherKind) => PLEASANT[aboutWeather(k).mood] + (/^(clear|partly)/.test(k) ? 0.5 : 0);
async function fetchWeatherAt(latitude: number, longitude: number, placeName: string): Promise<MoodReading> {
  const spot = { lat: latitude, lng: longitude }, f = await forecastFor(spot), is = hourNow(f);
  if (!is) throw new Error("an old forecast");
  const temp = Math.round(is.tempC) || 0, weather = is.sky, { mood, icon, word } = aboutWeather(weather);
  const days = rememberSky(spot, f), coming = [1, 2, 3, 4, 5, 6].map((n) => dayKind(f, new Date(Date.parse(days[0].date) + n * 864e5).toISOString().slice(0, 10))).filter((k) => k != null);
  const diary: DiaryEntry[] = days.map((d, i) => {
    const r = aboutWeather(d.kind);
    return { when: fmtDay(d.date), emoji: r.icon, text: i === 0 ? `${r.word}, ${temp}°C` : d.high == null ? r.word : `${r.word}, high of ${d.high}°C`, mood: r.mood, weather: d.kind, at: Date.parse(d.date) };
  });
  // Only against the days around it: a sunny town has no head start.
  return { form: against([...days.slice(1).map((d) => d.kind), ...coming].map(niceness), niceness(days[0].kind)), now: `It's ${weather === "clear-night" ? "a " : ""}${word.toLowerCase()} in ${placeName}, ${temp} degrees.`, mood, weather, spot, subject: placeName, tempC: temp, gust: is.gustKmh ?? undefined, headline: `${icon} ${word} · ${temp}°C in ${placeName}`, diary };
}

const weatherSource: MoodSource = {
  id: "weather",
  credit: { words: "Weather from MET Norway", href: "https://www.met.no/en" },
  label: "Weather",
  emoji: "🌤️",
  blurb: "Mirrors the sky & temperature right where you are — or pick any city.",
  fields: [{
    key: "city",
    label: "Location",
    placeholder: "Near me (leave blank) or a city",
    presets: ["Near me", "London", "Tokyo", "Lisbon", "New York"],
    async suggest(q) {
      return (await findTowns(q)).map((t) => ({ value: t.name, detail: t.where }));
    },
  }],
  async resolve(config) {
    const raw = (config.city || "").trim(), [lat, lng] = (config.at ?? "").split(",").map(Number);
    if (raw && Number.isFinite(lat) && Number.isFinite(lng)) return fetchWeatherAt(lat, lng, raw); // exactly the one they picked, not the first of that name
    const wantsLocal = !raw || /^near\s*me$/i.test(raw);
    if (wantsLocal) {
      const coords = await currentPosition();
      if (coords) {
        return fetchWeatherAt(coords.latitude, coords.longitude, "your area");
      }
      if (!raw) return neutral("Allow location or pick a city to feel its weather");
      return fetchWeatherAt(51.5072, -0.1276, "London");
    }
    const place = (await findTowns(raw))[0];
    if (!place) return neutral(`Couldn't find "${raw}"`);
    const [y, x] = place.at.split(",").map(Number);
    return fetchWeatherAt(y, x, place.name);
  },
};

/* ------------------------------------------------------------------- Sports */
/** The same choice as functions/api/sports.js. */
function pickBestTeam(teams: any[] | undefined, query: string, sport?: Sport | null, id?: string): any | null {
  if (id) return teams?.find?.((t) => String(t?.idTeam) === id) ?? { idTeam: id, strTeam: query, strSport: sport && FACTS[sport].db };
  if (!Array.isArray(teams) || teams.length === 0) return null;
  const q = query.trim().toLowerCase();
  const wantsSubteam = /\b(women|wfc|ladies|u\d+|reserves|youth|academy|b)\b/.test(q);
  const best = [...teams].sort((a, b) => {
    const score = (t: any) => {
      const name = String(t?.strTeam || "").toLowerCase();
      let s = 0;
      if (name === q) s += 100;
      else if (name === `${q} united` || name === `${q} fc` || name === `${q} city`) s += 80;
      else if (name.startsWith(q)) s += 40;
      if (!wantsSubteam && /\b(women|wfc|ladies|u\d+|reserves|youth|academy)\b/.test(name)) s -= 60;
      if (/^soccer$/i.test(String(t?.strSport || ""))) s += 10;
      if (sport) s += sportOf(t?.strSport) === sport ? 200 : -200;
      return s;
    };
    return score(b) - score(a);
  })[0];
  return sport && sportOf(best?.strSport) !== sport ? null : best;
}

const sportsSource: MoodSource = {
  id: "sports",
  credit: { words: "Results from TheSportsDB", href: "https://www.thesportsdb.com" },
  label: "Sports team",
  emoji: "⚽",
  blurb: "Your Finiboo is a superfan — it celebrates when your team wins and sulks when they lose.",
  fields: [{
    key: "team",
    label: "Team",
    placeholder: "e.g. Arsenal",
    presets: ["Arsenal", "Kansas City Chiefs", "Los Angeles Lakers", "New York Yankees", "Toronto Maple Leafs"],
    async suggest(q) {
      const local = look(q).map(({ value, detail }) => ({ value, detail }));
      let remote: { value: string; detail?: string }[] = [];
      try {
        const res = await getJson(
          `https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(q)}`,
        );
        remote = ((res?.teams ?? []) as any[])
          .filter((t) => { const sport = sportOf(t?.strSport); return t?.strTeam && sport && !/defunct/i.test(t.strLeague ?? "") && !teamCalled(t.strTeam, sport); })
          .map((t) => ({ value: t.strTeam, detail: [FACTS[sportOf(t.strSport)!].name, t.strLeague].filter(Boolean).join(" · ") }));
      } catch {
        /* offline: the built-in list still works */
      }
      const seen = new Set<string>();
      return [...local, ...remote].filter((o) => !seen.has(o.value) && seen.add(o.value)).slice(0, 7);
    },
  }],
  async resolve(config) {
    const team = (config.team || "").trim();
    if (!team) return neutral("Pick a team to cheer for");
    const { value, q, sport: want, id } = askFor(team), ours = want && teamCalled(q, want);
    // Football and basketball come from SportScore, which knows away games too, and sooner. The rest, and anything it can't answer, from TheSportsDB.
    const found = await fromSportScore(value, want).catch(() => null), credit = found ? SPORTSCORE : undefined;
    // Prefer the edge-cached /api/sports proxy so fans of the same club share
    // one upstream fetch. Fall back to direct TheSportsDB when /api/sports is
    // unavailable (e.g. a static preview without Functions).
    let teamRow: any = null;
    let standing: {
      rank: number | null;
      points: number | null;
      played: number | null;
      win: number | null;
      draw: number | null;
      loss: number | null;
      form: string | null;
    } | null = null;
    let results: any[] = [];
    let nextEvent: any = null;
    if (found) {
      teamRow = { idTeam: found.id, strTeam: q, strSport: FACTS[want!].db };
      results = found.results;
      nextEvent = found.next;
    } else try {
      const proxied = await getJson(`/api/sports?team=${encodeURIComponent(q)}${want ? `&sport=${encodeURIComponent(FACTS[want].db)}` : ""}${id ? `&id=${id}` : ""}`);
      teamRow = proxied?.team ?? null;
      standing = proxied?.standing ?? null;
      results = proxied?.results ?? [];
      nextEvent = proxied?.next ?? null;
    } catch {
      try {
        const search = await getJson(
          `https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(q)}`,
        );
        teamRow = pickBestTeam(search?.teams, q, want, id);
        if (teamRow?.idTeam) {
          const last = await getJson(
            `https://www.thesportsdb.com/api/v1/json/123/eventslast.php?id=${teamRow.idTeam}`,
          );
          results = last?.results ?? [];
          try {
            const next = await getJson(
              `https://www.thesportsdb.com/api/v1/json/123/eventsnext.php?id=${teamRow.idTeam}`,
            );
            nextEvent = next?.events?.[0] ?? null;
          } catch { /* optional */ }
        }
      } catch {
        return { ...neutral(`Couldn't check ${team}'s scores right now — resting`), subject: team };
      }
    }
    const t = teamRow;
    if (!t?.idTeam) return neutral(`Couldn't find "${team}"`);
    const sport = t.strSport ?? results[0]?.strSport, football = !!sportOf(sport), called = ours?.name ?? t.strTeam;
    const game = football ? gameOf({ ...t, strSport: sport, called }, results, nextEvent) : undefined;
    const atHome = (ev: any) => (ev.idHomeTeam && t.idTeam ? String(ev.idHomeTeam) === String(t.idTeam) : ev.strHomeTeam === t.strTeam);
    const read = (ev: any) => {
      const home = atHome(ev);
      const us = Number(home ? ev.intHomeScore : ev.intAwayScore);
      const them = Number(home ? ev.intAwayScore : ev.intHomeScore);
      const foe = home ? ev.strAwayTeam : ev.strHomeTeam;
      let mood: FiniLiveMood = "neutral", verb = "Drew with", icon = "🤝";
      if (Number.isFinite(us) && Number.isFinite(them)) {
        if (us > them) { mood = "happy"; verb = "Beat"; icon = "🎉"; }
        else if (us < them) { mood = "sad"; verb = "Lost to"; icon = "😞"; }
      }
      return { mood, icon, verb, us, them, margin: us - them, rest: `${foe} ${us}–${them}`, line: `${verb} ${foe} ${us}–${them}`, when: ev.dateEvent ? fmtDay(ev.dateEvent) : "" };
    };
    // It is on now: it feels the score as it stands, and nothing counts for the games until it is over.
    if (game?.kind === "playing" && game.score) {
      const [us, them] = game.score, lead = us - them, line = `${us}–${them}`;
      return {
        credit, football, game, subject: called, mood: lead > 0 ? "happy" : lead < 0 ? "sad" : "neutral",
        now: `${called} ${lead > 0 ? `winning ${line} against` : lead < 0 ? `losing ${line} to` : `level ${line} with`} ${game.foe} right now.`,
        headline: `${FACTS[game.sport ?? "soccer"].emoji} ${called} ${lead > 0 ? "winning" : lead < 0 ? "losing" : "level"} ${line} ${lead < 0 ? "to" : lead > 0 ? "against" : "with"} ${game.foe} right now`,
        diary: [{ when: fmtDay(new Date().toISOString()), emoji: "📅", text: `Playing now: ${game.foe}`, mood: "neutral", at: Date.now() }, ...results.map((ev) => { const r = read(ev); return { when: r.when, emoji: r.icon, text: r.line, mood: r.mood, at: Date.parse(ev.dateEvent) || undefined }; })],
      };
    }
    if (!results.length) return { ...neutral(`${called}: no recent games`), subject: called, football, game, credit };
    const latest = read(results[0]);
    const diary: DiaryEntry[] = results.map((ev) => {
      const r = read(ev);
      return { when: r.when, emoji: r.icon, text: r.line, mood: r.mood, at: Date.parse(ev.dateEvent) || undefined };
    });
    // Add the next fixture so the diary also has something to look forward to.
    if (nextEvent) {
      const foe = atHome(nextEvent) ? nextEvent.strAwayTeam : nextEvent.strHomeTeam;
      diary.unshift({ when: nextEvent.dateEvent ? fmtDay(nextEvent.dateEvent) : "Soon", emoji: "📅", text: `Next up: vs ${foe}`, mood: "neutral", at: Date.now() });
    }
    // Calibrate mood so a single close loss doesn't trigger a full
    // torrential downpour — weigh recent results/form and heavy margins.
    const recentParsed = results.slice(0, 5).map(read);
    const netForm = recentParsed.reduce((s, r) => s + (r.mood === "happy" ? 1 : r.mood === "sad" ? -1 : 0), 0);
    let mood: FiniLiveMood = latest.mood;
    const close = Math.max(1, Math.floor(FACTS[sportOf(sport) ?? "soccer"].big / 5));
    if (latest.mood === "sad" && latest.margin >= -close && netForm >= -1) {
      mood = "neutral";
    } else if (latest.mood === "happy" && netForm <= -2) {
      mood = "neutral";
    }
    const rankTxt = standing?.rank
      ? ` · ${ordinal(standing.rank)}${t.strLeague ? ` in ${t.strLeague}` : ""}${standing.points != null ? ` (${standing.points} pts)` : ""}`
      : "";
    if (standing?.rank) {
      diary.unshift({
        when: standing.form ? `Form: ${standing.form}` : "League table",
        emoji: "📊",
        text: `${ordinal(standing.rank)}${t.strLeague ? ` in ${t.strLeague}` : ""} · ${standing.win ?? 0}W–${standing.draw ?? 0}D–${standing.loss ?? 0}L`,
        mood: mood === "happy" ? "happy" : mood === "sad" ? "sad" : "neutral",
      });
    }
    // Against how they usually do, so a team that always wins is no better to have than one that never does. Old news counts for nothing.
    const points = recentParsed.map((r) => (r.mood === "happy" ? 1 : r.mood === "sad" ? -1 : 0)), rest = points.slice(1), fresh = Date.now() - Date.parse(results[0].dateEvent) < 8 * 864e5;
    const form = fresh ? clamp((points[0] - (rest.length ? rest.reduce<number>((a, b) => a + b, 0) / rest.length : 0)) / 1.5) : 0;
    return { credit, form, now: `${called} ${latest.verb.toLowerCase()} ${latest.rest}${latest.when ? ` on ${latest.when}` : ""}.`, mood, football, game, subject: called, headline: `${latest.icon} ${called} ${latest.verb.toLowerCase()} ${latest.rest}${rankTxt}`, diary };
  },
};

/* ---------------------------------------------------------- Your game record */
const gameSource: MoodSource = {
  id: "game",
  label: "Your battles",
  emoji: "🏆",
  blurb: "Your Finiboo rides your own Fight Club form — it's chuffed on a winning run, glum on a losing one.",
  fields: [],
  async resolve(_config, ctx) {
    const rec = ctx.gameRecord;
    const total = (rec?.wins ?? 0) + (rec?.losses ?? 0) + (rec?.draws ?? 0);
    if (!rec || total === 0) return neutral("🥚 No battles yet");
    const rate = Math.round((rec.wins / total) * 100);
    let mood: FiniLiveMood = "neutral";
    let icon = "😐";
    if (rate >= 60) { mood = "happy"; icon = "🏆"; }
    else if (rate < 40) { mood = "sad"; icon = "🥀"; }
    return { mood, subject: "Your Fight Club battles", headline: `${icon} ${rec.wins}W–${rec.losses}L · ${rate}% win rate` };
  },
};

/* ------------------------------------------------------------ Cozy clock */
/** Zero-API, always-available mood driven by local time of day — great for kids'
 *  bedtime routines and instant offline widgets. */
export function daycycleReading(hour = new Date().getHours()): MoodReading {
  const diary: DiaryEntry[] = [
    { when: "Morning", emoji: "🌅", text: "Woke up wiggly & ready to play", mood: "happy" },
    { when: "Afternoon", emoji: "☀️", text: "Bouncy daytime hangout", mood: "happy" },
    { when: "Evening", emoji: "🌇", text: "Golden hour loaf & cocoa", mood: "neutral" },
    { when: "Bedtime", emoji: "🌙", text: "Sleepy plushie tuck-in", mood: "sad" },
  ];
  if (hour >= 7 && hour < 12) {
    return { mood: "happy", subject: "Morning", headline: "🌅 Bright morning bounce!", diary };
  }
  if (hour >= 12 && hour < 17) {
    return { mood: "happy", subject: "Daytime", headline: "☀️ Wide awake & playful", diary };
  }
  if (hour >= 17 && hour < 21) {
    return { mood: "neutral", subject: "Evening", headline: "🌇 Winding down for the evening", diary };
  }
  return { mood: "sad", subject: "Bedtime", headline: "🌙 Sleepy time — shhh!", diary };
}

const daycycleSource: MoodSource = {
  id: "daycycle",
  label: "Cozy clock",
  emoji: "🌙",
  blurb: "Lives on your local time — bouncy in the morning, chilled at dusk, sleepy at bedtime. Works offline!",
  fields: [],
  async resolve() {
    return daycycleReading();
  },
};

export const MOOD_SOURCES: MoodSource[] = [
  daycycleSource,
  weatherSource,
  sportsSource,
  gameSource,
  ...MORE_SOURCES,
];

export function moodSourceById(id: string): MoodSource | undefined {
  return MOOD_SOURCES.find((s) => s.id === id);
}

type Kept = { at: number; reading: Promise<MoodReading>; lively?: boolean };
const kept = new Map<string, Kept>();
const FRESH = 9 * 60_000, SOON = 50_000;
/** Changing by the minute: its game is on, or about to be. */
export const lively = (r: MoodReading | null | undefined, now = Date.now()) => !!r?.game && (r.game.kind === "playing" || (r.game.kick > now && r.game.kick - now < 10 * 60_000));
/** What a link says today. Asked at most once every nine minutes, however many places want to know. */
export function readLink(link: { sourceId: string; config: Record<string, string> }, ctx: ResolveCtx): Promise<MoodReading> {
  const source = moodSourceById(link.sourceId);
  if (!source) return Promise.reject(new Error("Unknown source"));
  if (source.id === "game" || source.id === "daycycle") return source.resolve(link.config, ctx);
  const key = JSON.stringify([link.sourceId, link.config]), was = kept.get(key);
  if (was && Date.now() - was.at < (was.lively ? SOON : FRESH)) return was.reading;
  const reading = source.resolve(link.config, ctx), forget = () => { if (kept.get(key)?.reading === reading) kept.delete(key); };
  const now: Kept = { at: Date.now(), reading };
  kept.set(key, now);
  reading.then((r) => { now.lively = lively(r); if (/^couldn't/i.test(r.headline)) forget(); }, forget);
  return reading;
}
