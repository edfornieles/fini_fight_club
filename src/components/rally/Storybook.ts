import * as T from "three";
import { courses, elevation, length, type Track } from "../../game/rally/course";
import { createRng } from "../../game/rng";
import type { Place } from "./landmarks";

// A folded, arching palm leaf with a raised rib and cut edges.
export function frondGeometry() {
  const pos: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const w = Math.pow(Math.sin(u * Math.PI), 0.7) * (i % 2 ? 0.71 : 1);
    for (let k = -1; k <= 1; k++) {
      const y = 2.85 * u - 3.7 * u * u;
      pos.push(u + Math.abs(k) * w * 0.08, y - Math.abs(k) * w * 0.31, k * w);
      const c = new T.Color("#5b9593").lerp(new T.Color("#fff495"), u * 0.91);
      c.multiplyScalar(k === 0 ? 1.3 : k < 0 ? 0.9 : 0.7);
      colors.push(c.r, c.g, c.b);
    }
    if (i)
      for (let k = 0; k < 2; k++) {
        const j = i * 3 + k;
        indices.push(j - 3, j - 2, j, j - 2, j + 1, j);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Cool the underside of architecture and pick out top edges with warm light.
// The wash follows the mesh, including objects rendered in the mirror.
export function paintedFinish(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    "varying vec3 vWash;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
 #include <begin_vertex>
 vWash=position;
 `,
    );
  shader.fragmentShader =
    "varying vec3 vWash;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 float brush=sin(vWash.z*22.+vWash.x*13.+sin(vWash.y*37.))*sin(vWash.y*24.+vWash.x*6.);
 float sunlit=smoothstep(-.49,.58,vWash.y+.055*brush);
 outgoingLight*=mix(vec3(.67,.68,.83),vec3(1.16,1.09,.98),sunlit);
 outgoingLight+=diffuseColor.rgb*(.09+.035*brush)+vec3(.022,.013,.033)*(1.-sunlit);
 #include <opaque_fragment>
 `,
    );
}

export function roadside(course: Track, put: Place) {
  const rng = createRng(722);
  const { road } = courses[course],
    bay = course === "cove";
  for (let s = 4; s < length; s += 12) {
    for (const side of [-1, 1]) {
      const p = road(s, side * (bay ? 7.96 : 8.45));
      const ground = road(s, side * 7).y - elevation(p.x);
      const finish = bay ? "#154764" : "#54314a",
        metal = "#e7a044";
      const garden = bay
        ? (s < 52 && side === 1) || (s > 100 && s < 208) || (s > 470 && s < 545)
        : s < 210 || (s > 282 && s < 380) || s > 521;
      if (garden || (s > 386 && s < 456)) {
        const h = bay ? 3.67 : 3.25;
        const ring = (y: number, r: number, height: number, col: string) =>
          put("pole", p.x, ground + y, p.z, r, height, r, col);
        ring(h / 2 - 0.5, 0.078, h + 1, finish);
        ring(0.24, 0.24, 0.73, finish);
        ring(0.6, 0.2, 0.1, metal);
        ring(h - 0.38, 0.15, 0.23, metal);
        ring(h - 0.2, 0.34, 0.18, finish);
        put("light", p.x, ground + h + 0.16, p.z, 0.285, 0.43, 0.285, bay ? "#fff3ad" : "#ffca62");
        for (let j = 0; j < 4; j++) {
          const a = (j * Math.PI) / 2;
          put(
            "pole",
            p.x + 0.268 * Math.cos(a),
            ground + h + 0.14,
            p.z + 0.268 * Math.sin(a),
            0.026,
            0.74,
            0.026,
            finish,
          );
        }
        put("cone", p.x, ground + h + 0.7, p.z, 0.51, 0.5, 0.51, finish);
        put("round", p.x, ground + h + 0.99, p.z, 0.105, 0.14, 0.105, metal);
        if (garden) {
          const col = rng.pick(["#ff4778", "#fff4bd", "#ffab41", "#b999ff"]);
          for (let k = 0; k < 3; k++) {
            const q = road(s + k * 0.84 - 0.84, side * (bay ? 7.99 : 8.12));
            const y = ground + elevation(p.x) - elevation(q.x);
            put("pole", q.x, y + 0.26, q.z, 0.48, 0.65, 0.48, bay ? "#c75b40" : "#8a4531");
            put("drum", q.x, y + 0.52, q.z, 0.51, 0.14, 0.51, "#ffe39d");
            put("leaf", q.x, y + 0.7, q.z, 0.66, 0.43, 0.61, "#378759");
            for (let j = 0; j < 10; j++) {
              const a = j * 2.4;
              put(
                "leaf",
                q.x + 0.46 * Math.sin(a),
                y + rng.range(0.75, 1.13),
                q.z + 0.46 * Math.cos(a),
                0.15,
                0.14,
                0.16,
                j % 3 ? col : "#fff8d2",
              );
            }
          }
        }
      }
    }
  }
  // Stalactites, jewel clusters and gilt ribbing bring the tunnel close to the road.
  for (let s = 395; s <= 446; s += 5) {
    for (const n of [-1, 1]) {
      const p = road(s, n * 8.24),
        y = p.y - elevation(p.x);
      for (let j = -1; j <= 1; j++) {
        const r = rng.range(0.55, 1.38);
        put(
          "speck",
          p.x + p.dx * j * 0.48,
          y + r * 0.69,
          p.z + p.dz * j * 0.48,
          0.39,
          r,
          0.44,
          bay ? "#86ffff" : "#f3a8ff",
          p.yaw,
          j * 0.35,
        );
      }
      for (let j = 1; j <= 8; j++) {
        const a = (j * Math.PI) / 16,
          q = road(s, n * Math.cos(a) * 9.19);
        const h = q.y - elevation(q.x) + 9.59 * Math.sin(a) - 0.27;
        put("box", q.x, h, q.z, 0.48, 2.08, 0.45, "#547495", q.yaw, n * a);
        if (j % 2 === 0) put("light", q.x, h - 0.3, q.z, 0.18, 0.26, 0.18, bay ? "#ffef8c" : "#bcffec");
      }
    }
  }
}

// Orchard skyline. Keep the silhouettes out beyond the road rather than
// putting more obstacles in the driver's sight line.
export function orchard(put: Place) {
  const rng = createRng(8264);
  for (const [x, z, r] of [
    [-196, 60, 26],
    [-183, 95, 25],
    [-149, 91, 19],
    [-208, 15, 17],
    [-194, -29, 22],
    [-58, 128, 26],
    [43, 48, 23],
    [48, -32, 26],
  ]) {
    const h = rng.range(8, 16);
    put("leaf", x, -4, z, r, h, r, "#679c7a");
    put("leaf", x, -2, z, r * 0.94, h, r * 0.95, "#92b752");
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        d = rng.range(0, r * 0.83),
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      const y = h * Math.sqrt(1 - (d / r) ** 2) - 3;
      for (let j = 0; j < 3; j++)
        put(
          "cone",
          px,
          y + 1.4 + j * 2.1,
          pz,
          3 - j * 0.64,
          6.1 - j * 0.6,
          3 - j * 0.64,
          ["#366b70", "#458775", "#71a765"][j],
        );
    }
  }
  for (const [x, z, r] of [
    [-186, 28, 7],
    [-151, 74, 5.4],
    [-56, 110, 5.6],
    [32, -9, 5.9],
  ]) {
    const skin = rng.pick(["#f48b35", "#ef5042", "#f94a59"]);
    // Enormous apple cottages with a stem, pitched leaf, dormers and a round front door.
    for (const n of [-1, 1]) put("round", x + n * r * 0.27, r * 0.93, z, r * 0.8, r, r * 0.93, skin);
    put("pole", x, r * 2, z, r * 0.075, r * 0.83, r * 0.075, "#714739", 0, 0.29);
    put("leaf", x + r * 0.4, r * 2.24, z, r * 0.7, r * 0.11, r * 0.39, "#82c33c", 0.41, 0.52);
    put("leaf", x - r * 0.36, r * 2, z, r * 0.61, r * 0.1, r * 0.32, "#439549", -0.33, -0.36);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI * 0.25,
        px = x + Math.sin(a) * r * 0.941,
        pz = z + Math.cos(a) * r * 0.941;
      for (const [depth, scale, col] of [
        [0, 1.28, "#874034"],
        [0.12, 1.05, "#ffcd66"],
        [0.24, 0.86, "#fffaac"],
      ] as const)
        put("round", px + depth * Math.sin(a), r, pz + depth * Math.cos(a), scale, scale, 0.45, col, a);
      for (const [w, h] of [
        [0.12, 2],
        [2, 0.12],
      ])
        put("box", px + 0.72 * Math.sin(a), r, pz + 0.72 * Math.cos(a), w, h, 0.12, "#8a5433", a);
    }
  }
  for (let s = 166; s < 285; s += 7) {
    const q = courses.wood.road(s, -12 - rng.range(0, 5)),
      r = rng.range(2, 3.5);
    put("pole", q.x, 2.3, q.z, 0.42, 5, 0.42, "#8e4c39", 0, 0.14);
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4,
        x = q.x + Math.cos(a) * r * 0.77,
        z = q.z + Math.sin(a) * r * 0.77,
        y = 4.2 + (j % 3) * 0.82;
      put("leaf", x, y, z, r * 0.7, r * 0.65, r * 0.7, ["#a44527", "#e77a38", "#ffba44"][j % 3]);
      for (let m = 0; m < 5; m++) {
        const angle = a + m * 2.4;
        put(
          "sprig",
          x + Math.cos(angle) * r * 0.58,
          y + rng.range(-0.37, 0.55) * r,
          z + Math.sin(angle) * r * 0.58,
          r * 1.15,
          r * 0.87,
          1,
          j % 3 ? "#ffbf45" : "#e27c39",
          angle,
          rng.range(-0.52, 0.52),
        );
      }
      put(
        "round",
        x + Math.cos(a) * r * 0.56,
        y - r * 0.34,
        z + Math.sin(a) * r * 0.56,
        0.37,
        0.4,
        0.37,
        "#df2739",
      );
    }
  }
}
