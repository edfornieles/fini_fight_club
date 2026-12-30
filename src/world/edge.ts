/**
 * The very small difference it makes in any game that a Finiboo's linked thing is having a good day, or a bad one.
 *
 *   freshen([1207, 1145, 1081])   ahead of time, where a team is chosen: looks their links up again. Never throws, never waits long.
 *   edgeOf(1207)                  as a game starts: -0.03 to 0.03. No network. Keep it with the game, so a replay never changes.
 *   edgeWords(1207)               why, in the Finiboo's own words, or "". Never show players a number or a win chance.
 *
 * It is 0 for a Finiboo with no link, and when what we know is missing, older than a day or about another link. Every link is measured
 * against its own ordinary days (lib/form.ts), so nobody gains by picking the "best" thing. Worked out on the player's own device, like
 * the battles and races it is used in: somebody who tampers with it can never get more than MOST.
 */
import { clamp } from "../lib/form";
import { readLink, type MoodReading } from "../lib/moodSources";
import { fixedLink } from "./fixedLinks";
import { moodLinkFor, type MoodLink } from "../state/moodLinkStore";

export const MOST = 0.03;
const KEY = "fini.edge.v1", OLD = 24 * 36e5;
type Kept = { link: string; form: number; subject: string; at: number };
let memory: Record<string, Kept> | null = null;
const all = (): Record<string, Kept> => {
  if (memory) return memory;
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); memory = v && typeof v === "object" ? v : {}; } catch { memory = {}; }
  return memory!;
};
const nameOf = (l: MoodLink) => JSON.stringify([l.sourceId, l.config]);

/** Called with every new reading. One that says nothing about today leaves the last good one to run out by itself. */
export function keepEdge(tokenId: number, link: MoodLink, r: Pick<MoodReading, "form" | "subject">, now = Date.now()) {
  if (typeof r.form !== "number" || !Number.isFinite(r.form)) return;
  all()[tokenId] = { link: nameOf(link), form: clamp(r.form), subject: r.subject ?? "", at: now };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* private window: kept until the page closes */ }
}
function known(tokenId: number, now: number): Kept | null {
  const link = moodLinkFor(tokenId), k = all()[tokenId];
  return link && k && k.link === nameOf(link) && now - k.at < OLD && now >= k.at - 6e4 && Number.isFinite(k.form) ? k : null;
}
export const edgeOf = (tokenId: number, now = Date.now()): number => clamp(known(tokenId, now)?.form ?? 0) * MOST;

/** Only when it is enough to notice. */
export function edgeWords(tokenId: number, now = Date.now()): string {
  const k = known(tokenId, now), it = k?.subject;
  if (!k || !it || Math.abs(k.form) < 0.25) return "";
  if (fixedLink(tokenId)?.config.way === "down") return k.form > 0 ? "Chips are down. I feel marvellous." : "Chips are up. I'm not sulking.";
  return k.form > 0.7 ? `Best day in ages for ${mid(it)}. I'm buzzing.` : k.form > 0 ? `Good day for ${mid(it)}. I can feel it.` : k.form < -0.7 ? `Rough day for ${mid(it)}. My legs are heavy.` : `Slow day for ${mid(it)}. I'm a bit flat.`;
}
const mid = (s: string) => s.replace(/^The /, "the ");

/** `wait`: a slow answer must not hold a game up. What arrives later still counts for the next one. */
export async function freshen(tokenIds: readonly number[], wait = 2500): Promise<void> {
  const looked = Promise.all(tokenIds.map(async (id) => {
    const link = moodLinkFor(id);
    if (!link || link.sourceId === "game") return;
    try { keepEdge(id, link, await readLink(link, { tokenId: id })); } catch { /* it stays as it was */ }
  }));
  await Promise.race([looked, new Promise((r) => setTimeout(r, wait))]);
}
/** For tests. */
export const forgetEdges = () => { memory = null; };
