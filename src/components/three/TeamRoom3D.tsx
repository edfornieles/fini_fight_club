/** The three of them in their room. Press one to be with them, press again for a cuddle. */
import { Suspense, useEffect, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { MathUtils, Vector3, type Group, type Object3D, type PerspectiveCamera } from "three";
import type { Fini } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { PHASE_LIGHT, type DayPhase } from "../../lib/daylight";
import type { LarderId, Owned, shelves } from "../../lib/larder";
import { favouriteFood } from "../../world/home";
import { clipUrl, loadClips } from "../../lib/clipCache";
import { DETERMINED, face, SULKS, type Sulk } from "../../lib/sulks";
import { BannerCloth } from "../TeamBanner";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { DojoHall, GRASS, point, SEAT, unpoint } from "./DojoHall";
import { FiniModel } from "./FiniModel";
import { type Flight, Larder } from "./Larder";

type Place = { x: number; z: number; turn: number };
/** The favourite stands in front of the other two, so no hat or teammate can hide them. */
const AWAKE: Record<"wide" | "narrow", Place[]> = {
  wide: [{ x: -2.35, z: -0.55, turn: 0.2 }, { x: 0, z: 0.85, turn: 0 }, { x: 2.35, z: -0.55, turn: -0.2 }],
  narrow: [{ x: -1.5, z: -0.75, turn: 0.16 }, { x: 0, z: 0.85, turn: 0 }, { x: 1.5, z: -0.75, turn: -0.16 }],
};
/** Lying down takes more room. On phones the outer two move in, and the left one lies the other way round, so nobody is in front of a face. */
const ASLEEP_NARROW: Place[] = [{ x: -1.2, z: -0.75, turn: -0.1 }, { x: -0.1, z: 0.85, turn: 0 }, { x: 1.2, z: -0.75, turn: -0.1 }];
/** Where each of them is off to when they leave, far out over the grass, and how long before they set off. All three are out within WALK_OUT (StartPage). The middle one is nearest the door and goes first. */
const AWAY = [{ x: -0.7, z: -9, wait: 0.28 }, { x: 0.15, z: -11, wait: 0 }, { x: 0.8, z: -8.5, wait: 0.42 }];
/** How far the feet push the ground back each second in these two moves, for a body whose head is BODY above its hips. Going at that speed keeps the feet from sliding. */
const STRIDE = { fin_custom_walk: 0.5, fin_custom_run: 1.3 }, BODY = 0.44;
const IDLE = ["fin_neutral_idle2", "fin_neutral_wave", "fin_happy_jumpwave"];
/** You can see how they are doing: bouncing about, standing still, or yawning. */
const idle = (energy: number, i: number) => (energy >= 4 ? IDLE[i % IDLE.length] : energy > 1 ? "fin_neutral_idle" : "fin_neutral_yawn");
const SHUT = face("closed", "o", "none");

export type View = "all" | "close" | "over-tray" | "leaving";
type Props = {
  /** Left, middle, right. */
  team: Fini[];
  picked: number | null;
  asleep: (id: number) => boolean;
  energyOf: (id: number) => number;
  /** Who is still sorry about the last battle. */
  sulking: (id: number) => boolean;
  /** What someone is busy doing instead of standing about. */
  doing: Record<number, string>;
  view: View;
  phase: DayPhase;
  narrow: boolean;
  name: string;
  /** What is on the shelves under the floor, and how those are laid out. */
  things: Owned[];
  layout: ReturnType<typeof shelves>;
  /** What you have picked up. */
  held: LarderId | null;
  flying: Flight | null;
  onPick: (id: number) => void;
  /** The board is being written on. */
  naming: boolean;
  onName: () => void;
  onNamed: (name: string | null) => void;
  onBanner: () => void;
  /** Pressed something on the shelves, picked it up to drag it, or let go of it. */
  onThing: (id: LarderId) => void;
  onGrab: (id: LarderId) => void;
  onDrop: (id: LarderId, to: number | null) => void;
  onPantry: () => void;
  /** Pressed on nothing in particular. */
  onNothing: () => void;
};

export default function TeamRoom3D(props: Props) {
  const { team, phase } = props;
  useEffect(() => unpoint, []);
  return (
    <ArenaErrorBoundary fallback={null} resetKey={team.map((f) => f.tokenId).join("-")}>
      <Canvas shadows onPointerMissed={props.onNothing} dpr={[1, 2]} camera={{ fov: 30, position: [0, 1.35, 8] }} style={{ position: "absolute", inset: 0 }}>
        <Scene {...props} />
        <hemisphereLight args={["#eef6ff", PHASE_LIGHT[phase].bounce, phase === "night" ? 0.91 : 1.3]} />
        <directionalLight position={[-3, 6.5, 6]} intensity={phase === "night" ? 1.37 : 1.95} color={PHASE_LIGHT[phase].key} />
        <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={PHASE_LIGHT[phase].rim} />
      </Canvas>
    </ArenaErrorBoundary>
  );
}

function Scene({ team, picked, asleep, energyOf, sulking, doing, view, phase, narrow, name, things, layout, held, flying, onPick, naming, onName, onNamed, onBanner, onThing, onGrab, onDrop, onPantry, onNothing }: Props) {
  const seats = team.map((f, i) => (narrow && asleep(f.tokenId) ? ASLEEP_NARROW : AWAKE[narrow ? "narrow" : "wide"])[i]);
  const near = seats[team.findIndex((f) => f.tokenId === picked)];
  const { camera, size } = useThree(), open = view === "all", showing = useRef(open ? layout.high : 0), [aim, setAim] = useState<number | null>(null);
  /** A place in the room, as a place on the screen. */
  const onScreen = (x: number, y: number, z: number) => { const v = new Vector3(x, y, z).project(camera); return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height }; };
  const whoIsAt = (at: { x: number; y: number }) => {
    const near = seats.map((s, i) => { const foot = onScreen(s.x, 0, s.z + 0.6), head = onScreen(s.x, 2.1, s.z), tall = foot.y - head.y, off = Math.abs(at.x - foot.x); return { id: team[i].tokenId, off, ok: off < tall * 0.6 && at.y < foot.y + 14 && at.y > head.y - tall * 0.3 }; }).filter((n) => n.ok).sort((a, b) => a.off - b.off);
    return near[0]?.id ?? null;
  };
  const mouthOf = (id: number) => { const i = team.findIndex((f) => f.tokenId === id), s = seats[i]; return s ? onScreen(s.x, asleep(id) ? 0.5 : 0.95, s.z + 0.2) : null; };
  return (
    <>
      <Framing view={view} narrow={narrow} showing={showing} shelf={open ? layout.high : 0} at={view === "close" && near ? near.x : 0} />
      <DojoHall phase={phase} half={narrow ? 2.35 : 3.3} name={view === "all" || view === "leaving" ? name : null} onName={onName}
        cushions={AWAKE[narrow ? "narrow" : "wide"].slice(0, team.length).map((p, i) => ({ at: [p.x, p.z], colour: clanColor(team[i].clan), energy: energyOf(team[i].tokenId) }))}>
        {naming && view === "all" && <Html center position={[0, 4.33, -3.4]} zIndexRange={[3, 3]}><BoardInput name={name} onNamed={onNamed} /></Html>}
        {!narrow && view === "all" && <Html position={[5.2, 2.4, -3.3]} transform distanceFactor={4.6} zIndexRange={[1, 0]} ><button type="button" className="guys-banner" aria-label="Change the banner" onClick={onBanner}><BannerCloth name={name} /></button></Html>}
      </DojoHall>
      {team.map((f, i) => (
        <ArenaErrorBoundary key={f.tokenId} fallback={null}>
          <Suspense fallback={null}>
            <Guy fini={f} seat={seats[i]} away={view === "leaving" ? AWAY[i] : null} asleep={view !== "leaving" && asleep(f.tokenId)} mirror={narrow && i === 0}
              sulk={!doing[f.tokenId] && !held && sulking(f.tokenId) ? SULKS[i] : null}
              clip={doing[f.tokenId] ?? (held && favouriteFood(f.tokenId) === held ? "fin_happy_jumpwave" : null) ?? (picked === f.tokenId && energyOf(f.tokenId) > 1 ? "fin_happy_idle2" : idle(energyOf(f.tokenId), i))} speed={0.92 + i * 0.07}
              ring={(view === "over-tray" && picked === f.tokenId) || aim === f.tokenId} onPress={() => onPick(f.tokenId)} />
          </Suspense>
        </ArenaErrorBoundary>
      ))}
      <Larder things={things} {...layout} showing={showing} held={held} flying={flying} whoIsAt={whoIsAt} mouthOf={mouthOf} onPress={onThing} onGrab={onGrab} onAim={setAim} onDrop={onDrop} onPantry={onPantry} onNothing={onNothing} />
    </>
  );
}

