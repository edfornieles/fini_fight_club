/** A small old ground at the edge of the meadow: three wooden steps to stand on, a painted fence, and floodlights for the evenings. What
 *  is marked out in front of it depends on the sport: Field.tsx. You are on the pitch, looking at it. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type InstancedMesh, MeshStandardMaterial, Object3D, ShaderMaterial, SphereGeometry } from "three";
import { createRng } from "../../../game/rng";
import type { Gust } from "../PaintedMeadow";
import { FLAT, NOISE, type Time, useDrawn } from "../weather/kit";
import { COLOURS, type Colours } from "./days";
import { Field } from "./Field";
import type { Sport } from "./sports";
import type { Look } from "./teams";

const paint = (c: string, glow = 0.05, rough = 0.85) => new MeshStandardMaterial({ color: c, roughness: rough, emissive: c, emissiveIntensity: glow });
const o = new Object3D(), WIDE = 11;

/** Which of the three colours each board is, over and over: mostly the home shirt, or its stripes, hoops or halves. */
const FENCE: Record<Look, string> = { plain: "aaab", stripes: "ab", hoops: "ab", halves: "aaabbb" };

/** `lights` is how brightly the floodlights burn, 0 to 1. */
export function Stand({ colours = COLOURS, look = "plain", sport = "soccer", lights = 0, dark = false, gust, time }: { colours?: Colours; look?: Look; sport?: Sport; lights?: number; dark?: boolean; gust?: Gust; time?: Time }) {
  const wood = useDrawn(() => paint("#c79a6b"), []), under = useDrawn(() => paint("#96704e"), []), white = useDrawn(() => paint("#fffaf0", 0.1), []), post = useDrawn(() => paint("#8aa0a8"), []);
  const a = useDrawn(() => paint(colours[0], 0.08), [colours[0]]), b = useDrawn(() => paint(colours[1], 0.08), [colours[1]]);
  const own = useRef({ value: 0 }).current, clock = time ?? own, n = Math.round(WIDE / 0.31), way = FENCE[look];
  const set = useMemo(() => { const rng = createRng(12); return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 0.31, h: 0.5 + rng.next() * 0.035, r: (rng.next() - 0.5) * 0.02, is: way[i % way.length] })); }, [n, way]);
  const place = (mesh: InstancedMesh | null, is: string) => {
    if (!mesh) return;
    set.filter((p) => p.is === is).forEach((p, i) => { o.position.set(p.x, p.h / 2, 0); o.rotation.set(0, 0, p.r); o.scale.set(0.29, p.h, 0.05); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const bulb = useDrawn(() => paint("#fffbe8", 0.1 + lights * 1.4, 0.4), [lights]), globe = useDrawn(() => new SphereGeometry(0.085, 14, 10), []);
  const halo = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uOn: { value: lights * (dark ? 1 : 0.35) }, uTime: clock }, vertexShader: FLAT,
    fragmentShader: "varying vec2 vUv; uniform float uOn, uTime; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(1., .95, .8, (pow(max(0., 1. - d), 2.6) * .8 + pow(max(0., 1. - d * 2.6), 2.) * .5) * uOn * (.96 + .04 * sin(uTime * 3.))); }",
  }), [lights, dark, clock]);
  const beam = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uOn: { value: dark ? lights : 0 }, uTime: clock }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uOn, uTime; ${NOISE}
      void main(){ float down = 1. - vUv.y, w = .06 + down * .42, x = abs(vUv.x - .5); float a = smoothstep(w, w * .2, x) * pow(vUv.y, 1.3) * (.75 + .5 * noise(vec2(vUv.x * 6. + uTime * .07, vUv.y * 3. - uTime * .05))); gl_FragColor = vec4(1., .96, .84, a * .2 * uOn); }`,
  }), [lights, dark, clock]);
  useFrame(({ clock: c }) => { own.value = c.elapsedTime; });
  return (
    <>
      <Field sport={sport} colours={colours} dark={dark} gust={gust} />
      {[0, 1, 2].map((i) => {
        const y = 0.3 + i * 0.34, z = -2.3 - i * 0.56;
        return (
          <group key={i}>
            <mesh position={[0, y - 0.035, z]} material={wood} receiveShadow raycast={() => null}><boxGeometry args={[WIDE, 0.07, 0.62]} /></mesh>
            <mesh position={[0, y / 2 - 0.05, z + 0.25]} material={under} raycast={() => null}><boxGeometry args={[WIDE, y - 0.05, 0.05]} /></mesh>
          </group>
        );
      })}
      {sport !== "hockey" && ( // the rink has boards of its own
        <group position={[0, 0, -1.78]}>
          {(["a", "b"] as const).map((is) => { const many = set.filter((p) => p.is === is).length; return <instancedMesh key={`${is}${look}`} ref={(x) => place(x, is)} args={[undefined, undefined, many]} material={is === "a" ? a : b} castShadow raycast={() => null}><boxGeometry /></instancedMesh>; })}
          <mesh position={[0, 0.55, 0]} rotation-z={Math.PI / 2} material={white} castShadow raycast={() => null}><capsuleGeometry args={[0.045, WIDE, 6, 12]} /></mesh>
        </group>
      )}
      {[-2.55, 3.7].map((x) => (
        <group key={x} position={[x, 0, -4.35]}>
          <mesh position-y={2.15} material={post} raycast={() => null}><cylinderGeometry args={[0.05, 0.085, 4.3, 10]} /></mesh>
          <group position-y={4.45} rotation-x={0.18}>
            <mesh material={post} raycast={() => null}><boxGeometry args={[0.92, 0.6, 0.07]} /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[((i % 3) - 1) * 0.28, i < 3 ? 0.14 : -0.14, 0.05]} geometry={globe} material={bulb} raycast={() => null} />)}
            <mesh position-z={0.15} material={halo} raycast={() => null} renderOrder={4}><planeGeometry args={[3.4, 3.4]} /></mesh>
          </group>
          <mesh position={[x < 0 ? 0.85 : -0.85, 2.2, 0.3]} rotation-z={x < 0 ? 0.36 : -0.36} material={beam} raycast={() => null} renderOrder={4}><planeGeometry args={[4.2, 5]} /></mesh>
        </group>
      ))}
    </>
  );
}
