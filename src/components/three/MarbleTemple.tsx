/** Medusa's place: a marble temple on a headland, torches lit inside, and the sea a long way down behind it. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import {
  BoxGeometry, BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, type Group, LatheGeometry, RepeatWrapping, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type DayPart, isDark } from "../../lib/dayparts";
import { calm, draw, FloorShadow, glow, Halo, Sky, turned, useDrawn } from "./diorama";
import { PLINTH } from "../party/plinth";
import { hang, noise, paintedSky, paintSky, paintTint } from "./PaintedMeadow";

type Tones = [dark: string, mid: string, light: string];
const MARBLE: Tones = ["#a98fae", "#f0dccf", "#fffaf0"], INSIDE: Tones = ["#2c2148", "#43305f", "#5d437a"], GOLD: Tones = ["#a8622a", "#f0ac3c", "#ffeaa0"];
const SUN = new Vector3(-0.5, 0.75, 0.6).normalize();

/** Lit by hand, like everything else in these worlds. `y` darkens towards the foot. */
function lit(source: BufferGeometry, [dark, mid, light]: Tones, at: [number, number, number] = [0, 0, 0], shade?: (p: Vector3) => number) {
  const g = source.index ? source.toNonIndexed() : source, pos = g.attributes.position, nor = g.attributes.normal, out = new Float32Array(pos.count * 3);
  if (g !== source) source.dispose();
  const n = new Vector3(), p = new Vector3(), c = new Color(), [a, b, d] = [dark, mid, light].map((t) => new Color(t));
  for (let i = 0; i < pos.count; i++) {
    const k = n.fromBufferAttribute(nor, i).dot(SUN) + (shade?.(p.fromBufferAttribute(pos, i)) ?? 0);
    c.copy(a).lerp(b, Math.min(1, Math.max(0, k * 1.5 + 0.35))).lerp(d, Math.min(1, Math.max(0, (k - 0.4) * 1.9)));
    c.toArray(out, i * 3);
  }
  g.setAttribute("color", new BufferAttribute(out, 3));
  g.deleteAttribute("uv");
  return g.translate(...at);
}
const block = (w: number, h: number, d: number, at: [number, number, number], tones = MARBLE) => lit(new BoxGeometry(w, h, d), tones, at);

const FLUTES = 18;
/** A fluted column, a little fuller in the middle, with a cushion and a slab on top. */
function column(h: number, r: number, at: [number, number, number], broken = false) {
  const g = new LatheGeometry(Array.from({ length: 13 }, (_, i) => new Vector2(r * (1 - 0.2 * (i / 12) ** 1.7), (i / 12) * h)), FLUTES * 6), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), k = 1 - 0.085 * Math.abs(Math.cos((a * FLUTES) / 2)) ** 0.7, top = broken && pos.getY(i) > h - 0.01;
    pos.setXYZ(i, x * k, top ? h - 0.28 + Math.sin(a * 2 + 1) * 0.26 : pos.getY(i), z * k);
  }
  g.computeVertexNormals();
  const parts = [lit(g, MARBLE, at)], [x, y, z] = at;
  if (broken) parts.push(lit(new SphereGeometry(r * 0.8, 20, 8).scale(1, 0.3, 1), MARBLE, [x, y + h - 0.3, z]));
  else parts.push(
    lit(new LatheGeometry([[0.8, 0], [0.86, 0.05], [1.26, 0.26], [1.3, 0.34], [0, 0.34]].map(([u, v]) => new Vector2(u * r, v)), 40), MARBLE, [x, y + h, z]),
    block(r * 2.75, 0.2, r * 2.75, [x, y + h + 0.44, z]),
  );
  return parts;
}

