/**
 * The battle clearing, built the way Ni no Kuni stages its fields: a painted
 * backdrop (sky, cumulus, hazy hills) behind a small 3D diorama of leafy trees
 * and wind-blown grass. Everything is painted in code, so nothing downloads.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedMesh, Object3D, SRGBColorSpace, Vector3, type WebGLProgramParametersWithUniforms,
} from "three";
import { createRng, type RNG } from "../../game/rng";
import { type DayPart, partLight } from "../../lib/dayparts";

const PAINT: Record<DayPart, {
  sky: string[]; cloud: [string, string, string]; far: string; mid: string; wood: string; meadow: string; tint: string;
}> = {
  day: {
    sky: ["#2f86dc", "#6fbcf0", "#d9f2ee"], cloud: ["#a9c6e8", "#e3eefa", "#ffffff"],
    far: "#93bfe0", mid: "#7db6b4", wood: "#5f9f63", meadow: "#a5cf63", tint: "#ffffff",
  },
  first: {
    sky: ["#5d6fb8", "#d7a5c6", "#ffd9cf"], cloud: ["#8f8fc4", "#e6adc4", "#ffe0d6"],
    far: "#a8a3cf", mid: "#9d9ab8", wood: "#74907f", meadow: "#a9b988", tint: "#ecd2dd",
  },
  morning: {
    sky: ["#4a9be0", "#97d0ee", "#fff0d8"], cloud: ["#b3c8ea", "#f0ecf2", "#fffdf4"],
    far: "#a6c8e2", mid: "#93bdb0", wood: "#6da665", meadow: "#b9d468", tint: "#fff8e6",
  },
  golden: {
    sky: ["#5f9fd2", "#ffd29a", "#ffeab4"], cloud: ["#c99cb0", "#ffcb97", "#fff0c4"],
    far: "#c4a8b4", mid: "#b7a583", wood: "#8a9450", meadow: "#d8c258", tint: "#ffe3a6",
  },
  evening: {
    sky: ["#1f2c6b", "#584f9e", "#c78fb0"], cloud: ["#443f83", "#75609f", "#b58ab8"],
    far: "#5d5a9c", mid: "#4c5788", wood: "#3a5571", meadow: "#5a7678", tint: "#9a98d2",
  },
  dusk: {
    sky: ["#6a78c9", "#eda8b4", "#ffe2b0"], cloud: ["#a88fc4", "#f3b9b6", "#ffe9cf"],
    far: "#a99acb", mid: "#a58fa8", wood: "#7d8a63", meadow: "#cdb964", tint: "#ffdcc0",
  },
  night: {
    sky: ["#16275c", "#33509a", "#7f9bd0"], cloud: ["#3a4f8c", "#5d76b4", "#93a9dc"],
    far: "#4a66a4", mid: "#3f6090", wood: "#2f5570", meadow: "#4a7a78", tint: "#8296d6",
  },
};

/** Low sun, long shadows; and they fall the other way in the morning. */
const SUN_FROM: Partial<Record<DayPart, [number, number, number]>> = { first: [8.5, 4.4, 3.6], morning: [7, 7, 4.4], golden: [-8.6, 4.4, 3.6], dusk: [-8.6, 5, 3.6] };
const CLEARING = { x: 6.1, z: 3.7 };

function noise(x: number, z: number) {
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (z - zi) ** 2 * (3 - 2 * (z - zi));
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}

type Soil = [deep: Color, fresh: Color, sun: Color];
const soil = (...c: [string, string, string]) => c.map((x) => new Color(x)) as Soil;
const LAWN = soil("#6fae48", "#a9d45c", "#d3e47e"), LEAF_LITTER = soil("#a8662c", "#dd9a3e", "#f7cf78");

/** One colour rule for soil and blades, so the grass melts into the ground. */
function groundColor(x: number, z: number, out: Color, [DEEP, FRESH, SUN]: Soil = LAWN) {
  const n = noise(x * 0.42 + 9, z * 0.6 + 4) * 0.65 + noise(x * 1.3, z * 1.9) * 0.35;
  out.copy(DEEP).lerp(FRESH, Math.min(1, Math.max(0, n * 1.7 - 0.3)));
  const d = Math.hypot(x / CLEARING.x, (z - 0.2) / CLEARING.z) + (n - 0.5) * 0.28;
  return out.lerp(SUN, Math.min(1, Math.max(0, (1.08 - d) * 3.2)) * 0.8);
}

