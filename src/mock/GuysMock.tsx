/** A picture of the new My Guys, for ed to look at. Not a working page. `?pick=1` someone chosen, `?asleep=1,2`, `?dummy` where the models can't be reached. */
import { Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type Group, type InstancedMesh, Object3D, type PerspectiveCamera, Vector3 } from "three";
import { FiniCard } from "../components/cards/FiniCard";
import { ArenaErrorBoundary } from "../components/three/ArenaErrorBoundary";
import { FiniModel } from "../components/three/FiniModel";
import { PaintedMeadow } from "../components/three/PaintedMeadow";
import EXPR from "../../public/face/expressions.json";
import { applyExpression } from "../lib/finiFaceMood";
import { roster } from "../game/run/roster";
import { useNarrow } from "../hooks/useNarrow";
import { clanColor } from "../lib/clanColor";
import { currentPhase, PHASE_LIGHT } from "../lib/daylight";
import "../styles/finiboo.css";
import "../components/home/home.css";
import "./guysMock.css";
import { DojoRoom } from "./DojoRoom";
import { HomeTree } from "./HomeTree";

const q = new URLSearchParams(location.search), DUMMY = q.has("dummy"), pick = q.has("pick") ? +q.get("pick")! : -1, asleep = (q.get("asleep") ?? "").split(",").filter(Boolean).map(Number);
const TEAM = [1145, 1207, 1095].map((id) => roster.find((f) => f.tokenId === id)!), PIC = window as unknown as { __ready?: number };
const ROOM = q.get("room"), GO = q.has("go"), SWAP = q.has("swap"), SAYS = q.get("says"), HEAD = q.get("head") ?? "Everyone's ready", LINE = q.get("line") ?? "Fed, rested and slightly smug.";
const CLIPS = ["fin_neutral_idle2", "fin_neutral_wave", "fin_happy_jumpwave"];

export default function GuysMock() {
  const narrow = useNarrow(), phase = currentPhase(), who = TEAM[pick], [head, setHead] = useState<[number, number] | null>(null);
  const spots: [number, number, number][] = GO ? [[-1.75, -3.3, 3.0], [-1.15, -4.7, 3.14], [-0.35, -2.5, 3.35]] : narrow ? [[asleep.includes(0) ? -1.05 : -1.13, 0.35, 0.16], [0, -0.75, 0], [asleep.includes(2) ? 0.72 : 1.08, asleep.includes(2) ? 0.2 : 0.35, -0.16]] : [[-2.25, 0.35, 0.2], [0, -0.35, 0], [2.25, 0.35, -0.2]];
  const aim = GO ? { x: 0.5, y: 0.6, high: narrow ? 6.4 : 5, at: -1.05 } : SWAP ? (narrow ? { x: 0.5, y: 0.45, high: 7.7, at: 0 } : { x: 0.5, y: 0.46, high: 6.1, at: 0 }) : pick >= 0 ? (narrow ? { x: 0.5, y: 0.53, high: 5.3, at: spots[pick][0] } : { x: 0.5, y: 0.6, high: 4.3, at: spots[pick][0] }) : narrow ? { x: 0.5, y: 0.605, high: 7.7, at: 0 } : { x: 0.5, y: 0.65, high: 5.7, at: 0 };
  const light = PHASE_LIGHT[phase], dim = phase === "night" ? 0.7 : 1, talker = pick >= 0 ? pick : +(q.get("talk") ?? 1);
  return (
    <div className="home gm" style={{ "--fb-theirs": clanColor((who ?? TEAM[1]).clan) } as CSSProperties}>
      <section className="home-hero">
        <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, position: [0, 1.15, 8] }} style={{ position: "absolute", inset: 0 }}>
          <Framing {...aim} />
          {ROOM ? <Meadow><DojoRoom phase={phase} open={ROOM === "open"} colours={TEAM.map((f) => clanColor(f.clan))} best={clanColor(TEAM[1].clan)} name="My Guys" spots={spots} gone={GO} table={narrow ? [0, 0, 0.95] : [1.12, 0, 1.0]} /></Meadow> : <>
          <Meadow><PaintedMeadow phase={phase} light /></Meadow>
          <HomeTree phase={phase} colours={TEAM.map((f) => clanColor(f.clan))} best={clanColor(TEAM[1].clan)} name="My Guys" up={TEAM.map((_, i) => !asleep.includes(i))} post={q.has("post")} basket={narrow ? [asleep.length ? -0.1 : 0, 0, asleep.length ? 1.15 : 0.75] : [1.12, 0, 0.75]} />
          </>}
          <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
          <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
          <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.3} color={light.rim} />
          {TEAM.map((f, i) => <ArenaErrorBoundary key={f.tokenId} fallback={null} resetKey={i}><Suspense fallback={null}>
            <Who id={f.tokenId} at={spots[i]} clip={GO ? "fin_happy_walk" : asleep.includes(i) ? "fin_custom_slumber" : pick === i ? "fin_happy_idle2" : CLIPS[i]} ring={SWAP && i === 2} colour={clanColor(f.clan)} onHead={i === talker ? setHead : undefined} />
          </Suspense></ArenaErrorBoundary>)}
        </Canvas>
        {SAYS && head && <div className="gm-says" style={{ left: `${head[0] * 100}%`, top: `${head[1] * 100}%` }}><p>{SAYS}</p></div>}
        {GO ? null : SWAP ? <Swap /> : <div className={`gm-foot${who ? " is-one" : ""}`}>
          <div>
            <h1>{who ? who.name : HEAD}</h1>
            <p>{LINE}</p>
          </div>
          <div className="gm-go">
            {who ? <><button className="fb-button fb-button--light">Go to {who.name}</button><button className="fb-button gm-second">Back</button></> : <><button className="fb-button fb-button--light">Battle</button><button className="fb-button fb-button--light">Race</button></>}
          </div>
        </div>}
        {!SWAP && !GO && <div className="gm-dock">
          <Icon label="Feed" d="M12 21C7 19 3.500 14.500 3.500 10.500 3.500 8 5 6.500 7.500 6.600 9.300 6.700 10.800 7.400 12 7.400S14.700 6.700 16.500 6.600C19 6.500 20.500 8 20.500 10.500 20.500 14.500 17 19 12 21ZM12 7C12 5 13 3.500 15 3" />
          <Icon label="Change who lives here" d="M4 8.500h14M14.500 5 18 8.500 14.500 12M20 15.500H6M9.500 12 6 15.500 9.500 19" />
        </div>}
      </section>
      <section className="gm-below">
        <div className="gm-title"><h2>Who lives here</h2><a href="#x">Change</a></div>
        <ul className="gm-cards">{[1, 0, 2].map((i) => <li key={i}><FiniCard fini={TEAM[i]} level={[3, 4, 2][i]} /></li>)}</ul>
        <div className="gm-record"><h2>12 won, 7 lost</h2><p>One cup so far, and a souvenir to show for it.</p>
          <ol>{[["Won", "The Puddle Club", "Floss stood out"], ["Won", "Night Shift", "Ember stood out"], ["Lost", "Big Kevin's Lot", "Zip stood out"]].map(([a, b, c]) => <li key={b}><b>{a}</b><span>{b}</span><span>{c}</span></li>)}</ol></div>
      </section>
    </div>
  );
}
/** Everyone you have, along the bottom. Press one to move them in where the ring is. */
function Swap() {
  const others = [1068, 1052, 1563, 1081, 10, 1024, 121, 1030].map((id) => roster.find((f) => f.tokenId === id)!);
  return <div className="gm-swap"><div className="gm-swap__top"><h2>Who moves in for Ember?</h2><button className="fb-button">Done</button></div>
    <ul>{others.map((f) => <li key={f.tokenId}><FiniCard fini={f} /></li>)}</ul></div>;
}
const Icon = ({ label, d }: { label: string; d: string }) => <button aria-label={label}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></button>;

