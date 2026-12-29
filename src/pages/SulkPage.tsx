/** /sulk: The Big Sulk. The game has a document of its own (play/sulk.html, code in src/sulk), shown here in a frame that fills the page.
 *  This side knows the player: which Finiboos fly, what a round pays, and where the ways out lead. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { TermsGate } from "../components/TermsGate";
import { SULK_PAYS, sulkPay, type SulkRound } from "../game/sulkPay";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";

type Host = { team: number[]; newcomer: boolean; round: (r: SulkRound) => number; leave: () => void; firstPack: () => void };
declare global { interface Window { sulkHost?: Host } }

/** The Stars for a round just played, already on the account. 0 if it was only for fun. */
function payRound(r: SulkRound): number {
  const account = useAccount.getState();
  if (!SULK_PAYS || !account.starters?.includes(r.fini) || useEnergy.getState().enterCup([r.fini]).length) return 0;
  const stars = sulkPay(r, useDojoCareer.getState().payRace());
  account.addStars(stars);
  return stars;
}

export function SulkPage() {
  const go = useNavigate(), frame = useRef<HTMLIFrameElement>(null), id = useAccount((s) => s.id), chosen = useAccount((s) => !!s.starters);
  // The favourite first, then the other two. Fixed for the visit once there is a team; a team that arrives late (signing in) still counts.
  const team = useMemo(() => {
    const { starters } = useAccount.getState();
    useBestBud.getState().load(id);
    const { bestBud } = useBestBud.getState();
    return [...(starters ?? [])].sort((a, b) => Number(b === bestBud) - Number(a === bestBud));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, chosen]);
  useLayoutEffect(() => {
    window.sulkHost = { team, newcomer: !team.length, round: payRound, leave: () => go(team.length ? "/start" : "/"), firstPack: () => go("/meet") };
    return () => { delete window.sulkHost; };
  }, [team, go]);
  useEffect(() => {
    const was = document.title;
    document.title = "The Big Sulk | Finiboo";
    return () => { document.title = was; };
  }, []);
  return (
    <>
      <iframe key={team.join()} ref={frame} src="/play/sulk.html" title="The Big Sulk" allow="autoplay" onLoad={() => frame.current?.contentWindow?.focus()}
        style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#6d7fc9" }} />
      <TermsGate />
    </>
  );
}
