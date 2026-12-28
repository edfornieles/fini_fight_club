import { Friendship } from "./DojoRewards";
/**
 * Full-screen 3D Cozy Dojo Battle Arena.
 *
 * Teams walk in, bow, then take turns throwing moves across a painted meadow.
 * Battles are one against one, like a Pokémon duel: the next Fini pops in
 * when a teammate is knocked out, and nobody acts from off screen.
 */
import { Fragment, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Html } from "@react-three/drei";
import {
  DoubleSide,
  MathUtils,
  Vector3,
  type Group,
  type Material,
  Mesh,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import { FiniModel } from "./FiniModel";
import { FiniPose, FiniPoseReset, newMotion } from "./FiniPose";
import { FiniFaces } from "./FiniFaces";
import { MegaCharge } from "./MegaCharge";
import { MatchLines } from "./MatchLines";
import { Shot, STAR, type Shooters } from "./FiniShots";
import { FiniLighting } from "./FiniLighting";
import type { Tier } from "../../game/dojo/ladder";
import { CupWorld } from "./CupWorld";
import { PaintedMeadow } from "./PaintedMeadow";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { itemModel } from "./itemModels";
import { ItemIcon } from "../ItemIcon";
import { type DojoFrame, type DojoUnit, isShaky, MEGA_FULL, slide, type SnackId } from "../../game/dojo";
import { ATTACKS, beatClock, EAT_TIME, isEaten, LAND_AT, MEGA_WIND, playbackSpeed, shotAt, WALK_IN, windsUp } from "../../game/dojo/beats";
import type { DojoBeat } from "../../hooks/useDojoBeat";
import type { DayPart } from "../../lib/dayparts";
import { familyColor } from "../../lib/familyTheme";
import { teamUp } from "../../game/dojo/teamups";
import { familyMultiplier } from "../../game/dojo/matchups";
import { Impact, Rays } from "./Magic";
import { ShareShow, stunt, TeamUpShow } from "./TeamUpShow";
import { Fireworks, StringLights } from "./weather/Seasons";
import { EAT } from "../../lib/finiAssets";
import { SO_SO, SULKS } from "../../lib/sulks";

type Side = "you" | "them";
type Spot = [x: number, z: number];

/** Standing and breathing, for anyone who has asked for less movement. */
const QUIET = "fin_neutral_idle";
const calmMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useStaging(camp: boolean) {
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const tall = aspect < 0.94;
  // Frame the whole lineup in camp, then move in for the two leads.
  if (tall)
    return {
      tall,
      turn: 0,
      fov: 50,
      dist: camp ? Math.max(7.7, 2.28 / (0.466 * aspect)) : Math.max(6.9, 1.9 / (0.466 * aspect)),
      camY: camp ? (aspect > 0.52 ? 5.1 : 6.1) : 2.9,
      // A short phone has the cards higher up, so everyone moves up too.
      lookY: camp ? (aspect > 0.52 ? 0.45 : 1.35) : 1.45,
    };
  return {
    tall,
    turn: 0,
    fov: 39,
    dist: camp ? Math.max(10.1, 5.85 / (0.354 * aspect)) : Math.max(7.8, 3.25 / (0.354 * aspect)),
    camY: camp ? 2.8 : 2.1,
    lookY: camp ? 0.75 : 1.3,
  };
}

/** In place of a number in line: beside the one who is fighting, for a team-up. */
const HELPING = -1;
function spotFor(side: Side, index: number, camp: boolean, tall: boolean): Spot {
  const d = side === "you" ? -1 : 1;
  // The friend behind comes out to help.
  if (index === HELPING) return tall ? [d * 1.52, -d * 0.8 - 0.75] : [d * 3.05, -0.35];
  // Upright phones: close enough in that the biggest mushroom hat still fits.
  if (!camp) return tall ? [d * 0.8, -d * 0.8] : [d * 1.6, 0.2];
  // Before a battle on a phone the rivals wait further back, over your team's heads.
  if (tall) return side === "you" ? [(index - 1) * 1.36, index === 1 ? 0.5 : 0.2] : [(index - 1) * 2, index === 1 ? -5.1 : -4.8];
  return [d * [1.58, 3.28, 4.65][index], [0.42, -0.89, 0.32][index]];
}
function wingsFor(side: Side, spot: Spot, tall: boolean): Spot {
  const dir = side === "you" ? -1 : 1;
  return tall ? (side === "you" ? [-4, spot[1]] : [4, spot[1]]) : [spot[0] + dir * 5, spot[1]];
}

/** Low field camera: swings in at the start, leans in on a hit, and settles. */
function BattleCamera({
  mode,
  impactKey,
  power,
  winner,
  pair,
}: {
  mode: "camp" | "battle";
  impactKey: string;
  power: number;
  winner: Side | null;
  /** Two doing something together: they get the middle of the picture, unless it is aimed at the rival. */
  pair: { side: Side; aimed: boolean } | null;
}) {
  const { dist, camY, lookY, fov, tall } = useStaging(mode === "camp");
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const look = useRef(new Vector3(0, 1.1, 0));
  /** Resting position; shake is added on top so it can never build up. */
  const base = useRef(new Vector3());
  const since = useRef(9);
  const ready = useRef(false);
  const calm = useMemo(calmMotion, []);

  useEffect(() => {
    since.current = 0;
  }, [impactKey]);
  useEffect(() => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (mode === "battle" && !calm) {
      base.current.set(tall ? -1.6 : -4.2, tall ? 1.7 : 1.6, dist * (tall ? 0.9 : 0.8));
      look.current.set(tall ? 0 : 0.8, 1, 0);
    }
  }, [camera, mode, fov, calm, dist, tall]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    since.current += dt;
    const hit = calm || !impactKey ? 0 : power * Math.exp(-since.current * 5.5);
    const side = winner === "you" ? -1 : winner === "them" ? 1 : 0;
    const two = pair ? (pair.side === "you" ? -1 : 1) * (tall ? 1.05 : 1.9) * (pair.aimed ? 0.45 : 1) : 0;
    // Yours lost: they stay in front, sulking, with the winner dancing behind.
    const focusX = side > 0 ? 0 : side ? side * (tall ? 0.8 : 1.6) : two;
    const goalDist = side > 0 ? dist * 0.92 : side ? dist * 0.78 : pair && !pair.aimed && !tall ? dist * 0.9 : pair && tall ? dist * 1.1 : dist;
    // Camp opens already framed. Easing out from the middle of the scene cut off the outer two at first.
    if (!ready.current && mode === "camp") {
      base.current.set(focusX, camY, goalDist);
      look.current.set(focusX, lookY, tall ? 0.4 : 0);
    }
    const k = !ready.current ? 60 : pair ? 5 : 1.9;
    ready.current = true;
    base.current.x = MathUtils.damp(base.current.x, focusX, k, dt);
    base.current.y = MathUtils.damp(base.current.y, camY, k, dt);
    base.current.z = MathUtils.damp(base.current.z, goalDist, k, dt);
    look.current.x = MathUtils.damp(look.current.x, focusX, k, dt);
    look.current.y = MathUtils.damp(look.current.y, lookY, k, dt);
    look.current.z = MathUtils.damp(look.current.z, tall ? 0.4 : 0, k, dt);
    camera.position.copy(base.current);
    camera.lookAt(look.current);
    camera.translateZ(-hit * 0.45);
    camera.translateY(Math.sin(since.current * 46) * hit * 0.03);
  });
  return null;
}

