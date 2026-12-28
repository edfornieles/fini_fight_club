/** One landscape with nobody in it, for looking at: ?land=seaside&phase=dusk&view=phone|wide|battle&snow=1. Never reached in the app. */
import { useCallback, useEffect, useState } from "react";
import { advance, Canvas, useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { Landscape } from "../../../src/components/three/landscapes/Landscape";
import type { LandName } from "../../../src/components/three/landscapes/scenes";
import type { DayPart } from "../../../src/lib/dayparts";

const VIEWS: Record<string, [number, number, number, number, number]> = { phone: [1.5, 6.6, 1.0, 36, 0], wide: [1.25, 8, 1.35, 30, 0], battle: [2.35, 11, 1.2, 39, 0] };
function Look({ view, at }: { view: string; at: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera, gl = useThree((s) => s.gl);
  useEffect(() => {
    const [y, z, look, fov] = VIEWS[view] ?? VIEWS.phone;
    camera.position.set(0, y, z);
    camera.fov = fov;
    camera.lookAt(0, look, 0);
    camera.updateProjectionMatrix();
    advance(at * 1000);
    (window as unknown as { __shot: string }).__shot = gl.domElement.toDataURL("image/jpeg", 0.92);
  }, [camera, gl, view, at]);
  return null;
}
export function LandShot() {
  const p = new URLSearchParams(location.search);
  const [ready, setReady] = useState(false), done = useCallback(() => setReady(true), []);
  return (
    <Canvas flat shadows="soft" frameloop="never" dpr={Number(p.get("dpr") ?? 1)} gl={{ preserveDrawingBuffer: true, antialias: true }} style={{ position: "fixed", inset: 0 }}>
      <Landscape name={p.get("land") as LandName} phase={(p.get("phase") ?? "day") as DayPart} snow={p.has("snow")} onReady={done} />
      {ready && <Look view={p.get("view") ?? "phone"} at={Number(p.get("at") ?? 4)} />}
    </Canvas>
  );
}
