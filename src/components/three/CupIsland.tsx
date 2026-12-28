/**
 * Dojo cup worlds: a small floating island per cup, painted the way the battle
 * clearing is (hand-shaded vertex colours, leaf-card tree crowns, soft halos),
 * with a trophy shaped like its world. Everything is made in code.
 */
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { createRng, type RNG } from "../../game/rng";
import { calm } from "./diorama";

/** Stands still for anyone who has asked for less movement. */
const timeOf = (clock: THREE.Clock) => (calm() ? 1 : clock.elapsedTime);

export type IslandTheme = {
  grass: string; rock: string; metal: string; tree: string; glow: string; scifi?: boolean; beach?: boolean;
};
type Kind = "acorn" | "beach" | "scifi";

const SUN = new THREE.Vector3(-0.5, 0.85, 0.55).normalize();

/* ------------------------------------------------------------ painting */

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const halo = () =>
  canvasTex(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(255,255,255,0.9)");
    r.addColorStop(0.35, "rgba(255,255,255,0.35)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

/** A sprig of soft leaves; many cards make one painted crown. */
const leaves = () =>
  canvasTex(256, (g) => {
    const rng = createRng(5);
    for (let i = 0; i < 70; i++) {
      const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.next()) * 92, v = Math.round(rng.range(214, 255));
      g.save();
      g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      g.rotate(a + rng.range(-0.8, 0.8));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.ellipse(0, 0, 21, 10, 0, 0, 7);
      g.fill();
      g.restore();
    }
  });

/** A palm frond: a spine with soft leaflets either side. */
const frond = () =>
  canvasTex(256, (g) => {
    g.strokeStyle = "#fff";
    g.lineCap = "round";
    for (let i = 0; i < 22; i++) {
      const x = 20 + i * 10, len = 46 * Math.sin((i / 22) * Math.PI) + 8;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x, 128);
      g.quadraticCurveTo(x + 10, 128 - len * 0.6, x + 16, 128 - len);
      g.moveTo(x, 128);
      g.quadraticCurveTo(x + 10, 128 + len * 0.6, x + 16, 128 + len);
      g.stroke();
    }
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(14, 128);
    g.lineTo(242, 128);
    g.stroke();
  });

function noise(x: number, z: number) {
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (z - zi) ** 2 * (3 - 2 * (z - zi));
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}

/* ------------------------------------------------------------- islands */

const PALETTE: Record<Kind, { top: string[]; edge: string; strata: string[]; shadow: string }> = {
  acorn: { top: ["#b8702c", "#e0a040", "#ffdc86"], edge: "#8a4a24", strata: ["#b9875a", "#9a6a45", "#c79a6a", "#7d5738"], shadow: "#5a4a6e" },
  beach: { top: ["#f0d79c", "#f8e7b8", "#fff4d6"], edge: "#e2c387", strata: ["#e0b98a", "#c99a6c", "#f0cda0", "#b98a62"], shadow: "#6a6a9a" },
  scifi: { top: ["#9aa7e6", "#c4c9f5", "#eef0ff"], edge: "#7a82c9", strata: ["#5c5f9e", "#4a4c86", "#6d70b0", "#3d3f73"], shadow: "#2a2550" },
};

