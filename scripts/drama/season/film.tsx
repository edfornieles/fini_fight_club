/** Draws the rough scenes in shots.ts. window.step(shot, seconds) draws one moment of one shot; every moment depends on nothing before it. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type AnimationAction, type AnimationClip, AnimationMixer, BackSide, Color, type Group, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import { FiniModel } from "../../../src/components/three/FiniModel";
import { applyExpression, type FaceExpression } from "../../../src/lib/finiFaceMood";
import { FACE_EXPRESSIONS } from "../../../src/lib/faceExpressions";
import { CAST, type Part, type Place, type Prop, SHOTS, TALL, type Thing, type V3, type Who } from "./shots";

const now = { shot: 0, t: 0 };
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a: V3, b: V3 | undefined, u: number): V3 => (b ? [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] : a);

// ---- Moving bones, as in ../film.tsx
const a = new Vector3(), b = new Vector3(), turn = new Quaternion(), world = new Quaternion(), above = new Quaternion(), none = new Quaternion(), spin = new Quaternion();
function put(bone: Object3D) { bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world)); bone.updateMatrixWorld(true); }
function aim(bone: Object3D, next: Object3D, way: V3, much: number) {
  bone.updateWorldMatrix(true, false); next.updateWorldMatrix(false, false);
  a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  turn.setFromUnitVectors(a, b.set(...way).normalize()).slerp(none, 1 - much);
  bone.getWorldQuaternion(world).premultiply(turn); put(bone);
}
function lean(bone: Object3D, axis: V3, by: number) {
  if (Math.abs(by) < 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(world).premultiply(spin.setFromAxisAngle(a.set(...axis).normalize(), by)); put(bone);
}
const OPEN = FACE_EXPRESSIONS.mouth.indexOf("open"), OOH = FACE_EXPRESSIONS.mouth.indexOf("ooh"), IDLE = "fin_neutral_idle";

function Actor({ who }: { who: Who }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null);
  const names = useMemo(() => [...new Set([IDLE, ...SHOTS.flatMap((s) => s.parts[who]?.clip ?? [])])], [who]);
  const files = useGLTF(names.map((n) => `/anim/${n}.glb`)) as unknown as { animations: AnimationClip[] }[];
  const player = useRef<{ mixer: AnimationMixer; moves: Record<string, AnimationAction> } | null>(null);
  useEffect(() => { g.current!.traverse((o) => { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }); });
  useFrame(() => {
    const shot = SHOTS[now.shot], p: Part | undefined = shot.parts[who], t = now.t, r = rig.current;
    g.current!.visible = !!p;
    if (!p || !r?.parent) return;
    if (!player.current) {
      const mixer = new AnimationMixer(r), moves: Record<string, AnimationAction> = {};
      names.forEach((n, i) => {
        const clip = files[i].animations.find((c) => c.name === n)!.clone();
        clip.tracks = clip.tracks.filter((x) => !/_Ctrl\./.test(x.name)); // the faces are ours
        moves[n] = mixer.clipAction(clip); moves[n].play();
      });
      player.current = { mixer, moves };
    }
    // The mixer leaves alone any bone that its clips hold still, so what was bent for the last picture is put back first.
    const bent = (r.userData.bent ??= new Map()) as Map<Object3D, Quaternion>, keep = (o: Object3D) => { bent.set(o, o.quaternion.clone()); return o; };
    bent.forEach((q, o) => o.quaternion.copy(q)); bent.clear();
    const { mixer, moves } = player.current, go = p.go ?? [0, shot.long], walking = !!p.clip && t < go[1];
    for (const n of names) { const m = moves[n], on = n === (walking ? p.clip : IDLE); m.weight = on ? 1 : 0; m.time = ((p.from ?? 0) + t * (p.speed ?? 1)) % m.getClip().duration; }
    mixer.update(0);
    const says = shot.talk?.some(([w, from, to]) => w === who && t >= from && t < to) ? [OPEN, 0, OOH, 0, OPEN][Math.floor(t * 7) % 5] : 0, tall = TALL[who] ?? 1;
    // Walking keeps an even pace; anything else starts and stops gently.
    g.current!.position.set(...mix(p.at, p.to, p.clip ? Math.min(1, Math.max(0, (t - go[0]) / (go[1] - go[0]))) : ease(go[0], go[1], t)));
    g.current!.rotation.set(0, p.turn, 0);
    g.current!.scale.set(tall, tall * (says ? 1.015 : 1), tall);
    g.current!.updateMatrixWorld(true);
    const head = r.getObjectByName("Fin_Bone_Head"), cos = Math.cos(p.turn), sin = Math.sin(p.turn);
    if (head) {
      keep(head);
      if (p.head) lean(head, [0, 1, 0], p.head[0] + (p.head[1] - p.head[0]) * ease(p.head[2], p.head[3], t));
      lean(head, [cos, 0, -sin], p.nod ?? 0);
    }
    if (p.reach) {
      const { side, when, way: [x, y, f] } = p.reach, s = side === "L" ? 1 : -1, much = ease(when[0], when[1], t), way: V3 = [s * x * cos + f * sin, y, -s * x * sin + f * cos];
      const get = (n: string) => r.getObjectByName(`Fin_Bone_${n}_${side}`)!;
      if (much > 0.001) {
        keep(get("UpperArm")); keep(get("ForeArm"));
        aim(get("UpperArm"), get("ForeArm"), way, much); aim(get("ForeArm"), get("Hand"), way, much); }
    }
    let f: FaceExpression = p.face;
    for (const [at, next] of p.then ?? []) if (t >= at) f = next;
    if (says) f = { ...f, mouth: says };
    const key = `${f.eyes}.${f.mouth}.${f.brows}`;
    if (r.userData.shown !== key && applyExpression(r, f)) r.userData.shown = key;
  });
  return <group ref={g}><FiniModel tokenId={CAST[who]} mood="happy" clip="fin_happy_idle" timeScale={0} compact rigRef={rig} /></group>;
}

// ---- Plain sets, made of boxes
type Colour = string;
const Box = ({ at, size, c, glow, turn = [0, 0, 0] }: { at: V3; size: V3; c: Colour; glow?: number; turn?: V3 }) => (
  <mesh position={at} rotation={turn} castShadow={!glow} receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={c} roughness={0.9} emissive={glow ? c : "#000"} emissiveIntensity={glow ?? 0} /></mesh>
);
const WOOD = "#7d5a45", DARK = "#54392f", BRICK = "#94594a", STONE = "#cbbfae";
/** A room is a box seen from inside, so the wall nearest the camera is never in the way. */
const Shell = ({ at, size, c, floor }: { at: V3; size: V3; c: Colour; floor: Colour }) => (<>
  <mesh position={[at[0], size[1] / 2, at[2]]} receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={c} side={BackSide} roughness={1} /></mesh>
  <Box at={[at[0], 0, at[2]]} size={[size[0], 0.02, size[2]]} c={floor} />
</>);
const Window = ({ at, night, side }: { at: V3; night?: boolean; side?: boolean }) => (
  <group position={at} rotation-y={side ? Math.PI / 2 : 0}>
    <Box at={[0, 0, 0]} size={[1.3, 2.5, 0.06]} c={STONE} /><Box at={[0, 0, 0.04]} size={[1.1, 2.3, 0.04]} c={night ? "#1c2c50" : "#cfe0ec"} glow={night ? 0.5 : 0.65} />
    {[-0.27, 0.27].map((x) => <Box key={x} at={[x, 0, 0.07]} size={[0.04, 2.3, 0.04]} c={DARK} />)}{[-0.6, 0, 0.6].map((y) => <Box key={y} at={[0, y, 0.07]} size={[1.1, 0.04, 0.04]} c={DARK} />)}
  </group>
);
const Table = ({ x, wide, cloth }: { x: number; wide: number; cloth?: boolean }) => (<group position-x={x}>
  <Box at={[0, 0.54, 0]} size={[wide, 0.08, 0.95]} c={cloth ? "#f1e8dc" : WOOD} />
  {cloth ? <Box at={[0, 0.36, 0.46]} size={[wide, 0.3, 0.02]} c="#e6dccd" /> : [-1, 1].map((s) => <Box key={s} at={[s * (wide / 2 - 0.25), 0.25, 0]} size={[0.12, 0.5, 0.7]} c={DARK} />)}
</group>);
const Chair = ({ at, turn = 0 }: { at: V3; turn?: number }) => <group position={at} rotation-y={turn}><Box at={[0, 0.42, 0]} size={[0.6, 0.07, 0.5]} c={DARK} /><Box at={[0, 0.8, -0.27]} size={[0.6, 0.75, 0.06]} c={DARK} /></group>;
const Lamp = ({ x }: { x: number }) => <group position={[x, 0.58, 0.05]}><Box at={[0, 0.12, 0]} size={[0.04, 0.24, 0.04]} c="#c79a4b" /><Box at={[0, 0.27, 0]} size={[0.3, 0.1, 0.16]} c="#3f8a62" glow={0.5} /></group>;
const Hall = ({ night }: { night?: boolean }) => (<>
  <Shell at={[2.5, 0, 1.5]} size={[14, 5.5, 9]} c={night ? "#6b4b42" : "#b59a82"} floor={night ? "#4b332c" : "#8b6a55"} />
  <Box at={[2.5, 0.75, -2.93]} size={[14, 1.5, 0.08]} c={night ? DARK : WOOD} />
  {[-2.8, -0.6, 1.6, 3.8, 6, 8.2].map((x) => <Window key={x} at={[x, 2.95, -2.94]} night={night} />)}
  {night ? <><Table x={0.7} wide={5.2} cloth />{[-0.95, 0.1, 1.3, 2.3].map((x) => <Chair key={x} at={[x, 0, -1.05]} />)}
    {[-0.4, 0.75, 1.85].map((x) => <group key={x} position={[x, 0.58, 0.12]}><Box at={[0, 0.03, 0]} size={[0.18, 0.05, 0.18]} c="#d8ad55" />{[-0.06, 0.06].map((d) => <group key={d}><Box at={[d, 0.14, 0]} size={[0.045, 0.2, 0.045]} c="#fff6e4" /><Box at={[d, 0.27, 0]} size={[0.03, 0.07, 0.03]} c="#ffc45e" glow={2} /></group>)}</group>)}
    {[-0.95, 0.1, 1.3, 2.3].map((x) => <mesh key={x} position={[x, 0.595, -0.22]}><cylinderGeometry args={[0.17, 0.15, 0.025, 28]} /><meshStandardMaterial color="#d8ad55" /></mesh>)}</>
    : <><Table x={0} wide={4} /><Table x={6} wide={2.9} />{[-0.6, 0.45, 1.5, 6].map((x) => <Chair key={x} at={[x, 0, -1.05]} />)}<Lamp x={-1.6} /><Lamp x={1} /><Lamp x={5.1} /></>}
</>);
/** Where Bongo comes in at dinner. It opens for that shot. */
function Door() {
  const g = useRef<Group>(null);
  useFrame(() => { g.current!.rotation.y = SHOTS[now.shot].open ? -1.5 * ease(0, 0.7, now.t) : 0; });
  return <group position={[-4.45, 0, 1]}><Box at={[0, 1.2, 0]} size={[0.06, 2.4, 1.5]} c="#ffd99a" glow={0.7} /><Box at={[0.02, 1.25, -0.85]} size={[0.14, 2.6, 0.15]} c={DARK} /><Box at={[0.02, 1.25, 0.85]} size={[0.14, 2.6, 0.15]} c={DARK} /><Box at={[0.02, 2.5, 0]} size={[0.14, 0.15, 1.8]} c={DARK} /><group ref={g} position={[0.08, 0, -0.75]}><Box at={[0, 1.2, 0.75]} size={[0.06, 2.4, 1.5]} c={WOOD} /></group></group>;
}
const SETS: Record<Place, () => React.JSX.Element> = {
  lunch: () => <Hall />, dinner: () => <><Hall night /><Door /></>,
  gates: () => (<>
    <Box at={[0, -0.02, 2]} size={[30, 0.04, 24]} c="#7b7f86" /><Box at={[0, 3.5, -4.3]} size={[16, 7, 1]} c={BRICK} />
    <Box at={[0, 0.3, -2.9]} size={[3, 0.6, 1.8]} c={STONE} /><Box at={[0, 0.2, -1.8]} size={[3, 0.4, 0.5]} c={STONE} /><Box at={[0, 0.1, -1.35]} size={[3, 0.2, 0.5]} c={STONE} />
    <Box at={[0, 1.95, -3.78]} size={[2, 2.9, 0.1]} c={STONE} /><Box at={[0, 1.85, -3.72]} size={[1.5, 2.5, 0.1]} c="#2c4a44" />
    {[-5, -2.7, 2.7, 5].map((x) => <group key={x}><Box at={[x, 2, -3.77]} size={[1.2, 1.7, 0.08]} c={STONE} /><Box at={[x, 2, -3.72]} size={[1, 1.5, 0.08]} c="#ffd58a" glow={0.55} /></group>)}
    {[-1, 1].map((s) => <group key={s}><Box at={[s * 1.9, 1.25, 1]} size={[0.6, 2.5, 0.6]} c={BRICK} /><Box at={[s * 1.9, 2.56, 1]} size={[0.75, 0.14, 0.75]} c={STONE} /><Box at={[s * 1.9, 2.85, 1]} size={[0.22, 0.4, 0.22]} c="#ffd58a" glow={1} /><Box at={[s * 5, 0.8, 1]} size={[5.6, 1.6, 0.35]} c={BRICK} />
      <group position={[s * 1.6, 0, 1]} rotation-y={s * 1.15}>{Array.from({ length: 7 }, (_, i) => <Box key={i} at={[-s * (0.12 + i * 0.2), 1.05, 0]} size={[0.045, 2.1, 0.045]} c="#23262b" />)}{[0.3, 1.8].map((y) => <Box key={y} at={[-s * 0.72, y, 0]} size={[1.35, 0.06, 0.06]} c="#23262b" />)}</group></group>)}
    <Rain />
  </>),
  class: () => (<>
    <Shell at={[0, 0, 0.6]} size={[8, 4.2, 8]} c="#c3b299" floor="#8b6a55" />
    <Box at={[0, 1.95, -3.33]} size={[4, 1.7, 0.08]} c={DARK} /><Box at={[0, 1.95, -3.28]} size={[3.8, 1.5, 0.06]} c="#33564a" />
    {[-1.4, 0.8, 3].map((z) => <Window key={z} at={[-3.94, 2.3, z]} side />)}
    {([[-1.25, 0.15], [0, 0.15], [1.25, 0.15], [0.65, 1.75]] as const).map(([x, z]) => <group key={`${x}${z}`} position={[x, 0, z]}><Box at={[0, 0.5, 0]} size={[0.95, 0.06, 0.5]} c={WOOD} />{[-0.42, 0.42].map((d) => <Box key={d} at={[d, 0.24, 0]} size={[0.05, 0.48, 0.42]} c={DARK} />)}</group>)}
  </>),
  den: () => (<>
    <Shell at={[0, 0, 0.8]} size={[5, 3.4, 5]} c="#41435c" floor="#33303c" /><Table x={0} wide={2} /><Window at={[1.35, 2.1, -1.66]} night />
    {[1.3, 1.95, 2.6].map((y) => <group key={y}><Box at={[-1.2, y, -1.55]} size={[1.7, 0.06, 0.3]} c={DARK} />{Array.from({ length: 8 }, (_, i) => <Box key={i} at={[-1.9 + i * 0.19, y + 0.2, -1.55]} size={[0.12, 0.34 - (i % 3) * 0.04, 0.2]} c={["#a45a4a", "#5b7a8f", "#c7a25c", "#6e6690"][(i + Math.round(y * 3)) % 4]} />)}</group>)}
  </>),
};
function Rain() {
  const g = useRef<Group>(null), drops = useMemo(() => Array.from({ length: 150 }, (_, i) => [((i * 7.31) % 9) - 4.5, (i * 0.618) % 1, ((i * 3.77) % 8) - 2]), []);
  useFrame(() => g.current!.children.forEach((d, i) => { const [x, y, z] = drops[i]; d.position.set(x, 5 - ((y * 5 + now.t * 7) % 5), z); }));
  return <group ref={g}>{drops.map((_, i) => <mesh key={i}><boxGeometry args={[0.007, 0.24, 0.007]} /><meshBasicMaterial color="#c9d8ea" transparent opacity={0.45} /></mesh>)}</group>;
}
function Sets() {
  const refs = useRef<Partial<Record<Place, Group | null>>>({});
  useFrame(() => { for (const k in refs.current) refs.current[k as Place]!.visible = SHOTS[now.shot].place === k; });
  return <>{(Object.keys(SETS) as Place[]).map((k) => { const Set = SETS[k]; return <group key={k} ref={(o) => { refs.current[k] = o; }}><Set /></group>; })}</>;
}

