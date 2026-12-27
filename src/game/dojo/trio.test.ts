import { describe, it, expect } from "vitest";
import { baseUnit, newDojoRun, resolveDojoBattle, stepDojo } from "./index";
import { roster } from "../run/roster";
import { signature } from "./signatures";
import { friendly, readSnapshot, snapshot, weekly, weekOf } from "./challenges";
import { withHits } from "./beats";

describe("Cup rules", () => {
  it("applies shields before shots regardless of side", () => {
    const [a, b] = newDojoRun(2).team;
    a.move = "first_bounce";
    b.move = "shell_up";
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      const start = resolveDojoBattle([x], [y], 7).frames[1];
      expect(start.hits[0]).toMatchObject({ targetId: b.tokenId, damage: 0 });
    }
  });
  it("allows both earned counters even if both are lethal", () => {
    const a = { ...newDojoRun(1).team[0], move: "counter_pop" as const, hp: 4, atk: 3 };
    expect(resolveDojoBattle([a], [a], 8).outcome).toBe("draw");
  });
  it("does not depend on team side across seeded trios", () => {
    for (let seed = 0; seed < 150; seed++) {
      const { team, rival } = newDojoRun(seed);
      const x = resolveDojoBattle(team, rival, seed),
        y = resolveDojoBattle(rival, team, seed);
      expect(x.frames.at(-1)?.you).toEqual(y.frames.at(-1)?.them);
      expect(x.frames.at(-1)?.them).toEqual(y.frames.at(-1)?.you);
    }
  });
  it("only updates the victim when two friends have the same nickname", () => {
    const run = newDojoRun(3);
    const team = run.team.map((u) => ({ ...u, name: "Twin", move: "tag_back" as const, special: undefined }));
    const frames = resolveDojoBattle(team, team, 9).frames;
    const i = frames.findIndex((x) => x.hits.length);
    const next = withHits(frames[i - 1], frames[i].hits, 1);
    expect(next.them[1].hp).toBe(team[1].hp);
    expect(next.them[0].hp).toBeLessThan(frames[i - 1].them[0].hp);
  });
  it("requires three wins and allows a draw and two losses along the way", () => {
    let run = newDojoRun(3);
    for (const outcome of ["them", "you", "draw", "them", "you", "you"] as const) {
      const f = stepDojo(run, { type: "fight" });
      run = stepDojo({ ...f, battle: { ...f.battle!, outcome } }, { type: "continue" });
    }
    expect(run).toMatchObject({ wins: 3, hearts: 1, round: 6, phase: "won" });
  });
  it("gives every clan a different signature and applies it once", () => {
    expect(new Set(roster.map((x) => signature(baseUnit(x)).name)).size).toBe(30);
    const { team, rival } = newDojoRun(5, [1077, 1004, 1030]);
    const { frames } = resolveDojoBattle(team, rival, 5);
    expect(frames.flatMap((f) => f.talents ?? []).filter((x) => x.source === 1077)).toHaveLength(1);
    expect(frames[1].you[0].hp).toBe(team[0].hp + 2);
  });
});
describe("friendly snapshots and weekly puzzles", () => {
  it("reconstructs the loadout without custom names or account info", () => {
    const r = newDojoRun(22);
    r.team[0].name = "private";
    r.team[0].held = "acorn";
    const code = snapshot(r.team);
    expect(code).not.toContain("private");
    const trial = friendly(r, code)!;
    expect(snapshot(trial.rival)).toBe(code);
    expect(trial.bag).toEqual([]);
    expect(stepDojo(trial, { type: "fight" }).battle?.outcome).toBe("draw");
    expect(r.phase).toBe("camp");
  });
  it("rejects broken and duplicate teams", () => {
    const unit = newDojoRun(3).team[0];
    expect(readSnapshot(snapshot([unit, unit, unit]))).toBeNull();
    expect(readSnapshot("v1.bad")).toBeNull();
    expect(readSnapshot(snapshot(newDojoRun(1).team).replace(/\.\d+\./, ".9999."))).toBeNull();
  });
  it("uses one puzzle for everyone until Monday UTC", () => {
    const day = weekOf(new Date("2026-12-27T23:59:59Z"));
    expect(day).toBe("2026-12-21");
    expect(weekly(day)).toEqual(weekly("2026-12-21"));
    expect(weekly(day)).not.toEqual(weekly(weekOf(new Date("2026-12-28T00:00:00Z"))));
  });
});
