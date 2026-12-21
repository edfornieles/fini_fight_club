import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, PerspectiveCamera } from "@react-three/drei";
import { Vector3, AdditiveBlending, CatmullRomCurve3, TubeGeometry } from "three";
import { FiniFighter } from "./FiniFighter";
import { ArenaPriceBackdrop } from "../ArenaPriceBackdrop";
import { asset } from "../../lib/assetUrl";
import { FINI_STATE_CLIPS } from "../../lib/finiAssets";
import type { FiniLiveMood } from "../../lib/finiMood";

// A fighter's face follows its live win-odds: confident when ahead, then it
// slips through sad → angry → weak (sick) as it nears defeat.
function moodFromBattlePct(pct: number): FiniLiveMood {
  if (pct >= 60) return "happy";
  if (pct >= 48) return "neutral";
  if (pct >= 36) return "sad";
  if (pct >= 22) return "angry";
  return "sick";
}

/**
 * The Crypto Arena duel: one Fini per competing coin, a randomly-drawn member
 * of that coin's family. They walk in, bow, then FIGHT — trading lunging
 * attacks (the side that's ahead presses the advantage and lands more) until
 * the battle resolves, at which point the winner celebrates and the loser
 * collapses.
 */

type FamilyTokens = Record<string, number[]>;
let _cache: FamilyTokens | null = null;

// Deterministic pick from a family so the same battle always fields the same
// two Finis (stable across re-renders / reloads of the same battle id).
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pickToken(family: string, seed: string, table: FamilyTokens): number | null {
  const list = table[family];
  if (!list || !list.length) return null;
  return list[hash(seed + family) % list.length];
}

const POS_LEFT: [number, number, number] = [-2.2, 0, 0];
const POS_RIGHT: [number, number, number] = [2.2, 0, 0];
// 3/4 hero stance, not pure profile. The Fini's face is a flat board on its
// local +Z (it faces the camera at rotation 0 — see FiniModel). A full ±90°
// turned it edge-on, and an attacker lunging inward showed its back. ~40° keeps
// each fighter angled toward its opponent (the lunge + bow sell the face-off)
// while the face stays toward the camera and clearly readable.
// Turn each fighter to FACE its opponent while keeping the emoting face readable.
// The right fighter is turned a touch less (more toward camera) so its face shows
// — at an equal angle it read too side-on/from-behind.
const FACE_TURN = Math.PI * 0.4;    // left  ≈ 72°
const FACE_TURN_R = Math.PI * 0.28; // right ≈ 50° — more face visible
const ROT_LEFT: [number, number, number] = [0, FACE_TURN, 0];
const ROT_RIGHT: [number, number, number] = [0, -FACE_TURN_R, 0];
// Attacker lunges a short jab toward the opponent (not all the way in).
const LUNGE = 0.22;
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const CEREMONY_MS = 3300;  // walk-in + bow before the first blow
const SWING_MS = 1100;     // cadence of attacks

// ── Magic zap VFX ────────────────────────────────────────────────────────────
const ZAP_SEGS = 14;          // lightning kinks
const ZAP_DURATION = 0.5;     // seconds, fits inside the attack pose window
const ZAP_A_COLOR = "#6effc1"; // fallback bolt tint if a family has no colour
// Each coin family fires its OWN colour of bolt (brightened for the additive glow).
// Maximally-separated hues so each family's bolt is instantly distinguishable
// (was clustered — 3 yellows, 2 blues, 2 purples). Bright for the additive glow.
const ZAP_FAMILY_COLOR: Record<string, string> = {
  BTC:  "#ff8c1a", // orange
  ETH:  "#4d7cff", // electric blue
  SOL:  "#b14bff", // violet
  DOGE: "#ffd21a", // gold
  LINK: "#19e0ff", // cyan
  UNI:  "#ff3ea5", // magenta
  AVAX: "#ff3b3b", // red
  BNB:  "#c6ff3a", // lime
  MATIC:"#7a5cff", // indigo
  XTZ:  "#2bffb0", // teal
};
const familyZapColor = (fam?: string) => ZAP_FAMILY_COLOR[(fam || "").toUpperCase()] ?? ZAP_A_COLOR;

