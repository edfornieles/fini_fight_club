/** Draws CRUMBS. window.step(shot, seconds) draws one moment of one shot; every moment depends on nothing before it. See README.md. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, AnimationAction, AnimationClip, AnimationMixer, BoxGeometry, CanvasTexture, Color, CylinderGeometry, type DirectionalLight, DoubleSide, type Group, type HemisphereLight,
  type Mesh, type MeshBasicMaterial, MeshStandardMaterial, type Object3D, type PerspectiveCamera, type PointLight, Quaternion, type ShaderMaterial, type SpotLight, type Sprite, SRGBColorSpace, TorusGeometry, Vector3,
} from "three";
import { FiniModel } from "../../src/components/three/FiniModel";
import { applyExpression, type FaceExpression } from "../../src/lib/finiFaceMood";
import { FACE_EXPRESSIONS } from "../../src/lib/faceExpressions";
import { tune } from "../../src/lib/finiBabble";
import { ball, bead, Painting, pillow, ramp, turned } from "../../src/components/three/paintKit";
import { paintedItems } from "../../src/components/three/paintedItems";
import { createRng } from "../../src/game/rng";
import { CAST, type Part, SHOTS, type V3, type Who } from "./episode";

/** `at` is the moment within the action, which runs slower than the film in slow motion. */
const now = { shot: 0, t: 0, get at() { return this.t * (SHOTS[this.shot].rate ?? 1); } };
const bread = { on: false, at: new Vector3(), way: new Quaternion() };
const HIT = 0.46;
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a: V3, b: V3 | undefined, u: number): V3 => (b ? [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] : a);
/** Lightning: two quick blinks, the second longer. */
const flashAt = (t: number) => (SHOTS[now.shot].flash ?? []).reduce((m, f) => { const d = t - f; return Math.max(m, d < 0 ? 0 : d < 0.08 ? 1 : d < 0.16 ? 0.15 : Math.exp(-(d - 0.16) * 6)); }, 0);