// ---- Things people carry
const GOLD = "#e8b63e";
const THINGS: Record<Thing, () => React.JSX.Element> = {
  bag: () => <><Box at={[0, 0, 0]} size={[0.42, 0.3, 0.2]} c="#8d5fb8" /><Box at={[0, 0.04, 0.11]} size={[0.1, 0.07, 0.03]} c={GOLD} /><Box at={[0, 0.24, 0]} size={[0.22, 0.03, 0.03]} c="#6f479a" />{[-0.1, 0.1].map((x) => <Box key={x} at={[x, 0.19, 0]} size={[0.03, 0.1, 0.03]} c="#6f479a" />)}</>,
  satchel: () => <><Box at={[0, 0, 0]} size={[0.5, 0.4, 0.24]} c="#4b6ea8" /><Box at={[0, 0.08, -0.13]} size={[0.5, 0.24, 0.03]} c="#3a5788" /></>,
  case: () => <><Box at={[0, 0.05, 0]} size={[0.2, 0.42, 0.55]} c="#a4703f" /><Box at={[0, 0.3, 0]} size={[0.04, 0.05, 0.2]} c={DARK} /></>,
  envelope: () => <><Box at={[0, 0, 0]} size={[0.36, 0.24, 0.02]} c={GOLD} glow={0.35} /><Box at={[0, 0, 0.015]} size={[0.07, 0.07, 0.02]} c="#b3322d" /></>,
  sandwich: () => <Box at={[0, 0, 0]} size={[0.3, 0.12, 0.2]} c="#f0d7a4" />,
  half: () => <><Box at={[0, 0, 0]} size={[0.17, 0.04, 0.2]} c="#f4dfb2" /><Box at={[0, 0.03, 0]} size={[0.18, 0.02, 0.21]} c="#7fae55" /><Box at={[0, 0.06, 0]} size={[0.17, 0.04, 0.2]} c="#f4dfb2" /></>,
  tray: () => <><Box at={[0, 0, 0]} size={[0.5, 0.03, 0.7]} c="#cfd4da" />{[-0.2, 0, 0.2].map((z) => <Box key={z} at={[0, 0.1, z]} size={[0.09, 0.18, 0.09]} c="#f0a35a" />)}</>,
  medal: () => <><mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.03, 28]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.4} /></mesh><Box at={[0, 0.17, 0]} size={[0.08, 0.2, 0.02]} c="#b3322d" /></>,
  laptop: () => <><Box at={[0, 0, 0]} size={[0.6, 0.03, 0.4]} c="#9aa1ab" /><Box at={[0, 0.16, 0.2]} size={[0.6, 0.32, 0.03]} c="#9aa1ab" /><Box at={[0, 0.16, 0.18]} size={[0.55, 0.28, 0.02]} c="#a9d4ff" glow={1} /></>,
};
function Props() {
  const refs = useRef<(Group | null)[]>([]), all = useMemo(() => SHOTS.flatMap((s, i) => (s.things ?? []).map((p): [number, Prop] => [i, p])), []);
  useFrame(() => all.forEach(([i, p], k) => {
    const g = refs.current[k]!, t = now.t, go = p.go ?? [0, SHOTS[i].long];
    g.visible = i === now.shot && t >= (p.from ?? 0) && t < (p.until ?? 99);
    const u = p.go ? ease(go[0], go[1], t) : t / go[1]; g.position.set(...mix(p.at, p.to, u));
    if (p.go && p.it === "bag") g.position.y += 0.18 * Math.sin(Math.PI * u);
  }));
  return <>{all.map(([, p], k) => { const It = THINGS[p.it]; return <group key={k} ref={(o) => { refs.current[k] = o; }} rotation-y={p.turn ?? 0}><It /></group>; })}</>;
}

