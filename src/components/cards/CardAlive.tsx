/** The Finiboo on a card, moving. Takes over from its picture once it is ready. */
import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { FiniModel } from "../three/FiniModel";
import { Box3, type PerspectiveCamera } from "three";
import { knownOutline } from "../../lib/finiFit";

/** Stands them on their shadow and fills the picture, however tall or wide they are. Goes before the model, which then has nothing to shrink. */
function Frame({ tokenId }: { tokenId: number }) {
  const done = useRef("");
  useFrame(({ camera, size }) => {
    const shape = `${tokenId} ${(size.width / size.height).toFixed(2)}`, points = knownOutline(tokenId);
    if (!points || shape === done.current) return;
    const cam = camera as PerspectiveCamera, box = new Box3().setFromPoints(points);
    const tall = box.max.y - box.min.y, wide = 2 * Math.max(box.max.x, -box.min.x);
    const see = Math.max(tall, wide / (size.width / size.height)) / 0.8;
    // Someone wide is seen from further away. They still stand at the bottom.
    cam.position.set(0, box.min.y + 0.4 * see, see / 2 / Math.tan((cam.fov * Math.PI) / 360) + box.max.z);
    cam.rotation.set(0, 0, 0);
    done.current = shape;
  });
  return null;
}

function Ready({ go }: { go: () => void }) {
  const n = useRef(0);
  useFrame(() => { if (++n.current === 8) go(); });
  return null;
}
export default function CardAlive({ tokenId, onReady }: { tokenId: number; onReady: () => void }) {
  return (
    <Canvas className="fc__alive" resize={{ offsetSize: true }} dpr={[1, 2]} gl={{ alpha: true }} camera={{ fov: 24, position: [0, 1.1, 6] }}>
      <hemisphereLight args={["#ffffff", "#efd9f2", 1.5]} />
      <directionalLight position={[-3, 6, 6]} intensity={2} />
      <directionalLight position={[5, 3, -4]} intensity={2.6} color="#d8ccff" />
      <ArenaErrorBoundary resetKey={tokenId}>
        <Suspense fallback={null}><Frame tokenId={tokenId} /><FiniModel tokenId={tokenId} mood="happy" clip="fin_neutral_wave" compact fit /><Ready go={onReady} /></Suspense>
      </ArenaErrorBoundary>
    </Canvas>
  );
}
