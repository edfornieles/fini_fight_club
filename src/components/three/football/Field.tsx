/** What is marked out in front of the steps: a corner of a football pitch, a gridiron, a basketball court, a ballpark or a rink. Each has
 *  its lines, the thing you aim for, and something small that belongs there. All of it is made here, out of simple shapes and paint. */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, type Group, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, SRGBColorSpace, type Vector3Tuple } from "three";
import type { Gust } from "../PaintedMeadow";
import { FLAT, NOISE, rgb, useDrawn } from "../weather/kit";
import type { Colours } from "./days";
import type { Sport } from "./sports";

const paint = (c: string, glow = 0.05, rough = 0.85) => new MeshStandardMaterial({ color: c, roughness: rough, emissive: c, emissiveIntensity: glow });
type Its = { colours: Colours; dark: boolean; gust?: Gust };
const NONE = () => null;

/** Where things go in, for whoever is throwing or hitting them. */
export const HOOP: Vector3Tuple = [-1.24, 2.02, -0.95], NET: Vector3Tuple = [-1.38, 0.2, -1];

export function Field({ sport, ...its }: Its & { sport: Sport }) {
  return sport === "gridiron" ? <Gridiron {...its} /> : sport === "basketball" ? <Court {...its} /> : sport === "baseball" ? <Ballpark {...its} /> : sport === "hockey" ? <Rink {...its} /> : <Pitch {...its} />;
}

