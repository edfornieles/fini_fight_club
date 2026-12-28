/** Temporary: the real Finiboos in their worlds, for the pictures chat apps show with a link. ?shot=lights&id=1207 */
import { Suspense, useRef } from "react";
import { createRoot } from "react-dom/client";
import HomeScene from "../src/components/home/HomeScene";
import LivingScene from "../src/components/fini/LivingScene";

const ask = new URLSearchParams(location.search), shot = ask.get("shot")!, id = Number(ask.get("id") ?? 1207), nobody = () => {};
const GAME = { kind: "bigwin", us: "", foe: "", home: true, score: [3, 0], kick: 0, next: 0, sleeps: -1, form: "WWW", colours: ["#ffd95f", "#fffaf0"] };
const LIFE: Record<string, [life: object, phase: string]> = {
  lights: [{ mood: "happy", source: "weather", sky: "clear", pose: "lightsstorm" }, "night"],
  moon: [{ mood: "happy", source: "weather", sky: "clear", pose: "moonfull" }, "night"],
  rain: [{ mood: "happy", source: "weather", sky: "rain" }, "day"],
  win: [{ mood: "happy", source: "football", sky: "", pose: "bigwin", game: GAME }, "dusk"],
  love: [{ mood: "happy", source: "weather", sky: "clear", pose: "loveroaring" }, "golden"],
};
const CAST = [
  { tokenId: 1024, x: -2.05, z: 0.45, turn: 0.22, clips: ["fin_happy_jumpwave"] },
  { tokenId: 1034, x: -3.25, z: -0.5, turn: 0.32, clips: ["fin_neutral_wave"] },
  { tokenId: 1207, x: -0.45, z: 0.1, turn: 0, clips: ["fin_superhappy_jumpwave"] },
  { tokenId: 1095, x: 1.25, z: 0.5, turn: -0.12, clips: ["fin_dance"] },
  { tokenId: 1077, x: 2.75, z: 0, turn: -0.28, clips: ["fin_happy_jumpwave"] },
];
function Shot() {
  const frame = useRef<HTMLDivElement>(null);
  if (shot.startsWith("group")) return <HomeScene cast={CAST} phase={shot.split("-")[1] as never} aim={{ x: 0.5, y: 0.7, tall: 0.44 }} />;
  const [life, phase] = LIFE[shot];
  return <div ref={frame} style={{ position: "absolute", inset: 0 }}><LivingScene tokenId={id} life={{ sleep: "", ...life } as never} phase={phase as never} year={{ season: null, special: "" }} doing="" treats={[]} quiet tired={false} lift={0} frame={frame} onStroke={nobody} onFeed={() => false} onRally={nobody} onSees={nobody} onUp={nobody} /></div>;
}
createRoot(document.getElementById("root")!).render(<Suspense fallback={null}><Shot /></Suspense>);
