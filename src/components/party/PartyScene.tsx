/** The three small games in 3D: Statues at Medusa's temple, Hot chestnut in the acorn wood, and the Dance-off in the electric city. Everything that moves reads the game itself, not the page. */
import { type MutableRefObject, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type Material, Mesh } from "three";
import type { PartyPlay, Player } from "../../game/party/party";
import type { DayPart } from "../../lib/dayparts";
import HomeScene, { type Aim } from "../home/HomeScene";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { glow, Halo, useDrawn } from "../three/diorama";
import type { FaceExpression } from "../../lib/finiFaceMood";
import { face, SULKS } from "../../lib/sulks";
import { FiniModel } from "../three/FiniModel";
import type { World } from "../three/CupWorld";
import { Pad } from "../three/Voltara";
import { BEAT, HOT } from "../../game/party/dance";
import { chestnutModel } from "./chestnutModel";
import { petrify } from "./stone";
import { PLINTH } from "./plinth";

export type Live = { game: Player | null; theirs?: PartyPlay };
type Props = { live: MutableRefObject<Live>; you: number; them: number; narrow: boolean };
const MEDUSA = 8853;

const PHASE: Record<Player["kind"], DayPart> = { statues: "dusk", chestnut: "dusk", dance: "night" };
const WORLDS: Record<Player["kind"], World> = { statues: "temple", chestnut: "meadow", dance: "moonlit" };
const AIMS: Record<Player["kind"], (narrow: boolean) => Aim> = {
  statues: (narrow) => (narrow ? { x: 0.5, y: 0.6, tall: 0.24, across: 3.7 } : { x: 0.5, y: 0.6, tall: 0.3, across: 7 }),
  chestnut: (narrow) => (narrow ? { x: 0.5, y: 0.56, tall: 0.26, across: 3.9 } : { x: 0.5, y: 0.6, tall: 0.36, across: 7 }),
  dance: (narrow) => (narrow ? { x: 0.5, y: 0.36, tall: 0.23, across: 4 } : { x: 0.5, y: 0.45, tall: 0.32, across: 7 }),
};

export default function PartyScene({ kind, ...rest }: Props & { kind: Player["kind"] }) {
  const Game = { statues: Statues, chestnut: Chestnut, dance: DanceOff }[kind];
  return (
    <HomeScene phase={PHASE[kind]} world={WORLDS[kind]} cast={[]} aim={AIMS[kind](rest.narrow)}>
      <Game {...rest} />
    </HomeScene>
  );
}

type Act = { clip: string; speed?: number; /** Instead of their own happy one. */ face?: FaceExpression };
const SHOCKED = face("wide", "o", "worried");
/** Somebody who can be moved about every frame, and told what to do now and then. */
function Actor({ id, move, act, stone, scale = 1 }: { id: number; move: (g: Group, dt: number) => void; act: () => Act; /** Turned to stone right now. */ stone?: () => boolean; scale?: number }) {
  const g = useRef<Group>(null), [now, setNow] = useState<Act>(() => ({ speed: 1, ...act() })), latest = useRef({ move, act, stone }), marble = useRef(false);
  latest.current = { move, act, stone };
  useFrame((_, dt) => {
    latest.current.move(g.current!, Math.min(dt, 0.1));
    const turned = !!latest.current.stone?.();
    if (turned || marble.current) petrify(g.current!, turned);
    marble.current = turned;
    const next: Act = { speed: 1, ...latest.current.act() };
    if (next.clip !== now.clip || next.speed !== now.speed || next.face !== now.face) setNow(next);
  });
  useEffect(() => void g.current?.traverse((o) => { o.castShadow = true; }), []);
  return (
    <group ref={g} scale={scale}>
      <ArenaErrorBoundary fallback={null} resetKey={id}>
        <Suspense fallback={null}>
          <FiniModel tokenId={id} mood="happy" face={now.face} clip={now.clip} timeScale={now.speed} compact />
        </Suspense>
      </ArenaErrorBoundary>
    </group>
  );
}
const ease = (from: number, to: number, dt: number, quick = 8) => from + (to - from) * (1 - Math.exp(-dt * quick));

/* ── Statues ── */
const NEAR = 1.7, FAR = -4.4;
/** Two who moved at the wrong moment, a long time ago. */
const BEFORE_YOU = [{ id: 1034, x: -PLINTH.x, turn: 0.5, clip: "fin_hugesurprise" }, { id: 1207, x: PLINTH.x, turn: -0.6, clip: "fin_neutral_wave" }];
const always = () => true;
const place = (far: number) => NEAR + (FAR - NEAR) * (far / 100);

