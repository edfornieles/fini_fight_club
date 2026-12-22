import { expect, it } from "vitest";
import { cups, unlocked } from "./ladder";
import { newDojoRun, stepDojo, type DojoBattleResult, type DojoRun } from "./index";
import { completedGhosts, opponent } from "./ghosts";
import { award, readJournal } from "../../state/dojoStore";

function play(run: DojoRun, outcome: DojoBattleResult["outcome"]) {
  const fight = stepDojo(run, { type: "fight" });
  return stepDojo({ ...fight, battle: { ...fight.battle!, outcome } }, { type: "continue" });
}

it("keeps base stats identical while higher cups allow fewer losses", () => {
  const runs = cups.map((c) => newDojoRun(15, null, {}, c.id));
  expect(runs.map((r) => r.hearts)).toEqual([3, 2, 1]);
  expect(runs.every((r) => r.team[0].atk === runs[0].team[0].atk)).toBe(true);
  expect(play(runs[2], "them").phase).toBe("lost");
  expect(play(runs[1], "them").phase).toBe("camp");
});

it("awards medals to the winning trio only and never skips a cup", () => {
  let journal = readJournal("test");
  expect(unlocked(journal.tierWins, 1)).toBe(false);
  for (const tier of ["meadow", "meadow", "sunset"] as const) {
    let run = newDojoRun(1, null, {}, tier);
    for (let i = 0; i < 5; i++) run = play(run, "you");
    journal = award(journal, run);
    expect(unlocked(journal.tierWins, 1)).toBe(true);
    expect(unlocked(journal.tierWins, 2)).toBe(tier === "sunset");
  }
  expect(Object.values(journal.cupsByToken)).toEqual([3, 3, 3]);
});

it("preserves pre-fight order and gear on both draws and losses without publishing names", () => {
  const run = newDojoRun(10, null, {}, "sunset");
  run.team[0].name = "Private";
  run.team[0].held = "acorn";
  const first = play(run, "draw");
  expect(completedGhosts(first, "guest")).toEqual([]);
  const last = play(play(first, "them"), "them");
  const rows = completedGhosts(last, "guest");
  expect(rows.map((r) => [r.round, r.units.attempt])).toEqual([
    [1, 1],
    [1, 2],
    [1, 3],
  ]);
  expect(JSON.stringify(rows)).not.toContain("Private");
  expect(opponent(rows[0].units, 1)?.[0].held).toBe("acorn");
  expect(opponent(rows[0].units, 2)).toBeNull();
  expect(
    opponent({ ...rows[0].units, code: rows[0].units.code.replace(/^(v1\.\d+\.)\d+/, "$199") }, 1),
  ).toBeNull();
});
