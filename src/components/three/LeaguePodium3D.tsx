/** Leaderboard hero: three big tree stumps in the painted battle meadow.
 *  "teams": the group's top three teams, all three Finis on each stump.
 *  "mighty": the three Finis who dealt the most damage this week. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, LatheGeometry, RepeatWrapping, SRGBColorSpace, Vector2, type Group } from "three";
import { FiniModel } from "./FiniModel";
import { FiniLighting } from "./FiniLighting";
import { PaintedMeadow } from "./PaintedMeadow";
import { ArenaErrorBoundary } from "./ArenaErrorBoundary";
import { currentPhase } from "../../lib/daylight";

export type PodiumSpot = { label: string; sub: string; you?: boolean; ids: number[] };

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function useBark() {
  return useMemo(() => {
    const t = paint(256, 128, (c) => {
      c.fillStyle = "#7a5233";
      c.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 70; i++) {
        const x = (i * 37) % 256;
        c.strokeStyle = i % 3 ? "rgba(60,36,20,0.45)" : "rgba(170,120,80,0.35)";
        c.lineWidth = 2 + (i % 4);
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + 6, 40, x - 6, 90, x + 3, 128);
        c.stroke();
      }
      // moss at the foot
      const g = c.createLinearGradient(0, 128, 0, 80);
      g.addColorStop(0, "rgba(110,160,80,0.85)");
      g.addColorStop(1, "rgba(110,160,80,0)");
      c.fillStyle = g;
      c.fillRect(0, 80, 256, 48);
    });
    t.wrapS = RepeatWrapping;
    t.repeat.set(3, 1);
    return t;
  }, []);
}

function useRings(place: number, color: string) {
  return useMemo(
    () =>
      paint(256, 256, (c) => {
        c.fillStyle = "#e9c48f";
        c.fillRect(0, 0, 256, 256);
        for (let r = 120; r > 6; r -= 11) {
          c.strokeStyle = r % 2 ? "rgba(150,95,50,0.35)" : "rgba(180,120,70,0.22)";
          c.lineWidth = 3;
          c.beginPath();
          c.ellipse(128 + Math.sin(r) * 3, 128, r, r * 0.97, 0, 0, Math.PI * 2);
          c.stroke();
        }
        c.strokeStyle = "#8a5a33";
        c.lineWidth = 10;
        c.beginPath();
        c.arc(128, 128, 124, 0, Math.PI * 2);
        c.stroke();
        // Painted place number near the front edge
        c.fillStyle = color;
        c.font = "bold 46px Fredoka, sans-serif";
        c.textAlign = "center";
        c.fillText(String(place), 128, 232);
      }),
    [place, color],
  );
}

/** Trunk outline from the cut top down to a wide flared foot that dips below the soil. */
function trunkProfile(h: number) {
  const pts: Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 top, 1 foot
    const y = h - t * (h + 0.12);
    const flare = Math.pow(t, 4) * 0.28;
    pts.push(new Vector2(1.16 + t * 0.12 + flare, y));
  }
  return pts.reverse();
}

function useSoil() {
  return useMemo(
    () =>
      paint(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 40, 128, 128, 128);
        g.addColorStop(0, "rgba(92,64,40,0.95)");
        g.addColorStop(0.45, "rgba(98,120,62,0.8)");
        g.addColorStop(0.75, "rgba(110,150,78,0.45)");
        g.addColorStop(1, "rgba(110,150,78,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 90; i++) {
          c.fillStyle = i % 2 ? "rgba(140,190,100,0.5)" : "rgba(70,48,30,0.35)";
          const a = i * 2.39, r = 50 + (i * 13) % 70;
          c.beginPath();
          c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + (i % 3), 0, Math.PI * 2);
          c.fill();
        }
      }),
    [],
  );
}

