/** Notes coming down three lanes, and the three pads they land on. It moves by itself on every frame, without React. */
import { type CSSProperties, type MutableRefObject, type ReactNode, useEffect, useRef } from "react";
import { AHEAD, type Judged } from "../../game/party/dance";
import type { Player, Thumb } from "../../game/party/party";
import { wakeBand } from "../../lib/danceMusic";

const LANES = [
  { colour: "#ff7ae0", name: "Left, heart", keys: ["ArrowLeft", "KeyA", "Digit1"], shape: <path d="M12 20.500S3 15 3 8.800A4.700 4.700 0 0 1 12 6.800a4.700 4.700 0 0 1 9 2C21 15 12 20.500 12 20.500Z" /> },
  { colour: "#ffe45c", name: "Middle, star", keys: ["ArrowDown", "KeyS", "Digit2"], shape: <path d="m12 2.800 2.800 5.900 6.500.900-4.700 4.500 1.100 6.400L12 17.400l-5.700 3.100 1.100-6.400L2.700 9.600l6.500-.900Z" /> },
  { colour: "#5ff0ff", name: "Right, drop", keys: ["ArrowRight", "KeyD", "Digit3"], shape: <path d="M12 2.500s7 7.300 7 12a7 7 0 0 1-14 0c0-4.700 7-12 7-12Z" /> },
];
const Shape = ({ children }: { children: ReactNode }) => <svg className="dance-shape" viewBox="0 0 24 24" fill="currentColor" stroke="#fff" strokeWidth="1.300" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const WORD: Record<Judged, string> = { neat: "Perfect!", close: "Good", miss: "Missed" };
/** How narrow the lanes are at the far end. */
const FAR = 0.34;
const lane = (i: number) => ({ "--lane": LANES[i].colour }) as CSSProperties;

export default function DanceTrack({ game, thumb, auto }: { game: Player; thumb: MutableRefObject<Thumb>; auto: boolean }) {
  const box = useRef<HTMLDivElement>(null), notes = useRef<(HTMLSpanElement | null)[]>([]), pads = useRef<(HTMLElement | null)[]>([]), word = useRef<HTMLParagraphElement>(null);
  const tap = (i: number, at: number) => {
    wakeBand();
    (thumb.current.taps ??= []).push({ lane: i, at: at / 1000 });
    pads.current[i]?.animate([{ transform: "scale(0.92)" }, { transform: "none" }], 140);
  };
  useEffect(() => {
    let id = 0, last = game.dancer.last, wide = 0, tall = 0, pad = 0, seen = performance.now(), t = game.t;
    const size = () => {
      wide = box.current!.clientWidth;
      tall = box.current!.clientHeight;
      pad = pads.current[0]!.offsetHeight;
    };
    size();
    const watch = new ResizeObserver(size);
    watch.observe(box.current!);
    const step = (now: number) => {
      id = requestAnimationFrame(step);
      // The game's clock moves on its own frame, so this one glides along with it.
      t += (now - seen) / 1000;
      seen = now;
      if (Math.abs(t - game.t) > 0.03) t = game.t;
      game.tune.forEach((n, i) => {
        const el = notes.current[i];
        if (!el) return;
        const u = 1 - (n.t - t) / AHEAD, told = game.dancer.told[i], on = u > 0 && u < 1.12 && (!told || told === "miss");
        if (!on) return void (el.style.display !== "none" && (el.style.display = "none"));
        const near = u ** 1.7, spread = FAR + (1 - FAR) * near, x = wide / 2 + (n.lane - 1) * ((wide + 10) / 3) * spread;
        el.style.display = "block";
        el.style.opacity = String(told === "miss" ? 0.3 : Math.min(1, u * 5));
        el.style.transform = `translate(${x}px, ${near * (tall - pad / 2)}px) scale(${0.32 + 0.78 * near})`;
      });
      const what = game.dancer.last;
      if (what && what !== last) {
        last = what;
        word.current!.textContent = WORD[what.how];
        word.current!.animate([{ opacity: 1, transform: "scale(1.15)" }, { opacity: 1, transform: "none", offset: 0.3 }, { opacity: 0, transform: "none" }], 480);
        if (what.how !== "miss") pads.current[what.lane]?.animate([{ background: LANES[what.lane].colour, boxShadow: `0 0 44px ${LANES[what.lane].colour}` }, {}], 300);
      }
    };
    id = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(id);
      watch.disconnect();
    };
  }, [game]);
  useEffect(() => {
    if (auto) return;
    const key = (e: KeyboardEvent) => {
      const i = LANES.findIndex((l) => l.keys.includes(e.code));
      if (i < 0) return;
      e.preventDefault();
      if (!e.repeat) tap(i, e.timeStamp);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [auto, game]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dance" ref={box}>
      <svg className="dance-lanes" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        {LANES.map((l, i) => {
          const at = (e: number, k: number) => 150 + (e - 1.5) * 100 * k;
          return <polygon key={l.name} points={`${at(i, FAR)},0 ${at(i + 1, FAR)},0 ${at(i + 1, 1)},100 ${at(i, 1)},100`} fill={l.colour} fillOpacity="0.16" stroke={l.colour} strokeOpacity="0.6" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      <div className="dance-pads" role="group" aria-label="Pads">
        {LANES.map((l, i) => (
          <button key={l.name} type="button" ref={(el) => { pads.current[i] = el; }} style={lane(i)} aria-label={l.name} disabled={auto} onPointerDown={(e) => { e.preventDefault(); tap(i, e.timeStamp); }} onContextMenu={(e) => e.preventDefault()}>
            <Shape>{l.shape}</Shape>
          </button>
        ))}
      </div>
      {game.tune.map((n, i) => <span key={i} className="dance-note" ref={(el) => { notes.current[i] = el; }} style={lane(n.lane)}><Shape>{LANES[n.lane].shape}</Shape></span>)}
      <p className="dance-word" ref={word} aria-hidden="true" />
    </div>
  );
}
