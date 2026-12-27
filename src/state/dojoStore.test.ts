import { expect, it } from "vitest";
import { useDojoCareer } from "./dojoStore";
import type { DojoRun } from "../game/dojo/types";

it("gives the battle's star to the Finiboo who did the most damage", () => {
  const run = {
    phase: "camp",
    team: [{ tokenId: 1 }, { tokenId: 2 }, { tokenId: 3 }],
    battle: { outcome: "you", mvpIndex: 1 },
  } as unknown as DojoRun;
  useDojoCareer.getState().recordBattleResult(run);
  useDojoCareer.getState().recordBattleResult(run);
  const s = useDojoCareer.getState();
  expect(s.starsByToken).toEqual({ "2": 2 });
  expect(s.xpByToken).toEqual({ "1": 60, "2": 60, "3": 60 });
});
