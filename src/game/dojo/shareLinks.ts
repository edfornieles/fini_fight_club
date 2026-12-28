import { snapshot } from "./challenges";
import { type DailyGo, stood } from "./daily";
import type { DojoUnit } from "./index";

/** These paths return a picture preview in chat apps, then open the game (see api/share.js). */
export const teamLink = (team: DojoUnit[]) => `${location.origin}/team/${snapshot(team)}`;

/** The cup of the day. The path is from when it was a weekly puzzle, so links already sent still work. */
export const dailyLink = (go: DailyGo) => `${location.origin}/puzzle/${stood(go)}/${go.three.join("-")}`;

/** Where a share path leads inside the game, or null if it isn't one. */
export function sharePath(pathname: string): string | null {
  const team = pathname.match(/^\/team\/([^/]+)\/?$/);
  if (team) return "/run#" + team[1];
  return /^\/puzzle(\/|$)/.test(pathname) ? "/run#daily" : null;
}
