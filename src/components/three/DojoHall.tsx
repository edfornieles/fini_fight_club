/**
 * The team's own training hall: a tiny old Japanese dojo, painted in code like
 * the meadow. Paper walls glow with the sun outside (the garden is only a
 * shadow for now), lanterns sway, and blossom drifts through the light.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, Object3D, RepeatWrapping, SRGBColorSpace } from "three";
import { createRng } from "../../game/rng";

const WOOD = "#6b4430", DARK = "#4a2e22";

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** Tatami: woven rush mats with dark cloth edges, in the classic staggered layout. */
export const paintTatami = () => canvasTex(512, 512, (g) => {
  const rng = createRng(3);
  const mat = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = "#cdbf7c"; g.fillRect(x, y, w, h);
    const across = w > h;
    for (let i = 0; i < (across ? h : w); i += 3) {
      g.fillStyle = `rgba(${i % 6 ? "120,110,50" : "255,250,200"},${rng.range(0.06, 0.16)})`;
      across ? g.fillRect(x, y + i, w, 1.5) : g.fillRect(x + i, y, 1.5, h);
    }
    g.fillStyle = "#3d4a3a";
    across ? (g.fillRect(x, y, w, 7), g.fillRect(x, y + h - 7, w, 7)) : (g.fillRect(x, y, 7, h), g.fillRect(x + w - 7, y, 7, h));
    g.strokeStyle = "rgba(70,55,20,0.35)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  };
  mat(0, 0, 256, 128); mat(256, 0, 128, 256); mat(384, 0, 128, 256); mat(0, 128, 256, 128);
  mat(0, 256, 128, 256); mat(128, 256, 128, 256); mat(256, 256, 256, 128); mat(256, 384, 256, 128);
}, [4.5, 3.2]);

/** Shoji: paper lit from behind by the afternoon sun, with a bamboo garden's shadow. */
export const paintShoji = () => canvasTex(512, 1024, (g) => {
  const sun = g.createRadialGradient(330, 300, 40, 300, 420, 900);
  sun.addColorStop(0, "#fffbe8"); sun.addColorStop(0.5, "#ffefc6"); sun.addColorStop(1, "#f2cf98");
  g.fillStyle = sun; g.fillRect(0, 0, 512, 1024);
  const rng = createRng(11);
  g.fillStyle = "rgba(120,140,90,0.22)";
  for (let s = 0; s < 3; s++) {
    const x = 60 + s * 170 + rng.range(-20, 20);
    g.fillRect(x, 0, 9, 1024);
    for (let y = 60; y < 1024; y += rng.range(120, 170)) {
      g.fillRect(x - 3, y, 15, 5);
      for (let k = 0; k < 4; k++) {
        g.save(); g.translate(x + 5, y + 4); g.rotate(rng.range(-2.6, -0.5) * (k % 2 ? -1 : 1));
        g.beginPath(); g.ellipse(46, 0, 48, 9, 0, 0, 7); g.fill(); g.restore();
      }
    }
  }
  g.strokeStyle = "#7a5238"; g.lineWidth = 7;
  for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
});

/** A hanging scroll: an ink brush circle with a little Fini face inside. */
export const paintScroll = () => canvasTex(256, 640, (g) => {
  g.fillStyle = "#8f3b2e"; g.fillRect(0, 0, 256, 640);
  g.fillStyle = "#fbf3e0"; g.fillRect(22, 40, 212, 540);
  g.strokeStyle = "#2b2420"; g.lineCap = "round";
  for (let i = 0; i < 40; i++) {
    g.lineWidth = 20 - i * 0.35; g.globalAlpha = 0.9;
    const a = 0.9 + i * 0.14;
    g.beginPath(); g.arc(128, 250, 78, a, a + 0.18); g.stroke();
  }
  g.globalAlpha = 1; g.fillStyle = "#2b2420";
  g.beginPath(); g.arc(108, 245, 8, 0, 7); g.arc(148, 245, 8, 0, 7); g.fill();
  g.lineWidth = 5; g.beginPath(); g.arc(128, 262, 14, 0.3, Math.PI - 0.3); g.stroke();
  g.fillStyle = "#c8372d"; g.fillRect(170, 440, 34, 34);
  g.fillStyle = "#2b2420"; g.font = "bold 38px serif"; g.textAlign = "center";
  ["友", "力"].forEach((ch, i) => g.fillText(ch, 128, 410 + i * 52));
});

