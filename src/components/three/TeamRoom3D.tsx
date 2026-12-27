import { Friendship } from "./DojoRewards";
import { BannerCloth } from "../TeamBanner";
import { remember } from "../../state/diaryStore";
import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { MathUtils, type Group } from "three";
import { FiniModel } from "./FiniModel";
import { FiniLighting } from "./FiniLighting";
import { Zabuton } from "./JapaneseDojoRoom";
import { DojoHall } from "./DojoHall";
import type { Fini } from "../../game/run/roster";
import { displayFiniName } from "../../state/finiNamesStore";
import { currentPhase, type DayPhase } from "../../lib/daylight";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { FlyingSnack, OfferingShrine } from "./OfferingShrine";
import { babble } from "../../lib/finiBabble";
import { useFriendship } from "../../state/friendshipStore";

const PET_LINES = ["Hehe, that tickles!", "Again again!", "I like you lots!", "Wheee!", "Hug time?"];
import { useEnergy } from "../../state/energyStore";
import { favouriteFood } from "../../world/home";
import { energyNow, PANTRY_SNACKS, type SnackKind } from "../../game/energy";

type Vec2 = [number, number]; // [x, z]

const HOME_SPOTS: Vec2[] = [
  [-2.05, 0.28],
  [0, -0.32],
  [2.05, 0.28],
];
/** Phones: stand closer together, with the middle one a step back, so nobody is cut off at the edges. */
const NARROW_SPOTS: Vec2[] = [
  [-1.25, 0.4],
  [0, -0.7],
  [1.25, 0.4],
];
const isNarrow = (size: { width: number; height: number }) => size.width / Math.max(1, size.height) < 1;
const ZABUTON_COLORS = ["#f0b0be", "#b5d1b4", "#c5bce8"];
const IDLE_CLIPS = ["fin_neutral_wave", "fin_happy_idle2", "fin_happy_jumpwave"];

/** Clamp click target softly inside the woven tatami training deck. */
function clampToRoom(x: number, z: number, edge: number): Vec2 {
  return [Math.max(-edge, Math.min(edge, x)), Math.max(-1.6, Math.min(1.65, z))];
}

/** Pull camera back automatically on tall/narrow phone screens so all 3 fit. */
function ResponsiveCamera() {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  useMemo(() => {
    // Narrow: far enough back to see the outer two, plus room for a mushroom hat either side.
    const z = isNarrow(size) ? Math.max(7, 0.4 + 2.35 / (Math.tan((19 * Math.PI) / 180) * aspect)) : 6.15;
    const y = isNarrow(size) ? 2.4 : 1.95;
    camera.position.set(0, y, z);
    camera.updateProjectionMatrix();
  }, [camera, aspect]);
  return null;
}

function WalkingFini({
  fini,
  home,
  target,
  idleClip,
  selected,
  onSelect,
  index,
}: {
  fini: Fini;
  home: Vec2;
  target: Vec2;
  idleClip: string;
  selected: boolean;
  onSelect: () => void;
  index: number;
}) {
  const narrow = useThree((s) => isNarrow(s.size));
  const groupRef = useRef<Group>(null);
  const posRef = useRef<Vec2>([...home]);
  const [walking, setWalking] = useState(false);
  const walkingRef = useRef(false);

  useFrame((_state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const [cx, cz] = posRef.current;
    const [tx, tz] = target;
    const dx = tx - cx;
    const dz = tz - cz;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.05) {
      if (!walkingRef.current) {
        walkingRef.current = true;
        setWalking(true);
      }
      const speed = 2.1;
      const step = Math.min(dist, speed * dt);
      const nx = cx + (dx / dist) * step;
      const nz = cz + (dz / dist) * step;
      posRef.current = [nx, nz];
      g.position.set(nx, 0, nz);
      const goalYaw = Math.atan2(dx, dz);
      // Smoothly turn toward the walking direction.
      let diff = goalYaw - g.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      g.rotation.y += diff * Math.min(1, dt * 10);
    } else {
      if (walkingRef.current) {
        walkingRef.current = false;
        setWalking(false);
      }
      // Gently turn back toward the viewer when standing still.
      g.rotation.y = MathUtils.damp(g.rotation.y, 0, 5, dt);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[home[0], 0, home[1]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Single subtle ring that travels cleanly with the selected Fini */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
          <ringGeometry args={[0.5, 0.62, 40]} />
          <meshBasicMaterial color="#ec4899" transparent opacity={0.72} depthWrite={false} />
        </mesh>
      )}
      <Friendship id={fini.tokenId} />
      <Suspense fallback={null}>
        <FiniModel
          tokenId={fini.tokenId}
          clip={walking ? "fin_happy_walk" : idleClip}
          timeScale={walking ? 1.15 : 0.92 + index * 0.07}
        />
      </Suspense>
      {selected && (
        <Html position={[0, 1.88, 0]} center distanceFactor={narrow ? 9 : 13} zIndexRange={[5, 0]}>
          <div
            style={{
              padding: "2px 10px",
              borderRadius: 999,
              background: "rgba(236,72,153,0.9)",
              color: "#fff",
              fontSize: 10.5,
              fontWeight: 700,
              fontFamily: "'Fredoka', 'Nunito', sans-serif",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: narrow ? 84 : undefined,
              boxShadow: "0 3px 10px rgba(72,46,24,0.16)",
              border: "1px solid rgba(255,255,255,0.85)",
              pointerEvents: "none",
            }}
          >
            {displayFiniName(fini)}
          </div>
        </Html>
      )}
    </group>
  );
}

