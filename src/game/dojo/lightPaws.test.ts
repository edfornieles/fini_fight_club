import { describe, expect, it } from "vitest";
import { firstThirty, roster } from "../run/roster";
import { baseUnit, resolveDojoBattle, type DojoUnit } from "./index";

const who = (id: number) => baseUnit(roster.find((f) => f.tokenId === id)!), aliboo = who(11820), jenboo = who(11821);
const other = (i: number, more: Partial<DojoUnit> = {}): DojoUnit => ({ ...baseUnit(firstThirty[i]), move: "counter_pop", special: undefined, ...more });
const uses = (r: ReturnType<typeof resolveDojoBattle>) => r.frames.filter((f) => f.own);

describe("Light Paws and Best Chip", () => {
  it("takes 1 strength from whoever is opposite, once, and keeps it", () => {
    const [f, ...more] = uses(resolveDojoBattle([{ ...aliboo, move: "counter_pop" }], [other(0, { atk: 4, hp: 20 })], 0));
    expect(more).toHaveLength(0);
    expect([f.you[0].atk, f.them[0].atk]).toEqual([aliboo.atk + 1, 3]);
    expect(f.own).toMatchObject({ side: "you", name: "Light Paws", power: "take" });
  });
  it("never leaves anyone with no strength at all", () => {
    expect(uses(resolveDojoBattle([{ ...aliboo, move: "counter_pop" }], [other(0, { atk: 1, hp: 20 })], 0))).toHaveLength(0);
  });
  it("gives the next in line 2 strength, or keeps it when he's alone", () => {
    const pal = other(1), foe = other(0, { hp: 20 });
    const r = resolveDojoBattle([{ ...jenboo, move: "counter_pop" }, pal], [foe], 0), [f] = uses(r), before = r.frames[r.frames.indexOf(f) - 1];
    expect(f.you.map((u, i) => u.atk - before.you[i].atk)).toEqual([0, 2]);
    const [g] = uses(resolveDojoBattle([{ ...jenboo, move: "counter_pop" }], [foe], 0));
    expect(g.you[0].atk).toBe(jenboo.atk + 2);
  });
  it("wins about as often as others of their rarity, Aliboo a little more", () => {
    const pool = roster.filter((f) => f.tier >= 2), n = 1500, pick = (i: number, k: number) => pool[(i * 7919 + k * 104729) % pool.length];
    const wins = (u: DojoUnit) => {
      let won = 0;
      for (let i = 0; i < n; i++) {
        const pals = [pick(i, 1), pick(i, 2)].map((f) => baseUnit(f)), foes = [pick(i, 3), pick(i, 4), pick(i, 5)].map((f) => baseUnit(f)), at = i % 3;
        won += +(resolveDojoBattle([...pals.slice(0, at), u, ...pals.slice(at)], foes, i + 1).outcome === "you");
      }
      return (won / n) * 100;
    };
    const got = { aliboo: wins(aliboo), jenboo: wins(jenboo), usual: wins({ ...aliboo, atk: aliboo.atk - 1, special: "rainbow" }), usualDog: wins({ ...jenboo, special: "rainbow" }) };
    console.log("wins in 100:", got);
    expect(got.aliboo - got.usual).toBeGreaterThan(1);
    expect(got.aliboo - got.usual).toBeLessThan(8);
    expect(Math.abs(got.jenboo - got.usualDog)).toBeLessThan(6);
  });
});
