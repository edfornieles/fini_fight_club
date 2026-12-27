/** One Finiboo on nothing, lit for its card. shoot.mjs steps it to a moment in a move and saves the picture. ?id=1207&clip=fin_wave */
import { Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { FiniModel } from "../../src/components/three/FiniModel";

const ask = new URLSearchParams(location.search);

function Hand() {
  const { advance, gl } = useThree();
  useEffect(() => {
    Object.assign(window, { step: (t: number) => advance(t), drawn: () => gl.info.render.triangles });
  }, [advance, gl]);
  return null;
}
createRoot(document.getElementById("root")!).render(
  <Canvas frameloop="never" dpr={1} gl={{ alpha: true, preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 24, position: [0, 1.3, 9.4] }} onCreated={({ camera }) => camera.lookAt(0, 1.15, 0)}>
    <hemisphereLight args={["#ffffff", "#efd9f2", 1.5]} />
    <directionalLight position={[-3, 6, 6]} intensity={2} />
    <directionalLight position={[5, 3, -4]} intensity={2.6} color="#d8ccff" />
    <Suspense fallback={null}>
      <group rotation-y={0.2}><FiniModel tokenId={ask.get("id")!} mood="happy" clip={ask.get("clip")!} compact /></group>
    </Suspense>
    <Hand />
  </Canvas>,
);
