import { expect, it } from "vitest";
import { opponent } from "./ghosts";
import { snapshot } from "./challenges";
import { baseUnit } from "./index";
import { roster } from "../run/roster";
import { applyGear } from "../gear";

it("accepts a first-round team wearing Pantry gear", () => {
  const team = roster.slice(0, 3).map((f) => baseUnit(f));
  const geared = applyGear(team, Object.fromEntries(team.map((u) => [u.tokenId, "berrypack"])));
  expect(opponent({ attempt: 1, code: snapshot(geared) }, 1)).not.toBeNull();
});

it("still rejects teams boosted beyond coins plus gear", () => {
  const team = roster.slice(0, 3).map((f) => ({ ...baseUnit(f), atk: baseUnit(f).atk + 9 }));
  expect(opponent({ attempt: 1, code: snapshot(team) }, 1)).toBeNull();
});
