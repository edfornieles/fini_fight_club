import { StarlightLoop } from "./StarlightLoop";
import { frondGeometry, paintedFinish, orchard, roadside } from "./Storybook";
import { harbour, Lagoon } from "./CoralCove";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { landmarks, builtUp, type Shape } from "./landmarks";
import { createRng } from "../../game/rng";
import {
  island,
  courses,
  tidePads,
  type Track,
  obstacles,
  waterfall,
  elevation,
  slope,
  bend,
  length,
  nearTrack,
  ramp,
  road,
  inStarPipe,
} from "../../game/rally/course";

import { paintGround, paintBackdrop, paintLeaves } from "../three/PaintedMeadow";

const palmLeaf = frondGeometry();
// A tile of translucent brush strokes in world space, continuous across the bends.
function brushwork(coast: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!,
    rng = createRng(532);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4800; i++) {
    const x = rng.next() * 512,
      y = rng.next() * 512,
      r = i < 120 ? rng.range(22, 90) : rng.range(1, 14);
    g.fillStyle = rng.pick(["#ffe7a626", "#7849670c", "#92575514", "#ffffff45"]);
    for (const dx of [-512, 0, 512])
      for (const dy of [-512, 0, 512]) {
        if (x + dx < -r || x + dx > 512 + r || y + dy < -r || y + dy > 512 + r) continue;
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * 0.39, 0.28, 0, 7);
        g.fill();
      }
  }
  // Broken grout lines and sunlit rims, staggered like small harbour pavers.
  if (coast) {
    for (let row = 0; row < 16; row++)
      for (let col = -1; col < 10; col++) {
        const x = (col + (row % 2) * 0.5) * 51.2,
          y = row * 32;
        g.lineWidth = 1.65;
        g.strokeStyle = "#5539541e";
        g.beginPath();
        g.roundRect(x + 1, y + 1, 49.4, 30, 5);
        g.stroke();
        g.fillStyle = rng.next() > 0.5 ? "#7536480a" : "#fff3aa1a";
        g.fill();
        g.strokeStyle = "#fffde77a";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(x + 3, y + 5);
        g.lineTo(x + 6, y + 3);
        g.lineTo(x + 41, y + 3);
        g.stroke();
      }
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function Sky({ cup, coast }: { cup: number; coast: boolean }) {
  const ref = useRef<T.Mesh>(null);
  const tex = useMemo(() => {
    const map = paintBackdrop(cup === 2 ? "night" : cup === 1 || coast ? "dusk" : "day");
    if (coast && cup === 0) {
      const canvas = map.image as HTMLCanvasElement,
        ctx = canvas.getContext("2d")!;
      const haze = ctx.createLinearGradient(0, canvas.height * 0.36, 0, canvas.height * 0.75);
      haze.addColorStop(0, "#6cafefe0");
      haze.addColorStop(0.48, "#a7c5f38f");
      haze.addColorStop(0.75, "#ffccdf63");
      haze.addColorStop(1, "#fff4cfa6");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const x of [640, 2670]) {
        const sun = ctx.createRadialGradient(x, 660, 0, x, 660, 515);
        sun.addColorStop(0, "#fffde3");
        sun.addColorStop(0.075, "#fffde3");
        sun.addColorStop(0.09, "#ffedafbb");
        sun.addColorStop(0.32, "#ffd79164");
        sun.addColorStop(1, "#fff8c200");
        ctx.fillStyle = sun;
        ctx.fillRect(x - 515, 0, 1030, canvas.height);
      }
    }
    return map;
  }, [cup, coast]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ camera }) => {
    ref.current!.position.copy(camera.position).y += 60;
  });
  return (
    <mesh ref={ref} scale={[-1, 1, 1]}>
      <cylinderGeometry args={[185, 185, 272, 96, 1, true]} />
      <meshBasicMaterial map={tex} side={T.DoubleSide} fog={false} toneMapped={false} />
    </mesh>
  );
}

