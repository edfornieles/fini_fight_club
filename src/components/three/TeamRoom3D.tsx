import { Friendship } from "./DojoRewards";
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

type Vec2 = [number, number]; // [x, z]

const HOME_SPOTS: Vec2[] = [
  [-2.05, 0.28],
  [0, -0.32],
  [2.05, 0.28],
];
const ZABUTON_COLORS = ["#f0b0be", "#b5d1b4", "#c5bce8"];
const IDLE_CLIPS = ["fin_neutral_wave", "fin_happy_idle2", "fin_happy_jumpwave"];

/** Clamp click target softly inside the woven tatami training deck. */
function clampToRoom(x: number, z: number): Vec2 {
  return [Math.max(-3.15, Math.min(3.15, x)), Math.max(-1.6, Math.min(1.65, z))];
}

/** Pull camera back automatically on tall/narrow phone screens so all 3 fit. */
function ResponsiveCamera() {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  useMemo(() => {
    const z = aspect < 0.85 ? Math.max(8.2, 5.4 / aspect) : 6.15;
    const y = aspect < 0.85 ? 2.4 : 1.95;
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
        <Html position={[0, 1.88, 0]} center distanceFactor={13} zIndexRange={[5, 0]}>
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
function RoomFloor({ onWalkTo }: { onWalkTo: (p: Vec2) => void }) {
  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    onWalkTo(clampToRoom(e.point.x, e.point.z));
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
}: {
  team: Fini[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  targets: Record<number, Vec2>;
  onWalkTo: (p: Vec2) => void;
  lastTarget: Vec2 | null;
  phase: DayPhase;
}) {
  const isNight = phase === "night";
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
      {HOME_SPOTS.map((pos, i) => (
        <Zabuton key={i} position={pos} color={ZABUTON_COLORS[i % ZABUTON_COLORS.length]} />
      ))}
      <RoomFloor onWalkTo={onWalkTo} />
      <TargetMarker pos={lastTarget} />

      {team.slice(0, 3).map((f, i) => {
        const home = HOME_SPOTS[i] ?? HOME_SPOTS[1];
        const target = targets[f.tokenId] ?? home;
        return (
          <WalkingFini
            key={f.tokenId}
            fini={f}
            home={home}
            target={target}
            idleClip={IDLE_CLIPS[i % IDLE_CLIPS.length]}
            selected={selectedId === f.tokenId}
            onSelect={() => onSelect(f.tokenId)}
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
}: {
  team: Fini[];
  selectedId: number | null;
  onSelect: (id: number) => void;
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
        />
      </Canvas>
    </ArenaErrorBoundary>
  );
}
