/** Fog: soft banks of it at every distance, thinning where a lantern is held up, and a shape that turns out to be a bush. */
import { useContext, type MutableRefObject, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, type Group, type InstancedMesh, MeshLambertMaterial, Object3D, ShaderMaterial, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart, isDark } from "../../../lib/dayparts";
import { cards, FLAT, NOISE, rgb, Skyline, type Time, useDrawn } from "./kit";

const TINT: Record<DayPhase, { shade: string; fog: string; deep: string; warm: string }> = {
  day: { shade: "#b9cbd0", fog: "#e9f0f0", deep: "#c3d3da", warm: "#fff0c0" },
  dusk: { shade: "#c0aec6", fog: "#efdcd9", deep: "#c1b0cc", warm: "#ffe0a6" },
  night: { shade: "#7f91c0", fog: "#8296c8", deep: "#445a96", warm: "#ffd68a" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const fogShade = (phase: DayPart) => tint(phase).shade;

/** The lantern's light: where it is, and how strongly it pushes the fog back. */
export type Glow = { at: Vector3; strength: number };

/** One bank of fog. The light in it is worked out from how far off the lantern is. */
function Bank({ time, phase, glow, at, size, thick, seed, low = 0 }: { time: Time; phase: DayPart; glow: Glow; at: [number, number, number]; size: [number, number]; thick: number; seed: number; /** 1 lies along the ground, 0 fills the air. */ low?: number }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uFog: { value: rgb(t.fog) }, uDeep: { value: rgb(t.deep) }, uWarm: { value: rgb(t.warm) }, uGlow: { value: glow.at }, uK: { value: 0 } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime, uK; uniform vec3 uFog, uDeep, uWarm, uGlow; ${NOISE}
      void main(){
        // Slow rolls of it, wider than they are high, folding into each other.
        vec2 p = vec2(vW.x * .34 + uTime * ${(0.05 + seed * 0.013).toFixed(3)} + ${(seed * 9.7).toFixed(1)}, vW.y * .8 - uTime * .018);
        float n = fbm(p + fbm(p * 1.7 + uTime * .03) * .9);
        float body = mix(.45 + .55 * n, smoothstep(.12, .75, n), ${(0.35 + low * 0.65).toFixed(2)});
        float edge = smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x) * ${low ? "smoothstep(0., .2, vUv.y) * pow(1. - vUv.y, 1.1) * 1.5" : "smoothstep(0., .2, vUv.y) * smoothstep(1., .6, vUv.y)"};
        vec3 d = (vW - uGlow) * vec3(1., 1., .55); float r = length(d);
        float lit = exp(-r * r * .75) * uK, thin = 1. - .8 * uK * exp(-r * r * 1.5);
        vec3 c = mix(mix(uDeep, uFog, clamp(.35 + n * .95 + vUv.y * .2, 0., 1.)), uWarm, clamp(lit * .85, 0., 1.));
        gl_FragColor = vec4(c, clamp(body * edge * ${thick.toFixed(2)} * thin, 0., 1.));
      }`,
  }), [phase, time, glow]);
  useFrame(() => { m.uniforms.uK.value = glow.strength; });
  return <mesh position={at} material={m} raycast={() => null} renderOrder={at[2] > 0.3 ? 5 : 2}><planeGeometry args={size} /></mesh>;
}

/** What lies along the ground, thicker further off and nearly gone round your feet. */
function Lying({ time, phase, glow }: { time: Time; phase: DayPart; glow: Glow }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uFog: { value: rgb(t.fog) }, uWarm: { value: rgb(t.warm) }, uGlow: { value: glow.at }, uK: { value: 0 } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vW; uniform float uTime, uK; uniform vec3 uFog, uWarm, uGlow; ${NOISE}
      void main(){
        vec2 p = vW.xz * vec2(.42, .9); float n = fbm(p + vec2(uTime * .09, 0.) + fbm(p * 1.8 - uTime * .04));
        float r = length(vW.xz - uGlow.xz), lit = exp(-r * r * .9) * uK, far = smoothstep(5.2, -4., vW.z);
        gl_FragColor = vec4(mix(uFog, uWarm, lit * .8), clamp((.3 + far * .75) * (.35 + n * .95) + lit * .16, 0., .93));
      }`,
  }), [phase, time, glow]);
  useFrame(() => { m.uniforms.uK.value = glow.strength; });
  return <mesh position={[0, 0.012, -3]} rotation-x={-Math.PI / 2} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[34, 18]} /></mesh>;
}

