/** Draws Finiboos the way the website does, side by side. ?who=a,b&clip=fin_wave&turn=0,60,180 or ?who=a&clip=one,two,three&rows=2 ; window.step(seconds) moves time. */
import { type ReactNode, Suspense, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { FiniModel } from "../../src/components/three/FiniModel";

const ask = new URLSearchParams(location.search), list = (k: string, d: string) => (ask.get(k) ?? d).split(",");
const who = list("who", "1083"), turn = list("turn", "0").map(Number), mood = (ask.get("mood") ?? "happy") as "happy", gap = Number(ask.get("gap") ?? 2.1);
const clips = list("clip", "fin_neutral_idle"), rows = Number(ask.get("rows") ?? 1);
// One Finiboo and many moves: one of it for each move.
const all = who.flatMap((w) => turn.flatMap((t) => (who.length * turn.length === 1 ? clips : clips.slice(0, 1)).map((c) => [w, t, c] as const))), wide = Math.ceil(all.length / rows), near = Number(ask.get("far") ?? 9.4);

function Hand() {
  const { advance, gl } = useThree();
  useEffect(() => { Object.assign(window, { step: (t: number) => advance(t), drawn: () => gl.info.render.triangles }); }, [advance, gl]);
  return null;
}
/** Turns to `at` degrees, and keeps turning if ?spin= gives degrees a second. */
function Turned({ at, children }: { at: number; children: ReactNode }) {
  const g = useRef<Group>(null), spin = Number(ask.get("spin") ?? 0);
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = ((at + spin * clock.elapsedTime) * Math.PI) / 180; });
  return <group ref={g}>{children}</group>;
}
createRoot(document.getElementById("root")!).render(
  <Canvas frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 24, position: [0, 1.5, near] }} onCreated={({ camera }) => camera.lookAt(0, Number(ask.get("y") ?? 1.2), 0)}>
    <color attach="background" args={[`#${ask.get("bg") ?? "bcd3f5"}`]} />
    <hemisphereLight args={["#ffffff", "#efd9f2", 1.5]} />
    <directionalLight position={[-3, 6, 6]} intensity={2} />
    <directionalLight position={[5, 3, -4]} intensity={2.6} color="#d8ccff" />
    {all.map(([w, t, c], i) => (
      <Suspense key={i} fallback={null}>
        <group position={[((i % wide) - (wide - 1) / 2) * gap, -Math.floor(i / wide) * 2.05, 0]}><Turned at={t}><FiniModel tokenId={w} mood={mood} clip={c} compact /></Turned></group>
      </Suspense>
    ))}
    <Hand />
  </Canvas>,
);
