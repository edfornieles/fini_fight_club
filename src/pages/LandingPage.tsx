import { ExploreSection } from "../components/ExploreSection";
import { FooterSection } from "../components/FooterSection";
import { StoreSection } from "../components/StoreSection";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEffect } from "react";
import { HomeHero } from "../components/home/HomeHero";
import { HomeSpecial } from "../components/home/HomeSpecial";
import { HomeApp } from "../components/home/HomeApp";
import { HomeGames } from "../components/home/HomeGames";
import { HomeMakers } from "../components/home/HomeMakers";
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
      <HomeSpecial />
      <HomeApp />
      <HomeGames driver={myBud ?? starters?.[0] ?? 1214} />
      <HomeMakers />
      <StoreSection />
      {!myBud && <ExploreSection />}
      <FooterSection />
    </div>
  );
}
