/** Plays whole cups with new players and with collectors, to see how hard they are: npx vite-node scripts/simulateCups.ts
 *  P=packs opened, T=cups, N=cups played for each. A "+" is a player who changes the order before each battle. */
import { newDojoRun, packFor, stepDojo } from "../src/game/dojo";
import { familyMultiplier } from "../src/game/dojo/matchups";
import * as R from "../src/game/run/roster";
import { firstPack, friendsFor } from "../src/game/meet";
import { dealHand } from "../src/state/accountStore";
import * as pk from "../src/world/packs";
const roster = R.ordinary, N = +(process.env.N ?? 1500);
let s = 12345; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
Math.random = rnd;
const by = new Map(roster.map((f) => [f.tokenId, f]));
function owned(packs: number) {
  const five = firstPack(dealHand()), bud = five[Math.floor(rnd() * 5)];
  let mine = [bud, ...friendsFor(bud, five)]; mine = [...mine, ...five.filter((x) => !mine.includes(x))];
  if (!packs) return mine.slice(0, 3);
  for (let i = 0; i < packs; i++) {
    const left = roster.filter((f) => !mine.includes(f.tokenId));
    const got = pk.drawCards(left, 3, rnd);
    mine = [...mine, ...got.map((f: any) => f.tokenId)];
  }
  return mine;
}
const bestThree = (ids: number[]) => { const all = ids.map((i) => by.get(i)!).sort((a, b) => b.tier - a.tier); const t = ["tank", "striker", "healer"].flatMap((r) => all.filter((f) => f.role === r).slice(0, 1)); return [...t, ...all.filter((f) => !t.includes(f))].slice(0, 3); };
function cup(seed: number, squad: number[], tier: any, good: boolean) {
  let r = newDojoRun(seed, squad, {}, tier);
  r = { ...r, bag: packFor(r.team) };
  while (r.phase === "camp" && r.round < 50) {
    if (r.offer?.length) r = stepDojo(r, { type: "take", index: 0, target: 0 } as any);
    if (good) {
      const v = r.rival[0];
      const sc = r.team.map((u) => Math.round(u.atk * familyMultiplier(u.family, v.family)) * Math.ceil(u.hp / Math.round(v.atk * familyMultiplier(v.family, u.family))));
      r = stepDojo(r, { type: "swap", from: sc.indexOf(Math.max(...sc)), to: 0 });
    }
    r.team.forEach((u, targetIndex) => { if (!u.held && r.bag[0]) r = stepDojo(r, { type: "give", snack: r.bag[0], targetIndex }); });
    r = stepDojo(stepDojo(r, { type: "fight" }), { type: "continue" });
  }
  return r.phase === "won";
}
const say=(...a:any[])=>console.log(...a);
say("roster", roster.length);
for (const packs of (process.env.P ?? "0,2,4,8,20,60").split(",").map(Number)) {
  if (5 + packs * 3 > roster.length) continue;
  const row: string[] = []; let tiers = 0;
  for (const tier of (process.env.T ?? "meadow,sunset,moonlit").split(",")) for (const good of [false, true]) {
    let w = 0; for (let i = 0; i < N; i++) { const sq = bestThree(owned(packs)); tiers += sq.reduce((n, f) => n + f.tier, 0) / 3; w += +cup(i + 1, sq.map((f) => f.tokenId), tier, good); }
    row.push(`${tier}${good ? "+" : ""} ${(100 * w / N).toFixed(0)}`);
  }
  say(`after ${packs} packs, ${''}mean rarity ${(tiers / N / row.length / 1).toFixed(2)}:`, row.join("  "));
}
// the very same teams in both versions: how strong the rivals are
const same = [["1s", [1077, 1029, 1024]], ["mixed", [1081, 121, 1214]], ["best", [1563, 1003, 1251]]] as const;
for (const [n, ids] of same) { const row: string[] = []; for (const tier of ["meadow", "sunset", "moonlit"]) { let w = 0; for (let i = 0; i < N * 2; i++) w += +cup(i + 1, [...ids], tier, true); row.push(`${tier} ${(50 * w / N).toFixed(1)}`); } say("same team", n, ids.map((i) => by.get(i)?.tier).join(), row.join("  ")); }
