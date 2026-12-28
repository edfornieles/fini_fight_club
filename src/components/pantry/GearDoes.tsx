/** What a piece of gear, or a treat, does in each game, in a few words. */
import { SNACKS } from "../../game/dojo";
import { isFree } from "../../game/dojo/items";
import { MAX_ENERGY, PANTRY_SNACKS, type SnackKind } from "../../game/energy";
import { GEAR, type GearId } from "../../game/gear";

export function GearDoes({ id }: { id: GearId }) {
  const { race, battle } = GEAR[id];
  return (
    <span className="gear-does">
      <span><b>Race</b> {race.words}</span>
      <span><b>Battle</b> {battle.words}</span>
    </span>
  );
}

/** What a bought treat does when it is packed for a battle, or null for the ones that aren't used there. */
export const inBattle = (id: SnackKind) => (id === "picnic" || isFree(id) ? null : SNACKS[id].summary.replace(/⚔/g, "attack").replace(/♥/g, "health"));

export function TreatDoes({ id }: { id: SnackKind }) {
  const { team, energy } = PANTRY_SNACKS[id], battle = inBattle(id);
  return (
    <span className="gear-does">
      <span><b>Energy</b> {team ? `+${energy} for your three` : energy >= MAX_ENERGY ? "All of it back" : `+${energy}`}</span>
      {battle && <span><b>Battle</b> {battle}</span>}
    </span>
  );
}
