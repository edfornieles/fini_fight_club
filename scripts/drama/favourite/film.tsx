/** Draws THE FAVOURITE. window.step(shot, seconds, samples) draws one moment. The lens is real: the picture is the mean of many cameras spread over the opening, all looking at the sharp point. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, AnimationClip, AnimationMixer, BoxGeometry, CanvasTexture, CapsuleGeometry, Color, type DirectionalLight, DoubleSide, type Group, HalfFloatType, type HemisphereLight, LinearFilter, type Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D,
  OrthographicCamera, type PerspectiveCamera, PlaneGeometry, type PointLight, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SkinnedMesh, type SpotLight, SphereGeometry, SRGBColorSpace, Mesh as M3, Vector3, WebGLRenderTarget,
} from "three";
import { FiniModel } from "../../../src/components/three/FiniModel";
import { FACE_EXPRESSIONS } from "../../../src/lib/faceExpressions";
import { createRng } from "../../../src/game/rng";
import { CAST, type Face, type Hand, SHOTS, type V3, type Who } from "./episode";

const now = { shot: 0, t: 0, samples: 1 };
const shot = () => SHOTS[now.shot];
const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a || 1))); return u * u * (3 - 2 * u); };
const mix = (a: V3, b: V3 | undefined, u: number): V3 => (b ? [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] : a);
const part = () => ease(0, shot().long, now.t);

// ---- Faces, drawn in the same blocks as the Finiboos' own
const sheet = (n: string) => { const i = new Image(); i.src = `/face/${n}.png`; return i; };
const mouths = sheet("mouth"), PX = 9;
const known = new Map<string, CanvasTexture>();
function paint(root: Object3D, f: Face) {
  const lid = Math.round(f.lid ?? 0), gx = Math.round((f.look?.[0] ?? 0) * 2), gy = Math.round((f.look?.[1] ?? 0) * 2), wet = Math.round(f.wet ?? 0), brow = Math.round(f.brow ?? 0), high = Math.round(f.high ?? 0);
  const key = [lid, gx, gy, wet, brow, high, f.mouth].join();
  if (root.userData.face === key || !mouths.complete) return;
  root.traverse((o) => {
    const m = o as Mesh, list = m.isMesh ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    list.forEach((mat) => {
      const s = mat as MeshStandardMaterial; if (s?.name !== "faceMesh" || !s.map) return;
      const own = (s.userData.own ??= s.map) as CanvasTexture, img = own.image as HTMLImageElement, id = `${own.uuid}:${key}`;
      let tex = known.get(id);
      if (!tex) {
        const c = document.createElement("canvas"), k = 2; c.width = c.height = 512 * k; const g = c.getContext("2d")!; g.imageSmoothingEnabled = false; g.scale(k, k); g.drawImage(img, 0, 0, 512, 512);
        const box = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w * PX, h * PX); };
        const [bx, by, bw, bh] = FACE_EXPRESSIONS.bands.brows, [ex, ey, ew, eh] = FACE_EXPRESSIONS.bands.eyes; g.clearRect(bx, by, bw, bh); g.clearRect(ex, ey, ew, eh);
        for (const [x0, inner] of [[81, 1], [370, -1]]) {
          const y0 = 185;
          for (let r = lid; r < 7; r++) { const e = r === 0 || r === 6 ? 1 : 0; box(x0 + e * PX, y0 + r * PX, 8 - 2 * e, 1, "#111014"); }
          const px = x0 + (3 + gx) * PX, py = y0 + Math.max(lid + 1, Math.min(4, 2 + gy)) * PX;
          box(px, py, 2, Math.min(2, 6 - lid), "#ffffff");
          if (wet) { box(x0 + 1 * PX, y0 + 5 * PX, 6, 1, "#7fb2e8"); box(x0 + 2 * PX, y0 + 6 * PX, 4, 1, "#cfe6ff"); if (wet > 1) box(px + 3 * PX, py + PX, 1, 1, "#dcecff"); }
          for (let i = 0; i < 6; i++) { const u = inner > 0 ? i : 5 - i; box(x0 + (1 + i) * PX, 154 - high * 6 - Math.round((u - 2.5) * brow * 0.55) * PX * 0.7, 1, 1, "#161418"); }
        }
        const i = FACE_EXPRESSIONS.mouth.indexOf(f.mouth as "own"), [x, y, w, h] = FACE_EXPRESSIONS.bands.mouth; if (i > 0) { g.clearRect(x, y, w, h); g.drawImage(mouths, 0, i * h, w, h, x, y, w, h); }
        tex = new CanvasTexture(c); tex.flipY = own.flipY; tex.colorSpace = own.colorSpace; tex.anisotropy = 8; known.set(id, tex);
      }
      s.map = tex; s.needsUpdate = true;
    });
  });
  root.userData.face = key;
}

// ---- Bones
const a = new Vector3(), b = new Vector3(), turn = new Quaternion(), world = new Quaternion(), above = new Quaternion(), spin = new Quaternion();
function aim(bone: Object3D, next: Object3D, x: number, y: number, z: number, much: number) {
  bone.updateWorldMatrix(true, false); next.updateWorldMatrix(false, false);
  a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  turn.setFromUnitVectors(a, b.set(x, y, z).normalize()).slerp(spin.identity(), 1 - much);
  bone.getWorldQuaternion(world).premultiply(turn); bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world)); bone.updateMatrixWorld(true);
}
function lean(bone: Object3D, axis: V3, by: number) {
  if (!by) return; bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(world).premultiply(spin.setFromAxisAngle(a.set(...axis).normalize(), by)); bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(world)); bone.updateMatrixWorld(true);
}
/** The place on the skin that shows a point of the face picture, so that a tear can run down it. */
type Skin = { mesh: Mesh; i: [number, number, number]; w: V3 };
function onFace(root: Object3D, u: number, v: number): Skin | null {
  let found: Skin | null = null;
  root.traverse((o) => {
    const m = o as Mesh; if (found || !m.isMesh || !m.geometry.index || !m.geometry.attributes.uv) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material]; if (!mats.some((x) => x.name === "faceMesh")) return;
    const uv = m.geometry.attributes.uv, ix = m.geometry.index;
    for (let k = 0; k < ix.count; k += 3) {
      const [p, q, r] = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)], x0 = uv.getX(p), y0 = uv.getY(p), x1 = uv.getX(q) - x0, y1 = uv.getY(q) - y0, x2 = uv.getX(r) - x0, y2 = uv.getY(r) - y0, d = x1 * y2 - x2 * y1; if (!d) continue;
      const s = ((u - x0) * y2 - x2 * (v - y0)) / d, t = (x1 * (v - y0) - (u - x0) * y1) / d;
      if (s >= 0 && t >= 0 && s + t <= 1) { found = { mesh: m, i: [p, q, r], w: [1 - s - t, s, t] }; return; }
    }
  });
  return found;
}
const corner = new Vector3();
function where({ mesh, i, w }: Skin, out: Vector3) { out.set(0, 0, 0); i.forEach((n, k) => { mesh.getVertexPosition(n, corner); out.addScaledVector(corner, w[k]); }); return out.applyMatrix4(mesh.matrixWorld); }

