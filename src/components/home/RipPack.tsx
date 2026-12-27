/** The sealed pack, floating over the grass. Press it, or pull along the top, and it tears open. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, type Group, MathUtils, Mesh, MeshBasicMaterial,
  PMREMGenerator, Scene, SRGBColorSpace, type Texture, Vector2,
} from "three";
import { burstSound, tearSound } from "../../lib/packSound";

const W = 1.9, H = 2.7, SEAM = 0.98, COLS = 48;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const picture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = src;
});

/** Pearl foil, the logo, and three real Finiboos (public/pack/finiboos.webp). */
function paintWrapper(g: CanvasRenderingContext2D, logo: HTMLImageElement | null, crew: HTMLImageElement | null, count: string) {
  const bg = g.createLinearGradient(0, 0, 760, 1080);
  ([["#f6b9df", 0], ["#c3b8ff", 0.28], ["#a5e6f2", 0.55], ["#ffe9a0", 0.8], ["#ffb09c", 1]] as const).forEach(([c, p]) => bg.addColorStop(p, c));
  g.fillStyle = bg;
  g.fillRect(0, 0, 760, 1080);
  // Cut-foil facets: each one catches the light a little differently.
  for (let y = 0; y < 14; y++) for (let x = 0; x < 10; x++) {
    const n = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;
    g.fillStyle = n > 0.5 ? `rgba(255,255,255,${(n - 0.5) * 0.7})` : `rgba(120,90,190,${n * 0.16})`;
    g.beginPath();
    g.moveTo(x * 80 - 20, y * 80);
    g.lineTo(x * 80 + 60, y * 80 + (n > 0.5 ? 80 : 0));
    g.lineTo(x * 80 + (n > 0.3 ? -20 : 60), y * 80 + 80);
    g.fill();
  }
  if (crew) {
    const w = 860, h = (w * crew.height) / crew.width;
    g.drawImage(crew, 380 - w / 2, 1030 - h, w, h);
  }
  if (logo) { // on white, as everywhere else, so its colours hold their own against the foil
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(44, 180, 672, 214, 34);
    g.fill();
    g.drawImage(logo, 80, 212, 600, (600 * logo.height) / logo.width);
  }
  // Crimped ends and the line it tears along.
  for (const y of [0, 1022]) for (let x = 0; x < 760; x += 14) { g.fillStyle = x % 28 ? "rgba(255,255,255,.5)" : "rgba(60,40,110,.2)"; g.fillRect(x, y, 14, 58); }
  g.fillStyle = "#16121d";
  g.fillRect(0, 146, 760, 3);
  g.font = "600 30px 'Familjen Grotesk', sans-serif";
  g.textBaseline = "middle";
  g.fillText("Tear here", 40, 104);
  g.textAlign = "right";
  g.fillText(`${count} Finiboos`, 720, 104);
  g.textAlign = "left";
}

/** A sheet that follows the pack's puffed-up shape, between two heights. */
function sheet(y0: number, y1: number, side: 1 | -1) {
  const rows = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= COLS; c++) {
    const u = c / COLS, y = y0 + ((y1 - y0) * r) / rows, v = (y + H / 2) / H;
    const puff = Math.sin(Math.PI * u) ** 0.55 * Math.min(1, Math.sin(Math.PI * MathUtils.clamp((v - 0.055) / 0.89, 0, 1)) * 1.7) * 0.2;
    pos.push((u - 0.5) * W, y, side * (puff + 0.004 + Math.sin(u * 31 + v * 17) * 0.006 * Math.min(1, puff * 9)));
    uv.push(side > 0 ? u : 1 - u, v);
    if (r < rows && c < COLS) {
      const a = r * (COLS + 1) + c, b = a + COLS + 1;
      idx.push(...(side > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Softboxes for the foil to reflect. Only the foil sees them, so the Finiboos keep their own light. */
function useStudio() {
  const { gl } = useThree();
  const target = useMemo(() => {
    const room = new Scene(), box = new BoxGeometry();
    room.background = new Color("#8d86b5");
    ([[0, 5, 4, 9, 1, 1, "#ffffff", 5], [-5, 0, 4, 1, 9, 1, "#ffd1ec", 3], [5, 0, 4, 1, 9, 1, "#c9f0ff", 3], [0, -5, 4, 9, 1, 1, "#fff0c4", 1.6]] as const).forEach(([x, y, z, w, h, d, c, k]) => {
      const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), toneMapped: false }));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      room.add(m);
    });
    const maker = new PMREMGenerator(gl), made = maker.fromScene(room, 0.03);
    maker.dispose();
    return made;
  }, [gl]);
  useEffect(() => () => target.dispose(), [target]);
  return target.texture;
}

