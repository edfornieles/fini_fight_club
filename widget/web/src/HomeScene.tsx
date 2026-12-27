/** Living with your Fini: stroke it, feed it by hand, or keep the ball up together. */
import { useEffect, useMemo, useRef } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type Group, type Mesh, type MeshBasicMaterial, Plane, Raycaster, Vector2, Vector3 } from "three";
import type { DayPhase } from "../../../src/lib/daylight";
import { Actor, type ActorApi, type OnMove } from "./Actor";
import { RainLife } from "./RainLife";
import { Bursts, type BurstApi } from "./Bursts";
import { Camera } from "./camera";
import { EAT, LEAF } from "./clips";
import { haptic, type Mood } from "./native";
import { phaseFor, Place, placeFor } from "./Place";
import { Ball, type Snack, SnackModel, SNACKS } from "./Snacks";
import { sound } from "./sound";

export type Panel = "" | "feed" | "play" | "chat";
type Props = {
  fini: number; mood: Mood; source: string; sky: string; series: number[]; panel: Panel; lift: number;
  /** The time of day, when it isn't now: for taking pictures. */
  phase?: DayPhase;
  actor: React.MutableRefObject<ActorApi | null>;
  onStroke: () => void;
  /** Returns false when it's too full. */
  onFeed: (what: Snack) => boolean;
  onRally: (count: number, over: boolean) => void;
};
const HOMES: Record<Snack, [number, number, number]> = { strawberry: [-0.55, 0.24, 1.75], cookie: [0, 0.24, 1.95], cupcake: [0.55, 0.24, 1.75] };
const REST = new Vector3(0, 0.22, 1.95);
const ray = new Raycaster(), ndc = new Vector2(), hit = new Vector3(), mouth = new Vector3(), v = new Vector3();

