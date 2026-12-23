import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { courses, wrap, length } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";
import { createRng } from "../../game/rng";

function halo() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!,
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [offset, opacity] of [
    [0, 1],
    [0.12, 0.97],
    [0.18, 0.5],
    [0.4, 0.16],
    [1, 0],
  ])
    g.addColorStop(offset, "rgba(255,255,255," + opacity + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const dusk = new T.Color("#ffae91"),
  rose = new T.Color("#ffd7cc"),
  pearl = new T.Color("#ffe8d5"),
  amber = new T.Color("#ffbf96"),
  day = new T.Color("#b5ddea"),
  blue = new T.Color("#52639a"),
  sunny = new T.Color("#fff7df"),
  moon = new T.Color("#9adeff");

export function Atmosphere({ race, reduced }: { race: Race; reduced: boolean }) {
  const mist = useRef<T.Fog>(null),
    sun = useRef<T.DirectionalLight>(null),
    sky = useRef<T.HemisphereLight>(null);
  const focus = useMemo(() => new T.Object3D(), []);
  // Static scenery casts once per circuit. Dynamic karts use contact shadows.
  useLayoutEffect(() => {
    const light = sun.current!;
    focus.position.set(-77, 4, -8);
    focus.updateMatrixWorld();
    light.target = focus;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
  }, [focus, race.track]);
  const motes = useRef<T.InstancedMesh>(null);
  const glow = useMemo(halo, []);
  useEffect(() => () => glow.dispose(), [glow]);
  const transform = useMemo(() => new T.Object3D(), []);
  const lights = useMemo(() => {
    const rng = createRng(396);
    return Array.from({ length: 450 }, (_, i) => {
      const s = race.track !== "wood" && i < 300 ? rng.range(0, length) : rng.range(383, 526);
      return {
        ...courses[race.track].road(s, rng.range(4.6, 10) * (i % 2 ? 1 : -1)),
        s,
        phase: rng.range(0, 6.28),
        h: rng.range(0.35, 6),
        size: rng.range(0.27, 1.12),
      };
    });
  }, [race.track]);
  useFrame(({ camera }) => {
    const s = wrap(race.cars[0].distance);
    const dark =
      race.cup === 2
        ? 0.78
        : T.MathUtils.smoothstep(s, 358, 402) *
          (1 - T.MathUtils.smoothstep(s, race.track === "cove" ? 436 : 490, race.track === "cove" ? 462 : 532));
    mist.current!.color.lerpColors(race.cup === 1 ? dusk : race.track === "cove" ? rose : day, blue, dark);
    mist.current!.near = 24 - dark * 17;
    mist.current!.far = 118 - dark * 58;
    sky.current!.intensity = 1.58 - dark * 0.66;
    sky.current!.color.lerpColors(race.cup === 1 ? amber : race.track === "cove" ? pearl : sunny, moon, dark);
    sun.current!.intensity = 2.12 - dark * 0.85;
    sun.current!.color.lerpColors(race.cup === 1 ? amber : race.track === "cove" ? pearl : sunny, moon, dark);
    if (race.track === "star") {
      // Deep space: violet haze far away, cool starlight, a soft pink key light.
      mist.current!.color.set("#120d2e");
      mist.current!.near = 60;
      mist.current!.far = 320;
      sky.current!.intensity = 1.25;
      sky.current!.color.set("#b9a8ff");
      sun.current!.intensity = 1.7;
      sun.current!.color.set("#ffe2f4");
    }
    const mesh = motes.current!,
      t = reduced ? 0 : race.elapsed;
    let n = 0;
    for (const p of lights) {
      if (Math.abs(s - p.s) > 45) continue;
      transform.position.set(
        p.x + Math.sin(t + p.phase) * 0.7,
        p.y + p.h + Math.sin(t * 1.4 + p.phase) * 0.46,
        p.z,
      );
      transform.quaternion.copy(camera.quaternion);
      transform.scale.setScalar(p.size * (0.7 + 0.3 * Math.sin(3 * t + p.phase)));
      transform.updateMatrix();
      mesh.setMatrixAt(n++, transform.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <fog ref={mist} attach="fog" args={["#b5ddea", 24, 118]} />
      <hemisphereLight ref={sky} args={["#fff9ee", "#b799b6", 1.58]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[-178, 113, 58]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-140}
        shadow-camera-right={140}
        shadow-camera-top={140}
        shadow-camera-bottom={-140}
        shadow-camera-far={350}
        shadow-bias={-0.00045}
        shadow-normalBias={0.055}
        shadow-radius={2.1}
        intensity={2.12}
        color="#fff7df"
      />
      <instancedMesh ref={motes} args={[undefined, undefined, lights.length]} frustumCulled={false}>
        <planeGeometry />
        <meshBasicMaterial
          map={glow}
          color="#fff6a0"
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  );
}
