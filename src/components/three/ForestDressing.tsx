/** Painted forest dressing for the butterfly scene: soft hand-painted grass
 *  clumps, wildflowers and a glowing butterfly with a sparkle trail. Everything
 *  is drawn into canvas textures (no flat colours), like a storybook painting. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, DoubleSide, SRGBColorSpace, type Group, type Mesh } from "three";
import * as THREE from "three";

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** A clump of tapered, back-lit blades growing from an uneven mounded root
 *  that fades into the ground (no straight bottom edge). */
function paintGrass(seed: number) {
  return canvasTex(256, 256, (g) => {
    const r = rng(seed);
    const blades: { x: number; y: number; h: number; lean: number; w: number; layer: number }[] = [];
    for (let layer = 0; layer < 3; layer++) {
      const n = 30 - layer * 7;
      for (let i = 0; i < n; i++) {
        // roots spread in an ellipse: centre ones sit lower (nearer), edges higher (further back)
        const u = (r() - 0.5) * 2;
        const x = 128 + u * (60 + r() * 30);
        const y = 236 - (1 - u * u) * 4 - r() * 26 + layer * 4;
        const h = (70 + r() * 130) * (1 - Math.abs(u) * 0.45) - layer * 14;
        blades.push({ x, y, h, lean: u * 50 + (r() - 0.5) * 40, w: 3 + r() * 4.5, layer });
      }
    }
    blades.sort((p, q) => p.y - q.y);
    for (const bl of blades) {
      const grd = g.createLinearGradient(0, bl.y, 0, bl.y - bl.h);
      grd.addColorStop(0, ["#2f6b3a", "#3d7d44", "#4f8f4a"][bl.layer]);
      grd.addColorStop(0.5, ["#6fae5a", "#82bf63", "#9fd071"][bl.layer]);
      grd.addColorStop(1, ["#c9e889", "#dff29c", "#f2f8b8"][bl.layer]);
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(bl.x - bl.w, bl.y);
      g.quadraticCurveTo(bl.x - bl.w * 0.3 + bl.lean * 0.3, bl.y - bl.h * 0.6, bl.x + bl.lean, bl.y - bl.h);
      g.quadraticCurveTo(bl.x + bl.w * 0.3 + bl.lean * 0.3, bl.y - bl.h * 0.6, bl.x + bl.w, bl.y);
      g.quadraticCurveTo(bl.x, bl.y + 4, bl.x - bl.w, bl.y);
      g.fill();
    }
    // fade the whole root zone out softly, with a ragged edge
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 40; i++) {
      const x = r() * 256, y = 236 + r() * 20, rad = 14 + r() * 26;
      const f = g.createRadialGradient(x, y + 10, 0, x, y + 10, rad);
      f.addColorStop(0, "rgba(0,0,0,0.9)"); f.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = f; g.fillRect(x - rad, y + 10 - rad, rad * 2, rad * 2);
    }
    const fade = g.createLinearGradient(0, 200, 0, 256);
    fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = fade; g.fillRect(0, 200, 256, 56);
    g.globalCompositeOperation = "source-over";
  });
}

/** A wildflower sprig: thin stem, a few leaves, a painted bloom with a lit centre. */
function paintFlower(petal: string, centre: string, seed: number) {
  return canvasTex(128, 256, (g) => {
    const r = rng(seed);
    g.strokeStyle = "#5f9a52"; g.lineWidth = 3; g.lineCap = "round";
    g.beginPath(); g.moveTo(64, 256); g.quadraticCurveTo(64 + (r() - 0.5) * 30, 160, 64, 70); g.stroke();
    g.fillStyle = "#79b562";
    for (let i = 0; i < 2; i++) { const y = 200 - i * 40, s = i % 2 ? 1 : -1; g.beginPath(); g.ellipse(64 + s * 12, y, 14, 5, s * 0.6, 0, 6.3); g.fill(); }
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const px = 64 + Math.cos(a) * 18, py = 58 + Math.sin(a) * 14;
      const grd = g.createRadialGradient(64, 58, 2, px, py, 22);
      grd.addColorStop(0, "#ffffff"); grd.addColorStop(0.5, petal); grd.addColorStop(1, petal);
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(px, py, 15, 10, a, 0, 6.3); g.fill();
    }
    const c = g.createRadialGradient(62, 55, 1, 64, 58, 10);
    c.addColorStop(0, "#fff7c9"); c.addColorStop(1, centre);
    g.fillStyle = c; g.beginPath(); g.arc(64, 58, 9, 0, 6.3); g.fill();
  });
}

