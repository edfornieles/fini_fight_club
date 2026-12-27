/** Two things found on the way through a cup, painted like the pantry's: a bolt that fills a Mega bar, and a star that has fallen. */
import { ExtrudeGeometry, Shape } from "three";
import { ball, Painting, pillow, ramp } from "./paintKit";

const TAU = Math.PI * 2;

export const giftModels = {
  bolt() {
    const s = new Shape();
    [[0.1, 0.5], [-0.27, -0.04], [-0.04, -0.04], [-0.12, -0.5], [0.28, 0.1], [0.05, 0.1], [0.24, 0.5]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const cut = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 4 });
    const g = new Painting().add(cut, (p, c) => ramp(c, p.y * 0.8 + 0.5, "#ff9d2e", "#ffcf3d", "#fff2a6"), { gloss: 0.9, glow: 0.7, brush: 0.4 }, [0, 0, -0.05]);
    return g.done(0.95);
  },
  star() {
    const face = pillow((u) => { const a = u * TAU, r = 0.52 * (0.52 + 0.48 * ((Math.cos(a * 5) + 1) / 2) ** 1.15); return [Math.sin(a) * r, Math.cos(a) * r]; }, 0.17, undefined, 80, 12);
    const g = new Painting().add(face, (p, c) => ramp(c, p.y * 0.7 + 0.5 + Math.sin(p.x * 9 + p.y * 7) * 0.08, "#ff8f6b", "#ffc84f", "#fff3b0"), { gloss: 0.8, glow: 0.6, brush: 0.7 });
    for (const [x, y, r] of [[-0.17, -0.12, 0.05], [0.2, 0.05, 0.036], [0.05, -0.25, 0.028]]) g.add(ball, "#f0955a", { brush: 0.4 }, [x, y, 0.13], [0, 0, 0], [r, r, r * 0.5]);
    return g.done(0.95);
  },
};
