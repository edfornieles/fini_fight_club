/** The pack. You rip it with your finger, and each Fini steps out of its card. */
import { useEffect, useMemo, useRef, useState } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, type Group, MathUtils, type Mesh, type MeshBasicMaterial,
  Plane, Raycaster, ShaderMaterial, Shape, SRGBColorSpace, Vector2, Vector3,
} from "three";
import { Actor, type ActorApi } from "./Actor";
import { Bursts, type BurstApi } from "./Bursts";
import { Camera } from "./camera";
import { CHEER, WAVE } from "./clips";
import { FAMILY, rarity } from "./families";
import { byId } from "./game";
import { haptic } from "./native";
import { sound } from "./sound";

const W = 1.9, H = 2.7, SEAM = 0.98, COLS = 48;

function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, inner = 0.46) {
  g.beginPath();
  for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin((i * Math.PI) / 5) * r * (i % 2 ? inner : 1), y - Math.cos((i * Math.PI) / 5) * r * (i % 2 ? inner : 1));
  g.closePath();
}

const wrapper = (count: number) => canvas(760, 1080, (g) => {
  const bg = g.createLinearGradient(0, 0, 760, 1080);
  [["#ff8cc6", 0], ["#b79bff", 0.38], ["#6fd3ff", 0.7], ["#9af0c8", 1]].forEach(([c, p]) => bg.addColorStop(p as number, c as string));
  g.fillStyle = bg;
  g.fillRect(0, 0, 760, 1080);
  g.save();
  g.translate(380, 590);
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    g.fillStyle = "rgba(255,255,255,.16)";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-52, -900);
    g.lineTo(52, -900);
    g.fill();
  }
  g.restore();
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + ((i * 7) % 10) / 22})`;
    star(g, (i * 197) % 760, 190 + ((i * 331) % 860), 5 + ((i * 13) % 14));
    g.fill();
  }
  // Crimped ends.
  for (const y of [0, 1018]) for (let x = 0; x < 760; x += 14) { g.fillStyle = x % 28 ? "rgba(255,255,255,.34)" : "rgba(70,40,120,.16)"; g.fillRect(x, y, 14, 62); }
  g.setLineDash([16, 12]);
  g.lineWidth = 5;
  g.strokeStyle = "rgba(255,255,255,.95)";
  g.beginPath();
  g.moveTo(0, 150);
  g.lineTo(760, 150);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.font = "600 34px Fredoka";
  g.fillText("rip here", 380, 122);
  g.shadowColor = "rgba(80,40,130,.35)";
  g.shadowBlur = 0;
  g.shadowOffsetY = 12;
  g.fillStyle = "#ffe27a";
  star(g, 380, 600, 236, 0.62);
  g.lineJoin = "round";
  g.lineWidth = 46;
  g.strokeStyle = "#fff";
  g.stroke();
  g.shadowColor = "transparent";
  g.fill();
  g.lineWidth = 26;
  g.strokeStyle = "#ffe27a";
  g.stroke();
  // A small face, so the pack already feels like somebody.
  g.fillStyle = "#3a2b4d";
  g.fillRect(296, 566, 36, 36);
  g.fillRect(428, 566, 36, 36);
  g.lineWidth = 14;
  g.lineCap = "round";
  g.strokeStyle = "#3a2b4d";
  g.beginPath();
  g.moveTo(352, 624);
  g.quadraticCurveTo(380, 652, 408, 624);
  g.stroke();
  g.fillStyle = "#ff9cb0";
  g.fillRect(256, 616, 44, 24);
  g.fillRect(460, 616, 44, 24);
  g.font = "700 210px Fredoka";
  g.lineWidth = 36;
  g.strokeStyle = "#7c5bd6";
  g.strokeText("fini", 380, 386);
  g.fillStyle = "#fff";
  g.fillText("fini", 380, 386);
  g.font = "600 46px Fredoka";
  g.fillText(`${count} ${count === 1 ? "friend" : "friends"} inside`, 380, 950);
});

/** A sheet that follows the pack's puffed-up shape, between two heights. */
function sheet(y0: number, y1: number, side: 1 | -1) {
  const rows = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= COLS; c++) {
    const u = c / COLS, y = y0 + ((y1 - y0) * r) / rows, v = (y + H / 2) / H;
    const puff = Math.sin(Math.PI * u) ** 0.55 * Math.min(1, Math.sin(Math.PI * MathUtils.clamp((v - 0.055) / 0.89, 0, 1)) * 1.7) * 0.2;
    pos.push((u - 0.5) * W, y, side * (puff + 0.004 + Math.sin(u * 31 + v * 17) * 0.006 * Math.min(1, puff * 9)));
    uv.push(side > 0 ? u : 1 - u, v);
    if (r < rows && c < COLS) { const a = r * (COLS + 1) + c, b = a + COLS + 1; idx.push(...(side > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const Foil = ({ map }: { map: CanvasTexture }) => (
  <meshPhysicalMaterial map={map} metalness={0.42} roughness={0.27} iridescence={1} iridescenceIOR={1.5} iridescenceThicknessRange={[180, 520]} envMapIntensity={1.15} side={DoubleSide} />
);

function Pack({ count, onOpen, say }: { count: number; onOpen: () => void; say: (s: string) => void }) {
  const map = useMemo(() => wrapper(count), [count]);
  const parts = useMemo(() => ({ front: sheet(-H / 2, SEAM, 1), back: sheet(-H / 2, H / 2, -1), top: sheet(SEAM, H / 2, 1) }), []);
  const rest = useMemo(() => (parts.top.attributes.position.array as Float32Array).slice(), [parts]);
  const all = useRef<Group>(null), top = useRef<Mesh>(null), glow = useRef<Mesh>(null), rays = useRef<Group>(null);
  const st = useRef({ from: null as number | null, dir: 1, torn: 0, shown: 0, tick: 0, gone: 0, tilt: new Vector2(), nudge: 0 }).current;
  useEffect(() => () => { map.dispose(); Object.values(parts).forEach((p) => p.dispose()); }, [map, parts]);

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (st.gone) return;
    const p = all.current!.worldToLocal(e.point.clone());
    if (p.y < 0.45) { // held too low: show where
      st.nudge = 1;
      say("Rip along the top");
      sound.tap();
      return;
    }
    if (st.from === null) { st.from = p.x; st.dir = p.x > 0 ? -1 : 1; }
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const drag = (e: ThreeEvent<PointerEvent>) => {
    st.tilt.set(e.pointer.x, e.pointer.y);
    if (st.from === null || st.gone || !e.buttons) return;
    const x = all.current!.worldToLocal(e.point.clone()).x, along = MathUtils.clamp(((x - st.from) * st.dir) / (W * 0.82), 0, 1);
    if (along <= st.torn) return;
    st.torn = along;
    if (along - st.tick > 0.045) {
      st.tick = along;
      sound.rip(along);
      haptic("tick");
    }
    if (along > 0.86) open();
  };
  function open() {
    if (st.gone) return;
    st.torn = 1; say(" ");
    st.gone = 0.001;
    sound.burst();
    haptic("heavy");
    setTimeout(onOpen, 950);
  }

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = all.current!, t = clock.elapsedTime;
    st.shown += (st.torn - st.shown) * Math.min(1, d * 22);
    st.nudge = Math.max(0, st.nudge - d * 1.8);
    if (st.gone) st.gone += d;
    const drop = Math.max(0, st.gone - 0.32);
    g.position.y = -0.05 + Math.sin(t * 1.4) * 0.05 - drop * drop * 12;
    g.rotation.y += (st.tilt.x * 0.35 + Math.sin(t * 0.8) * 0.14 - g.rotation.y) * d * 6;
    g.rotation.x += (-st.tilt.y * 0.16 - g.rotation.x) * d * 6;
    g.rotation.z = Math.sin(t * 40) * 0.018 * (st.from !== null && !st.gone ? st.shown : 0) + Math.sin(st.nudge * 22) * 0.05 * st.nudge;
    const s = 1 + (st.gone ? 0.08 * Math.sin(Math.min(1, st.gone * 6) * Math.PI) : 0);
    g.scale.setScalar(s);

    // The torn part peels up and curls away from the seam, following your finger.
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
    const light = glow.current!.material as MeshBasicMaterial;
    glow.current!.scale.set(Math.max(0.001, st.shown) * W, 0.5 + st.gone * 5, 1);
    glow.current!.position.x = st.dir * (-W / 2 + (W * st.shown) / 2);
    light.opacity = Math.min(1, st.shown * 1.6) * (st.gone ? Math.max(0, 1 - st.gone * 1.1) : 0.9);
    rays.current!.scale.setScalar(st.gone ? 1 + st.gone * 3 : st.shown * 0.8 + 0.001);
    rays.current!.rotation.z = t * 0.35;
    rays.current!.children.forEach((r) => { ((r as Mesh).material as MeshBasicMaterial).opacity = (st.gone ? Math.max(0, 1 - st.gone) : st.shown) * 0.75; });
  });

  return (
    <>
      <group ref={rays} position={[0, 0.85, -0.45]}>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} rotation-z={(i * Math.PI) / 6}><Ray /><meshBasicMaterial vertexColors color={i % 2 ? "#fff6c9" : "#ffd1ec"} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} /></mesh>
        ))}
      </group>
      <group ref={all} onPointerDown={down} onPointerMove={drag}>
        <mesh geometry={parts.back}><Foil map={map} /></mesh>
        <mesh geometry={parts.front}><Foil map={map} /></mesh>
        <mesh ref={top} geometry={parts.top} frustumCulled={false}><Foil map={map} /></mesh>
        <mesh ref={glow} position={[0, SEAM + 0.03, 0.12]}><planeGeometry /><GlowMaterial /></mesh>
        <mesh position-z={0.3} visible={false}><planeGeometry args={[W * 1.6, H * 1.1]} /></mesh>
      </group>
    </>
  );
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

// ------------------------------------------------------------------ cards

const CW = 2.05, CH = 2.95;
function cardFace(id: number) {
  const f = byId.get(id)!, fam = FAMILY[f.family], r = rarity(f), c = new Color(fam.color);
  const css = (l: number) => `#${c.clone().lerp(new Color("#ffffff"), l).getHexString()}`;
  return canvas(820, 1180, (g) => {
    const edge = g.createLinearGradient(0, 0, 820, 1180);
    if (r.stars >= 5) ["#ffe27a", "#fff8dc", "#f7b733", "#fff1b0", "#ffcf4d"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else if (r.stars === 4) ["#ff9cd6", "#ffe8a3", "#9af0c8", "#8fd0ff", "#c9a7ff"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else if (r.stars === 3) ["#dff3ff", "#9ed8ff", "#f4fbff", "#8fc6f4", "#e2f4ff"].forEach((k, i) => edge.addColorStop(i / 4, k));
    else { edge.addColorStop(0, "#ffffff"); edge.addColorStop(1, css(0.7)); }
    g.fillStyle = edge;
    g.fillRect(0, 0, 820, 1180);
    const sky = g.createRadialGradient(410, 520, 40, 410, 560, 720);
    sky.addColorStop(0, css(0.62));
    sky.addColorStop(0.55, css(0.4));
    sky.addColorStop(1, css(0.12));
    g.fillStyle = sky;
    g.beginPath();
    g.roundRect(36, 36, 748, 1108, 46);
    g.fill();
    g.save();
    g.clip();
    g.translate(410, 560);
    for (let i = 0; i < 20; i++) {
      g.rotate(Math.PI / 10);
      g.fillStyle = "rgba(255,255,255,.2)";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-58, -1000);
      g.lineTo(58, -1000);
      g.fill();
    }
    g.restore();
    g.fillStyle = "rgba(255,255,255,.93)";
    g.beginPath();
    g.roundRect(70, 904, 680, 206, 40);
    g.fill();
    g.textAlign = "center";
    g.fillStyle = "#3a2b4d";
    g.font = "700 96px Fredoka";
    g.fillText(f.name, 410, 998);
    g.font = "500 40px Fredoka";
    g.fillStyle = "#6d5c80";
    g.fillText(`${fam.name} · ${f.clan}`, 410, 1064, 640);
    g.fillStyle = "rgba(255,255,255,.93)";
    g.beginPath();
    g.roundRect(70, 70, 88 + r.stars * 50, 82, 41);
    g.fill();
    for (let i = 0; i < r.stars; i++) {
      g.fillStyle = r.stars >= 4 ? "#f2a516" : "#8d7aa5";
      star(g, 138 + i * 50, 113, 23);
      g.fill();
    }
  });
}
const cardBack = () => canvas(820, 1180, (g) => {
  const bg = g.createLinearGradient(0, 0, 820, 1180);
  bg.addColorStop(0, "#b79bff");
  bg.addColorStop(1, "#6fbcf0");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 820, 1180);
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(36, 36, 748, 1108, 46);
  g.fill();
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.14 + (i % 5) * 0.06})`; star(g, 80 + (Math.abs(Math.sin(i * 91.7) * 9973) % 660), 80 + (Math.abs(Math.sin(i * 47.3) * 7919) % 1020), 9 + (i % 4) * 7); g.fill(); }
  g.textAlign = "center";
  g.fillStyle = "#fff";
  g.font = "700 230px Fredoka";
  g.fillText("fini", 410, 660);
});

/** Shine that slides across a card as it tilts. Rarer cards get a rainbow. */
const shine = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: { tilt: { value: new Vector2() }, stars: { value: 1 }, time: { value: 0 } },
  vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `varying vec2 v;uniform vec2 tilt;uniform float stars,time;
    vec3 rainbow(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
    float sparkle(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);return smoothstep(.16,.0,length(f))*pow(max(0.,sin(h*40.+time*2.+tilt.x*9.)),12.);}
    void main(){
      float d=v.x*.8+v.y*.55-tilt.x*1.3+tilt.y*.8;
      float band=smoothstep(.16,0.,abs(fract(d*.7+.2)-.5)-.02);
      vec3 c=vec3(band*.16);
      if(stars>2.5){c+=rainbow(d*1.5+sin(v.y*9.)*.05)*(.10+.05*(stars-3.))*(.45+band);c+=vec3(1.,.96,.85)*sparkle(v*vec2(13.,18.))*.9;}
      gl_FragColor=vec4(c,1.);
    }`,
});

function Card({ id, up, tilt }: { id: number; up: boolean; tilt: Vector2 }) {
  const box = useRef<Group>(null), flip = useRef({ a: 0, y: -3.4 }).current;
  const art = useMemo(() => ({ face: cardFace(id), back: cardBack(), shine: shine() }), [id]);
  const shape = useMemo(() => {
    const s = new Shape(), r = 0.13, w = CW / 2, h = CH / 2;
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 6 }), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + 0.5, p.getY(i) / CH + 0.5);
    return g;
  }, []);
  useEffect(() => () => { art.face.dispose(); art.back.dispose(); art.shine.dispose(); shape.dispose(); }, [art, shape]);
  const stars = rarity(byId.get(id)!).stars;
  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), g = box.current!;
    flip.a += ((up ? Math.PI : 0) - flip.a) * Math.min(1, d * 7);
    flip.y += (0 - flip.y) * Math.min(1, d * 6.5);
    g.position.set(0, flip.y + Math.sin(clock.elapsedTime * 1.3) * 0.03, Math.sin(flip.a) * 0.6 - (up ? 0.55 * (flip.a / Math.PI) : 0));
    g.rotation.set(-tilt.y * 0.2, Math.PI + flip.a + tilt.x * 0.32 + (up ? 0 : Math.sin(clock.elapsedTime * 1.7) * 0.1), Math.sin(flip.a) * 0.12);
    art.shine.uniforms.tilt.value.set(tilt.x + Math.sin(clock.elapsedTime * 0.7) * 0.18, tilt.y);
    art.shine.uniforms.time.value = clock.elapsedTime;
    art.shine.uniforms.stars.value = stars;
  });
  return (
    <group ref={box}>
      <mesh geometry={shape}><meshBasicMaterial map={art.face} toneMapped={false} /></mesh>
      <mesh geometry={shape} position-z={0.012} material={art.shine} />
      <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.002}><meshBasicMaterial map={art.back} toneMapped={false} /></mesh>
    </group>
  );
}

/** Softboxes for the foil to reflect. Only while the pack is there: they would bleach the Finis. */
const Studio = () => (
  <Environment resolution={128} frames={1}>
    <color attach="background" args={["#cdbcf5"]} />
    <Lightformer intensity={4} position={[0, 4, 5]} scale={[9, 1.2, 1]} color="#ffffff" />
    <Lightformer intensity={2.6} position={[-5, 0, 4]} rotation-y={0.9} scale={[1.2, 9, 1]} color="#ffd1ec" />
    <Lightformer intensity={2.6} position={[5, 0, 4]} rotation-y={-0.9} scale={[1.2, 9, 1]} color="#c9f0ff" />
    <Lightformer intensity={1.6} position={[0, -4, 4]} scale={[9, 1.6, 1]} color="#fff0c4" />
  </Environment>
);

const ray = new Raycaster(), ahead = new Plane(new Vector3(0, 0, 1), -1.4), eye = new Vector3();

/** Sealed, then one card at a time. `onCard` says which is up, so the words can follow. */
export function PackScene({ ids, step, up, onOpen, onTap, say }: {
  ids: number[]; step: number; up: boolean; onOpen: () => void; onTap: () => void; say: (s: string) => void;
}) {
  const tilt = useRef(new Vector2()).current, burst = useRef<BurstApi>(null), actor = useRef<ActorApi>(null), stand = useRef<Group>(null), backdrop = useRef<Mesh>(null);
  const [out, setOut] = useState(false);
  const { camera } = useThree();
  const id = step >= 0 ? ids[step] : 0, fini = byId.get(id), r = fini && rarity(fini), pop = useRef(0);
  const sky = useMemo(() => canvas(512, 1024, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 1024);
    [["#5a49cf", 0], ["#a17bea", 0.4], ["#ff9cc9", 0.75], ["#ffd9b8", 1]].forEach(([c, p]) => l.addColorStop(p as number, c as string));
    g.fillStyle = l;
    g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + (i % 6) * 0.1})`; star(g, Math.abs(Math.sin(i * 73.1) * 8111) % 512, Math.abs(Math.sin(i * 31.9) * 9001) % 900, 1.5 + (i % 4) * 1.4); g.fill(); }
  }), []);
  useEffect(() => { setOut(false); pop.current = 0; }, [id]);
  useEffect(() => {
    if (!up || !r) return;
    sound.reveal(r.stars);
    haptic(r.stars >= 4 ? "heavy" : "click");
    burst.current?.("star", new Vector3(0, 0.3, 0.6), 8 + r.stars * 5, 1.1 + r.stars * 0.12);
    if (r.stars >= 4) burst.current?.("confetti", new Vector3(0, 1.3, 0.6), 34, 1.5);
    const t = setTimeout(() => setOut(true), 260);
    return () => clearTimeout(t);
  }, [up, r]);

  useFrame(({ pointer, clock }, dt) => {
    const d = Math.min(dt, 0.05);
    tilt.lerp(pointer, Math.min(1, d * 5));
    pop.current = out ? Math.min(1, pop.current + d * 2.4) : 0;
    const u = pop.current, back = u <= 0 ? 0.001 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
    stand.current?.scale.setScalar(Math.max(0.001, back * 0.86));
    if (stand.current) stand.current.rotation.y = tilt.x * 0.3 + (1 - u) * 2.6;
    ray.setFromCamera(pointer, camera);
    if (ray.ray.intersectPlane(ahead, eye)) actor.current?.look(out ? eye : null);
    if (backdrop.current) backdrop.current.position.x = Math.sin(clock.elapsedTime * 0.1) * 0.6;
  });

  return (
    <>
      <Camera at={[0, 0.1, 6.4]} look={[0, 0, 0]} across={2.75} sway={0.03} />
      <mesh ref={backdrop} position-z={-9} raycast={() => null}><planeGeometry args={[26, 34]} /><meshBasicMaterial map={sky} toneMapped={false} fog={false} /></mesh>
      <hemisphereLight args={["#f4f0ff", "#e8c4e4", 1.25]} />
      <directionalLight position={[2.5, 5, 6]} intensity={2} color="#fff6e8" />
      <directionalLight position={[-4, 2, -3]} intensity={1.6} color="#bfe0ff" />
      {step < 0 ? <><Studio /><Pack count={ids.length} onOpen={onOpen} say={say} /></> : (
        <group>
          {/* Tap anywhere to turn it over: a card still sliding in is easy to miss. */}
          {!up && <mesh position-z={1.2} onPointerDown={onTap}><planeGeometry args={[12, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
          <Card key={id} id={id} up={up} tilt={tilt} />
          {/* The next Fini is loaded while its card is still face down. */}
          <group ref={stand} position={[0, -0.6, 0.55]} scale={0.001}>
            <Actor ref={actor} fini={id} mood={r && r.stars >= 4 ? "thrilled" : "happy"} onReady={() => { if (up) void actor.current?.act(r && r.stars >= 4 ? CHEER : WAVE); }} />
          </group>
        </group>
      )}
      <Bursts ref={burst} />
    </>
  );
}
