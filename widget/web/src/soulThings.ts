/** What stands about for the days a Finiboo's link gives it: something to drink, somewhere to sit, and a calendar. Made for a Finiboo of size 1. */
import { type Group, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from "three";
import { ball, cut, drawn, flat, group, lathe, m, mug, ring, rod, skin, soft, star, tube } from "./props";

/** Its big mug, held in both paws. The middle of it is the middle. */
export function bigMug(): Group {
  const g = mug("#f08a7a");
  g.position.set(0, 0, 0);
  g.scale.setScalar(1.15);
  return g;
}

/** A tumbler of water. The water is called "water": squash it as it is drunk. */
export function glass(): Group {
  const clear = new MeshStandardMaterial({ color: "#eafaff", roughness: 0.08, transparent: true, opacity: 0.38, emissive: "#bfeaff", emissiveIntensity: 0.25, depthWrite: false });
  const wet = new MeshStandardMaterial({ color: "#6fcdf5", roughness: 0.15, transparent: true, opacity: 0.85, emissive: "#5fc3ff", emissiveIntensity: 0.3 });
  const water = group([0, -0.135, 0], m(lathe([[0, 0], [0.112, 0], [0.142, 0.21], [0, 0.21]]), wet), m(rod(0.142, 0.006), new MeshStandardMaterial({ color: "#c9f1ff", roughness: 0.1, emissive: "#c9f1ff", emissiveIntensity: 0.4 }), [0, 0.211, 0]));
  water.name = "water";
  const shell = m(lathe([[0, -0.16], [0.125, -0.16], [0.14, -0.14], [0.172, 0.16], [0.164, 0.165], [0.158, 0.16]]), clear), rim = m(ring(0.167, 0.008), flat("#ffffff", 0.8), [0, 0.162, 0], [Math.PI / 2, 0, 0]);
  shell.renderOrder = 4;
  const slice = group([0.13, 0.17, 0.02], m(rod(0.075, 0.02), "#ffe15e", [0, 0, 0], [Math.PI / 2, 0, 0]), m(rod(0.06, 0.024), "#fff7bd", [0, 0, 0], [Math.PI / 2, 0, 0]));
  return group([0, 0, 0], water, shell, rim, slice, m(tube(0.009, [-0.1, 0.1, 0.115], [-0.09, 0, 0.105], [-0.08, -0.09, 0.095]), flat("#ffffff", 0.75)));
}

/** A stump, just the height for a glass. */
export const stump = () => group([0, 0, 0], m(lathe([[0.25, 0], [0.215, 0.03], [0.185, 0.12], [0.18, 0.245], [0.17, 0.26], [0, 0.262]]), "#a9744c"), m(rod(0.158, 0.008), "#efd1a0", [0, 0.262, 0]), ...[0.05, 0.095, 0.135].map((r) => m(ring(r, 0.004), "#d3a46b", [0, 0.267, 0], [Math.PI / 2, 0, 0])),
  m(ball(0.055), "#7cc06a", [0.17, 0.03, 0.12], [0, 0, 0], [1.3, 0.5, 1]), m(ball(0.04), "#9ad380", [-0.17, 0.03, 0.13], [0, 0, 0], [1.4, 0.5, 1]));

/** Somewhere for you to sit. */
export const cushion = () => group([0, 0, 0], m(soft(0.62, 0.17, 0.52, 0.085), skin("#ffb7c9", 0.9), [0, 0.09, 0]), m(ball(0.028), skin("#fff1dc", 0.7), [0, 0.18, 0], [0, 0, 0], [1, 0.6, 1]),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => m(ball(0.036), skin("#fff1dc", 0.8), [x * 0.3, 0.07, z * 0.25])),
  m(cut((s) => { s.moveTo(0, -0.07); s.bezierCurveTo(-0.13, 0.01, -0.065, 0.1, 0, 0.038); s.bezierCurveTo(0.065, 0.1, 0.13, 0.01, 0, -0.07); }, 0.004, 0.004), skin("#fff1dc", 0.8), [0, 0.176, 0.12], [-Math.PI / 2, 0, 0]));

/** A bar and two great big weights, much too heavy for it. The middle of the bar is the middle, and they are 0.23 round. */
export function barbell(): Group {
  const weight = (k: number, r: number, wide: number, colour: string, x: number) => m(lathe([[0, -wide / 2], [r * 0.8, -wide / 2], [r, -wide / 2 + 0.03], [r, wide / 2 - 0.03], [r * 0.8, wide / 2], [0, wide / 2]]), skin(colour, 0.45), [k * x, 0, 0], [0, 0, Math.PI / 2]);
  const end = (k: number) => [weight(k, 0.23, 0.12, "#ff7f8f", 0.76), weight(k, 0.165, 0.09, "#ffc04d", 0.875), m(rod(0.05, 0.05), "#8f96ad", [k * 0.94, 0, 0], [0, 0, Math.PI / 2]), m(cut(star(0.1), 0.012), skin("#fff4d6", 0.5, 0.35), [k * 0.925, 0, 0], [0, (k * Math.PI) / 2, 0]),
    ...[0, 1, 2, 3, 4, 5].map((i) => m(ball(0.022), "#ffd9de", [k * 0.698, Math.cos(i * 1.047) * 0.155, Math.sin(i * 1.047) * 0.155], [0, 0, 0], [0.5, 1, 1]))];
  return group([0, 0, 0], m(rod(0.026, 1.86), skin("#aab2c8", 0.3, 0.1), [0, 0, 0], [0, 0, Math.PI / 2]), ...end(-1), ...end(1));
}

