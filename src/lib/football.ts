/** What kind of day it is for a football fan, from their team's last results and next game. The same days as the app's (Sources.java). */
import { COLOURS, type Football, type Game } from "../components/three/football/days";

/** One game, as TheSportsDB tells it. */
type Event = { idHomeTeam?: string; strHomeTeam?: string; strAwayTeam?: string; intHomeScore?: string | number | null; intAwayScore?: string | number | null; dateEvent?: string; strTime?: string; strTimestamp?: string; strPostponed?: string };
type Team = { idTeam?: string; strTeam: string; strColour1?: string | null; strColour2?: string | null };
const HOUR = 3_600_000, DAY = 24 * HOUR;

/** When it starts, in milliseconds. Games come with a day, and mostly with a time in UTC. */
function starts(e: Event): { at: number; timed: boolean } | null {
  const stamp = e.strTimestamp || (e.dateEvent && e.strTime && !/^00:00/.test(e.strTime) ? `${e.dateEvent}T${e.strTime.slice(0, 8)}` : "");
  const at = stamp ? Date.parse(/Z|[+-]\d\d:?\d\d$/.test(stamp) ? stamp : `${stamp.replace(" ", "T")}Z`) : NaN;
  if (Number.isFinite(at)) return { at, timed: true };
  const day = e.dateEvent ? Date.parse(`${e.dateEvent}T00:00:00`) : NaN;
  return Number.isFinite(day) ? { at: day, timed: false } : null;
}
const nights = (from: number, to: number) => Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY);

/** Two colours to paint a ground in. Ours when there are none, and never two that look the same. */
export function coloursOf(t: Team): [string, string] {
  const [a, b] = [t.strColour1, t.strColour2].map((c) => (/^#[0-9a-f]{6}$/i.test(c?.trim() ?? "") ? c!.trim().toLowerCase() : null));
  if (!a) return COLOURS;
  const far = (x: string, y: string) => [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(x.slice(i, i + 2), 16) - parseInt(y.slice(i, i + 2), 16)), 0) > 90;
  return [a, b && far(a, b) ? b : far(a, "#ffffff") ? "#ffffff" : "#33283f"];
}

export function gameOf(team: Team, results: readonly Event[], coming: Event | null, now = Date.now()): Game {
  const home = (e: Event) => (e.idHomeTeam && team.idTeam ? e.idHomeTeam === team.idTeam : e.strHomeTeam === team.strTeam);
  const foe = (e: Event) => (home(e) ? e.strAwayTeam : e.strHomeTeam) ?? "";
  const score = (e: Event): [number, number] | null => {
    const [h, a] = [e.intHomeScore, e.intAwayScore].map((n) => (n === null || n === undefined || n === "" ? NaN : Number(n)));
    return Number.isFinite(h) && Number.isFinite(a) ? (home(e) ? [h, a] : [a, h]) : null;
  };
  const played = results.flatMap((e) => { const s = score(e), at = starts(e); return s && at && at.at <= now ? [{ e, s, at: at.at }] : []; }).sort((a, b) => a.at - b.at);
  const last = played.at(-1), next = coming && !/^yes$/i.test(coming.strPostponed ?? "") ? starts(coming) : null;
  const sleeps = next ? nights(now, next.at) : -1, since = last ? nights(last.at, now) : Infinity;
  const under = !!next?.timed && now >= next.at, live = under && now < next!.at + 2 * HOUR, over = !!next && (sleeps < 0 || (under && !live));

  let kind: Football, about: "last" | "next" = "next";
  if (live) kind = "playing";
  else if (over && sleeps >= -1 && !(last && last.at >= next!.at)) kind = "match"; // finished, and nobody has said how
  else if (next && !over && sleeps === 0 && since !== 0) kind = "matchday";
  else if (last && since < 4) { const by = last.s[0] - last.s[1]; kind = by >= 3 ? "bigwin" : by > 0 ? "win" : by === 0 ? "draw" : by > -3 ? "loss" : "bigloss"; about = "last"; }
  else { kind = (last && since < 14) || (sleeps >= 0 && sleeps <= 21) ? "match" : "rest"; if (!next || over) about = "last"; }

  const board = about === "last" ? last?.e : coming ?? undefined, kick = board ? starts(board) : null;
  return {
    kind, us: team.strTeam, foe: board ? foe(board) : "", home: !board || home(board), score: about === "last" && last ? last.s : null,
    kick: kick?.timed ? kick.at : 0, next: next?.timed && !over ? next.at : 0, sleeps: over ? -1 : sleeps,
    form: played.slice(-5).map(({ s }) => (s[0] > s[1] ? "W" : s[0] < s[1] ? "L" : "D")).join(""), colours: coloursOf(team),
  };
}