function makeRoad(course: Track) {
  const { road } = courses[course];
  const coast = course === "cove" || course === "star";
  const space = course === "star";
  const pos: number[] = [],
    colors: number[] = [];
  const paint = new T.Color();
  function strip(s: number, a: number, b: number, h: number, color: string, end = h) {
    if (Math.abs(a - b) > 0.95) {
      strip(s, a, (a + b) / 2, h, color, end);
      strip(s, (a + b) / 2, b, h, color, end);
      return;
    }
    const l = road(s, a),
      r = road(s, b),
      nl = road(s + 1, a),
      nr = road(s + 1, b);
    for (const p of [l, nl, r, r, nl, nr]) pos.push(p.x, p.y + (p === nl || p === nr ? end : h), p.z);
    paint.set(color);
    // Bake soft broken canopy shadows into the road, including its painted edges.
    for (const p of [l, nl, r, r, nl, nr]) {
      const wave =
        Math.sin(p.z * 0.74 + p.x * 0.42) +
        Math.sin(p.x * 1.31 - p.z * 0.24) * 0.64 +
        Math.cos(p.z * 2.7 + p.x * 0.67) * 0.33;
      const shade = T.MathUtils.smoothstep(wave, -0.45, 1.22) * (s > 388 && s < 522 ? 0.45 : 0.19);
      colors.push(paint.r * (1 - shade), paint.g * (1 - shade * 0.87), paint.b * (1 - shade * 0.39));
    }
  }
  for (let s = 0; s < length; s++) {
    const grove = s > 388 && s < 522;
    if (space) {
      // Shimmering glass tiles: pastel hues drift along and across the road, with fine grid seams.
      const glass = new T.Color();
      const tube = inStarPipe(s) || inStarPipe(s + 1);
      for (let k = -6; k < 6; k++) {
        const hue = (((s * 1.3 + k * 9) % 360) + 360) % 360 / 360;
        glass.setHSL(hue, 0.55, s % 4 === 0 ? 0.6 : 0.76);
        // Inside the tube, cut each tile into thin slices so the walls curve as a true circle.
        if (tube) for (let q = 0; q < 4; q++) strip(s, k + 0.04 + q * 0.23, k + 0.27 + q * 0.23, 0.01, "#" + glass.getHexString());
        else strip(s, k + 0.04, k + 0.96, 0.01, "#" + glass.getHexString());
        strip(s, k - 0.04, k + 0.04, 0.012, "#f4f0ff");
      }
    } else
    strip(
      s,
      -6.1,
      6.1,
      0.01,
      space
        ? ["#2b2160", "#30256b", "#2a2058"][s % 3]
        : coast
        ? s > 98 && s < 205
          ? s % 2
            ? "#e3a482"
            : "#edb08c"
          : s > 446 && s < 560
            ? "#ffd798"
            : "#638295"
        : grove
          ? "#a795b7"
          : s > 226 && s < 289
            ? s % 2
              ? "#eda967"
              : "#da915a"
            : "#f6c685",
    );
    for (const side of [-1, 1]) {
      const band = (x: number, y: number, col: string, h = 0.018) => strip(s, side * x, side * y, h, col);
      if (space) {
        // Glowing lane lights, a bright rim, and a candy edge that pulses in two colours.
        band(4.7, 5.5, "#3a2f86");
        band(5.5, 5.72, "#b7f3ff");
        band(5.72, 6.48, Math.floor(s / 3) % 2 ? "#ff8fd0" : "#8fb8ff");
        band(6.48, 7.55, "#d9ccff");
        if (s % 4 < 2) band(2.3, 2.45, "#8f7dff");
      } else {
      band(4.7, 5.6, coast ? "#4e7288" : grove ? "#756b99" : "#d49a67");
      band(5.55, 5.72, "#fff5cc");
      band(5.72, 6.48, Math.floor(s / 2) % 2 ? "#fff5db" : grove ? "#3fc2c8" : "#ed6050");
      }
      if (coast) {
        if (!space) band(6.48, 7.55, "#fbd894");
        const edge = [road(s, side * 7.55), road(s + 1, side * 7.55)];
        for (const [k, low] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const q = edge[k];
          const u = (space && "up" in q ? (q as { up: number[] }).up : [0, 1, 0]) as number[];
          if (space) pos.push(q.x - (low ? u[0] * 1.2 : 0), q.y - (low ? u[1] * 1.2 : -0.02), q.z - (low ? u[2] * 1.2 : 0));
          else pos.push(q.x, low ? -3 : q.y + 0.02, q.z);
          if (space) colors.push(low ? 0.05 : 0.75, low ? 0.03 : 0.62, low ? 0.2 : 1);
          else colors.push(low ? 0.08 : 0.49, low ? 0.06 : 0.28, low ? 0.12 : 0.21);
        }
      } else band(6.48, 6.8, "#98b151");
      if (s % 6 < 3) band(0.02, 0.12, space ? "#fff1a8" : "#ffdb9d");
    }
    if (coast && !space)
      for (const pad of tidePads) {
        if (s < pad.at - 5 || s >= pad.at) continue;
        strip(s, pad.lane - 1.55, pad.lane + 1.55, 0.06, (pad.at - s) % 2 ? "#ff7c37" : "#ffe79a");
      }
    const w = island(s + 0.5);
    if (w) {
      strip(s, -w, w, 0.041, space ? "#6b4fd8" : "#8aba44");
      strip(s, w, w + 0.16, 0.042, "#fffbc8");
      strip(s, -w - 0.16, -w, 0.042, "#fffbc8");
    }
    if (s >= 222 && s < 276) strip(s, 2.1, 5.45, 0.039, s % 6 < 2 ? "#9dfff1" : "#49bfba");
    if (obstacles.some((g) => g.at === s)) {
      for (let k = s === 254 ? 2 : -6; k < 6; k++) strip(s, k, k + 1, 0.052, k % 2 ? "#ffcb25" : "#9c4b31");
    }
    if (s < 2) for (let i = -6; i < 6; i++) strip(s, i, i + 1, 0.04, (s + i) % 2 ? "#fff9d9" : "#3a4054");
    if (!space && s >= ramp - 7 && s < ramp)
      strip(
        s,
        -2.9,
        2.9,
        0.04 + (s - ramp + 7) * 0.15,
        s % 2 ? "#16bdb4" : "#64ffdd",
        0.04 + (s - ramp + 8) * 0.15,
      );
  }
  const geo = new T.BufferGeometry();
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 15, pos[i + 2] / 15);
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

