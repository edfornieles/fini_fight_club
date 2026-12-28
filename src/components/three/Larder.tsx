/** The pantry under the team's floor: shelves with everything they own, food and gear.
 *  Drag a thing up to a Finiboo, or press it and then press them. Drawn over the room in screen pixels, with its own camera. */
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Hud, PerspectiveCamera } from "@react-three/drei";
import { AdditiveBlending, type CanvasTexture, type Group, type Material, MathUtils, Mesh } from "three";
import { canvasTex, paintGlow, point, unpoint } from "./DojoHall";
import { itemModel } from "./itemModels";
import type { Owned } from "../../lib/larder";

/** How far away the camera is, in pixels. Far enough that the shelves hardly lean. */
const FAR = 1900, PLANK = 15, DEEP = 74;
type XY = { x: number; y: number };
export type Flight = { item: Owned["id"]; to: number; n: number; /** It was dragged there, so it hasn't far to go. */ quick: boolean };
type Props = {
  things: Owned[];
  across: number;
  rows: number;
  rowHigh: number;
  /** Pixels of it showing. It slides away while you are with one of them. */
  showing: MutableRefObject<number>;
  /** All of it, in pixels. */
  high: number;
  held: Owned["id"] | null;
  flying: Flight | null;
  /** Who is at this spot on the screen, from its top left corner. */
  whoIsAt: (at: XY) => number | null;
  /** Where their mouth is on the screen. */
  mouthOf: (id: number) => XY | null;
  onPress: (id: Owned["id"]) => void;
  onGrab: (id: Owned["id"]) => void;
  onAim: (id: number | null) => void;
  /** Let go of it: over someone, or over nobody. */
  onDrop: (id: Owned["id"], to: number | null) => void;
  onPantry: () => void;
  onNothing: () => void;
};

export function Larder(props: Props) {
  return <Hud><Shelves {...props} /></Hud>;
}

function useTex(make: () => CanvasTexture, on: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const map = useMemo(make, on);
  useEffect(() => () => map.dispose(), [map]);
  return map;
}
const paintWood = () => canvasTex(1024, 64, (g) => {
  const shade = g.createLinearGradient(0, 0, 0, 64);
  shade.addColorStop(0, "#cf8743"); shade.addColorStop(0.7, "#a9602c"); shade.addColorStop(1, "#7d421f"); g.fillStyle = shade; g.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < 46; i++) { g.fillStyle = i % 3 ? "rgba(110,52,18,.16)" : "rgba(255,226,160,.16)"; g.fillRect((i * 167) % 1024, 0, 3 + (i % 4), 64); }
});
/** The Pantry's own wall: dusk, in wide boards. */
const paintWall = (wide: number, high: number) => canvasTex(Math.ceil(wide), Math.ceil(high), (g) => {
  const f = g.createLinearGradient(0, 0, 0, high); f.addColorStop(0, "#5b3a8c"); f.addColorStop(1, "#2f235f"); g.fillStyle = f; g.fillRect(0, 0, wide, high);
  g.fillStyle = "rgba(20,8,50,.24)"; for (let x = 45; x < wide; x += 92) g.fillRect(x, 0, 2, high);
  // The floor above keeps the light off the top.
  const s = g.createLinearGradient(0, 0, 0, 46); s.addColorStop(0, "rgba(20,8,40,.75)"); s.addColorStop(1, "rgba(20,8,40,0)"); g.fillStyle = s; g.fillRect(0, 0, wide, 46);
});
const FLOOR = 18;

