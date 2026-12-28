/** What kind of day it is for a fan of a football, American football, basketball, baseball or ice hockey team, from their team's last results and next game. The same days as the app's (Sources.java). */
import type { Football, Game } from "../components/three/football/days";
import { FACTS, sportOf } from "../components/three/football/sports";
import { kitOf } from "../components/three/football/teams";

/** One game, as TheSportsDB tells it. */
export type Event = { idHomeTeam?: string; strHomeTeam?: string; strAwayTeam?: string; intHomeScore?: string | number | null; intAwayScore?: string | number | null; dateEvent?: string; strTime?: string; strTimestamp?: string; strPostponed?: string; strStatus?: string | null; dateEventLocal?: string | null; strTimeLocal?: string | null; /** Minutes gone, while it is on. */ minute?: number };
type Team = { idTeam?: string; strTeam: string; strSport?: string | null; /** What we call it. */ called?: string; strColour1?: string | null; strColour2?: string | null };
const HOUR = 3_600_000, DAY = 24 * HOUR;

/** When it starts, in milliseconds. Games come with a day, and mostly with a time in UTC. Midnight there means nobody has said yet, unless
 *  the time where it is played says otherwise: seven in the evening in New York is midnight in UTC. */
function starts(e: Event): { at: number; timed: boolean } | null {
  const known = (t?: string | null) => !!t && !/^00:00/.test(t), there = known(e.strTimeLocal);
  const stamp = e.strTimestamp && (there || !/[T ]00:00/.test(e.strTimestamp)) ? e.strTimestamp : e.dateEvent && e.strTime && (there || known(e.strTime)) ? `${e.dateEvent}T${e.strTime.slice(0, 8)}` : "";
  const at = stamp ? Date.parse(/Z|[+-]\d\d:?\d\d$/.test(stamp) ? stamp : `${stamp.replace(" ", "T")}Z`) : NaN;
  if (Number.isFinite(at)) return { at, timed: true };
  const on = e.dateEventLocal || e.dateEvent, day = on ? Date.parse(`${on}T00:00:00`) : NaN;
  return Number.isFinite(day) ? { at: day, timed: false } : null;
}
const nights = (from: number, to: number) => Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY);

/** What to paint its ground in: the shirt it really plays in when we know it, or else TheSportsDB's colours, made easy to tell apart. */
export const coloursOf = (t: Team) => kitOf(t.called ?? t.strTeam, sportOf(t.strSport), [t.strColour1, t.strColour2]).colours;

/** Somebody is watching it, and says it is still on. */
export const LIVE = "LIVE";
const ENDED = /^(FT|AET|AOT|AP|PEN|FINAL|MATCH FINISHED|FINISHED|GAME FINISHED|AFTER (EXTRA TIME|OVER ?TIME|PENALTIES))$/i;
export function gameOf(team: Team, results: readonly Event[], coming: Event | null, now = Date.now()): Game {
  const sport = sportOf(team.strSport) ?? "soccer", { big, long } = FACTS[sport];
  const home = (e: Event) => (e.idHomeTeam && team.idTeam ? e.idHomeTeam === team.idTeam : e.strHomeTeam === team.strTeam);
  const foe = (e: Event) => (home(e) ? e.strAwayTeam : e.strHomeTeam) ?? "";
  const score = (e: Event): [number, number] | null => {
    const [h, a] = [e.intHomeScore, e.intAwayScore].map((n) => (n === null || n === undefined || n === "" ? NaN : Number(n)));
    return Number.isFinite(h) && Number.isFinite(a) ? (home(e) ? [h, a] : [a, h]) : null;
  };
  const played = results.flatMap((e) => { const s = score(e), at = starts(e); return s && at && at.at <= now && (ENDED.test(e.strStatus ?? "") || !at.timed || now >= at.at + long * HOUR) ? [{ e, s, at: at.at }] : []; }).sort((a, b) => a.at - b.at);
  const last = played.at(-1), next = coming && !/^yes$/i.test(coming.strPostponed ?? "") ? starts(coming) : null;
  const sleeps = next ? nights(now, next.at) : -1, since = last ? nights(last.at, now) : Infinity;
  const under = !!next?.timed && now >= next.at, live = under && (now < next!.at + long * HOUR || coming?.strStatus === LIVE) && !ENDED.test(coming?.strStatus ?? ""), over = !!next && (sleeps < 0 || (under && !live));

  let kind: Football, about: "last" | "next" = "next";
  if (live) kind = "playing";
  else if (over && sleeps >= -1 && !(last && last.at >= next!.at)) kind = "match"; // finished, and nobody has said how
  else if (next && !over && sleeps === 0 && since !== 0) kind = "matchday";
  else if (last && since < 4) { const by = last.s[0] - last.s[1]; kind = by >= big ? "bigwin" : by > 0 ? "win" : by === 0 ? "draw" : by > -big ? "loss" : "bigloss"; about = "last"; }
  else { kind = (last && since < 14) || (sleeps >= 0 && sleeps <= 21) ? "match" : "rest"; if (!next || over) about = "last"; }

  const board = about === "last" ? last?.e : coming ?? undefined, kick = board ? starts(board) : null;
  return {
    kind, us: team.called ?? team.strTeam, foe: board ? foe(board) : "", home: !board || home(board), score: live ? (coming!.strStatus === LIVE ? score(coming!) : null) : about === "last" && last ? last.s : null, minute: live ? coming!.minute : undefined,
    kick: kick?.timed ? kick.at : 0, next: next?.timed && !over ? next.at : 0, sleeps: over ? -1 : sleeps,
    form: played.slice(-5).map(({ s }) => (s[0] > s[1] ? "W" : s[0] < s[1] ? "L" : "D")).join(""), colours: coloursOf(team), sport,
  };
}
