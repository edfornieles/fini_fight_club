import { ExploreSection } from "../components/ExploreSection";
import { FooterSection } from "../components/FooterSection";
import { StoreSection } from "../components/StoreSection";
import { CUTE_MODE } from "../config/cuteMode";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useEffect } from "react";
import { FavouriteHero, PackHero } from "../components/home/HomeHero";
import { HomeTeam } from "../components/home/HomeTeam";
import { HomeGames } from "../components/home/HomeGames";
import "../styles/finiboo.css";
import "../components/home/home.css";

export function LandingPage() {
  const starters = useAccount((s) => s.starters);
  const bench = useAccount((s) => s.bench);
  const accountId = useAccount((s) => s.id);
  // Local dev only: /?visitor=1 previews the home page as a signed-out visitor sees it.
  const visitorPreview = import.meta.env.DEV && new URLSearchParams(location.search).has("visitor");
  const { bestBud, load: loadBud } = useBestBud();
  useEffect(() => loadBud(accountId), [accountId, loadBud]);
  const myBud = !visitorPreview && starters && bestBud && starters.includes(bestBud) ? bestBud : null;
  return (
    <div className="home">
      {myBud ? <FavouriteHero tokenId={myBud} /> : <PackHero />}
      {myBud && <HomeTeam ids={[...starters!, ...bench].filter((id) => id !== myBud)} />}
      <HomeGames team={starters ?? [1077, 1068, 1095]} driver={myBud ?? starters?.[0] ?? 1214} />
      <StoreSection />
      {!myBud && <ExploreSection />}
      <FooterSection />

      {!CUTE_MODE && (
        <div style={{ background: "#f9fafb", borderTop: "1px solid #e5e7eb", padding: "16px 48px", fontSize: 11, color: "#9ca3af", lineHeight: 1.6 }}>
          CUTE$ is a non-transferable game currency. CUTE$ cannot be withdrawn or exchanged for money or crypto. This is a game, not financial advice. Crypto price data may be delayed or inaccurate. Do not use this site as a trading tool.
        </div>
      )}
    </div>
  );
}