function Lantern({ x, y, z, phase }: { x: number; y: number; z: number; phase: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => { ref.current!.rotation.z = Math.sin(clock.elapsedTime * 0.9 + phase) * 0.06; });
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh position-y={0.5}><cylinderGeometry args={[0.008, 0.008, 1]} /><meshBasicMaterial color={DARK} /></mesh>
      <mesh scale={[1, 1.25, 1]}><sphereGeometry args={[0.3, 24, 16]} /><meshBasicMaterial color="#ffb44a" toneMapped={false} /></mesh>
      <mesh scale={[1.6, 1.9, 1.6]}><sphereGeometry args={[0.3, 16, 12]} /><meshBasicMaterial color="#ffb44a" transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      {[0.36, -0.36].map((k) => (
        <mesh key={k} position-y={k}><cylinderGeometry args={[0.14, 0.14, 0.06, 16]} /><meshBasicMaterial color={DARK} /></mesh>
      ))}
      <pointLight color="#ffb35c" intensity={2.2} distance={4.5} decay={2} />
    </group>
  );
}

/** Blossom drifting slowly down through the light. */
export function Petals({ count = 70 }) {
  const ref = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => { const r = createRng(9); return Array.from({ length: count }, () => [r.range(-6, 6), r.range(0, 5), r.range(-3, 3), r.range(0.15, 0.4), r.range(0, 6)]); }, [count]);
  const o = useMemo(() => new Object3D(), []);
  useLayoutEffect(() => { const c = new Color(); for (let i = 0; i < count; i++) ref.current!.setColorAt(i, c.set(i % 3 ? "#ffc2d6" : "#fff0f5")); }, [count]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = ref.current!;
    seeds.forEach(([x, y, z, v, p], i) => {
      const h = 5 - ((y + t * v) % 5);
      o.position.set(x + Math.sin(t * 0.6 + p) * 0.5, h, z + Math.cos(t * 0.4 + p) * 0.3);
      o.rotation.set(t + p, t * 0.7 + p, p);
      o.scale.set(0.05, 0.035, 1);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={() => null} frustumCulled={false}>
      <circleGeometry args={[1, 6]} />
      <meshBasicMaterial side={DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

function Bonsai({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position-y={0.09}><boxGeometry args={[0.5, 0.18, 0.3]} /><meshStandardMaterial color="#3e5a6b" /></mesh>
      <mesh position={[0.03, 0.34, 0]} rotation-z={-0.35}><cylinderGeometry args={[0.03, 0.06, 0.45]} /><meshStandardMaterial color="#5a3b2a" /></mesh>
      {[[-0.12, 0.62, 0, 0.2], [0.2, 0.55, 0.02, 0.16], [0.05, 0.75, -0.03, 0.15]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1, 0.6, 1]}><sphereGeometry args={[r, 16, 12]} /><meshStandardMaterial color={i === 2 ? "#ffb7cf" : "#6f9e4f"} /></mesh>
      ))}
    </group>
  );
}

function Rack({ position, rotationY }: { position: [number, number, number]; rotationY: number }) {
  return (
    <group position={position} rotation-y={rotationY}>
      {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.75, 0]}><boxGeometry args={[0.08, 1.5, 0.12]} /><meshStandardMaterial color={WOOD} /></mesh>)}
      {[0.6, 1.0, 1.4].map((y, i) => (
        <group key={y}>
          <mesh position-y={y}><boxGeometry args={[1.2, 0.05, 0.16]} /><meshStandardMaterial color={WOOD} /></mesh>
          {/* Wooden practice swords, cute and round-ended. */}
          <mesh position={[0, y + 0.06, 0.02]} rotation-z={Math.PI / 2 + (i - 1) * 0.04}><capsuleGeometry args={[0.025, 1.05, 4, 8]} /><meshStandardMaterial color={i === 1 ? "#b98a5a" : "#d6ab78"} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Taiko({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation-y={-0.5}>
      <mesh position-y={0.38}><boxGeometry args={[0.7, 0.08, 0.5]} /><meshStandardMaterial color={DARK} /></mesh>
      <mesh position-y={0.8} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.42, 0.42, 0.55, 28]} /><meshStandardMaterial color="#b8412f" /></mesh>
      {[0.28, -0.28].map((z) => <mesh key={z} position={[0, 0.8, z]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.43, 0.43, 0.03, 28]} /><meshStandardMaterial color="#f4e6c6" /></mesh>)}
      <mesh position={[0, 0.8, 0.3]}><circleGeometry args={[0.16, 3]} /><meshBasicMaterial color="#2b2420" /></mesh>
    </group>
  );
}

/** Soft-edged beam: bright in the middle, fading out at the sides and the floor. */
const paintBeam = () => canvasTex(64, 256, (g) => {
  for (let x = 0; x < 64; x++) {
    const across = Math.sin((x / 63) * Math.PI) ** 2;
    const down = g.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, `rgba(255,240,200,${across})`);
    down.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = down; g.fillRect(x, 0, 1, 256);
  }
});