/** An organic floating rock: a soft grassy (or sandy, or tiled) top over a tapering, banded underside. */
function useIslandGeometry(kind: Kind) {
  return useMemo(() => {
    const prof: [number, number][] = [
      [0, 0.02], [0.6, 0.03], [1.05, 0.0], [1.2, -0.06], [1.24, -0.16], [1.12, -0.32], [0.98, -0.5],
      [0.78, -0.78], [0.56, -1.05], [0.36, -1.32], [0.18, -1.56], [0.04, -1.72],
    ];
    const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 64);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const seed = kind === "acorn" ? 1 : kind === "beach" ? 7 : 13;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      if (r < 1e-4) continue;
      const wob = 1 + (noise(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2 + y * 2.5) - 0.5) * (y < -0.1 ? 0.34 : 0.12);
      pos.setXYZ(i, x * wob, y + (y < -0.2 ? (noise(a * 3 + seed, y * 4) - 0.5) * 0.12 : 0), z * wob);
    }
    g.computeVertexNormals();
    const p = PALETTE[kind];
    const top = p.top.map((c) => new THREE.Color(c)), strata = p.strata.map((c) => new THREE.Color(c));
    const edge = new THREE.Color(p.edge), shadow = new THREE.Color(p.shadow);
    const n = new THREE.Vector3(), col = new THREE.Color(), cols = new Float32Array(pos.count * 3);
    const norms = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      n.fromBufferAttribute(norms, i);
      const lit = Math.max(0, n.dot(SUN)) * 0.6 + 0.4;
      if (y > -0.09) {
        const k = noise(x * 2.4 + 3, z * 2.4) * 0.7 + noise(x * 6, z * 6) * 0.3;
        col.copy(top[0]).lerp(top[1], Math.min(1, k * 1.5));
        const sunny = Math.max(0, 1 - Math.hypot(x + 0.3, z - 0.1) / 0.9);
        col.lerp(top[2], sunny * 0.55);
        if (y < -0.02) col.lerp(edge, 0.6);
      } else {
        const band = Math.floor((y + noise(Math.atan2(z, x) * 2, y) * 0.18) * -6.5);
        col.copy(strata[((band % 4) + 4) % 4]);
        col.lerp(shadow, Math.min(0.55, (-y / 1.7) * 0.55));
      }
      col.multiplyScalar(0.72 + lit * 0.42);
      cols.set([col.r, col.g, col.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return g;
  }, [kind]);
}

