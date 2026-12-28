import { snapshot } from "./challenges";
import { type DailyGo, stood } from "./daily";
import type { DojoUnit } from "./index";
import { type Choice, type Kind, kinds } from "../../live/table";

/** These paths return a picture preview in chat apps, then open the game (see api/share.js). */
export const teamLink = (team: DojoUnit[]) => `${location.origin}/team/${snapshot(team)}`;

/** The cup of the day. The path is from when it was a weekly puzzle, so links already sent still work. */
export const dailyLink = (go: DailyGo) => `${location.origin}/puzzle/${stood(go)}/${go.three.join("-")}`;

/** A table for two, to play live, with the game you want to play. Your team comes along, so there is something to play
 *  if you have gone when they open it. */
export const liveLink = (code: string, team: DojoUnit[], game: Choice = "set") => `${location.origin}/live/${code}/${snapshot(team)}${game === "set" ? "" : "/" + game}`;
/** Reads "#code/team/game", where those links lead. */
export function readLive(hash: string): { code: string; team?: string; game?: Kind } | null {
  const [, code, team, game] = hash.match(/^#([a-z2-9]{10})(?:\/(v1\.[\w.~-]+)(?:\/([a-z]+))?)?$/) ?? [];
  return code ? { code, team, game: kinds.find((k) => k === game) } : null;
}

/** Where a share path leads inside the game, or null if it isn't one. */
export function sharePath(pathname: string): string | null {
  const team = pathname.match(/^\/team\/([^/]+)\/?$/);
  if (team) return "/run#" + team[1];
  const live = pathname.match(/^\/live\/(.+?)\/?$/);
  if (live) return "/versus#" + live[1];
  return /^\/puzzle(\/|$)/.test(pathname) ? "/run#daily" : null;
}