function Who({ id, at, clip, colour, ring, onHead }: { id: number; at: [number, number, number]; clip: string; ring: boolean; colour: string; onHead?: (at: [number, number]) => void }) {
  const g = useRef<Group>(null), rig = useRef<Object3D | null>(null), n = useRef(0), v = new Vector3();
  useFrame(({ camera }) => {
    if (n.current++ === 0) PIC.__ready = (PIC.__ready ?? 0) + 1;
    if (n.current % 10 === 1) g.current!.traverse((m) => { m.castShadow = true; });
    if (clip === "fin_custom_slumber" && rig.current && n.current % 12 === 0) applyExpression(rig.current, { eyes: EXPR.eyes.indexOf("closed"), mouth: EXPR.mouth.indexOf("o"), brows: 0 });
    if (onHead && (n.current === 3 || n.current === 20)) { v.set(at[0], 2.12, at[1]).project(camera); onHead([(v.x + 1) / 2, (1 - v.y) / 2]); }
  });
  return <group ref={g} position={[at[0], ROOM && !GO ? 0.085 : 0, at[1]]} rotation-y={at[2]}>{ring && <mesh position-y={0.02} rotation-x={-Math.PI / 2}><ringGeometry args={[0.74, 0.86, 56]} /><meshBasicMaterial color="#ffd95f" toneMapped={false} /></mesh>}{DUMMY ? <><mesh position-y={1.3}><sphereGeometry args={[0.62, 24, 18]} /><meshStandardMaterial color={colour} /></mesh><mesh position-y={0.4}><capsuleGeometry args={[0.32, 0.3, 8, 16]} /><meshStandardMaterial color={colour} /></mesh></> : <FiniModel tokenId={id} mood="happy" clip={clip} rigRef={rig} compact />}</group>;
}
/** The nearest flowers are only big blobs from here. */
function Meadow({ children }: { children: React.ReactNode }) {
  const all = useRef<Group>(null);
  useLayoutEffect(() => { const o = new Object3D(); all.current!.traverse((m) => { const f = m as InstancedMesh; if (!f.isInstancedMesh || f.geometry.type !== "CircleGeometry") return; for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, o.matrix); if (o.matrix.elements[14] > 1.2) f.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); } f.instanceMatrix.needsUpdate = true; }); }, []);
  return <group ref={all}>{children}</group>;
}
function Framing({ x, y, high, at }: { x: number; y: number; high: number; at: number }) {
  const { size } = useThree();
  useFrame(({ camera }) => { const c = camera as PerspectiveCamera; c.position.set(at, 1.35, 8); c.lookAt(at, 0.95, 0); c.fov = (2 * Math.atan(high / 2 / 8) * 180) / Math.PI; c.setViewOffset(size.width, size.height, (0.5 - x) * size.width, (0.5 - y) * size.height, size.width, size.height); c.updateProjectionMatrix(); });
  return null;
}