function Statues({ live, you, them }: Props) {
  const creeper = (side: 0 | 1) => {
    let last = 0, still = 9, caught = 0, fright = 0;
    const far = () => (side ? live.current.theirs?.creep?.far : live.current.game?.creeper.far) ?? 0;
    const seen = () => (side ? live.current.theirs?.creep?.caught : live.current.game?.creeper.caught) ?? 0;
    /** Whoever loses is a statue from then on. */
    const lost = () => live.current.game?.winner === (side ? "you" : "them");
    return {
      move(g: Group, dt: number) {
        const want = far();
        if (seen() > caught) { caught = seen(); fright = 1.1; }
        fright = Math.max(0, fright - dt);
        // A friend's place comes a few times a second, so they glide between.
        const now = side ? ease(last, want, dt, want < last ? 9 : 5) : want < last ? ease(last, want, dt, 9) : want;
        still = Math.abs(now - last) > dt * 0.6 ? 0 : still + dt;
        last = now;
        g.position.set(side ? 0.88 : -0.88, 0, place(now));
        g.rotation.y = Math.PI + (side ? 0.12 : -0.12);
      },
      act() {
        if (fright || lost()) return { clip: "fin_walk", speed: 0 };
        if (far() >= 100 || live.current.game?.winner) return { clip: "fin_superhappy_jumpwave" };
        // Caught mid-step: a statue.
        return still > 0.12 && last > 0 ? { clip: "fin_walk", speed: 0 } : last > 0 ? { clip: "fin_walk", speed: 1.15 } : { clip: "fin_happy_idle2" };
      },
      stone: () => fright > 0 || lost(),
    };
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const [mine, theirs] = useMemo(() => [creeper(0), creeper(1)], []);
  const look = () => live.current.game?.look() ?? "asleep";
  const eyes = useDrawn(() => glow("#f4ffd0", "#6fe08a")), beam = useRef<Group>(null);
  return (
    <>
      <Actor
        id={MEDUSA}
        scale={2.35}
        move={(g, dt) => {
          // Her back is turned while it's safe. She starts to come round, and then she looks straight at you.
          const s = look(), turn = { asleep: Math.PI, stirring: Math.PI * 0.68, awake: 0 }[s];
          g.position.set(0, 0, FAR - 1.7);
          g.rotation.y = ease(g.rotation.y, turn, dt, s === "awake" ? 22 : 9);
          g.rotation.z = s === "stirring" ? Math.sin(performance.now() / 45) * 0.06 : ease(g.rotation.z, 0, dt);
          if (beam.current) beam.current.visible = s === "awake";
        }}
        act={() => ({ clip: look() === "awake" ? "fin_angry" : "fin_happy_idle2" })}
      />
      <group ref={beam} visible={false}><Halo map={eyes} size={6.6} at={[0, 2.8, FAR - 2.6]} opacity={0.75} /></group>
      <Actor id={you} {...mine} />
      <Actor id={them} {...theirs} />
      {BEFORE_YOU.map(({ id, x, turn, clip }) => (
        <Actor key={id} id={id} stone={always} move={(g) => { g.position.set(x, PLINTH.h, PLINTH.z); g.rotation.y = turn; }} act={() => ({ clip, speed: 0 })} />
      ))}
    </>
  );
}

/* ── Hot chestnut ── */
function Chestnut({ live, you, them }: Props) {
  const nut = useRef<Group>(null), burst = useRef<Group>(null), hot = useRef<Group>(null);
  const model = useMemo(chestnutModel, []);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  const ember = useDrawn(() => glow("#fff0b8", "#ff7a2a"));
  const at = useRef({ x: -0.62, fly: 1, from: -0.62, pop: 9, n: 0 });
  useFrame((_, step) => {
    const game = live.current.game, a = at.current, dt = Math.min(step, 0.1);
    if (!nut.current) return;
    if (!game || game.t < 0) return void (nut.current.visible = false);
    const goal = game.toss.mine ? -0.62 : 0.62, popped = game.toss.popped;
    if (goal !== a.x || game.n !== a.n) { a.from = a.x; a.x = goal; a.fly = 0; a.n = game.n; }
    a.fly = Math.min(1, a.fly + dt / 0.42);
    a.pop = popped ? a.pop + dt : 0;
    const heat = Math.min(1, (game.toss.spent + (game.toss.mine ? game.turn : 0)) / 11), t = performance.now() / 1000, shake = popped ? 0 : 0.008 + heat * 0.05;
    nut.current.visible = !popped;
    nut.current.position.set(a.from + (a.x - a.from) * a.fly + Math.sin(t * 47) * shake, 0.98 + Math.sin(a.fly * Math.PI) * 1.15 + Math.cos(t * 53) * shake, 0.85);
    nut.current.rotation.set(0.1, a.fly * Math.PI * 2, Math.sin(t * 31) * shake * 4);
    hot.current!.scale.setScalar(0.5 + heat * 1.1 + Math.sin(t * (5 + heat * 16)) * 0.08);
    burst.current!.visible = popped && a.pop < 1.4;
    burst.current!.position.set(a.x, 1, 0.9);
    burst.current!.children.forEach((c, i) => {
      const turn = i * 2.4, out = (1 - Math.exp(-a.pop * 5)) * (0.7 + (i % 4) * 0.25);
      c.position.set(Math.sin(turn) * out, Math.cos(turn) * out + 0.5 * a.pop - a.pop * a.pop * 1.5, (i % 3) * 0.1);
      c.scale.setScalar(Math.max(0.001, (0.19 - (i % 5) * 0.015) * (1.4 - a.pop)));
    });
  });
  const holder = (side: 0 | 1) => ({
    move(g: Group) {
      g.position.set(side ? 1.02 : -1.02, 0, 0);
      g.rotation.y = side ? -0.62 : 0.62;
    },
    act() {
      const game = live.current.game;
      if (!game || game.t < 0) return { clip: "fin_happy_idle2" };
      const mine = game.toss.mine === (side === 0);
      if (game.toss.popped) return mine ? { clip: "fin_hugesurprise", face: SHOCKED } : { clip: "fin_superhappy_jumpwave" };
      return mine ? { clip: "fin_happy_jump", speed: 1.3 } : { clip: "fin_happy_idle2" };
    },
  });
  return (
    <>
      <Actor id={you} {...holder(0)} />
      <Actor id={them} {...holder(1)} />
      <group ref={nut}>
        <group ref={hot}><Halo map={ember} size={1.5} at={[0, 0, -0.25]} opacity={0.85} /></group>
        <primitive object={model} scale={0.62} />
      </group>
      <group ref={burst} visible={false}>
        {Array.from({ length: 16 }, (_, i) => <mesh key={i}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={i % 3 ? "#fff1cf" : "#a65a2c"} emissive="#ffb35c" emissiveIntensity={0.25} roughness={0.8} /></mesh>)}
      </group>
    </>
  );
}

/* ── Dance-off ── */
/** The longer the run, the better they dance. */
const DANCES = [[20, "fin_dancingwithstars"], [8, "fin_happy_dancesequence"], [2, "fin_dance"], [0, "fin_happy_idle2"]] as const;
const LIT = ["#5ff0ff", "#ff7ae0"];
function DanceOff({ live, you, them }: Props) {
  const spots = [useDrawn(() => glow("#d8fbff", "#35cfff")), useDrawn(() => glow("#ffe0f8", "#ff56c8"))], beams = useRef<(Group | null)[]>([]);
  const run = (side: 0 | 1) => (side ? live.current.theirs?.dance?.streak : live.current.game?.dancer.streak) ?? 0;
  useFrame((_, dt) => {
    const t = Math.max(0, live.current.game?.t ?? 0), pulse = Math.max(0, 1 - ((t / BEAT) % 1) * 2);
    beams.current.forEach((b, i) => b?.scale.setScalar(ease(b.scale.x, 0.55 + Math.min(1, run(i as 0 | 1) / HOT) * 0.7 + pulse * 0.08, Math.min(dt, 0.1))));
  });
  const dancer = (side: 0 | 1) => ({
    move(g: Group) {
      g.position.set(side ? 1.02 : -1.02, 0.3, 0);
      g.rotation.y = side ? -0.2 : 0.2;
    },
    act() {
      const game = live.current.game;
      if (game?.winner) return game.winner === "draw" || (game.winner === "you") === !side ? { clip: "fin_superhappy_jumpwave" } : SULKS[side];
      return { clip: DANCES.find(([n]) => run(side) >= n)![1] };
    },
  });
  return (
    <>
      {[-1.02, 1.02].map((x, i) => (
        <group key={x}>
          <Pad at={[x, 0]} r={0.78} h={0.3} colour={LIT[i]} />
          <group ref={(g) => { beams.current[i] = g; }} position={[x, 1.35, -0.9]}><Halo map={spots[i]} size={4} opacity={0.75} /></group>
        </group>
      ))}
      <Actor id={you} {...dancer(0)} />
      <Actor id={them} {...dancer(1)} />
    </>
  );
}