type Prop = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  col: string;
  angle: number;
  lean: number;
};

function landscape(course: Track) {
  const rng = createRng(371),
    rand = rng.range;
  const scene: Record<Shape, Prop[]> = {
    round: [],
    frond: [],
    box: [],
    cone: [],
    pole: [],
    leaf: [],
    shade: [],
    speck: [],
    sprig: [],
    drum: [],
    light: [],
    roof: [],
    pennant: [],
  };
  function put(
    type: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    angle = 0,
    lean = 0,
  ) {
    scene[type].push({ x, y, z, w, h, d, col, angle, lean });
  }
  if (course === "star") return scene; // open space: no trees or fences
  roadside(course, put);
  if (course === "cove") {
    harbour((kind, x, y, z, ...rest) => put(kind, x, y - elevation(x), z, ...rest));
    return scene;
  }
  function shadow(x: number, z: number, size: number) {
    put("shade", x, 0.031, z, size, 0.01, size * 0.65, "#315e54", 0.35);
  }
  const brush = createRng(476);
  function crown(x: number, y: number, z: number, r: number, col: string, count: number) {
    put("leaf", x, y, z, r * 0.83, r * 0.72, r * 0.83, col);
    const tint = new T.Color();
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        up = brush.range(-0.85, 1),
        radius = Math.sqrt(1 - up * up) * r * 0.84;
      const size = r * brush.range(0.69, 1.18);
      const lit = 0.89 + up * 0.42 - Math.sin(a) * 0.22;
      const shade = tint
        .set(col)
        .multiplyScalar(lit)
        .lerp(new T.Color("#ffed93"), Math.max(0, lit - 1) * 0.46);
      put(
        "sprig",
        x + Math.sin(a) * radius,
        y + up * r * 0.78,
        z + Math.cos(a) * radius,
        size,
        size,
        1,
        "#" + shade.getHexString(),
        a,
        brush.range(-0.55, 0.55),
      );
    }
  }
  for (let i = 0; i < 510; i++) {
    const x = rand(-202, 46),
      z = rand(-139, 115);
    if (
      builtUp(x, z) ||
      nearTrack(x, z, 12) ||
      (x > 4 && z > 3 && z < 31) ||
      (x > -50 && z > 30 && z < 65) ||
      (x < -99 && z > 0 && z < 38)
    )
      continue;
    const h = rand(4, 13);
    put("pole", x, h * 0.26, z, h * 0.045, h * 0.55, h * 0.045, "#8b5536", 0, rand(-0.18, 0.18));
    shadow(x + 1, z, h * 0.48);
    // Sunlit branches and bunches of leaves under the main canopy.
    for (const n of [-1, 1]) {
      put("pole", x + n * h * 0.09, h * 0.45, z, h * 0.022, h * 0.36, h * 0.022, "#885535", 0.15, n * -0.68);
      crown(x + n * h * 0.24, h * 0.535, z + 0.065 * h, h * 0.135, x < -115 ? "#ed7936" : "#67ab3c", 10);
    }
    if (z < -48 && x > -92) {
      for (let k = 0; k < 3; k++)
        put(
          "cone",
          x,
          h * (0.43 + k * 0.22),
          z,
          h * (0.38 - k * 0.07),
          h * 0.65,
          h * (0.38 - k * 0.07),
          ["#293357", "#295277", "#41959a"][k],
        );
    } else {
      const palette =
        x < -115 ? ["#de7457", "#ff9c53", "#ffc75c", "#ffe175"] : ["#308563", "#64ac45", "#96d241", "#c6e959"];
      for (let k = 0; k < 10; k++) {
        const a = k * 2.4,
          r = k < 6 ? 0.24 : 0.12,
          layer = Math.floor(k / 3);
        crown(
          x + Math.sin(a) * r * h,
          h * (0.56 + layer * 0.124),
          z + Math.cos(a) * r * h,
          h * rand(0.18, 0.26),
          palette[layer],
          17,
        );
      }
    }
  }
  // Bluebell wood bends over the course. Keep its lowest branches clear of the camera.
  for (let s = 390; s < 523; s += 6) {
    for (const side of [-1, 1]) {
      const p = road(s + brush.range(-1, 1), side * brush.range(10.5, 13));
      put("pole", p.x, 6, p.z, 1, 14, 1, "#49355c", p.yaw, -side * 0.22);
      const top = road(s, side * 6.3);
      for (let i = 0; i < 5; i++) {
        const col = ["#204961", "#226079", "#348897", "#6abfaa", "#9cd8a1"][i];
        crown(top.x + brush.range(-2, 2), 11 + i * 1.25, top.z + brush.range(-3, 3), 4.4, col, 32);
      }
      for (let i = 0; i < 6; i++) {
        const cap = road(s + brush.range(-3, 3), side * brush.range(8.8, 10.9));
        const h = brush.range(0.7, 2.4);
        put("pole", cap.x, h / 2, cap.z, 0.16, h, 0.16, "#c4d9fc");
        put("light", cap.x, h, cap.z, 0.67, 0.33, 0.67, i % 2 ? "#77fcea" : "#ffa3d4");
      }
    }
  }
  // Grass clumps give the distant tree line a softer base.
  for (let i = 0; i < 3800; i++) {
    const x = brush.range(-183, 33),
      z = brush.range(-125, 100);
    if (nearTrack(x, z, 11)) continue;
    const w = brush.range(0.6, 2.6);
    put(
      "sprig",
      x,
      0.07,
      z,
      w,
      w * 0.68,
      1,
      brush.pick(["#71a841", "#86bc41", "#bbd853"]),
      brush.next() * Math.PI,
    );
  }
  for (let s = 0; s < length; s++) {
    if (island(s) && s % 2 === 0) {
      const p = road(s);
      put("leaf", p.x, 0.18, p.z, island(s), 0.61, 1.42, s % 4 ? "#82b538" : "#53984a", p.yaw);
      put("round", p.x, 0.74, p.z, 0.24, 0.2, 0.24, s % 4 ? "#ff7259" : "#fff7a3");
    }
    if (Math.abs(s - waterfall.at) <= waterfall.span + 2) {
      for (const n of [-1, 1]) {
        const rock = road(s, n * 12);
        put("leaf", rock.x, 5, rock.z, 2.85, 11, 3, "#537890", rock.yaw);
        if (Math.abs(s - waterfall.at) > waterfall.span) continue;
        const q = road(s, n * 9.45);
        put("box", q.x, 7.35, q.z, 1.1, 15, 1.65, s % 2 ? "#64e6ef" : "#4ac7ef", q.yaw);
        for (const h of [0.7, 14.8])
          put("round", q.x, h, q.z, 1.48, 0.8 + 0.41 * Math.cos(s * 4), 1.4, s % 2 ? "#e7ffff" : "#a4ffff");
      }
    }
    const turn = bend(s);
    const bluebell = s > 388 && s < 522;
    if (s % 28 === 0) {
      const n = rng.pick([1, -1]);
      for (let k = 0; k < 7; k++) {
        const shade = road(s + rand(-3, 3), n * rand(3.7, 8));
        put(
          "shade",
          shade.x,
          0.036,
          shade.z,
          rand(0.54, 2.75),
          0.001,
          rand(0.48, 1.56),
          "#936e66",
          shade.yaw + 0.64,
        );
      }
    }
    for (const side of [-1, 1]) {
      const edge = road(s, side * 7.95);
      if (s % 3 === 0) {
        put("pole", edge.x, 0.49, edge.z, 0.14, 1, 0.14, "#a65b37");
        put("pole", edge.x, 1, edge.z, 0.155, 0.14, 0.155, "#ffe0a7");
        const rail = road(s + 1.5, side * 7.95);
        put("box", rail.x, 0.56, rail.z, 0.15, 0.24, 3.2 * (1 - turn * side * 7.95), "#d68b47", rail.yaw);
        if (turn * side < -0.018 && s % 6 === 0) {
          put("box", edge.x, 1.55, edge.z, 2.2, 1.12, 0.18, "#d74245", edge.yaw - side * 0.96);
          for (const n of [-1, 1]) {
            const a = edge.yaw - side * 0.96;
            put(
              "box",
              edge.x - Math.sin(a) * 0.13,
              1.55 + n * 0.2,
              edge.z - Math.cos(a) * 0.13,
              0.74,
              0.19,
              0.05,
              "#fff8c2",
              a,
              -side * n * 0.62,
            );
          }
        }
      }
      if (s % 24 === 0 && s > 100 && s < 380) {
        const p = road(s, side * 8.6);
        put("pole", p.x, 1.97, p.z, 0.065, 4, 0.065, "#b67245");
        put("round", p.x, 4, p.z, 0.14, 0.14, 0.14, "#ffc23f");
        const flag = road(s, side * 9.34);
        put(
          "box",
          flag.x,
          3.38,
          flag.z,
          1.45,
          0.82,
          0.065,
          rng.pick(["#f74d58", "#ffbd3e", "#19afa7"]),
          p.yaw,
          0.05,
        );
        put("box", flag.x, 3.38, flag.z, 0.38, 0.38, 0.08, "#fff7d5", p.yaw, 0.785);
      }
      for (let j = 0; j < 4; j++) {
        const bush = road(s + rand(0, 1), side * rand(8.8, 12.4)),
          r = rand(0.35, 1.2);
        crown(
          bush.x,
          0.18,
          bush.z,
          r,
          bluebell ? rng.pick(["#124e63", "#206181", "#3da999"]) : rng.pick(["#479945", "#76b737", "#afcf42"]),
          6,
        );
        const flower = road(s + rand(0, 1), side * rand(6.85, 8.7));
        const blossom = rng.pick(["#fff6bd", "#ff7b78", "#ffd74a", "#fffce6"]);
        put("speck", flower.x, 0.1, flower.z, 0.12, 0.23, 0.11, "#5cab35", 0, rand(-0.7, 0.7));
        put("speck", flower.x, 0.26, flower.z, 0.15, 0.109, 0.14, blossom);
        if (j === 0)
          for (let k = 0; k < 5; k++) {
            put(
              "speck",
              flower.x + 0.13 * Math.sin(k * 1.257),
              0.26,
              flower.z + 0.13 * Math.cos(k * 1.257),
              0.13,
              0.076,
              0.135,
              "#fffcdb",
            );
          }
        const spot = road(s + rand(0, 1), side * rand(0.3, 5.5));
        put(
          "speck",
          spot.x,
          0.025,
          spot.z,
          rand(0.025, 0.115),
          0.006,
          rand(0.06, 0.27),
          rng.pick(["#c58f60", "#ecc088", "#e7b17d"]),
          spot.yaw,
        );
      }
    }
  }
  orchard(put);
  landmarks(put);
  return scene;
}

