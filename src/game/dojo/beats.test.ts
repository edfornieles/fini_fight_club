import { describe, expect, it } from "vitest";
import { MEGA_FILL, MEGA_FULL, newDojoRun, resolveDojoBattle, stepDojo } from "./index";
import { beatSeconds, INTRO, SHOT, withHits } from "./beats";

describe("battle playback", () => {
  const { frames } = stepDojo(newDojoRun(42), { type: "fight" }).battle!;

  it("plays one shot at a time and never shows health below zero", () => {
    expect(beatSeconds(frames[0], 0)).toBe(INTRO);
    for (let i = 1; i < frames.length; i++) {
      expect(beatSeconds(frames[i], i, frames[i - 1])).toBeGreaterThan((frames[i].hits.length - 1) * SHOT);
      const shown = withHits(frames[i - 1], frames[i].hits, frames[i].hits.length);
      expect([...shown.you, ...shown.them].every((u) => u.hp >= 0)).toBe(true);
    }
  });

  it("charges on the attack that lands, including blocks, and spends only the caster’s bar", () => {
    const unit = { ...frames[0].you[0], hp: 50, atk: 2, move: "tag_back" as const };
    const { frames: replay } = resolveDojoBattle(
      [{ ...unit, held: null, fill: MEGA_FULL }],
      [{ ...unit, held: "acorn" }],
      42,
    );
    const first = replay.findIndex((f) => f.hits.some((h) => h.sparksAfter !== undefined));
    const hit = replay[first].hits;
    expect(hit[0].damage).toBe(0);
    const charge = (index: number, landed: number) => {
      const f = withHits(replay[index - 1], replay[index].hits, landed);
      return [f.you[0].sparks, f.them[0].sparks];
    };
    expect(charge(first, 0)).toEqual([0, 0]);
    expect(charge(first, 1)).toEqual([MEGA_FULL, 0]);
    expect(charge(first, 2)).toEqual([MEGA_FULL, MEGA_FILL]);
    expect(replay[first + 1].hits[0].mega).toBe(true);
    expect(charge(first + 1, 1)).toEqual([0, MEGA_FILL]);
  });

  it("only lowers the side that was hit when both teams share a name", () => {
    const u = { ...frames[0].you[0], name: "Wags", hp: 5 };
    const prev = { you: [u], them: [u], hits: [], notes: [] };
    const hit = {
      attacker: "Wags",
      target: "Wags",
      targetSide: "them" as const,
      damage: 2,
      multiplier: 1,
      note: "",
    };
    const shown = withHits(prev, [hit], 1);
    expect([shown.you[0].hp, shown.them[0].hp]).toEqual([5, 3]);
    expect(withHits(prev, [hit], 0).them[0].hp).toBe(5);
  });
});