/** Somewhere soft to stretch. One end has not quite unrolled. */
export const mat = () => group([0, 0, 0], m(soft(1.62, 0.03, 1.02, 0.014), skin("#7fd0c4", 0.95), [0, 0.012, 0.1]), m(soft(1.5, 0.006, 0.9, 0.003), skin("#a9e4d9", 0.95), [0, 0.029, 0.1]), m(rod(0.06, 1.02), skin("#7fd0c4", 0.95), [0.82, 0.062, 0.1], [Math.PI / 2, 0, 0]), ...[-1, 1].map((k) => m(rod(0.034, 0.012), "#5fb4a8", [0.82, 0.062, 0.1 + k * 0.512], [Math.PI / 2, 0, 0])),
  m(cut(star(0.13), 0.002, 0.001), skin("#e9fbf5", 0.9), [-0.58, 0.034, 0.42], [-Math.PI / 2, 0, 0.3]));

export type Leaf = "far" | "soon" | "today" | "over";
const W = 0.46, H = 0.5;
/** What is on a page. There is never a number: it knows how long it is, and you do too. */
function page(what: Leaf | "next") {
  return drawn(368, 400, (c) => {
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 368, 400);
    c.fillStyle = what === "today" ? "#ffb52e" : what === "over" ? "#ff8fb4" : "#6f8df0"; c.fillRect(0, 0, 368, 84);
    c.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(64 + i * 60, 44, 11, 0, 7); c.fill(); }
    const shape = (x: number, y: number, r: number, heart: boolean) => {
      c.beginPath();
      if (heart) { c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.9, y - r * 1.3, x, y - r * 0.4); c.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.8, y - r * 0.2, x, y + r); }
      else for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.5 : r, t = (i * Math.PI) / 5; c[i ? "lineTo" : "moveTo"](x + Math.sin(t) * k, y - Math.cos(t) * k); }
      c.closePath(); c.fill();
    };
    c.lineCap = "round";
    if (what === "today") { c.fillStyle = "#ffe9a3"; shape(184, 246, 142, false); c.fillStyle = "#ffb52e"; shape(184, 246, 112, false); c.fillStyle = "#fff"; c.beginPath(); c.arc(146, 214, 12, 0, 7); c.fill(); }
    else if (what === "over") { c.fillStyle = "#ffd5e2"; shape(184, 244, 112, true); c.fillStyle = "#ff6f9f"; shape(184, 244, 84, true); }
    else { // little days, crossed off as they go
      const done = what === "far" ? 3 : what === "soon" ? 14 : 15;
      for (let i = 0; i < 16; i++) {
        const x = 66 + (i % 4) * 79, y = 134 + Math.floor(i / 4) * 68;
        if (i === 15) { c.fillStyle = "#ffb52e"; shape(x, y, 27, false); continue; }
        c.fillStyle = "#dfe6fb"; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
        if (i >= done) continue;
        c.strokeStyle = "#ff7e9d"; c.lineWidth = 8; c.beginPath(); c.moveTo(x - 13, y - 11); c.lineTo(x + 13, y + 11); c.moveTo(x + 13, y - 12); c.lineTo(x - 13, y + 12); c.stroke();
      }
    }
  });
}
const paper = (what: Leaf | "next", at: number) => { const g = new PlaneGeometry(W, H, 10, 12); g.translate(0, -H / 2, 0); const o = m(g, new MeshBasicMaterial({ map: page(what), side: 2, toneMapped: false }), [0, H / 2, at]); o.castShadow = false; return o; };
/** On a post, at the height of a paw. The page that comes off is called "page". */
export function calendar(what: Leaf): Group {
  const top = paper(what, 0.047), wood = "#b9835a";
  top.name = "page";
  return group([0, 0, 0], m(rod(0.028, 0.72), wood, [0, 0.3, -0.03]), m(soft(W + 0.09, H + 0.09, 0.05, 0.02), wood, [0, 0.72, 0]), m(new PlaneGeometry(W, H), new MeshBasicMaterial({ map: page(what === "soon" ? "next" : what), toneMapped: false }), [0, 0.72, 0.033]),
    (() => { const g = group([0, 0.72, 0], top); g.name = "hook"; return g; })(), ...[-1, 1].map((k) => m(ring(0.03, 0.009), "#8f96ad", [k * 0.12, 0.72 + H / 2 + 0.005, 0.045], [0, Math.PI / 2, 0])),
    ...(what === "today" ? [-1, 1].map((k) => m(cut(star(0.07), 0.02), skin("#ffd84d", 0.3, 0.4), [k * 0.27, 1, 0.03], [0, 0, k * -0.25])) : []));
}
