/** The shared Finiboo in its meadow, winding up and calming down. The tangle beside its head is how it feels: a loose
 *  thread, then a knot, then a great scribble. Calming it pulls the thread straight again. */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CatmullRomCurve3, type Group, type Mesh, TubeGeometry, Vector3 } from "three";
import { Actor, type ActorApi } from "../../widget/web/src/Actor";
import { Bursts, type BurstApi } from "../../widget/web/src/Bursts";
import { Camera } from "../../widget/web/src/camera";
import { BREATHE, COCOA, CROSS, EAT, FRET, HUDDLE, HUM, NOD, SIP, TILTS, WINDMILL } from "../../widget/web/src/clips";
import { KEPT, type FaceName } from "../../widget/web/src/models";
import type { Mood } from "../../widget/web/src/native";
import { Place } from "../../widget/web/src/Place";
import { SnackModel } from "../../widget/web/src/Snacks";
import { pauseSound, sound } from "../../widget/web/src/sound";
import { useOnScreen } from "../hooks/useOnScreen";
import { asset } from "../lib/assetUrl";
import { finiModelUrl } from "../lib/finiAssets";
import type { Level } from "./pal";
import type { StageProps } from "./stage";

KEPT.body = finiModelUrl;
KEPT.move = (name) => asset(`/anim/${name}.glb`);
KEPT.draco = "https://www.gstatic.com/draco/versioned/decoders/1.5.5/";

const FEELS: Record<Level, { mood: Mood; stance: string; face: FaceName | null }> = {
  calm: { mood: "happy", stance: "fin_happy_idle2", face: null },
  wobbly: { mood: "calm", stance: FRET.clip, face: "wince" },
  frazzled: { mood: "sad", stance: CROSS.clip, face: "cross" },
  meltdown: { mood: "poorly", stance: HUDDLE.clip, face: "poorly" },
};
const RUN = "fin_custom_run";

export default function PalScene(p: StageProps) {
  const [box, onScreen] = useOnScreen();
  useEffect(() => { if (!onScreen) pauseSound(); return () => pauseSound(); }, [onScreen]);
  return (
    <div ref={box} style={{ position: "absolute", inset: 0 }}>
      <Canvas flat shadows="soft" frameloop={onScreen ? "always" : "never"} resize={{ offsetSize: true }} dpr={[1, 1.75]} gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 1.5, 6.6], fov: 40 }} style={{ position: "absolute", inset: 0, touchAction: "pan-y" }}>
        <Living {...p} />
      </Canvas>
    </div>
  );
}