/** Lines chalked on the grass. `lines` is GLSL that sets `line` from `p`, in metres from the middle of the ground. */
function Chalk({ lines, dark, wide = 12, deep = 4, z = -0.75, colour = "#ffffff" }: { lines: string; dark: boolean; wide?: number; deep?: number; z?: number; colour?: string }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uLit: { value: rgb(dark ? "#aab6ea" : colour) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform vec3 uLit; ${NOISE}
      void main(){
        vec2 p = vec2((vUv.x - .5) * ${wide.toFixed(2)}, ${z.toFixed(3)} - (vUv.y - .5) * ${deep.toFixed(2)}); float w = .034 + noise(p * 9.) * .016, line = 0.;
        #define ON(d) smoothstep(w + .012, w, abs(d))
        ${lines}
        gl_FragColor = vec4(uLit, line * (.62 + .3 * noise(p * 22.)));
      }`,
  }), [lines, dark, colour]);
  return <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, z]} material={m} raycast={NONE}><planeGeometry args={[wide, deep]} /></mesh>;
}

function Pitch({ colours, dark, gust }: Its) {
  const white = useDrawn(() => paint("#fffaf0", 0.1), []), a = useDrawn(() => paint(colours[0], 0.08), [colours[0]]), flag = useRef<Group>(null);
  useFrame(({ clock }) => { const t = clock.elapsedTime; flag.current!.rotation.y = -0.35 + Math.sin(t * 1.7) * 0.16 - (gust?.value ?? 0) * 0.5; flag.current!.scale.y = 1 + Math.sin(t * 3.1) * 0.03; });
  return (
    <>
      {/* the touchline, and a quarter circle round the flag */}
      <Chalk dark={dark} lines="vec2 c = p - vec2(-1.62, -1.37); line = max(ON(p.y + 1.37), max(ON(c.x) * step(0., c.y), ON(length(c) - .62) * step(0., c.x) * step(0., c.y)));" />
      <group position={[-1.62, 0, -1.37]}>
        <mesh position-y={0.5} material={white} castShadow raycast={NONE}><cylinderGeometry args={[0.022, 0.026, 1, 10]} /></mesh>
        <mesh position-y={1.01} material={white} raycast={NONE}><sphereGeometry args={[0.035, 12, 10]} /></mesh>
        <group ref={flag} position-y={0.84}><mesh position={[0.17, 0, 0]} rotation-z={-Math.PI / 2} scale={[1, 1, 0.08]} material={a} castShadow raycast={NONE}><coneGeometry args={[0.13, 0.33, 4]} /></mesh></group>
      </group>
    </>
  );
}

const drawn = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d")!); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

function Gridiron({ dark }: Its) {
  const yellow = useDrawn(() => paint("#ffd23c", 0.18, 0.5), []), orange = useDrawn(() => paint("#ff7a2e", 0.16, 0.6), []), pad = useDrawn(() => paint("#4b6fb5", 0.05), []);
  const number = (s: string) => drawn(256, 160, (c) => { c.fillStyle = dark ? "#aab6ea" : "#ffffff"; c.font = "800 158px 'Familjen Grotesk', system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.letterSpacing = "26px"; c.fillText(s, 141, 90); });
  const twenty = useDrawn(() => new MeshBasicMaterial({ map: number("20"), transparent: true, opacity: 0.86, depthWrite: false, fog: false }), [dark]), thirty = useDrawn(() => new MeshBasicMaterial({ map: number("30"), transparent: true, opacity: 0.86, depthWrite: false, fog: false }), [dark]);
  return (
    <>
      {/* the sideline, a line every five yards, and the little ones between */}
      <Chalk dark={dark} deep={5} z={0.55} lines="float x = p.x + .95, five = abs(mod(x + .95, 1.9) - .95), one = abs(mod(x + .19, .38) - .19); line = max(smoothstep(.1, .085, abs(p.y + 1.42)), step(-1.4, p.y) * smoothstep(w + .012, w, five)); line = max(line, smoothstep(.03, .02, one) * max(step(abs(p.y + 1.15), .1), step(abs(p.y - .95), .1)));" />
      {[[-0.95, twenty], [0.95, thirty]].map(([x, m]) => <mesh key={String(x)} rotation-x={-Math.PI / 2} position={[x as number, 0.01, -0.62]} material={m as MeshBasicMaterial} raycast={NONE}><planeGeometry args={[1.12, 0.7]} /></mesh>)}
      {[-2.85, 2.85].map((x) => <mesh key={x} position={[x, 0.17, -1.3]} material={orange} castShadow raycast={NONE}><boxGeometry args={[0.11, 0.34, 0.11]} /></mesh>)}
      <group position={[-1.18, 0, -4.9]}>
        <mesh position={[0, 0.75, 0]} material={pad} raycast={NONE}><cylinderGeometry args={[0.16, 0.16, 1.5, 14]} /></mesh>
        <mesh position={[0, 1.5, 0]} material={yellow} raycast={NONE}><cylinderGeometry args={[0.065, 0.065, 1.9, 12]} /></mesh>
        <mesh position={[0, 2.44, 0]} rotation-z={Math.PI / 2} material={yellow} raycast={NONE}><capsuleGeometry args={[0.055, 1.75, 6, 12]} /></mesh>
        {[-0.875, 0.875].map((x) => <mesh key={x} position={[x, 3.62, 0]} material={yellow} raycast={NONE}><capsuleGeometry args={[0.045, 2.35, 6, 12]} /></mesh>)}
        {[-0.875, 0.875].map((x) => <mesh key={x} position={[x + 0.12, 4.72, 0]} material={orange} raycast={NONE}><boxGeometry args={[0.22, 0.05, 0.01]} /></mesh>)}
      </group>
    </>
  );
}

function Court({ colours, dark }: Its) {
  const floor = useDrawn(() => new MeshStandardMaterial({ roughness: 0.42, map: drawn(2048, 1024, (c) => { // boards of honey-coloured wood, varnished, with a painted key
    const S = 2048 / 12, X = (x: number) => (x + 6) * S, Y = (z: number) => (z + 1.6) * S;
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 1024; y += 26) for (let x = -rnd() * 300; x < 2048;) { const w = 220 + rnd() * 260, k = rnd(); c.fillStyle = `hsl(${31 + k * 5} ${62 + k * 8}% ${66 + rnd() * 7}%)`; c.fillRect(x, y, w, 26); c.fillStyle = "rgba(120,70,30,.16)"; c.fillRect(x, y, w, 1.5); c.fillRect(x, y, 1.5, 26); x += w; }
    const key = () => { c.beginPath(); c.moveTo(X(-2.17), Y(-1.28)); c.lineTo(X(-0.32), Y(-1.28)); c.lineTo(X(-0.32), Y(1.05)); c.lineTo(X(-2.17), Y(1.05)); c.closePath(); };
    c.globalAlpha = 0.86; c.fillStyle = colours[0]; key(); c.fill();
    c.globalAlpha = 1; c.strokeStyle = "#fffaf0"; c.lineWidth = 9;
    key(); c.stroke();
    c.beginPath(); c.arc(X(-1.24), Y(1.05), 0.925 * S, 0, Math.PI); c.stroke();
    c.beginPath(); c.moveTo(X(-6), Y(-1.28)); c.lineTo(X(6), Y(-1.28)); c.stroke();
    c.beginPath(); c.arc(X(-1.24), Y(-0.75), 3.35 * S, -0.06, Math.PI + 0.06); c.stroke(); // three points from out there
    c.beginPath(); c.arc(X(4.6), Y(1.6), 0.95 * S, 0, 7); c.stroke();
  }) }), [colours[0]]);
  const white = useDrawn(() => paint("#fffaf0", 0.12, 0.5), []), post = useDrawn(() => paint("#5b6c8f", 0.05, 0.5), []), rim = useDrawn(() => paint("#ff6a2b", 0.2, 0.4), []), a = useDrawn(() => paint(colours[0], 0.1), [colours[0]]);
  const net = useDrawn(() => new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: false, fog: false, map: drawn(256, 96, (c) => { c.strokeStyle = dark ? "#c8d2fa" : "#ffffff"; c.lineWidth = 5; for (let x = -96; x < 352; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 96, 96); c.moveTo(x, 0); c.lineTo(x - 96, 96); c.stroke(); } }) }), [dark]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 1.4]} material={floor} receiveShadow raycast={NONE}><planeGeometry args={[12, 6]} /></mesh>
      <mesh position={[0, 0.004, -1.6]} material={post} raycast={NONE}><boxGeometry args={[12, 0.02, 0.05]} /></mesh>
      <group position={[HOOP[0], 0, HOOP[2]]} rotation-y={0.3}>
        <mesh position={[0, 1.15, -0.72]} material={post} castShadow raycast={NONE}><cylinderGeometry args={[0.055, 0.07, 2.3, 12]} /></mesh>
        <mesh position={[0, 0.5, -0.72]} material={a} raycast={NONE}><cylinderGeometry args={[0.12, 0.12, 1, 14]} /></mesh>
        <mesh position={[0, 2.26, -0.5]} rotation-x={-1.2} material={post} raycast={NONE}><cylinderGeometry args={[0.035, 0.035, 0.52, 10]} /></mesh>
        <mesh position={[0, 2.32, -0.29]} material={white} castShadow raycast={NONE}><boxGeometry args={[1.02, 0.7, 0.05]} /></mesh>
        <mesh position={[0, 2.32, -0.262]} material={a} raycast={NONE}><boxGeometry args={[0.94, 0.62, 0.006]} /></mesh>
        <mesh position={[0, 2.32, -0.257]} material={white} raycast={NONE}><boxGeometry args={[0.87, 0.55, 0.006]} /></mesh>
        <mesh position={[0, 2.21, -0.252]} material={rim} raycast={NONE}><boxGeometry args={[0.38, 0.28, 0.006]} /></mesh>
        <mesh position={[0, 2.21, -0.247]} material={white} raycast={NONE}><boxGeometry args={[0.32, 0.22, 0.006]} /></mesh>
        <mesh position={[0, HOOP[1], 0]} rotation-x={Math.PI / 2} material={rim} castShadow raycast={NONE}><torusGeometry args={[0.215, 0.018, 8, 28]} /></mesh>
        <mesh position={[0, HOOP[1], -0.235]} material={rim} raycast={NONE}><boxGeometry args={[0.1, 0.05, 0.06]} /></mesh>
        <mesh position={[0, HOOP[1] - 0.16, 0]} material={net} raycast={NONE}><cylinderGeometry args={[0.21, 0.13, 0.32, 20, 1, true]} /></mesh>
      </group>
    </>
  );
}

function Ballpark({ colours, dark }: Its) {
  const clay = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uLit: { value: rgb(dark ? "#93a0dc" : "#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform vec3 uLit; ${NOISE}
      void main(){ // the raked circle round home plate, and the two boxes to stand in
        vec2 p = vec2((vUv.x - .5) * 6., (vUv.y - .5) * -5.); float n = noise(p * 3.) * .12, d = length(p * vec2(.86, 1.)) + n;
        vec3 c = mix(vec3(.80, .52, .34), vec3(.87, .60, .41), noise(p * vec2(2., 14.))); c *= .94 + .1 * noise(p * 26.);
        float w = .028 + noise(p * 9.) * .012; vec2 b = vec2(abs(abs(p.x) - .78) - .36, abs(p.y) - .62); float box = smoothstep(w + .01, w, abs(max(b.x, b.y)));
        c = mix(c, vec3(1., .985, .95), box * (.7 + .3 * noise(p * 20.)));
        gl_FragColor = vec4(c * uLit, smoothstep(2.06, 1.98, d));
      }`,
  }), [dark]);
  const plate = useDrawn(() => paint("#fffdf6", 0.16, 0.6), []), yellow = useDrawn(() => paint("#ffd23c", 0.18, 0.5), []), a = useDrawn(() => paint(colours[0], 0.08), [colours[0]]), bat = useDrawn(() => paint("#d9a466", 0.05, 0.45), []);
  return (
    <>
      {/* one line to first, one to third */}
      <Chalk dark={dark} deep={6} z={1.4} lines="line = ON((abs(p.x) - p.y - .1) * .707) * step(.95, abs(p.x));" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0.05]} material={clay} raycast={NONE}><planeGeometry args={[6, 5]} /></mesh>
      <group position={[0, 0.014, 0.44]}>
        <mesh material={plate} receiveShadow raycast={NONE}><boxGeometry args={[0.44, 0.02, 0.22]} /></mesh>
        <mesh position-z={-0.11} rotation-y={Math.PI / 4} material={plate} receiveShadow raycast={NONE}><boxGeometry args={[0.311, 0.0199, 0.311]} /></mesh>
      </group>
      {/* on deck: bats in a rack against the fence, and a tall yellow foul pole */}
      <group position={[-1.75, 0, -1.55]}>
        <mesh position-y={0.42} material={a} castShadow raycast={NONE}><boxGeometry args={[0.72, 0.07, 0.12]} /></mesh>
        {[-0.33, 0.33].map((x) => <mesh key={x} position={[x, 0.22, 0]} material={a} raycast={NONE}><boxGeometry args={[0.06, 0.44, 0.1]} /></mesh>)}
        {[-0.2, 0, 0.2].map((x, i) => <group key={x} position={[x, 0.03, 0.12]} rotation={[-0.16, 0, (i - 1) * 0.05]}><Bat material={bat} /></group>)}
      </group>
      <mesh position={[-2.05, 2.4, -4.7]} material={yellow} raycast={NONE}><cylinderGeometry args={[0.05, 0.05, 4.8, 10]} /></mesh>
    </>
  );
}
const Bat = ({ material }: { material: MeshStandardMaterial }) => (
  <>
    <mesh position-y={0.56} material={material} castShadow raycast={NONE}><capsuleGeometry args={[0.052, 0.34, 6, 14]} /></mesh>
    <mesh position-y={0.2} material={material} castShadow raycast={NONE}><cylinderGeometry args={[0.05, 0.024, 0.4, 12]} /></mesh>
    <mesh position-y={0.0} material={material} raycast={NONE}><sphereGeometry args={[0.036, 10, 8]} /></mesh>
  </>
);

