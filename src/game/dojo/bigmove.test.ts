import { describe, expect, it } from "vitest";
import { newDojoRun, resolveDojoBattle, stepDojo } from "./index";
import { dailyCup, dayOf, goOn, isOver, newGo, stood } from "./daily";
import { turningPoint } from "./turning";

const begun = (seed: number) => stepDojo(newDojoRun(seed), { type: "fight" });

describe("your one big move", () => {
  it("changes nothing that has already been seen", () => {
    for (let seed = 1; seed < 60; seed++) {
      const run = begun(seed), after = seed % (run.battle!.frames.length - 1);
      for (const kind of ["block", "strike"] as const) {
        const next = stepDojo(run, { type: "big", move: { kind, after } });
        expect(next.battle!.frames.slice(0, after + 1)).toEqual(run.battle!.frames.slice(0, after + 1));
      }
    }
  });
  it("blocks one blow, or hits harder, once", () => {
    const run = begun(5), hits = (r: typeof run) => r.battle!.frames.flatMap((f) => f.hits);
    const blocked = stepDojo(run, { type: "big", move: { kind: "block", after: 0 } });
    const block = hits(blocked).filter((h) => h.big);
    expect(block).toHaveLength(1);
    expect(block[0]).toMatchObject({ targetSide: "you", damage: 0, big: "block" });
    const struck = hits(stepDojo(run, { type: "big", move: { kind: "strike", after: 0 } })).filter((h) => h.big);
    expect(struck).toHaveLength(1);
    expect(struck[0].targetSide).toBe("them");
    expect(stepDojo(blocked, { type: "big", move: { kind: "strike", after: 1 } })).toBe(blocked);
  });
  it("is there again in the next battle", () => {
    const run = stepDojo(begun(5), { type: "big", move: { kind: "block", after: 0 } });
    const next = stepDojo({ ...stepDojo(run, { type: "continue" }), offer: undefined }, { type: "fight" });
    expect(next.big).toBeUndefined();
  });
});

describe("where it turned", () => {
  it("finds a moment and says why, in every battle that somebody won", () => {
    for (let seed = 1; seed < 400; seed++) {
      const { team, rival } = newDojoRun(seed), battle = resolveDojoBattle(team, rival, seed);
      const turn = turningPoint(battle);
      if (battle.outcome === "draw") { expect(turn).toBeNull(); continue; }
      expect(turn!.at).toBeGreaterThan(0);
      expect(turn!.line).toMatch(/[.!]$/);
      expect(turn!.line).not.toMatch(/undefined|BTC|ETH|SOL|DOGE|BNB|LINK|AVAX|UNI|MATIC|XTZ/);
    }
  });
});

describe("the cup of the day", () => {
  it("is the same for everyone all day, and another tomorrow", () => {
    expect(dayOf(new Date("2026-12-28T23:59:59Z"))).toBe("2026-12-28");
    expect(dailyCup("2026-12-28")).toEqual(dailyCup("2026-12-28"));
    expect(dailyCup("2026-12-28").team).not.toEqual(dailyCup("2026-12-29").team);
  });
  it("runs to an end in three battles", () => {
    for (let d = 1; d <= 9; d++) {
      let go = newGo(`2027-01-0${d}`);
      while (!isOver(go)) {
        const run = go.run.offer ? { ...go.run, offer: undefined } : go.run;
        go = goOn({ ...go, run: stepDojo(run, { type: "fight" }) });
      }
      expect(go.left).toHaveLength(3);
      expect(stood(go)).toBeLessThanOrEqual(9);
    }
  });
});
