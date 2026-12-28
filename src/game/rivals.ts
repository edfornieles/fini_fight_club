/** Who has beaten a Finiboo, and whether it has got its own back. Kept with the player's battles (dojoStore.ts), so the
 *  same rival can turn up in the chat, in its mood, in its diary and in the first thing it says. */
import type { DojoRun, DojoUnit } from "./dojo/types";
import type { Track } from "./rally/course";

/** `lost` and `won`: how often this one finished ahead of it, or behind. `at`: the last time either happened. */
export type Score = { lost: number; won: number; at: number; on: Track | "battle" };
/** By your Finiboo, then by rival. */
export type Rivals = Record<number, Record<number, Score>>;
const MOST = 12, DAY = 864e5, FORGOTTEN = 30 * DAY;

function add(all: Rivals, fini: number, rival: number, side: "lost" | "won", at: number, on: Score["on"]): Rivals {
  const old = all[fini]?.[rival] ?? { lost: 0, won: 0, at, on };
  const mine = { ...all[fini], [rival]: { ...old, [side]: old[side] + 1, at, on } };
  const kept = Object.entries(mine).sort((a, b) => b[1].at - a[1].at).slice(0, MOST);
  return { ...all, [fini]: Object.fromEntries(kept) };
}

/** Only whoever finished just ahead counts as having beaten it. Behind it, only the ones it had a score to settle with. */
export function afterRace(all: Rivals, fini: number, order: readonly number[], at: number, on: Track): Rivals {
  const place = order.indexOf(fini);
  if (place < 0) return all;
  let next = all;
  for (const id of order.slice(place + 1)) if (all[fini]?.[id]) next = add(next, fini, id, "won", at, on);
  return place > 0 ? add(next, fini, order[place - 1], "lost", at, on) : next;
}

/** Whoever knocked it out, or failing that hit your team hardest. */
export function beatenBy(run: DojoRun, name: string): number | undefined {
  const frames = run.battle?.frames ?? [], hits = frames.flatMap((f) => f.hits).filter((h) => h.targetSide === "you");
  const idOf = (who?: string) => frames[0]?.them.find((u) => u.name === who)?.tokenId;
  const out = frames.at(-1)?.you.find((u) => u.name === name && u.hp <= 0) && hits.filter((h) => h.target === name).at(-1)?.attacker;
  if (out) return idOf(out);
  const hurt = new Map<string, number>();
  for (const h of hits) hurt.set(h.attacker, (hurt.get(h.attacker) ?? 0) + h.damage);
  return idOf([...hurt].sort((a, b) => b[1] - a[1])[0]?.[0]);
}
export function afterBattle(all: Rivals, run: DojoRun, team: readonly DojoUnit[], at: number): Rivals {
  let next = all;
  for (const u of team) {
    if (run.battle?.outcome === "them") { const by = beatenBy(run, u.name); if (by && by !== u.tokenId) next = add(next, u.tokenId, by, "lost", at, "battle"); }
    if (run.battle?.outcome === "you") for (const r of run.battle.frames?.[0]?.them ?? []) if (all[u.tokenId]?.[r.tokenId]) next = add(next, u.tokenId, r.tokenId, "won", at, "battle");
  }
  return next;
}

export type Rival = Score & { id: number; /** They have beaten it at least as often as it beat them. */ settled: boolean };
/** The one it can't stop talking about: the biggest score still open, or else one it has lately settled. */
export function rivalOf(all: Rivals | undefined, fini: number, now: number): Rival | null {
  const list = Object.entries(all?.[fini] ?? {}).map(([id, s]) => ({ ...s, id: Number(id), settled: s.won >= s.lost })).filter((r) => r.lost > 0 && now - r.at < FORGOTTEN);
  const open = list.filter((r) => !r.settled).sort((a, b) => b.lost - b.won - (a.lost - a.won) || b.at - a.at)[0];
  return open ?? list.sort((a, b) => b.at - a.at).find((r) => now - r.at < 7 * DAY) ?? null;
}