function Actor({ who }: { who: Who }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null), drops = useRef<Group>(null), path = useRef<(Skin | null)[] | null>(null), player = useRef<{ mixer: AnimationMixer; stand: ReturnType<AnimationMixer["clipAction"]> } | null>(null);
  const file = useGLTF("/anim/fin_neutral_idle.glb") as unknown as { animations: AnimationClip[] };
  useEffect(() => { g.current!.traverse((o) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); }, []);
  useFrame(() => {
    const p = shot().parts[who], t = now.t, r = rig.current; g.current!.visible = drops.current!.visible = !!p; if (!p || !r?.parent) return;
    if (!player.current) { const mixer = new AnimationMixer(r), clip = file.animations[0].clone(); clip.tracks = clip.tracks.filter((x) => !/_Ctrl\./.test(x.name)); const stand = mixer.clipAction(clip); stand.play(); player.current = { mixer, stand }; }
    const { mixer, stand } = player.current; stand.time = ((p.from ?? 0) + t * 0.45) % stand.getClip().duration; mixer.update(0);
    const face = p.turn ?? 0; g.current!.position.set(...mix(p.at, p.to, part())); g.current!.rotation.set(0, face, 0); g.current!.updateMatrixWorld(true);
    const head = r.getObjectByName("Fin_Bone_Head"); if (head) { lean(head, [Math.cos(face), 0, -Math.sin(face)], p.tilt ?? 0); lean(head, [Math.sin(face), 0, Math.cos(face)], p.roll ?? 0); }
    if (p.arms) { const k = ease(p.arms[0], p.arms[1], t); for (const [side, s] of [["L", 1], ["R", -1]] as const) { const x = s * 0.45, x2 = x * Math.cos(face) + 0.5 * Math.sin(face), z = -x * Math.sin(face) + 0.5 * Math.cos(face), get = (n: string) => r.getObjectByName(`Fin_Bone_${n}_${side}`)!; get("UpperArm").scale.setScalar(1 + 0.25 * k); aim(get("UpperArm"), get("ForeArm"), x2, 0.9, z, k); aim(get("ForeArm"), get("Hand"), x2 * 0.5, 1, z, k); } }
    else for (const s of ["L", "R"]) r.getObjectByName(`Fin_Bone_UpperArm_${s}`)?.scale.setScalar(1);
    let f = p.face; for (const [at, next] of p.then ?? []) if (t >= at) f = next; paint(r, f);
    path.current ??= Array.from({ length: 9 }, (_, i) => onFace(r, 0.262 - i * 0.004, 0.5 + i * 0.032));
    const run = p.tear ? ease(p.tear[0], p.tear[1], t) : 0;
    r.updateMatrixWorld(true);
    drops.current!.children.forEach((d, i) => { const s = path.current![i]; d.visible = !!p.tear && t > p.tear[0] && !!s && i / 8 <= run; if (d.visible) { where(s!, d.position); d.scale.setScalar(i === Math.floor(run * 8) ? 1.35 : 0.62); } });
  });
  return <><group ref={g}><FiniModel tokenId={CAST[who]} mood="happy" clip="fin_happy_idle" timeScale={0} compact rigRef={rig} /></group>
    <group ref={drops}>{Array.from({ length: 9 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.026, 20, 16]} /><meshPhysicalMaterial color="#cfe8ff" roughness={0.04} transmission={0} clearcoat={1} emissive="#7fb4e8" emissiveIntensity={0.35} transparent opacity={0.85} /></mesh>)}</group></>;
}