// A jagged path of Vector3s from→to, kinks biggest in the middle (ends anchored
// to the hand + target). Regenerated each frame for a crackling-lightning look.
function jaggedPoints(from: Vector3, to: Vector3, ampFrac: number): Vector3[] {
  const dir = new Vector3().subVectors(to, from);
  const len = dir.length() || 1;
  const ndir = dir.clone().normalize();
  let up = new Vector3(0, 1, 0);
  if (Math.abs(ndir.dot(up)) > 0.9) up = new Vector3(1, 0, 0);
  const perp1 = new Vector3().crossVectors(ndir, up).normalize();
  const perp2 = new Vector3().crossVectors(ndir, perp1).normalize();
  const pts: Vector3[] = [];
  for (let i = 0; i <= ZAP_SEGS; i++) {
    const t = i / ZAP_SEGS;
    const p = new Vector3().lerpVectors(from, to, t);
    if (i > 0 && i < ZAP_SEGS) {
      const falloff = Math.sin(t * Math.PI); // 0 at ends → 1 mid
      p.addScaledVector(perp1, (Math.random() - 0.5) * ampFrac * falloff * len);
      p.addScaledVector(perp2, (Math.random() - 0.5) * ampFrac * falloff * len);
    }
    pts.push(p);
  }
  return pts;
}

/** Fires a magic bolt from the striking Fini's hand into its opponent on each
 *  attack. Drives geometry/material imperatively in useFrame (no per-frame React
 *  re-render). Mounted inside the Canvas. */
function ZapBolt({ attacker, posA, posB, colorA, colorB }: {
  attacker: "A" | "B" | null;
  posA: [number, number, number];
  posB: [number, number, number];
  colorA: string;  // family colour of the left fighter's bolt
  colorB: string;  // family colour of the right fighter's bolt
}) {
  type MeshT = import("three").Mesh;
  type MatT = { color: { set: (c: string) => void }; opacity: number };
  const glow = useRef<MeshT | null>(null);   // colored lightning halo (jagged tube)
  const core = useRef<MeshT | null>(null);   // hot white lightning core (jagged tube)
  const muzzle = useRef<MeshT | null>(null);
  const impact = useRef<import("three").Mesh | null>(null);
  const clock = useRef(0);
  const shot = useRef<{ side: "A" | "B"; start: number; from: Vector3; to: Vector3 } | null>(null);

  // Hand anchors at ARM height (~1.0, not the ~1.4 face) so bolts fire from the
  // HANDS, biased toward the opponent + a touch toward camera so they read.
  const handA = new Vector3(posA[0] + 0.8, 1.0, posA[2] + 0.35);
  const handB = new Vector3(posB[0] - 0.8, 1.0, posB[2] + 0.35);

  useEffect(() => {
    if (attacker === "A") shot.current = { side: "A", start: clock.current, from: handA.clone(), to: handB.clone() };
    else if (attacker === "B") shot.current = { side: "B", start: clock.current, from: handB.clone(), to: handA.clone() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attacker]);

  // Swap a mesh's geometry to a fresh tube following the jagged points (disposing
  // the old one). Rebuilt each frame so the bolt crackles.
  function setTube(mesh: MeshT, pts: Vector3[], radius: number) {
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), ZAP_SEGS * 2, radius, 6, false);
    mesh.geometry.dispose();
    mesh.geometry = geo;
  }

  useFrame((_s, dt) => {
    clock.current += dt;
    const s = shot.current;
    const t = s ? (clock.current - s.start) / ZAP_DURATION : 2;
    const active = !!s && t >= 0 && t <= 1;
    if (glow.current) glow.current.visible = active;
    if (core.current) core.current.visible = active;
    if (muzzle.current) muzzle.current.visible = active && t < 0.35;
    if (impact.current) impact.current.visible = active && t > 0.5;
    if (!active || !s) return;

    const tint = s.side === "A" ? colorA : colorB;
    // A SHORT jagged bolt that TRAVELS hand→opponent (not a long beam across the
    // whole arena): `lead` is the front tip, `back` trails ~40% of the gap behind.
    const head = Math.min(1, t / 0.55);
    const tail = Math.max(0, head - 0.4);
    const lead = new Vector3().lerpVectors(s.from, s.to, head);
    const back = new Vector3().lerpVectors(s.from, s.to, tail);
    const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    const flick = 0.82 + 0.18 * Math.sin(t * 60); // energy flicker on the core
    const pts = jaggedPoints(back, lead, 0.2 * (1 - t * 0.2));
    if (glow.current) { setTube(glow.current, pts, 0.06); const gm = glow.current.material as unknown as MatT; gm.color.set(tint); gm.opacity = 0.45 * fade; }
    if (core.current) { setTube(core.current, pts, 0.022); (core.current.material as unknown as MatT).opacity = 0.98 * fade * flick; }
    // Muzzle flash — a bright charge-up burst right at the hand, so the zap
    // clearly reads as fired FROM the hand. Bigger + brighter than the impact.
    if (muzzle.current) {
      muzzle.current.position.copy(s.from);
      muzzle.current.scale.setScalar(0.26 + 0.12 * Math.abs(Math.sin(t * 55)));
      const mm = muzzle.current.material as unknown as { color: { set: (c: string) => void }; opacity: number };
      mm.color.set(tint); mm.opacity = 0.85 * fade;
    }
    // Impact burst blooms on the opponent in the back half — softened so it's a
    // glow on the rival, not an opaque white disc over its face.
    if (impact.current) {
      impact.current.position.copy(s.to);
      const it = Math.max(0, (t - 0.5) / 0.5);
      impact.current.scale.setScalar(0.12 + it * 0.42);
      const im = impact.current.material as unknown as { color: { set: (c: string) => void }; opacity: number };
      im.color.set(tint); im.opacity = 0.4 * (1 - it);
    }
  });

  return (
    <group>
      {/* Lightning halo — colored jagged tube (geometry rebuilt each frame) */}
      <mesh ref={glow as never} visible={false}>
        <meshBasicMaterial color={ZAP_A_COLOR} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Hot white lightning core */}
      <mesh ref={core as never} visible={false}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={muzzle as never} visible={false}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshBasicMaterial color={ZAP_A_COLOR} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={impact as never} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={ZAP_A_COLOR} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