/** Two snakes curling away from an egg: carved over the door. */
function carving(y: number, z: number) {
  const snake = (d: number) => {
    const path = Array.from({ length: 34 }, (_, i) => {
      const u = i / 33, a = u * Math.PI * 3.6 + 2.6, r = 0.42 - u * 0.31;
      return u < 0.12 ? new Vector3(d * (0.5 + u * 2.2), -0.36 + Math.sin(u * 26) * 0.05, 0) : new Vector3(d * (1.18 + Math.cos(a) * r), 0.04 + Math.sin(a) * r, u * 0.06);
    });
    return lit(new TubeGeometry(new CatmullRomCurve3(path), 90, 0.075, 8), GOLD, [0, y, z]);
  };
  return [snake(-1), snake(1), lit(new SphereGeometry(0.3, 28, 18).scale(1, 1.25, 0.6), GOLD, [0, y + 0.04, z])];
}

const STEPS = 3, FLOOR = STEPS * 0.26, TALL = 4.7, FRONT = -9.4, POSTS = [-5.1, -3.35, -1.75, 1.75, 3.35, 5.1];
function build() {
  const top = FLOOR + TALL + 0.54, wide = 11.9, parts: BufferGeometry[] = [];
  for (let i = 0; i < STEPS; i++) parts.push(block(13.6 - i * 0.7, 0.26, 7 - i * 0.7, [0, 0.13 + i * 0.26, FRONT - 1.9]));
  parts.push(block(11.2, TALL + 0.5, 0.3, [0, FLOOR + TALL / 2, FRONT - 2.6], INSIDE), block(11.2, 0.04, 2.6, [0, FLOOR + 0.02, FRONT - 1.3], INSIDE));
  // The way in, taller than anyone who lives here needs.
  parts.push(block(3, 4.1, 0.12, [0, FLOOR + 2.05, FRONT - 2.44], ["#8a4a3a", "#e08a4a", "#ffc76a"]), block(2.5, 3.85, 0.12, [0, FLOOR + 1.92, FRONT - 2.38], ["#120b26", "#1d1238", "#271a48"]));
  for (const x of POSTS) parts.push(...column(TALL, 0.46, [x, FLOOR, FRONT]));
  parts.push(block(wide, 0.5, 1.5, [0, top + 0.25, FRONT]), block(wide - 0.1, 0.62, 1.4, [0, top + 0.81, FRONT], ["#5b4a9a", "#6f63bd", "#8f8be0"]), block(wide + 0.5, 0.2, 1.8, [0, top + 1.22, FRONT]));
  // Along the band: threes of upright bars, with a gold coin between.
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 1.42;
    for (const d of [-0.17, 0, 0.17]) parts.push(block(0.12, 0.62, 0.12, [x + d, top + 0.81, FRONT + 0.72]));
    if (i < 8) parts.push(lit(new SphereGeometry(0.17, 18, 10).scale(1, 1, 0.4), GOLD, [x + 0.71, top + 0.81, FRONT + 0.72]));
  }
  const gable = (w: number, h: number, deep: number, tones: Tones, y: number, z: number) => {
    const s = new Shape([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(0, h)]);
    return lit(new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), tones, [0, y, z]);
  };
  const eaves = top + 1.32;
  parts.push(gable(wide + 0.7, 2.2, 1.5, MARBLE, eaves, FRONT - 0.75), gable(wide - 1.7, 1.66, 0.1, ["#4b3c86", "#5d50a6", "#7a70c8"], eaves + 0.16, FRONT + 0.72));
  parts.push(...carving(eaves + 0.72, FRONT + 0.86));
  for (const [x, y] of [[0, eaves + 2.2], [-6.1, eaves + 0.1], [6.1, eaves + 0.1]]) parts.push(lit(new SphereGeometry(0.3, 20, 14).scale(1, 1.3, 1), GOLD, [x, y + 0.2, FRONT]));
  for (const d of [-1, 1]) {
    const x = d * PLINTH.x, { z, h } = PLINTH;
    parts.push(block(1.5, 0.16, 1.5, [x, 0.08, z]), block(1.2, h - 0.3, 1.2, [x, h / 2, z]), block(1.4, 0.16, 1.4, [x, h - 0.08, z]));
  }
  // Older than anybody remembers, and it shows.
  parts.push(...column(1.7, 0.44, [-5.3, 0, -5.6], true), ...column(2.6, 0.44, [5.4, 0, -5.4], true));
  const fallen = lit(new LatheGeometry([[0, 0], [0.42, 0], [0.42, 1.2], [0, 1.2]].map(([u, v]) => new Vector2(u, v)), 32).rotateZ(Math.PI / 2).rotateY(0.5), MARBLE, [4.6, 0.4, -2.9]);
  parts.push(fallen);
  const all = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return all;
}

