import { createRng } from "../../game/rng";
import { elevation, road } from "../../game/rally/course";

export type Shape =
  | "frond"
  | "round"
  | "box"
  | "cone"
  | "pole"
  | "leaf"
  | "shade"
  | "speck"
  | "sprig"
  | "drum"
  | "roof"
  | "light"
  | "pennant";
export type Place = (
  type: Shape,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  col: string,
  angle?: number,
  lean?: number,
) => void;

const cottages = [
  [-15, -8],
  [-17, -20],
  [16, -13],
  [17, 2],
  [-14, 15],
  [-17, 29],
  [16, 40],
  [13, 56],
  [-8, 87],
  [-23, 93],
  [-40, 96],
  [-53, 94],
  [-57, 57],
  [-44, 49],
  [-34, 55],
] as const;
export function builtUp(x: number, z: number) {
  return (
    cottages.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 56) ||
    Math.hypot(x + 90, z - 12) < 26 ||
    (Math.abs(x) < 25 && z > -34 && z < 70)
  );
}

// Round bakery houses and the hilltop observatory share stepped, flared roofs.
// Use the valley's instance batches so windows and trim don't need separate draws.
export function landmarks(place: Place) {
  const put = place;
  const rng = createRng(930);
  const wood = "#793f3a",
    gold = "#ffbd48",
    cream = "#fff1c7";
  function tower(x: number, z: number, r: number, h: number, roof: string, palace = false) {
    // Anchor trim to the foundation, even on the ascent.
    const put: Place = (kind, px, py, pz, ...rest) =>
      place(kind, px, py + elevation(x) - elevation(px), pz, ...rest);
    const ring = (y: number, width: number, height: number, color: string) =>
      put("drum", x, y, z, width, height, width, color);
    ring(h / 2 - 0.65, r, h + 1.3, rng.pick([cream, "#ffe2ac", "#fff4df"]));
    ring(0.34, r * 1.04, 0.72, "#bb7970");
    ring(h - 0.38, r * 1.04, 0.24, wood);
    ring(h - 0.1, r * 1.12, 0.26, gold);
    const awning = rng.pick(["#e44948", "#31908f", "#ff9935"]);
    if (!palace) ring(3.05, r * 1.03, 0.19, wood);
    const rise = r * (palace ? 2.55 : 1.23);
    for (let k = 0; k < 4; k++) {
      const w = r * [1.28, 1, 0.74, 0.47][k];
      put(
        "roof",
        x,
        h + (k + 0.5) * rise * 0.22,
        z,
        w,
        rise * 0.24,
        w,
        k % 2 ? roof : palace ? "#247091" : "#b8493f",
      );
    }
    put("cone", x, h + rise * 0.99, z, r * 0.31, rise * 0.34, r * 0.31, roof);
    const tip = h + rise * 1.15;
    put("round", x, tip, z, 0.32, 0.43, 0.32, gold);
    if (palace) {
      ring(tip + 1, 0.065, 2.4, wood);
      put("pennant", x + 1.15, tip + 1.65, z, 1.16, 0.63, 0.07, "#ff5270", 0, Math.PI / 2);
    } else {
      put("box", x + r * 0.65, h + r * 0.56, z, 0.86, r * 1.1, 0.87, "#b36146");
      put("box", x + r * 0.65, h + r * 1.11, z, 1.08, 0.33, 1.08, cream);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      function trim(y: number, w: number, height: number, depth: number, color: string, offset = 0) {
        put(
          "box",
          x + Math.sin(a) * (r + depth) + Math.cos(a) * offset,
          y,
          z + Math.cos(a) * (r + depth) - Math.sin(a) * offset,
          w,
          height,
          0.13,
          color,
          a,
        );
      }
      trim(h / 2, 0.17, h, -0.04, wood, r * 0.302);
      if (!palace) {
        if (i % 3 === 0) {
          trim(1.27, 1.83, 2.76, 0.04, wood);
          trim(1.17, 1.55, 2.37, 0.11, "#30838a");
          trim(1.76, 0.86, 0.67, 0.17, "#ffe69a");
          trim(0.95, 0.16, 0.17, 0.21, gold, 0.48);
        } else {
          trim(1.48, 1.77, 1.9, 0.01, wood);
          trim(1.48, 1.53, 1.62, 0.09, "#febb6c");
          trim(1.48, 0.1, 1.72, 0.15, wood);
          trim(1.76, 1.57, 0.1, 0.16, wood);
        }
        for (let j = -2; j <= 2; j++) {
          const u = j * 0.45;
          const tint = j % 2 ? cream : awning;
          put(
            "box",
            x + Math.sin(a) * (r + 0.51) + Math.cos(a) * u,
            2.85,
            z + Math.cos(a) * (r + 0.51) - Math.sin(a) * u,
            0.46,
            0.13,
            1.24,
            tint,
            a,
          );
          put(
            "leaf",
            x + Math.sin(a) * (r + 1.09) + Math.cos(a) * u,
            2.74,
            z + Math.cos(a) * (r + 1.09) - Math.sin(a) * u,
            0.24,
            0.24,
            0.1,
            tint,
            a,
          );
        }
      }
      for (let y = h - 1.65; y > (palace ? 1.3 : 3); y -= 3.1) {
        trim(y, 1.18, 1.81, 0, wood);
        trim(y, 0.92, 1.51, 0.04, "#ffdf81");
        trim(y, 0.09, 1.52, 0.08, wood);
        trim(y + 0.14, 1, 0.1, 0.1, wood);
        trim(y - 0.88, 1.45, 0.19, 0.14, cream);
        if (!palace && y > 3)
          for (let j = -2; j <= 2; j++)
            put(
              "leaf",
              x + Math.sin(a) * (r + 0.26) + Math.cos(a) * j * 0.26,
              y - 0.71,
              z + Math.cos(a) * (r + 0.26) - Math.sin(a) * j * 0.26,
              0.21,
              0.18,
              0.24,
              j % 2 ? "#ff6083" : "#698934",
            );
      }
    }
    for (let k = 0; k < 7; k++) {
      const a = rng.next() * Math.PI * 2,
        len = rng.int(4, 13);
      for (let j = 0; j < len; j++) {
        const angle = a + 0.034 * Math.sin(j * 1.5),
          size = 0.55 * (1 - j / (len + 2));
        put(
          "leaf",
          x + Math.sin(angle) * (r + 0.17),
          h - 0.28 - j * 0.25,
          z + Math.cos(angle) * (r + 0.17),
          size,
          0.35,
          size,
          rng.pick(["#347355", "#75a945", "#9abb43"]),
        );
      }
    }
    put("shade", x + 1, 0.017, z, r * 1.46, 0.006, r * 1.18, "#513044");
  }
  for (const [x, z] of cottages)
    tower(x, z, rng.range(3.4, 4.6), rng.pick([5.1, 7.8, 8.4]), rng.pick(["#f77545", "#f29547", "#df5352"]));
  tower(-90, 12, 7, 23, "#3ab9c1", true);
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4;
    tower(-90 + Math.cos(a) * 13, 12 + Math.sin(a) * 13, 3.8, i % 2 ? 14 : 10, "#3ab9c1", true);
  }
  // Lantern strings curve down between matching posts, well above the racing line.
  for (const s of [19, 45, 86, 403, 426, 451, 477, 502, 574]) {
    const grove = s >= 403 && s <= 502;
    for (const n of [-1, 1]) {
      const p = road(s, n * 8.7);
      put("pole", p.x, 4, p.z, 0.18, 8, 0.18, wood);
      put("light", p.x, 8, p.z, 0.31, 0.46, 0.31, "#ffe989");
    }
    for (let i = -10; i <= 10; i++) {
      const p = road(s, i * 0.84),
        y = 6.3 + 1.6 * (i / 10) ** 2;
      put("box", p.x, y, p.z, 0.93, 0.05, 0.055, wood, p.yaw, -i * 0.037);
      if (grove) {
        if (i % 2) continue;
        put("pole", p.x, y - 0.39, p.z, 0.027, 0.78, 0.027, wood);
        put("light", p.x, y - 0.93, p.z, 0.27, 0.42, 0.27, i % 4 ? "#fff3aa" : "#a1fff1");
        put("drum", p.x, y - 0.56, p.z, 0.18, 0.13, 0.18, gold);
        put("drum", p.x, y - 1.31, p.z, 0.16, 0.15, 0.16, gold);
      } else
        put(
          "pennant",
          p.x,
          y - 0.43,
          p.z,
          0.36,
          0.85,
          0.07,
          ["#ef4859", "#ffc94f", "#38b4ac", cream][(i + 10) % 4],
          p.yaw,
          Math.PI,
        );
    }
  }
}
