import { snapshot } from "./challenges";
import type { DojoUnit } from "./index";

/** These paths return a picture preview in chat apps, then open the game (see api/share.js). */
export const teamLink = (team: DojoUnit[]) => `${location.origin}/team/${snapshot(team)}`;

export const scoreLink = (score: number, team: DojoUnit[]) =>
  `${location.origin}/puzzle/${score}/${team.map((u) => u.tokenId).join("-")}`;

/** Where a share path leads inside the game, or null if it isn't one. */
export function sharePath(pathname: string): string | null {
  const team = pathname.match(/^\/team\/([^/]+)\/?$/);
  if (team) return "/run#" + team[1];
  return /^\/puzzle(\/|$)/.test(pathname) ? "/run#weekly" : null;
}
