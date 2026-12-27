/** Opening a pack, full screen: press it or pull along the top to tear it, then three Finiboos jump out one at a time.
 *  `open` is called on the first tear and returns who is inside (empty: it couldn't open). */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { roster } from "../game/run/roster";
import { useSwipe } from "../hooks/useSwipe";
import { clanColor } from "../lib/clanColor";
import { CUTE_FAMILY } from "../lib/familyTheme";
import { rarityForFini } from "../lib/packRarity";
import { RipPack, type RipApi } from "./home/RipPack";
import type { Aim, Standing } from "./home/HomeScene";
import { ArenaErrorBoundary } from "./three/ArenaErrorBoundary";
import "../styles/finiboo.css";
import "./home/home.css";
import "./packOpening.css";

const HomeScene = lazy(() => import("./home/HomeScene"));
const byId = new Map(roster.map((f) => [f.tokenId, f]));
const GAP = 1.75, LOOK_MS = 1500, SLOW_MS = 9000;
const narrowNow = () => window.innerWidth <= 820;

/** The sealed pack. `idle`: only for looking at. */
export function PackStage({ idle }: { idle?: boolean }) {
  return (
    <ArenaErrorBoundary fallback={null}>
      <HomeScene plain phase="day" cast={[]} aim={narrowNow() ? { x: 0.5, y: 0.75, tall: 0.35 } : { x: 0.74, y: 0.62, tall: 0.5 }}>
        <Suspense fallback={null}><RipPack idle={idle} onStart={() => {}} onOpen={() => {}} /></Suspense>
      </HomeScene>
    </ArenaErrorBoundary>
  );
}

export function PackOpening({ open, onClose }: { open: () => Promise<number[]> | number[]; onClose: (ids: number[]) => void }) {
  const narrow = narrowNow();
  const [stage, setStage] = useState<"sealed" | "ripping" | "out">("sealed");
  const [torn, setTorn] = useState(false);
  const [ids, setIds] = useState<number[]>([]);
  const [out, setOut] = useState(1);
  const [focus, setFocus] = useState(0);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const pack = useRef<RipApi>(null), next = useRef<number>();

  async function start() {
    if (stage !== "sealed") return;
    setStage("ripping");
    setError("");
    const got = await open();
    if (got.length) return setIds(got);
    setError("This pack couldn't open just now. Your Stars are safe.");
    setTorn(false);
    setTries((n) => n + 1); // a whole pack again
    setStage("sealed");
  }
  // Out they come once the pack is torn and the answer is in, whichever is last.
  useEffect(() => { if (torn && ids.length) setStage("out"); }, [torn, ids]);

  // One at a time, so each gets looked at. One that can't load doesn't hold up the rest.
  const more = (landed: number, wait: number) => {
    window.clearTimeout(next.current);
    next.current = window.setTimeout(() => { setOut(landed + 2); if (landed + 1 < ids.length) setFocus(landed + 1); }, wait);
  };
  useEffect(() => { if (stage === "out" && out <= ids.length) more(out - 1, SLOW_MS); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stage, out]);
  useEffect(() => () => window.clearTimeout(next.current), []);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const all = out > ids.length, middle = (ids.length - 1) / 2, spot = (i: number) => (i - middle) * GAP;
  const swipe = useSwipe((by) => { if (all) setFocus((i) => Math.min(ids.length - 1, Math.max(0, i + by))); });
  const f = byId.get(ids[focus]);
  const cast: Standing[] = stage !== "out" ? [] : ids.slice(0, out).map((tokenId, i) => ({ tokenId, x: spot(i), turn: (middle - i) * 0.1, jump: true, onLand: () => { if (i === out - 1) more(i, LOOK_MS); }, onPress: all ? () => setFocus(i) : undefined, picked: all ? i === focus : undefined }));
  const aim: Aim = stage !== "out" ? { x: 0.5, y: 0.6, tall: narrow ? 0.38 : 0.44 } : narrow ? { x: 0.5, y: 0.54, tall: 0.42, across: 3.1, at: spot(focus) } : { x: 0.5, y: 0.6, tall: 0.46, across: 6.4 };

  return (
    <div {...swipe} className={`home home-hero pack-open${stage === "out" ? " home-hero--out" : ""}`} role="dialog" aria-modal="true" aria-label="Opening a pack" style={{ "--fb-theirs": clanColor(f?.clan) } as CSSProperties}>
      <ArenaErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <HomeScene plain phase="day" cast={cast} aim={aim}>
            {stage !== "out" && <Suspense fallback={null}><RipPack key={tries} ref={pack} onStart={() => void start()} onOpen={() => setTorn(true)} /></Suspense>}
          </HomeScene>
        </Suspense>
      </ArenaErrorBoundary>
      {stage === "out" ? (
        <>
          <div className="home-hero__found" aria-live="polite">
            <h1 key={focus}>{f?.name}</h1>
            <p>{f && `${CUTE_FAMILY[f.family].name}, ${rarityForFini(f).label.toLowerCase()}`}</p>
          </div>
          <div className="home-pick">
            {all && <div className="sr-only" role="group" aria-label="Who was inside">
              {ids.map((id, i) => <button key={id} type="button" aria-pressed={i === focus} onFocus={() => setFocus(i)} onClick={() => setFocus(i)}>{byId.get(id)?.name}</button>)}
            </div>}
            <button type="button" className="fb-button fb-button--light" disabled={!all} onClick={() => onClose(ids)}>Bring them home</button>
          </div>
        </>
      ) : (
        <div className="home-pick">
          {error && <p role="alert">{error}</p>}
          {/* If the picture can't be drawn there is no pack to tear, so go straight to who's inside. */}
          <button type="button" className="fb-button fb-button--light" disabled={stage === "ripping"} onClick={() => { if (pack.current) pack.current.rip(); else { setTorn(true); void start(); } }}>Rip it open</button>
          <button type="button" className="pack-open__later" disabled={stage === "ripping"} onClick={() => onClose([])}>Not now</button>
        </div>
      )}
    </div>
  );
}
