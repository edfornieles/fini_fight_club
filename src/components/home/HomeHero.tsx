/** The top of the home page. Without a Finiboo: a sealed pack to rip, five who jump out, one to pick and name.
 *  With a favourite: they're standing there, ready to talk. One scene all the way through, so nothing blinks. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { drawSnacks } from "../../game/energy";
import { firstPack, friendsFor } from "../../game/meet";
import { roster } from "../../game/run/roster";
import { useLinkedMood } from "../../hooks/useLinkedMood";
import { useSwipe } from "../../hooks/useSwipe";
import { clanColor } from "../../lib/clanColor";
import { currentPhase } from "../../lib/daylight";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { rarityForFini } from "../../lib/packRarity";
import { useAccount } from "../../state/accountStore";
import { useBestBud } from "../../state/bestBud";
import { remember } from "../../state/diaryStore";
import { useEnergy } from "../../state/energyStore";
import { displayFiniName, useFiniNames } from "../../state/finiNamesStore";
import { useFriendship } from "../../state/friendshipStore";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { HomeChat } from "./HomeChat";
import type { Aim, Standing } from "./HomeScene";
import type { RipApi } from "./RipPack";

const HomeScene = lazy(() => import("./HomeScene"));
const RipPack = lazy(() => import("./RipPack").then((m) => ({ default: m.RipPack })));
const byId = new Map(roster.map((f) => [f.tokenId, f]));

function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 820px)").matches);
  useEffect(() => {
    const q = matchMedia("(max-width: 820px)"), on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** One who can't wait to see what's inside. On a phone it peeks out from behind the pack. */
const onlooker = (narrow: boolean): Standing[] => [{ key: "onlooker", tokenId: 1068, x: narrow ? 1.35 : 1.75, z: -0.9, turn: -0.55, clip: "fin_neutral_idle2" }];
const GAP = 1.75;
/** Time to look at each one before the next jumps, and how long to wait for one that is slow to load. */
const LOOK_MS = 650, SLOW_MS = 9000;

const SOLO = (narrow: boolean, at: number): Aim => narrow ? { x: 0.5, y: 0.5, tall: 0.38, across: 2.1, at } : { x: 0.5, y: 0.57, tall: 0.5, at };

/** `favourite`: who to show, or null for a visitor. `onKept`: after they are named (the home page needs nothing more). */
export function HomeHero({ favourite, onKept }: { favourite: number | null; onKept?: (tokenId: number) => void }) {
  const narrow = useNarrow(), phase = currentPhase();
  const { hand, starters, playOnThisDevice } = useAccount();
  const [step, setStage] = useState<"sealed" | "ripping" | "out" | "name">("sealed");
  const [focus, setFocus] = useState(0);
  const [out, setOut] = useState(1);
  // Someone who already has a team but never chose a favourite picks from the team, with no pack to open.
  const stage = starters && step === "sealed" ? "out" : step;
  const pack = useMemo(() => starters ?? firstPack(hand), [starters, hand]);
  const middle = (pack.length - 1) / 2, spotOf = (i: number) => (i - middle) * GAP;
  const chosen = favourite ?? (stage === "name" ? pack[focus] : null);
  const spot = chosen !== null && pack[focus] === chosen && stage === "name" ? spotOf(focus) : 0;
  const ripper = useRef<RipApi>(null), next = useRef<number>();

  // They come out one at a time, so each gets looked at. One that can't load doesn't hold up the rest.
  const more = (landed: number, wait: number) => {
    window.clearTimeout(next.current);
    next.current = window.setTimeout(() => {
      if (landed + 1 >= pack.length) return setOut(pack.length + 1);
      setOut(landed + 2);
      setFocus(landed + 1);
    }, wait);
  };
  useEffect(() => { if (stage === "out" && out <= pack.length) more(out - 1, SLOW_MS); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stage, out]);
  useEffect(() => () => window.clearTimeout(next.current), []);
  const all = out > pack.length;
  const swipe = useSwipe((by) => { if (stage === "out" && all) setFocus((i) => Math.min(pack.length - 1, Math.max(0, i + by))); });

  const cast: Standing[] =
    chosen !== null ? [{ tokenId: chosen, x: spot }]
    : stage === "out" ? pack.slice(0, out).map((tokenId, i) => ({ tokenId, x: spotOf(i), z: Math.abs(i - middle) * -0.25, turn: (middle - i) * 0.09, jump: true, onLand: () => { if (i === out - 1) more(i, LOOK_MS); }, onPress: all ? () => setFocus(i) : undefined, picked: all ? i === focus : undefined }))
    : onlooker(narrow);
  const aim: Aim =
    chosen !== null ? SOLO(narrow, spot)
    : stage === "out" ? (narrow ? { x: 0.5, y: 0.52, tall: 0.4, across: 3.1, at: spotOf(focus) } : { x: 0.5, y: 0.58, tall: 0.42, across: 8.8 })
    : narrow ? { x: 0.5, y: 0.77, tall: 0.35, across: 2.9, at: 0.18 } : { x: 0.69, y: 0.63, tall: 0.45 };

  return (
    <section {...swipe} className={`home-hero${favourite === null ? ` home-hero--${stage}` : ""}`} data-phase={phase}
      style={{ "--fb-theirs": clanColor(byId.get(chosen ?? pack[focus])?.clan) } as CSSProperties}>
      <ArenaErrorBoundary fallback={null} resetKey={chosen ?? stage}>
        <Suspense fallback={null}>
          <HomeScene phase={phase} cast={cast} aim={aim} plain={chosen === null}>
            {chosen === null && stage !== "out" && (
              <Suspense fallback={null}>
                <RipPack ref={ripper} onStart={() => { if (!hand.length) playOnThisDevice(); setStage("ripping"); }} onOpen={() => setStage("out")} />
              </Suspense>
            )}
          </HomeScene>
        </Suspense>
      </ArenaErrorBoundary>
      {favourite !== null ? <Favourite tokenId={favourite} />
        : stage === "name" ? <NameThem tokenId={pack[focus]} pack={pack} onBack={() => setStage("out")} onKept={onKept} />
        : stage === "out" ? <PickOne pack={pack} out={out} focus={focus} all={all} isNew={!starters} onFocus={setFocus} onPick={() => setStage("name")} />
        : (
          <div className="home-hero__pitch">
            <h1>Five in a pack. One of them gets you.</h1>
            <p>Pick your favourite and it lives through your team, your weather and your games with you. The first pack is free.</p>
            {/* If the picture can't be drawn there is no pack to tear, so go straight to who's inside. */}
            <button type="button" className="fb-button fb-button--light" disabled={stage === "ripping"}
              onClick={() => { if (ripper.current) ripper.current.rip(); else { if (!hand.length) playOnThisDevice(); setStage("out"); } }}>Rip it open</button>
          </div>
        )}
    </section>
  );
}