// ---- Moving bones, as in scripts/specials/speech.tsx
const a = new Vector3(), b = new Vector3(), turn = new Quaternion(), world = new Quaternion(), above = new Quaternion(), none = new Quaternion(), spin = new Quaternion();
function aim(bone: Object3D, next: Object3D, x: number, y: number, z: number, much: number) {
  if (much <= 0.001) return;
  bone.updateWorldMatrix(true, false); next.updateWorldMatrix(false, false);
  a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  turn.setFromUnitVectors(a, b.set(x, y, z).normalize()).slerp(none, 1 - Math.min(1, much));
  bone.getWorldQuaternion(world).premultiply(turn);
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
function lean(bone: Object3D, axis: V3, by: number) {
  if (Math.abs(by) < 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(world).premultiply(spin.setFromAxisAngle(a.set(...axis).normalize(), by));
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
function arm(rig: Object3D, side: "L" | "R", facing: number, [x, y, f]: V3, much: number) {
  const get = (n: string) => rig.getObjectByName(`Fin_Bone_${n}_${side}`)!, s = side === "L" ? 1 : -1;
  const cos = Math.cos(facing), sin = Math.sin(facing), wx = s * x * cos + f * sin, wz = -s * x * sin + f * cos;
  aim(get("UpperArm"), get("ForeArm"), wx, y, wz, much);
  aim(get("ForeArm"), get("Hand"), wx, y, wz, much);
}

const OPEN = FACE_EXPRESSIONS.mouth.indexOf("open"), OOH = FACE_EXPRESSIONS.mouth.indexOf("ooh");
const notes = SHOTS.map((s) => s.lines.map((l) => tune(l.text, CAST[l.who].id, l.mood, l.long * 1000).notes));
/** The mouth of somebody talking: it opens on each note of the voice. */
function mouth(who: Who, t: number): number | null {
  for (const [i, l] of SHOTS[now.shot].lines.entries()) {
    if (l.who !== who || t < l.at || t > l.at + l.long + 0.1) continue;
    const k = notes[now.shot][i].findIndex((n) => t - l.at >= n.at && t - l.at < n.at + n.len * 0.8);
    return k < 0 ? null : k % 3 === 2 ? OOH : OPEN;
  }
  return null;
}

/** Where the slice sticks: from the middle of the head bone, to their left, up and forwards. */
const CHEEK: V3 = [0.24, 0.2, 0.36];

function Actor({ who }: { who: Who }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null);
  const names = useMemo(() => [...new Set(SHOTS.flatMap((s) => (s.parts[who] ? [s.parts[who]!.clip] : [])))], [who]);
  const files = useGLTF(names.map((n) => `/anim/${n}.glb`)) as unknown as { animations: AnimationClip[] }[];
  const player = useRef<{ mixer: AnimationMixer; moves: Record<string, AnimationAction> } | null>(null);
  useEffect(() => { g.current!.traverse((o) => { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }); }, []);
  useFrame(() => {
    const p: Part | undefined = SHOTS[now.shot].parts[who], t = now.at, r = rig.current, shot = SHOTS[now.shot];
    g.current!.visible = !!p;
    if (!p || !r?.parent) return;
    if (!player.current) {
      // How the head bone lies when they stand and look ahead, so that things can be put on a cheek whichever way the bone was made.
      const bone = r.getObjectByName("Fin_Bone_Head"), top = g.current!;
      if (bone) { top.updateMatrixWorld(true); bone.updateWorldMatrix(true, false); r.userData.rest = bone.getWorldQuaternion(new Quaternion()).invert().multiply(top.getWorldQuaternion(new Quaternion())); }
      const mixer = new AnimationMixer(r), moves: Record<string, AnimationAction> = {};
      names.forEach((n, i) => {
        const clip = files[i].animations.find((c) => c.name === n)!.clone();
        clip.tracks = clip.tracks.filter((x) => !/_Ctrl\./.test(x.name)); // the faces are ours
        moves[n] = mixer.clipAction(clip); moves[n].play();
      });
      player.current = { mixer, moves };
    }
    const { mixer, moves } = player.current, u = ease(0, shot.long, now.t);
    for (const n of names) { const m = moves[n]; m.weight = n === p.clip ? 1 : 0; m.time = ((p.from ?? 0) + t * (p.speed ?? 1)) % m.getClip().duration; }
    mixer.update(0);
    // Whoever is talking bobs a little on the notes.
    const says = mouth(who, t), facing = p.turn ?? 0;
    g.current!.position.set(...mix(p.at, p.to, u));
    g.current!.rotation.set(0, facing, 0);
    g.current!.scale.set(1, 1 + (says ? 0.018 : 0), 1);
    g.current!.updateMatrixWorld(true);
    const head = r.getObjectByName("Fin_Bone_Head");
    const struck = p.hit === undefined || t < p.hit ? 0 : Math.min(1, (t - p.hit) / 0.09) * Math.exp(-(t - p.hit) * 0.7);
    if (struck) { g.current!.rotation.z = -Math.sin(facing) * 0.22 * struck; g.current!.position.x += 0.07 * struck; g.current!.updateMatrixWorld(true); }
    if (head) {
      if (p.lookTo) lean(head, [0, 1, 0], p.lookTo[0] + (p.lookTo[1] - p.lookTo[0]) * ease(p.lookTo[2], p.lookTo[3], t));
      lean(head, [Math.cos(facing), 0, -Math.sin(facing)], p.tilt ?? 0);
      if (struck) lean(head, [0, 1, 0], 0.95 * struck);
      if (p.hit !== undefined && t >= p.hit || p.stuck) {
        // On the cheek, and it stays there.
        head.updateWorldMatrix(true, false); head.getWorldQuaternion(world);
        const rest = r.userData.rest as Quaternion | undefined, q = turn.copy(world).multiply(rest ?? none);
        bread.on = true; bread.at.setFromMatrixPosition(head.matrixWorld).add(a.set(...CHEEK).applyQuaternion(q)); bread.way.copy(q).multiply(spin.setFromAxisAngle(b.set(0, 1, 0), 0.42));
      }
    }
    if (p.swing) {
      // Wound up behind, then flat across at the height of a cheek.
      const w = ease(p.swing[0], p.swing[1], t) ** 2, past = ease(p.swing[1], p.swing[1] + 0.25, t), hand = r.getObjectByName("Fin_Bone_Hand_R")!;
      for (const n of ["UpperArm", "ForeArm"]) r.getObjectByName(`Fin_Bone_${n}_R`)!.scale.setScalar(n === "UpperArm" ? 1.7 : 1);
      arm(r, "R", facing, [1 - w * 1.15 - past * 0.5, 0.75 - w * 0.25, -0.6 + w * 1.7 - past * 0.3], 1);
      if (t < HIT) { hand.updateWorldMatrix(true, false); bread.on = true; bread.at.setFromMatrixPosition(hand.matrixWorld); bread.at.y += 0.12; bread.at.x += Math.sin(facing) * 0.06; bread.at.z += 0.08; bread.way.setFromAxisAngle(b.set(0, 1, 0), facing - 1.9 + w * 1.6); }
    } else if (who === "toast") r.getObjectByName("Fin_Bone_UpperArm_R")?.scale.setScalar(1);
    if (p.taste) { const k = ease(p.taste[0], p.taste[1], t) * (1 - ease(p.taste[1] + 0.35, p.taste[1] + 0.8, t)); r.getObjectByName("Fin_Bone_UpperArm_R")!.scale.setScalar(1 + 0.5 * k); arm(r, "R", facing, [0.15, 0.9, 0.75], k); }
    let f: FaceExpression = p.face;
    for (const [at, next] of p.then ?? []) if (t >= at) f = next;
    if (says) f = { ...f, mouth: says };
    const key = `${f.eyes}.${f.mouth}.${f.brows}`;
    if (r.userData.shown !== key && applyExpression(r, f)) r.userData.shown = key;
  });
  return <group ref={g}><FiniModel tokenId={CAST[who].id} mood="happy" clip="fin_happy_idle" timeScale={0} compact rigRef={rig} /></group>;
}

/** Painted things that take the light of the room, so that they go dark with it. */
function lit(g: Group) {
  const body = g.children[0] as Mesh;
  (body.material as ShaderMaterial).dispose();
  body.material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  body.castShadow = body.receiveShadow = true;
  return g;
}
const wood = (seed: number, ...tones: string[]) => (p: Vector3, c: Color) => ramp(c, 0.5 + 0.28 * Math.sin(p.x * 7 + seed) * Math.sin(p.y * 23 + p.z * 19 + seed * 3) + ((seed * 7.3) % 1 - 0.5) * 0.5, ...tones);
const DARK = ["#4a2a24", "#6d3f30", "#8a5539"], PINE = ["#8d5a3a", "#b57a4c", "#cf9660"], WALL = ["#2f4a55", "#3c5f68", "#4a727a"];

/** A model of whole pieces, at the size they were made (Painting.done shrinks to a given size). */
function whole(p: Painting, w: number, h: number, line: number) { return lit(p.done(Math.max(w, h), line)); }

function table() {
  const p = new Painting(), n = 9;
  for (let i = 0; i < n; i++) { const x = -0.8 + (i + 0.5) * (1.6 / n), z = Math.sqrt(0.64 - x * x); p.add(new BoxGeometry(1.6 / n - 0.012, 0.06, z * 2, 2, 1, 14), wood(i * 1.7, ...PINE), { line: 0.6 }, [x, 0.57, 0]); }
  p.add(new TorusGeometry(0.8, 0.034, 8, 64), wood(3, ...DARK), {}, [0, 0.57, 0], [Math.PI / 2, 0, 0]);
  p.add(turned([[0.1, 0], [0.34, 0.02], [0.3, 0.07], [0.09, 0.13], [0.075, 0.3], [0.12, 0.45], [0.2, 0.54], [0, 0.55]], 24, 24), wood(5, ...DARK));
  return whole(p, 1.67, 0.62, 0.007);
}
function plate() {
  const p = new Painting(), rng = createRng(5);
  p.add(turned([[0, 0], [0.13, 0], [0.16, 0.012], [0.235, 0.04], [0.24, 0.048], [0.16, 0.026], [0, 0.018]], 48, 24), (q, c) => (Math.hypot(q.x, q.z) > 0.2 && Math.hypot(q.x, q.z) < 0.222 ? c.set("#3f78a8") : c.set("#fbf3e2")), { line: 0.7 });
  for (let i = 0; i < 26; i++) { const a = rng.range(0, 7), r = rng.next() ** 0.6 * 0.15, s = rng.range(0.005, 0.017); p.add(bead, i % 3 ? "#c98a45" : "#a5642c", { line: 0 }, [Math.cos(a) * r, 0.026 + s * 0.6, Math.sin(a) * r], [a, a, 0], [s * 1.3, s, s]); }
  for (let i = 0; i < 9; i++) { const a = rng.range(-0.3, 1.1), r = rng.range(0.27, 0.42), s = rng.range(0.005, 0.012); p.add(bead, "#b87838", { line: 0 }, [Math.cos(a) * r, s, Math.sin(a) * r], [0, a, 0], s); }
  return whole(p, 0.66, 0.1, 0.004);
}
function slice() {
  const p = new Painting(), edge = (k: number) => (u: number): [number, number] => { const a = u * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), r = 0.135 * k / Math.max(Math.abs(x), Math.abs(y)) ** 0.72; return [x * r * (y > 0.35 ? 1.1 : 0.98), y * r]; };
  p.add(pillow(edge(1), 0.02, undefined, 72, 16), (q, c) => ramp(c, 0.5 + 0.5 * Math.sin(q.x * 30 + q.y * 17), "#9a5524", "#b56d30"));
  p.add(pillow(edge(0.88), 0.03, undefined, 72, 24), (q, c) => ramp(c, 1.15 - Math.hypot(q.x, q.y) * 6 + 0.1 * Math.sin(q.x * 160) * Math.sin(q.y * 140), "#c98440", "#e9b768", "#f8dfa2"), { line: 0 });
  return whole(p, 0.31, 0.31, 0.005);
}
function crumbs() {
  const p = new Painting(), rng = createRng(11);
  for (let i = 0; i < 30; i++) { const s = rng.range(0.005, 0.014), x = rng.range(-0.15, 0.15), y = rng.range(-0.12, 0.1); p.add(ball, i % 3 ? "#d99a4e" : "#a5642c", { line: 0.6 }, [x, y, -x * x * 1.6], [i, i, 0], [s * 1.3, s, s]); }
  return whole(p, 0.27, 0.22, 0.003);
}
/** A silver candlestick with three candles for a royal table. */
function candles() {
  const p = new Painting(), tin = (q: Vector3, c: Color) => ramp(c, 0.5 + q.x * 6 + q.y, "#8a7a4a", "#d8bd6a", "#fff0b0");
  p.add(turned([[0.09, 0], [0.085, 0.015], [0.02, 0.04], [0.016, 0.16], [0.028, 0.2], [0, 0.21]], 24, 24), tin);
  for (const x of [-0.13, 0, 0.13]) { if (x) p.add(new TorusGeometry(0.065, 0.011, 8, 20, Math.PI), tin, {}, [x / 2, 0.19, 0], [Math.PI, 0, 0]); p.add(new CylinderGeometry(0.03, 0.02, 0.025, 16), tin, {}, [x, 0.2, 0]); p.add(new CylinderGeometry(0.017, 0.017, 0.15, 14, 6), (q, c) => ramp(c, q.y * 6 + 0.5, "#eadcc0", "#fffaf0"), { line: 0.6 }, [x, 0.285, 0]); }
  return whole(p, 0.32, 0.36, 0.004);
}
/** A royal banner: blue with a gold biscuit. */
function banner() {
  const p = new Painting();
  p.add(new BoxGeometry(0.72, 1.7, 0.03, 18, 30, 1), (q, c) => (Math.abs(q.x) > 0.31 || q.y < -0.78 ? c.set("#e9bd4a") : ramp(c, 0.5 + 0.4 * Math.sin(q.x * 22), "#2b3f9c", "#3f59c4")), {}, [0, 0, 0]);
  p.add(new CylinderGeometry(0.21, 0.21, 0.05, 28, 1), "#e9bd4a", {}, [0, 0.18, 0.02], [Math.PI / 2, 0, 0]);
  for (const [x, y] of [[0, 0.02], [0.09, 0.1], [-0.09, 0.09], [0.06, -0.09], [-0.07, -0.08]]) p.add(ball, "#7a4a24", { line: 0 }, [x, 0.18 + y, 0.05], [0, 0, 0], 0.028);
  return whole(p, 0.72, 1.7, 0.007);
}
function shelf(items: string[]) {
  const p = new Painting();
  p.add(new BoxGeometry(1.7, 0.06, 0.3, 12, 1, 3), wood(2, ...PINE), {}, [0, 0, 0]);
  for (const x of [-0.7, 0.7]) p.add(new BoxGeometry(0.06, 0.2, 0.2, 1, 3, 3), wood(x, ...DARK), {}, [x, -0.12, 0]);
  return { board: whole(p, 1.7, 0.25, 0.007), things: items.map((k) => lit((paintedItems as Record<string, () => Group>)[k]())) };
}
function lamp() {
  const p = new Painting();
  p.add(turned([[0.05, 0.3], [0.07, 0.27], [0.12, 0.2], [0.36, 0.02], [0.37, 0]], 40, 20), "#2f6b5a", {}, [0, 0, 0]);
  return whole(p, 0.74, 0.3, 0.006);
}
const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
};
const soft = picture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.45, "rgba(255,255,255,.42)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
/** Breath on the glass, with a heart drawn in it. */
const breath = picture(512, 512, (g) => {
  const r = g.createRadialGradient(256, 270, 40, 256, 270, 250); r.addColorStop(0, "rgba(214,232,245,.93)"); r.addColorStop(0.65, "rgba(205,226,242,.8)"); r.addColorStop(1, "rgba(200,222,240,0)"); g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = "destination-out"; g.lineWidth = 30; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.92)";
  g.beginPath(); g.moveTo(256, 382); g.bezierCurveTo(110, 285, 135, 150, 205, 160); g.bezierCurveTo(240, 165, 254, 198, 257, 214); g.bezierCurveTo(264, 190, 285, 160, 325, 166); g.bezierCurveTo(392, 178, 395, 292, 256, 386); g.stroke();
  g.lineWidth = 9; for (const [x, y, l] of [[212, 366, 70], [300, 352, 92], [256, 392, 60]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + l); g.stroke(); }
});