/** Painted tree crowns, built from leaf cards shaded by the sun. */
function Crowns({ spots, shades, tint }: { spots: [number, number, number][]; shades: string[]; tint?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(leaves, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const cards = useMemo(() => {
    const rng: RNG = createRng(31), out: { p: THREE.Vector3; s: number; c: THREE.Color }[] = [];
    const shade = shades.map((c) => new THREE.Color(c));
    for (const [x, z, h] of spots) {
      const r = h * 0.34;
      for (let i = 0; i < 34; i++) {
        const v = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.8, 1), rng.range(-0.4, 1)).normalize();
        const p = v.clone().multiplyScalar(r * rng.range(0.6, 1)).add(new THREE.Vector3(x, h * 0.78, z));
        const lit = v.dot(SUN) * 0.6 + ((p.y - h * 0.5) / h) * 0.6 + rng.range(-0.1, 0.1);
        out.push({ p, s: r * rng.range(0.7, 1.05), c: shade[lit > 0.7 ? 3 : lit > 0.4 ? 2 : lit > 0.1 ? 1 : 0] });
      }
    }
    return out.sort((a, b) => a.p.z - b.p.z);
  }, [spots, shades]);
  useLayoutEffect(() => {
    const m = ref.current!, o = new THREE.Object3D(), rng = createRng(8);
    cards.forEach(({ p, s, c }, i) => {
      o.position.copy(p);
      o.rotation.set(0, 0, rng.range(0, 6.28));
      o.scale.setScalar(s * 1.5);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [cards]);
  return (
    <>
      {spots.map(([x, z, h]) => (
        <mesh key={`${x}${z}`} position={[x, h * 0.32, z]}>
          <cylinderGeometry args={[h * 0.035, h * 0.06, h * 0.64, 7]} />
          <meshBasicMaterial color="#8a6448" toneMapped={false} />
        </mesh>
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, cards.length]} raycast={() => null}>
        <planeGeometry />
        <meshBasicMaterial map={tex} color={tint ?? "#ffffff"} alphaTest={0.5} toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}

/** Soft painted grass tufts and flowers scattered over a grassy top. */
function Meadow() {
  const ref = useRef<THREE.InstancedMesh>(null), fl = useRef<THREE.InstancedMesh>(null);
  const blade = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.02, 0, 0, 0.02, 0, 0, 0.004, 1, 0.03]), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array([0.62, 0.32, 0.1, 0.62, 0.32, 0.1, 0.95, 0.66, 0.24]), 3));
    return g;
  }, []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), rng = createRng(4), m = ref.current!, f = fl.current!, c = new THREE.Color();
    for (let i = 0; i < m.count; i++) {
      const a = rng.range(0, 6.28), r = Math.sqrt(rng.next()) * 1.15;
      o.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      o.rotation.set(rng.range(-0.2, 0.2), rng.range(0, 6.28), rng.range(-0.3, 0.3));
      o.scale.set(0.45, rng.range(0.025, 0.055) * (r > 0.9 ? 1.3 : 1), 0.45);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    for (let i = 0; i < f.count; i++) {
      const a = rng.range(0, 6.28), r = rng.range(0.5, 1.12);
      o.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
      o.rotation.set(-Math.PI / 2, 0, 0);
      o.scale.setScalar(rng.range(0.02, 0.035));
      o.updateMatrix();
      f.setMatrixAt(i, o.matrix);
      f.setColorAt(i, c.set(rng.pick(["#ffffff", "#fff2a8", "#ffc4dc"])));
    }
    m.instanceMatrix.needsUpdate = f.instanceMatrix.needsUpdate = true;
    if (f.instanceColor) f.instanceColor.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={ref} args={[blade, undefined, 520]} raycast={() => null}>
        <meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={fl} args={[undefined, undefined, 40]} raycast={() => null}>
        <circleGeometry args={[1, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function Palm({ x, z, lean, h }: { x: number; z: number; lean: number; h: number }) {
  const tex = useMemo(frond, []);
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.3, h * 0.5, 0), new THREE.Vector3(lean, h, 0)]),
    [lean, h],
  );
  return (
    <group position={[x, 0, z]} rotation={[0, x > 0 ? 0 : Math.PI, 0]}>
      <mesh>
        <tubeGeometry args={[curve, 12, 0.04, 6, false]} />
        <meshBasicMaterial color="#b08458" toneMapped={false} />
      </mesh>
      <group position={[lean, h, 0]}>
        {[0, 1, 2, 3, 4, 5, 6].map((k) => (
          <group key={k} rotation={[0, (k / 7) * Math.PI * 2, 0]}>
            <mesh position={[0.32, -0.08, 0]} rotation={[-Math.PI / 2, 0, -0.35]} scale={[0.7, 0.3, 1]}>
              <planeGeometry />
              <meshBasicMaterial map={tex} color={k % 2 ? "#5fae54" : "#86c766"} alphaTest={0.4} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        ))}
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[Math.cos(k * 2.1) * 0.06, -0.06, Math.sin(k * 2.1) * 0.06]}>
            <sphereGeometry args={[0.045, 10, 8]} />
            <meshBasicMaterial color="#7a5a3a" toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Lagoon() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0.4, 0.035, 0.4]} scale={[0.5, 0.36, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#4fd6e6" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0.4, 0.038, 0.4]} scale={[0.32, 0.22, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#8ff0f0" toneMapped={false} />
      </mesh>
      <mesh position={[0.86, -0.42, 0.86]} rotation={[0, Math.PI / 4, 0]}>
        <planeGeometry args={[0.18, 0.95]} />
        <meshBasicMaterial color="#c9f6ff" transparent opacity={0.8} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** Turquoise shallows hugging the sand, with a lapping line of foam. */
function Surf() {
  const foam = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (foam.current) foam.current.scale.setScalar(1.02 + Math.sin(timeOf(clock) * 1.6) * 0.025);
  });
  return (
    <group position-y={-0.03}>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.12, 1.62, 64]} />
        <meshBasicMaterial color="#3fcde0" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <ringGeometry args={[1.12, 1.3, 64]} />
        <meshBasicMaterial color="#9af3ee" transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={foam} rotation-x={-Math.PI / 2} position-y={0.004}>
        <ringGeometry args={[1.14, 1.19, 64]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Sandcastle() {
  const sand = <meshBasicMaterial color="#f2cf8e" toneMapped={false} />;
  return (
    <group position={[0.62, 0.02, 0.15]} scale={0.9}>
      <mesh position-y={0.06}><boxGeometry args={[0.26, 0.12, 0.2]} />{sand}</mesh>
      {[[-0.13, -0.1], [0.13, -0.1], [-0.13, 0.1], [0.13, 0.1]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.1}><cylinderGeometry args={[0.045, 0.05, 0.2, 10]} />{sand}</mesh>
          <mesh position-y={0.24}><coneGeometry args={[0.055, 0.09, 10]} /><meshBasicMaterial color="#e5b874" toneMapped={false} /></mesh>
        </group>
      ))}
      <mesh position={[0.13, 0.34, -0.1]}><planeGeometry args={[0.08, 0.05]} /><meshBasicMaterial color="#ff5b6b" side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  );
}

