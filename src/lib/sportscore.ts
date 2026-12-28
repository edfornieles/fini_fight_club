/** Football and basketball results from SportScore: home and away, up to last night, and what comes next. Free while small, for "Data by
 *  SportScore" linked wherever they show: https://sportscore.com/developers/terms/. Never its badges. It turns people away for ten seconds
 *  or so when asked too fast; whoever asked then goes to TheSportsDB. */
import { SLUGS } from "../components/three/football/slugs";
import { FACTS, type Sport } from "../components/three/football/sports";
import { PICKS } from "../components/three/football/teams";
import { type Event, LIVE } from "./football";

export const SPORTSCORE = { words: "Data by SportScore", href: "https://sportscore.com/" };
const HOUR = 3_600_000;

/** One game, as SportScore tells it. */
export type Match = { home: string; away: string; home_slug: string; away_slug: string; home_score: number | string | null; away_score: number | string | null; status: string; live_minute?: number | string | null; time: string };

const theirs = (sport: Sport) => (sport === "soccer" ? "football" : sport === "basketball" ? "basketball" : null);
/** What we call each team, from its address there. */
const OURS = new Map(PICKS.flatMap((p) => (SLUGS[p.value] ? [[`${p.sports[0]} ${SLUGS[p.value]}`, p.name] as const] : [])));
const called = (name: string, slug: string, sport: Sport) => OURS.get(`${sport} ${slug}`) ?? name.replace(/&amp;/g, "&").replace(/\s+F\.?C\.?$| - [A-Z]{2}$/, "").trim();

const goals = (n: Match["home_score"]) => (n === null || n === undefined || n === "" || !Number.isFinite(Number(n)) ? null : Number(n));

/** The same shape TheSportsDB gives, latest result first, so everything after this is the same for every sport. */
export function sorted(matches: readonly Match[], slug: string, sport: Sport, now = Date.now()): { results: Event[]; next: Event | null } {
  const seen = new Set<string>(), all = matches.flatMap((m) => {
    const at = Date.parse(m.time), status = (m.status ?? "").trim().toLowerCase(), key = `${m.time} ${m.home_slug} ${m.away_slug}`;
    if (!Number.isFinite(at) || (m.home_slug !== slug && m.away_slug !== slug) || /postponed|cancell?ed|abandoned|interrupted/.test(status) || seen.has(key)) return [];
    seen.add(key);
    const h = goals(m.home_score), a = goals(m.away_score), ended = status === "finished", on = !ended && now >= at && now < at + 5 * HOUR && (status === "live" || (h !== null && a !== null && status !== "upcoming")), over = ended || (!on && now >= at + FACTS[sport].long * HOUR);
    const e: Event = {
      idHomeTeam: m.home_slug, strHomeTeam: called(m.home, m.home_slug, sport), strAwayTeam: called(m.away, m.away_slug, sport), intHomeScore: h, intAwayScore: a,
      // These times are always real ones, midnight too, and dateEvent has the hour in it so the day is right wherever you are.
      dateEvent: new Date(at).toISOString(), strTimestamp: new Date(at).toISOString(), strTimeLocal: "known", strStatus: ended ? "FT" : on ? LIVE : null, minute: (on && goals(m.live_minute ?? null)) || undefined,
    };
    return [{ e, at, over, told: ended && h !== null && a !== null }];
  }).sort((x, y) => x.at - y.at);
  const played = all.filter((x) => x.told && x.at <= now), last = played.at(-1)?.at ?? 0;
  // One that has ended but whose score isn't in yet comes before the next one, for half a day.
  const waiting = all.find((x) => x.over && !x.told && x.at > last && x.at > now - 12 * HOUR), next = all.find((x) => !x.over);
  return { results: played.slice(-5).reverse().map((x) => x.e), next: (waiting ?? next)?.e ?? null };
}

/** Null when it is a sport or a team SportScore doesn't have for us. Throws when it can't be reached or has nothing to say. */
export async function fromSportScore(saved: string, sport: Sport | null): Promise<{ id: string; results: Event[]; next: Event | null } | null> {
  const slug = SLUGS[saved], path = sport && theirs(sport);
  if (!slug || !path) return null;
  const r = await fetch(`https://sportscore.com/api/widget/team/?limit=20&sport=${path}&slug=${encodeURIComponent(slug)}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const matches = ((await r.json())?.matches ?? []) as Match[];
  if (!matches.length) throw new Error("no games");
  return { id: slug, ...sorted(matches, slug, sport) };
}
