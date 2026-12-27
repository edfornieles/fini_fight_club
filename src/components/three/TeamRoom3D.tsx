/** The three of them in their room. Press one to be with them, press again for a cuddle. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { MathUtils, type Group, type Object3D, type PerspectiveCamera } from "three";
import EXPRESSIONS from "../../../public/face/expressions.json";
import type { SnackKind } from "../../game/energy";
import type { Fini } from "../../game/run/roster";
import { clanColor } from "../../lib/clanColor";
import { PHASE_LIGHT, type DayPhase } from "../../lib/daylight";
import { favouriteFood } from "../../world/home";
import { applyExpression, applyMoodFace } from "../../lib/finiFaceMood";
import { BannerCloth } from "../TeamBanner";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { DojoHall, GRASS, onTable, type OnTable, point, SEAT, unpoint } from "./DojoHall";
import { FiniModel } from "./FiniModel";
import { FlyingSnack } from "./OfferingShrine";

type Place = { x: number; z: number; turn: number };
const AWAKE: Record<"wide" | "narrow", Place[]> = {
  wide: [{ x: -2.25, z: 0.35, turn: 0.2 }, { x: 0, z: -0.35, turn: 0 }, { x: 2.25, z: 0.35, turn: -0.2 }],
  narrow: [{ x: -1.13, z: 0.35, turn: 0.16 }, { x: 0, z: -0.75, turn: 0 }, { x: 1.08, z: 0.35, turn: -0.16 }],
};
/** Lying down takes more room. On phones the outer two move in, and the left one lies the other way round, so nobody is in front of a face. */
const ASLEEP_NARROW: Place[] = [{ x: -0.74, z: 0.3, turn: -0.1 }, { x: -0.2, z: -0.75, turn: 0 }, { x: 0.74, z: 0.3, turn: -0.1 }];
/** Out over the grass, one behind the other. */
const AWAY: Place[] = [{ x: -0.7, z: -8, turn: Math.PI }, { x: 0.2, z: -9.6, turn: Math.PI }, { x: 0.8, z: -7.2, turn: Math.PI }];
/** The table stands in front, where it hides nobody's energy. */
const TABLE: [number, number, number] = [0, 0, 3.9];
const IDLE = ["fin_neutral_idle2", "fin_neutral_wave", "fin_happy_jumpwave"];
/** You can see how they are doing: bouncing about, standing still, or yawning. */
const idle = (energy: number, i: number) => (energy >= 4 ? IDLE[i % IDLE.length] : energy > 1 ? "fin_neutral_idle" : "fin_neutral_yawn");
const SHUT = { eyes: EXPRESSIONS.eyes.indexOf("closed"), mouth: EXPRESSIONS.mouth.indexOf("o"), brows: 0 };