export function HomeScene({ fini, mood, source, sky, series, panel, lift, phase = phaseFor(new Date().getHours()), actor, onStroke, onFeed, onRally }: Props) {
  const { camera, gl } = useThree();
  const burst = useRef<BurstApi>(null), finger = useRef(new Plane(new Vector3(0, 0, 1), -1.5)).current;
  const at = (x: number, y: number) => {
    const r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
    return ray.ray.intersectPlane(finger, hit);
  };
  const wake = () => { actor.current?.boing(0.35); };

  // ---- stroking
  const rub = useRef({ on: false, far: 0, x: 0, y: 0, count: 0 }).current;
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!rub.on) return;
      rub.far += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
      rub.x = e.clientX;
      rub.y = e.clientY;
      if (rub.far < 90) return;
      rub.far = 0;
      const a = actor.current, p = at(e.clientX, e.clientY);
      if (!a || !p) return;
      a.face("love", 1300);
      a.boing(rub.count % 2 ? 0.1 : -0.12);
      burst.current?.("heart", p, 2, 0.8);
      sound.heart(rub.count);
      sound.purr();
      haptic("tick");
      if (rub.count++ % 5 === 0) onStroke();
    };
    const up = () => { rub.on = false; };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  });
  const touch = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    Object.assign(rub, { on: true, far: 40, x: e.clientX, y: e.clientY });
    wake();
    sound.tap();
  };

  // ---- feeding
  const foods = useRef<Partial<Record<Snack, Group | null>>>({});
  const meal = useRef({ held: null as Snack | null, pos: new Vector3(), eating: null as Snack | null, t: 0, bites: 0, open: false, from: new Vector3() }).current;
  const pick = (kind: Snack) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (meal.held || meal.eating) return;
    meal.held = kind;
    meal.pos.copy(foods.current[kind]!.position);
    sound.swish();
    haptic("click");
    const move = (ev: PointerEvent) => { const p = at(ev.clientX, ev.clientY); if (p) meal.pos.set(p.x, Math.max(0.2, p.y + 0.18), p.z); };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      const a = actor.current;
      meal.held = null;
      meal.open = false;
      a?.look(null);
      a?.face(null);
      if (!a || !near(meal.pos)) return;
      if (!onFeed(kind)) { a.boing(-0.2); a.face("poorly", 1400); return; }
      Object.assign(meal, { eating: kind, t: 0, bites: 0 });
      meal.from.copy(meal.pos);
      void a.act(EAT);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  /** Near its face as you see it on the screen, whatever the depth. */
  const near = (p: Vector3) => {
    const a = actor.current!.mouth(mouth).clone().project(camera), b = v.copy(p).project(camera), aspect = gl.domElement.clientWidth / gl.domElement.clientHeight;
    return Math.hypot((a.x - b.x) * aspect, a.y - b.y) < 0.24;
  };

  // ---- the ball: tap it as it comes to you
  const ball = useRef<Group>(null), ring = useRef<Mesh>(null);
  const game = useRef({ on: false, t: 0, time: 1, to: false, from: new Vector3().copy(REST), end: new Vector3(), count: 0, lost: 0, spin: 0 }).current;
  const serve = () => {
    const a = actor.current;
    if (!a) return;
    game.from.copy(ball.current!.position);
    a.top(game.end);
    game.end.z += 0.12;
    Object.assign(game, { on: true, to: true, t: 0, time: Math.max(0.42, 0.62 - game.count * 0.008), lost: 0 });
    burst.current?.("star", game.from, 5, 0.7);
    sound.boing(game.count);
    haptic("click");
  };
  const hitBall = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!game.on && !game.lost) { game.count = 0; serve(); }
    else if (game.on && !game.to && game.t > 0.5) { game.count++; onRally(game.count, false); serve(); }
  };
  useEffect(() => { // leaving the game puts everything away
    if (panel !== "play") { Object.assign(game, { on: false, lost: 0, count: 0 }); ball.current?.position.copy(REST); }
    actor.current?.look(null);
  }, [panel, fini, game, actor]);

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), t = clock.elapsedTime, a = actor.current;
    SNACKS.forEach((k, i) => {
      const g = foods.current[k];
      if (!g) return;
      const home = HOMES[k];
      let size = 1;
      if (meal.held === k) {
        g.position.lerp(meal.pos, Math.min(1, d * 20));
        g.rotation.z = Math.sin(t * 9) * 0.1;
        size = 1.2;
        const close = !!a && near(meal.pos);
        a?.look(meal.pos);
        if (close !== meal.open) { meal.open = close; a?.face(close ? "open" : null); if (close) { a?.boing(0.15); haptic("tick"); } }
      } else if (meal.eating === k && a) {
        meal.t += d;
        a.mouth(mouth);
        mouth.z += 0.24;
        mouth.y -= 0.05;
        const u = Math.min(1, meal.t / 0.4), bites = [22 / 30, 34 / 30, 46 / 30], done = bites.filter((b) => meal.t >= b).length;
        g.position.lerpVectors(meal.from, mouth, u * u * (3 - 2 * u));
        if (done > meal.bites) {
          meal.bites = done;
          sound.munch();
          haptic("tick");
          a.boing(-0.12);
          burst.current?.("crumb", g.position, 8, 0.7);
        }
        const coming = bites[done] !== undefined && meal.t > bites[done] - 0.26;
        a.face(coming ? "open" : "munch");
        size = 1.15 * (1 - done / 3);
        if (meal.t > 2.3) {
          meal.eating = null;
          a.face("love", 1600);
          burst.current?.("heart", a.top(v), 9);
          sound.cheer();
          g.position.set(home[0], -0.6, home[2]);
        }
      } else {
        g.position.lerp(v.set(home[0], home[1] + Math.sin(t * 1.8 + i) * 0.02, home[2]), Math.min(1, d * 7));
        g.rotation.set(0, Math.sin(t * 0.7 + i) * 0.5, 0);
      }
      const want = panel === "feed" || meal.eating === k ? size : 0;
      g.scale.setScalar(Math.max(0.0001, g.scale.x + (want - g.scale.x) * Math.min(1, d * 12)));
      g.visible = g.scale.x > 0.01;
    });

    const b = ball.current!, want = panel === "play" ? 1 : 0;
    b.scale.setScalar(Math.max(0.0001, b.scale.x + (want - b.scale.x) * Math.min(1, d * 12)));
    b.visible = b.scale.x > 0.01;
    const rim = ring.current!.material as MeshBasicMaterial;
    ring.current!.visible = false;
    if (panel !== "play") return;
    if (game.on) {
      game.t += d / game.time;
      const u = game.t;
      b.position.lerpVectors(game.from, game.end, u);
      b.position.y += Math.sin(Math.min(1.15, u) * Math.PI) * (game.to ? 0.55 : 0.95);
      a?.look(b.position);
      if (game.to && u >= 1) { // it heads it back
        a?.boing(-0.55);
        a?.face(game.count > 0 && game.count % 5 === 0 ? "wow" : "thrilled", 700);
        sound.boing(game.count + 2);
        haptic("tick");
        game.from.copy(game.end);
        game.end.set((Math.random() - 0.5) * Math.min(1.25, 0.5 + game.count * 0.06), 0.3 + Math.random() * 0.35, 2.05);
        Object.assign(game, { to: false, t: 0, time: Math.max(0.78, 1.45 - game.count * 0.035) });
      } else if (!game.to) {
        // The ring closes in on where to tap, and when.
        ring.current!.visible = true;
        ring.current!.position.copy(game.end);
        ring.current!.scale.setScalar(1 + Math.max(0, 1 - u) * 2.6);
        rim.opacity = Math.min(1, u * 1.6);
        rim.color.set(u > 0.5 ? "#ffd84d" : "#ffffff");
        if (u > 1.28) {
          Object.assign(game, { on: false, lost: 0.001 });
          a?.face("sad", 1200);
          a?.boing(-0.3);
          sound.miss();
          onRally(game.count, true);
        }
      }
      game.spin += d * 7;
    } else if (game.lost) {
      game.lost += d;
      b.position.lerp(REST, Math.min(1, d * 5));
      b.position.y = 0.2 + Math.abs(Math.sin(game.lost * 7)) * 0.4 * Math.max(0, 1 - game.lost);
      game.spin += d * 3;
      if (game.lost > 1) { game.lost = 0; a?.look(null); }
    } else b.position.set(REST.x, REST.y + Math.abs(Math.sin(t * 2.6)) * 0.1, REST.z);
    b.rotation.set(game.spin, game.spin * 0.4, 0);
  });

  const chat = panel === "chat", rain = sky === "rain", sheltering = rain && (chat || !panel), living = useRef<OnMove>(() => {});
  const body = useMemo(() => <Actor key={fini} ref={actor} fini={fini} mood={mood} stance={sheltering ? LEAF.clip : undefined} onMove={(...m) => living.current(...m)} />, [fini, mood, actor, sheltering]);
  return (
    <>
      <Camera at={chat ? [0, 1.15, 5.2] : [0, sheltering ? 2.25 : 1.5, 6.6]} look={chat ? [0, 0.35, 0] : [0, panel ? 0.8 : sheltering ? 1.05 : 0.98, 0]} across={chat ? 2.7 : panel || rain ? 2.7 : 2.5} lift={lift} />
      <Place name={placeFor(source)} phase={phase} sky={sky} series={series} />
      {rain && <RainLife key={fini} actor={actor} phase={phase} holding={sheltering} still={chat} living={living} />}
      <group onPointerDown={touch}>
        {body}
        <mesh position={[0, 0.9, 0.3]} visible={false}><boxGeometry args={[1.7, 1.9, 0.8]} /></mesh>
      </group>
      {SNACKS.map((k) => (
        <group key={k} ref={(g) => void (foods.current[k] = g)} position={[HOMES[k][0], -0.6, HOMES[k][2]]} scale={0.0001} onPointerDown={pick(k)}>
          <SnackModel kind={k} />
          <mesh visible={false}><sphereGeometry args={[0.27, 8, 6]} /></mesh>
        </group>
      ))}
      <group ref={ball} position={REST} scale={0.0001} onPointerDown={hitBall}>
        <Ball />
        <mesh visible={false}><sphereGeometry args={[0.46, 10, 8]} /></mesh>
      </group>
      <mesh ref={ring} raycast={() => null} renderOrder={6}><ringGeometry args={[0.25, 0.29, 48]} /><meshBasicMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      <Bursts ref={burst} />
    </>
  );
}