/** Sea, islands, and a line of cypresses along the edge. */
function paintCoast(phase: DayPart) {
  const { c, g, W, H, horizon, rng } = paintSky(phase), sky = paintedSky(phase), dark = isDark(phase);
  const mix = (a: string, b: string, k: number) => "#" + new Color(a).lerp(new Color(b), k).getHexString();
  const sea = g.createLinearGradient(0, horizon - 40, 0, horizon + 70), deep = dark ? "#2d3f86" : "#4a7fc0";
  sea.addColorStop(0, mix(deep, sky[2], 0.55));
  sea.addColorStop(1, deep);
  g.fillStyle = sea;
  g.fillRect(0, horizon - 40, W, H);
  for (const [x, w, h] of [[420, 330, 96], [900, 170, 60], [1500, 260, 84], [2640, 300, 104], [3050, 150, 52], [3620, 360, 90]]) {
    g.beginPath();
    g.moveTo(x - w, horizon - 36);
    for (let u = -1; u <= 1.001; u += 0.04) g.lineTo(x + u * w, horizon - 36 - (1 - u * u) * h * (0.6 + noise(u * 3 + x, 2) * 0.7));
    g.fillStyle = mix(deep, sky[2], 0.42);
    g.fill();
  }
  g.fillStyle = dark ? "#d9e4ff" : "#fff6d8";
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = rng.range(0.15, 0.6);
    g.fillRect(rng.range(0, W), horizon - 32 + rng.next() ** 1.6 * 80, rng.range(14, 70), 2);
  }
  g.globalAlpha = 1;
  const land = dark ? "#574a82" : "#c9a488", tree = dark ? "#26305c" : "#4f7263";
  g.fillStyle = land;
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) g.lineTo(x, horizon + 34 - noise(x / 190, 8) * 26);
  g.lineTo(W, H);
  g.fill();
  for (let x = 30; x < W; x += rng.range(34, 150)) {
    const h = rng.range(90, 210), w = h * 0.13, y = horizon + 30;
    for (const [k, colour] of [[1, tree], [0.6, mix(tree, sky[1], 0.28)]] as const) {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(x - (1 - k) * w, y - h * (0.4 + k * 0.6));
      g.bezierCurveTo(x + w * k, y - h * 0.6, x + w * k * 1.2, y - h * 0.1, x, y);
      g.bezierCurveTo(x - w * 1.2, y - h * 0.1, x - w, y - h * 0.6, x - (1 - k) * w, y - h * (0.4 + k * 0.6));
      g.fill();
    }
  }
  return hang(c);
}

