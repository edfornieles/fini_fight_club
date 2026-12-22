import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera, Billboard, Sparkles, Stars } from "@react-three/drei";
import { Shape, ShapeGeometry, ExtrudeGeometry, DoubleSide, AdditiveBlending, type Group, type Mesh } from "three";
import { RunClearing, Summon } from "./RunClearing";
import {runSlot} from "./runLayout";
import { FiniFighter } from "./FiniFighter";
import { CombatFX, type FxEvent } from "./CombatFX";
import { LightningBolt } from "./LightningBolt";
import { FINI_IDLE_CLIP, FINI_STATE_CLIPS } from "../../lib/finiAssets";

export type Side = "you" | "them";
export type ArenaFighter = { tokenId: number | string; i?: number; pet?: boolean; name?: string };

type FightClubArena3DProps = {
  run?: boolean;
  impact?: number;
  slow?: boolean;
  team: ArenaFighter[];
  opponent: ArenaFighter[];
  teamHp: number[];
  oppHp: number[];
  attacker: { side: Side; idx: number } | null;
  defender: { side: Side; idx: number } | null;
  outcome?: "you" | "them" | "draw" | null;
};

type Vec3 = [number, number, number];

// Per-team slots in a reversed fan (front fighter on the OUTSIDE, line
// receding inward toward the center gap) with generous spacing, so all six
// fighters read separately from the frontal camera — none occlude a teammate.
const TEAM_POS: Vec3[] = [
  [-5.6, 0,  2.0],
  [-3.9, 0,  0.0],
  [-2.2, 0, -2.0],
];
const OPP_POS: Vec3[] = [
  [ 5.6, 0,  2.0],
  [ 3.9, 0,  0.0],
  [ 2.2, 0, -2.0],
];

// Jakub's facing formula: rotation Y = faceDirection * π/2.
// Your team faces +X (toward opponent), opponent faces -X.
const TEAM_ROT: Vec3 = [0,  Math.PI / 2, 0];
const OPP_ROT:  Vec3 = [0, -Math.PI / 2, 0];
// At the finish everyone turns to FACE THE CAMERA (rotation 0 = facing +Z) so the
// winner celebrates toward the viewer instead of side-on.
const FACE_CAMERA: Vec3 = [0, 0, 0];
function rotFor(side: Side, outcome: FightClubArena3DProps["outcome"]): Vec3 {
  if (outcome && outcome !== "draw") return FACE_CAMERA;
  return side === "you" ? TEAM_ROT : OPP_ROT;
}

// Fraction of the gap an attacker lunges toward its target before easing back.
const LUNGE_FRAC = 0.4;

function classicSlot(side: Side, idx: number): Vec3 {
  const arr = side === "you" ? TEAM_POS : OPP_POS;
  return arr[idx] ?? arr[arr.length - 1];
}

function lungeTargetFor(
  slotFor: typeof classicSlot,
  side: Side,
  idx: number,
  attacker: FightClubArena3DProps["attacker"],
  defender: FightClubArena3DProps["defender"],
): Vec3 | null {
  if (!attacker || !defender) return null;
  if (attacker.side !== side || attacker.idx !== idx) return null;
  if (slotFor === runSlot) return [side === "you" ? -1.08 : 1.08, 0.06, 1.55];
  const home = slotFor(side, idx);
  const targetHome = slotFor(defender.side, defender.idx);
  return [
    home[0] + (targetHome[0] - home[0]) * LUNGE_FRAC,
    home[1] + (targetHome[1] - home[1]) * LUNGE_FRAC,
    home[2] + (targetHome[2] - home[2]) * LUNGE_FRAC,
  ];
}

function clipFor(
  side: Side,
  idx: number,
  hp: number,
  attacker: FightClubArena3DProps["attacker"],
  defender: FightClubArena3DProps["defender"],
  outcome: FightClubArena3DProps["outcome"],
): string {
  if (outcome && outcome !== "draw") {
    // KO'd Finis STAY DOWN (prone collapse) — they don't get up. Only the living
    // celebrate: winners dance, surviving losers slump. Camera-facing clips.
    if (hp <= 0) return "fin_neardead";
    return outcome === side ? "fin_dance" : "fin_mope";
  }
  if (hp <= 0) return "fin_neardead"; // fainted mid-battle → collapsed/down
  if (attacker && attacker.side === side && attacker.idx === idx) return FINI_STATE_CLIPS.attack;
  if (defender && defender.side === side && defender.idx === idx) return FINI_STATE_CLIPS.defend;
  return FINI_IDLE_CLIP;
}

