/** What a piece of gear does in each game, in a few words. */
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