/** Worn paving. Its joints run to the temple, so you can see how far there is to go. */
const paving = () => {
  const t = draw(512, (g, s) => {
    g.fillStyle = "#c9ab9c";
    g.fillRect(0, 0, s, s);
    const n = 2, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const tone = noise(i * 5.3 + 2, j * 3.7 + 1);
      g.fillStyle = "#" + new Color("#e2c6b2").lerp(new Color("#fff0dc"), tone).getHexString();
      g.beginPath();
      g.roundRect(i * w + 5, j * w + 5, w - 10, w - 10, 16);
      g.fill();
      g.strokeStyle = "#ffffff70";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(i * w + 16, j * w + w - 24); g.lineTo(i * w + 16, j * w + 16); g.lineTo(i * w + w - 24, j * w + 16);
      g.stroke();
      g.strokeStyle = "#b8968a55";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(i * w + w * (0.3 + tone * 0.4), j * w + 12);
      g.quadraticCurveTo(i * w + w * 0.6, j * w + w * 0.4, i * w + w * (0.35 + tone * 0.3), j * w + w * 0.62);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(44, 26);
  t.anisotropy = 8;
  return t;
};

const TORCHES: [number, number, number][] = [[-2.55, 0, -7.1], [2.55, 0, -7.1]];
/** Bowls of fire either side of the steps. The flames sway; they never flash. */
function Torches({ dark }: { dark: boolean }) {
  const warm = useDrawn(() => glow("#fff1b0", "#ff8a2e88")), fires = useRef<(Group | null)[]>([]), still = useMemo(calm, []);
  const [bowl, flame] = useMemo(() => [
    turned([[0.42, 0], [0.36, 0.12], [0.13, 0.3], [0.1, 1.2], [0.2, 1.36], [0.5, 1.56], [0.56, 1.74], [0.46, 1.74], [0, 1.6]], ["#6b3a2a", "#c47a35", "#ffdf8e"]),
    turned([[0, 0], [0.24, 0.1], [0.3, 0.3], [0.2, 0.62], [0.07, 0.92], [0, 1.1]], ["#ff7a24", "#ffb73a", "#fff2a8"]),
  ], []);
  useEffect(() => () => { bowl.dispose(); flame.dispose(); }, [bowl, flame]);
  useFrame(({ clock }) => {
    if (still) return;
    fires.current.forEach((f, i) => {
      const t = clock.elapsedTime * 3.2 + i * 2;
      f?.scale.set(1 + Math.sin(t * 1.3) * 0.07, 1 + Math.sin(t) * 0.12, 1);
      if (f) f.rotation.z = Math.sin(t * 0.8) * 0.09;
    });
  });
  return (
    <>
      {TORCHES.map((at, i) => (
        <group key={i} position={at}>
          <mesh geometry={bowl}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
          <Halo map={warm} size={3.4} at={[0, 2.1, -0.2]} opacity={dark ? 0.95 : 0.7} />
          <group ref={(g) => { fires.current[i] = g; }} position-y={1.62}>
            <mesh geometry={flame}><meshBasicMaterial vertexColors toneMapped={false} fog={false} /></mesh>
          </group>
        </group>
      ))}
    </>
  );
}

export default function MarbleTemple({ phase }: { phase: DayPart }) {
  const tint = paintTint(phase), dark = isDark(phase);
  const [painting, temple] = useMemo(() => [paintCoast(phase), build()], [phase]), floor = useDrawn(paving);
  const inside = useDrawn(() => glow("#ffcf7a", "#ff7a3a55"));
  useEffect(() => () => { painting.dispose(); temple.dispose(); }, [painting, temple]);
  return (
    <>
      <color attach="background" args={[paintedSky(phase)[0]]} />
      <Sky painting={painting} top={paintedSky(phase)[0]} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -9]}><planeGeometry args={[110, 46]} /><meshBasicMaterial map={floor} color={tint} toneMapped={false} /></mesh>
      <FloorShadow phase={phase} colour="#4a2a5c" opacity={0.42} />
      <mesh geometry={temple}><meshBasicMaterial vertexColors color={tint} toneMapped={false} /></mesh>
      <Halo map={inside} size={8} at={[0, 2.9, FRONT - 1.6]} opacity={0.5} />
      <Torches dark={dark} />
      <Sparkles position={[0, 2, -4]} count={26} scale={[9, 3.6, 6]} size={5} speed={calm() ? 0 : 0.35} color="#ffe9b0" opacity={0.8} />
    </>
  );
}