// ── Cartoon "dizzy stars" that orbit a KO'd fighter's head ───────────────────
const STAR_GEO = (() => {
  const s = new Shape();
  const spikes = 5, outer = 0.14, inner = 0.06;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return new ShapeGeometry(s);
})();

function KoStars({ center }: { center: Vec3 }) {
  const ring = useRef<Group>(null);
  useFrame((_s, dt) => { if (ring.current) ring.current.rotation.y += dt * 2.8; });
  const N = 4;
  return (
    <group ref={ring} position={center}>
      {Array.from({ length: N }).map((_, i) => {
        const a = (i / N) * Math.PI * 2;
        return (
          <Billboard key={i} position={[Math.cos(a) * 0.55, 0.05 * Math.sin(a * 2), Math.sin(a) * 0.55]}>
            <mesh geometry={STAR_GEO}>
              <meshBasicMaterial color="#ffe04a" side={DoubleSide} toneMapped={false} />
            </mesh>
          </Billboard>
        );
      })}
    </group>
  );
}

// ── Defence shimmer — a pulsing shield bubble around the bracing fighter ──────
function ShieldFlash({ position }: { position: Vec3 }) {
  const m = useRef<Mesh>(null);
  useFrame((s) => {
    if (!m.current) return;
    const mat = m.current.material as unknown as { opacity: number };
    mat.opacity = 0.22 + 0.16 * Math.sin(s.clock.elapsedTime * 14);
    m.current.scale.setScalar(1 + 0.04 * Math.sin(s.clock.elapsedTime * 14));
  });
  return (
    <mesh ref={m} position={position}>
      <sphereGeometry args={[1.15, 22, 22]} />
      <meshBasicMaterial color="#7cc4ff" transparent opacity={0.25} side={DoubleSide} depthWrite={false} />
    </mesh>
  );
}

// ── 3D "price-line mountains" — the Crypto Arena backdrop, but as extruded
//    geometry receding into the distance. The jagged top edge reads as a price
//    line; layered + lit, they give real parallax depth. ──────────────────────
function makeRidge(points: number, jag: number, seed: number, depth: number): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(-0.5, 0);
  for (let i = 0; i <= points; i++) {
    const x = -0.5 + i / points;
    const rnd = Math.abs(Math.sin((seed + i * 1.7) * 12.9898) * 43758.5453) % 1; // deterministic
    s.lineTo(x, 0.32 + rnd * jag);
  }
  s.lineTo(0.5, 0);
  s.closePath();
  return new ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

const RIDGE_DEFS = [
  { z: -42, y: -1.2, w: 95, h: 15, color: "#1c1338", emissive: "#3a2168", emi: 0.25, seed: 11, jag: 0.55, points: 24, depth: 2 },
  { z: -33, y: -1.2, w: 78, h: 12, color: "#241a4e", emissive: "#5ad1ff", emi: 0.35, seed: 7,  jag: 0.7,  points: 21, depth: 2 },
  { z: -25, y: -1.2, w: 64, h: 10, color: "#34205c", emissive: "#ff8fd0", emi: 0.42, seed: 19, jag: 0.6,  points: 18, depth: 2 },
];
const RIDGE_GEOS = RIDGE_DEFS.map(d => makeRidge(d.points, d.jag, d.seed, d.depth));

