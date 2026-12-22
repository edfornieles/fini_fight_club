/** /play: the two games, laid out like the home page, one below the other.
 *  Both pay out the same ⭐ Stars. */
import { FightClubSection, RallySection } from "../components/GameSections";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";

export function PlayPage() {
  const starters = useAccount((s) => s.starters);
  const bestBud = useBestBud((s) => s.bestBud);
  const driver = starters && bestBud && starters.includes(bestBud) ? bestBud : starters?.[0] ?? 1214;
  return (
    <div style={{ fontFamily: "'Nunito', system-ui, sans-serif" }}>
      <FightClubSection />
      <RallySection driver={driver} />
    </div>
  );
}
