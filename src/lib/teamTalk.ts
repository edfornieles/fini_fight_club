/** A real team that comes up in the talk, and its real results for the Finiboo to go by. ed, 28 December 2026: "they should
 *  know the score". Only football and basketball, the sports SportScore keeps up with (sportscore.ts), and only when the
 *  talk is about sport: half the towns on earth have a team named after them. */
import { SLUGS } from "../components/three/football/slugs";
import { PICKS, plain } from "../components/three/football/teams";
import { type Event, LIVE } from "./football";
import { fromSportScore } from "./sportscore";

type Pick = (typeof PICKS)[number];
const SPORT = /\b(scores?|scored|won|wins?|winning|lost|lose|losing|beat|beaten|drew|matche?s?|goals?|goalie|keeper|football|footy|soccer|basketball|nba|wnba|league|cup|support(s|er|ing)?|fans?|teams?|vs?|results?|relegat\w+|penalt(y|ies)|offside|playoffs?|season|derby|thrashed|robbed|\d{1,3} ?- ?\d{1,3}|nil)\b/i;
/** Names that are ordinary words too, so a small letter means the word. */
const WORDS = new Set("reading,hearts,wolves,nice,lens,como,inter,derby,magic,heat,jazz,suns,kings,nets,thunder,rockets,hornets,hawks,nuggets,wings,fever,aces,tempo,mercury,sky,dream,fire,storm,liberty,sparks,bucks,wizards,pacers".split(","));
const SHORT: Record<string, string[]> = { "Manchester City": ["Man City"], "Manchester United": ["Man United", "Man U", "Manchester Utd"], "Sheffield United": ["Sheff United", "Sheff Utd"], "Sheffield Wednesday": ["Sheff Wed"], "Nottingham Forest": ["Notts Forest", "Forest"], Barcelona: ["Barca"], "Bayern Munich": ["Bayern"], "Borussia Dortmund": ["Dortmund"], "Bayer Leverkusen": ["Leverkusen"], Juventus: ["Juve"], "Crystal Palace": ["Palace"], "Golden State Warriors": ["Golden State"] };
WORDS.add("forest").add("palace");
/** Towns with two teams, where the town alone settles nothing. */
const SHARED = /^(Manchester|Sheffield|Bristol|Oxford|Orlando|New York)$/;
const LIST = PICKS.filter((p) => SLUGS[p.value]);
/** What people call it: Leicester for Leicester City, the Lakers for the Los Angeles Lakers. */
function callings(p: Pick): string[] {
  if (p.team.ask) return [p.name, ...p.team.also.filter((n) => !LIST.some((o) => o !== p && o.name !== p.name && plain(o.name).includes(plain(n))))];
  const town = /^(.+?) (City|Town|County|Athletic|Rovers|Wanderers|Argyle|North End)$/.exec(p.name)?.[1];
  return [p.name, ...p.team.also, ...(SHORT[p.name] ?? []), ...(town && !SHARED.test(town) ? [town] : []), ...(p.sports[0] === "basketball" ? [p.name.split(" ").at(-1)!] : [])];
}
const NAMES = LIST.flatMap((p) => [...new Set(callings(p))].map((name) => ({ p, name, plain: plain(name) }))).filter((n) => n.plain.length > 2).sort((a, b) => b.plain.length - a.plain.length);

/** The teams in these words, the longest name first, so "Manchester City" isn't anybody else's City. */
function named(words: string): Pick[] {
  let left = ` ${plain(words)} `;
  const out: Pick[] = [];
  for (const n of NAMES) {
    if (!left.includes(` ${n.plain} `)) continue;
    if (WORDS.has(n.plain) && !words.includes(n.name)) continue;
    left = left.replaceAll(` ${n.plain} `, " . ");
    if (!out.includes(n.p) && !out.some((o) => o.name === n.p.name)) out.push(n.p);
  }
  return out;
}

/** "and who's next?" straight after a match is still about it. "i had toast" isn't. */
const GOES_ON = /\b(next|they|them|their|who|when|play(s|ed|ing)?|again)\b/i;
/** `said`: their last messages, the newest at the end. `known`: what it already knows, its notes and the team it's linked to. */
export function teamsIn(said: string | readonly string[], known: readonly string[] = []): Pick[] {
  const [last = "", before = ""] = [said].flat().reverse();
  if (!SPORT.test(last) && !(GOES_ON.test(last) && SPORT.test(before))) return [];
  const here = named(last), now = here.length ? here : named(before);
  return (now.length ? now : named(known.filter((k) => SPORT.test(k)).join(" . "))).slice(0, 2);
}

const day = (at: number, now: number) => {
  const from = (t: number) => { const d = new Date(t); d.setHours(12, 0, 0, 0); return d.getTime(); }, n = Math.round((from(at) - from(now)) / 864e5);
  return n === 0 ? "today" : n === -1 ? "yesterday" : n === 1 ? "tomorrow" : n < -6 ? `${-n} days ago, on ${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : `on ${new Date(at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`;
};
export function resultLines(name: string, id: string, { results, next }: { results: readonly Event[]; next: Event | null }, now = Date.now()): string[] {
  const one = (e: Event) => {
    const home = e.idHomeTeam === id, foe = (home ? e.strAwayTeam : e.strHomeTeam) ?? "somebody", us = Number(home ? e.intHomeScore : e.intAwayScore), them = Number(home ? e.intAwayScore : e.intHomeScore);
    return { foe, us, them, where: home ? "at home" : "away", when: day(Date.parse(e.strTimestamp!), now) };
  };
  const lines = results.slice(0, 3).map((e) => { const g = one(e); return `${name} ${g.us > g.them ? "beat" : g.us < g.them ? "lost to" : "drew with"} ${g.foe} ${g.us}-${g.them} ${g.where} ${g.when}.`; });
  if (next?.strStatus === LIVE) { const g = one(next); lines.unshift(`RIGHT NOW: ${name} are playing ${g.foe} ${g.where}. It's ${g.us}-${g.them}${next.minute ? ` after ${next.minute} minutes` : ""} (${name}'s score first).`); }
  else if (next) { const g = one(next), at = Date.parse(next.strTimestamp!); lines.push(at > now ? `Next: ${name} play ${g.foe} ${g.where} ${g.when}.` : `${name}'s game with ${g.foe} ${g.when} has just ended, and the score isn't in yet.`); }
  return lines;
}

const kept = new Map<string, { at: number; lines: Promise<string[]> }>();
/** Undefined when no team we follow has come up. Empty when one has and its results can't be had just now. */
export async function scoresFor(said: string | readonly string[], known: readonly string[], wait = 2000): Promise<string[] | undefined> {
  const teams = teamsIn(said, known);
  if (!teams.length) return undefined;
  const now = Date.now(), all = teams.map((p) => {
    const was = kept.get(p.value);
    if (was && now - was.at < 60_000) return was.lines;
    const lines = fromSportScore(p.value, p.sports[0]).then((r) => (r ? resultLines(p.name, r.id, r) : [])).catch(() => { kept.delete(p.value); return []; });
    kept.set(p.value, { at: now, lines });
    return lines;
  });
  return Promise.race([Promise.all(all).then((l) => l.flat()), new Promise<string[]>((r) => setTimeout(r, wait, []))]);
}