function Rink({ colours, dark }: Its) {
  const ice = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uLit: { value: rgb(dark ? "#8e9fe6" : "#ffffff") }, uA: { value: rgb(colours[0]) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform vec3 uLit, uA; ${NOISE}
      float scratch(vec2 p, float a, float k){ vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; q.y += sin(q.x * .8 + k) * .22; float r = floor(q.y * 5.), x = q.x + noise(vec2(r, k)) * 9.; return smoothstep(.035, .0, abs(fract(q.y * 5.) - .5)) * step(.55, noise(vec2(floor(x * .7), r + k))); }
      void main(){
        vec2 p = vec2((vUv.x - .5) * 14., -1.6 + (1. - vUv.y) * 6.2); float deep = noise(p * .55) * .6 + noise(p * 1.7) * .4;
        vec3 c = mix(vec3(.78, .90, .97), vec3(.91, .97, 1.), deep), red = vec3(.88, .22, .28), blue = vec3(.2, .42, .82);
        float sheen = smoothstep(.55, 1., noise(vec2(p.x * .5 + p.y * .9, p.y * .3))); c += sheen * .06;
        vec2 f = p - vec2(1.5, 1.15); float d = length(f), w = .035; // the face-off circle, its spot, the blue line, and the goal line
        c = mix(c, red, .78 * smoothstep(w + .012, w, abs(d - 1.35))); c = mix(c, red, .85 * smoothstep(.13, .115, d));
        c = mix(c, blue, .7 * smoothstep(.13, .115, abs(p.x - 3.7))); c = mix(c, red, .75 * smoothstep(w + .012, w, abs(p.x + 1.75)));
        vec2 g = (p - vec2(-1.75, -.62)) * vec2(1., .86); c = mix(c, mix(vec3(.55, .78, .98), c, .35), step(0., g.x) * smoothstep(.95, .93, length(g))); // the crease
        c = mix(c, vec3(1.), .5 * max(scratch(p, .3, 1.), max(scratch(p, -.5, 4.), scratch(p, 1.2, 9.))));
        gl_FragColor = vec4(c * uLit, 1.);
      }`,
  }), [dark, colours[0]]);
  const board = useDrawn(() => paint("#fbfcff", 0.12, 0.5), []), kick = useDrawn(() => paint("#ffd23c", 0.12, 0.6), []), a = useDrawn(() => paint(colours[0], 0.1, 0.6), [colours[0]]), b = useDrawn(() => paint(colours[1], 0.1, 0.6), [colours[1]]), red = useDrawn(() => paint("#e23b44", 0.16, 0.4), []), snow = useDrawn(() => paint("#ffffff", 0.14, 0.9), []);
  const glass = useDrawn(() => new MeshBasicMaterial({ color: dark ? "#b9c8ff" : "#eaf8ff", transparent: true, opacity: 0.13, depthWrite: false, fog: false }), [dark]);
  const mesh = useDrawn(() => new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: false, fog: false, map: drawn(256, 128, (c) => { c.strokeStyle = dark ? "#b9c4f0" : "#ffffff"; c.lineWidth = 3.4; for (let i = 0; i <= 256; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } }) }), [dark]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 1.5]} material={ice} raycast={NONE}><planeGeometry args={[14, 6.2]} /></mesh>
      <group position={[0, 0, -1.7]}>
        <mesh position-y={0.3} material={board} castShadow raycast={NONE}><boxGeometry args={[12, 0.6, 0.08]} /></mesh>
        <mesh position={[0, 0.07, 0.045]} material={kick} raycast={NONE}><boxGeometry args={[12, 0.13, 0.02]} /></mesh>
        <mesh position={[0, 0.62, 0]} material={a} castShadow raycast={NONE}><boxGeometry args={[12, 0.07, 0.12]} /></mesh>
        {[-3, -1, 1, 3].map((i) => <group key={i} position={[i * 0.98 + 0.25, 0.36, 0.045]}><mesh material={a} raycast={NONE}><boxGeometry args={[1.3, 0.32, 0.012]} /></mesh><mesh position={[0, -0.09, 0.004]} material={b} raycast={NONE}><boxGeometry args={[1.3, 0.05, 0.012]} /></mesh><mesh position={[0, 0.09, 0.004]} material={b} raycast={NONE}><boxGeometry args={[1.3, 0.05, 0.012]} /></mesh></group>)}
        <mesh position-y={1} material={glass} raycast={NONE} renderOrder={3}><planeGeometry args={[12, 0.7]} /></mesh>
        <mesh position-z={0.12} position-y={0.0} rotation-z={Math.PI / 2} material={snow} raycast={NONE}><capsuleGeometry args={[0.035, 12, 4, 8]} /></mesh>
      </group>
      {/* the goal, side on */}
      <group position={[NET[0], 0, NET[2]]} rotation-y={0.75}>
        {[-0.42, 0.42].map((x) => <mesh key={x} position={[x, 0.36, 0]} material={red} castShadow raycast={NONE}><capsuleGeometry args={[0.032, 0.7, 6, 12]} /></mesh>)}
        <mesh position={[0, 0.73, 0]} rotation-z={Math.PI / 2} material={red} castShadow raycast={NONE}><capsuleGeometry args={[0.032, 0.84, 6, 12]} /></mesh>
        <mesh position={[0, 0.36, -0.4]} material={mesh} raycast={NONE}><planeGeometry args={[0.84, 0.72]} /></mesh>
        {[-0.42, 0.42].map((x) => <mesh key={x} position={[x, 0.36, -0.2]} rotation-y={Math.PI / 2} material={mesh} raycast={NONE}><planeGeometry args={[0.4, 0.72]} /></mesh>)}
        <mesh position={[0, 0.72, -0.2]} rotation-x={Math.PI / 2} material={mesh} raycast={NONE}><planeGeometry args={[0.84, 0.4]} /></mesh>
        <mesh position={[0, 0.03, -0.4]} rotation-z={Math.PI / 2} material={red} raycast={NONE}><capsuleGeometry args={[0.025, 0.84, 6, 12]} /></mesh>
      </group>
    </>
  );
}