/** A tiny futuristic city around the trophy's feet: towers with lit windows, domes, a monorail and sky-cars. */
function City({ glow }: { glow: string }) {
  const towers = useMemo(() => {
    const rng = createRng(21), out: { x: number; z: number; h: number; w: number; round: boolean; c: string }[] = [];
    for (let i = 0; i < 46; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.48, 1.12);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      out.push({ x, z, h: rng.range(0.08, 0.32) * (1.25 - r * 0.45), w: rng.range(0.05, 0.09), round: rng.next() > 0.6, c: rng.pick(["#e9ecff", "#cfd6ff", "#f4e9ff", "#d6f6ff"]) });
    }
    return out;
  }, []);
  const windows = useMemo(
    () =>
      canvasTex(64, (g, sz) => {
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, sz, sz);
        g.fillStyle = "#7fe9ff";
        for (let y = 6; y < sz; y += 12) for (let x = 6; x < sz; x += 14) if ((x * 7 + y * 3) % 5) g.fillRect(x, y, 7, 5);
      }),
    [],
  );
  const rail = useRef<THREE.Group>(null), cars = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = timeOf(clock);
    if (rail.current) rail.current.rotation.y = t * 0.6;
    if (cars.current) cars.current.children.forEach((c, i) => {
      const a = t * (0.8 + i * 0.25) + i * 2;
      c.position.set(Math.cos(a) * (0.7 + i * 0.15), 0.42 + i * 0.12 + Math.sin(t * 2 + i) * 0.03, Math.sin(a) * (0.7 + i * 0.15));
    });
  });
  return (
    <group position-y={0.02}>
      {/* plaza under the trophy */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.005}>
        <circleGeometry args={[0.44, 40]} />
        <meshBasicMaterial color="#f3f0ff" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.008}>
        <ringGeometry args={[0.42, 0.45, 48]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </mesh>
      {towers.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position-y={t.h / 2}>
            {t.round ? <cylinderGeometry args={[t.w * 0.55, t.w * 0.6, t.h, 10]} /> : <boxGeometry args={[t.w, t.h, t.w]} />}
            <meshBasicMaterial map={windows} color={t.c} toneMapped={false} />
          </mesh>
          {t.h > 0.2 && (
            <mesh position-y={t.h + 0.025}>
              <sphereGeometry args={[0.014, 8, 6]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      {[[-0.75, 0.5], [0.85, -0.2], [0.1, 0.95]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0, z]}>
          <sphereGeometry args={[0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color="#bff4ff" transparent opacity={0.75} toneMapped={false} />
        </mesh>
      ))}
      {/* monorail ring on stilts, with a pod running round */}
      <mesh rotation-x={Math.PI / 2} position-y={0.26}>
        <torusGeometry args={[0.82, 0.012, 6, 80]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <mesh key={k} position={[Math.cos(k * 1.047) * 0.82, 0.13, Math.sin(k * 1.047) * 0.82]}>
          <cylinderGeometry args={[0.008, 0.008, 0.26, 4]} />
          <meshBasicMaterial color="#d8dcff" toneMapped={false} />
        </mesh>
      ))}
      <group ref={rail}>
        <mesh position={[0.82, 0.27, 0]} rotation-x={Math.PI / 2}>
          <capsuleGeometry args={[0.025, 0.09, 4, 8]} />
          <meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      </group>
      <group ref={cars}>
        {[0, 1, 2].map((k) => (
          <mesh key={k} scale={[0.03, 0.012, 0.018]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color={k === 1 ? "#ffd36a" : "#ff9be0"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Little rocks drifting under the island, like loose bits of it. */
function Pebbles({ kind }: { kind: Kind }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.children.forEach((c, i) => (c.position.y = -0.9 - i * 0.35 + Math.sin(timeOf(clock) * 1.2 + i) * 0.06));
  });
  const col = PALETTE[kind].strata[1];
  return (
    <group ref={g}>
      {[[-1.1, 0.2, 0.14], [1.15, -0.1, 0.1], [-0.6, 0.6, 0.08]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, 0, z]} scale={s}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color={col} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Island({ kind, theme }: { kind: Kind; theme: IslandTheme }) {
  const geo = useIslandGeometry(kind);
  return (
    <group>
      <mesh geometry={geo}>
        <meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <Pebbles kind={kind} />
      {kind === "acorn" && (
        <>
          <Meadow />
          <Crowns spots={[[-0.82, -0.35, 0.95], [0.78, -0.5, 1.1], [-0.55, 0.7, 0.7], [0.92, 0.35, 0.65]]} shades={["#96412f", "#d0702f", "#f2a93f", "#ffd97a"]} />
          {/* acorns lying in the grass */}
          {[[0.45, 0.75], [-0.35, 0.55], [0.6, -0.1]].map(([x, z], i) => (
            <group key={i} position={[x, 0.06, z]} rotation={[0.3, i, 1.2]} scale={0.06}>
              <mesh scale={[1, 1.3, 1]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#c98a44" toneMapped={false} /></mesh>
              <mesh position-y={0.7}><sphereGeometry args={[1.05, 12, 6, 0, 6.3, 0, 1.6]} /><meshBasicMaterial color="#7a5232" toneMapped={false} /></mesh>
            </group>
          ))}
        </>
      )}
      {kind === "beach" && (
        <>
          <Lagoon />
          <Palm x={-0.8} z={-0.25} lean={0.35} h={0.95} />
          <Palm x={0.85} z={-0.45} lean={0.3} h={0.8} />
          <Palm x={-0.2} z={-0.95} lean={0.25} h={0.7} />
          <Surf />
          <Sandcastle />
          {/* a striped umbrella and towel */}
          <group position={[-0.45, 0, 0.6]} rotation-z={0.15}>
            <mesh position-y={0.25}><cylinderGeometry args={[0.012, 0.012, 0.5, 6]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
              <mesh key={k} position-y={0.5} rotation-y={(k * Math.PI) / 4}>
                <coneGeometry args={[0.32, 0.14, 8, 1, true, 0, Math.PI / 4]} />
                <meshBasicMaterial color={k % 2 ? "#ffffff" : "#ff7a8a"} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
            ))}
          </group>
          <mesh rotation={[-Math.PI / 2, 0, 0.4]} position={[-0.05, 0.03, 0.85]}>
            <planeGeometry args={[0.36, 0.18]} />
            <meshBasicMaterial color="#7fd0ff" toneMapped={false} />
          </mesh>
          {[[0.15, 0.95, "#ff9a7a"], [-0.95, 0.45, "#ffd36a"]].map(([x, z, c], i) => (
            <mesh key={i} position={[x as number, 0.04, z as number]} rotation-x={-Math.PI / 2} scale={0.06}>
              <circleGeometry args={[1, 5]} />
              <meshBasicMaterial color={c as string} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
      {kind === "scifi" && (
        <>
          <City glow={theme.glow} />
        </>
      )}
    </group>
  );
}

/* ------------------------------------------------------------- trophies */

function Spin({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = Math.sin(timeOf(clock) * 0.5) * 0.9;
    ref.current.position.y = 0.1 + Math.sin(timeOf(clock) * 1.4) * 0.025;
  });
  return <group ref={ref}>{children}</group>;
}

/** Curly side handles, as smooth tubes. */
function Handles({ y, x, h = 0.42, mat }: { y: number; x: number; h?: number; mat: ReactNode }) {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, h * 0.45, 0), new THREE.Vector3(0.18, h * 0.5, 0), new THREE.Vector3(0.24, h * 0.15, 0),
        new THREE.Vector3(0.14, -h * 0.2, 0), new THREE.Vector3(0.0, -h * 0.35, 0),
      ]),
    [h],
  );
  return (
    <>
      {[1, -1].map((s) => (
        <group key={s} position={[s * x, y, 0]} scale={[s, 1, 1]}>
          <mesh>
            <tubeGeometry args={[curve, 32, 0.028, 10, false]} />
            {mat}
          </mesh>
          <mesh position={[0.24, h * 0.15, 0]}>
            <sphereGeometry args={[0.04, 12, 10]} />
            {mat}
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Tiered plinth: wooden foot, metal band, and a waisted neck up to the cup. */
function Plinth({ wood, band, neck, bandGlow, shiny }: { wood: string; band: ReactNode; neck: ReactNode; bandGlow?: boolean; shiny?: boolean }) {
  const neckGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [[0.2, 0], [0.18, 0.03], [0.1, 0.07], [0.06, 0.16], [0.05, 0.24], [0.09, 0.3], [0.14, 0.33], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)),
        40,
      ),
    [],
  );
  return (
    <group>
      <mesh position-y={0.07}>
        <cylinderGeometry args={[0.36, 0.4, 0.14, 40]} />
        <meshStandardMaterial color={wood} roughness={shiny ? 0.18 : 0.6} metalness={shiny ? 1 : 0} />
      </mesh>
      <mesh position-y={0.15}>
        <cylinderGeometry args={[0.37, 0.37, 0.035, 40]} />
        {bandGlow ? <meshBasicMaterial color="#7ff3ff" toneMapped={false} /> : band}
      </mesh>
      <mesh position-y={0.2}>
        <cylinderGeometry args={[0.26, 0.31, 0.07, 40]} />
        <meshStandardMaterial color={wood} roughness={shiny ? 0.18 : 0.6} metalness={shiny ? 1 : 0} />
      </mesh>
      <mesh geometry={neckGeo} position-y={0.23}>{neck}</mesh>
    </group>
  );
}

function AcornCup() {
  const gold = <meshStandardMaterial color="#f5c453" metalness={1} roughness={0.22} />;
  const nut = useMemo(
    () =>
      new THREE.LatheGeometry(
        [[0, -0.36], [0.05, -0.34], [0.14, -0.27], [0.23, -0.14], [0.29, 0.02], [0.31, 0.16], [0.3, 0.24], [0, 0.24]].map(([x, y]) => new THREE.Vector2(x, y)),
        48,
      ),
    [],
  );
  const scales = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let row = 0; row < 5; row++) {
      const phi = 0.25 + row * 0.27, n = Math.round(22 - row * 3);
      for (let k = 0; k < n; k++) {
        const t = (k / n) * Math.PI * 2 + row * 0.3;
        out.push([Math.sin(phi) * Math.cos(t) * 0.36, Math.cos(phi) * 0.22, Math.sin(phi) * Math.sin(t) * 0.36]);
      }
    }
    return out;
  }, []);
  const stem = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.1, 0), new THREE.Vector3(0.09, 0.16, 0)]), []);
  return (
    <Spin>
      <Plinth wood="#7a4e2c" band={gold} neck={gold} />
      <group position-y={0.93}>
        <mesh geometry={nut}>{gold}</mesh>
        {/* the cap, with a ring of scales and a curly stalk */}
        <mesh position-y={0.2}>
          <sphereGeometry args={[0.35, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#b07a3c" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position-y={0.2} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.345, 0.03, 10, 48]} />
          <meshStandardMaterial color="#c88d45" metalness={0.7} roughness={0.35} />
        </mesh>
        {scales.map((p, i) => (
          <mesh key={i} position={[p[0], p[1] + 0.2, p[2]]} scale={[0.05, 0.03, 0.05]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#9a6630" metalness={0.6} roughness={0.45} />
          </mesh>
        ))}
        <mesh position-y={0.55}>
          <tubeGeometry args={[stem, 10, 0.025, 8, false]} />
          <meshStandardMaterial color="#8a5a2c" roughness={0.6} />
        </mesh>
      </group>
      <Handles y={0.97} x={0.235} h={0.38} mat={gold} />
    </Spin>
  );
}

function BeachCup() {
  const silver = <meshStandardMaterial color="#f2f4f7" metalness={1} roughness={0.16} />;
  const cols = ["#ff5b6b", "#ffffff", "#ffd23f", "#ffffff", "#36a8ff", "#ffffff"];
  return (
    <Spin>
      <Plinth wood="#dfe3ea" band={silver} neck={silver} shiny />
      {/* a starfish and a shell on the plinth */}
      <mesh position={[0.2, 0.25, 0.2]} rotation-x={-Math.PI / 2} scale={0.07}>
        <circleGeometry args={[1, 5]} />
        <meshStandardMaterial color="#ff8a66" roughness={0.6} />
      </mesh>
      <mesh position={[-0.24, 0.25, 0.14]} scale={[0.06, 0.04, 0.06]}>
        <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#ffe0d0" roughness={0.4} />
      </mesh>
      <group position-y={0.92} rotation={[0.25, 0, 0.2]}>
        {cols.map((c, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.36, 32, 32, (i * Math.PI) / 3, Math.PI / 3]} />
            <meshPhysicalMaterial color={c} roughness={0.25} clearcoat={1} clearcoatRoughness={0.1} />
          </mesh>
        ))}
        {[1, -1].map((s) => (
          <mesh key={s} position-y={s * 0.356}>
            <sphereGeometry args={[0.075, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#ffffff" clearcoat={1} />
          </mesh>
        ))}
      </group>
    </Spin>
  );
}

const BOLT = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0.1, 0.62); sh.lineTo(-0.24, 0.04); sh.lineTo(-0.03, 0.06); sh.lineTo(-0.15, -0.46);
  sh.lineTo(0.25, 0.16); sh.lineTo(0.03, 0.14); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 4 });
  g.center();
  return g;
})();