/** The board under the beam, to write on. It keeps what you wrote when you leave it, as in the notebook. */
function BoardInput({ name, onNamed }: { name: string; onNamed: (name: string | null) => void }) {
  const drop = useRef(false);
  return <input className="guys-board" autoFocus defaultValue={name} maxLength={28} aria-label="Team name" autoComplete="off" enterKeyHint="done" onFocus={(e) => e.target.select()}
    onKeyDown={(e) => { if (e.key === "Escape") drop.current = true; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }} onBlur={(e) => onNamed(drop.current ? null : e.target.value)} />;
}

type Gait = { move: keyof typeof STRIDE; pace: number };
const hip = new Vector3(), head = new Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function Guy({ fini, seat, away, asleep, mirror, sulk, clip, speed, ring, onPress }: { fini: Fini; seat: Place; away: (typeof AWAY)[number] | null; asleep: boolean; mirror: boolean; sulk: Sulk | null; clip: string; speed: number; ring: boolean; onPress: () => void }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null), frames = useRef(0);
  // Leaving: `since` they set off, how fast they go now, and how big they are.
  const out = useRef({ since: 0, v: 0, big: 1.2 }), [gait, setGait] = useState<Gait | null>(null);
  useEffect(() => { for (const move of Object.keys(STRIDE)) { const url = clipUrl(move); if (url) void loadClips(url); } }, []);
  useEffect(() => {
    out.current.since = -(away?.wait ?? 0); out.current.v = 0; setGait(null);
    const a = rig.current?.getObjectByName("Fin_Bone_Pelvis"), b = rig.current?.getObjectByName("Fin_Bone_Head");
    if (away && a && b) out.current.big = MathUtils.clamp(a.getWorldPosition(hip).distanceTo(b.getWorldPosition(head)) / BODY, 0.8, 2.5);
  }, [away]);
  useFrame((_, delta) => {
    const o = g.current!, dt = Math.min(delta, 0.05), p = o.position;
    if (frames.current++ % 30 === 0) o.traverse((m) => { m.castShadow = true; });
    if (away) {
      const w = out.current; w.since += dt;
      if (w.since > 0) {
        // A few steps on the spot to turn round, some more to the edge of the mat, then off at a trot.
        const move = w.since < 0.75 ? "fin_custom_walk" : "fin_custom_run", natural = STRIDE[move] * w.big, pace = MathUtils.clamp((move === "fin_custom_run" ? 2.3 : 0.95) / natural, 0.9, 1.9);
        if (gait?.move !== move) setGait({ move, pace });
        const turn = wrap(Math.atan2(away.x - p.x, away.z - p.z) - o.rotation.y);
        o.rotation.y += Math.sign(turn) * Math.min(Math.abs(turn), (2 + 5 * Math.min(1, Math.abs(turn))) * dt);
        // Only ever forwards, the way they are facing.
        w.v = MathUtils.damp(w.v, Math.abs(turn) < 0.9 ? natural * pace : 0, 9, dt);
        p.x += Math.sin(o.rotation.y) * w.v * dt; p.z += Math.cos(o.rotation.y) * w.v * dt;
      }
      // Off the cushion, over the boards, down to the grass.
      p.y = MathUtils.damp(p.y, p.z < -4.4 ? GRASS : w.v > 0.2 && Math.hypot(p.x - seat.x, p.z - seat.z) > 0.55 ? 0 : SEAT, 12, dt);
    } else {
      p.x = MathUtils.damp(p.x, seat.x, 9, dt); p.z = MathUtils.damp(p.z, seat.z, 9, dt); p.y = MathUtils.damp(p.y, SEAT, 12, dt);
      o.rotation.y = MathUtils.damp(o.rotation.y, seat.turn, 7, dt);
    }
  });
  return (
    <group ref={g} position={[seat.x, SEAT, seat.z]} rotation-y={seat.turn} onClick={(e) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint}>
      {ring && <mesh position-y={0.02} rotation-x={-Math.PI / 2}><ringGeometry args={[0.74, 0.86, 56]} /><meshBasicMaterial color="#ffd95f" toneMapped={false} /></mesh>}
      <group scale-x={asleep && mirror ? -1 : 1}>
        <FiniModel tokenId={fini.tokenId} mood="happy" compact rigRef={rig} clip={asleep ? "fin_custom_slumber" : away ? gait?.move ?? "fin_neutral_idle" : sulk?.clip ?? clip} face={asleep ? SHUT : sulk ? (away ? DETERMINED : sulk.face) : undefined} timeScale={away ? gait?.pace ?? 1 : asleep ? 1 : speed} />
      </group>
    </group>
  );
}