function Shelves({ things, across, rows, rowHigh, showing, high, held, flying, whoIsAt, mouthOf, onPress, onGrab, onAim, onDrop, onPantry, onNothing }: Props) {
  const { size, gl } = useThree(), W = size.width, H = size.height, all = useRef<Group>(null);
  const wood = useTex(paintWood, []), glow = useTex(paintGlow, []), wall = useTex(() => paintWall(W, high), [W, high]);
  const cell = Math.min(168, (W - 12) / across), left = (-cell * across) / 2;
  /** The middle of each place, standing on its board. The last one is for the sign. */
  const spot = (i: number): [number, number] => [left + cell * ((i % across) + 0.5), high / 2 - FLOOR - rowHigh * (Math.floor(i / across) + 1) + PLANK + 13];
  useFrame(() => { all.current!.position.y = -H / 2 - high / 2 + showing.current; all.current!.visible = showing.current > 1; });

  // ── dragging ──
  const drag = useRef<{ id: Owned["id"]; pointer: number; from: XY; now: XY; moved: boolean; lift: number; aim: number | null } | null>(null);
  const [dragged, setDragged] = useState<Owned["id"] | null>(null);
  const last = useRef<XY | null>(null);
  const live = useRef({ onPress, onGrab, onAim, onDrop, whoIsAt }); live.current = { onPress, onGrab, onAim, onDrop, whoIsAt };
  /** Where the thing is on the canvas: a little above a finger, so you can see it. */
  const where = useCallback((): XY => { const d = drag.current!, box = gl.domElement.getBoundingClientRect(); return { x: d.now.x - box.left, y: d.now.y - box.top - d.lift }; }, [gl]);
  useEffect(() => {
    const mine = (e: PointerEvent) => drag.current?.pointer === e.pointerId;
    const move = (e: PointerEvent) => {
      if (!mine(e)) return;
      const d = drag.current!; d.now = { x: e.clientX, y: e.clientY };
      if (d.moved || Math.hypot(d.now.x - d.from.x, d.now.y - d.from.y) < 9) return;
      d.moved = true; setDragged(d.id); live.current.onGrab(d.id);
    };
    const end = (e: PointerEvent) => {
      if (!mine(e)) return;
      const d = drag.current!, at = where(); drag.current = null; setDragged(null); live.current.onAim(null);
      if (d.moved) { last.current = at; live.current.onDrop(d.id, e.type === "pointerup" ? live.current.whoIsAt(at) : null); }
      else if (e.type === "pointerup") live.current.onPress(d.id);
    };
    // Holding something must not scroll the page. Anywhere else on the shelves still does.
    const still = (e: TouchEvent) => { if (drag.current && e.cancelable) e.preventDefault(); };
    const el = gl.domElement;
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end); el.addEventListener("touchstart", still, { passive: false });
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); el.removeEventListener("touchstart", still); drag.current = null; };
  }, [gl, where]);
  useFrame(() => {
    const d = drag.current; if (!d?.moved) return;
    if (d.now.y < 80 && scrollY > 0) scrollBy(0, -9); // they may be off the top of the screen
    const aim = live.current.whoIsAt(where());
    if (aim !== d.aim) { d.aim = aim; live.current.onAim(aim); }
  });
  function grab(e: ThreeEvent<PointerEvent>, id: Owned["id"]) {
    e.stopPropagation();
    if (drag.current || flying || e.nativeEvent.button > 0) return;
    const at = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
    drag.current = { id, pointer: e.pointerId, from: at, now: at, moved: false, lift: e.nativeEvent.pointerType === "mouse" ? 0 : 38, aim: null };
  }

  const quiet = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onNothing(); }, clear = rowHigh - PLANK - 27, big = Math.min(cell * 0.86, clear / 1.06);
  /** From the top left corner of the canvas to this scene. */
  const here = ({ x, y }: XY): [number, number, number] => [x - W / 2, H / 2 - y, 130];
  const from = (id: Owned["id"]): [number, number, number] => { const [x, y] = spot(Math.max(0, things.findIndex((t) => t.id === id))); return [x, y - H / 2 - high / 2 + high + big / 2, 60]; };
  const mouth = flying && mouthOf(flying.to);
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, FAR]} near={400} far={FAR + 600} fov={(2 * Math.atan(H / 2 / FAR) * 180) / Math.PI} />
      <group ref={all}>
        <mesh position={[0, -14, -DEEP / 2]} scale={1 + DEEP / FAR} onClick={quiet} onPointerOver={(e) => e.stopPropagation()}><planeGeometry args={[W, high]} /><meshBasicMaterial map={wall} toneMapped={false} /></mesh>
        {/* the edge of the floor they stand on */}
        <mesh position={[0, high / 2 - FLOOR / 2, 30]}><boxGeometry args={[W + 60, FLOOR, 60]} /><meshBasicMaterial map={wood} toneMapped={false} /></mesh>
        <mesh position={[0, high / 2 - 2, 61]}><planeGeometry args={[W + 60, 4]} /><meshBasicMaterial color="#f3bd6f" toneMapped={false} /></mesh>
        {Array.from({ length: rows }, (_, r) => {
          const y = spot(r * across)[1];
          return (
            <group key={r} position-y={y}>
              <mesh position={[0, -34, -DEEP / 2 + 1]}><planeGeometry args={[W * 1.05, 44]} /><meshBasicMaterial color="#140628" transparent opacity={0.36} depthWrite={false} toneMapped={false} /></mesh>
              <mesh position={[0, -1.5, 0]}><boxGeometry args={[W + 40, 3, DEEP]} /><meshBasicMaterial color="#ffd993" toneMapped={false} /></mesh>
              <mesh position={[0, -3 - PLANK / 2, 0]}><boxGeometry args={[W + 40, PLANK, DEEP]} /><meshBasicMaterial map={wood} toneMapped={false} /></mesh>
            </group>
          );
        })}
        {things.map((t, i) => {
          const [x, y] = spot(i), away = dragged === t.id || flying?.item === t.id;
          return <Pile key={t.id} {...t} n={away ? t.n - 1 : t.n} at={[x, y, 6]} cell={cell} size={big} glow={glow} late={i * 0.05} held={held === t.id && !away} onGrab={(e) => grab(e, t.id)} />;
        })}
        <Sign at={[spot(things.length)[0], spot(things.length)[1], 6]} size={Math.min(cell * 0.92, clear / 0.78)} empty={!things.length} onPress={onPantry} />
      </group>
      {dragged && <Carried key={dragged} id={dragged} size={big * 1.15} glow={glow} at={() => (drag.current ? here(where()) : null)} />}
      {flying && mouth && <Flying key={flying.n} id={flying.item} size={big} from={flying.quick && last.current ? here(last.current) : from(flying.item)} to={here(mouth)} dur={flying.quick ? 0.38 : 1.1} />}
    </>
  );
}