function Batch({ kind, props, leaves }: { kind: Shape; props: Prop[]; leaves?: T.CanvasTexture }) {
  const ref = useRef<T.InstancedMesh>(null);

  useLayoutEffect(() => {
    const uphill = new T.Vector3(0, 0, 1),
      o = new T.Object3D(),
      color = new T.Color();
    props.forEach((p, i) => {
      o.position.set(p.x, p.y + elevation(p.x), p.z);
      o.scale.set(p.w, p.h, p.d);
      o.rotation.set(0, p.angle, p.lean, "YXZ");
      if (kind === "shade" || (kind === "speck" && p.y < 0.05) || (kind === "box" && p.y === 0.56))
        o.rotateOnWorldAxis(uphill, slope(p.x));
      if (kind === "shade") {
        o.rotateX(-Math.PI / 2);
        o.scale.set(p.w, p.d, 1);
      }
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, color.set(p.col));
    });
    ref.current!.computeBoundingSphere();
  }, [props, kind]);
  return (
    <instancedMesh
      ref={ref}
      castShadow={!["shade", "speck", "light"].includes(kind)}
      receiveShadow
      args={[undefined, undefined, props.length]}
    >
      {kind === "frond" ? (
        <primitive object={palmLeaf} attach="geometry" />
      ) : leaves ? (
        <planeGeometry />
      ) : kind === "drum" ? (
        <cylinderGeometry args={[1, 1, 1, 24]} />
      ) : kind === "roof" ? (
        <cylinderGeometry args={[0.63, 1, 1, 24]} />
      ) : kind === "pennant" ? (
        <coneGeometry args={[1, 1, 4]} />
      ) : kind === "box" ? (
        <boxGeometry />
      ) : kind === "cone" ? (
        <coneGeometry args={[1, 1, 10]} />
      ) : kind === "pole" ? (
        <cylinderGeometry args={[0.9, 1, 1, 8]} />
      ) : kind === "speck" ? (
        <octahedronGeometry />
      ) : kind === "shade" ? (
        <circleGeometry args={[1, 16]} />
      ) : kind === "leaf" ? (
        <sphereGeometry args={[1, 8, 5]} />
      ) : (
        <sphereGeometry args={[1, 16, 10]} />
      )}
      {leaves ? (
        <meshBasicMaterial map={leaves} side={T.DoubleSide} alphaTest={0.4} toneMapped={false} />
      ) : kind === "light" ? (
        <meshBasicMaterial toneMapped={false} />
      ) : kind === "shade" ? (
        <meshBasicMaterial transparent opacity={0.19} depthWrite={false} />
      ) : (
        <meshLambertMaterial
          onBeforeCompile={paintedFinish}
          vertexColors={kind === "frond"}
          side={kind === "frond" ? T.DoubleSide : T.FrontSide}
        />
      )}
    </instancedMesh>
  );
}

