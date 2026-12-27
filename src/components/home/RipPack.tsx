/** The sealed pack, with a tab to pull. Press it anywhere, or pull along the top: it comes closer, fights back, tears, and goes off like a firework. */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, type Group, type InstancedMesh, MathUtils, type Mesh, type MeshBasicMaterial, Object3D, Vector2 } from "three";
import { burstSound, chargeSound, tearSound } from "../../lib/packSound";
import { canvas, Foil, picture, useStudio } from "./foil";
import { PACK_H, PACK_W, paintPack } from "../../lib/packWrapper";

const W = 1.9, H = 2.7, SEAM = 0.98, COLS = 48;
/** Seconds it gathers itself before it gives, and after the burst until the cards are out. */
const GATHER = 0.5, OUT = 0.3;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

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

export type RipApi = { rip: () => void };

/** `onStart`: pressed, so what is inside can start loading. `onOpen`: it has burst and they can come out. Keep it on the page for a
 *  few seconds after that, while the last bits of foil come down. */
export const RipPack = forwardRef<RipApi, { onStart: () => void; onOpen: () => void; /** Only for looking at: a press goes to the page. */ idle?: boolean; /** It can't be opened yet: no tab, and a press only makes it shake its head. */ shut?: boolean }>(function RipPack({ onStart, onOpen, idle, shut }, api) {
  const env = useStudio();
  const map = useMemo(() => canvas(PACK_W, PACK_H, (g) => paintPack(g, null)), []);
  const parts = useMemo(() => ({ front: sheet(-H / 2, SEAM, 1), back: sheet(-H / 2, H / 2, -1), top: sheet(SEAM, H / 2, 1) }), []);
  const rest = useMemo(() => (parts.top.attributes.position.array as Float32Array).slice(), [parts]);
  const root = useRef<Group>(null), all = useRef<Group>(null), top = useRef<Group>(null), tab = useRef<Group>(null), flash = useRef<Mesh>(null), ring = useRef<Mesh>(null), glow = useRef<Mesh>(null), rays = useRef<Group>(null), shade = useRef<Mesh>(null);
  const st = useRef({ from: null as number | null, torn: 0, shown: 0, tick: 0, gone: 0, wait: 0, near: 0, no: 1, over: false, auto: false, done: false, tilt: new Vector2() }).current;
  const ended = useRef(onOpen);
  ended.current = onOpen;

  useEffect(() => {
    let live = true;
    void picture("/finiboo-logo.svg").then((logo) => {
      if (!live) return;
      paintPack((map.image as HTMLCanvasElement).getContext("2d")!, logo);
      map.needsUpdate = true;
    });
    return () => { live = false; };
  }, [map]);
  useEffect(() => () => { map.dispose(); Object.values(parts).forEach((p) => p.dispose()); document.body.style.cursor = ""; }, [map, parts]);

  function rip() {
    if (st.auto) return;
    st.auto = true;
    document.body.style.cursor = "";
    if (!calm()) { chargeSound(); navigator.vibrate?.(18); }
    onStart();
  }
  useImperativeHandle(api, () => ({ rip }));

  const across = (e: ThreeEvent<PointerEvent>) => all.current!.worldToLocal(e.point.clone()).x;
  const move = (e: ThreeEvent<PointerEvent>) => {
    st.tilt.set(e.pointer.x, e.pointer.y);
    if (st.from === null || st.auto) return;
    const pulled = Math.abs(across(e) - st.from) / W;
    st.torn = Math.max(st.torn, Math.min(0.16, pulled * 0.5));
    if (pulled > 0.3) rip(); // it holds on for a moment, then gives
  };

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = all.current!, t = clock.elapsedTime, still = calm(), bob = still ? 0 : Math.sin(t * 1.5);
    if (st.done) return;
    if (st.auto && !st.gone) {
      st.wait += d;
      // Slow to give, stuck for a moment halfway, then all at once.
      if (st.wait > GATHER || still) st.torn = still ? 1 : Math.min(1, st.torn + d * (0.4 + st.torn * 2.4) * (st.torn > 0.4 && st.torn < 0.5 ? 0.3 : 1));
    }
    if (st.torn - st.tick > 0.05 && !st.gone) { st.tick = st.torn; tearSound(st.torn); if (st.auto) navigator.vibrate?.(8); }
    if (st.torn > 0.96 && !st.gone) { st.torn = 1; st.gone = 0.001; burstSound(); navigator.vibrate?.([40, 30, 90]); }
    if (st.gone) {
      if (st.gone <= OUT && st.gone + d > OUT) ended.current();
      st.gone += d;
      if (st.gone > 4) { st.done = true; root.current!.visible = false; return; }
    }
    st.shown += (st.torn - st.shown) * Math.min(1, d * 22);
    st.near += ((st.auto ? 1 : 0) - st.near) * Math.min(1, d * 6);
    const drop = Math.max(0, st.gone - 0.12), gather = still ? 0 : MathUtils.smoothstep(st.wait, 0, GATHER);
    // Every few seconds something inside knocks.
    st.no += dt;
    const beat = shut ? st.no : t % 4.2, knock = still || st.auto ? 0 : Math.exp(-beat * 5) * Math.sin(beat * 34);
    const shake = still || st.gone ? 0 : gather * (0.35 + st.shown), squash = Math.sin(gather * Math.PI) * 0.07;
    g.position.set(Math.sin(t * 61) * 0.02 * shake, 1.78 + bob * 0.17 * (1 - st.near) + Math.sin(t * 53) * 0.018 * shake + Math.abs(knock) * 0.05 - drop * drop * 11, 0.4 + st.near * 0.5);
    g.rotation.y += (st.tilt.x * (st.auto ? 0 : 0.3) + (still || st.auto ? 0 : Math.sin(t * 0.75) * 0.24) - g.rotation.y) * d * (st.auto ? 9 : 5);
    g.rotation.x += (-st.tilt.y * (st.auto ? 0 : 0.12) - g.rotation.x) * d * 5;
    g.rotation.z = (-0.05 + bob * 0.035) * (1 - st.near) + knock * 0.05 + Math.sin(t * 47) * 0.03 * shake - drop * 0.5;
    const size = 0.95 * (1 + (st.over && !st.auto ? 0.03 : 0) + st.near * 0.12 + (st.gone ? 0.2 * Math.sin(Math.min(1, st.gone * 6) * Math.PI) : 0)) * Math.max(0.001, 1 - drop * 1.5);
    g.scale.set(size * (1 + squash), size * (1 - squash), size);
    if (shade.current) {
      shade.current.scale.setScalar((1 - bob * 0.09) * Math.max(0.001, 1 - drop * 2));
      (shade.current.material as MeshBasicMaterial).opacity = 0.42 - bob * 0.07;
    }

    // The torn part peels up and curls away from the seam, following the tear. The tab leads it.
    const pos = parts.top.attributes.position as BufferAttribute, edge = -W / 2 + W * 1.06 * st.shown;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], past = Math.max(0, edge - x);
      const a = Math.min(2.5, past * 1.7), r = 0.36;
      pos.setXYZ(i, x + past * 0.12, y + Math.sin(a) * r * 0.75 + past * 0.1, z + (1 - Math.cos(a)) * r + Math.sin(x * 26) * 0.012 * Math.min(1, past * 4));
    }
    pos.needsUpdate = true;
    const lift = MathUtils.smoothstep(st.shown, 0, 0.12), press = st.auto ? Math.max(0, 1 - st.wait * 5) : 0;
    tab.current!.position.set(edge + 0.1, SEAM + 0.14 + lift * 0.1, 0.1 + lift * 0.26 - press * 0.08);
    tab.current!.rotation.set(0, lift * -0.5, (still ? 0 : Math.sin(t * 2.6) * 0.05) + lift * 0.25);
    tab.current!.scale.setScalar(1 + (still || st.auto ? 0 : Math.max(0, Math.sin(t * 2.6)) * 0.05) + (st.over && !st.auto ? 0.1 : 0) - press * 0.12);
    if (st.gone) {
      top.current!.position.set(st.gone * 2.4, st.gone * 4.2 - st.gone * st.gone * 3, st.gone * 2.4);
      top.current!.rotation.set(st.gone * 3, 0, -st.gone * 4.4);
    }

    const after = (long: number) => (st.gone ? Math.max(0, 1 - st.gone / long) : 0), leak = Math.max(gather * 0.4, st.shown);
    glow.current!.scale.set(Math.max(0.001, st.shown) * W, 0.5 + st.shown * 0.5 + st.gone * 6, 1);
    glow.current!.position.x = -W / 2 + (W * st.shown) / 2;
    (glow.current!.material as MeshBasicMaterial).opacity = st.gone ? after(0.7) : Math.min(1, st.shown * 1.8);
    rays.current!.scale.setScalar(st.gone ? 1.1 + (1 - (1 - Math.min(1, st.gone)) ** 3) * 2.4 : leak * 0.95 + 0.001);
    if (st.gone) rays.current!.position.z = -1.7; // behind the cards
    rays.current!.rotation.z = t * 0.35 + st.gone * 0.5;
    rays.current!.children.forEach((r) => { ((r as Mesh).material as MeshBasicMaterial).opacity = (st.gone ? after(1.5) : leak) * 0.75; });
    // One soft flash, never a flicker.
    flash.current!.visible = ring.current!.visible = !!st.gone && !still;
    (flash.current!.material as MeshBasicMaterial).opacity = after(0.45) * 0.8;
    flash.current!.scale.setScalar(4 + st.gone * 14);
    ring.current!.scale.setScalar(0.4 + (1 - (1 - Math.min(1, st.gone / 0.8)) ** 3) * 5);
    (ring.current!.material as MeshBasicMaterial).opacity = after(0.8) * 0.8;
  });

  return (
    <group ref={root}>
      <mesh ref={shade} rotation-x={-Math.PI / 2} position={[0, 0.03, 0.4]}><planeGeometry args={[2.6, 1.3]} /><Fade colour="22,18,60" /></mesh>
      <group ref={rays} position={[0, 2.6, -0.1]}>
        {Array.from({ length: 16 }, (_, i) => (
          <mesh key={i} rotation-z={(i * Math.PI) / 8} scale-y={i % 2 ? 1 : 0.72}><Ray /><meshBasicMaterial vertexColors color={["#fff6c9", "#ffd1ec", "#c9f0ff"][i % 3]} transparent opacity={0} depthWrite={false} toneMapped={false} side={DoubleSide} /></mesh>
        ))}
      </group>
      <mesh ref={ring} position={[0, 2.5, 0.2]} visible={false}><ringGeometry args={[0.92, 1, 64]} /><meshBasicMaterial color="#fff3cf" transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={flash} position={[0, 2.4, 1.6]} visible={false}><planeGeometry /><Fade colour="255,250,236" /></mesh>
      <Shards st={st} />
      <group ref={all} onPointerDown={idle || shut ? undefined : (e) => { st.from = across(e); }} onPointerMove={move} onClick={shut ? () => { st.no = 0; } : idle ? undefined : rip}
        onPointerUp={() => { st.from = null; }} onPointerCancel={() => { st.from = null; }}
        onPointerOver={shut ? undefined : () => { st.over = true; document.body.style.cursor = "pointer"; }} onPointerOut={() => { st.over = false; st.from = null; document.body.style.cursor = ""; }}>
        <mesh geometry={parts.back}><Foil env={env} /></mesh>
        <mesh geometry={parts.front}><Foil map={map} env={env} /></mesh>
        <group ref={top}>
          <mesh geometry={parts.top} frustumCulled={false}><Foil map={map} env={env} /></mesh>
          <group ref={tab} visible={!shut}><Tab /></group>
        </group>
        <mesh ref={glow} position={[0, SEAM + 0.03, 0.12]}><planeGeometry /><GlowMaterial /></mesh>
      </group>
    </group>
  );
});