/** Crackling arcs that jump around the bolt. */
function Sparks({ color }: { color: string }) {
  const lines = useRef<THREE.Group>(null);
  const geos = useMemo(() => [0, 1, 2].map(() => new THREE.BufferGeometry()), []);
  useFrame(({ clock }) => {
    if (Math.floor(timeOf(clock) * 14) % 2) return;
    const rng = createRng(Math.floor(timeOf(clock) * 7));
    geos.forEach((g, k) => {
      const a = rng.range(0, 6.28), pts: number[] = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        pts.push(Math.cos(a + t * 1.6) * (0.2 + t * 0.2) + rng.range(-0.04, 0.04), -0.35 + t * 0.8 + rng.range(-0.04, 0.04), Math.sin(a + t * 1.6) * (0.2 + t * 0.2));
      }
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      lines.current!.children[k].visible = rng.next() > 0.25;
    });
  });
  return (
    <group ref={lines}>
      {geos.map((g, i) => (
        <line key={i}>
          <primitive object={g} attach="geometry" />
          <lineBasicMaterial color={color} toneMapped={false} />
        </line>
      ))}
    </group>
  );
}

function LightningCup({ glow }: { glow: string }) {
  const chrome = <meshStandardMaterial color="#f5c453" metalness={1} roughness={0.2} />;
  return (
    <Spin>
     <group scale={1.2}>
      <Plinth wood="#e0a93a" shiny band={chrome} neck={<meshStandardMaterial color="#f5c453" metalness={1} roughness={0.2} />} bandGlow />
      <group position-y={0.98}>
        <mesh geometry={BOLT}>
          <meshStandardMaterial color="#ffe14a" metalness={0.55} roughness={0.2} emissive="#ffb800" emissiveIntensity={0.55} />
        </mesh>
        <Sparks color={glow} />
      </group>
     </group>
    </Spin>
  );
}