const Foil = ({ map, env }: { map?: Texture; env: Texture }) => (
  <meshPhysicalMaterial map={map} color={map ? "#ffffff" : "#dcd6f2"} envMap={env} metalness={0.22} roughness={0.26} iridescence={0.75} iridescenceIOR={1.5} iridescenceThicknessRange={[180, 520]} envMapIntensity={0.7} side={DoubleSide} />
);

export type RipApi = { rip: () => void };

/** `onStart`: the first tear, so what is inside can start loading. `onOpen`: it is out of the way. */
export const RipPack = forwardRef<RipApi, { onStart: () => void; onOpen: () => void; /** Only for looking at: a press goes to the page. */ idle?: boolean; count?: string }>(function RipPack({ onStart, onOpen, idle, count = "Five" }, api) {
  const env = useStudio();
  const map = useMemo(() => canvas(760, 1080, (g) => paintWrapper(g, null, null, count)), [count]);
  const parts = useMemo(() => ({ front: sheet(-H / 2, SEAM, 1), back: sheet(-H / 2, H / 2, -1), top: sheet(SEAM, H / 2, 1) }), []);
  const rest = useMemo(() => (parts.top.attributes.position.array as Float32Array).slice(), [parts]);
  const all = useRef<Group>(null), top = useRef<Mesh>(null), glow = useRef<Mesh>(null), rays = useRef<Group>(null), shade = useRef<Mesh>(null);
  const st = useRef({ from: null as number | null, dir: 1, torn: 0, shown: 0, tick: 0, gone: 0, auto: false, started: false, tilt: new Vector2() }).current;
  const ended = useRef(onOpen);
  ended.current = onOpen;

  useEffect(() => {
    let live = true;
    void Promise.all([picture("/finiboo-logo.svg"), picture("/pack/finiboos.webp"), document.fonts?.load("600 30px 'Familjen Grotesk'")]).then(([logo, crew]) => {
      if (!live) return;
      paintWrapper((map.image as HTMLCanvasElement).getContext("2d")!, logo, crew, count);
      map.needsUpdate = true;
    });
    return () => { live = false; };
  }, [map, count]);
  useEffect(() => () => { map.dispose(); Object.values(parts).forEach((p) => p.dispose()); document.body.style.cursor = ""; }, [map, parts]);

  function start() {
    if (st.started) return;
    st.started = true;
    onStart();
  }
  function rip() { start(); st.auto = true; if (calm()) st.torn = 1; }
  useImperativeHandle(api, () => ({ rip }));

  const across = (e: ThreeEvent<PointerEvent>) => all.current!.worldToLocal(e.point.clone());
  const down = (e: ThreeEvent<PointerEvent>) => {
    const p = across(e);
    if (st.gone || st.auto || p.y < 0.45) return;
    st.from = p.x;
    st.dir = p.x > 0 ? -1 : 1;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const drag = (e: ThreeEvent<PointerEvent>) => {
    st.tilt.set(e.pointer.x, e.pointer.y);
    if (st.from === null || st.auto || !e.buttons) return;
    const along = MathUtils.clamp(((across(e).x - st.from) * st.dir) / (W * 0.82), 0, 1);
    if (along > 0.06) start();
    st.torn = Math.max(st.torn, along);
  };

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = all.current!, t = clock.elapsedTime, bob = calm() ? 0 : Math.sin(t * 1.5);
    if (st.auto) st.torn = Math.min(1, st.torn + d * (0.7 + st.torn * 2.2)); // slow to give, then all at once
    if (st.torn - st.tick > 0.05 && !st.gone) { st.tick = st.torn; tearSound(st.torn); }
    if (st.torn > 0.9 && !st.gone) { st.torn = 1; st.gone = 0.001; burstSound(); setTimeout(() => ended.current(), calm() ? 0 : 800); }
    st.shown += (st.torn - st.shown) * Math.min(1, d * 22);
    if (st.gone) st.gone += d;
    const drop = Math.max(0, st.gone - 0.25), shake = st.gone ? 0 : st.shown;
    g.position.y = 1.78 + bob * 0.11 - drop * drop * 9;
    g.position.z = 0.4;
    g.rotation.y += (st.tilt.x * 0.3 + (calm() ? 0 : Math.sin(t * 0.75) * 0.24) - g.rotation.y) * d * 5;
    g.rotation.x += (-st.tilt.y * 0.12 - g.rotation.x) * d * 5;
    g.rotation.z = -0.05 + bob * 0.025 + Math.sin(t * 44) * 0.022 * shake;
    g.scale.setScalar(0.95 * (1 + shake * 0.05 + (st.gone ? 0.1 * Math.sin(Math.min(1, st.gone * 6) * Math.PI) : 0)) * Math.max(0.001, 1 - drop * 1.6));
    if (shade.current) {
      shade.current.scale.setScalar((1 - bob * 0.09) * Math.max(0.001, 1 - drop * 2));
      (shade.current.material as MeshBasicMaterial).opacity = 0.42 - bob * 0.07;
    }

    // The torn part peels up and curls away from the seam, following the tear.
    const pos = parts.top.attributes.position as BufferAttribute, edge = st.dir > 0 ? -W / 2 + W * 1.06 * st.shown : W / 2 - W * 1.06 * st.shown;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], past = Math.max(0, (edge - x) * st.dir);
      const a = Math.min(2.5, past * 1.7), r = 0.36;
      pos.setXYZ(i, x + st.dir * past * 0.12, y + Math.sin(a) * r * 0.75 + past * 0.1, z + (1 - Math.cos(a)) * r + Math.sin(x * 26) * 0.012 * Math.min(1, past * 4));
    }
    pos.needsUpdate = true;
    if (st.gone && top.current) {
      top.current.position.set(st.dir * st.gone * 2.2, st.gone * 2.6 - st.gone * st.gone * 2.4, st.gone * 1.4);
      top.current.rotation.z = -st.dir * st.gone * 3.4;
    }
    glow.current!.scale.set(Math.max(0.001, st.shown) * W, 0.5 + st.gone * 5, 1);
    glow.current!.position.x = st.dir * (-W / 2 + (W * st.shown) / 2);
    (glow.current!.material as MeshBasicMaterial).opacity = Math.min(1, st.shown * 1.6) * (st.gone ? Math.max(0, 1 - st.gone * 1.1) : 0.9);
    rays.current!.scale.setScalar(st.gone ? 1 + st.gone * 3 : st.shown * 0.8 + 0.001);
    rays.current!.rotation.z = t * 0.35;
    rays.current!.children.forEach((r) => { ((r as Mesh).material as MeshBasicMaterial).opacity = (st.gone ? Math.max(0, 1 - st.gone) : st.shown) * 0.7; });
  });

  return (
    <>
      <mesh ref={shade} rotation-x={-Math.PI / 2} position={[0, 0.03, 0.4]}><planeGeometry args={[2.6, 1.3]} /><Fade colour="22,18,60" /></mesh>
      <group ref={rays} position={[0, 2.6, -0.1]}>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} rotation-z={(i * Math.PI) / 6}><Ray /><meshBasicMaterial vertexColors color={i % 2 ? "#fff6c9" : "#ffd1ec"} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} /></mesh>
        ))}
      </group>
      <group ref={all} onPointerDown={idle ? undefined : down} onPointerMove={drag} onClick={idle ? undefined : rip}
        onPointerUp={() => { st.from = null; if (st.torn > 0.06) rip(); }} onPointerCancel={() => { st.from = null; }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <mesh geometry={parts.back}><Foil env={env} /></mesh>
        <mesh geometry={parts.front}><Foil map={map} env={env} /></mesh>
        <mesh ref={top} geometry={parts.top} frustumCulled={false}><Foil map={map} env={env} /></mesh>
        <mesh ref={glow} position={[0, SEAM + 0.03, 0.12]}><planeGeometry /><GlowMaterial /></mesh>
      </group>
    </>
  );
});

function Fade({ colour }: { colour: string }) {
  const map = useMemo(() => canvas(128, 128, (g) => {
    const l = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    l.addColorStop(0, `rgba(${colour},1)`);
    l.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = l;
    g.fillRect(0, 0, 128, 128);
  }), [colour]);
  return <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />;
}
function Ray() {
  const g = useMemo(() => {
    const b = new BufferGeometry();
    b.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, -0.34, 3.6, 0, 0.34, 3.6, 0]), 3));
    b.setAttribute("color", new BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0, 0, 0, 0]), 3)); // light added on top, so black is nothing
    return b;
  }, []);
  return <primitive object={g} attach="geometry" />;
}
function GlowMaterial() {
  const map = useMemo(() => canvas(8, 128, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, "rgba(255,240,190,0)");
    l.addColorStop(0.5, "rgba(255,252,235,1)");
    l.addColorStop(1, "rgba(255,240,190,0)");
    g.fillStyle = l;
    g.fillRect(0, 0, 8, 128);
  }), []);
  return <meshBasicMaterial map={map} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />;
}