/** Knocked-out Finis sit and see stars. They never sink or vanish. */
function DizzyStars() {
  const ref = useRef<Group>(null);
  const calm = useMemo(calmMotion, []);
  useFrame(({ clock }) => {
    if (!calm) ref.current!.rotation.y = clock.elapsedTime * 2.4;
  });
  return (
    <group ref={ref} position={[0, 1.72, 0.1]}>
      {[0, 1, 2].map((i) => (
        <Billboard key={i} position={[Math.cos(i * 2.09) * 0.42, 0, Math.sin(i * 2.09) * 0.42]} scale={0.1}>
          <mesh geometry={STAR}>
            <meshBasicMaterial color="#ffd84a" side={DoubleSide} toneMapped={false} />
          </mesh>
        </Billboard>
      ))}
    </group>
  );
}

function castShadows(rig: MutableRefObject<Object3D | null>, done: MutableRefObject<Object3D | null>) {
  if (!rig.current || rig.current === done.current) return;
  rig.current.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  done.current = rig.current;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The snack a Fini is having, held in front of its tummy so its face stays clear: in it pops, three bites, gone. */
function Treat({ snack, still }: { snack: SnackId; still: boolean }) {
  const g = useRef<Group>(null);
  const time = useRef(0);
  const model = useMemo(() => itemModel(snack), [snack]);
  useEffect(
    () => () =>
      model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
      }),
    [model],
  );
  useFrame((_, dt) => {
    if (!g.current) return;
    time.current += dt * playbackSpeed();
    const u = time.current / EAT_TIME;
    const left = u < 0.27 ? 1 : u < 0.41 ? 0.74 : u < 0.55 ? 0.46 : 0;
    // Quick to pop up, and a little squeeze with every bite.
    const next = still ? 1 : u < 0.08 ? u / 0.08 : left;
    const size = MathUtils.damp(g.current.scale.x, 0.46 * next, 22, dt);
    g.current.scale.setScalar(Math.max(0.001, size));
    if (!still) g.current.rotation.set(0.12, -0.25 + Math.sin(time.current * 4) * 0.3, Math.sin(time.current * 7) * 0.08);
  });
  return (
    <group ref={g} position={[0, 0.6, 0.62]} scale={0.001}>
      <primitive object={model} />
    </group>
  );
}