/** `y`: how far down the screen the middle of them goes. `high`: how much of the room fits from top to bottom. */
function frame(view: View, narrow: boolean) {
  if (view === "over-tray") return narrow ? { y: 0.34, high: 8 } : { y: 0.3, high: 6.5 };
  if (view === "close") return narrow ? { y: 0.41, high: 5.7 } : { y: 0.6, high: 4.3 };
  if (view === "leaving") return narrow ? { y: 0.6, high: 6.4 } : { y: 0.6, high: 5 };
  return narrow ? { y: 0.665, high: 5.7 } : { y: 0.66, high: 5.2 };
}
/** `shelf`: how many pixels at the bottom belong to the shelves. The room is framed in what is left. */
function Framing({ view, narrow, at, shelf, showing }: { view: View; narrow: boolean; at: number; shelf: number; showing: MutableRefObject<number> }) {
  const now = useRef({ ...frame(view, narrow), at });
  useFrame(({ camera, size }, delta) => {
    const c = camera as PerspectiveCamera, to = frame(view, narrow), n = now.current, dt = Math.min(delta, 0.05);
    showing.current = MathUtils.damp(showing.current, shelf, 7, dt);
    const room = size.height - showing.current;
    n.y = MathUtils.damp(n.y, to.y, 6, dt); n.high = MathUtils.damp(n.high, to.high, 6, dt); n.at = MathUtils.damp(n.at, at, 6, dt);
    c.position.set(n.at, 1.35, 8); c.lookAt(n.at, 0.95, 0);
    // A very narrow window still shows all three.
    const high = Math.max(n.high, view === "close" ? 0 : (narrow ? 3.7 : 6.4) / (size.width / room));
    c.fov = (2 * Math.atan((high * size.height) / room / 16) * 180) / Math.PI;
    c.setViewOffset(size.width, size.height, 0, 0.5 * size.height - n.y * room, size.width, size.height);
    c.updateProjectionMatrix();
  });
  return null;
}
