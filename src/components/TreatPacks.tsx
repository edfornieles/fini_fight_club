/** Treat packs: a week's points, from battles and races, earn up to three, and they arrive on Monday.
 *  What is inside is saved the moment one is opened, so a refresh can't lose it or give it twice. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SOUVENIRS } from "../game/dojo";
import { currentLeague, openPack, PACK_POINTS, type PackCard } from "../game/dojo/league";
import { drawSnacks } from "../game/energy";
import { roster } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";
import { useEnergy } from "../state/energyStore";
import { displayFiniName } from "../state/finiNamesStore";
import { atHome } from "../state/homeStore";
import { cardPicture } from "./cards/FiniCard";
import { ItemIcon } from "./ItemIcon";
import "./treatPacks.css";

const nameOf = (id: number) => { const f = roster.find((x) => x.tokenId === id); return f ? displayFiniName(f) : "Your Finiboo"; };
const STAR = "m12 2.800 2.700 5.900 6.400.700-4.800 4.300 1.400 6.300L12 16.800 6.300 20l1.400-6.300L2.900 9.400l6.400-.700Z";

function about(c: PackCard): { picture: ReactNode; title: string; text: string } {
  switch (c.kind) {
    case "souvenir": return { picture: <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>, title: c.label, text: "A souvenir for My Guys." };
    case "coins": return { picture: <ItemIcon id="picnic" />, title: "Bigger bag", text: "One more snack in your next cup." };
    case "bond": return { picture: <img src={cardPicture(c.tokenId)} alt="" />, title: "Closer friends", text: `You and ${nameOf(c.tokenId)}.` };
    case "xp": return { picture: <img src={cardPicture(c.tokenId)} alt="" />, title: `${c.amount} XP`, text: `${nameOf(c.tokenId)} learned something.` };
    case "snack": return { picture: <ItemIcon id={c.snack} />, title: c.amount === 1 ? `A${c.snack === "acorn" ? "n acorn" : " berry"}` : `${c.amount} ${c.snack === "berry" ? "berries" : "acorns"}`, text: "In your pantry." };
  }
}

const Pack = ({ got = true }: { got?: boolean }) => <span className={`treat-pack${got ? "" : " is-not-yet"}`} aria-hidden="true"><img src="/items/berry.webp" alt="" /></span>;

export function TreatPacks() {
  const career = useDojoCareer(), squad = useAccount((s) => s.starters) ?? [];
  const league = currentLeague(career.league), owned = league.packs ?? 0, last = PACK_POINTS[PACK_POINTS.length - 1];
  const [tearing, setTearing] = useState(false), [cards, setCards] = useState<PackCard[]>([]);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  function open() {
    if (!owned || tearing || !squad.length) return;
    const seed = Date.now() ^ (Math.random() * 1e9), snacks = drawSnacks(seed, 2);
    const drawn: PackCard[] = [
      ...openPack(seed, squad, SOUVENIRS.filter((s) => !career.souvenirs.includes(s.id))),
      ...(["berry", "acorn"] as const).map((k) => ({ kind: "snack" as const, snack: k, amount: snacks.filter((x) => x === k).length })).filter((c) => c.amount > 0),
    ];
    useEnergy.getState().addSnacks(snacks);
    const xp = { ...career.xpByToken }, bonds = { ...career.bonds }, souvenirs = [...career.souvenirs], closer: Record<number, number> = {};
    let head = league.headStart ?? 0;
    for (const c of drawn) {
      if (c.kind === "xp") xp[c.tokenId] = (xp[c.tokenId] ?? 0) + c.amount;
      if (c.kind === "bond") { bonds[c.tokenId] = (bonds[c.tokenId] ?? 0) + c.amount; closer[c.tokenId] = (closer[c.tokenId] ?? 0) + c.amount; }
      if (c.kind === "coins") head += c.amount;
      if (c.kind === "souvenir" && !souvenirs.includes(c.id as never)) souvenirs.push(c.id as never);
    }
    if (Object.keys(closer).length) atHome({ do: "fought", bonds: closer });
    career.save({ xpByToken: xp, bonds, souvenirs, league: { ...league, packs: owned - 1, headStart: head } });
    setCards([]); setTearing(true);
    timer.current = window.setTimeout(() => { setCards(drawn); setTearing(false); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750);
  }

  const next = PACK_POINTS.find((n) => league.points < n);
  return (
    <section className="treats" aria-label="Treat packs">
      <h2>Treat packs</h2>
      {(owned > 0 || tearing || cards.length > 0) && (
        <div className="treats__stage" aria-live="polite">
          {cards.length > 0 ? (
            <>
              <ul>{cards.map((c, i) => { const d = about(c); return <li key={i} className={c.kind === "souvenir" ? "is-rare" : undefined} style={{ animationDelay: `${i * 0.12}s` }}>{d.picture}<b>{d.title}</b><small>{d.text}</small></li>; })}</ul>
              <button type="button" className="fb-button fb-button--light" onClick={() => (owned ? open() : setCards([]))}>{owned ? `Open another (${owned} left)` : "Lovely"}</button>
            </>
          ) : (
            <button type="button" className={`treats__open${tearing ? " is-tearing" : ""}`} onClick={open} disabled={tearing} aria-label={`Open a treat pack. You have ${owned}`}><Pack /><b>{owned === 1 ? "One to open" : `${owned} to open`}</b></button>
          )}
        </div>
      )}
      <div className="treats__bar" role="img" aria-label={`${league.points} points this week. Packs at ${PACK_POINTS.join(", ")}`}>
        <i style={{ width: `${Math.min(100, (league.points / last) * 100)}%` }} />
        {PACK_POINTS.map((n) => <span key={n} style={{ left: `${(n / last) * 100}%` }}><Pack got={league.points >= n} /><small>{n}</small></span>)}
      </div>
      <p>{next ? `${next - league.points} more ${next - league.points === 1 ? "point" : "points"} for ${next === PACK_POINTS[0] ? "a pack" : "another one"}. They arrive on Monday.` : "All three earned this week. They arrive on Monday."}</p>
    </section>
  );
}