const W = 1.15, H = 1.25;
function Pane() {
  const rain = useRef<Group>(null), sky = useRef<Mesh>(null);
  const drops = useMemo(() => { const r = createRng(9); return Array.from({ length: 46 }, () => [r.range(-W / 2, W / 2), r.next(), r.range(1.6, 2.6), r.range(0.07, 0.17)]); }, []);
  const frame = useMemo(() => {
    const p = new Painting();
    for (const s of [-1, 1]) { p.add(new BoxGeometry(0.09, H + 0.14, 0.12, 1, 14, 1), wood(s, ...DARK), {}, [s * (W / 2 + 0.02), 0, 0]); p.add(new BoxGeometry(W + 0.2, 0.09, 0.14, 14, 1, 1), wood(s + 4, ...DARK), {}, [0, s * (H / 2 + 0.02), 0]); }
    p.add(new BoxGeometry(0.045, H, 0.06, 1, 12, 1), wood(8, ...DARK)); p.add(new BoxGeometry(W, 0.045, 0.06, 12, 1, 1), wood(9, ...DARK), {}, [0, 0.12, 0]);
    return whole(p, W + 0.2, H + 0.14, 0.006);
  }, []);
  useFrame(() => {
    const f = flashAt(now.t), at = now.shot * 1.37 + now.t;
    (sky.current!.material as MeshBasicMaterial).color.set("#24406e").lerp(new Color("#dfeaff"), f);
    rain.current!.children.forEach((d, i) => { const [, y, v] = drops[i]; d.position.y = H / 2 - ((y * H + at * v) % H); });
  });
  return (
    <group position={[-0.68, 1.98, -2.37]}>
      <mesh ref={sky}><planeGeometry args={[W, H]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <group ref={rain} position-z={0.01}>{drops.map(([x, , , l], i) => <mesh key={i} position-x={x} rotation-z={-0.08}><planeGeometry args={[0.007, l]} /><meshBasicMaterial color="#9fc0ea" transparent opacity={0.5} /></mesh>)}</group>
      <mesh position={[0, -0.05, 0.02]}><planeGeometry args={[1.08, 1.08]} /><meshBasicMaterial map={breath} transparent toneMapped={false} /></mesh>
      <primitive object={frame} position-z={0.04} />
    </group>
  );
}

/** Flour and crumbs, where the slap lands. */
function Burst() {
  const g = useRef<Group>(null), bits = useMemo(() => { const r = createRng(21); return Array.from({ length: 46 }, (_, i) => ({ x: r.range(-0.35, 1.3), y: r.range(-0.2, 1.5), z: r.range(-0.7, 1.1), s: i < 14 ? r.range(0.12, 0.26) : r.range(0.008, 0.022), dust: i < 14 })); }, []);
  useFrame(() => {
    const d = now.at - HIT; g.current!.visible = SHOTS[now.shot].name.startsWith("slap") && d >= 0;
    if (!g.current!.visible) return;
    g.current!.children.forEach((c, i) => {
      const b = bits[i], k = b.dust ? 0.28 * (1 - Math.exp(-d * 7)) : d;
      c.position.set(b.x * k, b.y * k - (b.dust ? 0 : 2.6 * d * d), b.z * k);
      if (b.dust) { c.scale.setScalar(b.s * (0.6 + d * 1.5)); (c as Sprite).material.opacity = 0.6 * Math.exp(-d * 3); } else c.rotation.set(d * 9 + i, d * 7, 0);
    });
  });
  return <group ref={g} position={[0.18, 0.78, 1.45]}>{bits.map((b, i) => (b.dust ? <sprite key={i}><spriteMaterial map={soft} transparent depthWrite={false} color="#fff3dc" /></sprite> : <mesh key={i} scale={b.s}><boxGeometry /><meshStandardMaterial color={i % 2 ? "#e0a558" : "#a9622c"} /></mesh>))}</group>;
}

/** Where Regal's front is: how high, and how far forwards. */
const CHEST: V3 = [0, 0.4, 0.3];
function Room() {
  const things = useMemo(() => {
    const rng = createRng(3), floor = new Painting(), wall = new Painting();
    for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) floor.add(new BoxGeometry(0.385, 0.05, 2.98, 3, 1, 16), wood(rng.next() * 9, "#5a3427", "#7a4a34", "#94603f"), { line: 0.01 }, [-3 + i * 0.4, -0.025, -3.4 + k * 3 + (i % 2) * 1.2]);
    for (let i = 0; i < 14; i++) wall.add(new BoxGeometry(0.44, 5, 0.05, 2, 20, 1), wood(rng.next() * 9, ...WALL), { line: 0.3 }, [-2.95 + i * 0.455, 2.5, 0]);
    wall.add(new BoxGeometry(6.6, 0.1, 0.1, 30, 1, 1), wood(1, ...DARK), {}, [0, 1.12, 0.05]); wall.add(new BoxGeometry(6.6, 0.22, 0.09, 30, 2, 1), wood(2, ...DARK), {}, [0, 0.11, 0.04]);
    return { floor: whole(floor, 6.4, 0, 0.001), wall: whole(wall, 6.6, 5, 0.004), table: table(), plate: plate(), candles: candles(), crumbs: crumbs(), flag: banner(), low: shelf(["honey", "berry", "acorn"]), high: shelf(["fizzy_pop", "honey", "chili"]), lamp: lamp() };
  }, []);
  const flames = useRef<Group>(null);
  useFrame(() => {
    const p = SHOTS[now.shot].parts.regal, t = now.t;
    const bare = /bake|oven|stand/.test(SHOTS[now.shot].name); things.table.visible = things.plate.visible = things.candles.visible = flames.current!.visible = !bare; // close on somebody behind the table
    things.crumbs.visible = !!SHOTS[now.shot].crumbs;
    if (p) { const f = p.turn ?? 0; things.crumbs.position.set(p.at[0] + Math.sin(f) * CHEST[2], CHEST[1], p.at[2] + Math.cos(f) * CHEST[2]); things.crumbs.rotation.y = f; }
    flames.current!.children.forEach((c, i) => { c.scale.set(1 + 0.12 * Math.sin(t * 19 + i * 2), 1.9 + 0.35 * Math.sin(t * 13 + i * 5), 1); });
  });
  return (
    <>
      <primitive object={things.floor} position={[0, 0, 0.4]} rotation-x={0} />
      <primitive object={things.wall} position={[0, 2.5, -2.45]} />
      <primitive object={things.table} position={[0, 0.3, 0]} />
      <primitive object={things.plate} position={[-0.12, 0.625, 0.18]} />
      <primitive object={things.candles} position={[0.36, 0.78, -0.05]} />
      <group ref={flames} position={[0.36, 0.985, -0.05]}>{[-0.13, 0, 0.13].map((x) => <mesh key={x} position-x={x}><sphereGeometry args={[0.013, 12, 10]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>)}</group>
      <primitive object={things.flag} position={[-1.72, 2.05, -2.36]} />
      <primitive object={things.crumbs} />
      {([["low", 1.75], ["high", 2.55]] as const).map(([k, y]) => <group key={k} position={[0.95, y, -2.25]}><primitive object={things[k].board} />{things[k].things.map((o, i) => <primitive key={i} object={o} position={[-0.55 + i * 0.55, 0.23, 0.02]} rotation-y={i - 1} scale={0.38} />)}</group>)}
      <Pane />
      <primitive object={things.lamp} position={[0, 2.75, 0]} />
    </>
  );
}

/** After everyone has moved: the slice goes where the paw or the cheek is. */
function Slice() {
  const it = useMemo(slice, []);
  useFrame(() => { it.visible = bread.on; it.position.copy(bread.at); it.quaternion.copy(bread.way); });
  return <primitive object={it} />;
}

function Lights() {
  const spot = useRef<SpotLight>(null), glow = useRef<PointLight>(null), sky = useRef<HemisphereLight>(null), bolt = useRef<DirectionalLight>(null), bulb = useRef<Mesh>(null), beam = useRef<Mesh>(null), front = useRef<DirectionalLight>(null), moon = useRef<DirectionalLight>(null);
  useFrame(() => {
    const t = now.t, f = flashAt(t), on = 1, flicker = on * (1 - 0.05 * Math.max(0, Math.sin(now.shot * 9 + t * 23)));
    spot.current!.intensity = 62 * flicker; glow.current!.intensity = 2.2 * flicker; front.current!.intensity = SHOTS[now.shot].name === "royal" ? 2.3 : 0.85; moon.current!.intensity = on ? 0.9 : 0.75;
    sky.current!.intensity = 0.2 + 0.35 * on + f * 0.8; bolt.current!.intensity = f * 5;
    bulb.current!.visible = on > 0;
    beam.current!.visible = /gasp|cough/.test(SHOTS[now.shot].name);
  });
  return (
    <>
      <hemisphereLight ref={sky} args={["#7f9bd8", "#5a3a3a", 0.5]} />
      <spotLight ref={spot} position={[0.4, 4.4, 2.6]} angle={0.62} penumbra={0.75} color="#ffd9a0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={5} />
      <pointLight ref={glow} position={[0, 1.7, 0.4]} color="#ffb870" distance={6} />
      <directionalLight ref={front} position={[-1.5, 2.6, 6]} color="#ffe6cc" />
      <directionalLight ref={moon} position={[-3, 3.4, -3]} color="#7fb0ff" />
      <directionalLight ref={bolt} position={[-2.5, 4, 3]} color="#cfe0ff" />
      <mesh ref={bulb} position={[0, 2.66, 0]}><sphereGeometry args={[0.085, 20, 16]} /><meshBasicMaterial color="#fff2cf" toneMapped={false} /></mesh>
      <mesh ref={beam} position={[0, 1.65, 0]}><cylinderGeometry args={[0.33, 1.15, 2.0, 48, 1, true]} /><meshBasicMaterial color="#ffcf8a" transparent opacity={0.045} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} /></mesh>
      <mesh position={[0, 4.4, 0]}><cylinderGeometry args={[0.012, 0.012, 2.8, 6]} /><meshBasicMaterial color="#1c1216" /></mesh>
    </>
  );
}

