/** One flower from the money garden, on nothing at all, for the widget to plant (scripts/worlds.mjs). Never reached in the app. */
import { useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { BEDS, Plant } from "../../../src/components/three/money/Plants";
import type { Money } from "../../../src/components/three/money/moods";
import { Camera } from "./camera";

function One({ step, mood }: { step: number; mood: Money }) {
  const time = useMemo(() => ({ value: 0 }), []), gust = useMemo(() => ({ value: 0 }), []), [x, z] = BEDS[1];
  useFrame((_, dt) => { time.value += dt; });
  return (
    <>
      <Camera at={[x, 1.6, z + 6.6]} look={[x, 0.85, z]} across={1.2} sway={0} snap />
      <Plant bed={1} day={{ tall: step / 4, rose: true }} money={mood} phase="day" time={time} gust={gust} wait={0} onTouch={() => {}} />
    </>
  );
}
export function PlaceShot() {
  const p = new URLSearchParams(location.search);
  return <Canvas flat gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }} style={{ position: "fixed", inset: 0 }}><One step={Number(p.get("flower"))} mood={p.get("mood") as Money} /></Canvas>;
}
