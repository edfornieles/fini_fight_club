// Draws the five on the front of the pack (public/pack/finiboos.webp).
import { createRoot } from "react-dom/client";
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { FiniModel } from "../src/components/three/FiniModel";
const FIVE = [[1207, -0.72, 0.62, -1.3, 0.1], [1083, 0.72, 0.5, -1.3, -0.1], [1095, -1.15, 0, 0, 0.22], [1034, 1.2, 0, 0, -0.22], [121, 0.02, -0.12, 0.7, 0]] as const;
createRoot(document.getElementById("root")!).render(
  <Canvas dpr={1} gl={{ alpha: true, preserveDrawingBuffer: true }} camera={{ fov: 22, position: [0, 1.15, 10] }} onCreated={({ camera }) => camera.lookAt(0, 1.3, 0)}>
    <hemisphereLight args={["#ffffff", "#f3d9ef", 1.4]} />
    <directionalLight position={[-3, 6, 6]} intensity={2.1} />
    <directionalLight position={[5, 3, -4]} intensity={2.4} color="#c9b8ff" />
    {FIVE.map(([id, x, y, z, turn]) => <Suspense key={id} fallback={null}><group position={[x, y, z]} rotation-y={turn}><FiniModel tokenId={id} mood="happy" clip="fin_neutral_idle2" compact /></group></Suspense>)}
  </Canvas>,
);