function PickOne({ pack, out, focus, all, isNew, onFocus, onPick }: { pack: number[]; out: number; focus: number; all: boolean; isNew: boolean; onFocus: (i: number) => void; onPick: () => void }) {
  const f = byId.get(pack[focus]);
  return (
    <>
      <div className="home-hero__found" aria-live="polite">
        <h1 key={focus}>{f?.name}</h1>
        <p>{f && `${CUTE_FAMILY[f.family].name}, ${rarityForFini(f).label.toLowerCase()}`}</p>
      </div>
      <div className="home-pick">
        <p>{all ? `${isNew ? "You keep all five. " : ""}Press your favourite.` : `${Math.min(out, pack.length)} of ${pack.length}`}</p>
        {/* You press the Finiboos themselves. This is the same choice for a keyboard or a screen reader. */}
        {all && <div className="sr-only" role="group" aria-label="Your Finiboos">
          {pack.map((id, i) => <button key={id} type="button" aria-pressed={i === focus} onFocus={() => onFocus(i)} onClick={() => onFocus(i)}>{byId.get(id)?.name}</button>)}
        </div>}
        <button type="button" className="fb-button fb-button--light" disabled={!all} onClick={onPick}>Pick {f?.name}</button>
      </div>
    </>
  );
}

function NameThem({ tokenId, pack, onBack, onKept }: { tokenId: number; pack: number[]; onBack: () => void; onKept?: (tokenId: number) => void }) {
  const f = byId.get(tokenId)!;
  const [draft, setDraft] = useState(() => displayFiniName(f));
  const { id, starters, keep } = useAccount();
  function save(e: FormEvent) {
    e.preventDefault();
    const name = draft.trim() || f.name;
    try { localStorage.setItem("cute_tos_accepted_v1", "1"); } catch { /* asked again next time */ }
    useFiniNames.getState().setName(tokenId, name === f.name ? "" : name);
    onKept?.(tokenId);
    if (!id) return;
    useBestBud.getState().choose(id, tokenId);
    if (starters) return;
    const team = [tokenId, ...friendsFor(tokenId, pack)];
    keep(team, pack.filter((x) => !team.includes(x)));
    useEnergy.getState().addSnacks(drawSnacks(Date.now(), 3));
    remember("meet", "🌱", `Today I met my person. My name is ${name}.`, [tokenId]);
  }
  return (
    <>
      <div className="home-says"><p role="status">Me? Good choice. What are you calling me?</p></div>
      <form className="home-name" onSubmit={save}>
        <div>
          <input value={draft} maxLength={24} autoComplete="off" aria-label="Their name" onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} />
          <button className="fb-button">That's the one</button>
        </div>
        <p>Carrying on means you're 14 or over and OK with <Link to="/terms">the terms</Link>. No account needed. <button type="button" onClick={onBack}>Look at the others again</button></p>
      </form>
    </>
  );
}

function Favourite({ tokenId }: { tokenId: number }) {
  useFiniNames((s) => s); // re-render when a name changes
  const linked = useLinkedMood(tokenId), fini = byId.get(tokenId);
  const name = fini ? displayFiniName(fini) : "Your favourite";
  useEffect(() => {
    const t = window.setTimeout(() => useFriendship.getState().seen(), 3000);
    return () => window.clearTimeout(t);
  }, [tokenId]);
  return (
    <>
      <div className="home-hero__who" style={{ "--letters": name.length } as CSSProperties}>
        <h1><Link to={`/fini/${tokenId}`}>{name}</Link></h1>
        {linked.linked ? linked.subject && (
          <p>{linked.subject}{linked.tempC != null ? `, ${Math.round(linked.tempC)}°C` : ""}</p>
        ) : <p><Link to={`/meet?link=${tokenId}`}>Link {name} to something you love</Link></p>}
      </div>
      <HomeChat tokenId={tokenId} name={name} />
    </>
  );
}
