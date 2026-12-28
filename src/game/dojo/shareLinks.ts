import { snapshot } from "./challenges";
import { type DailyGo, stood } from "./daily";
import type { DojoUnit } from "./index";

/** These paths return a picture preview in chat apps, then open the game (see api/share.js). */
export const teamLink = (team: DojoUnit[]) => `${location.origin}/team/${snapshot(team)}`;

/** The cup of the day. The path is from when it was a weekly puzzle, so links already sent still work. */
export const dailyLink = (go: DailyGo) => `${location.origin}/puzzle/${stood(go)}/${go.three.join("-")}`;

/** A table for two, to play live. Whoever opens it picks the game. Your team comes along, so there is something to play
 *  if you have gone by then. */
export const liveLink = (code: string, team: DojoUnit[]) => `${location.origin}/live/${code}/${snapshot(team)}`;
/** Reads "#code/team", where those links lead. The first links had a game after it, which is passed over. */
export function readLive(hash: string): { code: string; team?: string } | null {
  const [, code, team] = hash.match(/^#([a-z2-9]{10})(?:\/(v1\.[\w.~-]+)(?:\/[a-z]+)?)?$/) ?? [];
  return code ? { code, team } : null;
}

/** Where a share path leads inside the game, or null if it isn't one. */
export function sharePath(pathname: string): string | null {
  const team = pathname.match(/^\/team\/([^/]+)\/?$/);
  if (team) return "/run#" + team[1];
  const live = pathname.match(/^\/live\/(.+?)\/?$/);
  if (live) return "/versus#" + live[1];
  return /^\/puzzle(\/|$)/.test(pathname) ? "/run#daily" : null;
}
