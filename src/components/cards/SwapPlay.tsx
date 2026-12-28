/** A swap has gone through: the two cards trade in a burst of light, and the new one is left standing. */
import { useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { burstSound, chargeSound, landSound } from "../../lib/packSound";
import { BURST, SwapFx } from "./SwapFx";

function Fitted({ ids, onTime }: { ids: [number, number]; onTime: (s: number) => void }) {
  const { width, height } = useThree((s) => s.viewport);
  return <group scale={Math.min(width * 0.3, height * 0.2)}><SwapFx ids={ids} once onTime={onTime} /></group>;
}

/** `onBurst`: the two cards are gone, so the page can put the new one where the light is. */
export default function SwapPlay({ gave, got, onBurst }: { gave: number; got: number; onBurst: () => void }) {
  // Each thing happens once, on the first frame past its moment.
  const [beats] = useState(() => [
    { at: 0, go: chargeSound }, { at: 0.95, go: chargeSound }, { at: BURST, go: () => { burstSound(); onBurst(); } }, { at: BURST + 0.45, go: landSound },
  ]);
  return (
    <div className="swap-play" aria-hidden="true">
      <Canvas dpr={[1, 1.75]} gl={{ stencil: true }} camera={{ fov: 26, position: [0, 0, 12] }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <hemisphereLight args={["#ffffff", "#ffd2a0", 1.5]} />
        <directionalLight position={[-3, 6, 6]} intensity={2.1} />
        <Fitted ids={[gave, got]} onTime={(s) => { while (beats.length && s >= beats[0].at) beats.shift()!.go(); }} />
      </Canvas>
    </div>
  );
}