const NONE: number[] = [], v = new Vector3(), w = new Vector3();
function Living({ fini, level, moment, night, frame }: StageProps) {
  const actor = useRef<ActorApi | null>(null), burst = useRef<BurstApi>(null), gust = useRef({ value: 0 }).current;
  const snack = useRef<Group>(null), mug = useRef<Group>(null), brush = useRef<Group>(null), ring = useRef<Mesh>(null), runner = useRef<Group>(null);
  const going = useRef<{ what: string; t: number; beat: number } | null>(null), feels = FEELS[level], sunk = useRef(0);

  useEffect(() => { actor.current?.face(feels.face); }, [feels]);
  useEffect(() => {
    const a = actor.current;
    if (!moment || !a) return;
    if (!moment.ok && moment.what !== "tell") { a.boing(-0.25); a.wriggle(1); a.face("cross", 1800); sound.miss(); return; }
    going.current = { what: moment.what, t: 0, beat: 0 };
    const face = (f: FaceName, ms: number) => a.face(f, ms);
    switch (moment.what) {
      case "treat": case "fizzy": void a.act(EAT); break;
      case "race": void a.act(RUN, 1.25, 3.4); face("fierce", 2800); break;
      case "poke": a.boing(-0.4); a.wriggle(1.4); face("wow", 900); sound.boing(4); break;
      case "late": void a.act(NOD.clip, 1, 4.4); face("sleepy", 4200); break;
      case "hum": void a.act(HUM.clip); face("smug", 4600); break;
      case "cocoa": void a.act(COCOA.clip); face("smile", 5600); break;
      case "breathe": void a.act(BREATHE.clip); face("blink", 7000); sound.breath("in"); break;
      case "brush": void a.act(TILTS, 1, 4); face("love", 3600); sound.purr(); break;
      case "tell": void a.act(SIP.clip, 1.4, 0.1); a.boing(0.3); face("grin", 1500); sound.notice(); break;
      case "tale": void a.act(WINDMILL.clip); face("cross", 4200); break;
    }
  }, [moment]);

  useFrame(({ clock }, dt) => {
    const a = actor.current, g = going.current, d = Math.min(dt, 0.05);
    if (!a) return;
    if (g) g.t += d;
    const on = (what: string, secs: number) => (g?.what === what && g.t < secs ? g.t : -1);
    const every = (at: number[], f: (i: number) => void) => { while (g && g.beat < at.length && g.t >= at[g.beat]) f(g.beat++); };
    // Food flies to its mouth and goes in three bites.
    const eats = Math.max(on("treat", 2.2), on("fizzy", 2.2));
    if (snack.current) {
      snack.current.visible = eats >= 0;
      if (eats >= 0) {
        a.mouth(v); v.z += 0.24; v.y -= 0.05;
        const u = Math.min(1, eats / 0.45), k = u * u * (3 - 2 * u);
        snack.current.position.set(0.8, 0.2, 2).lerp(v, k);
        snack.current.scale.setScalar(1.2 * (1 - Math.min(3, g!.beat) / 3) + 0.0001);
        every([0.73, 1.13, 1.53], () => { sound.munch(); a.boing(-0.12); burst.current?.(g!.what === "fizzy" ? "puff" : "crumb", v, 8, 0.7); });
      }
    }
    // Once round the garden and back, faster than is wise.
    const runs = on("race", 3.3);
    if (runner.current) {
      const u = runs < 0 ? 0 : Math.min(1, runs / 3.2), r = Math.PI * 2 * u;
      runner.current.position.set(Math.sin(r) * 0.82, 0, runs < 0 ? 0 : (Math.cos(r) - 1) * 1.4);
      runner.current.rotation.y = runs < 0 ? 0 : Math.PI / 2 - r;
      if (runs >= 0) every([0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3], () => { runner.current!.getWorldPosition(v); burst.current?.("puff", v, 4, 0.7); sound.thump(0.25); });
    }
    // At its worst it sinks into a puddle, and it gets up again as soon as somebody helps.
    const sink = level === "meltdown" ? 1 : 0;
    sunk.current += (sink - sunk.current) * Math.min(1, d * 3);
    runner.current?.scale.set(1 + sunk.current * 0.2, 1 - sunk.current * (0.3 + Math.sin(clock.elapsedTime * 2.2) * 0.025), 1 + sunk.current * 0.2);
    if (on("hum", 5) >= 0) every(HUM.notes, (i) => { sound.hum(i); burst.current?.("note", a.top(v), 3, 0.7); });
    // Cocoa: a mug between the paws.
    const sips = on("cocoa", COCOA.pats[0]);
    if (mug.current) {
      mug.current.visible = sips >= 0 && a.paw("L", v) && a.paw("R", w);
      if (mug.current.visible) { mug.current.position.lerpVectors(v, w, 0.5); mug.current.position.z += 0.1; mug.current.scale.setScalar(0.72); }
      if (sips >= 0) every([COCOA.blows[0], COCOA.blows[1], COCOA.sips, COCOA.ahh], (i) => { if (i < 2) sound.blow(); else if (i === 2) sound.sip(); else { sound.sigh(); burst.current?.("heart", a.top(v), 6, 0.7); } });
    }
    // A ring that grows for the breath in, and settles for the breath out.
    const br = on("breathe", BREATHE.in + BREATHE.out);
    if (ring.current) {
      ring.current.visible = br >= 0;
      if (br >= 0) {
        const u = br < BREATHE.in ? br / BREATHE.in : 1 - (br - BREATHE.in) / BREATHE.out;
        ring.current.scale.setScalar(1 + u * 0.45);
        ring.current.position.set(0, 1, -0.4);
        every([BREATHE.in], () => sound.breath("out"));
      }
    }
    const bs = on("brush", 3.8);
    if (brush.current) {
      brush.current.visible = bs >= 0;
      if (bs >= 0) {
        const s = Math.sin(bs * 5);
        a.top(v);
        brush.current.position.set(v.x + s * 0.3, a.crown() + 0.03 - Math.abs(s) * 0.1, v.z + 0.35);
        brush.current.rotation.z = -s * 0.45;
        a.lean(brush.current.position);
        every([0.8, 1.6, 2.4, 3.2], () => { sound.rustle(0.5); burst.current?.("heart", v, 2, 0.6); });
      } else if (g?.what === "brush") a.lean(null);
    }
    gust.value = level === "meltdown" ? Math.sin(clock.elapsedTime * 2) * 0.3 : 0;
  });

  return (
    <>
      <Camera at={[0, 1.55, 6.8]} look={[0, 1.02, 0]} across={2.8} lift={0.08} eye={1.55} />
      <Place name="meadow" phase={night ? "night" : "day"} sky="clear" series={NONE} alive gust={gust} />
      <group ref={runner}><Actor key={fini} ref={actor} fini={fini} mood={feels.mood} stance={feels.stance} onReady={() => actor.current?.face(feels.face)} /></group>
      <group ref={snack} visible={false}>{moment?.what === "fizzy" ? <SnackModel kind="fizzy_pop" /> : <SnackModel kind="berry" />}</group>
      <group ref={mug} visible={false}>
        <mesh castShadow><cylinderGeometry args={[0.13, 0.11, 0.22, 20]} /><meshStandardMaterial color="#ff725a" roughness={0.6} /></mesh>
        <mesh position={[0, 0.1, 0]}><sphereGeometry args={[0.115, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#fff7ea" roughness={0.9} /></mesh>
      </group>
      <group ref={brush} visible={false}>
        <mesh castShadow><boxGeometry args={[0.42, 0.09, 0.16]} /><meshStandardMaterial color="#7a5cff" roughness={0.6} /></mesh>
        <mesh position={[0, -0.08, 0]}><boxGeometry args={[0.36, 0.08, 0.12]} /><meshStandardMaterial color="#fff1c4" roughness={1} /></mesh>
      </group>
      <mesh ref={ring} visible={false}><torusGeometry args={[1.15, 0.03, 12, 80]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} /></mesh>
      <Tangle level={level} actor={actor} />
      <Bursts ref={burst} />
      <Follow actor={actor} frame={frame} sunk={sunk} />
    </>
  );
}

/** How many turns the thread takes, how big it is, and how fast it fidgets. */
const TANGLED: Record<Level, { points: number; size: number; shakes: number }> = { calm: { points: 5, size: 0, shakes: 0 }, wobbly: { points: 9, size: 0.2, shakes: 1 }, frazzled: { points: 22, size: 0.31, shakes: 2.4 }, meltdown: { points: 46, size: 0.46, shakes: 4.5 } };
function Tangle({ level, actor }: { level: Level; actor: RefObject<ActorApi | null> }) {
  const at = useRef<Group>(null), { points, size, shakes } = TANGLED[level], shown = useRef(0);
  const thread = useMemo(() => {
    let s = 11; // the same scribble every time
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    return new TubeGeometry(new CatmullRomCurve3(Array.from({ length: points }, () => new Vector3(r(), r(), r() * 0.5).clampLength(0.55, 1))), points * 14, level === "meltdown" ? 0.042 : 0.06, 6);
  }, [points, level]);
  useEffect(() => () => thread.dispose(), [thread]);
  useFrame(({ clock }, dt) => {
    const g = at.current, a = actor.current, t = clock.elapsedTime;
    if (!g || !a?.paw("L", v)) return;
    shown.current += (size - shown.current) * Math.min(1, dt * 5);
    a.top(v);
    g.visible = shown.current > 0.02;
    g.position.set(v.x + Math.min(0.98, a.half() + 0.16) + Math.sin(t * shakes * 7) * 0.012 * shakes, Math.max(1.15, a.crown() - 0.5) + Math.sin(t * 1.7) * 0.03, v.z + 0.1);
    g.rotation.z = t * 0.25 * shakes;
    g.scale.setScalar(Math.max(0.001, shown.current * (1 + Math.sin(t * 9) * 0.03 * shakes)));
  });
  return <group ref={at} visible={false}><mesh geometry={thread}><meshBasicMaterial color="#16121d" /></mesh></group>;
}

/** Keeps the speech bubble over its head. */
function Follow({ actor, frame, sunk }: { actor: RefObject<ActorApi | null>; frame: RefObject<HTMLElement>; sunk: RefObject<number> }) {
  const { camera, size } = useThree(), was = useRef("");
  useFrame(() => {
    const a = actor.current;
    if (!a || !frame.current || !a.paw("L", v)) return;
    a.top(v);
    v.y = Math.max(v.y, a.crown()) - (sunk.current ?? 0) * 0.55; // lower when it has sunk
    v.project(camera);
    const y = `${Math.round((1 - v.y) * 0.5 * size.height)}px`;
    if (was.current === y) return;
    frame.current.style.setProperty("--head", (was.current = y));
  });
  return null;
}
