/** A snowy day: soft cloud, flakes near and far, everything white over, and a small snow Fini that gets patted into shape. */
import { forwardRef, type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, DoubleSide, type Group, type InstancedMesh, type Material, type Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, ShaderMaterial, SRGBColorSpace } from "three";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart, isDark } from "../../../lib/dayparts";
import { cards, NOISE, Overcast, type PuffApi, Puffs, rgb, type Time, useDrawn } from "./kit";

const TINT: Record<DayPhase, { high: string; low: string; flake: string; snow: string; shadow: string; glow: string; shade: string }> = {
  day: { high: "#a4c6e8", low: "#fbfaf6", flake: "#ffffff", snow: "#f7fbff", shadow: "#b9d0ea", glow: "#8fa3b8", shade: "#eef5fb" },
  dusk: { high: "#a08fbd", low: "#ffd9cb", flake: "#fff6f2", snow: "#ffeef0", shadow: "#c4b0d8", glow: "#a58a98", shade: "#e8dcea" },
  night: { high: "#26356b", low: "#6a80b8", flake: "#e6eeff", snow: "#a9bdea", shadow: "#5f78b8", glow: "#4a5c90", shade: "#b4c2e2" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const snowShade = (phase: DayPart) => tint(phase).shade;

/** Whitens the painted meadow itself: ground, blades, leaves and far hills each hold a different depth of snow. Give it a fresh meadow. */
export function frost(meadow: Object3D, phase: DayPart, [depth, colour]: [depth: number, colour: string] = [1, tint(phase).snow]) {
  const snow = new Color(colour);
  meadow.traverse((o) => {
    const mesh = o as Mesh, many = (o as InstancedMesh).isInstancedMesh, m = mesh.material as Material | undefined;
    if (!m || !(m as MeshBasicMaterial).isMeshBasicMaterial || m.transparent) return;
    const kind = mesh.geometry.type;
    if (many && kind === "CircleGeometry") { o.visible = false; return; } // no flowers today
    const far = !many && mesh.position.z < -20, leaves = many && kind === "PlaneGeometry", much = depth * (far ? 0.42 : kind === "CylinderGeometry" ? 0.25 : leaves ? 0.5 : many ? 0.86 : 0.93);
    const was = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      was.call(m, s, r);
      s.uniforms.uSnow = { value: snow };
      s.fragmentShader = "uniform vec3 uSnow;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
        float bright = dot(outgoingLight, vec3(.3, .6, .1));
        outgoingLight = mix(outgoingLight, uSnow * (.62 + min(1., bright * 1.5) * .4), ${much.toFixed(2)}${leaves ? ` + ${(0.45 * depth).toFixed(2)} * smoothstep(${isDark(phase) ? ".05, .17" : ".22, .5"}, bright)` : ""});
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `snow ${phase} ${kind} ${much} ${colour}`;
    m.needsUpdate = true;
  });
}

function Flakes({ time, phase, count }: { time: Time; phase: DayPart; count: number }) {
  const g = useDrawn(() => cards(count, 33), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(tint(phase).flake) } },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vA, vSoft;
      void main(){
        // Half fall far away as a hush of small flakes, a few drift right past your nose, the rest are around the Fini.
        float veil = step(seed.w, .5), close = step(.955, seed.w), H = 7.5;
        float y = H - mod(seed.y * H + uTime * mix(mix(.5, .85, seed.z), .62, veil), H);
        vec3 p = mix(vec3((seed.x - .5) * 7., y, 2.4 - seed.z * 5.), vec3((seed.x - .5) * 20., y, -3.4 - seed.z * 8.), veil);
        p = mix(p, vec3((seed.x - .5) * 2.6, y * .6, 3.8 + seed.z * .7), close);
        float sway = seed.z * 40. + seed.x * 17.;
        p.x += sin(uTime * (.5 + seed.x * .6) + sway) * .28 + sin(uTime * .23) * .3; p.z += cos(uTime * (.45 + seed.y * .5) + sway) * .16;
        vA = mix(mix(.95, .8, veil), .42, close) * smoothstep(H, H - 1., y) * smoothstep(0., .12, y);
        vSoft = mix(.45, .0, close); vUv = uv; vec4 v = viewMatrix * vec4(p, 1.);
        v.xy += (uv - .5) * mix(mix(.032, .066, seed.x * seed.x), .17, close) * (1. + veil * .7);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: "varying vec2 vUv; varying float vA, vSoft; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, smoothstep(1., vSoft, length(vUv - .5) * 2.) * vA); }",
  }), [phase, time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={4} />;
}

/** The clearing: soft hollows, blue in the dips, with sparkles that wink as you move. */
function Blanket({ time, phase, onPress }: { time: Time; phase: DayPart; onPress?: () => void }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uSnow: { value: rgb(t.snow) }, uDip: { value: rgb(t.shadow) } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uSnow, uDip; ${NOISE}
      float lie(vec2 p){ return fbm(p * .75 + 3.) + .22 * noise(p * 3.1); }
      void main(){
        vec2 p = vW.xz; float e = .09, slope = (lie(p + vec2(e, -e)) - lie(p)) / e;
        vec3 c = mix(uDip, uSnow, clamp(.86 + slope * .42, 0., 1.));
        // Little footprints, wandering in from the trees.
        for (int i = 0; i < 9; i++) {
          float k = float(i), s = mod(k, 2.) * 2. - 1.; vec2 o = vec2(-1.75 + sin(k * .5) * .22 + s * .075, -2.6 + k * .3), q = (p - o) * vec2(1., .72);
          float d = length(q) / .072; c = mix(c, uDip * .93, smoothstep(1.05, .7, d) * .85); c += .05 * smoothstep(.22, 0., abs(d - 1.16));
        }
        vec2 g = p * 11., id = floor(g); float h = hash(id);
        float wink = step(.87, h) * smoothstep(.2, .03, length(fract(g) - .25 - .5 * vec2(hash(id + 3.), hash(id + 7.)))) * pow(.5 + .5 * sin(uTime * (1.1 + h * 1.4) + h * 80. + cameraPosition.x * 40.), 6.);
        c += wink;
        gl_FragColor = vec4(c, smoothstep(1., .72, length((vUv - .5) * 2.) + .16 * noise(p * 1.7)));
      }`,
  }), [phase, time]);
  return (
    <mesh position={[0, 0.002, 0.2]} rotation-x={-Math.PI / 2} material={m} raycast={onPress ? undefined : () => null} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <planeGeometry args={[17, 11]} />
    </mesh>
  );
}

function paintFlake() {
  const c = document.createElement("canvas"), g = (c.width = c.height = 128, c.getContext("2d")!);
  g.translate(64, 64);
  g.lineCap = "round";
  for (const [w, colour] of [[11, "#9fc6ee"], [6.5, "#ffffff"]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = w;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -52);
      for (const [y, l] of [[-24, 12], [-38, 13]]) { g.moveTo(-l, y - l * 0.75); g.lineTo(0, y); g.lineTo(l, y - l * 0.75); }
      g.stroke();
      g.rotate(Math.PI / 3);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
/** The one that lands on its paw. */
export const Flake = forwardRef<Mesh>(function Flake(_, ref) {
  const paint = useDrawn(paintFlake, []), skin = useDrawn(() => new MeshBasicMaterial({ map: paint, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false }), [paint]);
  return <mesh ref={ref} material={skin} visible={false} raycast={() => null} renderOrder={6}><planeGeometry /></mesh>;
});

/** How much of the snow Fini is there, 0 to 3: body, middle, head. `squash` is the last pat. */
export type SnowFini = { made: number; squash: number };
export function SnowFriend({ at, state, phase, onPress }: { at: [number, number, number]; state: MutableRefObject<SnowFini>; phase: DayPart; onPress?: () => void }) {
  const parts = useRef<(Group | null)[]>([]), all = useRef<Group>(null), t = tint(phase);
  const snow = useDrawn(() => new MeshLambertMaterial({ color: isDark(phase) ? "#f2f6ff" : t.snow, emissive: t.glow }), [phase]);
  const grown = useRef([0, 0, 0]).current;
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), s = state.current;
    s.squash *= 1 - Math.min(1, 9 * d);
    parts.current.forEach((p, i) => {
      grown[i] += ((s.made > i ? 1 : 0) - grown[i]) * Math.min(1, d * 13);
      p!.scale.setScalar(Math.max(0.001, grown[i]));
      p!.visible = grown[i] > 0.01;
    });
    all.current!.scale.set(1 + s.squash * 0.5, 1 - s.squash, 1 + s.squash * 0.5);
  });
  const put = (i: number) => (g: Group | null) => { parts.current[i] = g; };
  const Ball = ({ r, y = 0, z = 0, x = 0, s = [1, 1, 1] }: { r: number; y?: number; z?: number; x?: number; s?: [number, number, number] }) => <mesh position={[x, y, z]} scale={s} material={snow} castShadow><sphereGeometry args={[r, 28, 20]} /></mesh>;
  const Dot = ({ x, y, z, r, c }: { x: number; y: number; z: number; r: number; c: string }) => <mesh position={[x, y, z]}><sphereGeometry args={[r, 12, 10]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>;
  return (
    <group ref={all} position={at} rotation-y={-0.32} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <group ref={put(0)}><Ball r={0.2} y={0.13} s={[1.08, 0.85, 1]} /><Ball r={0.1} y={0.03} x={-0.2} s={[1.3, 0.5, 1]} /><Ball r={0.12} y={0.02} x={0.19} z={0.05} s={[1.3, 0.45, 1]} /></group>
      <group ref={put(1)}>
        <Dot x={0} y={0.2} z={0.195} r={0.016} c="#4a5674" /><Dot x={0} y={0.13} z={0.205} r={0.016} c="#4a5674" />
        {[-1, 1].map((k) => <mesh key={k} position={[k * 0.25, 0.25, 0.02]} rotation-z={-k * 0.95}><cylinderGeometry args={[0.009, 0.013, 0.2, 6]} /><meshLambertMaterial color="#8a6448" emissive="#3a2a1e" /></mesh>)}
      </group>
      <group ref={put(2)} position={[0, 0.4, 0]}> {/* a big round head, as Finis have */}
        <Ball r={0.225} s={[1.12, 0.92, 0.95]} />
        {[-1, 1].map((k) => <Ball key={k} r={0.075} x={k * 0.15} y={0.18} s={[0.9, 1.25, 0.6]} />)}
        {[-1, 1].map((k) => <Dot key={k} x={k * 0.095} y={0.02} z={0.2} r={0.02} c="#2d3350" />)}
        {[-1, 1].map((k) => <mesh key={k} position={[k * 0.158, -0.042, 0.172]} rotation-y={k * 0.7} scale={[1.3, 0.8, 1]}><circleGeometry args={[0.028, 16]} /><meshBasicMaterial color="#ff9db8" toneMapped={false} /></mesh>)}
        <mesh position={[0, -0.028, 0.212]} rotation-z={Math.PI}><torusGeometry args={[0.024, 0.006, 8, 14, Math.PI]} /><meshBasicMaterial color="#2d3350" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

export const Snowy = forwardRef<PuffApi, { phase: DayPart; time: Time; calm?: boolean; onSnow?: () => void }>(function Snowy({ phase, time, calm = false, onSnow }, api) {
  const t = tint(phase), count = useMemo(() => (calm ? 160 : 620), [calm]);
  useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
  return (
    <>
      <Overcast time={time} high={t.high} low={t.low} />
      <Blanket time={time} phase={phase} onPress={onSnow} />
      <Flakes time={time} phase={phase} count={count} />
      <Puffs ref={api} colour={t.flake} />
    </>
  );
});