/** Painted wooden plaque nailed to the front of the stump. */
function Plaque({ h, label, sub, you, color }: { h: number; label: string; sub: string; you?: boolean; color: string }) {
  const tex = useMemo(
    () =>
      paint(512, 176, (c) => {
        c.fillStyle = you ? color : "#d9b27c";
        c.beginPath();
        c.roundRect(6, 6, 500, 164, 26);
        c.fill();
        c.strokeStyle = "rgba(70,40,20,0.55)";
        c.lineWidth = 8;
        c.stroke();
        c.strokeStyle = "rgba(90,55,25,0.18)";
        c.lineWidth = 3;
        for (let y = 40; y < 170; y += 34) {
          c.beginPath();
          c.moveTo(20, y);
          c.bezierCurveTo(180, y + 5, 330, y - 5, 492, y + 2);
          c.stroke();
        }
        c.textAlign = "center";
        c.fillStyle = you ? "#fff" : "#3a2414";
        let size = 58;
        c.font = `600 ${size}px Fredoka, sans-serif`;
        while (c.measureText(label).width > 400 && size > 30) c.font = `600 ${(size -= 3)}px Fredoka, sans-serif`;
        c.fillText(label, 256, 84);
        c.font = "600 42px Fredoka, sans-serif";
        c.fillStyle = you ? "rgba(255,255,255,0.9)" : "rgba(58,36,20,0.75)";
        c.fillText(sub, 256, 146);
      }),
    [label, sub, you, color],
  );
  const w = 1.0;
  const ph = 0.34;
  const y = Math.max(ph / 2 + 0.1, h * 0.55);
  // Radius of the trunk at that height, so the board rests on the bark.
  const r = 1.16 + (1 - y / h) * 0.12 + 0.03;
  return (
    <group position={[0, y, r]} rotation={[-0.04, 0, 0.035]}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[w, ph, 0.05]} />
        <meshStandardMaterial color="#8a5a33" roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0.006]}>
        <planeGeometry args={[w, ph]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (w / 2 - 0.07), 0.005, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.03, 10]} />
          <meshStandardMaterial color="#5b5b62" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** The league cup: a golden acorn on a little pedestal, with handles. */
export function LeagueCup({ position, color }: { position: [number, number, number]; color: string }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.rotation.y = clock.elapsedTime * 0.6;
    g.position.y = position[1] + 0.05 + Math.sin(clock.elapsedTime * 1.6) * 0.03;
  });
  const gold = { color: "#f2c14e", metalness: 0.75, roughness: 0.28, emissive: "#6b4a00", emissiveIntensity: 0.25 } as const;
  return (
    <group ref={ref} position={position} scale={0.72}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.36, 0.42, 0.12, 24]} />
        <meshStandardMaterial color="#7a4e2c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.07, 0.16, 0.28, 16]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      {/* acorn nut */}
      <mesh position={[0, 0.66, 0]} scale={[1, 1.22, 1]}>
        <sphereGeometry args={[0.36, 28, 20]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      {/* acorn cap */}
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.4, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.33, 0]}>
        <cylinderGeometry args={[0.035, 0.05, 0.14, 8]} />
        <meshStandardMaterial color="#6b4426" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.4, 0.68, 0]} rotation={[0, 0, side * 0.2]}>
          <torusGeometry args={[0.15, 0.035, 8, 20, Math.PI * 1.3]} />
          <meshStandardMaterial {...gold} />
        </mesh>
      ))}
      <pointLight position={[0, 0.8, 0.6]} intensity={0.8} distance={2.5} color="#ffd877" />
    </group>
  );
}

/** A little clump of painted grass blades so things grow out of the ground. */
function Tuft({ position, small = false, big = false }: { position: [number, number, number]; small?: boolean; big?: boolean }) {
  const blades = useMemo(
    () => Array.from({ length: small ? 7 : 12 }, (_, i) => ({ a: i * 2.4, r: 0.04 + ((i * 7) % 5) * 0.035, h: 0.16 + ((i * 5) % 4) * 0.05, lean: ((i % 3) - 1) * 0.35 })),
    [small],
  );
  return (
    <group position={position} scale={big ? 1.05 : 0.85}>
      {blades.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * b.r, b.h / 2, Math.sin(b.a) * b.r]} rotation={[b.lean * 0.6, b.a, b.lean]}>
          <coneGeometry args={[0.028, b.h, 3]} />
          <meshStandardMaterial color={i % 3 ? "#7fb35a" : "#9ccc6a"} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Stump({ x, z, h, place, color, spot }: { x: number; z: number; h: number; place: number; color: string; spot?: PodiumSpot }) {
  const bark = useBark();
  const rings = useRings(place, color);
  const soil = useSoil();
  const lathe = useMemo(() => new LatheGeometry(trunkProfile(h), 48), [h]);
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[2.7, 40]} />
        <meshBasicMaterial map={soil} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={lathe}>
        <meshStandardMaterial map={bark} roughness={1} />
      </mesh>
      <mesh position={[0, h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.16, 48]} />
        <meshBasicMaterial map={rings} toneMapped={false} />
      </mesh>
      {spot && <Plaque h={h} label={spot.label} sub={spot.sub} you={spot.you} color={color} />}
      <Tuft position={[1.35, 0, 1.0]} big />
      <Tuft position={[-1.3, 0, 0.9]} small />
      <group position={[1.35, 0, 1.0]} scale={0.5}>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 0.36]} />
          <meshStandardMaterial color="#fff3e0" />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={place === 1 ? "#e0533c" : "#d99a5a"} />
        </mesh>
      </group>
    </group>
  );
}

