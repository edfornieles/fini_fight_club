/** A new special's own power, played in the real arena on its own clock. window.step(seconds) moves it on. */
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import DojoArena3D from "../../src/components/three/DojoArena3D";
import { baseUnit, resolveDojoBattle } from "../../src/game/dojo";
import { newSpecials } from "../../src/game/run/newSpecials";
import { roster } from "../../src/game/run/roster";
import "../../src/pages/battle.css";

const of = (id: number) => baseUnit((newSpecials.find((f) => f.tokenId === id) ?? roster.find((f) => f.tokenId === id))!);
const ask = new URLSearchParams(location.search), [me, foe] = [Number(ask.get("id") ?? 11818), Number(ask.get("foe") ?? 1077)];
const frames = resolveDojoBattle([of(me), of(1083), of(1024)], [{ ...of(foe), hp: 18 }, of(1029), of(1068)], 0).frames;
const at = frames.findIndex((f) => f.own), frame = frames[at], before = frames[at - 1];
// The arena reads performance.now(), so the film moves that on by hand.
let now = 0;
performance.now = () => now;
const start = { current: 0 };
function Show() {
  const beat = useRef({ frame, shown: before, lead: { you: 0, them: 0 }, landed: 0, settled: false, start });
  return (
    <main className="fight is-battle" style={{ height: "100%" }}>
      <DojoArena3D frame={frame} beat={beat.current as never} phase="day" world="meadow" frameIdx={at} battleDone={false} outcome="draw" onFace={() => {}} />
      <div className="fight-pair" role="status"><b>{frame.own!.name}</b><small>{frame.own!.does}</small></div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Show />);
Object.assign(window, { begin: () => { start.current = now; }, step: (s: number) => { now += s * 1000; } });