function Mill({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const wheel = useRef<T.Group>(null);
  useFrame((_, dt) => {
    wheel.current!.rotation.z += dt * 0.6;
  });
  return (
    <group position={[x, elevation(x), z]} rotation-y={yaw}>
      {[1.2, 6.3, 9.7].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[3.68 - y * 0.12, 3.7 - y * 0.12, 0.28, 24]} />
          <meshLambertMaterial color="#a55336" />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 4}>
          <mesh position={[0, 4.35, 3.04]}>
            <boxGeometry args={[0.93, 1.65, 0.22]} />
            <meshLambertMaterial color="#834730" />
          </mesh>
          <mesh position={[0, 4.35, 3.17]}>
            <boxGeometry args={[0.64, 1.39, 0.07]} />
            <meshBasicMaterial color="#ffe791" />
          </mesh>
        </group>
      ))}
      <mesh position-y={5}>
        <cylinderGeometry args={[2.35, 3.55, 10, 24]} />
        <meshLambertMaterial color="#fff1c8" />
      </mesh>
      <mesh position-y={12}>
        <coneGeometry args={[3.5, 5, 24]} />
        <meshLambertMaterial color="#da4b37" />
      </mesh>
      <group ref={wheel} position={[0, 8, 3.1]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={(i * Math.PI) / 2}>
            {[0.36, 1, 4.54, 6.29].map((y) => (
              <mesh key={y} position-y={y}>
                <cylinderGeometry args={[0.52, 0.57, 0.19, 16]} />
                <meshStandardMaterial color="#ffc158" />
              </mesh>
            ))}
            <mesh position-y={3}>
              <boxGeometry args={[0.2, 6, 0.25]} />
              <meshLambertMaterial color="#733c28" />
            </mesh>
            <mesh position={[0.52, 4, 0.16]}>
              <boxGeometry args={[1.2, 4, 0.12]} />
              <meshLambertMaterial color="#ffefbc" />
            </mesh>
            <mesh position={[0.52, 5.7, 0.24]}>
              <boxGeometry args={[1.2, 0.45, 0.13]} />
              <meshLambertMaterial color="#ff5539" />
            </mesh>
          </group>
        ))}
        <mesh>
          <sphereGeometry args={[0.64]} />
          <meshLambertMaterial color="#ffc83e" />
        </mesh>
      </group>
    </group>
  );
}
function Balloon({ x, y, z, color }: { x: number; y: number; z: number; color: string }) {
  const ref = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    ref.current!.position.y = elevation(x) + y + Math.sin(clock.elapsedTime * 0.72 + x) * 1.3;
  });
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh scale={[4.4, 5.6, 4.4]}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshLambertMaterial color={color} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} rotation-y={(i * Math.PI) / 3} scale={[4.43, 5.62, 4.43]}>
          <sphereGeometry args={[1, 6, 20, 0, Math.PI / 6]} />
          <meshLambertMaterial color="#fff2bd" />
        </mesh>
      ))}
      <mesh position-y={-4.97}>
        <cylinderGeometry args={[1.5, 1.08, 2]} />
        <meshLambertMaterial color="#d87643" />
      </mesh>
      <mesh position-y={-6.31}>
        <boxGeometry args={[2, 1.34, 2]} />
        <meshLambertMaterial color="#965435" />
      </mesh>
    </group>
  );
}
function Gate() {
  const banner = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 128;
    const g = c.getContext("2d")!;
    const ribbon = g.createLinearGradient(0, 0, 0, 128);
    ribbon.addColorStop(0, "#ff9e68");
    ribbon.addColorStop(0.24, "#f74d56");
    ribbon.addColorStop(1, "#ae244b");
    g.fillStyle = ribbon;
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = "#ffde84";
    g.fillRect(0, 5, 1024, 5);
    g.fillRect(0, 118, 1024, 5);
    g.fillStyle = "#fffde6";
    for (let x = 0; x < 32; x++)
      for (let y = 0; y < 4; y++)
        if ((x < 7 || x >= 25) && (x + y) % 2 === 0) g.fillRect(x * 32, y * 32, 32, 32);
    g.textAlign = "center";
    g.font = "italic 900 85px sans-serif";
    g.fillText("FINIBOO RALLY", 512, 97);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }, []);
  return (
    <group>
      {[-7, 7].map((x) => (
        <group key={x} position-x={x}>
          {[0.36, 1, 4.54, 6.29].map((y) => (
            <mesh key={y} position-y={y}>
              <cylinderGeometry args={[0.52, 0.57, 0.19, 16]} />
              <meshStandardMaterial color="#ffc158" />
            </mesh>
          ))}
          <mesh position-y={3}>
            <cylinderGeometry args={[0.28, 0.46, 6, 18]} />
            <meshLambertMaterial color="#f44e5a" />
          </mesh>
          <mesh position-y={6.45}>
            <sphereGeometry args={[0.5]} />
            <meshLambertMaterial color="#ffd942" />
          </mesh>
        </group>
      ))}
      <mesh position-y={5.5} rotation-y={Math.PI}>
        <planeGeometry args={[14, 1.8]} />
        <meshBasicMaterial map={banner} side={T.DoubleSide} />
      </mesh>
    </group>
  );
}
export function Valley({ cup, course }: { cup: number; course: Track }) {
  // Split the densest geometry spatially so both cameras can cull whole stands of trees.
  const batches = useMemo(() => {
      const props = landscape(course);
      return (Object.keys(props) as Shape[]).flatMap((kind) => {
        const tiles = new Map<string, Prop[]>();
        for (const p of props[kind]) {
          const key =
            props[kind].length > 3000 ? kind + ":" + Math.floor(p.x / 72) + ":" + Math.floor(p.z / 72) : kind;
          if (!tiles.has(key)) tiles.set(key, []);
          tiles.get(key)!.push(p);
        }
        return Array.from(tiles, ([key, items]) => ({ key, kind, items }));
      });
    }, [course]),
    track = useMemo(() => makeRoad(course), [course]);
  const terrain = useMemo(() => {
    const mesh = new T.PlaneGeometry(640, 640, 640, 1);
    const v = mesh.attributes.position;
    for (let i = 0; i < v.count; i++) v.setZ(i, elevation(v.getX(i)));
    mesh.computeVertexNormals();
    return mesh;
  }, []);
  const meadow = useMemo(() => {
    const map = paintGround();
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(13, 22);
    return map;
  }, []);
  useEffect(() => () => meadow.dispose(), [meadow]);
  const leaves = useMemo(paintLeaves, []);
  useEffect(() => () => leaves.dispose(), [leaves]);
  const paint = useMemo(() => brushwork(course === "cove"), [course]);
  useEffect(() => () => paint.dispose(), [paint]);
  return (
    <>
      {course === "star" ? <StarlightLoop /> : <color attach="background" args={["#61bef9"]} />}
      {course !== "star" && <Sky cup={cup} coast={course === "cove"} />}
      {course === "star" ? null : course === "cove" ? (
        <Lagoon />
      ) : (
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={-0.012} geometry={terrain}>
          <meshLambertMaterial map={meadow} />
        </mesh>
      )}
      <mesh geometry={track}>
        <meshBasicMaterial map={paint} vertexColors side={T.DoubleSide} />
      </mesh>
      <mesh geometry={track} receiveShadow>
        <shadowMaterial
          color="#483163"
          transparent
          opacity={0.32}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
          side={T.DoubleSide}
        />
      </mesh>
      {batches.map(({ key, kind, items }) => (
        <Batch key={key} kind={kind} props={items} leaves={kind === "sprig" ? leaves : undefined} />
      ))}
      {course === "wood" && (
        <>
          {" "}
          <Mill x={14} z={22} yaw={-2.5} />
          <Mill x={-118} z={20} yaw={0.15} />
        </>
      )}
      {course !== "star" && (
        <>
          <Balloon x={-25} y={16} z={64} color="#f64758" />
          <Balloon x={-51} y={22} z={49} color="#ffb222" />
          <Balloon x={-128} y={14} z={-41} color="#1ac7b5" />
        </>
      )}
      {course !== "star" && <Gate />}
    </>
  );
}
