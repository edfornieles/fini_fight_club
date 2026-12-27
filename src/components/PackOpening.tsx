/** Opening a pack, full screen: press it or pull along the top to tear it, then turn over three cards and meet who is on them.
 *  `open` is called on the first tear and returns who is inside (empty: it couldn't open). */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { roster } from "../game/run/roster";
import { PackCards } from "./home/PackCards";
import { fetchInside, useLanded, useTurning } from "./home/useTurning";
import { clanColor } from "../lib/clanColor";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import { RipPack, type RipApi } from "./home/RipPack";
import type { Aim, Standing } from "./home/HomeScene";
import { ArenaErrorBoundary } from "./three/ArenaErrorBoundary";
import "../styles/finiboo.css";
import "./home/home.css";
import type { Saving } from "../lib/packWrapper";
import "./packOpening.css";

const HomeScene = lazy(() => import("./home/HomeScene"));
const byId = new Map(roster.map((f) => [f.tokenId, f]));
const GAP = 1.75;
const narrowNow = () => window.innerWidth <= 820;

/** The sealed pack. `idle`: only for looking at. `shut`: it can't be opened yet. */
export function PackStage({ idle, shut, saving, aim }: { idle?: boolean; shut?: boolean; saving?: Saving; aim: Aim }) {
  return (
    <ArenaErrorBoundary fallback={null}>
      <HomeScene plain phase="day" cast={[]} aim={aim}>
        <Suspense fallback={null}><RipPack idle={idle} shut={shut} saving={saving} onStart={() => {}} onOpen={() => {}} /></Suspense>
      </HomeScene>
    </ArenaErrorBoundary>
  );
}

export function PackOpening({ open, onClose }: { open: () => Promise<number[]> | number[]; onClose: (ids: number[]) => void }) {
  const narrow = narrowNow();
  const [stage, setStage] = useState<"sealed" | "ripping" | "out">("sealed");
  const [torn, setTorn] = useState(false);
  const [ids, setIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const pack = useRef<RipApi>(null);
  const { turned, focus, setFocus, press, turnNext, swipe, all } = useTurning(ids, { ready: stage === "out" });

  async function start() {
    if (stage !== "sealed") return;
    setStage("ripping");
    setError("");
    const got = await open();
    if (got.length) { fetchInside(got); return setIds(got); }
    setError("We couldn't open this pack just now. Wait a moment, then try again.");
    setTorn(false);
    setTries((n) => n + 1); // a whole pack again
    setStage("sealed");
  }
  // Out they come once the pack is torn and the answer is in, whichever is last.
  useEffect(() => { if (torn && ids.length) setStage("out"); }, [torn, ids]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const landed = useLanded(stage === "out");
  const middle = (ids.length - 1) / 2, spot = (i: number) => (i - middle) * GAP;
  const f = turned.includes(focus) ? byId.get(ids[focus]) : undefined;
  const cast: Standing[] = ids.flatMap((tokenId, i) => !turned.includes(i) ? [] : [{ tokenId, x: spot(i), z: 0.1, turn: (middle - i) * 0.1, jump: true, onPress: () => press(i), picked: all ? i === focus : undefined }]);
  const aim: Aim = stage !== "out" ? { x: 0.5, y: 0.72, tall: narrow ? 0.36 : 0.46, across: 2.6 } : narrow ? { x: 0.5, y: 0.54, tall: 0.42, across: landed ? 3.1 : 5.4, at: landed ? spot(focus) : 0 } : { x: 0.5, y: 0.6, tall: 0.46, across: 6.4 };

  return (
    <div {...swipe} className={`home home-hero pack-open${stage === "out" ? " home-hero--out" : ""}`} role="dialog" aria-modal="true" aria-label="Opening a pack" style={{ "--fb-theirs": clanColor(f?.clan) } as CSSProperties}>
      <ArenaErrorBoundary fallback={stage === "sealed" ? <button type="button" className="fb-button fb-button--light home-hero__plain" onClick={() => { setTorn(true); void start(); }}>Open the pack</button> : null}>
        <Suspense fallback={null}>
          <HomeScene plain phase="day" cast={cast} aim={aim}>
            {stage === "out" && <Suspense fallback={null}><PackCards ids={ids} spot={spot} turned={turned} focus={focus} onPress={press} /></Suspense>}
            <Suspense fallback={null}><RipPack key={tries} ref={pack} onStart={() => void start()} onOpen={() => setTorn(true)} /></Suspense>
          </HomeScene>
        </Suspense>
      </ArenaErrorBoundary>
      {stage === "out" ? (
        <>
          <div className="home-hero__found" aria-live="polite">
            <h1 key={`${focus}${!!f}`}>{f?.name}</h1>
            <p>{f && `${CUTE_FAMILY[f.family].name}, ${rarityForFini(f).label.toLowerCase()}`}</p>
          </div>
          <div className="home-pick">
            {all && <div className="sr-only" role="group" aria-label="Who was inside">
              {ids.map((id, i) => <button key={id} type="button" aria-pressed={i === focus} onFocus={() => setFocus(i)} onClick={() => setFocus(i)}>{byId.get(id)?.name}</button>)}
            </div>}
            {all ? <button type="button" className="fb-button fb-button--light" onClick={() => onClose(ids)}>Bring them home</button>
              : <button type="button" className="fb-button fb-button--light" disabled={turned.length === ids.length} onClick={turnNext}>Turn it over</button>}
          </div>
        </>
      ) : (
        <div className="home-pick">
          {error && <p role="alert">{error}</p>}
          {/* You press the pack. This is the same thing for a keyboard or a screen reader. */}
          <button type="button" className="fb-button fb-button--light home-hero__key" disabled={stage === "ripping"} onClick={() => { if (pack.current) pack.current.rip(); else { setTorn(true); void start(); } }}>Rip the pack open</button>
          <button type="button" className="pack-open__later" disabled={stage === "ripping"} onClick={() => onClose([])}>Not now</button>
        </div>
      )}
    </div>
  );
}
