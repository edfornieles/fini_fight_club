/** The Finiboo micro dramas, as a player's own Finiboo knows them: it gossips, takes a side, and may turn out to be
 *  somebody's cousin. It never spoils one: nothing about an episode the player hasn't watched goes to the chat except
 *  its teaser, so there is nothing to let slip.
 *
 *  To bring out an episode, add it here on the day. This repository is public, so `happened`, `sides` and `noticed`
 *  must not be added before then. The page that shows it calls sawEpisode(id) (state/dramaStore.ts) when it ends. */
import { cousins } from "./household";

export type Episode = {
  /** Never changes, and never used twice. */
  id: string;
  series: string; n: number; title: string;
  /** When it comes out, as "2027-01-08T18:00Z", and where to watch it on this site. */
  out: string; watch: string;
  /** Everyone in it. */
  cast: readonly number[];
  /** One sentence for those who haven't seen it. It must give nothing away. */
  teaser: string;
  /** What happens, ending and all, in two or three plain sentences. */
  happened: string;
  /** The two people could side with, and the best reason for each. */
  sides: readonly [readonly [who: number, because: string], readonly [who: number, because: string]];
  /** Small things a bystander might have seen. They change nothing. */
  noticed?: readonly string[];
  /** What the story hasn't told yet, or must stay unexplained. */
  open?: string;
  /** In the cast, but nobody's cousin, because that would mean something. */
  noKin?: readonly number[];
};

export const EPISODES: readonly Episode[] = [];

const mix = (n: number, s: string) => { let h = n; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; return h >>> 0; };
export const outNow = (now: number, all = EPISODES) => all.filter((e) => Date.parse(e.out) <= now).sort((a, b) => Date.parse(b.out) - Date.parse(a.out));
/** The latest one out, if they haven't seen it and it's still news. */
export const unseen = (now: number, seen: readonly string[], all = EPISODES): Episode | null => {
  const last = outNow(now, all)[0];
  return last && !seen.includes(last.id) && now - Date.parse(last.out) < 14 * 864e5 ? last : null;
};
/** Whose side it is on. For one who isn't in it, the same in every episode with the same two. */
export function sideOf(me: number, e: Episode): Episode["sides"][number] {
  const kin = e.sides.find(([who]) => who === me) ?? e.sides.find(([who]) => !e.noKin?.includes(who) && cousins(me, who));
  return kin ?? e.sides[mix(me, `${e.series}${[e.sides[0][0], e.sides[1][0]].sort().join()}`) % 2];
}

/** What the chat is told, said to "you". Newest first, and only ever two episodes. */
export function dramaWords(me: number, seen: readonly string[], now: number, nameOf: (id: number) => string, all = EPISODES): string[] {
  const out = outNow(now, all), said: string[] = [], fresh = unseen(now, seen, all);
  if (fresh) said.push(`${fresh.series}, episode ${fresh.n}, "${fresh.title}", is out and your friend HASN'T seen it. All you may say: ${fresh.teaser} You've seen it and you're bursting, but you don't know a way to tell it without spoiling it, so you tell them to watch it.`);
  for (const e of out.filter((x) => seen.includes(x.id)).slice(0, fresh ? 1 : 2)) {
    const [who, because] = sideOf(me, e), kin = e.cast.find((id) => id !== me && !e.noKin?.includes(id) && cousins(me, id)), noticed = e.noticed?.length ? e.noticed[mix(me, e.id) % e.noticed.length] : "";
    said.push([
      `${e.series}, episode ${e.n}, "${e.title}". You've both seen it. ${e.happened}`,
      e.cast.includes(me) ? "You're in this one yourself. You were there, and you tell it your way." : kin ? `${nameOf(kin)} is your cousin, and you bring that up more than you need to.` : "",
      who === me ? `You think you were right: ${because}.` : `You're on ${nameOf(who)}'s side: ${because}.`,
      noticed ? `You think you're the only one who noticed: ${noticed}.` : "",
      e.open ? `Nobody knows this yet, so guess if you like, but never say you know: ${e.open}.` : "",
    ].filter(Boolean).join(" "));
  }
  return said;
}