function useItem(id: Owned["id"]) {
  const model = useMemo(() => itemModel(id), [id]);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  return model;
}

/** Where the second and third of a kind stand: behind the first, to either side. */
const BEHIND: [number, number, number][] = [[0, 0, 1], [-0.27, -20, 0.84], [0.27, -26, 0.8]];
/** Up to three of one thing, and a paper tag with how many when there is more than one. Things pop up on the shelf when they are new there. The front one floats up when you take it. */
function Pile({ id, n, at, cell, size, glow, late, held, onGrab }: Owned & { at: [number, number, number]; cell: number; size: number; glow: CanvasTexture; late: number; held: boolean; onGrab: (e: ThreeEvent<PointerEvent>) => void }) {
  const model = useItem(id), more = useMemo(() => [model.clone(), model.clone()], [model]);
  const front = useRef<Group>(null), y = useRef(0.3), grown = useRef(0.001), wait = useRef(late);
  const tag = useTex(() => canvasTex(128, 96, (c) => { c.fillStyle = "#fff4d9"; c.beginPath(); c.roundRect(4, 2, 120, 88, [6, 6, 20, 20]); c.fill(); c.fillStyle = "#4a2413"; c.font = '700 60px "Familjen Grotesk"'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(n), 64, 49, 104); }), [n]);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05), o = front.current!; if ((wait.current -= dt) > 0) return;
    y.current = MathUtils.damp(y.current, held ? 0.24 : 0, 11, dt); o.position.y = (0.5 + y.current + (held ? Math.sin(clock.elapsedTime * 3) * 0.03 : 0)) * size;
    grown.current = MathUtils.damp(grown.current, 1, 10, dt); o.scale.setScalar(grown.current);
    o.rotation.y = held ? o.rotation.y + dt * 1.7 : MathUtils.damp(o.rotation.y % (Math.PI * 2), 0, 8, dt);
  });
  return (
    <group position={at}>
      <mesh position={[0, size * 0.5, 40]} onPointerDown={onGrab} onClick={(e) => e.stopPropagation()} onPointerOver={(e) => { e.stopPropagation(); point(); }} onPointerOut={unpoint}><boxGeometry args={[cell, size + 34, 30]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Shine map={glow} at={[0, size * 0.52, -30]} size={size * (held ? 2.6 : 2)} power={held ? 0.95 : 0.5} />
      {n > 0 && <mesh rotation-x={-Math.PI / 2} position-y={0.6} scale={[size * 0.42, 20, 1]}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#6b2f12" transparent opacity={0.42} depthWrite={false} toneMapped={false} /></mesh>}
      {more.map((m, i) => { const [x, z, s] = BEHIND[i + 1]; return <primitive key={i} object={m} visible={n > i + 1} position={[x * size, (size * s) / 2, z]} scale={size * s} rotation-y={i ? -0.5 : 0.5} />; })}
      <group ref={front} scale={0.001} visible={n > 0}><primitive object={model} scale={size} /></group>
      {n > 1 && <mesh position={[size * 0.4, -5, DEEP / 2 + 2]} rotation-z={-0.08}><planeGeometry args={[30, 22.5]} /><meshBasicMaterial map={tag} transparent toneMapped={false} /></mesh>}
    </group>
  );
}
const Shine = ({ map, at, size, power }: { map: CanvasTexture; at: [number, number, number]; size: number; power: number }) => (
  <sprite position={at} scale={[size, size, 1]} raycast={() => null}><spriteMaterial map={map} opacity={power} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></sprite>
);

/** In your hand. It swings behind the finger a little. */
function Carried({ id, size, glow, at }: { id: Owned["id"]; size: number; glow: CanvasTexture; at: () => [number, number, number] | null }) {
  const g = useRef<Group>(null), model = useItem(id), swing = useRef(0), was = useRef<number | null>(null);
  useFrame((_, delta) => {
    const p = at(), o = g.current!, dt = Math.min(delta, 0.05); if (!p) return;
    swing.current = MathUtils.damp(swing.current, MathUtils.clamp((p[0] - (was.current ?? p[0])) * -0.05, -0.6, 0.6), 9, dt); was.current = p[0];
    o.visible = true; o.position.set(...p); o.rotation.z = swing.current;
  });
  return <group ref={g} visible={false}><Shine map={glow} at={[0, 0, -40]} size={size * 2.2} power={0.8} /><primitive object={model} scale={size} /></group>;
}

function Flying({ id, size, from, to, dur }: { id: Owned["id"]; size: number; from: [number, number, number]; to: [number, number, number]; dur: number }) {
  const g = useRef<Group>(null), model = useItem(id), t = useRef(0), path = useRef({ from, to }).current;
  useFrame((_, delta) => {
    const o = g.current!, k = Math.min(1, (t.current += Math.min(delta, 0.05) / dur)), e = k * k * (3 - 2 * k), arc = Math.sin(Math.PI * e);
    o.position.set(MathUtils.lerp(path.from[0], path.to[0], e), MathUtils.lerp(path.from[1], path.to[1], e) + arc * (dur > 1 ? 70 : 12), 130);
    o.rotation.y += delta * 5; o.scale.setScalar(size * (1 + arc * 0.25) * (k > 0.8 ? 1 - (k - 0.8) * 3.6 : 1));
  });
  return <group ref={g} position={from} scale={size}><primitive object={model} /></group>;
}

/** The way to the Pantry for more, on the last place of the shelf. */
function Sign({ at, size, empty, onPress }: { at: [number, number, number]; size: number; empty: boolean; onPress: () => void }) {
  const g = useRef<Group>(null);
  const map = useTex(() => canvasTex(420, 250, (g) => {
    g.fillStyle = "#5f3b2d"; g.beginPath(); g.roundRect(4, 4, 412, 242, 26); g.fill(); g.fillStyle = "#e9c893"; g.beginPath(); g.roundRect(18, 18, 384, 214, 16); g.fill();
    g.fillStyle = "#3d2438"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 98px "Familjen Grotesk"'; g.fillText("Pantry", 210, 92);
    g.lineWidth = 13; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#3d2438"; g.beginPath(); g.moveTo(140, 180); g.lineTo(276, 180); g.moveTo(248, 156); g.lineTo(276, 180); g.lineTo(248, 204); g.stroke();
  }), []);
  useFrame(({ clock }) => { g.current!.rotation.z = empty ? Math.sin(clock.elapsedTime * 2.4) * 0.05 : -0.02; });
  return (
    <group position={at} onClick={(e) => { e.stopPropagation(); onPress(); }} onPointerOver={(e) => { e.stopPropagation(); point(); }} onPointerOut={unpoint}>
      <mesh position={[0, size * 0.4, 20]}><boxGeometry args={[size * 1.05, size * 0.95, 30]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <mesh position={[0, size * 0.1, -4]}><boxGeometry args={[size * 0.08, size * 0.24, 6]} /><meshBasicMaterial color="#5f3b2d" toneMapped={false} /></mesh>
      <group ref={g} position-y={size * 0.45}><mesh><planeGeometry args={[size, size * 0.595]} /><meshBasicMaterial map={map} transparent toneMapped={false} /></mesh></group>
    </group>
  );
}

/** What someone has on, standing at the corner of their cushion, away from their face. Press it and they take it off. */
export function Worn({ id, onPress }: { id: Owned["id"]; onPress: () => void }) {
  const g = useRef<Group>(null), model = useItem(id), s = useRef(0.001);
  useFrame(({ clock }, delta) => { s.current = MathUtils.damp(s.current, 1, 9, Math.min(delta, 0.05)); g.current!.scale.setScalar(s.current * 0.44); g.current!.position.y = 0.24 + Math.sin(clock.elapsedTime * 1.8) * 0.015; g.current!.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.35; });
  return (
    <group onClick={(e) => { e.stopPropagation(); onPress(); }} onPointerOver={(e) => { e.stopPropagation(); point(); }} onPointerOut={unpoint}>
      <mesh position-y={0.27}><boxGeometry args={[0.56, 0.6, 0.3]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <group ref={g}><primitive object={model} /></group>
    </group>
  );
}