export default function FightClubArena3D({
  run = false,
  impact = 0, slow = false,
  team,
  opponent,
  teamHp,
  oppHp,
  attacker,
  defender,
  outcome = null,
}: FightClubArena3DProps) {
  const slotFor = run ? runSlot : classicSlot;
  // ── Floating combat text, driven by HP deltas (covers damage AND heals,
  //    including future in-battle item/heal mechanics automatically). ──
  const [fx, setFx] = useState<FxEvent[]>([]);
  const prevHp = useRef<{ you: number[]; them: number[] } | null>(null);
  const fxKey = useRef(0);
  useEffect(() => {
    if (run) return; // Run hits are displayed from the resolver, never inferred from changing slots.
    const prev = prevHp.current;
    prevHp.current = { you: [...teamHp], them: [...oppHp] };
    if (!prev) return;
    const spawned: FxEvent[] = [];
    const scan = (side: Side, curr: number[], old: number[]) => {
      curr.forEach((hp, i) => {
        const before = old[i];
        if (before === undefined || hp === before) return;
        const pos = slotFor(side, i);
        const head: [number, number, number] = [pos[0], 2.9, pos[2]];
        if (hp < before) {
          spawned.push({ key: ++fxKey.current, position: head, kind: "damage", text: `-${before - hp}` });
          if (hp <= 0) {
            spawned.push({ key: ++fxKey.current, position: [pos[0], 2.1, pos[2]], kind: "ko", text: "KO!" });
          }
        } else {
          spawned.push({ key: ++fxKey.current, position: head, kind: "heal", text: `+${hp - before} 💚` });
        }
      });
    };
    scan("you", teamHp, prev.you);
    scan("them", oppHp, prev.them);
    if (!spawned.length) return;
    setFx(f => [...f.slice(-8), ...spawned]);
    const keys = spawned.map(s => s.key);
    const t = setTimeout(() => setFx(f => f.filter(e => !keys.includes(e.key))), 1300);
    return () => clearTimeout(t);
  }, [teamHp, oppHp, slotFor, run]);

  // Fire a lightning bolt each time a new attacker→defender pairing starts.
  const atkSig = attacker ? `${attacker.side}:${attacker.idx}` : null;
  const defSig = defender ? `${defender.side}:${defender.idx}` : null;
  const [fireKey, setFireKey] = useState(0);
  useEffect(() => {
    if (atkSig && defSig) setFireKey(k => k + 1);
  }, [atkSig, defSig]);
  const aSlot = attacker ? slotFor(attacker.side, attacker.idx) : null;
  const dSlot = defender ? slotFor(defender.side, defender.idx) : null;
  const boltFrom: Vec3 | null = aSlot ? [aSlot[0], 1.55, aSlot[2]] : null;
  const boltTo: Vec3 | null = dSlot ? [dSlot[0], 1.7, dSlot[2]] : null;
  const boltColor = attacker?.side === "you" ? "#19e0ff" : "#ff4d6d";

  return (
    <Canvas shadows dpr={[1, 2]} style={{ width: "100%", height: "100%" }}>
      {/* Low, near-frontal hero angle — wide enough that the whole reversed
          fan is on screen, close enough that fighters stay big. */}
      {!run && <PerspectiveCamera makeDefault fov={42} position={[0, 2.0, 10.4]} />}

      {run ? <RunClearing impact={impact}/> : <>
      {/* 3D Crypto-Arena backdrop: cosmic indigo→magenta + glowing price-line
          mountains receding behind the fighters. */}
      <color attach="background" args={["#241b4e"]} />
      <fog attach="fog" args={["#3a2168", 24, 64]} />
      <Stars radius={90} depth={50} count={2200} factor={4} saturation={0} fade speed={0.4} />

      {/* central magenta glow (mirrors the arena radial glow) */}
      <mesh position={[0, 8, -36]}>
        <circleGeometry args={[28, 48]} />
        <meshBasicMaterial color="#ff9ad6" transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* layered, glowing 3D price-line ridges (parallax mountains) */}
      {RIDGE_DEFS.map((r, i) => (
        <mesh key={i} geometry={RIDGE_GEOS[i]} position={[0, r.y, r.z]} scale={[r.w, r.h, 1]}>
          <meshStandardMaterial color={r.color} emissive={r.emissive} emissiveIntensity={r.emi} roughness={0.7} metalness={0.1} />
        </mesh>
      ))}

      {/* drifting cosmic motes */}
      <Sparkles count={45} scale={[26, 12, 18]} size={3} speed={0.18} color="#cda6ff" position={[0, 5, -6]} />

      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#bda6ff", "#241b4e", 0.5]} />
      <directionalLight position={[6, 16, 6]} intensity={0.85} color="#dfe6ff" castShadow />
      <pointLight position={[-9, 6, -3]} intensity={0.6} color="#9b6bff" />
      <pointLight position={[9, 6, -3]} intensity={0.6} color="#5ad1ff" />

      {/* arena platform — cosmic, magenta rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[13, 64]} />
        <meshStandardMaterial color="#2a1f50" roughness={0.85} metalness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[12.2, 13, 64]} />
        <meshBasicMaterial color="#ff8fd0" transparent opacity={0.6} toneMapped={false} />
      </mesh>

      </>}
      {run ? (["you", "them"] as const).map(side =>
        (side === "you" ? team : opponent).map((_, i) => (
          <group key={side+i} position={slotFor(side, i)}>
          {i===0 && !outcome && <mesh rotation-x={-Math.PI/2}>
            <ringGeometry args={[1.08,1.18,48]}/>
            <meshBasicMaterial color={side==="you"?"#1b9f76":"#eb6155"} toneMapped={false}/>
          </mesh>}
          <mesh rotation-x={-Math.PI/2}>
            <circleGeometry args={[i === 0 ? .99 : .85,32]} />
            <meshBasicMaterial transparent opacity={.15} depthWrite={false} color="#243923" />
          </mesh></group>
        ))
      ) : <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={30} blur={2.6} far={6} />}

      <Suspense fallback={null}>
        {team.map((f, i) => run && f.pet ? (
          teamHp[i] > 0 && <Summon key={i} star={f.name === "Star"} home={runSlot("you", i)}
            target={lungeTargetFor(runSlot, "you", i, attacker, defender)} />
        ) : (
          <FiniFighter
            key={`you-${run ? f.i : i}-${f.tokenId}`}
            tokenId={f.tokenId}
            homePosition={slotFor("you", i)}
            lungeTo={lungeTargetFor(slotFor, "you", i, attacker, defender)}
            rotation={run && !outcome ? [0, (i === 0 ? 1.05 : .8), 0] : rotFor("you", outcome)}
            scale={run ? (i === 0 ? 1.64 : 1.41) : 1.5}
            spring={run}
            slow={slow}
            clip={run && (teamHp[i] ?? 0) <= 0 ? FINI_IDLE_CLIP : clipFor("you", i, teamHp[i] ?? 0, attacker, defender, outcome)}
            ko={(teamHp[i] ?? 0) <= 0}
            intro={run ? null : { fromX: -11, delayMs: i * 220 }}
          />
        ))}
        {opponent.map((f, i) => run && f.pet ? (
          oppHp[i] > 0 && <Summon key={i} star={f.name === "Star"} home={runSlot("them", i)}
            target={lungeTargetFor(runSlot, "them", i, defender, attacker)} />
        ) : (
          <FiniFighter
            key={`them-${run ? f.i : i}-${f.tokenId}`}
            tokenId={f.tokenId}
            homePosition={slotFor("them", i)}
            lungeTo={lungeTargetFor(slotFor, "them", i, run ? defender : attacker, run ? attacker : defender)}
            rotation={run && !outcome ? [0, -(i === 0 ? 1.05 : .8), 0] : rotFor("them", outcome)}
            scale={run ? (i === 0 ? 1.64 : 1.41) : 1.5}
            spring={run}
            slow={slow}
            clip={run && (oppHp[i] ?? 0) <= 0 ? FINI_IDLE_CLIP : clipFor("them", i, oppHp[i] ?? 0, run ? defender : attacker, run ? attacker : defender, outcome)}
            ko={(oppHp[i] ?? 0) <= 0}
            intro={run ? null : { fromX: 11, delayMs: i * 220 }}
          />
        ))}
      </Suspense>

      {!run && <LightningBolt from={boltFrom} to={boltTo} color={boltColor} fireKey={fireKey} />}

      {/* Defence shimmer on whoever's bracing this swing. */}
      {!run && defender && (
        <ShieldFlash position={[slotFor(defender.side, defender.idx)[0], 1.2, slotFor(defender.side, defender.idx)[2]]} />
      )}

      {/* Cartoon dizzy stars orbiting any KO'd fighter's head. */}
      {team.map((_, i) => (teamHp[i] ?? 0) <= 0
        ? <KoStars key={`kos-you-${i}`} center={[slotFor("you", i)[0], 2.5, slotFor("you", i)[2]]} /> : null)}
      {opponent.map((_, i) => (oppHp[i] ?? 0) <= 0
        ? <KoStars key={`kos-them-${i}`} center={[slotFor("them", i)[0], 2.5, slotFor("them", i)[2]]} /> : null)}

      <CombatFX events={fx} />

      {!run && <OrbitControls
        makeDefault
        enablePan={false}
        target={[0, 1.05, 0]}
        minDistance={6}
        maxDistance={16}
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.47}
      />}
    </Canvas>
  );
}
