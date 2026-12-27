/** One flower from the money garden, on nothing at all, for the widget to plant (scripts/worlds.mjs). Never reached in the app. */
import { useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Plant } from "../../../src/components/three/money/Plants";
import { Camera } from "./camera";

function One({ bed, sad }: { bed: number; sad: boolean }) {
  const time = useMemo(() => ({ value: 0 }), []), gust = useMemo(() => ({ value: 0 }), []);
  const x = [-1.22, -1.62, -1.02, -1.5, 1.5, 1.42][bed], z = [0.3, -0.75, -1.2, -2.5, -2.5, -1.1][bed];
  useFrame((_, dt) => { time.value += dt; });
  return (
    <>
      <Camera at={[x, 1.6, z + 6.6]} look={[x, 0.66, z]} across={0.96} sway={0} snap />
      <Plant bed={bed} day={{ tall: 0.33, rose: !sad }} money={sad ? "down" : "up"} phase="day" time={time} gust={gust} wait={0} onTouch={() => {}} />
    </>
  );
}
export function PlaceShot() {
  const p = new URLSearchParams(location.search);
  return <Canvas flat gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }} style={{ position: "fixed", inset: 0 }}><One bed={Number(p.get("flower"))} sad={p.has("sad")} /></Canvas>;
}
