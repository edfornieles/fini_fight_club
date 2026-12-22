/**
 * Cute ancient Japanese warrior training dojo (team room), painted in code
 * the same way PaintedMeadow stages the outdoor battle clearing:
 * high-res gouache canvas textures (hinoki planks, woven tatami, glowing
 * backlit shoji screens with distant bamboo silhouettes, sumi-e kakemono
 * scroll), warm juraku clay plaster, timber beams, swaying chōchin lanterns
 * with real warm light pools, drifting sakura petals, and cute dojo props.
 *
 * Reacts automatically to real-world day / dusk / night via `DayPhase`.
 */
import { PrizeShelf } from "./DojoRewards";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  InstancedMesh,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { createRng } from "../../game/rng";
import type { DayPhase } from "../../lib/daylight";

const PALETTE: Record<
  DayPhase,
  {
    bg: string;
    fog: string;
    shojiTop: string;
    shojiBottom: string;
    bamboo: string;
    beam: string;
    plasterTop: string;
    plasterBottom: string;
    floorBase: string;
    lanternGlow: string;
    lanternLight: string;
    lanternIntensity: number;
    shaftColor: string;
    shaftOpacity: number;
  }
> = {
  day: {
    bg: "#efe1c6",
    fog: "#efe0c4",
    shojiTop: "#dff3ff",
    shojiBottom: "#fff6da",
    bamboo: "rgba(92, 138, 102, 0.28)",
    beam: "#6f4b32",
    plasterTop: "#f6ebd4",
    plasterBottom: "#e4cfa9",
    floorBase: "#c89660",
    lanternGlow: "#ffe9be",
    lanternLight: "#ffcf86",
    lanternIntensity: 0.7,
    shaftColor: "#fff4cf",
    shaftOpacity: 0.16,
  },
  dusk: {
    bg: "#d8b4a0",
    fog: "#cfa895",
    shojiTop: "#b89cc8",
    shojiBottom: "#ffd3ab",
    bamboo: "rgba(92, 68, 92, 0.34)",
    beam: "#523526",
    plasterTop: "#e6c6b0",
    plasterBottom: "#c79e86",
    floorBase: "#a8734d",
    lanternGlow: "#ffd896",
    lanternLight: "#ffb060",
    lanternIntensity: 1.5,
    shaftColor: "#ffca96",
    shaftOpacity: 0.14,
  },
  night: {
    bg: "#2b3252",
    fog: "#262d49",
    shojiTop: "#284078",
    shojiBottom: "#6d88bf",
    bamboo: "rgba(22, 34, 62, 0.48)",
    beam: "#33221c",
    plasterTop: "#494664",
    plasterBottom: "#38344e",
    floorBase: "#5a4236",
    lanternGlow: "#ffda99",
    lanternLight: "#ffae54",
    lanternIntensity: 2.4,
    shaftColor: "#9ebeff",
    shaftOpacity: 0.09,
  },
};