function Camera() {
  const { camera, advance, gl } = useThree();
  useEffect(() => { Object.assign(window, { shots: SHOTS.map((s) => [s.name, s.long]), step: (shot: number, t: number) => { now.shot = shot; now.t = t; bread.on = false; advance(performance.now() / 1000); }, drawn: () => gl.info.render.triangles }); }, [advance, gl]);
  useFrame(() => {
    const s = SHOTS[now.shot], u = ease(0, s.long, now.t) * 0.4 + (now.t / s.long) * 0.6, c = camera as PerspectiveCamera;
    c.position.set(...mix(s.from, s.to, u)); c.lookAt(...mix(s.look, s.lookTo, u));
    // A little off level, as if someone is holding it.
    c.rotateZ(Math.sin(now.shot * 2.1) * 0.02); c.position.x += Math.sin(now.t * 1.1 + now.shot) * 0.008; c.position.y += Math.sin(now.t * 1.7) * 0.006;
    const near = s.punch ? (now.t >= s.punch[1] ? 0.62 : now.t >= s.punch[0] ? 0.8 : 1) : 1, jolt = s.punch ? Math.max(...s.punch.map((p) => (now.t < p ? 0 : Math.exp(-(now.t - p) * 9)))) : s.name.startsWith("slap") && now.at >= HIT ? Math.exp(-(now.at - HIT) * 12) : 0;
    c.rotateZ(Math.sin(now.t * 90) * 0.02 * jolt); c.position.y += Math.sin(now.t * 77) * 0.02 * jolt;
    c.fov = s.fov * near; c.updateProjectionMatrix();
  }, -1);
  return null;
}
function Everyone() {
  useEffect(() => { Object.assign(window, { everyone: true }); }, []);
  return <>{(Object.keys(CAST) as Who[]).map((w) => <Actor key={w} who={w} />)}</>;
}
createRoot(document.getElementById("root")!).render(
  <Canvas shadows="soft" frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 36, near: 0.05, far: 40 }} scene={{ background: new Color("#0d1220") }}>
    <Camera /><Lights /><Room />
    <Burst />
    <Suspense fallback={null}><Everyone /><Slice /></Suspense>
  </Canvas>,
);