function ArenaFighter({
  unit,
  side,
  index,
  isFront,
  helping,
  entering,
  acts,
  takes,
  beat,
  beatIdx,
  battleWon,
  beaten,
  campMode,
  shooters,
  selected,
  onSelect,
  onGrab,
  heldX,
  snack,
  strong = 1,
  waving = false,
}: {
  unit: DojoUnit;
  side: Side;
  index: number;
  isFront: boolean;
  /** Out beside its friend for a team-up. */
  helping: boolean;
  /** Stepping in and using its entrance move. */
  entering: boolean;
  /** Which of this beat's shots this Fini throws, and which it is hit by. */
  acts: { n: number; at: number; mega?: boolean }[];
  takes: { n: number; at: number; damage: number; multiplier: number; mega?: boolean; big?: string }[];
  beat: DojoBeat;
  beatIdx: number;
  battleWon: boolean;
  /** Yours, still there after a lost battle. */
  beaten: boolean;
  campMode: boolean;
  shooters: Shooters;
  selected?: boolean;
  onSelect?: () => void;
  onGrab?: (e: PointerEvent) => void;
  /** Being slid along the line: where the finger is. */
  heldX?: MutableRefObject<number>;
  /** What it is eating right now, if anything. */
  snack?: SnackId;
  /** Before a battle: how hard the one of yours facing this rival hits it. Over 1 is strong. */
  strong?: number;
  waving?: boolean;
}) {
  const ref = useRef<Group>(null);
  const body = useRef<Group>(null);
  const arrival = useRef<Group>(null);
  const glints = useRef<Group>(null);
  const popStart = useRef(-Infinity);
  const wasFront = useRef(isFront || helping);
  const rig = useRef<Object3D | null>(null);
  const shadowed = useRef<Object3D | null>(null);
  const motion = useRef(newMotion(unit.tokenId % 11));
  const saved = useMemo(() => new Map(), []);
  const munch = useRef(false);
  const { tall } = useStaging(campMode);
  const solo = !campMode;
  const offstage = !campMode && !isFront && !helping;
  const calm = useMemo(calmMotion, []);
  const show = !campMode && beat.frame.teamUp?.side === side && (isFront || helping) ? beat.frame.teamUp : undefined;

  const ko = unit.hp <= 0 && beat.settled && !battleWon && !beaten;
  const sulk = beaten ? SULKS[unit.tokenId % 3] : undefined;
  const home = spotFor(side, helping ? HELPING : index, campMode, tall);
  const wings = wingsFor(side, home, tall);
  const spot = offstage ? wings : home;
  const initialSpot = useRef<[number, number, number]>([spot[0], 0, spot[1]]);
  const intro = !campMode && beatIdx === 0;

  useEffect(() => {
    const id = `${side}-${unit.tokenId}`;
    shooters.set(id, { group: ref.current!, rig, tokenId: unit.tokenId });
    return () => {
      shooters.delete(id);
    };
  }, [shooters, side, unit.name, unit.tokenId]);

  useFrame((_, raw) => {
    const g = ref.current;
    if (!g) return;
    castShadows(rig, shadowed);
    const dt = Math.min(raw, 0.05);
    const t = beatClock(beat.start.current);

    // Both teammates share the same mark. Only the first pair walks in.
    const walking = intro && isFront && !calm && t < WALK_IN;
    const p = walking ? 1 - (1 - t / WALK_IN) ** 1.6 : 1;
    // Before a battle they shuffle along to a new place in line, and one that is held follows the finger.
    if (campMode && !calm) {
      g.position.x = MathUtils.damp(g.position.x, heldX ? heldX.current : spot[0], heldX ? 30 : 11, dt);
      g.position.z = MathUtils.damp(g.position.z, spot[1] + (heldX ? 0.35 : 0), 11, dt);
    } else {
      g.position.x = MathUtils.lerp(wings[0], spot[0], p);
      g.position.z = spot[1];
    }

    // Each side changes independently, including simultaneous knockouts.
    const out = isFront || helping;
    if (out && !wasFront.current && !intro && !calm) popStart.current = performance.now();
    wasFront.current = out;
    const progress = out && !intro ? Math.min(1, (performance.now() - popStart.current) / 420) : 1;
    const remaining = 1 - progress;
    const pop = arrival.current!;
    pop.scale.setScalar(1 + remaining * remaining * (2.1 - 3.1 * remaining));
    pop.position.y = Math.sin(Math.PI * progress) * remaining * 0.32;
    const stars = glints.current!;
    stars.visible = progress < 1;
    if (stars.visible) {
      stars.children.forEach((star, i) => {
        const angle = (i / stars.children.length) * Math.PI * 2;
        const radius = 0.25 + 0.86 * (1 - remaining ** 3);
        star.position.set(Math.sin(angle) * radius, 0.88 + Math.cos(angle) * radius, 0.38);
        star.scale.setScalar(0.15 * Math.sin(Math.PI * progress));
      });
    }
    const ps = motion.current;
    ps.walk = MathUtils.damp(ps.walk, walking ? 1 : 0, 12, dt);
    ps.stride += dt * 13;
    // Keep reserves mounted for portraits and instant swaps, but never show
    // the outgoing and incoming fighter together on the same side.
    g.visible = !offstage;
    const trick = show && !calm ? stunt(show.id, t, isFront) : null;
    const goal = (trick?.size ?? 1) * (campMode ? (selected || heldX ? 1.02 : 0.86) : 1.14);
    g.position.y =
      heldX && !calm ? MathUtils.damp(g.position.y, 0.24, 14, dt) : trick?.up ?? 0;
    g.scale.setScalar(MathUtils.damp(g.scale.x, goal, trick ? 26 : 8, dt));

    const m = motion.current;
    m.t = t;
    m.gesture = ATTACKS[unit.family].gesture;
    m.acts = campMode ? [] : acts;
    m.takes = campMode ? [] : takes;
    m.flourish = !!show || (isFront && beat.frame.own?.tokenId === unit.tokenId && beat.frame.own.side === side) || (entering && !acts.length);
    m.bowing = intro;
    m.dizzy = ko;
    m.ready = isFront && !campMode;
    m.still = battleWon || beaten || calm;
    const acting = m.acts.some((s) => t > s.at - (s.mega ? MEGA_WIND : 0.1) && t < s.at + LAND_AT);

    const dir = side === "you" ? 1 : -1;
    // Nearly side-on, with your Fini a little closer and turned out so its face shows.
    // Turn slightly toward the camera so the nearer face remains visible.
    const facing = battleWon
      ? 0
      : beaten
      ? 0.18
      : campMode
        ? dir * (tall ? (side === "you" ? 0.12 : -0.12) : 0.27)
        : munch.current // Turns to you while it eats, so you can see its face.
          ? dir * 0.3
          : isFront && (acting || (intro && t > WALK_IN))
          ? dir * (tall ? 1.12 : 1.35)
          : dir * (isFront ? 1.02 : 0.58);
    const yaw = walking ? (dir * Math.PI) / 2 : facing;
    g.rotation.y += wrap(yaw - g.rotation.y) * (campMode ? 1 : 1 - Math.exp(-dt * 11));
  });

  // Munch once, then back to normal, even if the battle is paused on this moment.
  const fan = strong > 1 ? " is-good" : strong < 1 ? " is-bad" : "";
  const [munching, setMunching] = useState(false);
  useEffect(() => {
    if (!snack) return;
    setMunching(true);
    const done = setTimeout(() => setMunching(false), (EAT_TIME * 1000) / playbackSpeed());
    return () => {
      clearTimeout(done);
      setMunching(false);
    };
  }, [snack, beatIdx]);
  const eating = munching && !!snack && !battleWon && !beaten;
  munch.current = eating;

  const clip = eating
    ? EAT.clip
    : calm
    ? QUIET
    : sulk
    ? sulk.clip
    : ko
    ? "fin_neutral_idle"
    : battleWon
      ? ["fin_superhappy_jumpwave", "fin_dance", "fin_happy_jumpwave"][index]
      : selected || show || waving
        ? "fin_happy_jumpwave"
        : !isFront
          ? ["fin_neutral_wave", "fin_happy_idle2", "fin_neutral_idle2"][unit.tokenId % 3]
          : "fin_happy_idle2";
  const team = side === "you" ? "#f0609e" : "#5f7fe8";
  const bubble = !beat.settled && (acts.some((s) => s.n === beat.landed) || (entering && !acts.length));
  const hit = takes.find((h) => h.n === beat.landed - 1);

  return (
    <group
      ref={ref}
      position={initialSpot.current}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation();
              // Letting go after a slide is not a press.
              if (e.delta < 8) onSelect();
            }
          : undefined
      }
      onPointerDown={
        onGrab
          ? (e) => {
              e.stopPropagation();
              onGrab(e.nativeEvent);
            }
          : undefined
      }
      onPointerOver={onGrab && (() => { document.body.style.cursor = "grab"; })}
      onPointerOut={onGrab && (() => { document.body.style.cursor = ""; })}
    >
      <mesh rotation-x={-Math.PI / 2} position-y={0.014}>
        <ringGeometry args={[0.52, selected ? 0.68 : 0.58, 40]} />
        <meshBasicMaterial
          color={selected ? "#ffd84a" : team}
          transparent
          opacity={ko ? 0.25 : selected || isFront ? 0.95 : 0.55}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01}>
        <circleGeometry args={[0.44, 28]} />
        <meshBasicMaterial color="#23585a" transparent opacity={0.3} depthWrite={false} toneMapped={false} />
      </mesh>

      {isFront && !battleWon && unit.hp > 0 && !campMode && (
        <MegaCharge charge={unit.sparks} shaky={unit.sparks > 0 && isShaky(unit)} calm={calm} start={beat.start} fireAt={acts.find((a) => a.mega)?.at} />
      )}
      {campMode && unit.charged && <MegaCharge charge={MEGA_FULL} shaky={false} calm={calm} start={beat.start} />}
      {side === "you" && !ko && <Friendship id={unit.tokenId} />}
      <group ref={glints} visible={false}>
        {Array.from({ length: 7 }, (_, i) => (
          <Billboard key={i}>
            <mesh geometry={STAR}>
              <meshBasicMaterial color={i % 2 ? "#fffbe1" : "#ffd75a"} side={DoubleSide} toneMapped={false} />
            </mesh>
          </Billboard>
        ))}
      </group>
      <group ref={arrival}>
        <group ref={body}>
          <Suspense fallback={null}>
            <FiniPoseReset saved={saved} />
            <FiniModel
              tokenId={unit.tokenId}
              clip={clip}
              mood="happy"
              face={sulk?.face ?? (ko ? SO_SO : undefined)}
              timeScale={eating ? (EAT.length / EAT_TIME) * playbackSpeed() : ko ? 0.7 : beaten ? 1 : isFront ? 1.25 : 1}
              rigRef={rig}
            />
            <FiniPose rig={rig} body={body} motion={motion} saved={saved} />
          </Suspense>
          {ko && !battleWon && <DizzyStars />}
        </group>
      </group>

      {/* A rival's name before the battle. Your own three have their cards at the bottom. On an upright screen the
          title is right above their heads, so it goes under their feet. */}
      {campMode && side === "them" && (
        <Html position={[0, tall ? -0.5 : 2.12, 0]} center zIndexRange={[10, 0]}>
          <div className={`arena-tag${fan}`}>
            <b>{unit.name}</b>
            <span>
              ⚔ {unit.atk} ♥ {unit.hp}
              {unit.held && <ItemIcon id={unit.held} />}
            </span>
          </div>
        </Html>
      )}
      {bubble && !ko && !offstage && entering && (
        <Html position={[0, 1.95, 0]} center zIndexRange={[10, 0]}>
          <div className="arena-bubble" key={beatIdx}>
            <ItemIcon id={unit.move} />
          </div>
        </Html>
      )}

      {eating && <Treat snack={snack} still={calm} />}
      {eating && (
        <Html position={[0, 0.74, 0.75]} center distanceFactor={tall ? 7.5 : 6.5} zIndexRange={[14, 11]}>
          <div className="arena-snack" style={{ animationDuration: `${EAT_TIME / playbackSpeed()}s` }} aria-hidden="true">
            <i>💗</i>
            <i>💗</i>
            <i>💗</i>
          </div>
        </Html>
      )}
      {hit && !offstage && (
        <Html position={[0, solo ? 1.75 : 1.5, 0.5]} center zIndexRange={[15, 11]}>
          <div
            key={`${beatIdx}-${hit.n}`}
            className={`arena-pop${hit.damage === 0 ? " is-block" : hit.mega ? " is-super is-mega" : hit.multiplier > 1 ? " is-super" : ""}`}
          >
            {hit.damage === 0 ? "Blocked!" : hit.damage}
            {hit.damage > 0 && (hit.mega || hit.multiplier > 1) && (
              <small>{hit.big === "strike" ? "Everything!" : hit.mega ? "Mega!" : "Super strong!"}</small>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

/** Finds everyone's place for a team-up. */
function TeamUpAt({ up, start }: { up: NonNullable<DojoFrame["teamUp"]>; start: DojoBeat["start"] }) {
  const { tall } = useStaging(false);
  const at = (side: Side, index: number): [number, number, number] => { const [x, z] = spotFor(side, index, false, tall); return [x, 0, z]; };
  return <TeamUpShow id={up.id} start={start} front={at(up.side, 0)} back={at(up.side, HELPING)} foe={at(up.side === "you" ? "them" : "you", 0)} still={calmMotion()} />;
}

function ShareAt({ side, start }: { side: Side; start: DojoBeat["start"] }) {
  const { tall } = useStaging(false);
  const at = (s: Side): [number, number, number] => { const [x, z] = spotFor(s, 0, false, tall); return [x, 0, z]; };
  return <ShareShow start={start} front={at(side)} foe={at(side === "you" ? "them" : "you")} still={calmMotion()} />;
}

/** Rays turning behind whoever won. */
function WinnersLight({ side }: { side: Side }) {
  const { tall } = useStaging(false);
  const [x, z] = spotFor(side, 0, false, tall);
  return <Rays at={[x, 1.2, z - 1]} size={7} colour={side === "you" ? "#ffcf5c" : "#8fa6ff"} />;
}

/** Lights strung over the final, and fireworks for whoever takes the trophy. */
function Festival({ fire }: { fire: boolean }) {
  const time = useMemo(() => ({ value: 0 }), []);
  const calm = useMemo(calmMotion, []);
  useFrame((_, dt) => {
    time.value += Math.min(dt, 0.05);
  });
  return (
    <>
      <group position={[0, 0.5, -1.4]} scale={1.35}>
        <StringLights time={time} bright={1} />
      </group>
      {fire && !calm && <Fireworks time={time} />}
    </>
  );
}

function Formation({ camp, children }: { camp: boolean; children: React.ReactNode }) {
  return <group rotation-y={useStaging(camp).turn}>{children}</group>;
}

/** Sliding one of yours along the line. Gives the grab handler, and works out where the finger is in the scene. */
function useSlide(team: number, onMove?: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const x = useRef(0);
  /** Turns a spot on the screen into a place along the line. Set from inside the scene. */
  const along = useRef<((clientX: number, clientY: number) => { x: number; to: number }) | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => { stop.current?.(); document.body.style.cursor = ""; }, []);
  const grab = (from: number) => (down: PointerEvent) => {
    if (!onMove || stop.current) return;
    let to = from, moving = false;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      if (!moving && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 8) return;
      const at = along.current!(e.clientX, e.clientY);
      x.current = at.x;
      if (!moving || at.to !== to) setDrag({ from, to: (to = Math.min(team - 1, at.to)) });
      moving = true;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      stop.current!();
      if (moving && e.type === "pointerup" && to !== from) onMove(from, to);
    };
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      stop.current = null;
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  return { drag, x, along, grab };
}

function Finger({ along }: { along: ReturnType<typeof useSlide>["along"] }) {
  const { camera, gl } = useThree();
  const { tall } = useStaging(true);
  useEffect(() => {
    along.current = (cx, cy) => {
      const box = gl.domElement.getBoundingClientRect();
      const ray = new Vector3(((cx - box.x) / box.width) * 2 - 1, 1 - ((cy - box.y) / box.height) * 2, 0.5).unproject(camera).sub(camera.position);
      const spots = [0, 1, 2].map((i) => spotFor("you", i, true, tall)[0]);
      const x = camera.position.x + (ray.x / ray.z) * (0.3 - camera.position.z);
      const to = spots.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(spots[best] - x) ? i : best), 0);
      return { x: MathUtils.clamp(x, Math.min(...spots) - 0.3, Math.max(...spots) + 0.3), to };
    };
  }, [along, camera, gl, tall]);
  return null;
}

/** A line from each of yours to the rival opposite, brightest for the two who begin. */
function Opposite({ you, them }: { you: DojoUnit[]; them: DojoUnit[] }) {
  const { tall } = useStaging(true);
  return (
    <>
      {you.map((u, i) => (
        <MatchLines key={i} from={spotFor("you", i, true, tall)} to={spotFor("them", i, true, tall)} bend={tall ? 0 : 0.7 + i * 0.95} lead={i === 0} good={familyMultiplier(u.family, them[i].family)} />
      ))}
    </>
  );
}

export default function DojoArena3D({
  frame,
  beat,
  phase,
  world,
  final = false,
  frameIdx,
  battleDone,
  outcome,
  mode = "battle",
  selectedSlot = null,
  onSelectUnit,
  onMoveUnit,
  onFace,
  waving,
}: {
  frame: DojoFrame;
  beat: DojoBeat;
  phase: DayPart;
  /** Each cup is fought in its own world. A practice stays in the meadow. */
  world?: Tier;
  /** The battle for the trophy: strings of lights, and fireworks if you win it. */
  final?: boolean;
  frameIdx: number;
  battleDone: boolean;
  outcome: "you" | "them" | "draw";
  mode?: "camp" | "battle";
  selectedSlot?: number | null;
  onSelectUnit?: (index: number) => void;
  /** Slid along the line to a new place. */
  onMoveUnit?: (from: number, to: number) => void;
  /** Called with a picture of each Fini's face once its model is ready. */
  onFace: (tokenId: number, url: string) => void;
  /** Playing live: whose Finiboos are waving at the other side. */
  waving?: Partial<Record<Side, boolean>>;
}) {
  const isCamp = mode === "camp";
  const { shown, landed, settled, start } = beat;
  const small = useMemo(() => window.innerWidth < 700, []);
  const shooters = useMemo<Shooters>(() => new Map(), []);
  // A Fini at zero health stays up until the beat ends, so it can answer back.
  const lead = beat.lead;
  const hits = isCamp ? [] : frame.hits;
  const done = battleDone && settled;
  const { drag, x, along, grab } = useSlide(frame.you.length, isCamp ? onMoveUnit : undefined);
  const line = drag ? slide(frame.you, drag.from, drag.to) : frame.you;

  const fighters = (side: Side, units: DojoUnit[]) =>
    units.map((u, i) => (
      <ArenaFighter
        key={`${side}-${u.tokenId}`}
        unit={u}
        side={side}
        index={side === "you" && drag ? line.findIndex((v) => v.tokenId === u.tokenId) : i}
        isFront={!isCamp && i === lead[side] && (!done || outcome !== "you" || side === "you")}
        helping={!isCamp && !done && frame.teamUp?.side === side && frame.teamUp.back === u.tokenId}
        entering={!isCamp && !!frame.entrants?.some((e) => e.side === side && e.tokenId === u.tokenId)}
        acts={hits.flatMap((h, n) =>
          h.targetSide !== side && h.attackerId === u.tokenId ? [{ n, at: shotAt(hits, n), mega: windsUp(h) }] : [],
        )}
        takes={hits.flatMap((h, n) =>
          h.targetSide === side && h.targetId === u.tokenId
            ? [{ n, at: shotAt(hits, n), damage: h.damage, multiplier: h.multiplier, mega: windsUp(h), big: h.big }]
            : [],
        )}
        beat={beat}
        beatIdx={frameIdx}
        battleWon={done && outcome === side}
        beaten={done && outcome === "them" && side === "you" && i === lead.you}
        strong={isCamp && !waving && side === "them" ? familyMultiplier((drag || selectedSlot === null ? line[i] : line[selectedSlot]).family, u.family) : 1}
        campMode={isCamp}
        waving={waving?.[side]}
        shooters={shooters}
        selected={side === "you" && isCamp && selectedSlot === i}
        snack={
          !isCamp && settled
            ? frame.uses
                ?.filter((x) => x.side === side && x.tokenId === u.tokenId && isEaten(x))
                .map((x) => x.item as SnackId)[0]
            : undefined
        }
        onGrab={side === "you" && isCamp && onMoveUnit ? grab(i) : undefined}
        heldX={side === "you" && drag?.from === i ? x : undefined}
        onSelect={side === "you" && isCamp && onSelectUnit ? () => onSelectUnit(i) : undefined}
      />
    ));

  return (
    <ArenaErrorBoundary fallback={null} resetKey={frame.you.map((u) => u.tokenId).join("-")}>
      <Canvas
        shadows
        camera={{ fov: 39, position: [0, 2.35, 11] }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%" }}
      >
        {world ? <CupWorld tier={world} phase={phase} light={small} /> : <PaintedMeadow phase={phase} light={small} />}
        <FiniLighting phase={phase} sparkles={!calmMotion()} sparkleCount={34} sparkleScale={[12, 3.6, 6]} />
        {final && <Festival fire={done && outcome !== "them"} />}
        {done && outcome !== "draw" && <WinnersLight side={outcome} />}
        <BattleCamera
          mode={mode}
          impactKey={landed ? `${frameIdx}-${landed}` : ""}
          power={hits[landed - 1] && windsUp(hits[landed - 1]) ? 2.4 : 1}
          winner={done && outcome !== "draw" ? outcome : null}
          pair={!isCamp && frame.teamUp ? { side: frame.teamUp.side, aimed: !!teamUp(frame.teamUp.id).hurt } : !isCamp && frame.own ? { side: frame.own.side, aimed: true } : null}
        />
        {isCamp && onMoveUnit && <Finger along={along} />}
        {isCamp && !waving && <Opposite you={line} them={frame.them} />}
        <Formation camp={isCamp}>
          {fighters("you", shown.you)}
          {fighters("them", shown.them)}
        </Formation>
        {!isCamp && frame.teamUp && <TeamUpAt key={frameIdx} up={frame.teamUp} start={start} />}
        {!isCamp && frame.own && <ShareAt key={`own-${frameIdx}`} side={frame.own.side} start={start} />}
        <FiniFaces shooters={shooters} onFace={onFace} />
        {hits.map((h, i) => {
          const side: Side = h.targetSide === "you" ? "them" : "you";
          const by = frame[side].find((u) => u.tokenId === h.attackerId);
          return (
            by && (
              <Fragment key={`${frameIdx}-${i}`}>
              <Impact on={`${h.targetSide}-${h.targetId}`} shooters={shooters} at={shotAt(hits, i)} start={start} colour={familyColor(by.family)} power={h.damage === 0 ? 0 : windsUp(h) ? 2 : h.multiplier > 1 ? 1.4 : 1} />
              <Shot
                from={shooters.get(`${side}-${h.attackerId}`)}
                to={shooters.get(`${h.targetSide}-${h.targetId}`)}
                kind={ATTACKS[by.family].kind}
                at={shotAt(hits, i)}
                mega={windsUp(h)}
                start={start}
                blocked={h.damage === 0}
              />
              </Fragment>
            )
          );
        })}
      </Canvas>
    </ArenaErrorBoundary>
  );
}