function useHinokiFloorTexture(phase: DayPhase) {
  return useMemo(() => {
    const rng = createRng(108);
    const c = document.createElement("canvas");
    const W = (c.width = 1024);
    const H = (c.height = 1024);
    const g = c.getContext("2d")!;
    const base = new Color(PALETTE[phase].floorBase);

    g.fillStyle = PALETTE[phase].floorBase;
    g.fillRect(0, 0, W, H);

    const rows = 10;
    const plankH = H / rows;
    const tmp = new Color();

    for (let r = 0; r < rows; r++) {
      const y = r * plankH;
      const offset = (r % 2) * 240 + rng.range(0, 140);
      for (let col = -1; col < 3; col++) {
        const x = col * 512 + offset;
        tmp.copy(base).offsetHSL(rng.range(-0.01, 0.012), rng.range(-0.04, 0.04), rng.range(-0.04, 0.05));
        g.fillStyle = `#${tmp.getHexString()}`;
        g.fillRect(x, y, 508, plankH - 3);

        // Gouache wood grain ribbons
        for (let k = 0; k < 7; k++) {
          const gy = y + 8 + k * ((plankH - 16) / 7) + rng.range(-2, 2);
          g.strokeStyle = `rgba(74, 42, 18, ${rng.range(0.06, 0.14).toFixed(3)})`;
          g.lineWidth = rng.range(1.5, 3.2);
          g.beginPath();
          g.moveTo(x, gy);
          g.bezierCurveTo(
            x + 160,
            gy + rng.range(-4, 4),
            x + 340,
            gy + rng.range(-4, 4),
            x + 508,
            gy,
          );
          g.stroke();
        }

        // Occasional warm knot
        if (rng.next() < 0.35) {
          const kx = x + rng.range(60, 440);
          const ky = y + rng.range(24, plankH - 24);
          g.fillStyle = "rgba(82, 48, 22, 0.14)";
          g.beginPath();
          g.ellipse(kx, ky, rng.range(10, 22), rng.range(4, 7), rng.range(-0.1, 0.1), 0, Math.PI * 2);
          g.fill();
        }

        // Soft vertical plank end seam
        g.fillStyle = "rgba(58, 32, 16, 0.35)";
        g.fillRect(x + 508, y, 4, plankH);
      }
      // Horizontal plank seam with subtle warm edge highlight
      g.fillStyle = "rgba(255, 240, 210, 0.14)";
      g.fillRect(0, y + 1, W, 2);
      g.fillStyle = "rgba(58, 32, 16, 0.34)";
      g.fillRect(0, y + plankH - 3, W, 3);
    }

    const tex = new CanvasTexture(c);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(2.4, 2.0);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [phase]);
}

function useTatamiTexture() {
  return useMemo(() => {
    const rng = createRng(212);
    const c = document.createElement("canvas");
    const W = (c.width = 512);
    const H = (c.height = 512);
    const g = c.getContext("2d")!;

    // Pale golden-sage igusa rush weave
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#d9cf9f");
    grad.addColorStop(0.5, "#e2d9ae");
    grad.addColorStop(1, "#cec493");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Fine horizontal woven straw lines
    for (let y = 0; y < H; y += 4) {
      g.fillStyle = y % 8 === 0 ? "rgba(128, 122, 72, 0.12)" : "rgba(255, 250, 224, 0.16)";
      g.fillRect(0, y, W, 2);
    }
    // Subtle organic brush variation
    for (let i = 0; i < 65; i++) {
      g.fillStyle = rng.next() > 0.5 ? "rgba(255,250,224,0.12)" : "rgba(150,142,88,0.08)";
      g.beginPath();
      g.ellipse(rng.range(0, W), rng.range(0, H), rng.range(24, 70), rng.range(8, 22), 0, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new CanvasTexture(c);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(2, 1.5);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);
}

function useShojiTexture(phase: DayPhase) {
  return useMemo(() => {
    const p = PALETTE[phase];
    const rng = createRng(303);
    const c = document.createElement("canvas");
    const W = (c.width = 512);
    const H = (c.height = 768);
    const g = c.getContext("2d")!;

    // Backlit rice paper sky wash
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, p.shojiTop);
    grad.addColorStop(0.68, p.shojiBottom);
    grad.addColorStop(1, p.shojiBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Soft glowing sun/moon orb diffused behind paper
    const orbY = phase === "night" ? H * 0.24 : H * 0.42;
    const orb = g.createRadialGradient(W * 0.52, orbY, 14, W * 0.52, orbY, 220);
    orb.addColorStop(0, phase === "night" ? "rgba(230,242,255,0.62)" : "rgba(255,252,232,0.82)");
    orb.addColorStop(1, "rgba(255,252,232,0)");
    g.fillStyle = orb;
    g.fillRect(0, 0, W, H);

    // Soft misty hill silhouette outside
    g.fillStyle = p.bamboo;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) {
      g.lineTo(x, H * 0.72 - Math.sin(x * 0.014) * 32 - Math.cos(x * 0.029) * 14);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    // Gentle bamboo stalk & leaf silhouettes pressed softly against the paper
    g.strokeStyle = p.bamboo;
    for (let s = 0; s < 3; s++) {
      const bx = 95 + s * 155 + rng.range(-20, 20);
      g.lineWidth = rng.range(7, 11);
      g.beginPath();
      g.moveTo(bx, H);
      g.quadraticCurveTo(bx + rng.range(-26, 26), H * 0.5, bx + rng.range(-18, 22), H * 0.06);
      g.stroke();

      g.fillStyle = p.bamboo;
      for (let l = 0; l < 6; l++) {
        const lx = bx + rng.range(-14, 14);
        const ly = H * (0.18 + l * 0.09);
        const dir = l % 2 === 0 ? 1 : -1;
        g.save();
        g.translate(lx, ly);
        g.rotate(dir * rng.range(0.35, 0.85));
        g.beginPath();
        g.ellipse(dir * 32, 0, 34, 6.5, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }

    // Subtle rice paper fibers
    for (let i = 0; i < 120; i++) {
      g.strokeStyle = "rgba(255,250,235,0.2)";
      g.lineWidth = 1;
      const fx = rng.range(0, W);
      const fy = rng.range(0, H);
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + rng.range(-18, 18), fy + rng.range(-6, 6));
      g.stroke();
    }

    // Kumiko cedar lattice frame
    const beam = p.beam;
    g.fillStyle = beam;
    const cols = 4;
    const rows = 6;
    const cw = W / cols;
    const rh = H / rows;
    for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 5, 0, 10, H);
    for (let j = 0; j <= rows; j++) g.fillRect(0, j * rh - 5, W, 10);
    // Outer thicker cedar frame
    g.fillRect(0, 0, W, 22);
    g.fillRect(0, H - 28, W, 28);
    g.fillRect(0, 0, 20, H);
    g.fillRect(W - 20, 0, 20, H);

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [phase]);
}

function useKakemonoTexture(phase: DayPhase) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    const W = (c.width = 512);
    const H = (c.height = 1024);
    const g = c.getContext("2d")!;

    // Silk brocade border (soft mossy gold / sage)
    g.fillStyle = "#8a967e";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#dfd5bd";
    g.fillRect(36, 90, W - 72, H - 180);

    // Cream sumi-e paper center
    const paper = g.createLinearGradient(0, 110, 0, H - 110);
    paper.addColorStop(0, "#faf3e3");
    paper.addColorStop(1, "#efe2c4");
    g.fillStyle = paper;
    g.fillRect(54, 120, W - 108, H - 240);

    // Painterly rising blush sun / full moon
    g.fillStyle = phase === "night" ? "#ffd98a" : "#e88878";
    g.beginPath();
    g.arc(W * 0.5, H * 0.38, 108, 0, Math.PI * 2);
    g.fill();

    // Soft ink mountain brush strokes
    g.fillStyle = "rgba(62, 68, 84, 0.72)";
    g.beginPath();
    g.moveTo(54, H * 0.76);
    g.quadraticCurveTo(W * 0.32, H * 0.44, W * 0.52, H * 0.62);
    g.quadraticCurveTo(W * 0.72, H * 0.48, W - 54, H * 0.76);
    g.lineTo(W - 54, H * 0.8);
    g.lineTo(54, H * 0.8);
    g.closePath();
    g.fill();

    // Cute tiny sumi-e pine/cloud swirl
    g.fillStyle = "#faf3e3";
    g.beginPath();
    g.ellipse(W * 0.36, H * 0.69, 64, 18, -0.08, 0, Math.PI * 2);
    g.ellipse(W * 0.68, H * 0.73, 52, 14, 0.06, 0, Math.PI * 2);
    g.fill();

    // Cute vermilion hanko stamp (tiny paw/star seal)
    g.fillStyle = "#d9504a";
    g.fillRect(W - 142, H - 230, 56, 56);
    g.fillStyle = "#faf3e3";
    g.beginPath();
    g.arc(W - 114, H - 196, 10, 0, Math.PI * 2);
    g.arc(W - 126, H - 212, 5, 0, Math.PI * 2);
    g.arc(W - 114, H - 216, 5, 0, Math.PI * 2);
    g.arc(W - 102, H - 212, 5, 0, Math.PI * 2);
    g.fill();

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, [phase]);
}

function usePlasterTexture(phase: DayPhase) {
  return useMemo(() => {
    const p = PALETTE[phase];
    const rng = createRng(404);
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d")!;

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, p.plasterTop);
    grad.addColorStop(1, p.plasterBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    // Painterly juraku earthen plaster brush dabs
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rng.next() > 0.48 ? "rgba(255,248,232,0.12)" : "rgba(120,86,58,0.06)";
      g.beginPath();
      g.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(18, 48), rng.range(10, 26), rng.range(-0.3, 0.3), 0, Math.PI * 2);
      g.fill();
    }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, [phase]);
}

/** Swaying warm glowing chōchin paper lantern. */
function ChochinLantern({
  position,
  phase,
  swayOffset = 0,
}: {
  position: [number, number, number];
  phase: DayPhase;
  swayOffset?: number;
}) {
  const ref = useRef<Group>(null);
  const p = PALETTE[phase];
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + swayOffset) * 0.045;
  });

  return (
    <group ref={ref} position={position}>
      {/* Hanging cord */}
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.1, 8]} />
        <meshStandardMaterial color="#3b261b" roughness={0.9} />
      </mesh>
      {/* Top cedar cap */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.06, 18]} />
        <meshStandardMaterial color="#4e3121" roughness={0.8} />
      </mesh>
      {/* Soft coral-cream glowing paper body */}
      <mesh scale={[0.28, 0.34, 0.28]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshBasicMaterial color={p.lanternGlow} toneMapped={false} />
      </mesh>
      {/* Subtle vermilion belly stripe */}
      <mesh scale={[0.288, 0.1, 0.288]} position={[0, -0.02, 0]}>
        <sphereGeometry args={[1, 24, 10]} />
        <meshBasicMaterial color="#e88a78" transparent opacity={0.45} toneMapped={false} />
      </mesh>
      {/* Soft warm halo */}
      <mesh scale={[0.56, 0.62, 0.56]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial
          color={p.lanternLight}
          transparent
          opacity={phase === "night" ? 0.2 : phase === "dusk" ? 0.14 : 0.09}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* Bottom cedar cap & tiny silk tassel */}
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[0.15, 0.13, 0.055, 18]} />
        <meshStandardMaterial color="#4e3121" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.44, 0]}>
        <coneGeometry args={[0.045, 0.24, 10]} />
        <meshStandardMaterial color="#d4554d" roughness={0.85} />
      </mesh>
      <pointLight
        color={p.lanternLight}
        intensity={p.lanternIntensity}
        distance={7.5}
        decay={2}
      />
    </group>
  );
}