const LIGHT: Record<Place, { sky: string; ground: string; soft: number; key: string; strong: number; from: V3; front: number; back: string }> = {
  gates: { sky: "#b9cbe6", ground: "#6b5a55", soft: 1.5, key: "#ffe2ba", strong: 1.5, from: [-4, 7, 7], front: 0.5, back: "#8fa0b5" },
  lunch: { sky: "#e6edf5", ground: "#8a6a58", soft: 1.5, key: "#fff0d8", strong: 1.7, from: [-3, 6, 6], front: 0.5, back: "#b59a82" },
  dinner: { sky: "#7f7fae", ground: "#7a4a35", soft: 0.9, key: "#ffc480", strong: 2, from: [2, 5, 6], front: 0.6, back: "#2b1d1b" },
  class: { sky: "#e6edf5", ground: "#8a6a58", soft: 1.5, key: "#fff0d8", strong: 1.5, from: [-3, 6, 1], front: 0.7, back: "#c3b299" },
  den: { sky: "#7083c4", ground: "#3a3350", soft: 0.9, key: "#a9d0ff", strong: 1.6, from: [0.3, 1.6, 3], front: 0.4, back: "#24253a" },
};
function Lights() {
  const sky = useRef<import("three").HemisphereLight>(null), key = useRef<import("three").DirectionalLight>(null), front = useRef<import("three").DirectionalLight>(null), { scene, camera } = useThree();
  useFrame(() => {
    const s = SHOTS[now.shot], l = LIGHT[s.place], k = key.current!;
    sky.current!.color.set(l.sky); sky.current!.groundColor.set(l.ground); sky.current!.intensity = l.soft;
    k.color.set(l.key); k.intensity = l.strong; k.target.position.set(s.look[0], 0, s.look[2]); k.target.updateMatrixWorld(); k.position.set(s.look[0] + l.from[0], l.from[1], s.look[2] + l.from[2]);
    front.current!.intensity = l.front; front.current!.position.copy(camera.position); front.current!.target.position.set(...s.look); front.current!.target.updateMatrixWorld();
    (scene.background as Color).set(l.back);
  });
  return <><hemisphereLight ref={sky} /><directionalLight ref={key} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0008} shadow-normalBias={0.04}><orthographicCamera attach="shadow-camera" args={[-6, 6, 6, -6, 0.1, 30]} /></directionalLight><directionalLight ref={front} /></>;
}
function Camera() {
  const { camera, advance, gl } = useThree();
  useEffect(() => { Object.assign(window, { shots: SHOTS.map((s) => [s.name, s.long]), step: (shot: number, t: number) => { now.shot = shot; now.t = t; advance(performance.now() / 1000); }, drawn: () => gl.info.render.triangles }); }, [advance, gl]);
  useFrame(() => {
    const s = SHOTS[now.shot], u = now.t / s.long, c = camera as PerspectiveCamera;
    // An upright picture is narrow, so the camera stands a little further back than shots.ts says.
    c.position.set(...mix(s.cam, s.camTo, u)).sub(a.set(...mix(s.look, s.lookTo, u))).multiplyScalar(1.3).add(a); c.lookAt(a); c.fov = s.fov * 1.2; c.updateProjectionMatrix();
  }, -1);
  return null;
}
function Everyone() {
  useEffect(() => { Object.assign(window, { everyone: true }); }, []);
  return <>{(Object.keys(CAST) as Who[]).map((w) => <Actor key={w} who={w} />)}</>;
}
createRoot(document.getElementById("root")!).render(
  <Canvas shadows="soft" frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 36, near: 0.05, far: 60 }} scene={{ background: new Color("#888") }}>
    <Camera /><Lights /><Sets /><Props />
    <Suspense fallback={null}><Everyone /></Suspense>
  </Canvas>,
);
