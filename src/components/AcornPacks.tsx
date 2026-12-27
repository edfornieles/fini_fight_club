/** Unopened Acorn Packs: shake, tear, and three cards flip over one by one.
 *  Rewards are saved the moment the pack is torn, so a refresh can't lose or repeat them. */
import { useState } from "react";
import { atHome } from "../state/homeStore";
import { useEnergy } from "../state/energyStore";
import { ItemIcon } from "./ItemIcon";
import { drawSnacks } from "../game/energy";
import { roster } from "../game/run/roster";
import { SOUVENIRS } from "../game/dojo";
import { currentLeague, openPack, PACK_PRIZES, TAKING_PART, type PackCard } from "../game/dojo/league";
import { useDojoCareer } from "../state/dojoStore";
import { useAccount } from "../state/accountStore";
import { displayFiniName } from "../state/finiNamesStore";
import "./acornPacks.css";

const nameOf = (id: number) => {
  const f = roster.find((x) => x.tokenId === id);
  return f ? displayFiniName(f) : "your Finiboo";
};
function describe(c: PackCard) {
  switch (c.kind) {
    case "souvenir": return { icon: c.emoji, title: c.label, text: "A new souvenir for your dojo!", tone: "rare" };
    case "coins": return { icon: "🎒", title: "Bigger bag", text: "Pack one more snack for your next cup", tone: "gold" };
    case "bond": return { icon: "💗", title: "Friendship biscuit", text: `${nameOf(c.tokenId)} feels closer to the team`, tone: "pink" };
    case "xp": return { icon: "✨", title: `+${c.amount} XP`, text: `for ${nameOf(c.tokenId)}`, tone: "mint" };
    case "snack": return { icon: <ItemIcon id={c.snack} />, title: `${c.amount} ${c.snack === "berry" ? (c.amount > 1 ? "berries" : "berry") : c.amount > 1 ? "acorns" : "acorn"}`, text: "Snacks for your pantry: feed them for ⚡", tone: "pink" };
  }
}

export function AcornPacks({ practice = false }: { practice?: boolean }) {
  const career = useDojoCareer();
  const squad = useAccount((s) => s.starters) ?? [];
  const league = currentLeague(career.league);
  const owned = (league.packs ?? 0) + (practice ? 1 : 0);
  const [stage, setStage] = useState<"idle" | "shake" | "open">("idle");
  const [cards, setCards] = useState<PackCard[]>([]);
  const [shown, setShown] = useState(0);

  const rip = () => {
    if (!owned || stage !== "idle") return;
    setStage("shake");
    const unowned = SOUVENIRS.filter((s) => !career.souvenirs.includes(s.id));
    const seed = Date.now() ^ (Math.random() * 1e9);
    const snacks = drawSnacks(seed, 2);
    const drawn: PackCard[] = [
      ...openPack(seed, squad, unowned),
      ...(["berry", "acorn"] as const)
        .map((k) => ({ kind: "snack" as const, snack: k, amount: snacks.filter((x) => x === k).length }))
        .filter((c) => c.amount > 0),
    ];
    if (!(practice && !league.packs)) useEnergy.getState().addSnacks(snacks);
    if (!(practice && !league.packs)) {
      // Save straight away.
      const xp = { ...career.xpByToken }, bonds = { ...career.bonds };
      let head = league.headStart ?? 0;
      const souvenirs = [...career.souvenirs];
      const closer: Record<number, number> = {};
      for (const c of drawn) {
        if (c.kind === "xp") xp[c.tokenId] = (xp[c.tokenId] ?? 0) + c.amount;
        if (c.kind === "bond") { bonds[c.tokenId] = (bonds[c.tokenId] ?? 0) + c.amount; closer[c.tokenId] = (closer[c.tokenId] ?? 0) + c.amount; }
        if (c.kind === "coins") head += c.amount;
        if (c.kind === "souvenir" && !souvenirs.includes(c.id as never)) souvenirs.push(c.id as never);
      }
      if (Object.keys(closer).length) atHome({ do: "fought", bonds: closer });
      career.save({ xpByToken: xp, bonds, souvenirs, league: { ...league, packs: (league.packs ?? 1) - 1, headStart: head } });
    }
    setCards(drawn);
    setShown(0);
    setTimeout(() => setStage("open"), 900);
    drawn.forEach((_, i) => setTimeout(() => setShown(i + 1), 1500 + i * 650));
  };

  return (
    <section className="packs ench-panel">
      <header>
        <h2>Acorn Packs</h2>
        <span>{owned ? `${owned} to open` : "Win them in the league"}</span>
      </header>
      <div className="packs__row">
        <div className="packs__stage">
          {stage === "idle" || stage === "shake" ? (
            <button className={`pack${stage === "shake" ? " is-shaking" : ""}${owned ? "" : " is-locked"}`} onClick={rip} disabled={!owned} aria-label={owned ? "Open an Acorn Pack" : "No packs yet"}>
              <span className="pack__foil" />
              <span className="pack__flap" />
              <span className="pack__emblem">🌰</span>
              <span className="pack__name">Acorn Pack</span>
              {owned > 1 && <span className="pack__count">×{owned}</span>}
              {owned ? <span className="pack__hint">Tap to open!</span> : <span className="pack__hint">Locked</span>}
            </button>
          ) : (
            <div className="pack-cards">
              {cards.map((c, i) => {
                const d = describe(c);
                return (
                  <div key={i} className={`pack-card${i < shown ? " is-flipped" : ""} tone-${d.tone}`} style={{ ["--i" as string]: i }}>
                    <div className="pack-card__back">🌰</div>
                    <div className="pack-card__face">
                      <span className="pack-card__icon">{d.icon}</span>
                      <strong>{d.title}</strong>
                      <small>{d.text}</small>
                    </div>
                  </div>
                );
              })}
              {shown >= cards.length && (
                <button className="league-btn packs__again" onClick={() => setStage("idle")}>{owned ? "Open another →" : "Done"}</button>
              )}
            </div>
          )}
        </div>
        <dl className="packs__prizes">
          <dt>How to win packs</dt>
          {PACK_PRIZES.map((p) => (
            <div key={p.place}><b>{p.place}</b><span>{"🌰".repeat(p.packs)} {p.packs} pack{p.packs > 1 ? "s" : ""} {p.extra ?? ""}</span></div>
          ))}
          <div><b>Taking part</b><span>🌰 1 pack for playing {TAKING_PART} battles in a week</span></div>
          <dd>Each pack has 3 cards: a bigger bag for your next cup, XP, friendship biscuits, and sometimes a rare souvenir for your dojo.</dd>
          {practice && <dd className="packs__practice">Practice pack: shown for testing only and not saved.</dd>}
        </dl>
      </div>
    </section>
  );
}