/** Butterfly wings, painted separately so the hind wing can trail the fore wing. */
function paintWingPart(hind: boolean) {
  return canvasTex(256, 256, (g) => {
    const shape = () => {
      g.beginPath();
      if (!hind) { g.moveTo(6, 200); g.bezierCurveTo(30, 90, 150, 10, 238, 30); g.bezierCurveTo(250, 90, 190, 170, 6, 210); }
      else { g.moveTo(6, 40); g.bezierCurveTo(90, 30, 210, 90, 200, 170); g.bezierCurveTo(196, 230, 150, 250, 120, 236); g.bezierCurveTo(70, 210, 20, 120, 6, 60); }
      g.closePath();
    };
    const ox = 6, oy = hind ? 50 : 205;
    const grd = g.createRadialGradient(ox, oy, 6, ox, oy, 250);
    if (!hind) { grd.addColorStop(0, "#fff0f8"); grd.addColorStop(0.3, "#ffa6d2"); grd.addColorStop(0.68, "#a48cff"); grd.addColorStop(1, "#3f36a8"); }
    else { grd.addColorStop(0, "#fff6fb"); grd.addColorStop(0.35, "#ffc0de"); grd.addColorStop(0.75, "#c3a8ff"); grd.addColorStop(1, "#5b4cc4"); }
    shape(); g.fillStyle = grd; g.fill();
    g.save(); shape(); g.clip();
    // iridescent sheen
    const sheen = g.createLinearGradient(0, 0, 256, 256);
    sheen.addColorStop(0.3, "rgba(255,255,255,0)"); sheen.addColorStop(0.5, "rgba(190,255,250,0.28)"); sheen.addColorStop(0.7, "rgba(255,255,255,0)");
    g.fillStyle = sheen; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(55,25,85,0.4)"; g.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(ox, oy); g.quadraticCurveTo(100, oy + (hind ? 30 + i * 18 : -40 - i * 18), hind ? 120 + i * 18 : 230 - i * 14, hind ? 230 - i * 22 : 30 + i * 26); g.stroke(); }
    g.lineWidth = 14; g.strokeStyle = "rgba(35,18,70,0.6)"; shape(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.92)";
    (hind ? [[176, 196, 5], [150, 226, 4], [194, 150, 4]] : [[222, 44, 6], [232, 72, 4], [206, 32, 4], [186, 120, 3]]).forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); });
    if (hind) { const e = g.createRadialGradient(120, 170, 2, 120, 170, 18); e.addColorStop(0, "#fff2a8"); e.addColorStop(0.5, "#ff8fbf"); e.addColorStop(1, "rgba(255,143,191,0)"); g.fillStyle = e; g.beginPath(); g.arc(120, 170, 18, 0, 6.3); g.fill(); }
    g.restore();
  });
}
function paintGlow() {
  return canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,240,255,1)"); r.addColorStop(0.3, "rgba(255,190,240,0.5)"); r.addColorStop(1, "rgba(255,190,240,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}

