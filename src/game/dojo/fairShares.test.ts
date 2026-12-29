import { describe, expect, it } from "vitest";
import { newSpecials } from "../run/newSpecials";
import { baseUnit, resolveDojoBattle, type DojoUnit } from "./index";
import { firstThirty, roster } from "../run/roster";

const marxiboo = newSpecials.find((f) => f.name === "Marxiboo")!;
const shares = (frames: ReturnType<typeof resolveDojoBattle>["frames"]) => frames.filter((f) => f.notes.some((n) => n.includes("Fair Shares")));

describe("Fair Shares", () => {
  const rich = (hp: number): DojoUnit => ({ ...baseUnit(firstThirty[0]), hp, held: null, move: "counter_pop" });
  const me = { ...baseUnit(marxiboo), move: "counter_pop" as const };
  it("splits the health of the two in front evenly, once, and makes none up", () => {
    const { frames } = resolveDojoBattle([me], [rich(20)], 0), [f] = shares(frames);
    expect(shares(frames)).toHaveLength(1);
    expect(f.you[0].hp + f.them[0].hp).toBe(me.hp + 20);
    expect(Math.abs(f.you[0].hp - f.them[0].hp)).toBeLessThan(2);
  });
  it("waits while he is the one with more", () => {
    const { frames } = resolveDojoBattle([me], [rich(3)], 0);
    expect(shares(frames)).toHaveLength(0);
  });
  it("is worth about as much as the power others of his rarity have", () => {
    let own = 0, usual = 0;
    const pool = roster.filter((f) => f.tier >= 2), n = 1500;
    const pick = (i: number, k: number) => pool[(i * 7919 + k * 104729) % pool.length];
    for (let i = 0; i < n; i++) {
      const pals = [pick(i, 1), pick(i, 2)].map((f) => baseUnit(f)), foes = [pick(i, 3), pick(i, 4), pick(i, 5)].map((f) => baseUnit(f));
      const at = i % 3, team = (u: DojoUnit) => [...pals.slice(0, at), u, ...pals.slice(at)], m = baseUnit(marxiboo);
      own += +(resolveDojoBattle(team(m), foes, i + 1).outcome === "you");
      usual += +(resolveDojoBattle(team({ ...m, special: "rainbow" }), foes, i + 1).outcome === "you");
    }
    console.log("wins in 100:", (own / n) * 100, "with Rainbow Burst:", (usual / n) * 100);
    expect(Math.abs(own - usual) / n).toBeLessThan(0.06);
  });
});
