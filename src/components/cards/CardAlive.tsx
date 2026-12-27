/** The Finiboo on a card, moving. Takes over from its picture once it is ready. */
import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { FiniModel } from "../three/FiniModel";

function Ready({ go }: { go: () => void }) {
  const n = useRef(0);
  useFrame(() => { if (++n.current === 8) go(); });
  return null;
}
export default function CardAlive({ tokenId, onReady }: { tokenId: number; onReady: () => void }) {
  return (
    <Canvas className="fc__alive" dpr={[1, 2]} gl={{ alpha: true }} camera={{ fov: 24, position: [0, 1.15, 5.9] }} onCreated={({ camera }) => camera.lookAt(0, 1.06, 0)}>
      <hemisphereLight args={["#ffffff", "#efd9f2", 1.5]} />
      <directionalLight position={[-3, 6, 6]} intensity={2} />
      <directionalLight position={[5, 3, -4]} intensity={2.6} color="#d8ccff" />
      <ArenaErrorBoundary resetKey={tokenId}>
        <Suspense fallback={null}><FiniModel tokenId={tokenId} mood="happy" clip="fin_happy_idle2" compact fit /><Ready go={onReady} /></Suspense>
      </ArenaErrorBoundary>
    </Canvas>
  );
}
