import { useMemo } from "react";
import * as T from "three";
import { mergeBufferGeometries, RoundedBoxGeometry } from "three-stdlib";

// Bake the brasswork and lacquer into one draw per kart, including the colour
// break between the bright upper panels and the plum-coloured underside.
function bodywork(paint: string, index: number) {
  const bits: T.BufferGeometry[] = [];
  const gold = "#f5ae49",
    highlight = "#fff4b3",
    ink = "#372643",
    ivory = "#fff4cd";
  function part(g: T.BufferGeometry, x: number, y: number, z: number, col: string, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    const geo = g.index ? g.toNonIndexed() : g;
    const attr = geo.attributes.normal,
      colors = new Float32Array(attr.count * 3);
    const base = new T.Color(col),
      shade = new T.Color("#412344"),
      lit = new T.Color("#ffedc1"),
      c = new T.Color();
    for (let i = 0; i < attr.count; i++) {
      const up = attr.getY(i) * 0.85 - attr.getX(i) * 0.3;
      c.copy(base)
        .lerp(shade, up < -0.18 ? 0.38 : 0.04)
        .lerp(lit, up > 0.59 ? 0.31 : up > 0.17 ? 0.08 : 0);
      c.toArray(colors, i * 3);
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    geo.translate(x, y, z);
    bits.push(geo);
  }
  const pill = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, tilt = 0) =>
    part(new T.SphereGeometry(1, 14, 9).scale(w, h, d), x, y, z, color, 0, 0, tilt);
  const ring = (x: number, y: number, z: number, r: number, t: number, color: string) =>
    part(new T.TorusGeometry(r, t, 7, 24), x, y, z, color);
  const bar = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    part(new RoundedBoxGeometry(w, h, d, 1, Math.min(h, d) * 0.35), x, y, z, c);
  bar(0, 0.29, -1.075, 1.44, 0.14, 0.19, ink);
  bar(0, 0.32, -1.17, 1.27, 0.042, 0.053, gold);
  bar(0, 0.51, -1.09, 0.55, 0.31, 0.088, gold);
  bar(0, 0.51, -1.14, 0.48, 0.245, 0.042, ink);
  // Heart-shaped ruby and a pair of enamel wings.
  for (const n of [-1, 1]) {
    pill(n * 0.039, 0.51, -1.18, 0.053, 0.09, 0.027, "#ff6979", -n * 0.65);
    for (let j = 0; j < 2; j++)
      pill(n * 0.146, 0.5 - j * 0.048, -1.18, 0.067 - j * 0.012, 0.019, 0.014, ivory, n * 0.38);
    ring(n * 0.45, 0.489, -1.19, 0.146, 0.031, gold);
    ring(n * 0.45, 0.489, -1.204, 0.115, 0.024, ink);
    pill(n * 0.45, 0.489, -1.221, 0.081, 0.081, 0.013, "#ffb351");
    // Curved mudguards around the open wheels.
    for (const f of [-1, 1]) {
      const radius = index === 1 ? 0.52 : 0.405;
      const x = n * (index === 1 ? 0.91 : 0.78),
        y = index === 1 ? 0.46 : 0.35;
      const hood = new T.CylinderGeometry(radius, radius, index === 1 ? 0.61 : 0.49, 22, 1, true, -1.28, 2.56);
      part(hood, x, y, f * 0.69, paint, -Math.PI / 2, Math.PI / 2, 0);
      for (const edge of [-1, 1]) {
        const trim = new T.TorusGeometry(radius, 0.019, 5, 22, 2.56).rotateZ(Math.PI / 2 - 1.28);
        part(trim, x + (index === 1 ? 0.305 : 0.245) * edge, y, f * 0.69, gold, 0, Math.PI / 2, 0);
      }
    }
    bar(n * 0.76, 0.45, 0, 0.125, 0.26, 0.68, paint);
    bar(n * 0.825, 0.49, 0, 0.025, 0.046, 0.52, ivory);
    ring(n * 0.48, 0.585, 1.143, 0.159, 0.03, gold);
    ring(n * 0.657, 0.68, -1.079, 0.082, 0.023, gold);
    bar(n * 0.438, 0.905, -1.124, 0.41, 0.045, 0.025, highlight);
    if (index === 0) {
      for (let i = 0; i < 3; i++) {
        const x = n * (0.88 - i * 0.025),
          y = 1.09 - i * 0.08;
        pill(x, y, -0.953, 0.245 - i * 0.026, 0.056, 0.12, ivory, n * (0.7 - i * 0.17));
      }
      pill(n * 0.74, 0.965, -1.029, 0.094, 0.1, 0.095, gold);
      pill(n * 0.74, 0.975, -1.099, 0.062, 0.065, 0.054, "#45d8ef");
    }
  }
  return mergeBufferGeometries(bits)!;
}
export function Coachwork({ paint, index }: { paint: string; index: number }) {
  const geometry = useMemo(() => bodywork(paint, index), [paint, index]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        vertexColors
        roughness={0.38}
        side={T.DoubleSide}
        emissive="#30152f"
        emissiveIntensity={0.34}
      />
    </mesh>
  );
}
