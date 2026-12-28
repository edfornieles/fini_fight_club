/** The top of the home page. Without a Finiboo: a sealed pack to rip, five on their cards, one to pick and name.
 *  With a favourite: they're standing there, ready to talk. One scene all the way through, so nothing blinks. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { drawSnacks } from "../../game/energy";
import { firstPack, friendsFor } from "../../game/meet";
import { roster } from "../../game/run/roster";
import { useNarrow } from "../../hooks/useNarrow";
import { type LinkedMood, useLinkedMood } from "../../hooks/useLinkedMood";
import { clanColor } from "../../lib/clanColor";
import { currentPhase } from "../../lib/daylight";
import { partAt } from "../../lib/dayparts";
import { creditFor, homeTown } from "../../lib/homeTown";
import { CUTE_FAMILY } from "../../lib/familyTheme";
import { rarityForFini } from "../../lib/packRarity";
import { useAccount } from "../../state/accountStore";
import { useBestBud } from "../../state/bestBud";
import { remember } from "../../state/diaryStore";
import { useEnergy } from "../../state/energyStore";
import { displayFiniName, useFiniNames } from "../../state/finiNamesStore";
import { useFriendship } from "../../state/friendshipStore";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { INVITE } from "../versus/PlayMore";
import { HomeChat } from "./HomeChat";
import { useTodaysGift } from "./useTodaysGift";
import type { Aim, Standing } from "./HomeScene";
import type { RipApi } from "./RipPack";
import { Growth } from "../three/Growing";
import { fetchInside, useLanded, useTurning } from "./useTurning";

const HomeScene = lazy(() => import("./HomeScene"));
const PackCards = lazy(() => import("./PackCards").then((m) => ({ default: m.PackCards })));
const Stumps = lazy(() => import("./StandingStumps"));
/** Loaded with the scene it floats in. */
const GiftBubble = lazy(() => import("../battle/Bubbles").then((m) => ({ default: m.Bubble })));
const RipPack = lazy(() => import("./RipPack").then((m) => ({ default: m.RipPack })));
const byId = new Map(roster.map((f) => [f.tokenId, f]));

/** One who is thrilled to see you. A phone has room for the pack and nothing else. */
const GREETER: Standing[] = [{ key: "greeter", tokenId: 1068, x: 1.95, z: -0.7, turn: -0.4, clips: ["fin_superhappy_jumpwave", "fin_neutral_wave", "fin_happy_jumpwave"] }];
const GAP = 1.75;
/** Everyone out of the pack. A phone has room for three in front, and two on stumps behind them. */
const STAND = [{ x: -1.3, h: 0 }, { x: -0.68, h: 1.15 }, { x: 0, h: 0 }, { x: 0.68, h: 1.15 }, { x: 1.3, h: 0 }];
const BACK = -1.1;
const SOLO = (narrow: boolean, at: number): Aim => narrow ? { x: 0.5, y: 0.48, tall: 0.35, across: 2.1, at } : { x: 0.5, y: 0.57, tall: 0.5, at };