/** The halo round the lantern, and drops hanging in its light. */
function Halo({ time, phase, glow }: { time: Time; phase: DayPart; glow: Glow }) {
  const all = useRef<Group>(null), t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uC: { value: rgb(t.warm) }, uK: { value: 0 } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uK; uniform vec3 uC; ${NOISE}
      void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
        float g = exp(-r * 7.) * .75 + exp(-r * 2.7) * .34 * (.8 + .4 * noise(vec2(a * 2. + uTime * .2, r * 3. - uTime * .3)));
        gl_FragColor = vec4(uC, g * smoothstep(1., .5, r) * uK * ${isDark(phase) ? "1." : ".36"}); }`,
  }), [phase, time]);
  const g = useDrawn(() => cards(46, 5), []);
  const drops = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uGlow: { value: glow.at }, uC: { value: rgb(t.warm) }, uK: { value: 0 } },
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uGlow; varying vec2 vUv; varying float vA;
      void main(){ float t = uTime * (.1 + seed.w * .12) + seed.x * 9., u = fract(t);
        float a = seed.y * 6.283 + uTime * .12, r = .15 + .75 * sqrt(seed.z);
        vec3 p = uGlow + vec3(cos(a) * r, (u - .5) * .9 + sin(a * 3.) * .1, sin(a) * r * .6);
        vA = sin(u * 3.1416) * exp(-r * 1.6) * (.6 + .4 * sin(uTime * 3. + seed.x * 40.)); vUv = uv; vec4 v = viewMatrix * vec4(p, 1.); v.xy += (uv - .5) * mix(.02, .045, seed.w * seed.w); gl_Position = projectionMatrix * v; }`,
    fragmentShader: "varying vec2 vUv; varying float vA; uniform vec3 uC; uniform float uK; void main(){ gl_FragColor = vec4(uC, smoothstep(1., .1, length(vUv - .5) * 2.) * vA * uK); }",
  }), [phase, time, glow]);
  useFrame(() => { all.current!.position.copy(glow.at); m.uniforms.uK.value = drops.uniforms.uK.value = glow.strength * (0.94 + 0.06 * Math.sin(time.value * 11) * Math.sin(time.value * 7.3)); });
  return (
    <>
      <group ref={all}><mesh material={m} position-z={0.12} raycast={() => null} renderOrder={6}><planeGeometry args={[2.7, 2.7]} /></mesh></group>
      <mesh geometry={g} material={drops} frustumCulled={false} raycast={() => null} renderOrder={6} />
    </>
  );
}

