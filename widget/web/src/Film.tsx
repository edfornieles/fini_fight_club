/** The home scene with its clock worked by hand, so scripts/film.mjs can take every frame of it, however slow the computer.
 *  `?film=1&fini=1077&sky=rain&mood=happy&phase=day&panel=&pose=&guest=1068&out=pond,duck&gift=cake`
 *  or `?film=1&fini=1077&move=fin_dance` for one move on a plain ground. Never reached in the app. */
import { useEffect, useRef } from "react";
import { advance, Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import type { DayPhase } from "../../../src/lib/daylight";
import { Actor, type ActorApi } from "./Actor";
import { Camera } from "./camera";
import { HomeScene, type Panel } from "./HomeScene";
import { move } from "./models";
import type { Mood } from "./native";
import type { Pose } from "./props";
import type { FindId } from "./trips";

const NONE: string[] = [];

declare global { interface Window { __ready?: () => boolean; __to?: (seconds: number, draw: boolean) => void; __long?: number; __shot?: (type?: string, quality?: number) => string } }

export function Film() {
  const p = new URLSearchParams(location.search), actor = useRef<ActorApi | null>(null), other = useRef<ActorApi | null>(null), only = p.get("move"), fini = Number(p.get("fini") ?? 1077), mood = (p.get("mood") ?? "happy") as Mood;
  useEffect(() => { if (only) void move(only).then((c) => { window.__long = c.duration; }); }, [only]);
  return (
    <Canvas flat shadows="soft" dpr={1} frameloop="never" gl={{ preserveDrawingBuffer: true, antialias: true }} style={{ position: "fixed", inset: 0 }} camera={{ position: [0, 1.5, 6.6], fov: 40 }}
      onCreated={({ gl }) => {
        window.__ready = () => !!actor.current?.paw("R", new Vector3());
        // A frame nobody will look at still has to happen, but needn't be drawn: that is nearly all of the time it takes.
        const draw = gl.render.bind(gl);
        let drawing = true;
        gl.render = (scene, camera) => { if (drawing) draw(scene, camera); else scene.updateMatrixWorld(); };
        window.__to = (s, d) => { drawing = d; advance(s); };
        window.__shot = (type = "image/jpeg", quality = 0.9) => gl.domElement.toDataURL(type, quality);
      }}>
      {only ? (
        <>
          <color attach="background" args={["#e9eef5"]} />
          <Camera at={[0, 1.7, 7]} look={[0, 1.15, 0]} across={3.7} sway={0} snap />
          <hemisphereLight args={["#eef6ff", "#f7e1d4", 1.3]} />
          <directionalLight position={[-3, 6.5, 6]} intensity={1.95} color="#fff6e8" />
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[1.25, 48]} /><meshBasicMaterial color="#cfd8e6" toneMapped={false} /></mesh>
          <Actor ref={actor} fini={fini} mood={mood} stance={only} />
        </>
      ) : <HomeScene fini={fini} mood={mood} source="weather" sky={p.get("sky") ?? "rain"} series={[]} panel={(p.get("panel") ?? "") as Panel} phase={(p.get("phase") ?? "day") as DayPhase} lift={0}
        actor={actor} onStroke={() => {}} onFeed={() => true} guest={Number(p.get("guest") ?? 0)} guestMood="happy" guestActor={other} onPoke={() => {}} ball="star" onBall={() => {}} out={(p.get("out")?.split(",") ?? NONE) as FindId[]} gift={(p.get("gift") ?? null) as FindId | null} pose={(p.get("pose") ?? undefined) as Pose | undefined} />}
    </Canvas>
  );
}
