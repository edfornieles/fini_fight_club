/** Your three, lit for a fight. */
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { FiniModel } from "../three/FiniModel";

const SPOTS = [[0, 0, 0.7, 1.14], [-1.55, 0, -0.35, 1], [1.55, 0, -0.35, 1]] as const;

export default function ClubArt({ team }: { team: number[] }) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 26, position: [0, 0.7, 9] }} onCreated={({ camera }) => camera.lookAt(0, 0.98, 0)}>
      <hemisphereLight args={["#a99cff", "#2a1d3f", 0.75]} />
      <directionalLight castShadow position={[2.5, 5, 6]} intensity={1.9} color="#fff0dc" shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-6, 2.5, -3]} intensity={4} color="#58b9ef" />
      <directionalLight position={[6, 2.5, -3]} intensity={4} color="#ff725a" />
      {team.slice(0, 3).map((id, i) => {
        const [x, y, z, s] = SPOTS[i];
        return (
          <ArenaErrorBoundary key={id} fallback={null} resetKey={id}>
            <Suspense fallback={null}>
              <group position={[x, y, z]} rotation-y={-x * 0.16} scale={s}><FiniModel tokenId={id} clip="fin_battle_C1" mood="neutral" timeScale={0.8} compact /></group>
            </Suspense>
          </ArenaErrorBoundary>
        );
      })}
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 20]} /><shadowMaterial color="#07040d" opacity={0.55} /></mesh>
    </Canvas>
  );
}
