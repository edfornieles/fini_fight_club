/**
 * Cozy old-cottage Fini training room — warm honey-oak floorboards, cream
 * plaster walls with wainscoting & timber beams, a sunlit paned window with
 * diagonal light shafts, a woven central rug (clickable to walk), and real
 * props tucked softly around the edges.
 */
import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  AdditiveBlending,
  DoubleSide,
} from "three";

const PROP_CUSHION = "/props/cushion.glb";
const PROP_FLOWER = "/props/flower.glb";
const PROP_MUSHROOM = "/props/mushroom.glb";

useGLTF.preload(PROP_CUSHION);
useGLTF.preload(PROP_FLOWER);
useGLTF.preload(PROP_MUSHROOM);

/** Procedural painterly honey-oak floorboard texture (zero external image files). */
function useWoodFloorTexture() {
  return useMemo(() => {
    const w = 512;
    const h = 512;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#c99a6b";
      ctx.fillRect(0, 0, w, h);

      const rows = 8;
      const plankH = h / rows;
      const shades = ["#cfa173", "#c49464", "#d4a97d", "#bf8d5d", "#cba074"];

      for (let r = 0; r < rows; r++) {
        const y = r * plankH;
        const offset = (r % 2) * 140 + (r * 37) % 80;
        for (let c = -1; c < 3; c++) {
          const x = c * 256 + offset;
          ctx.fillStyle = shades[(r + c + 5) % shades.length];
          ctx.fillRect(x, y, 254, plankH - 2);

          // Soft hand-painted wood grain streaks
          ctx.strokeStyle = "rgba(138, 92, 52, 0.16)";
          ctx.lineWidth = 2;
          for (let g = 0; g < 4; g++) {
            const gy = y + 10 + g * 13 + ((r + g) % 3);
            ctx.beginPath();
            ctx.moveTo(x, gy);
            ctx.bezierCurveTo(x + 80, gy + (g % 2 ? 3 : -3), x + 170, gy - 2, x + 254, gy);
            ctx.stroke();
          }
        }
        // Soft plank seam
        ctx.fillStyle = "rgba(122, 82, 46, 0.34)";
        ctx.fillRect(0, y + plankH - 2, w, 2);
      }
    }
    const tex = new CanvasTexture(canvas);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(3.2, 2.6);
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

/** Subtle vertical cream plaster wall texture with gentle warmth variation. */
function usePlasterTexture() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, "#f5ead6");
      grad.addColorStop(0.55, "#f0e1c6");
      grad.addColorStop(1, "#e5cfa9");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Soft sponge dabs for subtle storybook plaster texture
      for (let i = 0; i < 90; i++) {
        const x = (i * 73) % 256;
        const y = (i * 137) % 256;
        const r = 12 + (i % 16);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,250,240,0.16)" : "rgba(196,166,124,0.08)";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

function PropModel({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1,
}: {
  url: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  const gltf = useGLTF(url);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return <primitive object={scene} position={position} rotation={rotation} scale={scale} />;
}

export function CottageRoom() {
  const floorTex = useWoodFloorTexture();
  const plasterTex = usePlasterTexture();

  return (
    <group>
      {/* Warm cream interior background & gentle storybook fog */}
      <color attach="background" args={["#efe2cb"]} />
      <fog attach="fog" args={["#efe2cb", 11.5, 24]} />

      {/* Honey-oak wooden floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[20, 14]} />
        <meshStandardMaterial map={floorTex} roughness={0.86} metalness={0.02} />
      </mesh>

      {/* Cream plaster back wall */}
      <mesh position={[0, 2.9, -4.1]}>
        <planeGeometry args={[20, 6.2]} />
        <meshStandardMaterial map={plasterTex} roughness={0.95} metalness={0} />
      </mesh>

      {/* Left & right angled cottage walls for cozy enclosure */}
      <mesh position={[-7.8, 2.9, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[12, 6.2]} />
        <meshStandardMaterial map={plasterTex} roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[7.8, 2.9, -0.4]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[12, 6.2]} />
        <meshStandardMaterial map={plasterTex} roughness={0.95} metalness={0} />
      </mesh>

      {/* Warm wooden wainscoting & baseboard across back wall */}
      <mesh position={[0, 0.54, -4.04]}>
        <boxGeometry args={[20, 1.08, 0.08]} />
        <meshStandardMaterial color="#a67950" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.1, -3.99]}>
        <boxGeometry args={[20, 0.09, 0.14]} />
        <meshStandardMaterial color="#835b38" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.08, -3.98]}>
        <boxGeometry args={[20, 0.16, 0.16]} />
        <meshStandardMaterial color="#765031" roughness={0.8} />
      </mesh>

      {/* Timber framing posts & ceiling beam (old cottage character) */}
      {[-5.2, -2.6, 2.6, 5.2].map((x) => (
        <mesh key={x} position={[x, 2.9, -3.96]}>
          <boxGeometry args={[0.2, 6.0, 0.18]} />
          <meshStandardMaterial color="#7f5737" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 4.95, -3.92]}>
        <boxGeometry args={[20, 0.28, 0.28]} />
        <meshStandardMaterial color="#734d30" roughness={0.82} />
      </mesh>

      {/* Sunlit paned cottage window looking out onto pastel sky + soft hill */}
      <group position={[0, 2.65, -3.97]}>
        {/* Outer sky backing */}
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[2.9, 2.15]} />
          <meshBasicMaterial color="#cdeeff" toneMapped={false} />
        </mesh>
        {/* Distant soft sunlit green hill through the window */}
        <mesh position={[0, -0.78, -0.01]} scale={[2.2, 0.85, 1]}>
          <circleGeometry args={[1, 32]} />
          <meshBasicMaterial color="#9ad686" toneMapped={false} />
        </mesh>
        {/* Warm glow tint */}
        <mesh position={[0, 0.25, 0]}>
          <planeGeometry args={[2.9, 1.4]} />
          <meshBasicMaterial color="#fff8e1" transparent opacity={0.34} toneMapped={false} />
        </mesh>

        {/* Window wooden frame */}
        <mesh position={[0, 1.11, 0.06]}>
          <boxGeometry args={[3.16, 0.14, 0.16]} />
          <meshStandardMaterial color="#7b5333" roughness={0.78} />
        </mesh>
        <mesh position={[0, -1.11, 0.12]}>
          {/* Deeper cottage windowsill */}
          <boxGeometry args={[3.28, 0.14, 0.34]} />
          <meshStandardMaterial color="#8d623e" roughness={0.74} />
        </mesh>
        <mesh position={[-1.51, 0, 0.06]}>
          <boxGeometry args={[0.14, 2.28, 0.16]} />
          <meshStandardMaterial color="#7b5333" roughness={0.78} />
        </mesh>
        <mesh position={[1.51, 0, 0.06]}>
          <boxGeometry args={[0.14, 2.28, 0.16]} />
          <meshStandardMaterial color="#7b5333" roughness={0.78} />
        </mesh>
        {/* Mullions */}
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.08, 2.15, 0.08]} />
          <meshStandardMaterial color="#8a5f3c" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.08, 0.04]}>
          <boxGeometry args={[2.9, 0.08, 0.08]} />
          <meshStandardMaterial color="#8a5f3c" roughness={0.76} />
        </mesh>
      </group>

      {/* Soft diagonal sunlit shaft streaming from the window */}
      <mesh position={[0, 1.35, -1.9]} rotation={[0.62, 0, 0]}>
        <planeGeometry args={[2.75, 4.4]} />
        <meshBasicMaterial
          color="#fff4d1"
          transparent
          opacity={0.14}
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Warm sunlit patch projected gently on the oak floorboards */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.008, -1.1]} scale={[1.95, 1.25, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial
          color="#fff5d4"
          transparent
          opacity={0.28}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Cozy corner training props (real GLBs tucked out of the walk path) */}
      <Suspense fallback={null}>
        <PropModel url={PROP_CUSHION} position={[-3.35, 0, -2.55]} rotation={[0, 0.45, 0]} scale={0.72} />
        <PropModel url={PROP_MUSHROOM} position={[3.35, 0, -2.75]} rotation={[0, -0.5, 0]} scale={0.78} />
        <PropModel url={PROP_FLOWER} position={[0.92, 1.56, -3.82]} rotation={[0, -0.25, 0]} scale={0.62} />
        <PropModel url={PROP_FLOWER} position={[-3.95, 0, -1.5]} rotation={[0, 0.6, 0]} scale={0.66} />
      </Suspense>
    </group>
  );
}