/** Somebody? Two ears, a round head, and quite a lot of leaves. `seen` goes from a dark shape, 0, to a bush, 1. */
export type Somebody = { seen: number; rustle: number };
const o = new Object3D();
export function Bush({ at, state, phase, time, onPress }: { at: [number, number, number]; state: MutableRefObject<Somebody>; phase: DayPart; time: Time; onPress?: () => void }) {
  const all = useRef<Group>(null), leaves = useRef<InstancedMesh>(null), berries = useRef<Group>(null), t = tint(phase);
  const skin = useDrawn(() => new MeshLambertMaterial({ color: "#ffffff" }), []);
  const dark = useMemo(() => new Color(t.shade).multiplyScalar(isDark(phase) ? 0.35 : 0.62), [phase]), bright = useMemo(() => new Color(isDark(phase) ? "#b9c8f0" : "#ffffff"), [phase]);
  useLayoutEffect(() => {
    const rng = createRng(70), mesh = leaves.current!, c = new Color(), greens = ["#5fae4e", "#7cc45c", "#4b9a55", "#9ad46a"];
    for (let i = 0; i < 260; i++) {
      // Body, head and two ears, all of it leaf.
      const k = rng.next(), [cx, cy, cz, r] = k < 0.42 ? [0, 0.3, 0, 0.36] : k < 0.86 ? [0, 0.8, 0.02, 0.36] : k < 0.93 ? [-0.23, 1.2, 0, 0.13] : [0.23, 1.2, 0, 0.13];
      const a = rng.next() * 6.283, b = Math.acos(1 - rng.next() * 1.8), s = Math.sin(b);
      o.position.set(cx + Math.cos(a) * s * r, Math.max(0.04, cy + Math.cos(b) * r), cz + Math.sin(a) * s * r);
      o.lookAt(cx + Math.cos(a) * s * 9, cy + Math.cos(b) * 9 + 3, cz + Math.sin(a) * s * 9);
      o.rotateZ(rng.next() * 6.283);
      o.scale.set(0.085, 0.14, 0.03).multiplyScalar(0.75 + rng.next() * 0.6);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(greens[Math.floor(rng.next() * 4)]).multiplyScalar(0.85 + rng.next() * 0.25));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }, []);
  useFrame((_, dt) => {
    const s = state.current, d = Math.min(dt, 0.05);
    s.rustle *= 1 - Math.min(1, 2.6 * d);
    skin.color.lerpColors(dark, bright, s.seen);
    skin.emissive.set(t.deep).multiplyScalar(0.55 * (1 - s.seen));
    berries.current!.children.forEach((b) => b.scale.setScalar(0.001 + s.seen));
    all.current!.rotation.z = Math.sin(time.value * 1.1) * 0.018 + Math.sin(time.value * 26) * 0.07 * s.rustle;
  });
  return (
    <group ref={all} position={at} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <instancedMesh ref={leaves} args={[undefined, undefined, 260]} material={skin} castShadow frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>
      <mesh position-y={0.55} scale={[0.32, 0.55, 0.3]} material={skin}><sphereGeometry args={[1, 16, 12]} /></mesh>
      <group ref={berries}>{[[-0.13, 0.88, 0.36], [0.13, 0.88, 0.36], [0.02, 0.74, 0.39], [-0.22, 0.4, 0.33], [0.24, 0.33, 0.32]].map(([x, y, z]) => <mesh key={x} position={[x, y, z]}><sphereGeometry args={[0.042, 12, 10]} /><meshLambertMaterial color="#ff5d7e" emissive="#a02848" /></mesh>)}</group>
    </group>
  );
}

export function Foggy({ phase, time, glow, calm = false }: { phase: DayPart; time: Time; glow: Glow; calm?: boolean }) {
  useFrame(({ clock }) => { time.value = clock.elapsedTime * (calm ? 0.5 : 1); }, -1);
  const its = { time, phase, glow }, k = useContext(Skyline) ? 0.36 : 1; // a city still shows through it, faintly
  return (
    <>
      <Bank {...its} at={[0, 8, -28]} size={[110, 34]} thick={1.35 * k} seed={1} />
      <Bank {...its} at={[0, 3.6, -10.8]} size={[46, 11]} thick={1.1 * k} seed={2} />
      <Bank {...its} at={[0, 3.3, -5]} size={[26, 7]} thick={0.72 * k} seed={3} />
      <Bank {...its} at={[0, 2.2, -2.1]} size={[17, 4.6]} thick={0.42} seed={4} />
      <Bank {...its} at={[0, 0.76, -0.75]} size={[13, 1.5]} thick={0.6} seed={5} low={1} />
      <Bank {...its} at={[0, 0.5, 1.05]} size={[9, 1]} thick={0.62} seed={6} low={1} />
      <Bank {...its} at={[0, 0.66, 2.6]} size={[7, 1.3]} thick={0.5} seed={7} />
      <Lying {...its} />
      <Halo {...its} />
    </>
  );
}
