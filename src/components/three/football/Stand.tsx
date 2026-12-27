/** A small old ground at the edge of the meadow: three wooden steps to stand on, a painted fence, a touchline and a corner flag, and
 *  floodlights for the evenings. You are on the pitch, looking at it. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Group, type InstancedMesh, MeshStandardMaterial, Object3D, ShaderMaterial, SphereGeometry } from "three";
import { createRng } from "../../../game/rng";
import type { Gust } from "../PaintedMeadow";
import { FLAT, NOISE, rgb, type Time, useDrawn } from "../weather/kit";
import { COLOURS } from "./days";

const paint = (c: string, glow = 0.05, rough = 0.85) => new MeshStandardMaterial({ color: c, roughness: rough, emissive: c, emissiveIntensity: glow });
const o = new Object3D(), WIDE = 11;

/** `lit` is how brightly the floodlights burn, 0 to 1. */
export function Stand({ colours = COLOURS, lights = 0, dark = false, gust, time }: { colours?: [string, string]; lights?: number; dark?: boolean; gust?: Gust; time?: Time }) {
  const wood = useDrawn(() => paint("#c79a6b"), []), under = useDrawn(() => paint("#96704e"), []), white = useDrawn(() => paint("#fffaf0", 0.1), []), post = useDrawn(() => paint("#8aa0a8"), []), a = useDrawn(() => paint(colours[0], 0.08), [colours[0]]), b = useDrawn(() => paint(colours[1], 0.08), [colours[1]]);
  const planks = useRef<InstancedMesh>(null), others = useRef<InstancedMesh>(null), flag = useRef<Group>(null), own = useRef({ value: 0 }).current, clock = time ?? own;
  const n = Math.round(WIDE / 0.31);
  const set = useMemo(() => { const rng = createRng(12); return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 0.31, h: 0.5 + rng.next() * 0.035, r: (rng.next() - 0.5) * 0.02 })); }, [n]);
  const place = (mesh: InstancedMesh | null, odd: number) => {
    if (!mesh) return;
    set.filter((_, i) => i % 2 === odd).forEach((p, i) => { o.position.set(p.x, p.h / 2, 0); o.rotation.set(0, 0, p.r); o.scale.set(0.29, p.h, 0.05); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const chalk = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uLit: { value: rgb(dark ? "#aab6ea" : "#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform vec3 uLit; ${NOISE}
      void main(){ // the touchline, and a quarter circle round the flag
        vec2 p = vec2((vUv.x - .5) * 12., (vUv.y - .5) * 4.), c = p - vec2(-1.62, .62); float w = .034 + noise(p * 9.) * .016;
        float line = max(smoothstep(w + .012, w, abs(p.y - .62)), max(smoothstep(w + .012, w, abs(c.x)) * step(c.y, 0.), smoothstep(w + .012, w, abs(length(c) - .62)) * step(0., c.x) * step(c.y, 0.)));
        gl_FragColor = vec4(uLit, line * (.62 + .3 * noise(p * 22.)));
      }`,
  }), [dark]);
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
  useFrame(({ clock: c }) => {
    const t = c.elapsedTime, blow = gust?.value ?? 0;
    own.value = t;
    if (flag.current) { flag.current.rotation.y = -0.35 + Math.sin(t * 1.7) * 0.16 - blow * 0.5; flag.current.scale.y = 1 + Math.sin(t * 3.1) * 0.03; }
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, -0.75]} material={chalk} raycast={() => null}><planeGeometry args={[12, 4]} /></mesh>
      {[0, 1, 2].map((i) => {
        const y = 0.3 + i * 0.34, z = -2.3 - i * 0.56;
        return (
          <group key={i}>
            <mesh position={[0, y - 0.035, z]} material={wood} receiveShadow raycast={() => null}><boxGeometry args={[WIDE, 0.07, 0.62]} /></mesh>
            <mesh position={[0, y / 2 - 0.05, z + 0.25]} material={under} raycast={() => null}><boxGeometry args={[WIDE, y - 0.05, 0.05]} /></mesh>
          </group>
        );
      })}
      <group position={[0, 0, -1.78]}>
        <instancedMesh key={`a${n}`} ref={(x) => { (planks as { current: InstancedMesh | null }).current = x; place(x, 0); }} args={[undefined, undefined, Math.ceil(n / 2)]} material={a} castShadow raycast={() => null}><boxGeometry /></instancedMesh>
        <instancedMesh key={`b${n}`} ref={(x) => { (others as { current: InstancedMesh | null }).current = x; place(x, 1); }} args={[undefined, undefined, Math.floor(n / 2)]} material={b} castShadow raycast={() => null}><boxGeometry /></instancedMesh>
        <mesh position={[0, 0.55, 0]} rotation-z={Math.PI / 2} material={white} castShadow raycast={() => null}><capsuleGeometry args={[0.045, WIDE, 6, 12]} /></mesh>
      </group>
      <group position={[-1.62, 0, -1.37]}>
        <mesh position-y={0.5} material={white} castShadow raycast={() => null}><cylinderGeometry args={[0.022, 0.026, 1, 10]} /></mesh>
        <mesh position-y={1.01} material={white} raycast={() => null}><sphereGeometry args={[0.035, 12, 10]} /></mesh>
        <group ref={flag} position-y={0.84}><mesh position={[0.17, 0, 0]} rotation-z={-Math.PI / 2} scale={[1, 1, 0.08]} material={a} castShadow raycast={() => null}><coneGeometry args={[0.13, 0.33, 4]} /></mesh></group>
      </group>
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
