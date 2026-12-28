/** A roasted chestnut: a glossy brown nut with a pale foot and a split where the heat got in. */
import { ball, Painting, ramp, rope, shaped, turned } from "../three/paintKit";

export const chestnutModel = () => {
  const g = new Painting();
  const nut = shaped(turned([[0, -0.4], [0.2, -0.385], [0.41, -0.26], [0.5, -0.02], [0.44, 0.2], [0.26, 0.37], [0.09, 0.46], [0.03, 0.55], [0, 0.56]], 56, 40), (p) => { p.z *= 0.72; });
  g.add(nut, (p, c) => ramp(c, (p.y + 0.4) / 0.95 + Math.sin(Math.atan2(p.x, p.z) * 13) * 0.04, "#4a1f12", "#7a3318", "#a4501f", "#8a3f1b"), { gloss: 1, glow: 0.1 });
  g.add(shaped(ball.clone(), (p) => { p.z *= 0.72; }), (p, c) => ramp(c, p.y * 0.5 + 0.5, "#c79a68", "#ecd2a2"), { brush: 1.4 }, [0, -0.29, 0], [0, 0, 0], [0.37, 0.125, 0.37]);
  g.add(rope([[-0.15, 0.24, 0.27], [-0.03, 0.13, 0.345], [0.04, 0.16, 0.34], [0.17, 0.02, 0.35]], (u) => 0.035 * Math.sin(Math.PI * (0.06 + u * 0.88)), 26, 10), (p, c) => ramp(c, p.y * 3, "#ffb64a", "#fff0b8"), { glow: 0.9, line: 0.8 });
  for (const [x, y] of [[-0.06, 0.5], [0.05, 0.52], [0, 0.55]]) g.add(ball, "#e5c48f", { line: 0 }, [x, y, 0.01], [0, 0, x * 5], [0.012, 0.07, 0.012]);
  return g.done();
};
