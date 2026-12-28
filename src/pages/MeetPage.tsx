/** /meet: rip a first pack and pick a favourite (the same as at the top of the home page), then give it something to care about.
 *  /meet?link=1207 starts there, for one you already have. */
import { lazy, Suspense, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { HomeHero } from "../components/home/HomeHero";
import { useAccount } from "../state/accountStore";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "../components/soul/soul.css";

const SoulPage = lazy(() => import("../components/soul/SoulPage"));

export function MeetPage() {
  const { starters, bench } = useAccount();
  const [params] = useSearchParams();
  const asked = Number(params.get("link"));
  const [mine, setMine] = useState<number | null>(() => ([...(starters ?? []), ...bench].includes(asked) ? asked : null));
  if (mine !== null) return <Suspense fallback={<main className="soul" />}><SoulPage tokenId={mine} /></Suspense>;
  if (starters) return <Navigate to="/" replace />; // already has their Finiboos
  return <div className="home"><HomeHero favourite={null} onKept={setMine} /></div>;
}