/** The tab at the end of the seam: a fat soft button that is part of the pack. */
function Tab() {
  const word = useMemo(() => canvas(256, 160, () => {}), []);
  useEffect(() => {
    const write = () => {
      const g = (word.image as HTMLCanvasElement).getContext("2d")!;
      g.clearRect(0, 0, 256, 160);
      g.fillStyle = "#16121d";
      g.font = '700 118px "Familjen Grotesk", sans-serif';
      g.letterSpacing = "-4px";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("Rip", 126, 84);
      word.needsUpdate = true;
    };
    write();
    void document.fonts?.load('700 118px "Familjen Grotesk"').then(write);
    return () => word.dispose();
  }, [word]);
  return (
    <>
      <group scale-z={0.42}><RoundedBox args={[0.72, 0.42, 0.41]} radius={0.2} smoothness={8} castShadow><meshPhysicalMaterial color="#ffd23f" emissive="#ffb400" emissiveIntensity={0.42} roughness={0.35} clearcoat={0.8} clearcoatRoughness={0.2} toneMapped={false} /></RoundedBox></group>
      <mesh position-z={0.09}><planeGeometry args={[0.56, 0.35]} /><meshBasicMaterial map={word} transparent toneMapped={false} depthWrite={false} /></mesh>
    </>
  );
}