/** `favourite`: who to show, or null for a visitor. `onKept`: after they are named (the home page needs nothing more). */
export function HomeHero({ favourite, onKept }: { favourite: number | null; onKept?: (tokenId: number) => void }) {
  const narrow = useNarrow(), now = useMemo(() => new Date(), []);
  const { hand, starters, playOnThisDevice } = useAccount();
  // Only ever your own favourite is here. In its city it is that city's time of day.
  const linked = useLinkedMood(favourite ?? 0), town = homeTown(favourite !== null, linked);
  const phase = town && linked.spot && !new URLSearchParams(location.search).has("sky") ? partAt(now, linked.spot) : currentPhase();
  const [step, setStage] = useState<"sealed" | "ripping" | "out" | "name">("sealed");
  // Someone who already has a team but never chose a favourite picks from the team, with no pack to open.
  const stage = starters && step === "sealed" ? "out" : step;
  const pack = useMemo(() => starters ?? firstPack(hand), [starters, hand]);
  const { turned, focus, press, turnNext, setFocus, swipe, all } = useTurning(pack, { ready: stage === "out", known: !!starters });
  const landed = useLanded(stage === "out", !!starters);
  const middle = (pack.length - 1) / 2, spotOf = (i: number) => (i - middle) * GAP;
  // Once every card has been turned over, they all step out to be picked from.
  const met = stage === "out" && !starters && all, close = narrow && pack.length === STAND.length;
  const growth = useMemo(() => (met && close ? new Growth() : null), [met, close]);
  const chosen = favourite ?? (stage === "name" ? pack[focus] : null);
  const spot = chosen !== null && pack[focus] === chosen && stage === "name" ? (close && !starters ? STAND[focus].x : spotOf(focus)) : 0;
  const ripper = useRef<RipApi>(null), gift = useTodaysGift(favourite);

  const cast: Standing[] =
    chosen !== null ? [{ tokenId: chosen, x: spot }]
    : met ? pack.map((tokenId, i) => ({
        tokenId, turn: (middle - i) * 0.09, onPress: () => press(i), picked: i === focus,
        ...(growth ? { x: STAND[i].x, y: STAND[i].h, z: STAND[i].h ? BACK : 0.3, lift: () => growth.lift(i % 3) } : { x: spotOf(i), z: 0.1 }),
      }))
    : stage === "out" ? (starters ? pack.map((tokenId, i) => ({ tokenId, x: spotOf(i), z: 0.1, turn: (middle - i) * 0.09, onPress: () => press(i), picked: i === focus })) : []) // out of a pack they stay on their cards
    : narrow ? [] : GREETER;
  const aim: Aim =
    chosen !== null ? SOLO(narrow, spot)
    : growth ? { x: 0.5, y: 0.7, tall: 0.25, across: 4.1 }
    : stage === "out" ? (narrow ? { x: 0.5, y: starters ? 0.57 : 0.62, tall: starters ? 0.37 : 0.355, across: landed ? (starters ? 3.4 : 2.7) : 5.4, at: landed ? spotOf(focus) : 0 } : { x: 0.5, y: 0.63, tall: 0.35, across: 9.4 })
    : stage === "ripping" ? (narrow ? { x: 0.5, y: 0.73, tall: 0.36, across: 2.8 } : { x: 0.5, y: 0.7, tall: 0.46, across: 6 })
    : narrow ? { x: 0.5, y: 0.83, tall: 0.36, across: 2.6 } : { x: 0.635, y: 0.63, tall: 0.45, across: 7.2 };
  function openAnyway() { if (!hand.length) playOnThisDevice(); setStage("out"); }

  return (
    <section {...swipe} className={`home-hero${favourite === null ? ` home-hero--${met ? "met" : stage}` : ""}`} data-phase={phase}
      style={{ "--fb-theirs": clanColor(byId.get(chosen ?? pack[focus])?.clan) } as CSSProperties}>
      {/* If the picture can't be drawn there is no pack to press, so a plain button leads to who's inside. */}
      <ArenaErrorBoundary fallback={stage === "sealed" && chosen === null ? <button type="button" className="fb-button fb-button--light home-hero__plain" onClick={openAnyway}>Open the pack</button> : null} resetKey={chosen ?? stage}>
        <Suspense fallback={null}>
          <HomeScene phase={phase} land={town} cast={cast} aim={aim} plain={chosen === null && !met}>
            {growth && <Suspense fallback={null}><Stumps growth={growth} phase={phase} at={STAND.flatMap(({ x, h }, i) => (h ? { x, z: BACK, h, i: i % 3 } : []))} /></Suspense>}
            {chosen === null && stage === "out" && !starters && !met && <Suspense fallback={null}><PackCards ids={pack} spot={spotOf} turned={turned} focus={focus} all={all} onPress={press} /></Suspense>}
            {/* Beside them at paw height, clear of the face and the words. */}
            {gift.thing && (
              <Suspense fallback={null}>
                <GiftBubble s={{ kind: "item", id: gift.thing }} i={0} at={narrow ? [0.92, 0.72, 0.4] : [1.45, 1, 0.4]} size={narrow ? 0.33 : 0.42} state={gift.opening ? "chosen" : "free"} landing={gift.opening ? [0.1, 1.1, 1] : null} press={gift.take} />
              </Suspense>
            )}
            {/* Stays while the cards come out, until the last bit of foil is down. */}
            {chosen === null && !starters && (
              <Suspense fallback={null}>
                <RipPack ref={ripper} onStart={() => { if (!hand.length) playOnThisDevice(); fetchInside(pack); setStage("ripping"); }} onOpen={() => setStage("out")} />
              </Suspense>
            )}
          </HomeScene>
        </Suspense>
      </ArenaErrorBoundary>
      {town && <p className="town-credit">{creditFor(town)}</p>}
      {favourite !== null ? <Favourite tokenId={favourite} linked={linked} gift={gift} />
        : stage === "name" ? <NameThem tokenId={pack[focus]} pack={pack} onBack={() => setStage("out")} onKept={onKept} />
        : stage === "out" ? <PickOne pack={pack} turned={turned} focus={focus} all={all} isNew={!starters} onFocus={setFocus} onTurn={turnNext} onPick={() => setStage("name")} />
        : (
          <div className="home-hero__pitch">
            <h1>Five in a pack. One of them gets you.</h1>
            <p>Pick your favourite and it lives through your team, your weather and your games with you. Press the pack to open your first. It's free.</p>
            {/* You press the pack. This is the same thing for a keyboard or a screen reader. */}
            <button type="button" className="fb-button fb-button--light home-hero__key" disabled={stage === "ripping"} onClick={() => (ripper.current ? ripper.current.rip() : openAnyway())}>Rip the pack open</button>
          </div>
        )}
    </section>
  );
}