export type View = "all" | "close" | "over-tray" | "leaving";
export type Treat = { kind: SnackKind; to: number; n: number };
type Props = {
  /** Left, middle, right. */
  team: Fini[];
  picked: number | null;
  asleep: (id: number) => boolean;
  energyOf: (id: number) => number;
  /** What someone is busy doing instead of standing about. */
  doing: Record<number, string>;
  view: View;
  phase: DayPhase;
  narrow: boolean;
  name: string;
  treats: OnTable[];
  /** The treat you have picked up. */
  held: SnackKind | null;
  flying: Treat | null;
  onPick: (id: number) => void;
  /** The board is being written on. */
  naming: boolean;
  onName: () => void;
  onNamed: (name: string | null) => void;
  onBanner: () => void;
  onTreat: (kind: SnackKind) => void;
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

function Scene({ team, picked, asleep, energyOf, doing, view, phase, narrow, name, treats, held, flying, onPick, naming, onName, onNamed, onBanner, onTreat, onPantry }: Props) {
  const seats = team.map((f, i) => (narrow && asleep(f.tokenId) ? ASLEEP_NARROW : AWAKE[narrow ? "narrow" : "wide"])[i]);
  const near = seats[team.findIndex((f) => f.tokenId === picked)], fed = seats[team.findIndex((f) => f.tokenId === flying?.to)];
  return (
    <>
      <Framing view={view} narrow={narrow} at={view === "close" && near ? near.x : 0} />
      <DojoHall phase={phase} half={narrow ? 2.35 : 3.3} name={view === "all" || view === "leaving" ? name : null} onName={onName} table={view === "all" || view === "leaving" ? TABLE : null} treats={treats} held={held} onTreat={onTreat} onPantry={onPantry}
        cushions={AWAKE[narrow ? "narrow" : "wide"].slice(0, team.length).map((p, i) => ({ at: [p.x, p.z], colour: clanColor(team[i].clan), energy: energyOf(team[i].tokenId) }))}>
        {naming && view === "all" && <Html center position={[0, 4.33, -3.4]} zIndexRange={[3, 3]}><BoardInput name={name} onNamed={onNamed} /></Html>}
        {!narrow && view === "all" && <Html position={[5.2, 2.4, -3.3]} transform distanceFactor={4.6} zIndexRange={[1, 0]} ><button type="button" className="guys-banner" aria-label="Change the banner" onClick={onBanner}><BannerCloth name={name} /></button></Html>}
      </DojoHall>
      {team.map((f, i) => (
        <ArenaErrorBoundary key={f.tokenId} fallback={null}>
          <Suspense fallback={null}>
            <Guy fini={f} seat={seats[i]} to={view === "leaving" ? AWAY[i] : seats[i]} asleep={view !== "leaving" && asleep(f.tokenId)} mirror={narrow && i === 0}
              clip={doing[f.tokenId] ?? (held && favouriteFood(f.tokenId) === held ? "fin_happy_jumpwave" : null) ?? (picked === f.tokenId && energyOf(f.tokenId) > 1 ? "fin_happy_idle2" : idle(energyOf(f.tokenId), i))} speed={0.92 + i * 0.07}
              ring={view === "over-tray" && picked === f.tokenId} onPress={() => onPick(f.tokenId)} />
          </Suspense>
        </ArenaErrorBoundary>
      ))}
      {flying && fed && <Handed key={flying.n} kind={flying.kind} from={[onTable(treats.length, treats.findIndex((t) => t.kind === flying.kind)), 0.5, TABLE[2]]} to={[fed.x, asleep(flying.to) ? 0.5 : 0.95, fed.z + 0.2]} />}
    </>
  );
}

/** The board under the beam, to write on. It keeps what you wrote when you leave it, as in the notebook. */
function BoardInput({ name, onNamed }: { name: string; onNamed: (name: string | null) => void }) {
  const drop = useRef(false);
  return <input className="guys-board" autoFocus defaultValue={name} maxLength={28} aria-label="Team name" autoComplete="off" enterKeyHint="done" onFocus={(e) => e.target.select()}
    onKeyDown={(e) => { if (e.key === "Escape") drop.current = true; if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }} onBlur={(e) => onNamed(drop.current ? null : e.target.value)} />;
}
function Handed({ kind, from, to }: { kind: SnackKind; from: [number, number, number]; to: [number, number, number] }) {
  const clock = useThree((s) => s.clock), start = useMemo(() => clock.elapsedTime, [clock]);
  return <FlyingSnack kind={kind} from={from} to={to} start={start} />;
}

function Guy({ fini, seat, to, asleep, mirror, clip, speed, ring, onPress }: { fini: Fini; seat: Place; to: Place; asleep: boolean; mirror: boolean; clip: string; speed: number; ring: boolean; onPress: () => void }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null), frames = useRef(0), dozing = useRef(false);
  const going = to !== seat;
  useFrame((_, delta) => {
    const o = g.current!, dt = Math.min(delta, 0.05), p = o.position, left = Math.hypot(to.x - p.x, to.z - p.z);
    if (frames.current++ % 30 === 0) o.traverse((m) => { m.castShadow = true; });
    if (going && left > 0.05) {
      const step = Math.min(left, 3.4 * dt);
      p.x += ((to.x - p.x) / left) * step; p.z += ((to.z - p.z) / left) * step;
    } else { p.x = MathUtils.damp(p.x, to.x, 9, dt); p.z = MathUtils.damp(p.z, to.z, 9, dt); }
    // Off the cushion, over the boards, down to the grass.
    p.y = MathUtils.damp(p.y, !going ? SEAT : p.z < -4.2 ? GRASS : 0, 12, dt);
    o.rotation.y = MathUtils.damp(o.rotation.y, to.turn, 7, dt);
    if (!rig.current) return;
    if (asleep) { if (frames.current % 12 === 0) applyExpression(rig.current, SHUT); }
    else if (dozing.current) applyMoodFace(rig.current, "happy");
    dozing.current = asleep;
  });
  return (
    <group ref={g} position={[seat.x, SEAT, seat.z]} rotation-y={seat.turn} onClick={(e) => { e.stopPropagation(); onPress(); }} onPointerOver={point} onPointerOut={unpoint}>
      {ring && <mesh position-y={0.02} rotation-x={-Math.PI / 2}><ringGeometry args={[0.74, 0.86, 56]} /><meshBasicMaterial color="#ffd95f" toneMapped={false} /></mesh>}
      <group scale-x={asleep && mirror ? -1 : 1}>
        <FiniModel tokenId={fini.tokenId} mood="happy" compact rigRef={rig} clip={asleep ? "fin_custom_slumber" : going ? "fin_happy_walk" : clip} timeScale={going ? 1.5 : asleep ? 1 : speed} />
      </group>
    </group>
  );
}

/** `y`: how far down the screen the middle of them goes. `high`: how much of the room fits from top to bottom. */
function frame(view: View, narrow: boolean) {
  if (view === "over-tray") return narrow ? { y: 0.42, high: 8 } : { y: 0.38, high: 6.4 };
  if (view === "close") return narrow ? { y: 0.45, high: 5.7 } : { y: 0.6, high: 4.3 };
  if (view === "leaving") return narrow ? { y: 0.6, high: 6.4 } : { y: 0.6, high: 5 };
  return narrow ? { y: 0.6, high: 6.35 } : { y: 0.585, high: 5.85 };
}
function Framing({ view, narrow, at }: { view: View; narrow: boolean; at: number }) {
  const now = useRef({ ...frame(view, narrow), at });
  useFrame(({ camera, size }, delta) => {
    const c = camera as PerspectiveCamera, to = frame(view, narrow), n = now.current, dt = Math.min(delta, 0.05);
    n.y = MathUtils.damp(n.y, to.y, 6, dt); n.high = MathUtils.damp(n.high, to.high, 6, dt); n.at = MathUtils.damp(n.at, at, 6, dt);
    c.position.set(n.at, 1.35, 8); c.lookAt(n.at, 0.95, 0);
    // A very narrow window still shows all three.
    const high = Math.max(n.high, view === "close" ? 0 : (narrow ? 3.7 : 6.4) / (size.width / size.height));
    c.fov = (2 * Math.atan(high / 16) * 180) / Math.PI;
    c.setViewOffset(size.width, size.height, 0, (0.5 - n.y) * size.height, size.width, size.height);
    c.updateProjectionMatrix();
  });
  return null;
}