/** Gently drifting sakura petals floating through the dojo light shafts. */
function SakuraPetals() {
  const ref = useRef<InstancedMesh>(null);
  const count = 24;
  const seeds = useMemo(() => {
    const rng = createRng(909);
    return Array.from({ length: count }, () => ({
      x: rng.range(-4.8, 4.8),
      y: rng.range(0.4, 4.4),
      z: rng.range(-3.2, 2.2),
      speed: rng.range(0.18, 0.42),
      drift: rng.range(0.4, 1.1),
      phase: rng.range(0, Math.PI * 2),
      scale: rng.range(0.045, 0.08),
    }));
  }, []);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      const y = ((s.y - t * s.speed) % 4.2 + 4.2) % 4.2 + 0.18;
      dummy.position.set(
        s.x + Math.sin(t * s.drift + s.phase) * 0.35,
        y,
        s.z + Math.cos(t * 0.5 + s.phase) * 0.18,
      );
      dummy.rotation.set(t * 0.7 + s.phase, t * 0.9, s.phase);
      dummy.scale.set(s.scale, s.scale * 0.68, s.scale);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <circleGeometry args={[1, 8]} />
      <meshBasicMaterial color="#ffc4d6" transparent opacity={0.78} side={DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

/** Cute wooden bokken training rack tucked softly in the left corner. */
function PracticeRack({ beam }: { beam: string }) {
  return (
    <group position={[-3.9, 0, -2.95]} rotation={[0, 0.38, 0]}>
      {/* Base */}
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[1.1, 0.12, 0.36]} />
        <meshStandardMaterial color={beam} roughness={0.82} />
      </mesh>
      {/* Uprights */}
      {[-0.36, 0.36].map((x) => (
        <mesh key={x} position={[x, 0.48, 0]}>
          <boxGeometry args={[0.1, 0.76, 0.16]} />
          <meshStandardMaterial color={beam} roughness={0.8} />
        </mesh>
      ))}
      {/* Two cute pastel-wrapped wooden practice staffs */}
      <mesh position={[0, 0.74, 0.04]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.042, 0.042, 1.55, 12]} />
        <meshStandardMaterial color="#e6bf96" roughness={0.75} />
      </mesh>
      <mesh position={[-0.5, 0.74, 0.04]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.048, 0.048, 0.34, 12]} />
        <meshStandardMaterial color="#f2a2b8" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.48, 0.04]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.042, 0.042, 1.4, 12]} />
        <meshStandardMaterial color="#d4b18e" roughness={0.76} />
      </mesh>
      <mesh position={[-0.42, 0.48, 0.04]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.048, 0.048, 0.32, 12]} />
        <meshStandardMaterial color="#8ebec8" roughness={0.88} />
      </mesh>
    </group>
  );
}

