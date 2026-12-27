/** Far too hot: the air wobbles over the grass, a parasol makes the only shade there is, and a cool box has one ice lolly in it. */
import { type MutableRefObject, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, type Group, type Mesh, MeshLambertMaterial, ShaderMaterial, SRGBColorSpace } from "three";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import { FLAT, NOISE, rgb, type Time, useDrawn } from "./kit";
import { Sunny } from "./Sunny";

const TINT: Record<DayPhase, { shade: string; haze: string; low: string }> = {
  day: { shade: "#fff2c6", haze: "#fff3cf", low: "#ffd98c" },
  dusk: { shade: "#ffd3a6", haze: "#ffe0b0", low: "#ff9f6e" },
  night: { shade: "#c9b6dc", haze: "#c7a9cf", low: "#8c6fae" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const heatShade = (phase: DayPart) => tint(phase).shade;

/** Hot air rising off the ground: ribbons of light that wriggle upwards and never settle. */
function Shimmer({ time, phase }: { time: Time; phase: DayPart }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(t.haze) }, uLow: { value: rgb(t.low) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uC, uLow; ${NOISE}
      void main(){
        float y = vUv.y, x = vUv.x * 30.;
        float bend = (noise(vec2(x * .7, y * 9. - uTime * 1.1)) - .5) * .13 + sin(x * 2.3 + y * 34. - uTime * 3.2) * .012;
        float r = sin((y + bend) * 62. - uTime * .7) * .5 + .5;
        float ribbon = smoothstep(.6, 1., r) * (.35 + .65 * noise(vec2(x * .55 + uTime * .12, y * 5.)));
        float bank = smoothstep(0., .1, y) * pow(1. - y, 1.6);
        gl_FragColor = vec4(mix(uLow, uC, clamp(y * 2.2 + ribbon, 0., 1.)), bank * (.34 + ribbon * .55));
      }`,
  }), [phase, time]);
  return (
    <>
      <mesh position={[0, 2, -11.5]} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[46, 4.6]} /></mesh>
      <mesh position={[3, 0.85, -4.6]} material={m} raycast={() => null} renderOrder={2}><planeGeometry args={[34, 1.9]} /></mesh>
    </>
  );
}

const PANELS = 10;
/** Its cloth: ten panels, dipping between the ribs, with a scalloped edge that stirs in what breeze there is. */
function canopy() {
  const round = PANELS * 8, up = 9, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= round; i++) {
    const a = (i / round) * Math.PI * 2, r = j / up, sag = Math.abs(Math.sin((i / 8) * Math.PI));
    const wide = r * (1 - sag * 0.05 * r), drop = 0.42 * (1 - r ** 1.9) - sag * 0.045 * r;
    pos.push(Math.cos(a) * wide, drop + (j === up ? -0.1 - sag * 0.045 : 0), Math.sin(a) * wide);
    uv.push(i / round, r);
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < round; i++) { const a = j * (round + 1) + i, b = a + round + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
function stripes() {
  const c = document.createElement("canvas"), g = (c.width = 640, c.height = 32, c.getContext("2d")!);
  for (let i = 0; i < PANELS; i++) { g.fillStyle = i % 2 ? "#fff8ec" : "#ff8f9f"; g.fillRect((i * 640) / PANELS, 0, 64, 32); }
  g.fillStyle = "rgba(255,255,255,.5)";
  g.fillRect(0, 27, 640, 2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
/** Stuck in the grass behind it, leaning over to keep the sun off, whatever it has on its head. */
export function Parasol({ high, time }: { high: MutableRefObject<number>; time: Time }) {
  const all = useRef<Group>(null), top = useRef<Group>(null), pole = useRef<Mesh>(null), shape = useDrawn(canopy, []), paint = useDrawn(stripes, []);
  const cloth = useDrawn(() => new MeshLambertMaterial({ map: paint, emissiveMap: paint, emissive: "#ffffff", emissiveIntensity: 0.42, side: DoubleSide }), [paint]);
  useFrame(() => {
    const t = time.value;
    top.current!.position.y = high.current;
    pole.current!.scale.y = high.current + 0.5;
    pole.current!.position.y = (high.current + 0.5) / 2;
    top.current!.rotation.set(0.13 + Math.sin(t * 0.8) * 0.012, 0, -0.1 + Math.sin(t * 0.6) * 0.015);
    all.current!.rotation.z = -0.07;
  });
  return (
    <>
      <group ref={all} position={[-0.72, 0, -0.62]}>
        <mesh ref={pole} raycast={() => null}><cylinderGeometry args={[0.026, 0.03, 1, 12]} /><meshLambertMaterial color="#fff4e2" emissive="#8a7a68" /></mesh>
        <group ref={top}>
          <mesh geometry={shape} material={cloth} scale={[1.62, 1.25, 1.3]} position={[0.52, 0, 0.18]} castShadow raycast={() => null} />
          <mesh position={[0.52, 0.57, 0.18]} raycast={() => null}><sphereGeometry args={[0.055, 16, 12]} /><meshLambertMaterial color="#ffd257" emissive="#8a6a20" /></mesh>
        </group>
      </group>
      <Shade />
    </>
  );
}
/** The cool blue pool of shade under it. */
function Shade() {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: FLAT,
    fragmentShader: "varying vec2 vUv; void main(){ float r = length(vUv - .5) * 2.; gl_FragColor = vec4(.13, .3, .34, smoothstep(1., .72, r) * .42); }",
  }), []);
  return <mesh position={[0.08, 0.009, 0.05]} rotation-x={-Math.PI / 2} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[3.1, 1.9]} /></mesh>;
}

/** Its lid is up while `open` is 1. */
export function CoolBox({ at, open, onPress }: { at: [number, number, number]; open: MutableRefObject<number>; onPress?: () => void }) {
  const lid = useRef<Group>(null), all = useRef<Group>(null), st = useRef({ up: 0, v: 0 }).current;
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    st.v += ((open.current - st.up) * 130 - st.v * 13) * d;
    st.up += st.v * d;
    lid.current!.rotation.x = -Math.max(-0.05, st.up) * 1.25;
    all.current!.scale.set(1 - st.v * 0.012, 1 + st.v * 0.018, 1);
  });
  return (
    <group ref={all} position={at} rotation-y={-0.38} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <mesh position-y={0.15} castShadow><boxGeometry args={[0.46, 0.3, 0.32]} /><meshLambertMaterial color="#59c3df" emissive="#1f5f74" /></mesh>
      <mesh position={[0, 0.17, 0.163]}><planeGeometry args={[0.46, 0.07]} /><meshLambertMaterial color="#ffffff" emissive="#8a9aa4" /></mesh>
      <mesh position-y={0.303} rotation-x={-Math.PI / 2}><planeGeometry args={[0.4, 0.26]} /><meshBasicMaterial color="#dff6ff" toneMapped={false} /></mesh>
      <group ref={lid} position={[0, 0.305, -0.16]}>
        <mesh position={[0, 0.04, 0.16]} castShadow><boxGeometry args={[0.5, 0.08, 0.36]} /><meshLambertMaterial color="#ffffff" emissive="#9aa8b4" /></mesh>
        <mesh position={[0, 0.095, 0.16]} rotation-y={Math.PI / 2}><torusGeometry args={[0.075, 0.014, 8, 20, Math.PI]} /><meshLambertMaterial color="#ff8f9f" emissive="#8a3a48" /></mesh>
      </group>
      {onPress && <mesh visible={false} position-y={0.25}><boxGeometry args={[0.7, 0.7, 0.6]} /></mesh>}
    </group>
  );
}

export function Hot({ phase, time, calm = false }: { phase: DayPart; time: Time; calm?: boolean }) {
  return (
    <>
      <Sunny phase={phase} time={time} calm={calm} />
      {!calm && <Shimmer time={time} phase={phase} />}
    </>
  );
}