const CLUMPS: [number, number, number][] = [
  [-0.2, 1.25, 0.22], [0.35, 1.05, 0.2], [-1.3, 0.9, 0.24], [1.35, 0.75, 0.22], [-0.95, -0.55, 0.2], [0.95, -0.85, 0.24],
  [-0.8, 1.1, 0.55], [-0.4, 1.5, 0.42], [0.7, 1.15, 0.5], [1.0, 0.5, 0.38], [-1.1, 0.45, 0.45],
  [0.55, -1.35, 0.5], [-0.65, -1.0, 0.4], [0.15, 1.6, 0.32], [1.2, -0.3, 0.34],
];
const BLOOMS: [number, number, string, string, number][] = [
  [-0.95, 0.85, "#ffc2dc", "#ffb340", 0.36], [0.9, 0.9, "#fff1a8", "#ff9f2e", 0.32],
  [0.35, 1.45, "#d9c8ff", "#ffcf4a", 0.3], [-1.2, -0.15, "#ffffff", "#ffc14a", 0.34], [1.15, 0.2, "#ffd0e8", "#ffb84a", 0.28],
];

/** Crossed alpha cards that sway from the root (pivot at the base). */
function Card({ map, pos, size, phase }: { map: THREE.Texture; pos: [number, number, number]; size: [number, number]; phase: number }) {
  const ref = useRef<Group>(null);
  useFrame((s) => { if (ref.current) ref.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.1 + phase) * 0.06; });
  return (
    <group ref={ref} position={pos}>
      {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ry) => (
        <mesh key={ry} rotation={[0, ry + phase, 0]} position={[0, size[1] / 2, 0]}>
          <planeGeometry args={size} />
          <meshBasicMaterial map={map} transparent alphaTest={0.02} side={DoubleSide} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Soft mossy glow on the ground that fades to nothing, so the scene melts into any background. */
function paintMoss() {
  return canvasTex(512, 512, (g) => {
    const r = rng(17);
    const base = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    base.addColorStop(0, "rgba(150,200,120,0.55)"); base.addColorStop(0.45, "rgba(170,215,135,0.32)"); base.addColorStop(1, "rgba(190,225,150,0)");
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.7) * 200;
      const x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, s = 6 + r() * 22;
      const fade = 1 - d / 220;
      const dab = g.createRadialGradient(x, y, 0, x, y, s);
      const c = ["120,180,95", "160,210,120", "205,235,160", "240,230,170"][Math.floor(r() * 4)];
      dab.addColorStop(0, `rgba(${c},${0.28 * fade})`); dab.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = dab; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  });
}

export function PaintedFoliage() {
  const grass = useMemo(() => [paintGrass(3), paintGrass(11), paintGrass(29)], []);
  const moss = useMemo(paintMoss, []);
  const blooms = useMemo(() => BLOOMS.map(([, , p, c], i) => paintFlower(p, c, i + 5)), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.2]}>
        <circleGeometry args={[2.1, 48]} />
        <meshBasicMaterial map={moss} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {CLUMPS.map(([x, z, s], i) => (
        <Card key={i} map={grass[i % 3]} pos={[x, -0.02, z]} size={[s * 1.2, s]} phase={i * 1.7} />
      ))}
      {BLOOMS.map(([x, z, , , s], i) => (
        <Card key={"b" + i} map={blooms[i]} pos={[x, 0.04, z]} size={[s * 0.5, s]} phase={i * 2.3 + 0.4} />
      ))}
    </group>
  );
}

const PERCH = new THREE.Vector3(-0.95, 0.42, 0.85); // the pink flower

/** Butterfly with real wing behaviour:
 *  - flaps in bursts: fast power down-stroke, slower recovery up-stroke
 *  - each down-stroke lifts the body, so it bobs up and sinks between beats
 *  - hind wings lag the fore wings, and the abdomen tips against the stroke
 *  - glides between bursts with wings held open in a shallow V
 *  - now and then lands on a flower and slowly opens and closes its wings */
