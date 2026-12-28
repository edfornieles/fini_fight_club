/** The three small games in 3D: two in the acorn wood, and Statues at Medusa's temple. Everything that moves reads the game itself, not the page. */
import { type MutableRefObject, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { type Group, type Material, Mesh } from "three";
import type { PartyPlay, Player } from "../../game/party/party";
import type { DayPart } from "../../lib/dayparts";
import HomeScene, { type Aim } from "../home/HomeScene";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { glow, Halo, useDrawn } from "../three/diorama";
import { FiniModel } from "../three/FiniModel";
import { itemModel } from "../three/itemModels";
import { MagicStump } from "../three/MagicStump";
import { woodTint } from "../three/AcornWood";
import { Growth } from "../three/Growing";
import { chestnutModel } from "./chestnutModel";
import { petrify } from "./stone";
import { PLINTH } from "./plinth";

export type Live = { game: Player | null; theirs?: PartyPlay; /** The berry being pointed at or chosen. */ berry?: number };
type Props = { live: MutableRefObject<Live>; you: number; them: number; narrow: boolean };
const MEDUSA = 8853;

const PHASE: Record<Player["kind"], DayPart> = { statues: "dusk", chestnut: "dusk", berries: "golden" };
const AIMS: Record<Player["kind"], (narrow: boolean) => Aim> = {
  statues: (narrow) => (narrow ? { x: 0.5, y: 0.6, tall: 0.24, across: 3.7 } : { x: 0.5, y: 0.6, tall: 0.3, across: 7 }),
  chestnut: (narrow) => (narrow ? { x: 0.5, y: 0.56, tall: 0.26, across: 3.9 } : { x: 0.5, y: 0.6, tall: 0.36, across: 7 }),
  berries: (narrow) => (narrow ? { x: 0.5, y: 0.55, tall: 0.26, across: 4.1 } : { x: 0.5, y: 0.58, tall: 0.34, across: 7 }),
};

export default function PartyScene({ kind, ...rest }: Props & { kind: Player["kind"] }) {
  const Game = { statues: Statues, chestnut: Chestnut, berries: Berries }[kind];
  return (
    <HomeScene phase={PHASE[kind]} world={kind === "statues" ? "temple" : "meadow"} cast={[]} aim={AIMS[kind](rest.narrow)}>
      <Game {...rest} />
    </HomeScene>
  );
}

/** Somebody who can be moved about every frame, and told what to do now and then. */
function Actor({ id, move, act, stone, scale = 1 }: { id: number; move: (g: Group, dt: number) => void; act: () => { clip: string; speed?: number }; /** Turned to stone right now. */ stone?: () => boolean; scale?: number }) {
  const g = useRef<Group>(null), [now, setNow] = useState(() => ({ speed: 1, ...act() })), latest = useRef({ move, act, stone }), marble = useRef(false);
  latest.current = { move, act, stone };
  useFrame((_, dt) => {
    latest.current.move(g.current!, Math.min(dt, 0.1));
    const turned = !!latest.current.stone?.();
    if (turned || marble.current) petrify(g.current!, turned);
    marble.current = turned;
    const next = { speed: 1, ...latest.current.act() };
    if (next.clip !== now.clip || next.speed !== now.speed) setNow(next);
  });
  useEffect(() => void g.current?.traverse((o) => { o.castShadow = true; }), []);
  return (
    <group ref={g} scale={scale}>
      <ArenaErrorBoundary fallback={null} resetKey={id}>
        <Suspense fallback={null}>
          <FiniModel tokenId={id} mood="happy" clip={now.clip} timeScale={now.speed} compact />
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
      if (game.toss.popped) return { clip: mine ? "fin_hugesurprise" : "fin_superhappy_jumpwave" };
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

/* ── Bluff berries ── */
const SPOTS = [-1.22, 0, 1.22];
function Berries({ live, you, them }: Props) {
  const growth = useMemo(() => new Growth(), []);
  const models = useMemo(() => SPOTS.map(() => itemModel("berry")), []);
  useEffect(() => () => models.forEach((m) => m.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } })), [models]);
  const sour = useDrawn(() => glow("#eaffb0", "#6fc22c")), gold = useDrawn(() => glow("#fff3c4", "#ffc23d"));
  const fruit = useRef<(Group | null)[]>([]), bad = useRef<(Group | null)[]>([]), chosen = useRef<(Group | null)[]>([]);
  const now = () => {
    const { game, theirs, berry } = live.current, r = game?.round ?? 0, me = game?.mine.rounds?.[r] ?? {}, they = theirs?.rounds?.[r] ?? {};
    return { game, me, they, berry, stage: game?.stage ?? "hide" };
  };
  useFrame((_, dt) => {
    const { game, me, they, stage } = now(), t = performance.now() / 1000;
    SPOTS.forEach((x, i) => {
      const f = fruit.current[i];
      if (!f) return;
      const isSour = stage === "show" ? they.sour === i : stage === "hide" && game?.sour === i, picked = stage !== "hide" && me.pick === i;
      const lift = growth.up(i);
      f.position.set(x, 0.5 * lift + 0.32 + (picked ? 0.34 : 0) + Math.sin(t * 2 + i * 2) * 0.03, 1);
      f.scale.setScalar(ease(f.scale.x, lift * (picked ? 0.78 : 0.6), dt));
      f.rotation.y = picked ? t * 1.4 : Math.sin(t + i) * 0.2;
      bad.current[i]!.visible = isSour;
      chosen.current[i]!.visible = picked && !isSour;
    });
  });
  const show = (yours: boolean) => () => now().stage === "hide" === yours;
  const actor = (yours: boolean) => {
    const on = show(yours);
    return {
      move(g: Group, dt: number) {
        const { game, me, they } = now(), wave = game?.winner ? undefined : yours ? me.wave : they.wave;
        g.visible = on();
        g.position.set(ease(g.position.x, wave === undefined ? 0 : SPOTS[wave], dt, 5), 0.5, -0.1);
      },
      act() {
        const { me, they, stage } = now();
        if (stage === "show") return { clip: me.pick === they.sour ? "fin_superhappy_jumpwave" : "fin_hugesurprise" };
        return (yours ? me.wave : they.wave) === undefined ? { clip: "fin_happy_idle2" } : { clip: "fin_neutral_wave" };
      },
    };
  };
  return (
    <>
      <Actor id={you} {...actor(true)} />
      <Actor id={them} {...actor(false)} />
      {SPOTS.map((x, i) => (
        <group key={x}>
          <group position={[x, 0, 1]}><MagicStump growth={growth} i={i} r={0.5} h={0.5} tint={woodTint(PHASE.berries)} phase={PHASE.berries} /></group>
          <group ref={(g) => { fruit.current[i] = g; }} scale={0.001}>
            <group ref={(g) => { bad.current[i] = g; }} visible={false}><Halo map={sour} size={2.2} at={[0, 0, -0.3]} opacity={0.95} /></group>
            <group ref={(g) => { chosen.current[i] = g; }} visible={false}><Halo map={gold} size={1.9} at={[0, 0, -0.3]} opacity={0.8} /></group>
            <primitive object={models[i]} />
          </group>
        </group>
      ))}
    </>
  );
}