function PickOne({ pack, turned, focus, all, isNew, onFocus, onTurn, onPick }: { pack: number[]; turned: number[]; focus: number; all: boolean; isNew: boolean; onFocus: (i: number) => void; onTurn: () => void; onPick: () => void }) {
  const f = turned.includes(focus) ? byId.get(pack[focus]) : undefined;
  function along(e: KeyboardEvent<HTMLButtonElement>) {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, to = Math.min(pack.length - 1, Math.max(0, focus + by));
    if (!by) return;
    e.preventDefault();
    onFocus(to);
    (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
  }
  return (
    <>
      <div className="home-hero__found" aria-live="polite">
        <h1 key={`${focus}${!!f}`}>{f?.name}</h1>
        <p>{f && `${CUTE_FAMILY[f.family].name}, ${rarityForFini(f).label.toLowerCase()}`}</p>
      </div>
      <div className="home-pick">
        <p>{all ? `${isNew ? "They're all yours. " : ""}Who's your bestie?` : turned.length ? `${turned.length} of ${pack.length}` : "Turn them over, one at a time."}</p>
        {/* You press the Finiboos themselves. This is the same choice for a keyboard or a screen reader. */}
        {all && <div className="sr-only" role="group" aria-label="Your Finiboos">
          {/* One stop for Tab: the arrows go along the row, so going on to the button below keeps the choice. */}
          {pack.map((id, i) => <button key={id} type="button" aria-pressed={i === focus} tabIndex={i === focus ? 0 : -1} onClick={() => onFocus(i)} onKeyDown={along}>{byId.get(id)?.name}</button>)}
        </div>}
        {/* One button throughout, never disabled, so a keyboard keeps its place. */}
        <button type="button" className="fb-button fb-button--light" aria-disabled={!all && turned.length === pack.length} onClick={all ? onPick : turned.length < pack.length ? onTurn : undefined}>{all ? `Pick ${f?.name}` : "Turn it over"}</button>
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
    remember("meet", "🌱", `Out of the pack at last. My name is ${name}. I've picked a person, and they seem to think it was their idea.`, [tokenId]);
  }
  return (
    <>
      <div className="home-says"><p role="status">Me? Good choice. What are you calling me?</p></div>
      <form className="home-name" onSubmit={save}>
        <div>
          <input value={draft} maxLength={24} autoComplete="off" aria-label="Their name" onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} />
          <button className="fb-button">That's the one</button>
        </div>
        <p>Carrying on means you're 14 or over and OK with <Link to="/terms" target="_blank">the terms</Link>. No account needed. <button type="button" onClick={onBack}>Look at the others again</button></p>
      </form>
    </>
  );
}

function Favourite({ tokenId, linked, gift }: { tokenId: number; linked: LinkedMood; gift: ReturnType<typeof useTodaysGift> }) {
  useFiniNames((s) => s); // re-render when a name changes
  const fini = byId.get(tokenId);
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
        <p className="home-hero__friend"><Link to={INVITE}>Play a friend</Link></p>
      </div>
      {/* You press the bubble. This is the same thing for a keyboard or a screen reader. */}
      {gift.held && !gift.opening && <button type="button" className="fb-button fb-button--light home-hero__key home-hero__gift" onClick={gift.take}>Take today's gift from {name}</button>}
      <HomeChat tokenId={tokenId} name={name} linked={linked} gift={gift.held !== null} tell={gift.told} />
    </>
  );
}
