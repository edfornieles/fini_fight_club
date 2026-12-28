/** Three soap bubbles over your three, each with something inside. The one you take floats down and pops; the others drift away. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, MathUtils, type Mesh, type MeshBasicMaterial, ShaderMaterial } from "three";
import type { Surprise } from "../../game/dojo";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { FiniModel } from "../three/FiniModel";
import { STAR } from "../three/FiniShots";
import { giftModels } from "../three/giftModels";
import { itemModel } from "../three/itemModels";
import { POP_AT } from "./pop";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SPARKS = 18;

const film = () => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { time: { value: 0 }, lit: { value: 0 }, up: { value: 1 } },
  vertexShader: "varying vec3 n, e, w; void main(){ vec4 at = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-at.xyz); w = position; gl_Position = projectionMatrix * at; }",
  fragmentShader: `uniform float time, lit, up; varying vec3 n, e, w;
    void main(){
      float edge = pow(1. - max(0., dot(n, e)), 2.1);
      float swirl = w.y * 5. + sin(w.x * 4. + time * .7) * 1.3 + sin(w.z * 3. - time * .5);
      vec3 soap = .62 + .38 * cos(swirl + vec3(0., 2.1, 4.2) + edge * 3.);
      float shine = smoothstep(.93, .985, dot(n, normalize(vec3(-.5, .65, .6)))) + .5 * smoothstep(.97, .995, dot(n, normalize(vec3(.55, -.6, .6))));
      vec3 c = mix(soap, vec3(1., .93, .62), lit * .35) + shine;
      gl_FragColor = vec4(c, min(1., edge * .95 + .1 + shine ) * up);
    }`,
});

export default function Bubbles({ offer, at, size, chosen, landing, onPress }: {
  offer: Surprise[];
  /** Where each hangs. */
  at: [number, number, number][];
  size: number;
  chosen: number | null;
  /** Taken: where the chosen one comes down. */
  landing: [number, number, number] | null;
  onPress: (i: number) => void;
}) {
  return <>{offer.map((s, i) => <Bubble key={i} s={s} at={at[i]} size={size} i={i} state={chosen === i ? "chosen" : chosen === null ? "free" : "passed"} landing={landing} press={() => onPress(i)} />)}</>;
}

/** `item`: any one thing from the pantry, for a bubble outside a cup. */
type Inner = Surprise | { kind: "item"; id: Parameters<typeof itemModel>[0] };
export function Bubble({ s, at, size, i, state, landing, press }: { s: Inner; at: [number, number, number]; size: number; i: number; state: "free" | "chosen" | "passed"; landing: [number, number, number] | null; press: () => void }) {
  const all = useRef<Group>(null), inside = useRef<Group>(null), skin = useRef<Mesh>(null), sparks = useRef<Group>(null);
  const clock = useRef(i * 2.1), age = useRef(0), gone = useRef(0);
  const m = useMemo(film, []);
  useEffect(() => () => m.dispose(), [m]);
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), g = all.current!, still = calm();
    clock.current += still ? 0 : dt; age.current += dt;
    const t = clock.current;
    m.uniforms.time.value = t;
    m.uniforms.lit.value = MathUtils.damp(m.uniforms.lit.value, state === "chosen" ? 1 : 0, 9, dt);
    if (landing) gone.current += dt;
    const come = still ? 1 : 1 - (1 - Math.min(1, Math.max(0, age.current - i * 0.13) / 0.8)) ** 3;
    const fall = landing && !still ? Math.min(1, gone.current / POP_AT) : 0, away = landing ? gone.current : 0;
    let x = at[0] + Math.sin(t * 0.7) * 0.05, y = at[1] + Math.sin(t * 1.1) * 0.08 + (1 - come) * -2.6, z = at[2];
    let grow = size * come * (state === "chosen" ? 1.14 : state === "passed" ? 0.84 : 1);
    if (state === "chosen" && landing) {
      const u = fall * fall * (3 - 2 * fall);
      x = MathUtils.lerp(x, landing[0], u); y = MathUtils.lerp(y, landing[1], u); z = MathUtils.lerp(z, landing[2], u);
    } else if (landing) { y += away * away * 3.4; x += Math.sin(away * 3 + i) * 0.2; }
    if (!landing) grow = MathUtils.damp(g.scale.x, grow, come < 1 ? 60 : 10, dt);
    g.position.set(x, y, z);
    g.scale.setScalar(Math.max(0.001, grow));
    inside.current!.rotation.y = s.kind === "friend" ? Math.sin(t * 0.8) * 0.25 : Math.sin(t * 0.9) * 0.6;
    // A bubble is never quite round.
    skin.current!.scale.set(1 + Math.sin(t * 1.9) * 0.022, 1 + Math.sin(t * 1.9 + 2) * 0.022, 1);
    const burst = state === "chosen" && landing ? gone.current - POP_AT : -1;
    skin.current!.visible = burst < 0;
    inside.current!.scale.setScalar(burst < 0 ? 1 : Math.max(0.001, 1 - burst * 5));
    sparks.current!.visible = burst >= 0 && burst < 0.7;
    if (sparks.current!.visible) sparks.current!.children.forEach((o, k) => {
      const a = k * 2.4, far = (1 - Math.exp(-burst * 6)) * (1 + (k % 5) * 0.22);
      o.position.set(Math.sin(a) * far, Math.cos(a) * far - burst * burst * 1.6, 0.5);
      o.rotation.z = a + burst * 5;
      o.scale.setScalar(0.2 * (1 - burst / 0.7));
    });
  });
  return (
    <group ref={all} position={at} scale={0.001}
      onClick={landing ? undefined : (e) => { e.stopPropagation(); press(); }}
      onPointerOver={() => { if (!landing) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <group ref={inside}><Inside s={s} /></group>
      <mesh ref={skin} material={m} renderOrder={5}><sphereGeometry args={[1, 48, 32]} /></mesh>
      <group ref={sparks} visible={false}>
        {Array.from({ length: SPARKS }, (_, k) => <mesh key={k} geometry={STAR} renderOrder={6}><meshBasicMaterial color={["#ffd95f", "#ffffff", "#ffb3cf"][k % 3]} toneMapped={false} side={2} /></mesh>)}
      </group>
    </group>
  );
}

function Inside({ s }: { s: Inner }) {
  if (s.kind === "friend")
    return (
      <ArenaErrorBoundary fallback={null} resetKey={s.unit.tokenId}>
        <Suspense fallback={null}><group position-y={-0.8} scale={0.8}><FiniModel tokenId={s.unit.tokenId} mood="happy" clip="fin_neutral_wave" compact /></group></Suspense>
      </ArenaErrorBoundary>
    );
  return <Thing id={s.kind === "item" ? s.id : s.kind === "snack" ? s.snack : s.kind} />;
}

function Thing({ id }: { id: Parameters<typeof itemModel>[0] | "mega" | "star" }) {
  const model = useMemo(() => (id === "mega" ? giftModels.bolt() : id === "star" ? giftModels.star() : itemModel(id)), [id]);
  useEffect(() => () => model.traverse((o) => { const x = o as Mesh; if (x.isMesh) { x.geometry.dispose(); (x.material as MeshBasicMaterial).dispose(); } }), [model]);
  return <primitive object={model} scale={1.18} />;
}
