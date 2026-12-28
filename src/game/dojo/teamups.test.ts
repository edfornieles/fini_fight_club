import { describe, expect, it } from "vitest";
import { baseUnit, resolveDojoBattle, type DojoUnit } from "./index";
import { roster } from "../run/roster";
import { FAMILIES } from "./matchups";
import { between, TEAM_UPS, teamUpsIn } from "./teamups";

const one = (family: DojoUnit["family"], not: number[] = []) => {
  const u = baseUnit(roster.find((f) => f.family === family && !not.includes(f.tokenId))!);
  return { ...u, special: undefined, move: "tag_back" as const, hp: 30, atk: 1 };
};
const quiet = [one("BTC"), one("SOL"), one("UNI")];

describe("team-ups", () => {
  it("gives every family two of them, and no two the same pair", () => {
    for (const f of FAMILIES) expect([f, TEAM_UPS.filter((t) => t.pair.includes(f)).length]).toEqual([f, 2]);
    expect(new Set(TEAM_UPS.map((t) => [...t.pair].sort().join())).size).toBe(TEAM_UPS.length);
  });
  it("works in either order, but only side by side", () => {
    const [sky, horn, dog] = [one("LINK"), one("UNI"), one("DOGE")];
    expect(between(sky, horn)?.id).toBe("rainbow");
    expect(between(horn, sky)?.id).toBe("rainbow");
    expect(teamUpsIn([sky, dog, horn])).toEqual([]);
    expect(teamUpsIn([dog, sky, horn]).map((x) => [x.at, x.t.id])).toEqual([[1, "rainbow"]]);
    expect(teamUpsIn(quiet)).toEqual([]);
  });
  it("has one beat each, once, as the one in front steps in", () => {
    const { frames } = resolveDojoBattle([one("LINK"), one("UNI"), one("XTZ")], quiet, 0);
    expect(frames.flatMap((f) => f.teamUp?.id ?? [])).toEqual(["rainbow", "blossom"]);
    expect(frames[1].teamUp).toMatchObject({ side: "you", id: "rainbow" });
    expect(frames[1].you.map((u) => u.hp)).toEqual([32, 32, 32]);
  });
  it("reads the same from either side, and never knocks anyone out", () => {
    for (const t of TEAM_UPS) for (const o of TEAM_UPS) {
      const a = one(t.pair[0]), b = one(o.pair[0], [a.tokenId]);
      const ids = [a.tokenId, b.tokenId];
      const left = [a, one(t.pair[1], ids)].map((u) => ({ ...u, hp: 2 }));
      const right = [b, one(o.pair[1], [...ids, left[1].tokenId])].map((u) => ({ ...u, hp: 2 }));
      const x = resolveDojoBattle(left, right, 5), y = resolveDojoBattle(right, left, 5);
      expect(x.frames.at(-1)!.you).toEqual(y.frames.at(-1)!.them);
      for (const f of x.frames.filter((f) => f.teamUp).slice(0, 2)) expect([...f.you, ...f.them].every((u) => u.hp > 0)).toBe(true);
    }
  });
});
