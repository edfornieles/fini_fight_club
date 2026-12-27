/** /play: the two games. Both pay out the same Stars. */
import { HomeGames } from "../components/home/HomeGames";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import "../styles/finiboo.css";
import "../components/home/home.css";

export function PlayPage() {
  const { starters, bench } = useAccount();
  const bestBud = useBestBud((s) => s.bestBud);
  const driver = starters && bestBud && [...starters, ...bench].includes(bestBud) ? bestBud : starters?.[0] ?? 1214;
  return (
    <main className="home home--play">
      <h1 className="sr-only">Play</h1>
      <HomeGames team={starters ?? [1077, 1068, 1095]} driver={driver} />
    </main>
  );
}
