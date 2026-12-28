/** What your favourite says when you come back on a new day. Only things that really happened, and only since it last told you some. */
import type { Page } from "../world/lore";

type Battle = { at: number; outcome: "you" | "them" | "draw"; rival: string; ids: number[] };
type Race = { at: number; fini: number; track: string; place: number };
export type Since = {
  tokenId: number;
  now: number;
  /** The last time you were together, and the last time it told you its news. */
  lastSeen: number | null;
  told: number;
  battles: readonly Battle[];
  races: readonly Race[];
  /** Its diary about whatever it is linked to. */
  pages?: readonly Page[];
};
const DAY = 864e5;
/** Your own midnight, not the server's: "yesterday" is a word for people. */
const date = (at: number) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** Weather pages carry only a date, read as midnight UTC. West of London that would be the evening before. */
const pageDay = (at: number) => { const d = new Date(at); return at % DAY ? at : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime(); };
export const daysApart = (from: number, to: number) => Math.round((date(to) - date(from)) / DAY);
/** Mondays (UTC) since the beginning, as the weekly puzzle counts them. */
const week = (at: number) => Math.floor((at / DAY + 3) / 7);
/** Some rivals only have the game's own label, which is no name to say out loud. */
const rivalName = (label: string) => (/^(player team|practice rival|friend.s snapshot)$/i.test(label.trim()) ? "that other team" : label);
const PLACE = ["", "won", "came second", "came third", "came fourth", "came last"];
const TRACK: Record<string, string> = { wood: "Acornwood", cove: "Coral Cove", star: "the Starlight Loop" };

/** True once a day: you were here before, but not yet today. */
export const isNewDay = (lastSeen: number | null, now: number): lastSeen is number => !!lastSeen && daysApart(lastSeen, now) >= 1;

export function sinceLast({ tokenId, now, lastSeen, told, battles, races, pages = [] }: Since): string | null {
  if (!isNewDay(lastSeen, now)) return null;
  const said: string[] = [], away = daysApart(lastSeen, now);
  if (away > 2) said.push(`${away} days. I counted.`);

  const recent = (at: number) => at > told && at <= now && now - at < 7 * DAY;
  const battle = battles.find((b) => b.ids.includes(tokenId) && recent(b.at)), race = races.find((r) => r.fini === tokenId && recent(r.at));
  // A page is dated from the start of its day, so today's own page (which has only just begun) waits for tomorrow.
  const page = pages.find((p) => p.at !== undefined && p.fact && !/^(Next up|Playing now)/.test(p.fact) && daysApart(pageDay(p.at), now) >= 1 && daysApart(lastSeen, pageDay(p.at)) >= 0);
  if (page) said.push(`${daysApart(pageDay(page.at!), now) === 1 ? "Yesterday" : page.when}: ${page.fact!.replace(/[.\s]+$/, "")}.`, page.words);
  else if (battle && (!race || battle.at > race.at)) {
    const who = rivalName(battle.rival);
    said.push(battle.outcome === "you" ? `I'm still thinking about how we beat ${who}. I may have told everyone.` : battle.outcome === "draw" ? `We drew with ${who}. I'd like to know who really won.` : `I've been going over that battle with ${who}. I want another go.`);
  } else if (race) {
    const where = TRACK[race.track] ?? "our last track";
    said.push(race.place === 1 ? `We won at ${where}. I've been walking like it.` : `We ${PLACE[race.place] ?? "finished"} at ${where}. I think there's a faster way round.`);
  }
  if (week(lastSeen) !== week(now)) said.push("There's a new weekly puzzle, too. I haven't peeked.");
  return said.length ? said.join(" ") : null;
}