function Aim({ centred }: { centred?: boolean }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const tall = size.width < 820;
    // On wide screens the info card sits on the left, so look a little left of the stumps.
    const off = tall || centred ? 0 : -2.3;
    camera.position.set(off, tall ? 3.2 : 3, tall ? 15.5 : 11.6);
    camera.lookAt(off, 1.2, 0);
  }, [camera, size, centred]);
  return null;
}

const STUMPS = [
  { x: 0, z: -0.4, h: 1.05 },
  { x: -3, z: 0.5, h: 0.75 },
  { x: 3, z: 0.5, h: 0.5 },
];
const CLIPS = ["fin_happy_jumpwave", "fin_happy_idle2", "fin_neutral_wave"];

/** A chequered flag on a pole, waving: the Rally podium's finish line. */
function Flag({ x, z, flip }: { x: number; z: number; flip?: boolean }) {
  const cloth = useRef<Group>(null);
  const tex = useMemo(() => paint(128, 96, (c) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
      c.fillStyle = (i + j) % 2 ? "#1d1d1f" : "#ffffff";
      c.fillRect(i * 16, j * 16, 16, 16);
    }
  }), []);
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = (flip ? Math.PI : 0) + Math.sin(clock.elapsedTime * 2.4 + x) * 0.25;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 2.8, 8]} />
        <meshStandardMaterial color="#d9d9de" metalness={0.6} roughness={0.3} />
      </mesh>
      <group ref={cloth} position={[0, 2.45, 0]}>
        <mesh position={[0.5, 0, 0]}>
          <planeGeometry args={[1, 0.7]} />
          <meshStandardMaterial map={tex} side={2} />
        </mesh>
      </group>
    </group>
  );
}

export function LeaguePodium3D({ spots, color, rally }: { spots: PodiumSpot[]; color: string; rally?: boolean }) {
  const phase = currentPhase();
  return (
    <ArenaErrorBoundary>
      <Canvas camera={{ fov: 34 }} dpr={[1, 1.5]} style={{ width: "100%", height: "100%" }}>
        <Aim centred={rally} />
        <PaintedMeadow phase={phase} />
        <FiniLighting sparkles sparkleCount={34} sparkleScale={[12, 3.6, 6]} />
        {rally && (
          <>
            <Flag x={-4.8} z={-0.6} />
            <Flag x={4.8} z={-0.6} flip />
            {spots[0] && <LeagueCup position={[0.85, STUMPS[0].h, STUMPS[0].z + 0.15]} color={color} />}
          </>
        )}
        {STUMPS.map((s, i) => {
          const spot = spots[i];
          const n = spot?.ids.length ?? 0;
          const scale = n > 1 ? 0.72 : 1;
          return (
            <group key={i}>
              <Stump x={s.x} z={s.z} h={s.h} place={i + 1} color={color} spot={spot} />
              {spot?.ids.map((id, k) => (
                <group
                  key={k}
                  position={[s.x + (n > 1 ? (k - 1) * 0.68 : 0), s.h, s.z + (n > 1 && k !== 1 ? 0.28 : 0)]}
                  rotation={[0, (n > 1 ? (1 - k) * 0.25 : 0) - s.x * 0.06, 0]}
                  scale={scale}
                >
                  <Suspense fallback={null}>
                    <FiniModel tokenId={id} clip={CLIPS[(i + k) % 3]} timeScale={0.9 + ((i * 3 + k) % 4) * 0.06} />
                  </Suspense>
                </group>
              ))}
            </group>
          );
        })}
      </Canvas>
    </ArenaErrorBoundary>
  );
}

/** The cup on its own, spinning in a little canvas next to the league name. */
export function CupBadge({ color }: { color: string }) {
  return (
    <Canvas camera={{ fov: 30, position: [0, 0.5, 2.1] }} dpr={[1, 2]} style={{ width: "100%", height: "100%" }} gl={{ alpha: true }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[2, 3, 3]} intensity={2.2} />
      <directionalLight position={[-2, 1, -2]} intensity={0.6} color="#ffe2a0" />
      <LeagueCup position={[0, -0.08, 0]} color={color} />
    </Canvas>
  );
}