export function paintBackdrop(phase: DayPart) {
  const p = PAINT[phase], rng = createRng(77);
  const c = document.createElement("canvas");
  const W = (c.width = 4096), H = (c.height = 1024);
  const g = c.getContext("2d")!;
  const horizon = H * 0.735;
  const sky = g.createLinearGradient(0, H * 0.18, 0, horizon);
  p.sky.forEach((s, i) => sky.addColorStop([0, 0.55, 1][i], s));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  if (phase === "night" || phase === "evening") {
    for (let i = 0; i < (phase === "night" ? 420 : 170); i++) {
      g.globalAlpha = rng.range(0.3, 0.95);
      g.fillStyle = "#fff8dc";
      g.beginPath();
      g.arc(rng.range(0, W), rng.range(0, horizon * 0.8), rng.range(0.8, 2.6), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Cumulus: the same heap of puffs painted three times, each pass brighter,
  // smaller and nearer the sun, which leaves a shaded belly and a lit crown.
  const cloud = (x: number, y: number, w: number) => {
    const puffs = Array.from({ length: 58 }, () => {
      const t = rng.range(-1, 1), top = (1 - t * t) * w * 0.34;
      return [x + t * w * 0.5, y - rng.next() * top, w * rng.range(0.045, 0.1) * (1.25 - Math.abs(t) * 0.7)];
    });
    p.cloud.forEach((color, pass) => {
      g.fillStyle = color;
      for (const [px, py, r] of puffs) {
        g.beginPath();
        g.arc(px - r * 0.2 * pass, py - r * 0.24 * pass, r * (1 - pass * 0.13), 0, 7);
        g.fill();
      }
    });
  };
  [[330, 560, 330], [760, 470, 230], [1240, 590, 400], [1620, 500, 190], [1830, 585, 300], [2130, 520, 380], [2420, 600, 260], [2700, 480, 250], [3080, 585, 420], [3560, 500, 280], [3880, 590, 340]]
    .forEach(([x, y, w]) => cloud(x, y, w));

  const ridge = (base: number, height: number, step: number, seed: number, color: string, fade: string, flat = 0) => {
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      let n = noise(x / step, seed) * 0.72 + noise(x / (step * 0.31), seed + 5) * 0.28;
      if (flat) n = Math.min(n, flat);
      g.lineTo(x, base - n * height);
    }
    g.lineTo(W, H);
    g.closePath();
    const fill = g.createLinearGradient(0, base - height, 0, base + 24);
    fill.addColorStop(0, color);
    fill.addColorStop(1, fade);
    g.fillStyle = fill;
    g.fill();
  };
  const haze = p.sky[2];
  ridge(horizon, 235, 330, 3, p.far, haze, 0.66);
  ridge(horizon + 6, 150, 240, 21, p.mid, haze);

  g.fillStyle = p.wood;
  g.fillRect(0, horizon + 8, W, 60);
  // Distant woods, dabbed on with a round brush.
  const wood = new Color(p.wood), light = new Color(p.meadow), dab = new Color();
  for (let row = 0; row < 5; row++) {
    for (let x = -20; x < W + 20; x += rng.range(8, 19)) {
      const n = noise(x / 210, 40 + row * 0.3);
      const y = horizon + 22 - n * 78 + row * 13;
      dab.copy(wood).lerp(light, row * 0.1 + rng.range(0, 0.4));
      g.fillStyle = "#" + dab.getHexString();
      g.beginPath();
      g.ellipse(x, y, rng.range(11, 23), rng.range(9, 18), 0, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = p.meadow;
  g.fillRect(0, horizon + 58, W, H);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function paintGround(of?: Soil) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 384;
  const g = c.getContext("2d")!, img = g.createImageData(c.width, c.height), col = new Color();
  const rgb = { r: 0, g: 0, b: 0 };
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      groundColor((x / c.width - 0.5) * 80, (y / c.height - 0.5) * 48, col, of).getRGB(rgb, SRGBColorSpace);
      const i = (y * c.width + x) * 4;
      img.data.set([rgb.r * 255, rgb.g * 255, rgb.b * 255, 255], i);
    }
  g.putImageData(img, 0, 0);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** A sprig of leaves: many of these cards make one soft, hand-painted crown. */
export function paintLeaves() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!, rng = createRng(5);
  for (let i = 0; i < 74; i++) {
    const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.next()) * 94;
    const v = Math.round(rng.range(214, 255));
    g.save();
    g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
    g.rotate(a + rng.range(-0.8, 0.8));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.ellipse(0, 0, 21, 10, 0, 0, 7);
    g.fill();
    g.restore();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

type WindRef = { value: number };
/** How hard it blows: 0 is a breeze. The weather changes it as it goes. */
export type Gust = { value: number };
const BREEZE: Gust = { value: 0 };

function Grass({ tint, wind, gust, count, of }: { of: Soil; tint: string; wind: WindRef; gust: Gust; count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([
      -0.034, 0, 0, 0.034, 0, 0, -0.024, 0.5, 0.02, 0.024, 0.5, 0.02, 0.012, 1, 0.09,
    ]), 3));
    // Root matches the soil, tip catches the sun.
    g.setAttribute("color", new BufferAttribute(new Float32Array([
      0.93, 0.95, 0.93, 0.93, 0.95, 0.93, 1.06, 1.05, 0.95, 1.06, 1.05, 0.95, 1.3, 1.22, 0.98,
    ]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const blow = useCallback((shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uWind = wind;
    shader.uniforms.uGust = gust;
    shader.vertexShader = "uniform float uWind, uGust;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 float gust = sin(uWind * 1.3 - instanceMatrix[3].x * .55 + instanceMatrix[3].z * .3);
 transformed.x += (gust * .16 + sin(uWind * 3.1 + instanceMatrix[3].x * 4.) * .035) * position.y * position.y;
 // Real wind: it lies down, and waves run across it.
 transformed.x += uGust * (.5 + .34 * sin(uWind * 5.2 - instanceMatrix[3].x * .9 + instanceMatrix[3].z * .4) + .07 * sin(uWind * 13. + instanceMatrix[3].x * 5.)) * position.y * position.y;
 transformed.y -= uGust * .16 * position.y * position.y;`,
    );
  }, [wind, gust]);

  useLayoutEffect(() => {
    const mesh = ref.current!, rng = createRng(4040), o = new Object3D(), color = new Color();
    for (let i = 0; i < count; i++) {
      const x = rng.range(-17, 17), z = -12 + 19.4 * rng.next();
      const d = Math.hypot(x / CLEARING.x, (z - 0.2) / CLEARING.z);
      const thick = Math.min(1, Math.max(0, (d - 0.86) * 2.6));
      const tall = 0.06 + thick * rng.range(0.16, 0.42) * (0.7 + noise(x * 0.8, z * 0.8) * 0.7);
      o.position.set(x, -0.02, z);
      o.rotation.set(rng.range(-0.15, 0.3), rng.range(-0.75, 0.75), rng.range(-0.28, 0.28));
      o.scale.set(0.8 + thick * 0.6, tall, 0.8);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, groundColor(x, z, color, of).multiplyScalar(rng.range(0.9, 1.07)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count, of]);

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} raycast={() => null}>
      <meshBasicMaterial
        vertexColors
        color={tint}
        side={DoubleSide}
        toneMapped={false}
        onBeforeCompile={blow}
      />
    </instancedMesh>
  );
}

function Flowers({ tint }: { tint: string }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!, rng = createRng(12), o = new Object3D(), color = new Color();
    for (let i = 0; i < mesh.count; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0.98, 1.75);
      o.position.set(Math.cos(a) * CLEARING.x * r, rng.range(0.14, 0.32), Math.min(3.9, Math.sin(a) * CLEARING.z * r));
      o.scale.setScalar(rng.range(0.026, 0.046));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, color.set(rng.pick(["#ffffff", "#fff2a8", "#ffc4dc", "#ffffff"])));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 170]} frustumCulled={false} raycast={() => null}>
      <circleGeometry args={[1, 7]} />
      <meshBasicMaterial color={tint} toneMapped={false} />
    </instancedMesh>
  );
}

// [x, z, height] — trees frame the clearing and leave the middle open.
const TREES: [number, number, number][] = [
  [-10.4, -5.2, 5.2], [-7.4, -9.4, 5.6], [-14, -8.6, 6.4], [8.6, -7.2, 5.4], [11.8, -4.6, 5.8], [14.6, -9.6, 6.6], [3.6, -13, 5.2], [-2.6, -14, 4.6],
];
const BUSHES: [number, number, number][] = [
  [-8.2, -3.8, 0.9], [-5.4, -7.2, 0.8], [6.4, -6, 0.85], [9.6, -3, 1], [1.4, -9.4, 0.8], [-12, -2.6, 1.1], [13.2, -2, 1.15],
];
const SUN_DIR = new Vector3(-0.45, 0.8, 0.42).normalize();
/** Dark to light, the way the crowns are painted. */
const shades = (...c: string[]) => c.map((x) => new Color(x));
const GREEN = shades("#3f7f56", "#5fa352", "#92c654", "#c6e274"), GOLD = shades("#a8672c", "#d9902f", "#f2b945", "#ffe07a"), RUST = shades("#96412f", "#c95f35", "#ec8a45", "#ffbd6b"),
  RED = shades("#8c3440", "#bf4740", "#e36b4c", "#ffa06a"), TURNING = shades("#6f7d3c", "#a9a043", "#d6c152", "#f3e07c"), BLOSSOM = shades("#b5718f", "#dd93b2", "#f7bcd0", "#ffe3ea");
export type Leaves = "spring" | "summer" | "autumn" | "winter" | /** The Acorn Cup's oak wood: nothing green left, not even the grass. */ "acorn";
/** Which colours a tree wears, tree by tree and then the bushes, so a wood in autumn is never all one colour. */
const WEAR: Record<Leaves, Color[][]> = { summer: [GREEN], winter: [GREEN], spring: [BLOSSOM, GREEN, GREEN, GREEN, BLOSSOM, GREEN, BLOSSOM, GREEN, GREEN, GREEN, GREEN], autumn: [RUST, GOLD, TURNING, GOLD, RED, RUST, RED, TURNING, TURNING, RUST, GREEN], acorn: [RUST, GOLD, RED, GOLD, RUST, GOLD, RED, RUST, GOLD, RUST] };

function leafCards(rng: RNG) {
  const cards: { p: Vector3; s: number; shade: number; tree: number }[] = [];
  let tree = 0;
  const crown = (cx: number, cy: number, cz: number, r: number, n: number, low: number, high: number) => {
    for (let i = 0; i < n; i++) {
      const v = new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-0.5, 1)).normalize();
      const p = v.clone().multiplyScalar(r * rng.range(0.72, 1)).add(new Vector3(cx, cy, cz));
      const up = (p.y - low) / (high - low);
      const lit = v.dot(SUN_DIR) * 0.62 + up * 0.55 + rng.range(-0.12, 0.12);
      cards.push({ p, s: r * rng.range(0.62, 0.95), shade: lit > 0.72 ? 3 : lit > 0.42 ? 2 : lit > 0.1 ? 1 : 0, tree });
    }
  };
  for (const [x, z, h] of TREES) {
    const w = h * 0.27;
    crown(x, h * 0.72, z, w, 46, h * 0.42, h);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
      crown(x + Math.cos(a) * w * 0.95, h * rng.range(0.56, 0.76), z + Math.sin(a) * w * 0.7, w * rng.range(0.55, 0.75), 24, h * 0.42, h);
    }
    tree++;
  }
  for (const [x, z, r] of BUSHES) {
    for (let k = -1; k <= 1; k++) crown(x + k * r * 0.8, r * (k ? 0.3 : 0.5), z, r * (k ? 0.6 : 0.8), 18, 0, r * 1.3);
    tree++;
  }
  return cards.sort((a, b) => a.p.z - b.p.z);
}

function Trees({ tint, wind, gust, season }: { season: Leaves; tint: string; wind: WindRef; gust: Gust }) {
  const toss = useCallback((shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, { uWind: wind, uGust: gust });
    // The higher the leaf, the further it goes.
    shader.vertexShader = "uniform float uWind, uGust;\n" + shader.vertexShader.replace("#include <project_vertex>", `
      vec4 mvPosition = instanceMatrix * vec4(transformed, 1.);
      float high = max(0., mvPosition.y - 1.) * uGust;
      mvPosition.x += high * (.05 + .035 * sin(uWind * 3.3 - mvPosition.x * .5) + .016 * sin(uWind * 9. + mvPosition.x * 7. + mvPosition.y * 5.));
      mvPosition.y += high * .014 * sin(uWind * 7.4 + mvPosition.x * 6.);
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  }, [wind, gust]);
  const ref = useRef<InstancedMesh>(null);
  const cards = useMemo(() => leafCards(createRng(31)), []);
  const leaves = useMemo(paintLeaves, []);
  useEffect(() => () => leaves.dispose(), [leaves]);
  useLayoutEffect(() => {
    const mesh = ref.current!, rng = createRng(8), o = new Object3D();
    cards.forEach(({ p, s, shade, tree }, i) => {
      o.position.copy(p);
      o.rotation.set(0, 0, rng.range(0, 6.28));
      o.scale.setScalar(s * 1.5);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, WEAR[season][tree % WEAR[season].length][shade]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cards, season]);
  return (
    <>
      {TREES.map(([x, z, h]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={h * 0.27}>
            <cylinderGeometry args={[h * 0.032, h * 0.062, h * 0.56, 8]} />
            <meshBasicMaterial color={new Color("#8a6448").multiply(new Color(tint))} toneMapped={false} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0.5, 0.012, 0.2]} scale={[h * 0.42, h * 0.2, 1]}>
            <circleGeometry args={[1, 28]} />
            <meshBasicMaterial color="#2f6a58" transparent opacity={0.34} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, cards.length]} frustumCulled={false} raycast={() => null}>
        <planeGeometry />
        <meshBasicMaterial map={leaves} color={tint} alphaTest={0.5} toneMapped={false} onBeforeCompile={toss} />
      </instancedMesh>
    </>
  );
}

/** `shade` dims the whole painting at once, for a day without sun. `season` turns the leaves. */
export function PaintedMeadow({ phase, light = false, shade = "#ffffff", gust = BREEZE, season = "summer" }: { season?: Leaves; phase: DayPart; light?: boolean; shade?: string; gust?: Gust }) {
  const backdrop = useMemo(() => paintBackdrop(phase), [phase]);
  const of = season === "acorn" ? LEAF_LITTER : LAWN;
  const ground = useMemo(() => paintGround(of), [of]);
  useEffect(() => () => backdrop.dispose(), [backdrop]);
  useEffect(() => () => ground.dispose(), [ground]);
  const wind = useRef<WindRef>({ value: 0 });
  useFrame(({ clock }) => { wind.current.value = clock.elapsedTime; });
  const tint = useMemo(() => "#" + new Color(PAINT[phase].tint).multiply(new Color(shade)).getHexString(), [phase, shade]);
  return (
    <>
      <color attach="background" args={[new Color(PAINT[phase].sky[0]).multiply(new Color(shade))]} />
      <fog attach="fog" args={[new Color(partLight(phase).fog).multiply(new Color(shade)), 17, 52]} />
      <mesh position={[0, 9.95, -32]}>
        <planeGeometry args={[136, 34]} />
        <meshBasicMaterial map={backdrop} color={shade} fog={false} toneMapped={false} />
      </mesh>
      {/* More of the same sky, for pictures that look up past the painting. */}
      <mesh position={[0, 56, -32.5]}>
        <planeGeometry args={[240, 80]} />
        <meshBasicMaterial color={new Color(PAINT[phase].sky[0]).multiply(new Color(shade))} fog={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.02}>
        <planeGeometry args={[80, 48]} />
        <meshBasicMaterial map={ground} color={tint} toneMapped={false} />
      </mesh>
      {/* Crisp cast shadows, tinted cool like a painter would. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow>
        <planeGeometry args={[18, 13]} />
        <shadowMaterial color="#235a5c" opacity={0.42} depthWrite={false} />
      </mesh>
      <directionalLight
        castShadow
        intensity={0.001}
        position={SUN_FROM[phase] ?? [-5, 9, 4.6]}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-far={24}
        shadow-radius={3}
      />
      <Trees season={season} tint={tint} wind={wind.current} gust={gust} />
      <Grass tint={tint} wind={wind.current} gust={gust} of={of} count={light ? 9000 : 17000} />
      <Flowers tint={tint} />
    </>
  );
}
