// Temporary: the picture for the Race button, with nothing behind it.
import { Suspense, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import { newRace } from "../src/game/rally/race";
import { Kart } from "../src/components/rally/Kart";
const CARS = [
  { id: 1214, at: [-0.2, -0.95, 1.5], turn: [-0.2, -0.5, 0.16], s: 0.98 },
  { id: 1077, at: [1.35, 0.25, -1.1], turn: [0.1, -0.62, -0.1], s: 0.78 },
  { id: 121, at: [-1.3, 0.72, -1.9], turn: [0.08, -0.3, 0.12], s: 0.78 },
] as const;
function All() {
  const race = useMemo(() => { const r = newRace(); r.cars.forEach((c) => { c.lane = 0; c.distance = 0; }); return r; }, []);
  return <>{CARS.map((c, i) => <group key={c.id} position={c.at as any} rotation={c.turn as any} scale={c.s}><Suspense fallback={null}><Kart race={race} index={i} id={c.id} chase preview /></Suspense></group>)}</>;
}
createRoot(document.getElementById("r")!).render(
  <Canvas dpr={1} camera={{ position: [0, 0.75, 5.6], fov: 44 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}>
    <hemisphereLight args={["#fff9f2", "#ffd4bb", 1.9]} /><directionalLight position={[-3, 6, 5]} intensity={2.1} /><directionalLight position={[4, 3, -4]} intensity={2.4} /><All />
  </Canvas>);