/** Cute sakura branch vase on the low tokonoma alcove dais. */
function SakuraVase() {
  const blossomSpots: [number, number, number][] = [
    [0.06, 0.86, 0.03],
    [0.2, 0.98, 0.06],
    [0.28, 0.88, -0.02],
    [-0.12, 0.92, 0.05],
    [-0.22, 1.04, 0],
    [0.08, 1.1, -0.04],
  ];
  return (
    <group position={[1.15, 0.24, -3.4]}>
      {/* Round celadon ceramic vase */}
      <mesh position={[0, 0.22, 0]} scale={[1, 1.25, 1]}>
        <sphereGeometry args={[0.2, 20, 16]} />
        <meshStandardMaterial color="#b7d8cb" roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.08, 0.11, 0.16, 16]} />
        <meshStandardMaterial color="#a9cebf" roughness={0.35} />
      </mesh>
      {/* Delicate twigs */}
      <mesh position={[0.08, 0.72, 0]} rotation={[0, 0, -0.28]}>
        <cylinderGeometry args={[0.015, 0.024, 0.56, 8]} />
        <meshStandardMaterial color="#5c3e2c" roughness={0.9} />
      </mesh>
      <mesh position={[-0.08, 0.76, 0]} rotation={[0, 0, 0.34]}>
        <cylinderGeometry args={[0.014, 0.022, 0.62, 8]} />
        <meshStandardMaterial color="#5c3e2c" roughness={0.9} />
      </mesh>
      {/* Soft pink sakura puff blossoms */}
      {blossomSpots.map(([bx, by, bz], i) => (
        <mesh key={i} position={[bx, by, bz]}>
          <sphereGeometry args={[0.085 + (i % 2) * 0.025, 12, 10]} />
          <meshBasicMaterial color={i % 2 === 0 ? "#ffc4d6" : "#ffe1ea"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Cute plush round zabuton cushion marking a Fini's cozy home spot. */
export function Zabuton({
  position,
  color,
}: {
  position: [number, number];
  color: string;
}) {
  return (
    <group position={[position[0], 0.008, position[1]]}>
      <mesh scale={[0.68, 0.085, 0.62]}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
      {/* Center stitched button */}
      <mesh position={[0, 0.072, 0]}>
        <sphereGeometry args={[0.05, 12, 8]} />
        <meshStandardMaterial color="#fff8e8" roughness={0.85} />
      </mesh>
    </group>
  );
}

export function JapaneseDojoRoom({ phase }: { phase: DayPhase }) {
  const p = PALETTE[phase];
  const floorTex = useHinokiFloorTexture(phase);
  const tatamiTex = useTatamiTexture();
  const shojiTex = useShojiTexture(phase);
  const scrollTex = useKakemonoTexture(phase);
  const plasterTex = usePlasterTexture(phase);

  return (
    <group>
      <color attach="background" args={[p.bg]} />
      <fog attach="fog" args={[p.fog, 11, 24]} />

      {/* Polished hinoki cedar outer floorboards */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.028, 0]} receiveShadow>
        <planeGeometry args={[22, 16]} />
        <meshStandardMaterial map={floorTex} roughness={0.78} metalness={0.04} />
      </mesh>

      {/* Elevated central woven tatami training deck with dark cloth heri border */}
      <mesh position={[0, -0.012, 0.05]}>
        <boxGeometry args={[7.4, 0.036, 4.35]} />
        <meshStandardMaterial color="#3c4654" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.05]}>
        <planeGeometry args={[7.05, 4.02]} />
        <meshStandardMaterial map={tatamiTex} roughness={0.92} />
      </mesh>
      {/* Subtle tatami panel dividers */}
      {[-1.78, 1.78].map((x) => (
        <mesh key={x} position={[x, 0.01, 0.05]}>
          <boxGeometry args={[0.075, 0.004, 4.02]} />
          <meshStandardMaterial color="#3c4654" roughness={0.95} />
        </mesh>
      ))}

      {/* Back juraku plaster wall */}
      <mesh position={[0, 3.1, -4.18]}>
        <planeGeometry args={[22, 6.8]} />
        <meshStandardMaterial map={plasterTex} roughness={0.96} />
      </mesh>

      {/* Angled left & right dojo walls */}
      <mesh position={[-7.6, 3.1, -0.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[14, 6.8]} />
        <meshStandardMaterial map={plasterTex} roughness={0.96} />
      </mesh>
      <mesh position={[7.6, 3.1, -0.2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[14, 6.8]} />
        <meshStandardMaterial map={plasterTex} roughness={0.96} />
      </mesh>

      {/* Dark cedar baseboard & horizontal nageshi tie-beams */}
      <mesh position={[0, 0.14, -4.08]}>
        <boxGeometry args={[22, 0.28, 0.18]} />
        <meshStandardMaterial color={p.beam} roughness={0.82} />
      </mesh>
      <mesh position={[0, 3.88, -4.06]}>
        <boxGeometry args={[22, 0.2, 0.22]} />
        <meshStandardMaterial color={p.beam} roughness={0.8} />
      </mesh>
      <mesh position={[0, 5.15, -3.95]}>
        <boxGeometry args={[22, 0.34, 0.34]} />
        <meshStandardMaterial color={p.beam} roughness={0.84} />
      </mesh>

      {/* Vertical cedar hashira pillars framing the tokonoma & shoji walls */}
      {[-5.4, -2.05, 2.05, 5.4].map((x) => (
        <mesh key={x} position={[x, 2.8, -4.02]}>
          <boxGeometry args={[0.24, 6.0, 0.24]} />
          <meshStandardMaterial color={p.beam} roughness={0.8} />
        </mesh>
      ))}

      {/* Backlit shoji lattice screens flanking the center alcove */}
      {[-3.72, 3.72].map((x) => (
        <mesh key={x} position={[x, 2.05, -4.08]}>
          <planeGeometry args={[3.12, 3.56]} />
          <meshBasicMaterial map={shojiTex} toneMapped={false} />
        </mesh>
      ))}

      {/* Soft diagonal light shafts from both shoji windows */}
      {[-3.3, 3.3].map((x) => (
        <mesh key={x} position={[x, 1.35, -1.9]} rotation={[0.62, x < 0 ? 0.14 : -0.14, 0]}>
          <planeGeometry args={[2.3, 4.4]} />
          <meshBasicMaterial
            color={p.shaftColor}
            transparent
            opacity={p.shaftOpacity}
            blending={AdditiveBlending}
            depthWrite={false}
            side={DoubleSide}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Center tokonoma alcove dais */}
      <mesh position={[0, 0.12, -3.55]}>
        <boxGeometry args={[3.86, 0.24, 1.1]} />
        <meshStandardMaterial color="#5c3b28" roughness={0.74} />
      </mesh>

      {/* Hanging sumi-e kakemono scroll */}
      <group position={[0, 2.38, -4.02]}>
        <mesh>
          <planeGeometry args={[1.38, 2.55]} />
          <meshBasicMaterial map={scrollTex} />
        </mesh>
        {/* Top & bottom wooden scroll dowels */}
        <mesh position={[0, 1.29, 0.03]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.56, 12]} />
          <meshStandardMaterial color="#42291c" roughness={0.75} />
        </mesh>
        <mesh position={[0, -1.29, 0.03]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 1.6, 12]} />
          <meshStandardMaterial color="#42291c" roughness={0.75} />
        </mesh>
      </group>

      {/* Warm swaying chōchin paper lanterns */}
      <ChochinLantern position={[-2.45, 2.58, -2.55]} phase={phase} swayOffset={0.2} />
      <ChochinLantern position={[2.45, 2.58, -2.55]} phase={phase} swayOffset={1.9} />

      {/* Storytelling dojo props */}
      <PrizeShelf />
      <PracticeRack beam={p.beam} />
      <SakuraVase />
      <SakuraPetals />
    </group>
  );
}
