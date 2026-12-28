/** The cup of the day: the same three, the same basket and the same rivals for everyone, and one go at it. */
import { createRng } from "../rng";
import { BROKEN } from "../meet";
import { ordinary } from "../run/roster";
import { bossFor } from "./bosses";
import { newDojoRun, resolveDojoBattle, SNACK_LIST, stepDojo, BAG_SIZE } from "./index";
import { cups } from "./ladder";
import type { DojoRun } from "./types";

export const DAILY_STARS = { won: 20, lost: 5 };

/** Days change at midnight UTC, the same for everyone. */
export const dayOf = (now = new Date()) => now.toISOString().slice(0, 10);
const dayNumber = (day: string) => Math.floor(Date.parse(day) / 864e5);

const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
/** How far apart the best and worst orders are against the boss. 0 would mean nothing to work out. */
function matters(run: DojoRun): number {
  const rival = [bossFor(run.tier).unit, ...run.rival.slice(1)];
  const won = ORDERS.map((o) => {
    let n = 0;
    for (let i = 1; i <= 8; i++) n += Number(resolveDojoBattle(o.map((k) => run.team[k]), rival, 7919 * i).outcome !== "them");
    return n;
  });
  return Math.max(...won) - Math.min(...won);
}

export function dailyCup(day: string): DojoRun {
  const n = dayNumber(day);
  const rng = createRng(n * 7919 + 17);
  const cast = ordinary.filter((f) => f.tokenId !== BROKEN && f.tokenId !== bossFor(cups[n % 3].id).unit.tokenId).map((f) => f.tokenId);
  // A few possible days, and the one where the order matters most.
  const [best] = Array.from({ length: 5 }, () => {
    const three: number[] = [];
    while (three.length < 3) { const id = rng.pick(cast); if (!three.includes(id)) three.push(id); }
    const run = newDojoRun(rng.int(1, 2147483647), three, {}, cups[n % 3].id);
    return { run, score: matters(run) };
  }).sort((a, b) => b.score - a.score);
  const bag = Array.from({ length: BAG_SIZE }, () => rng.pick(SNACK_LIST).id);
  // Three hearts whatever the cup, so everyone gets to meet the boss.
  return { ...best.run, bag, hearts: 3, entered: true, matched: "generated" };
}

/** Where a go at it stands. `left` is how many were still up after each battle, or -1 for a loss. */
export interface DailyGo { day: string; /** Who everyone was given. */ three: number[]; run: DojoRun; left: number[] }

export const newGo = (day: string): DailyGo => { const run = dailyCup(day); return { day, three: run.team.map((u) => u.tokenId), run, left: [] }; };

/** On to the next battle, or the end. */
export function goOn(go: DailyGo): DailyGo {
  const { battle } = go.run;
  if (!battle) return go;
  const up = battle.frames[battle.frames.length - 1].you.filter((u) => u.hp > 0).length;
  return { ...go, run: { ...stepDojo(go.run, { type: "continue" }), battle: undefined }, left: [...go.left, battle.outcome === "them" ? -1 : up] };
}
export const isOver = (go: DailyGo) => go.run.phase === "won" || go.run.phase === "lost";
/** Everyone who was still standing, over the three battles: 0 to 9. */
export const stood = (go: DailyGo) => go.left.reduce((n, x) => n + Math.max(0, x), 0);