function Shafts() {
  const beam = useMemo(paintBeam, []);
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => ref.current!.children.forEach((c, i) => {
    ((c as any).material.opacity = 0.3 + Math.sin(clock.elapsedTime * 0.5 + i) * 0.08);
  }));
  return (
    <group ref={ref}>
      {[-2.6, -0.4, 2.2].map((x, i) => (
        <mesh key={x} position={[x + 0.8, 2.2, -1.2]} rotation={[-0.75, 0, 0.32]}>
          <planeGeometry args={[1.1 + i * 0.2, 6]} />
          <meshBasicMaterial map={beam} transparent opacity={0.3} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function DojoHall() {
  const tatami = useMemo(paintTatami, []);
  const shoji = useMemo(paintShoji, []);
  const scroll = useMemo(paintScroll, []);
  useEffect(() => () => [tatami, shoji, scroll].forEach((t) => t.dispose()), [tatami, shoji, scroll]);
  const posts = [-6, -3.4, 3.4, 6];
  return (
    <group>
      <color attach="background" args={["#3b261c"]} />
      <fog attach="fog" args={["#5c3a28", 12, 26]} />

      <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow>
        <planeGeometry args={[16, 11]} />
        <meshStandardMaterial map={tatami} roughness={0.95} />
      </mesh>

      {/* Back wall: glowing paper doors either side of the alcove. */}
      {[-4.7, 4.7].map((x) => (
        <mesh key={x} position={[x, 2.1, -3.6]}>
          <planeGeometry args={[2.6, 4.2]} />
          <meshBasicMaterial map={shoji} toneMapped={false} />
        </mesh>
      ))}
      {[-1.7, 1.7].map((x) => (
        <mesh key={x} position={[x, 2.1, -3.62]}>
          <planeGeometry args={[1.4, 4.2]} />
          <meshBasicMaterial map={shoji} toneMapped={false} />
        </mesh>
      ))}
      {/* Tokonoma alcove with the team's scroll and a little blossom bonsai. */}
      <mesh position={[0, 2.1, -3.9]}><planeGeometry args={[2, 4.2]} /><meshStandardMaterial color="#c9a77c" /></mesh>
      <mesh position={[0, 0.12, -3.6]}><boxGeometry args={[2, 0.24, 0.7]} /><meshStandardMaterial color={WOOD} /></mesh>
      <mesh position={[0, 2.35, -3.86]}><planeGeometry args={[0.85, 2.1]} /><meshStandardMaterial map={scroll} /></mesh>
      <Bonsai position={[0.55, 0.24, -3.55]} />

      {/* Side walls of paper and wood. */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 7, 2.1, 0]} rotation-y={-k * Math.PI / 2}>
          <mesh><planeGeometry args={[8, 4.2]} /><meshBasicMaterial map={shoji} color="#f3dcb4" toneMapped={false} /></mesh>
        </group>
      ))}

      {posts.map((x) => (
        <mesh key={x} position={[x, 2.2, -3.45]}><boxGeometry args={[0.24, 4.6, 0.24]} /><meshStandardMaterial color={DARK} /></mesh>
      ))}
      <mesh position={[0, 4.25, -3.4]}><boxGeometry args={[16, 0.3, 0.3]} /><meshStandardMaterial color={DARK} /></mesh>
      <mesh position={[0, 0.07, -3.4]}><boxGeometry args={[16, 0.14, 0.3]} /><meshStandardMaterial color={DARK} /></mesh>
      {/* Little banner flags across the top beam. */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[-5 + i, 3.95, -3.2]} rotation-z={Math.PI}>
          <circleGeometry args={[0.2, 3]} />
          <meshStandardMaterial color={["#e8735f", "#f6c453", "#8fc6a8", "#f4a3c0"][i % 4]} side={DoubleSide} />
        </mesh>
      ))}

      <Rack position={[-5.4, 0, -1.6]} rotationY={0.7} />
      <Taiko position={[5.3, 0, -1.7]} />
      {[[-4.3, 0.6], [4.5, 0.9]].map(([x, z]) => (
        <mesh key={x} position={[x, 0.06, z]} rotation-y={0.3}><boxGeometry args={[0.7, 0.12, 0.7]} /><meshStandardMaterial color="#c75c5c" /></mesh>
      ))}

      <Lantern x={-2.6} y={2.45} z={-2.7} phase={0} />
      <Lantern x={2.6} y={2.45} z={-2.7} phase={1.7} />
      <Shafts />
      <Petals />
      <pointLight position={[0, 2.5, -2.6]} color="#ffe3b0" intensity={3} distance={8} />
    </group>
  );
}
