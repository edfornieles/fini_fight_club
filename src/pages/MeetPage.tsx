/** /meet: the first two minutes. Rip a pack of five, choose a favourite, name it, link it to something
 *  you love, watch it react, and take away a picture. The other four start the collection.
 *  No sign-up until there is something to keep. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { Fini3DPreview } from "../components/Fini3DPreview";
import { SuggestInput } from "../components/SuggestInput";
import { drawSnacks } from "../game/energy";
import { firstPack, firstReaction, friendsFor, linkFailed } from "../game/meet";
import { roster, type Fini } from "../game/run/roster";
import { useLinkedMood } from "../hooks/useLinkedMood";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import { moodSourceById } from "../lib/moodSources";
import { drawShareCard } from "../lib/shareCard";
import { useAccount } from "../state/accountStore";
import { useBestBud } from "../state/bestBud";
import { remember } from "../state/diaryStore";
import { useEnergy } from "../state/energyStore";
import { useFiniNames } from "../state/finiNamesStore";
import { useMoodLinks } from "../state/moodLinkStore";
import "./start.css"; // the booster pack
import "./meet.css";

const PortraitCanvas = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.PortraitCanvas })));
const Portrait = lazy(() => import("../components/three/RunPortraits").then((m) => ({ default: m.Portrait })));

const LOVES = [
  { id: "sports", icon: "⚽", label: "My team", ask: "Which team?", key: "team" },
  { id: "weather", icon: "🌤️", label: "The weather", ask: "Which town or city?", key: "city" },
  { id: "daycycle", icon: "🌙", label: "My day and night" },
  { id: "mars", icon: "🔴", label: "Mars, the planet" },
] as const;
type Love = (typeof LOVES)[number];
const byId = new Map(roster.map((f) => [f.tokenId, f]));

export function MeetPage() {
  const { id, hand, starters, email, playOnThisDevice, keep } = useAccount();
  const [step, setStep] = useState<"pack" | "hello" | "name" | "link" | "react">("pack");
  const [favourite, setFavourite] = useState<number | null>(null);
  const [seen, setSeen] = useState<number[]>([]);
  const pack = useMemo(() => firstPack(hand), [hand]);
  const [mine, setMine] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [love, setLove] = useState<Love | null>(null);
  const [answer, setAnswer] = useState("");
  const setName = useFiniNames((s) => s.setName);
  const setLink = useMoodLinks((s) => s.setLink);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  // Straight in, with no account: a hand is dealt on this device.
  useEffect(() => { if (!id) playOnThisDevice(); }, [id, playOnThisDevice]);
  useEffect(() => { if (step !== "pack") heading.current?.focus({ preventScroll: true }); }, [step]);

  const tokenId = mine ?? favourite ?? pack[0];
  const fini = byId.get(tokenId);
  const linked = useLinkedMood(tokenId ?? 0);
  const named = useFiniNames((s) => s.namesByToken[String(tokenId)]);
  const name = named || fini?.name || "Your Finiboo";
  const link = useMoodLinks((s) => s.linksByToken[String(tokenId)]);

  const waiting = step === "react" && linked.headline === null;
  const failed = step === "react" && !waiting && (!!linked.error || linkFailed(linked.headline));
  const reaction = step === "react" && !waiting && !failed && link ? firstReaction(link.sourceId, linked.mood, linked.headline ?? "", linked.subject) : null;
  const reacted = reaction?.line;
  useEffect(() => {
    if (reacted && linked.subject) remember("link", "💫", `My person showed me something they love: ${linked.subject}.`, [tokenId]);
  }, [reacted, linked.subject, tokenId]);

  if (starters && mine === null) return <Navigate to="/" replace />; // already has their Finis
  if (!id || !fini) return <main className="meet" />;
  if (step === "pack")
    return <Pack cards={pack.map((x) => byId.get(x)!)} seen={seen} onSeen={setSeen} onChoose={(x) => { setFavourite(x); setStep("hello"); window.scrollTo(0, 0); }} />;

  function agree() {
    try { localStorage.setItem("cute_tos_accepted_v1", "1"); } catch { /* asked again next time */ }
    setDraft(fini!.name);
    setStep("name");
  }
  function saveName(e: FormEvent) {
    e.preventDefault();
    const chosen = draft.trim() || fini!.name;
    setMine(tokenId);
    setName(tokenId, chosen === fini!.name ? "" : chosen);
    if (!starters) {
      const team = [tokenId, ...friendsFor(tokenId, pack)];
      keep(team, pack.filter((x) => !team.includes(x)));
      useBestBud.getState().choose(id!, tokenId);
      useEnergy.getState().addSnacks(drawSnacks(Date.now(), 3));
      remember("meet", "🌱", `Today I met my person. My name is ${chosen}!`, [tokenId]);
    }
    setStep("link");
  }
  function connect(source: Love, value = "") {
    setLink(tokenId, { sourceId: source.id, config: "key" in source ? { [source.key]: value.trim() } : {} });
    setStep("react");
  }

  const mood = reaction?.mood ?? (failed || waiting ? "neutral" : "happy");
  const bubble =
    step === "hello" ? "Me? Really? Are you my person?"
    : step === "name" ? "What will you call me?"
    : step === "link" ? "What do you love? I'll love it too."
    : waiting ? "Ooh. Let me look…"
    : failed ? "I looked everywhere and couldn't find it."
    : reaction?.line ?? "";
  const source = love && moodSourceById(love.id);
  const field = source?.fields[0];

  return (
    <main className="meet" data-mood={mood}>
      <p className="meet__bubble" role="status" key={bubble}>{bubble}</p>
      <div className="meet__stage" ref={stage}>
        <Fini3DPreview key={tokenId} tokenId={tokenId} mood={mood} interactive={false} aura={!!reaction} capture
          clip={step === "hello" ? "fin_wave" : undefined}
          fallback={<img className="meet__flat" src="/finiboo-logo.svg" alt="" />} />
      </div>
      <section className="meet__panel">
        {step === "hello" && (
          <>
            <h1 ref={heading} tabIndex={-1}>This is {fini.name}</h1>
            <button type="button" className="meet__go" onClick={agree}>Yes, I'm your person</button>
            <button type="button" className="meet__quiet" onClick={() => setStep("pack")}>Look at the others again</button>
            <p className="meet__fine">Free to play, no account needed. Carrying on means you're OK with <Link to="/terms">the rules</Link>. Under 13? Ask a grown-up before you make an account.</p>
          </>
        )}
        {step === "name" && (
          <form onSubmit={saveName}>
            <h1 ref={heading} tabIndex={-1}><label htmlFor="meet-name">Give them a name</label></h1>
            <input id="meet-name" value={draft} maxLength={24} autoComplete="off" onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} />
            <button className="meet__go">That's the one</button>
          </form>
        )}
        {step === "link" && (
          <>
            <h1 ref={heading} tabIndex={-1}>{love && "ask" in love ? love.ask : `What should ${name} care about?`}</h1>
            {!love ? (
              <div className="meet__loves">
                {LOVES.map((l) => (
                  <button key={l.id} type="button" onClick={() => { setAnswer(""); if ("ask" in l) setLove(l); else connect(l); }}>
                    <span aria-hidden="true">{l.icon}</span>{l.label}
                  </button>
                ))}
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); if (answer.trim()) connect(love, answer); }}>
                <SuggestInput value={answer} onChange={setAnswer} suggest={field?.suggest} ariaLabel={field?.label} autoFocus
                  placeholder={love.id === "sports" ? "Arsenal, Lakers…" : "Leeds, Tokyo…"} />
                <button className="meet__go" disabled={!answer.trim()}>Show {name}</button>
                <button type="button" className="meet__quiet" onClick={() => setLove(null)}>Something else</button>
              </form>
            )}
          </>
        )}
        {step === "react" && (
          <>
            <h1 ref={heading} tabIndex={-1}>{waiting ? `${name} is looking` : failed ? "Shall we try again?" : `${name} felt that`}</h1>
            {reaction && <p className="meet__why">{linked.headline}</p>}
            {failed && <button type="button" className="meet__go" onClick={() => setStep("link")}>Try another</button>}
            {reaction && (
              <>
                <SharePicture stage={stage} name={name} line={reaction.card} mood={reaction.mood} />
                <div className="meet__next">
                  {!email && <Link to="/start?login=1">Keep {name} safe on every device</Link>}
                  <Link to={`/fini/${tokenId}`}>Go to {name}'s home</Link>
                  <Link to="/collection">See your collection: {pack.length} of {roster.length}</Link>
                  <button type="button" onClick={() => { setLove(null); setStep("link"); }}>Link something else</button>
                </div>
                <p className="meet__fine">{name} will change as things happen, so look in tomorrow.</p>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}

/** Rip, flip, choose. Flipped cards stay flipped if they come back for another look. */
function Pack({ cards, seen, onSeen, onChoose }: { cards: Fini[]; seen: number[]; onSeen: (ids: number[]) => void; onChoose: (id: number) => void }) {
  const [state, setState] = useState<"sealed" | "ripping" | "open">(seen.length ? "open" : "sealed");
  const all = seen.length >= cards.length;
  function rip() {
    if (state !== "sealed") return;
    setState("ripping");
    setTimeout(() => setState("open"), 520);
  }
  if (state !== "open")
    return (
      <main className="meet meet--pack">
        <h1>There are five Finiboos in here</h1>
        <button type="button" className={`booster-pack${state === "ripping" ? " is-ripping" : ""}`} onClick={rip} aria-label="Rip open your pack">
          <div className="booster-pack__top">TEAR HERE ✂</div>
          <div className="booster-pack__body">
            <span className="booster-pack__tag">SERIES 1</span>
            <div className="booster-pack__emblem" aria-hidden="true">✨</div>
            <img className="booster-pack__logo" src="/finiboo-logo.svg" alt="Finiboo" />
            <div className="booster-pack__stars">5 Finiboos · yours to keep</div>
          </div>
        </button>
        <section className="meet__panel">
          <button type="button" className="meet__go" onClick={rip}>Rip it open</button>
          <p className="meet__fine">One will be your favourite. The rest start your collection.</p>
        </section>
      </main>
    );
  return (
    <main className="meet meet--pack">
      <Suspense fallback={null}><PortraitCanvas /></Suspense>
      <h1>{all ? "Who's your favourite?" : "Tap to turn them over"}</h1>
      <p className="meet__fine">{all ? "You keep all five. Your favourite is the one who comes everywhere with you." : `${seen.length} of ${cards.length}`}</p>
      <ul className="meet-cards">
        {cards.map((f) => {
          const up = seen.includes(f.tokenId), rare = rarityForFini(f);
          return (
            <li key={f.tokenId}>
              <button type="button" className={`meet-card${up ? " is-up" : ""}`} style={{ "--family": CUTE_FAMILY[f.family].color, "--glow": rare.glow } as CSSProperties}
                disabled={up && !all} aria-label={!up ? "Turn over a card" : `${f.name}, ${rare.label}${all ? ". Choose as your favourite" : ""}`}
                onClick={() => (up ? onChoose(f.tokenId) : onSeen([...seen, f.tokenId]))}>
                {up ? (
                  <>
                    <span className="meet-card__art"><Suspense fallback={null}><Portrait f={f} dance /></Suspense></span>
                    <b>{f.name}</b>
                    <small>{CUTE_FAMILY[f.family].name}</small>
                    <i style={{ background: rare.bg, color: rare.fg }}>{rare.emoji} {rare.label}</i>
                  </>
                ) : <span className="meet-card__back" aria-hidden="true"><img src="/finiboo-logo.svg" alt="" /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      {!all && <button type="button" className="meet__quiet" onClick={() => onSeen(cards.map((f) => f.tokenId))}>Turn them all over</button>}
    </main>
  );
}

function SharePicture({ stage, name, line, mood }: { stage: React.RefObject<HTMLDivElement>; name: string; line: string; mood: Parameters<typeof drawShareCard>[0]["mood"] }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function share() {
    const canvas = stage.current?.querySelector("canvas");
    if (!canvas) return setNote(`${name} isn't ready for a picture yet. Try again in a moment.`);
    setBusy(true);
    setNote("");
    const blob = await drawShareCard({ stage: canvas, name, line, mood });
    setBusy(false);
    if (!blob) return setNote("That picture didn't come out. Try again?");
    const file = new File([blob], "my-fini.png", { type: "image/png" });
    const phone = matchMedia("(pointer: coarse)").matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // closed the share sheet
      }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-fini.png" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNote("Picture saved. Send it to someone who'd get it.");
  }
  return (
    <>
      <button type="button" className="meet__go" disabled={busy} onClick={() => void share()}>{busy ? "Hold still…" : `Get a picture of ${name}`}</button>
      {note && <p className="meet__note" role="status">{note}</p>}
    </>
  );
}