/** Invisible clickable plane over the tatami training deck. */
/** ⚡ over each Fini: how rested they are. Tired ones get a little 💤. */
function RoomFloor({ onWalkTo }: { onWalkTo: (p: Vec2) => void }) {
  const edge = useThree((s) => (isNarrow(s.size) ? 1.6 : 3.15));
  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    onWalkTo(clampToRoom(e.point.x, e.point.z, edge));
  }

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.05]} onClick={handleClick}>
      <planeGeometry args={[7.05, 4.02]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** Destination ripple ping when you send a Fini to a spot. */
function TargetMarker({ pos }: { pos: Vec2 | null }) {
  const ref = useRef<Group>(null);
  useMemo(() => pos, [pos]);
  if (!pos) return null;
  return (
    <group ref={ref} position={[pos[0], 0.016, pos[1]]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.14, 0.22, 24]} />
        <meshBasicMaterial color="#ec4899" transparent opacity={0.65} depthWrite={false} />
      </mesh>
    </group>
  );
}

function RoomScene({
  team,
  selectedId,
  onSelect,
  targets,
  onWalkTo,
  lastTarget,
  phase,
  teamName,
  onBanner,
}: {
  team: Fini[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  targets: Record<number, Vec2>;
  onWalkTo: (p: Vec2) => void;
  lastTarget: Vec2 | null;
  phase: DayPhase;
  teamName: string;
  onBanner: () => void;
}) {
  const isNight = phase === "night";
  const clock = useThree((st) => st.clock);
  const narrow = useThree((st) => isNarrow(st.size));
  const tray = narrow ? 2.5 : 1.55; // Further forward on phones, clear of their feet.
  const spots = narrow ? NARROW_SPOTS : HOME_SPOTS;
  const pantry = useEnergy((st) => st.pantry);
  const energy = useEnergy((st) => st.energy);
  const [flying, setFlying] = useState<{ kind: SnackKind; id: number; start: number; to: [number, number, number] } | null>(null);
  const [eating, setEating] = useState<Record<number, string>>({});
  const [hint, setHint] = useState(false);
  /** Tapping the Fini you've already picked: a little cuddle, a happy bounce and a babbled word. */
  function cuddle(id: number) {
    const clips = ["fin_happy_jump", "fin_dance", "fin_hugesurprise", "fin_happy_butterfly"];
    setEating((e) => ({ ...e, [id]: clips[Math.floor(Math.random() * clips.length)] }));
    babble(PET_LINES[Math.floor(Math.random() * PET_LINES.length)], id);
    useFriendship.getState().cuddle(id);
    window.setTimeout(() => setEating((e) => { const n = { ...e }; delete n[id]; return n; }), 2600);
  }
  const tired = (id: number) => energyNow(energy[id], Date.now()) <= 1;
  function offer(kind: SnackKind) {
    if (flying) return;
    const ids = team.slice(0, 3).map((f) => f.tokenId);
    // Treats go to the Fini you've picked; with nobody picked, the tray asks you to choose.
    const id = selectedId && ids.includes(selectedId) ? selectedId : null;
    if (id == null) { setHint(true); window.setTimeout(() => setHint(false), 2200); return; }
    const i = ids.indexOf(id);
    const [x, z] = targets[id] ?? spots[i] ?? spots[1];
    setFlying({ kind, id, start: clock.elapsedTime, to: [x, 0.95, z + 0.2] });
    window.setTimeout(() => {
      const gained = kind === "picnic" ? useEnergy.getState().feedTeam(ids) : useEnergy.getState().feed(id, kind);
      if (gained) remember("fed", "🍓", `You gave me ${kind === "honey" || kind === "chamomile" ? "" : kind === "acorn" ? "an " : "a "}${PANTRY_SNACKS[kind].name.toLowerCase()} at the offering tray. Yum!`, [id]);
      setFlying(null);
      setEating((e) => ({ ...e, [id]: gained ? "fin_custom_eat" : "fin_neutral_wave" }));
      window.setTimeout(() => setEating((e) => ({ ...e, [id]: gained ? "fin_superhappy_jumpwave" : "fin_neutral_idle" })), 2600);
      window.setTimeout(() => setEating((e) => { const n = { ...e }; delete n[id]; return n; }), 4800);
    }, 1150);
  }
  return (
    <>
      <ResponsiveCamera />
      <FiniLighting
        shadows
        shadowScale={10}
        shadowOpacity={isNight ? 0.36 : 0.28}
        shadowBlur={2.4}
        sparkles
        sparkleCount={40}
        sparkleScale={[7.5, 3.0, 3.4]}
        keyColor={isNight ? "#ffd29b" : phase === "dusk" ? "#ffd6b0" : "#ffefd6"}
        rimColor={isNight ? "#9dc0ff" : "#d8eeff"}
        groundBounce={isNight ? "#5d4b42" : "#d8ae82"}
      />

      <DojoHall />
      {/* The team's banner hangs on the back wall; tap it to change it */}
      <Html position={[1.75, 2.25, -3.5]} transform distanceFactor={4.2} zIndexRange={[5, 0]}>
        <button type="button" className="room-banner-btn" title="Change team banner" onClick={onBanner}>
          <BannerCloth name={teamName} />
        </button>
      </Html>
      {spots.map((pos, i) => (
        <Zabuton key={i} position={pos} color={ZABUTON_COLORS[i % ZABUTON_COLORS.length]} />
      ))}
      <RoomFloor onWalkTo={onWalkTo} />
      <OfferingShrine pantry={pantry} onOffer={offer} loved={team.slice(0, 3).map((f) => favouriteFood(f.tokenId))} big={narrow} position={[0, 0, tray]} />
      {hint && (
        <Html position={[0, 0.75, tray]} center distanceFactor={9} style={{ pointerEvents: "none" }}>
          <span style={{ font: "700 12px Fredoka, sans-serif", background: "#fff", border: "2px solid #111", borderRadius: 12, padding: "4px 10px", whiteSpace: "nowrap" }}>Tap a Finiboo first, then pick a treat 🍓</span>
        </Html>
      )}
      {flying && <FlyingSnack kind={flying.kind} from={[0, 0.4, tray]} to={flying.to} start={flying.start} />}
      <TargetMarker pos={lastTarget} />

      {team.slice(0, 3).map((f, i) => {
        const home = spots[i] ?? spots[1];
        const target = targets[f.tokenId] ?? home;
        return (
          <WalkingFini
            key={f.tokenId}
            fini={f}
            home={home}
            target={target}
            idleClip={eating[f.tokenId] ?? (tired(f.tokenId) ? "fin_neutral_sleepyeyes" : IDLE_CLIPS[i % IDLE_CLIPS.length])}
            selected={selectedId === f.tokenId}
            onSelect={() => (selectedId === f.tokenId ? cuddle(f.tokenId) : onSelect(f.tokenId))}
            index={i}
          />
        );
      })}

      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI * 0.28}
        maxPolarAngle={Math.PI * 0.48}
        minAzimuthAngle={-0.6}
        maxAzimuthAngle={0.6}
        target={[0, 0.72, 0]}
      />
    </>
  );
}

/** Interactive shared 3D team room: click a guy to select, click the floor to walk there. */
export default function TeamRoom3D({
  team,
  selectedId,
  onSelect,
  teamName = "",
  onBanner = () => {},
}: {
  team: Fini[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  teamName?: string;
  onBanner?: () => void;
}) {
  const [targets, setTargets] = useState<Record<number, Vec2>>({});
  const [lastTarget, setLastTarget] = useState<Vec2 | null>(null);
  const phase = useMemo(() => currentPhase(), []);

  function handleWalkTo(pos: Vec2) {
    if (selectedId == null) return;
    setTargets((prev) => ({ ...prev, [selectedId]: pos }));
    setLastTarget(pos);
  }

  return (
    <ArenaErrorBoundary fallback={null} resetKey={team.map((f) => f.tokenId).join("-")}>
      <Canvas
        camera={{ fov: 38, position: [0, 1.95, 6.15] }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%" }}
      >
        <RoomScene
          team={team}
          selectedId={selectedId}
          onSelect={onSelect}
          targets={targets}
          onWalkTo={handleWalkTo}
          lastTarget={lastTarget}
          phase={phase}
          teamName={teamName}
          onBanner={onBanner}
        />
      </Canvas>
    </ArenaErrorBoundary>
  );
}