export default function CryptoArenaBattle3D({ battleId, familyA, familyB, sideAPct, sideBPct, resolved = false, winner = null, compact = false }: {
  battleId: string;
  familyA: string;
  familyB?: string;
  sideAPct: number;
  sideBPct: number;
  /** When true the duel stops and freezes to the outcome (winner / loser). */
  resolved?: boolean;
  /** The REAL decided winner. Until it's known we DON'T KO anyone (avoids the
   *  loser going transparent based on stale 50/50 live odds during "resolving"). */
  winner?: "A" | "B" | null;
  /** Tile preview: skip the heavy forest HDRI, transparent background. */
  compact?: boolean;
}) {
  const [table, setTable] = useState<FamilyTokens | null>(_cache);
  // Whose turn to strike: "A", "B", or null (between swings / pre-fight).
  const [attacker, setAttacker] = useState<"A" | "B" | null>(null);
  const fighting = useRef(false);
  const pctRef = useRef({ a: sideAPct, b: sideBPct });
  pctRef.current = { a: sideAPct, b: sideBPct };

  useEffect(() => {
    if (_cache) { setTable(_cache); return; }
    fetch(asset("/data/familyTokens.json")).then(r => r.json()).then((t: FamilyTokens) => { _cache = t; setTable(t); }).catch(() => {});
  }, []);

  // Fight loop: after the ceremony, alternate strikes — the leading side
  // attacks more often (presses its advantage). Stops once resolved.
  useEffect(() => {
    if (!table || resolved) { setAttacker(null); fighting.current = false; return; }
    let alive = true;
    let swing: ReturnType<typeof setTimeout>;
    let clear: ReturnType<typeof setTimeout>;
    const start = setTimeout(() => { fighting.current = true; tick(); }, CEREMONY_MS);

    function tick() {
      if (!alive) return;
      const { a, b } = pctRef.current;
      const total = a + b || 1;
      const next: "A" | "B" = Math.random() < a / total ? "A" : "B";
      setAttacker(next);
      clear = setTimeout(() => alive && setAttacker(null), SWING_MS * 0.55);
      swing = setTimeout(tick, SWING_MS);
    }
    return () => { alive = false; clearTimeout(start); clearTimeout(swing); clearTimeout(clear); };
  }, [table, resolved]);

  if (!table) return null;
  const tokenA = pickToken(familyA, battleId, table);
  // Up/Down battles have one coin: field two of the same family, different draws.
  const tokenB = familyB ? pickToken(familyB, battleId, table) : pickToken(familyA, battleId + "b", table);
  if (tokenA == null || tokenB == null) return null;

  // Outcome is only "decided" once the REAL winner is known — never inferred
  // from the live odds (which reset to 50/50 at close and would KO the wrong
  // Fini). While resolving (resolved but winner still null) both just stand by.
  const decided = resolved && winner != null;
  const aWon = winner === "A";
  const bWon = winner === "B";

  // Per-fighter clip + lunge. While fighting: attacker swings + lunges, the other
  // braces (defend). Decided: winner celebrates, loser slumps. Resolving (not yet
  // decided): both idle, fully opaque — no premature KO.
  const WIN_CLIP = "fin_dance";   // happy celebration, faces camera (see FiniModel)
  const LOSE_CLIP = "fin_mope";   // dejected, upright, faces camera
  const aClip = decided ? (aWon ? WIN_CLIP : LOSE_CLIP)
    : resolved ? FINI_STATE_CLIPS.idle
    : attacker === "A" ? FINI_STATE_CLIPS.attack
    : attacker === "B" ? FINI_STATE_CLIPS.defend
    : FINI_STATE_CLIPS.idle;
  const bClip = decided ? (bWon ? WIN_CLIP : LOSE_CLIP)
    : resolved ? FINI_STATE_CLIPS.idle
    : attacker === "B" ? FINI_STATE_CLIPS.attack
    : attacker === "A" ? FINI_STATE_CLIPS.defend
    : FINI_STATE_CLIPS.idle;
  const aLunge = !resolved && attacker === "A" ? lerp3(POS_LEFT, POS_RIGHT, LUNGE) : null;
  const bLunge = !resolved && attacker === "B" ? lerp3(POS_RIGHT, POS_LEFT, LUNGE) : null;

  // Faces: while live, emote how each side is doing (confident → sad → angry →
  // weak as it nears defeat). Decided: winner happy, loser sad. Resolving: neutral.
  const aMood = decided ? (aWon ? "happy" : "sad") : resolved ? "neutral" : moodFromBattlePct(sideAPct);
  const bMood = decided ? (bWon ? "happy" : "sad") : resolved ? "neutral" : moodFromBattlePct(sideBPct);

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* Abstract cosmic backdrop with the two coins' live price lines behind the
          fighters (tiles stay transparent). */}
      {!compact && <ArenaPriceBackdrop familyA={familyA} familyB={familyB} />}
      <Canvas shadows dpr={[1, 2]} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} gl={{ alpha: true }}>
      {/* Pulled back + tilted down a touch so both full bodies (feet to head)
          read in a wide hero. */}
      <PerspectiveCamera makeDefault fov={38} position={[0, 1.9, 9.5]} onUpdate={c => c.lookAt(0, 1.0, 0)} />
      {/* No HDRI fill now (cosmic backdrop is a flat layer) — carry the fill with
          ambient + a hemisphere so the Finis stay bright and readable. */}
      <ambientLight intensity={0.7} />
      <hemisphereLight args={["#dcc8ff", "#3a2168", 0.6]} />
      <directionalLight position={[6, 12, 6]} intensity={1.1} castShadow />
      <directionalLight position={[-6, 5, -4]} intensity={0.4} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={20} blur={2.4} far={5} />
      <Suspense fallback={null}>
        <FiniFighter
          key={`a-${tokenA}`}
          tokenId={tokenA}
          homePosition={POS_LEFT}
          rotation={ROT_LEFT}
          scale={1.5}
          clip={aClip}
          mood={aMood}
          lungeTo={aLunge}
          ko={decided && !aWon}
          intro={{ fromX: -9, delayMs: 0 }}
        />
        <FiniFighter
          key={`b-${tokenB}`}
          tokenId={tokenB}
          homePosition={POS_RIGHT}
          rotation={ROT_RIGHT}
          scale={1.5}
          clip={bClip}
          mood={bMood}
          lungeTo={bLunge}
          ko={decided && !bWon}
          intro={{ fromX: 9, delayMs: 200 }}
        />
      </Suspense>
      {/* Magic bolt fired by whichever Fini is striking — coloured by its family. */}
      {!resolved && <ZapBolt attacker={attacker} posA={POS_LEFT} posB={POS_RIGHT}
        colorA={familyZapColor(familyA)} colorB={familyZapColor(familyB ?? familyA)} />}
      </Canvas>
    </div>
  );
}
