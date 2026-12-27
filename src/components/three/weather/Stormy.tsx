/** A storm, watched from somewhere dry: bruised cloud, rain driven sideways, lightning a long way off, and a den made of blankets with a lamp in it.
 *  Lightning is one slow swell of light that dies away. It never flickers: that can hurt people. */
import { forwardRef, type MutableRefObject, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, type Group, type Mesh, MeshLambertMaterial, ShaderMaterial, SRGBColorSpace, Vector4 } from "three";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import { FLAT, NOISE, rgb, type Time, useDrawn } from "./kit";
import { Rain, type Shelter } from "./Rain";

const TINT: Record<DayPhase, { shade: string; high: string; low: string; mist: string; bolt: string }> = {
  day: { shade: "#7f95b4", high: "#46557a", low: "#a9bccb", mist: "#a9bcc9", bolt: "#f1edff" },
  dusk: { shade: "#8a84b4", high: "#4a4272", low: "#cf9fa8", mist: "#b6a3bb", bolt: "#ffeef2" },
  night: { shade: "#7485b4", high: "#121b42", low: "#3a4c86", mist: "#5c71aa", bolt: "#dfe4ff" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const stormShade = (phase: DayPart) => tint(phase).shade;

/** Sends lightning down, far behind the trees. `near` is 0 to 1. */
export type BoltApi = (near: number) => void;
const Lightning = forwardRef<BoltApi, { time: Time; phase: DayPart; calm: boolean }>(function Lightning({ time, phase, calm }, api) {
  const at = useMemo(() => new Vector4(-99, 0, 0, 0), []); // when, where across, its shape, how near
  useImperativeHandle(api, () => (near) => { at.set(time.value, -4 + Math.random() * 7, Math.random() * 90, near); }, [at, time]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uAt: { value: at }, uC: { value: rgb(tint(phase).bolt) }, uBolt: { value: calm ? 0 : 1 } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vP; uniform float uTime, uBolt; uniform vec4 uAt; uniform vec3 uC; ${NOISE}
      // How far this point is from a crooked line running down the sky.
      float crook(float y, float s){ return (noise(vec2(y * .5, s)) - .5) * 4.6 + (noise(vec2(y * 1.7, s + 9.)) - .5) * 1.5 + (noise(vec2(y * 5., s + 4.)) - .5) * .42; }
      void main(){
        float t = uTime - uAt.x; if (t < 0. || t > 2.4) discard;
        float swell = smoothstep(0., .14, t) * exp(-t * 1.9);
        float y = vP.y, x = vP.x - uAt.y, near = .5 + .5 * uAt.w;
        float line = abs(x - crook(y, uAt.z) + crook(8., uAt.z)), wide = .05 + .05 * uAt.w, reach = 1. - smoothstep(0., .1, -t);
        float bolt = smoothstep(wide * 2.4, wide * .4, line) + .4 * exp(-line * 2.6);
        for (int i = 0; i < 2; i++) { // side branches, thinner and shorter
          float k = float(i), from = 3.5 - k * 4., len = 4.2, b = clamp((from - y) / len, 0., 1.);
          float bx = crook(from, uAt.z) - crook(8., uAt.z) + (k < .5 ? 1. : -1.) * b * 3.2 + (noise(vec2(y * 2.4, uAt.z + k * 31.)) - .5) * 1.;
          float d = abs(x - bx); bolt += step(y, from) * step(from - len, y) * (1. - b) * (smoothstep(wide * 1.5, wide * .2, d) * .8 + .2 * exp(-d * 4.));
        }
        float glow = exp(-length(vec2(x * .12, (y - 5.) * .1)) * 1.7) * (.5 + .5 * fbm(vP * .16 + 3.));
        gl_FragColor = vec4(uC, clamp(bolt * uBolt * exp(-t * 2.6) * smoothstep(0., .05, t) * reach * near + glow * swell * .62 * near, 0., 1.));
      }`,
  }), [phase, time, at, calm]);
  return <mesh position={[0, 11, -29]} material={m} raycast={() => null}><planeGeometry args={[70, 20]} /></mesh>;
});

/** Patches: whatever blankets there were. */
function patchwork() {
  const c = document.createElement("canvas"), g = (c.width = c.height = 512, c.getContext("2d")!), N = 5, S = 512 / N, inks = ["#ff9db0", "#ffd98a", "#8fcbe8", "#b9a3ec", "#a6dcae"];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x * S, Y = y * S, kind = (x * 2 + y * 3) % 4;
    g.fillStyle = inks[(x + y * 2) % 5];
    g.fillRect(X, Y, S + 1, S + 1);
    g.fillStyle = g.strokeStyle = "rgba(255,255,255,.6)";
    if (kind === 0) for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(X + 20 + (i % 3) * 31, Y + 20 + Math.floor(i / 3) * 31, 6, 0, 7); g.fill(); }
    if (kind === 1) for (let i = 0; i < 4; i++) g.fillRect(X + 8 + i * 25, Y, 9, S);
    if (kind === 2) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(X + S / 2 + Math.cos(i * 1.257) * 15, Y + S / 2 + Math.sin(i * 1.257) * 15, 12, 9, i * 1.257, 0, 7); g.fill(); }
    g.lineWidth = 3; g.setLineDash([9, 8]); g.strokeRect(X + 7, Y + 7, S - 14, S - 14); g.setLineDash([]);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const ACROSS = 28, DEEP = 7;
/** The shape of the opening: across from -1 to 1, up from 0 to 1. A blanket sags, so it is rounder than a tent. */
const arch = (s: number) => (1 - s ** 1.75) * (1 - 0.08 * Math.sin(s * Math.PI));
/** A blanket over a stick, pegged down on both sides and open at the front. It breathes and flaps with the wind. */
export function Den({ high, half, gust, time }: { /** Where the ridge is, and how wide it stands. */ high: MutableRefObject<number>; half: number; gust: { value: number }; time: Time }) {
  const paint = useDrawn(patchwork, []), all = useRef<Group>(null), stick = useRef<Mesh>(null);
  const cloth = useDrawn(() => new MeshLambertMaterial({ map: paint, emissiveMap: paint, emissive: "#ffffff", emissiveIntensity: 0.3, side: DoubleSide }), [paint]);
  const g = useDrawn(() => {
    const b = new BufferGeometry(), uv: number[] = [], ix: number[] = [];
    // One row more than its depth: the front edge is folded over and hangs down.
    for (let j = 0; j <= DEEP + 1; j++) for (let i = 0; i <= ACROSS; i++) uv.push((i / ACROSS) * 3.4, j > DEEP ? 0.62 : (j / DEEP) * 0.8);
    for (let j = 0; j <= DEEP; j++) for (let i = 0; i < ACROSS; i++) { const a = j * (ACROSS + 1) + i, c = a + ACROSS + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
    b.setAttribute("position", new BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
    b.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    b.setIndex(ix);
    return b;
  }, []);
  useFrame(() => {
    const t = time.value, p = g.attributes.position as BufferAttribute, H = high.current, w = gust.value;
    for (let j = 0; j <= DEEP + 1; j++) for (let i = 0; i <= ACROSS; i++) {
      const hem = j > DEEP, u = (i / ACROSS) * 2 - 1, s = Math.abs(u), v = Math.min(1, j / DEEP), belly = Math.sin(s * Math.PI);
      const flap = Math.sin(t * (5 + w * 3) + v * 5 + u * 4) * 0.05 * w * belly + Math.sin(t * 1.7 + u * 3) * 0.015 * belly;
      // It hangs from the ridge in a curve, and spreads along the ground at the edge.
      p.setXYZ(i + j * (ACROSS + 1), (u * half + flap + (u < 0 ? 0.07 : 0.03) * w * belly) * (hem ? 0.87 : 1), H * arch(s) + flap * 0.6 + 0.015 - (hem ? (1 - s ** 3) * (0.2 + 0.055 * Math.abs(Math.sin(u * 14)) + Math.sin(t * (4 + w * 2) + u * 9) * 0.03 * w) : 0), -1 + v * 1.5 + Math.sin(u * 9) * 0.025 * v + (hem ? 0.05 : 0));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    stick.current!.scale.y = H + 0.14;
    stick.current!.position.y = (H + 0.14) / 2;
  });
  return (
    <group ref={all}>
      <mesh geometry={g} material={cloth} castShadow raycast={() => null} frustumCulled={false} />
      <mesh position={[0, 0.02, -0.25]} rotation-x={-Math.PI / 2} raycast={() => null}><circleGeometry args={[half * 0.86, 40]} /><meshLambertMaterial color="#f6d9a8" emissive="#7a5a34" /></mesh>
      <mesh ref={stick} position={[0, 1, -1.03]} raycast={() => null}><cylinderGeometry args={[0.03, 0.035, 1, 8]} /><meshLambertMaterial color="#9a6a48" emissive="#3a2416" /></mesh>
      <Inside high={high} half={half} />
    </group>
  );
}
/** Lamplight on the back wall. */
function Inside({ high, half }: { high: MutableRefObject<number>; half: number }) {
  const back = useRef<Mesh>(null);
  const m = useDrawn(() => new ShaderMaterial({
    side: DoubleSide, uniforms: { uIn: { value: rgb("#ffd08a") }, uOut: { value: rgb("#a8626e") } }, vertexShader: FLAT,
    fragmentShader: "varying vec2 vUv; uniform vec3 uIn, uOut; void main(){ float x = abs(vUv.x - .5) * 2.; if (vUv.y > (1. - pow(x, 1.75)) * (1. - .08 * sin(x * 3.1416))) discard; gl_FragColor = vec4(mix(uIn, uOut, smoothstep(.15, 1.05, length((vUv - vec2(.5, .55)) * vec2(1.7, 1.25)))), 1.); }",
  }), []);
  useFrame(() => { back.current!.scale.y = high.current; });
  return <mesh ref={back} position={[0, 0, -0.98]} material={m} raycast={() => null}><planeGeometry args={[half * 2, 1]} onUpdate={(g) => { if (!g.userData.up) { g.translate(0, 0.5, 0); g.userData.up = true; } }} /></mesh>;
}

export const Stormy = forwardRef<BoltApi, { phase: DayPart; time: Time; shelter: Shelter; calm?: boolean; onSky?: () => void }>(function Stormy({ phase, time, shelter, calm = false, onSky }, api) {
  const t = tint(phase);
  return (
    <>
      <Rain phase={phase} shelter={shelter} time={time} calm={calm} wild={t} puddle={{ at: [0.9, 1.15], size: [1.5, 0.6] }} />
      <Lightning ref={api} time={time} phase={phase} calm={calm} />
      {onSky && <mesh position={[0, 12, -24]} visible={false} onPointerDown={(e) => { e.stopPropagation(); onSky(); }}><planeGeometry args={[60, 22]} /></mesh>}
    </>
  );
});