// ---- Cloth and wood
const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, x = 1, y = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 8; return t; };
const knit = (x: number, y: number) => { const t = picture(64, 64, (g) => { g.fillStyle = "#555"; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.strokeStyle = "#eee"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(i * 16 + 2, j * 16 + 2); g.lineTo(i * 16 + 8, j * 16 + 13); g.lineTo(i * 16 + 14, j * 16 + 2); g.stroke(); } }, x, y); t.colorSpace = ""; return t; };
const soft = picture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(0.3, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const boards = picture(1024, 1024, (g) => { const r = createRng(4); for (let i = 0; i < 8; i++) { const l = r.range(26, 38); g.fillStyle = `hsl(${r.range(20, 27)} 42% ${l}%)`; g.fillRect(i * 128, 0, 126, 1024); for (let k = 0; k < 60; k++) { g.strokeStyle = `hsla(20,45%,${r.range(12, 30)}%,.25)`; g.lineWidth = r.range(0.5, 2.5); const x = i * 128 + r.range(3, 122); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r.range(-9, 9), 340, x + r.range(-9, 9), 680, x, 1024); g.stroke(); } g.fillStyle = "#150c08"; g.fillRect(i * 128 + 126, 0, 2, 1024); } }, 2, 2);
const paper = picture(512, 512, (g) => { g.fillStyle = "#58658a"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#e9cf8e"; for (const [x, y] of [[128, 128], [384, 384]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const q = (i * Math.PI) / 5, d = i % 2 ? 10 : 24; g.lineTo(x + Math.sin(q) * d, y - Math.cos(q) * d); } g.fill(); } }, 9, 6);
const wool = { red: new MeshStandardMaterial({ color: "#a83a34", roughness: 0.95, bumpMap: knit(6, 6), bumpScale: 3 }), coat: new MeshStandardMaterial({ color: "#26314a", roughness: 1, bumpMap: knit(18, 18), bumpScale: 1.2 }), cuff: new MeshStandardMaterial({ color: "#a83a34", roughness: 0.95, bumpMap: knit(16, 4), bumpScale: 3 }) };

/** A knitted glove, hanging down from the wrist with the palm turned to the middle. */
function Glove({ i }: { i: number }) {
  const g = useRef<Group>(null), joints = useRef<Group[]>([]);
  useFrame(() => {
    const h: Hand | undefined = shot().hands?.[i]; g.current!.visible = !!h; if (!h) return;
    g.current!.position.set(...mix(h.at, h.to, part())); g.current!.rotation.set(...h.turn); g.current!.scale.set(h.side, 1, 1);
    joints.current.forEach((j, n) => { j.rotation.z = (n % 3 === 0 ? 0.1 : 0.55) * -h.close - 0.06; });
  });
  const finger = (k: number, x: number, y: number, z: number, lengths: number[], r: number, spread: number, across = 0) => (
    <group key={k} position={[x, y, z]} rotation={[spread, 0, across]}><group ref={(o) => { if (o) joints.current[k * 3] = o; }}>
      <mesh position-y={-lengths[0] / 2} material={wool.red} castShadow receiveShadow><capsuleGeometry args={[r, lengths[0], 8, 20]} /></mesh>
      <group position-y={-lengths[0]} ref={(o) => { if (o) joints.current[k * 3 + 1] = o; }}><mesh position-y={-lengths[1] / 2} material={wool.red} castShadow receiveShadow><capsuleGeometry args={[r * 0.96, lengths[1], 8, 20]} /></mesh>
        <group position-y={-lengths[1]} ref={(o) => { if (o) joints.current[k * 3 + 2] = o; }}><mesh position-y={-lengths[2] / 2} material={wool.red} castShadow receiveShadow><capsuleGeometry args={[r * 0.9, lengths[2], 8, 20]} /></mesh></group></group></group></group>);
  return (
    <group ref={g}>
      <mesh position={[0, -0.3, 0]} scale={[0.16, 0.36, 0.29]} material={wool.red} castShadow receiveShadow><sphereGeometry args={[1, 40, 30]} /></mesh>
      {[-0.2, -0.07, 0.07, 0.19].map((z, k) => finger(k, 0, -0.55, z, [0.2, 0.16, 0.12].map((l) => l * (k === 0 ? 0.8 : k === 3 ? 0.92 : 1.05)), 0.077, (1.5 - k) * 0.05))}
      {finger(4, -0.03, -0.2, 0.24, [0.17, 0.14, 0.09], 0.085, -0.7, -0.35)}
      <mesh position={[0, 0.08, 0]} scale={[0.85, 1, 1.05]} material={wool.cuff} castShadow><cylinderGeometry args={[0.25, 0.21, 0.26, 32]} /></mesh>
      <mesh position={[0.12, 1.9, 0.05]} rotation-z={-0.07} scale={[0.9, 1, 1.05]} material={wool.coat} castShadow><cylinderGeometry args={[0.55, 0.34, 3.5, 40, 1]} /></mesh>
    </group>);
}

function Room() {
  const flame = useRef<Group>(null), candle = useRef<Group>(null), snow = useRef<Group>(null), leaf = useRef<Mesh>(null), glow = useRef<Mesh>(null), boots = useRef<Group>(null), shoulder = useRef<Group>(null), flakes = useRef<Group>(null), smoke = useRef<Group>(null), motes = useRef<Group>(null);
  const fall = useMemo(() => { const r = createRng(9); return Array.from({ length: 150 }, () => [r.range(-3, 3), r.next(), r.range(-0.9, 0), r.range(0.02, 0.06), r.range(0.05, 0.11)]); }, []);
  const bits = useMemo(() => { const r = createRng(3); return Array.from({ length: 16 }, () => [r.range(-0.7, 0.8), r.next(), r.range(-0.75, -0.2), r.range(0.012, 0.032)]); }, []);
  const dust = useMemo(() => { const r = createRng(13); return Array.from({ length: 34 }, () => [r.range(-1.4, 2), r.range(0.2, 2.6), r.range(-1, 2), r.range(0.006, 0.014)]); }, []);
  const opening = () => { const [x, y] = shot().door; return x + (y - x) * ease(0, shot().long * 0.8, now.t); };
  useFrame(() => {
    const t = now.t, s = shot(), open = opening();
    candle.current!.visible = !/over|long/.test(s.name); const lit = !!s.candle, u = Math.sin(t * 19) * 0.08 + Math.sin(t * 31) * 0.05; flame.current!.visible = lit; flame.current!.scale.set(1 - u * 0.4, 1 + u, 1); smoke.current!.visible = !lit;
    snow.current!.children.forEach((c, i) => { const [x, y, z, , v] = fall[i]; c.position.set(x + Math.sin(t + i) * 0.08, 6.4 - ((y * 6.4 + (t + now.shot * 2) * v * 6) % 6.4), z); });
    leaf.current!.position.x = 3.4 - open * 0.0; leaf.current!.scale.x = Math.max(0.001, 1 - open); leaf.current!.position.x = 0.5 + 5 * 0.5 + (5 * open) / 2; // the door slides away from the frame
    glow.current!.visible = true; boots.current!.visible = !!s.boots; shoulder.current!.visible = !!s.shoulder; if (s.shoulder) shoulder.current!.position.set(...s.shoulder);
    flakes.current!.visible = !!s.flakes; const f = s.parts.floss; if (f && s.flakes) { const p = mix(f.at, f.to, part()); flakes.current!.position.set(p[0], p[1] - 0.15, p[2]); flakes.current!.children.forEach((c, i) => { const [x, y, z] = bits[i]; c.position.set(x + Math.sin(t * 1.3 + i) * 0.05, 1.5 - ((y * 1.7 + t * 0.22) % 1.7), z); c.rotation.set(t + i, t * 0.7 + i, 0); }); }
    motes.current!.children.forEach((c, i) => { const [x, y, z] = dust[i]; c.position.set(x + Math.sin(t * 0.4 + i) * 0.1, y + Math.sin(t * 0.3 + i * 2) * 0.1, z); });
  });
  const wood = useMemo(() => new MeshStandardMaterial({ color: "#d9d2c4", roughness: 0.6 }), []), wall = useMemo(() => new MeshStandardMaterial({ map: paper, roughness: 0.95 }), []);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[18, 18]} /><meshStandardMaterial map={boards} roughness={0.5} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-0.4, 0.012, 0.3]} receiveShadow><circleGeometry args={[2.7, 80]} /><meshStandardMaterial color="#c9b69a" roughness={1} bumpMap={knit(26, 26)} bumpScale={4} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-0.4, 0.016, 0.3]}><ringGeometry args={[2.3, 2.45, 80]} /><meshStandardMaterial color="#8c4a4a" roughness={1} /></mesh>
      {/* Behind: papered wall either side of a tall window with snow outside */}
      <mesh position={[-6.2, 4, -4]} material={wall}><planeGeometry args={[6, 8]} /></mesh><mesh position={[5.6, 4, -4]} material={wall}><planeGeometry args={[6, 8]} /></mesh>
      {[-6.2, 5.6].map((x) => <mesh key={x} position={[x, 0.35, -3.95]} material={wood}><boxGeometry args={[6, 0.7, 0.12]} /></mesh>)}
      <mesh position={[-0.3, 3.4, -5.4]}><planeGeometry args={[9, 8]} /><meshBasicMaterial map={picture(8, 256, (g) => { const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, "#0c1d44"); r.addColorStop(0.55, "#274a86"); r.addColorStop(1, "#7ea2d6"); g.fillStyle = r; g.fillRect(0, 0, 8, 256); })} toneMapped={false} /></mesh>
      <group ref={snow} position={[-0.3, 0, -4.4]}>{fall.map(([, , , r], i) => <mesh key={i}><sphereGeometry args={[r, 8, 6]} /><meshBasicMaterial color="#cfe0ff" /></mesh>)}</group>
      <mesh position={[6.5, 4, 1.5]} rotation-y={-Math.PI / 2} material={wall}><planeGeometry args={[11, 8]} /></mesh>
      {[-3.2, -1.25, 0.7, 2.6].map((x) => <mesh key={x} position={[x, 3.6, -4]} material={wood}><boxGeometry args={[0.14, 7.2, 0.18]} /></mesh>)}
      {[0.3, 2.5, 4.7].map((y) => <mesh key={y} position={[-0.3, y, -4]} material={wood}><boxGeometry args={[6, y < 1 ? 0.6 : 0.12, 0.18]} /></mesh>)}
      {[-3.35, 2.75].map((x) => <group key={x}>{Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[x + (i - 2.5) * 0.17, 3.6, -3.75 + (i % 2) * 0.08]}><cylinderGeometry args={[0.13, 0.15, 7.3, 14]} /><meshStandardMaterial color="#8d4f55" roughness={1} /></mesh>)}</group>)}
      {/* The bed, with its blanket */}
      <group position={[-2.35, 0, -1.7]} rotation-y={0.4}>{[0, 1, 2, 3].map((i) => <mesh key={i} position-y={0.09 + i * 0.13} rotation-x={Math.PI / 2} castShadow receiveShadow><torusGeometry args={[0.86 + i * 0.035, 0.085, 12, 60]} /><meshStandardMaterial color={i % 2 ? "#a9764a" : "#8f5f39"} roughness={0.85} bumpMap={knit(40, 2)} bumpScale={5} /></mesh>)}
        <mesh position-y={0.36} scale={[0.85, 0.2, 0.85]} receiveShadow><sphereGeometry args={[1, 40, 24]} /><meshStandardMaterial color="#efe4d2" roughness={1} /></mesh><mesh position={[0.15, 0.45, 0.1]} rotation={[0.05, 0.3, -0.1]} scale={[0.8, 0.17, 0.7]} castShadow receiveShadow><sphereGeometry args={[1, 40, 24]} /><meshStandardMaterial color="#c9a13f" roughness={1} bumpMap={knit(12, 12)} bumpScale={5} /></mesh></group>
      {/* One year today */}
      <group ref={candle} position={[0.42, 0, 1.25]}>
        <mesh position-y={0.02} receiveShadow castShadow><cylinderGeometry args={[0.32, 0.25, 0.035, 48]} /><meshStandardMaterial color="#e8eef2" roughness={0.25} /></mesh>
        <mesh position-y={0.13} castShadow receiveShadow><cylinderGeometry args={[0.2, 0.18, 0.2, 40]} /><meshStandardMaterial color="#b9773f" roughness={0.9} /></mesh>
        <mesh position-y={0.24} scale={[0.225, 0.07, 0.225]} castShadow receiveShadow><sphereGeometry args={[1, 40, 20]} /><meshStandardMaterial color="#fbeef0" roughness={0.45} /></mesh>
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[Math.sin(i * 0.7) * 0.17, 0.262, Math.cos(i * 0.7) * 0.17]} scale={0.034} castShadow><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#f7d9df" roughness={0.5} /></mesh>)}
        <group position-y={0.4}><mesh><boxGeometry args={[0.05, 0.22, 0.04]} /><meshStandardMaterial color="#e8525f" roughness={0.35} /></mesh><mesh position={[-0.032, 0.075, 0]} rotation-z={-0.8}><boxGeometry args={[0.032, 0.085, 0.04]} /><meshStandardMaterial color="#e8525f" roughness={0.35} /></mesh><mesh position-y={-0.105}><boxGeometry args={[0.13, 0.03, 0.04]} /><meshStandardMaterial color="#e8525f" roughness={0.35} /></mesh><mesh position-y={0.125}><cylinderGeometry args={[0.005, 0.005, 0.04, 6]} /><meshBasicMaterial color="#221" /></mesh></group>
        <group ref={flame} position-y={0.575}><mesh scale={[0.02, 0.048, 0.02]}><sphereGeometry args={[1, 16, 16]} /><meshBasicMaterial color={new Color("#ffcf6a").multiplyScalar(3)} toneMapped={false} /></mesh><sprite scale={0.55}><spriteMaterial map={soft} color="#ff9a3c" transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} /></sprite></group>
        <group ref={smoke} position-y={0.6}>{[0, 1, 2, 3, 4].map((i) => <sprite key={i} position={[Math.sin(i) * 0.03, i * 0.1, 0]} scale={0.08 + i * 0.05}><spriteMaterial map={soft} color="#9fb4d8" transparent opacity={0.16 - i * 0.025} depthWrite={false} /></sprite>)}</group>
      </group>
      {/* In front: the wall with the door, and the bright hall behind it */}
      {[[-4.25, 9.5], [10.25, 9.5]].map(([x, w]) => <mesh key={x} position={[x, 5, 7]} rotation-y={Math.PI} material={wall} castShadow><boxGeometry args={[w, 14, 0.2]} /></mesh>)}
      <mesh ref={leaf} position={[3, 5, 6.98]} castShadow><boxGeometry args={[5, 14, 0.12]} /><meshStandardMaterial color="#6d5a4c" roughness={0.6} /></mesh>
      <mesh ref={glow} position={[3, 5, 11]} rotation-y={Math.PI}><planeGeometry args={[14, 14]} /><meshBasicMaterial color={new Color("#ffc98a").multiplyScalar(1.15)} side={DoubleSide} toneMapped={false} /></mesh>
      <group ref={boots} position={[1.3, 0, 4.1]}>{[-0.75, 0.75].map((x) => <group key={x} position-x={x}><mesh position={[0, 0.35, -0.3]} scale={[0.42, 0.36, 0.95]} material={wool.coat} castShadow><sphereGeometry args={[1, 32, 24]} /></mesh><mesh position={[0, 2.4, 0.15]} material={wool.coat} castShadow><cylinderGeometry args={[0.55, 0.42, 4.6, 32]} /></mesh></group>)}</group>
      <group ref={shoulder}><mesh scale={[1.5, 0.62, 0.62]} rotation-z={-0.12} material={wool.coat} castShadow receiveShadow><sphereGeometry args={[1, 60, 40]} /></mesh><mesh position={[1.35, 0.55, 0.15]} rotation={[1.2, 0.4, 0]} material={wool.cuff} castShadow><torusGeometry args={[0.62, 0.27, 20, 50]} /></mesh></group>
      <group ref={flakes}>{bits.map(([, , , s], i) => <mesh key={i} scale={[s, s * 0.35, s * 0.8]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={i % 3 ? "#ff9fe0" : "#e6d8ff"} emissive="#ff7fd0" emissiveIntensity={0.25} roughness={0.6} /></mesh>)}</group>
      <group ref={motes}>{dust.map(([, , , s], i) => <mesh key={i} scale={s}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffd9a8" transparent opacity={0.55} /></mesh>)}</group>
    </>);
}

function Lights() {
  const hall = useRef<SpotLight>(null), flame = useRef<PointLight>(null), moon = useRef<DirectionalLight>(null), sky = useRef<HemisphereLight>(null), eye = useRef<PointLight>(null);
  useEffect(() => { hall.current!.target.position.set(0, 0.5, 0); hall.current!.target.updateMatrixWorld(); }, []);
  useFrame(() => {
    const s = shot(), t = now.t, away = /over|long/.test(s.name); flame.current!.intensity = s.candle ? 1.15 * (1 + 0.1 * Math.sin(t * 19) + 0.06 * Math.sin(t * 31)) : 0; if (away) flame.current!.intensity = 0;
    hall.current!.intensity = 560; moon.current!.intensity = s.name === "dark" ? 1.5 : 1.0; sky.current!.intensity = away ? 0.5 : 0.24;
    eye.current!.intensity = away ? 7 : 0; eye.current!.position.set(-0.8, 3.4, 2.4);
  });
  return (<><hemisphereLight ref={sky} args={["#7f9be0", "#3c2a2a", 0.25]} />
    <spotLight ref={hall} position={[5.0, 4.6, 12.5]} angle={0.5} penumbra={0.4} color="#ffbf80" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={7} />
    <pointLight ref={flame} position={[0.42, 0.72, 1.3]} color="#ff9440" distance={6} decay={1.7} /><directionalLight ref={moon} position={[-2.4, 4.4, -4.5]} color="#8fb4ff" /><pointLight ref={eye} color="#9db8f0" distance={7} /></>);
}

/** The lens and the last grade. */
function Lens() {
  const { camera, scene, gl, advance, size } = useThree();
  const kit = useMemo(() => {
    const o = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter }, one = new WebGLRenderTarget(size.width, size.height, o), sum = new WebGLRenderTarget(size.width, size.height, { ...o, depthBuffer: false }), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), page = new PlaneGeometry(2, 2), vertexShader = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
    const add = new ShaderMaterial({ uniforms: { map: { value: one.texture }, part: { value: 1 } }, vertexShader, fragmentShader: "varying vec2 v; uniform sampler2D map; uniform float part; void main(){ gl_FragColor = vec4(min(texture2D(map, v).rgb, vec3(12.)) * part, 1.); }", blending: AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
    const end = new ShaderMaterial({ uniforms: { map: { value: sum.texture }, t: { value: 0 } }, vertexShader, depthTest: false, fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
      void main(){ vec3 c = texture2D(map, v).rgb, g = vec3(0.); for (int i = 0; i < 24; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5) * .012; g += max(texture2D(map, v + vec2(cos(a), sin(a) * .5625) * r).rgb - .8, 0.); } c += g / 24. * .35;
        vec2 q = v - .5; c *= 1. - dot(q, q) * 1.15; float l = dot(c, vec3(.3, .6, .1)); c = mix(c, c * vec3(.86, .97, 1.16), 1. - smoothstep(0., .25, l));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (h(v * 900.) - .5) * .028; }` });
    const s1 = new Scene(), s2 = new Scene(); s1.add(new M3(page, add)); s2.add(new M3(page, end)); return { one, sum, flat, add, end, s1, s2 };
  }, [size]);
  useEffect(() => { gl.shadowMap.autoUpdate = false; Object.assign(window, { shots: SHOTS.map((s) => [s.name, s.long, s.still]), step: (s: number, t: number, samples = 1) => { now.shot = s; now.t = t; now.samples = samples; advance(performance.now() / 1000); } }); }, [advance, gl]);
  useFrame(() => {
    const s = shot(), u = part(), c = camera as PerspectiveCamera, from = new Vector3(...mix(s.from, s.to, u)), look = new Vector3(...mix(s.look, s.lookTo, u)), sharp = new Vector3(...s.sharp), n = now.samples;
    from.x += Math.sin(now.t * 0.9 + now.shot) * 0.006; from.y += Math.sin(now.t * 1.4) * 0.005; c.fov = s.fov; c.clearViewOffset(); c.updateProjectionMatrix(); c.position.copy(from); c.lookAt(look); c.updateMatrixWorld();
    const ahead = c.getWorldDirection(new Vector3()), far = sharp.sub(from).dot(ahead), focus = from.clone().addScaledVector(ahead, far), right = new Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    gl.shadowMap.needsUpdate = true; gl.setRenderTarget(kit.sum); gl.setClearColor("#000", 1); gl.clear();
    for (let i = 0; i < n; i++) {
      const r = n > 1 ? Math.sqrt((i + 0.5) / n) * s.blur : 0, q = i * 2.39996; c.position.copy(from).addScaledVector(right, Math.cos(q) * r).addScaledVector(up, Math.sin(q) * r); c.lookAt(focus);
      if (n > 1) c.setViewOffset(size.width, size.height, ((i * 0.618) % 1) - 0.5, ((i * 0.382) % 1) - 0.5, size.width, size.height);
      gl.setRenderTarget(kit.one); gl.clear(); gl.render(scene, c); kit.add.uniforms.part.value = 1 / n; gl.setRenderTarget(kit.sum); gl.autoClear = false; gl.render(kit.s1, kit.flat); gl.autoClear = true;
    }
    kit.end.uniforms.t.value = (now.t * 7.3) % 5; gl.setRenderTarget(null); gl.render(kit.s2, kit.flat);
  }, 1);
  return null;
}
function Everyone() { useEffect(() => { Object.assign(window, { everyone: true }); }, []); return <>{(Object.keys(CAST) as Who[]).map((w) => <Actor key={w} who={w} />)}</>; }
createRoot(document.getElementById("root")!).render(
  <Canvas shadows="soft" frameloop="never" dpr={1} gl={{ preserveDrawingBuffer: true, antialias: false }} camera={{ near: 0.05, far: 60 }} scene={{ background: new Color("#0a1020") }}>
    <Lens /><Lights /><Room /><Glove i={0} /><Glove i={1} /><Suspense fallback={null}><Everyone /></Suspense>
  </Canvas>);
