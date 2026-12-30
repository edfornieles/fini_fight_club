/** /meet: rip a first pack and pick a favourite (the same as at the top of the home page), then give it something to care about.
 *  /meet?link=1207 starts there, for one you already have. Sent there with a link already chosen, it goes straight to the moment. */
import { lazy, Suspense, useState } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { HomeHero } from "../components/home/HomeHero";
import { useAccount } from "../state/accountStore";
import type { MoodLink } from "../state/moodLinkStore";
import { fixedLink } from "../world/fixedLinks";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "../components/soul/soul.css";

const SoulPage = lazy(() => import("../components/soul/SoulPage"));

export function MeetPage() {
  const { starters, bench } = useAccount();
  const [params] = useSearchParams();
  const asked = Number(params.get("link"));
  const given = (useLocation().state as { give?: MoodLink } | null)?.give;
  const [named, setNamed] = useState<number | null>(null);
  if (fixedLink(asked)) return <Navigate to={`/fini/${asked}`} replace />; // born with theirs
  if ([...(starters ?? []), ...bench].includes(asked)) return <Suspense fallback={<main className="soul" />}><SoulPage key={asked} tokenId={asked} given={given} /></Suspense>;
  if (starters && named === null) return <Navigate to="/" replace />; // already has their Finiboos
  return <div className="home"><HomeHero favourite={named} onKept={setNamed} /></div>;
}