/* ------------------------------------------------------------- scene */

/** A painted studio for the metal to reflect: warm sky, soft window, cool floor. Cheap, no downloads.
 *  Only on what is inside, so whoever stands beside a trophy keeps their own light. */
function Reflecting({ glow, children }: { glow: string; children: ReactNode }) {
  const inside = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const t = canvasTex(256, (g, sz) => {
      const sky = g.createLinearGradient(0, 0, 0, sz);
      sky.addColorStop(0, "#fff6e0");
      sky.addColorStop(0.45, "#ffe2b0");
      sky.addColorStop(0.55, "#8a6a5a");
      sky.addColorStop(1, "#5a6aa0");
      g.fillStyle = sky;
      g.fillRect(0, 0, sz, sz);
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.fillRect(sz * 0.1, sz * 0.12, sz * 0.22, sz * 0.2);
      g.fillRect(sz * 0.62, sz * 0.18, sz * 0.12, sz * 0.14);
      g.fillStyle = glow;
      g.globalAlpha = 0.6;
      g.fillRect(sz * 0.8, sz * 0.25, sz * 0.15, sz * 0.2);
    });
    t.mapping = THREE.EquirectangularReflectionMapping;
    inside.current!.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.isMeshStandardMaterial) { m.envMap = t; m.needsUpdate = true; }
    });
    return () => t.dispose();
  }, [glow]);
  return <group ref={inside}>{children}</group>;
}