const COUNT = 190, TEARING = 60, FOIL = ["#ff9fd8", "#c4adff", "#8fe3f7", "#ffe588", "#ff9d85", "#ffffff"].map((c) => new Color(c));
/** Bits of foil: some fly off as it tears, the rest when it bursts. Each one's path depends only on its age. */
function Shards({ st }: { st: { shown: number; gone: number } }) {
  const mesh = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const bits = useMemo(() => Array.from({ length: COUNT }, (_, i) => {
    const r = Math.random, way = r() * Math.PI * 2, fast = 1.6 + r() * 5.4, early = i < TEARING;
    return { early, at: i / TEARING, age: -1, x: early ? 0 : (r() - 0.5) * W, vx: early ? (r() - 0.3) * 2.4 : Math.cos(way) * fast * 0.8, vy: early ? 1 + r() * 2.6 : 1.6 + Math.abs(Math.sin(way)) * fast, vz: 0.4 + r() * 2.2, spin: 4 + r() * 12, turn: r() * 6, size: 0.035 + r() * 0.075 };
  }), []);
  useEffect(() => { bits.forEach((_, i) => mesh.current!.setColorAt(i, FOIL[i % FOIL.length])); mesh.current!.instanceColor!.needsUpdate = true; }, [bits]);
  useFrame((_, dt) => {
    const m = mesh.current!;
    m.visible = !calm() && (st.shown > 0.02 || st.gone > 0) && st.gone < 4;
    if (!m.visible) return;
    bits.forEach((b, i) => {
      if (b.age < 0 && (b.early ? st.shown > b.at : st.gone > 0)) { b.age = 0; if (b.early) b.x = -W / 2 + W * st.shown; }
      if (b.age >= 0) b.age += Math.min(dt, 0.05);
      const a = Math.max(0, b.age), air = (1 - Math.exp(-a * 1.7)) / 1.7; // thrown hard, then it floats down
      o.position.set(b.x + b.vx * air + Math.sin(a * 3 + b.turn) * 0.1 * Math.min(1, a), 2.75 + b.vy * air - 0.75 * a * a, 0.75 + b.vz * air);
      o.rotation.set(b.turn + a * b.spin, b.turn * 2 + a * b.spin * 0.7, b.turn);
      o.scale.set(b.size, b.size * 1.6, 1).multiplyScalar(b.age < 0 ? 0.0001 : Math.max(0.0001, Math.min(1, (3.6 - a) * 2)));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false} visible={false}><planeGeometry /><meshStandardMaterial side={DoubleSide} metalness={0.25} roughness={0.3} emissive="#ffffff" emissiveIntensity={0.12} /></instancedMesh>;
}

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
    b.setAttribute("color", new BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0]), 4)); // fades out along its length
    return b;
  }, []);
  return <primitive object={g} attach="geometry" />;
}
function GlowMaterial() {
  const map = useMemo(() => canvas(64, 128, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, "rgba(255,240,190,0)");
    l.addColorStop(0.5, "rgba(255,252,235,1)");
    l.addColorStop(1, "rgba(255,240,190,0)");
    g.fillStyle = l;
    g.fillRect(0, 0, 64, 128);
    // No hard ends.
    const ends = g.createLinearGradient(0, 0, 64, 0);
    ends.addColorStop(0, "rgba(0,0,0,.5)");
    ends.addColorStop(0.15, "#000");
    ends.addColorStop(0.7, "#000");
    ends.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = ends;
    g.fillRect(0, 0, 64, 128);
  }), []);
  return <meshBasicMaterial map={map} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />;
}