export function PaintedButterfly() {
  const fore = useMemo(() => paintWingPart(false), []);
  const hind = useMemo(() => paintWingPart(true), []);
  const glowTex = useMemo(paintGlow, []);
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const fL = useRef<Group>(null), fR = useRef<Group>(null), hL = useRef<Group>(null), hR = useRef<Group>(null);
  const abdomen = useRef<Mesh>(null);
  const N = 36;
  const trailGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  const st = useRef({ phase: 0, lift: 0, hist: [] as THREE.Vector3[], pos: new THREE.Vector3(0, 1.2, 0.8), head: 0 });
  const CYCLE = 22; // seconds: ~16s flying, ~6s resting on the flower

  useFrame((state, dt) => {
    const T = state.clock.elapsedTime;
    const S = st.current;
    dt = Math.min(dt, 0.05);
    const c = T % CYCLE;
    const resting = c > 16;
    const landing = c > 14.5 && c <= 16;
    const leaving = c <= 1.2;

    // flight path: wandering loops around the Fini
    const t = T * 0.32;
    const wander = new THREE.Vector3(
      Math.sin(t) * 1.15 + Math.sin(t * 2.9) * 0.12,
      1.15 + Math.sin(t * 1.7) * 0.22,
      Math.cos(t * 0.8) * 0.65 + 0.6,
    );
    let target = wander;
    if (resting) target = PERCH.clone().add(new THREE.Vector3(0, 0.06, 0));
    else if (landing) target = wander.clone().lerp(PERCH.clone().add(new THREE.Vector3(0, 0.06, 0)), (c - 14.5) / 1.5);
    else if (leaving) target = PERCH.clone().lerp(wander, c / 1.2);

    // wing beat: bursts of ~3–5 beats, then a glide
    const burst = Math.sin(T * 1.9) + Math.sin(T * 0.7) * 0.6 > -0.2 || landing || leaving;
    const flapping = !resting && burst;
    const hz = landing ? 13 : 10.5;
    if (flapping) S.phase += dt * hz * Math.PI * 2;
    // asymmetric stroke: 0 = wings up (together), 1 = wings down (open)
    const p = (S.phase % (Math.PI * 2)) / (Math.PI * 2);
    const down = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;   // fast down 40%, slow up 60%
    const ease = down * down * (3 - 2 * down);
    let open: number, openHind: number;
    if (resting) {
      const r = Math.sin((c - 16) * 1.1) * 0.5 + 0.5;  // slow open/close while perched
      open = 0.15 + r * 1.2; openHind = open - 0.05;
    } else if (flapping) {
      open = -0.25 + ease * 1.9;                     // from almost touching above, to below horizontal
      const pl = ((S.phase - 0.7) % (Math.PI * 2)) / (Math.PI * 2);
      const dl = pl < 0.4 ? pl / 0.4 : 1 - (pl - 0.4) / 0.6;
      openHind = -0.2 + dl * dl * (3 - 2 * dl) * 1.7;
    } else {
      open = 1.25 + Math.sin(T * 3) * 0.05; openHind = 1.2; // glide: shallow V
    }

    // body lifts on each down-stroke, sinks gently while gliding
    const liftV = flapping ? (p < 0.4 ? 0.9 : -0.25) : -0.35;
    S.lift = THREE.MathUtils.damp(S.lift, liftV, 6, dt);
    const bob = resting ? 0 : S.lift * 0.05;

    S.pos.lerp(target, 1 - Math.exp(-dt * (resting ? 8 : 2.2)));
    const g = root.current; if (!g) return;
    const prev = g.position.clone();
    g.position.set(S.pos.x, S.pos.y + bob, S.pos.z);
    const v = g.position.clone().sub(prev);
    if (!resting && v.lengthSq() > 1e-7) S.head = Math.atan2(v.x, v.z);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, S.head, 5, dt);
    if (body.current) {
      body.current.rotation.x = resting ? -0.1 : -0.35 + (flapping ? (0.5 - ease) * 0.35 : 0.1); // pitch with the stroke
      body.current.rotation.z = resting ? 0 : Math.sin(T * 1.4) * 0.12;                      // gentle banking
    }
    if (abdomen.current) abdomen.current.rotation.x = Math.PI / 2 + (flapping ? (ease - 0.5) * 0.25 : 0);
    fL.current && (fL.current.rotation.z = Math.PI / 2 - open);
    fR.current && (fR.current.rotation.z = -Math.PI / 2 + open);
    hL.current && (hL.current.rotation.z = Math.PI / 2 - openHind);
    hR.current && (hR.current.rotation.z = -Math.PI / 2 + openHind);

    // sparkle trail (only while flying)
    const h = S.hist;
    if (!resting) h.unshift(g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.04)));
    else h.pop();
    if (h.length > N) h.length = N;
    const arr = trailGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < N; i++) {
      const q = h[i] ?? h[h.length - 1] ?? g.position;
      arr[i * 3] = q.x; arr[i * 3 + 1] = q.y - i * 0.006; arr[i * 3 + 2] = q.z;
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, h.length);
  });

  const wingMat = (map: THREE.Texture) => <meshBasicMaterial map={map} transparent alphaTest={0.05} side={DoubleSide} toneMapped={false} />;
  // wing pivots sit on the body's long axis; wings lie in the body's local XZ plane
  return (
    <>
      <points geometry={trailGeo}>
        <pointsMaterial map={glowTex} size={0.06} sizeAttenuation transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} color="#ffd9f6" />
      </points>
      <group ref={root} scale={0.5}>
        <mesh>
          <planeGeometry args={[0.8, 0.8]} />
          <meshBasicMaterial map={glowTex} transparent depthWrite={false} blending={AdditiveBlending} opacity={0.3} />
        </mesh>
        <group ref={body}>
          {/* Wings hinge on the thorax, root at the body. The fore wing sweeps out and
              forward over the head; the hind wing hinges just behind it and sweeps
              out and back alongside the abdomen. Mesh offsets put each painted
              wing root exactly on its hinge. */}
          <group ref={fL} position={[0.018, 0.012, 0.012]}><mesh position={[0.219, 0, 0.138]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.46, 0.46]} />{wingMat(fore)}</mesh></group>
          <group ref={fR} position={[-0.018, 0.012, 0.012]} scale={[-1, 1, 1]}><mesh position={[0.219, 0, 0.138]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.46, 0.46]} />{wingMat(fore)}</mesh></group>
          <group ref={hL} position={[0.016, 0.008, -0.012]}><mesh position={[0.172, -0.002, -0.11]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.36, 0.36]} />{wingMat(hind)}</mesh></group>
          <group ref={hR} position={[-0.016, 0.008, -0.012]} scale={[-1, 1, 1]}><mesh position={[0.172, -0.002, -0.11]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.36, 0.36]} />{wingMat(hind)}</mesh></group>
          {/* thorax, head, abdomen, antennae */}
          <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.026, 0.04, 4, 10]} /><meshBasicMaterial color="#3a2448" toneMapped={false} /></mesh>
          <mesh position={[0, 0.004, 0.058]}><sphereGeometry args={[0.02, 10, 8]} /><meshBasicMaterial color="#2e1c3a" toneMapped={false} /></mesh>
          <mesh ref={abdomen} position={[0, -0.004, -0.095]} scale={[1, 1, 0.85]}><capsuleGeometry args={[0.017, 0.13, 4, 8]} /><meshBasicMaterial color="#4a2f5a" toneMapped={false} /></mesh>
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * 0.008, 0.014, 0.068]} rotation={[-0.9, sd * 0.35, 0]}>
              <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.003, 0.003, 0.1, 4]} /><meshBasicMaterial color="#2e1c3a" toneMapped={false} /></mesh>
              <mesh position={[0, 0.1, 0]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#2e1c3a" toneMapped={false} /></mesh>
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