function Halo({ color, y, s }: { color: string; y: number; s: number }) {
  const tex = useMemo(halo, []);
  return (
    <sprite position={[0, y, -0.4]} scale={s}>
      <spriteMaterial map={tex} color={color} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

function Drift({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = timeOf(clock);
    ref.current.position.y = Math.sin(t * 0.8) * 0.06;
    ref.current.rotation.y = 0.35 + Math.sin(t * 0.25) * 0.12;
  });
  return <group ref={ref}>{children}</group>;
}

const kindOf = (theme: IslandTheme): Kind => (theme.scifi ? "scifi" : theme.beach ? "beach" : "acorn");

/** The cup itself, about 1.4 high, standing on the ground. */
export function Trophy({ theme }: { theme: IslandTheme }) {
  const kind = kindOf(theme);
  return (
    <Reflecting key={kind} glow={theme.glow}>
      {kind === "acorn" ? <AcornCup /> : kind === "beach" ? <BeachCup /> : <LightningCup glow={theme.glow} />}
    </Reflecting>
  );
}

/** A cup's island, adrift, with its trophy on top. Goes inside any scene. */
export function CupIsland({ theme }: { theme: IslandTheme }) {
  const kind = kindOf(theme);
  return (
    <Drift key={kind}>
      <group position={[0, kind === "scifi" ? -0.72 : -0.45, 0]} rotation-x={0.06} scale={kind === "scifi" ? 0.86 : 1}>
        <Halo color={theme.glow} y={1.25} s={3.4} />
        <Island kind={kind} theme={theme} />
        <group scale={1.3}><Trophy theme={theme} /></group>
      </group>
      <Sparkles count={30} scale={[3.8, 3, 2]} size={5} speed={0.35} color={theme.glow} />
    </Drift>
  );
}
