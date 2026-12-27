import { ExploreSection } from "../components/ExploreSection";
import { FooterSection } from "../components/FooterSection";
import { StoreSection } from "../components/StoreSection";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEffect } from "react";
import { HomeHero } from "../components/home/HomeHero";
import { HomeTeam } from "../components/home/HomeTeam";
import { HomeGames } from "../components/home/HomeGames";
import "../styles/finiboo.css";
import "../components/home/home.css";

export function LandingPage() {
  const starters = useAccount((s) => s.starters);
  const bench = useAccount((s) => s.bench);
  const accountId = useAccount((s) => s.id);
  const { bestBud, load: loadBud } = useBestBud();
  useEffect(() => loadBud(accountId), [accountId, loadBud]);
  const myBud = starters && bestBud && [...starters, ...bench].includes(bestBud) ? bestBud : null;
  return (
    <div className="home">
      <HomeHero favourite={myBud} />
      {myBud && <HomeTeam ids={[...starters!, ...bench].filter((id) => id !== myBud)} />}
      <HomeGames team={starters ?? [1077, 1068, 1095]} driver={myBud ?? starters?.[0] ?? 1214} />
      <StoreSection />
      {!myBud && <ExploreSection />}
      <FooterSection />
    </div>
  );
}
