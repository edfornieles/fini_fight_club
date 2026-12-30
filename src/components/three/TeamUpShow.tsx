/**
 * Two Finiboos doing something together. Each of the ten team-ups has its own little show: painted things that
 * fly, fall or grow around the pair, over in about two seconds. Looks only: teamups.ts says what each one does.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, CylinderGeometry, DoubleSide, type Group, type Material, Mesh, ShaderMaterial, TorusGeometry } from "three";
import { beatClock, TEAM_UP_AT } from "../../game/dojo/beats";
import { teamUp, type TeamUpId } from "../../game/dojo/teamups";
import { familyColor } from "../../lib/familyTheme";
import { STAR } from "./FiniShots";
import { giftModels } from "./giftModels";
import { ball, bead, leaf, leafPaint, Painting, pillow, ramp, turned, type V3 } from "./paintKit";

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (u: number) => u * u * (3 - 2 * u);
/** Springs up a little too far, then settles. */
const spring = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);
/** A steady jumble, the same every time. */
const mix = (i: number, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const models = {
  petal: () => new Painting().add(pillow((u) => [Math.sin(u * TAU) * 0.3, Math.cos(u * TAU) * 0.45 + (Math.abs(u - 0.5) < 0.04 ? 0.1 : 0)], 0.05, (p) => { p.z += p.y * p.y * 0.6; }, 20, 6), (p, c) => ramp(c, p.y + 0.5, "#e8588f", "#ff9dc0", "#ffe3ec"), { glow: 0.5, brush: 0.5 }).done(1),
  leaf: () => new Painting().add(leaf(0.9, 0.42, { curl: 0.3 }), leafPaint(0.9, "#3f7d3c", "#b5d95f", "#e7f0a8"), {}).done(1),
  mushroom: () => {
    const g = new Painting().add(turned([[0, -0.5], [0.15, -0.49], [0.12, -0.2], [0.14, 0.06], [0, 0.08]], 24, 14), (p, c) => ramp(c, p.y + 0.6, "#d9bf9b", "#fff4dc"), { brush: 0.7 });
    g.add(turned([[0.02, 0], [0.36, -0.03], [0.44, 0.06], [0.34, 0.29], [0.14, 0.43], [0, 0.45]], 32, 20), (p, c) => ramp(c, p.y * 2 + 0.1, "#6a45b8", "#a873ee", "#d6b3ff"), { gloss: 0.6, glow: 0.3 });
    for (const [a, y, r] of [[0.1, 0.2, 0.36], [1.5, 0.12, 0.41], [2.9, 0.22, 0.35], [4.2, 0.14, 0.4], [5.4, 0.27, 0.3], [0.8, 0.36, 0.22]]) g.add(bead, "#fff6e2", { line: 0, brush: 0.3 }, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], [0.065, 0.06, 0.035]);
    return g.done(1);
  },
  sweet: () => {
    const g = new Painting().add(ball, (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(Math.atan2(p.y, p.x) * 3 + Math.hypot(p.x, p.y) * 4), "#ff6fa3", "#ff9ec2", "#fff1e0"), { gloss: 1, glow: 0.4 }, [0, 0, 0], [0, 0, 0], [0.3, 0.3, 0.24]);
    for (const s of [-1, 1]) g.add(pillow((u) => { const a = u * TAU; return [Math.cos(a) * 0.16 * (1 + 0.14 * Math.cos(a * 7)), Math.sin(a) * 0.24]; }, 0.04, undefined, 40, 6), (p, c) => ramp(c, 0.5 + 0.5 * Math.sin(p.y * 40), "#ff7fb0", "#ffd9e6"), { gloss: 0.6 }, [s * 0.4, 0, 0]);
    return g.done(1);
  },
  marshmallow: () => new Painting().add(turned([[0, -0.4], [0.32, -0.4], [0.41, -0.3], [0.41, 0.28], [0.32, 0.4], [0, 0.4]], 40, 24), (p, c) => ramp(c, p.y * 1.1 + 0.62 + Math.sin(p.x * 11 + p.z * 7) * 0.07, "#8a4a1f", "#e2a052", "#fff0dc", "#fffaf2"), { glow: 0.35, brush: 0.8 }).done(1),
  flame: () => new Painting().add(turned([[0, -0.5], [0.2, -0.42], [0.31, -0.18], [0.24, 0.08], [0.09, 0.32], [0, 0.56]], 28, 24), (p, c) => ramp(c, p.y + 0.5, "#fff2a0", "#ffb52e", "#ff6a2b", "#f0402c"), { glow: 1, brush: 0.6 }).done(1),
  shield: () => {
    const face = (k: number) => pillow((u) => { const a = u * TAU, y = Math.cos(a), x = Math.sin(a); return [x * 0.4 * k * (y < 0 ? 1 - 0.55 * y * y : 1), y * 0.5 * k]; }, 0.08, undefined, 48, 8);
    const g = new Painting().add(face(1), (p, c) => ramp(c, p.y + 0.5, "#a85f10", "#f6b53c", "#ffe08a"), { gloss: 0.9 }).add(face(0.8), (p, c) => c.set(p.x * p.y > 0 ? "#e8503f" : "#fff3dc"), { gloss: 0.4 }, [0, 0.01, 0.05]);
    // Someone has had a bite.
    for (const [x, y] of [[0.3, 0.38], [0.38, 0.27], [0.21, 0.45]]) g.add(ball, "#6b3a12", { brush: 0.5 }, [x, y, 0], [0, 0, 0], [0.075, 0.075, 0.13]);
    return g.done(1);
  },
  tennis: () => {
    const g = new Painting().add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#9db82a", "#d6ec55", "#f2ffa0"), { brush: 1.3 }, [0, 0, 0], [0, 0, 0], 0.5);
    for (const s of [-1, 1]) g.add(new TorusGeometry(0.4, 0.03, 8, 40), "#fffdf0", { line: 0 }, [s * 0.3, 0, 0], [0, Math.PI / 2, 0]);
    return g.done(1);
  },
  puff: () => {
    const g = new Painting();
    for (const [x, y, z, r] of [[0, 0, 0, 0.32], [-0.25, -0.05, 0.05, 0.23], [0.26, -0.03, 0, 0.24], [0.05, 0.2, 0.02, 0.24], [-0.1, -0.16, 0.12, 0.2]]) g.add(ball, (p, c) => ramp(c, p.y * 0.5 + 0.5, "#c8b6de", "#fff3e6", "#ffffff"), { brush: 0.6, line: 0.5 }, [x, y, z], [0, 0, 0], r);
    return g.done(1);
  },
  meteor: () => {
    const g = new Painting().add(ball, (p, c) => ramp(c, 0.5 + Math.sin(p.x * 8 + p.y * 5) * 0.25 + p.y * 0.25, "#5a3fc0", "#8f7bff", "#ffd98a"), { glow: 0.7 }, [0, -0.3, 0], [0, 0, 0], 0.2);
    // Its tail points back up the way it came.
    return g.add(turned([[0.19, -0.34], [0.2, -0.16], [0.1, 0.2], [0.03, 0.55], [0, 0.7]], 24, 18), (p, c) => ramp(c, p.y + 0.4, "#ffe58a", "#ff9d4a", "#ff6aa8", "#a98bff"), { glow: 1, brush: 0.5, line: 0.4 }).done(1);
  },
  bolt: giftModels.bolt,
  /** The left half of a big biscuit, broken down the middle. */
  half: () => {
    const g = new Painting().add(pillow((u) => { const a = Math.PI / 2 + Math.min(1, u / 0.62) * Math.PI, d = clamp((u - 0.62) / 0.38); return d ? [Math.sin(d * TAU * 2) * 0.035, -0.5 + d] : [Math.cos(a) * 0.5, Math.sin(a) * 0.5]; }, 0.1, undefined, 60, 8), (p, c) => ramp(c, 0.95 - Math.hypot(p.x, p.y) * 1.5 + Math.sin(p.x * 23 + p.y * 17) * 0.05, "#a3601f", "#dc983f", "#f6c878"), { brush: 1 });
    for (const [x, y, r] of [[-0.3, 0.16, 0.07], [-0.14, 0.3, 0.06], [-0.13, 0.03, 0.075], [-0.33, -0.12, 0.06], [-0.16, -0.26, 0.07]]) g.add(ball, "#5b2f16", { gloss: 0.7, line: 0 }, [x, y, 0.085], [0, 0, 0], [r, r, r * 0.6]);
    return g.done(1);
  },
  /** Jenboo's gold chip: a square with a bright middle and little legs. */
  chip: () => {
    const square = (k: number, deep: number) => pillow((u) => { const w = (u * 4) % 1, side = Math.floor(u * 4) % 4, p = (w - 0.5) * 2 * k; return side === 0 ? [p, k] : side === 1 ? [k, -p] : side === 2 ? [-p, -k] : [-k, p]; }, deep, undefined, 48, 6);
    const g = new Painting().add(square(0.4, 0.1), (p, c) => ramp(c, p.y + 0.5, "#c9780c", "#ffc93c", "#ffe58a"), { gloss: 1, glow: 0.4 }).add(square(0.2, 0.06), "#fff6cf", { gloss: 1, glow: 0.8 }, [0, 0, 0.06]);
    for (let i = 0; i < 12; i++) { const at = ((i % 3) - 1) * 0.22, s = i < 6 ? -1 : 1, up = i % 6 < 3; g.add(ball, "#e39b12", { gloss: 0.8, line: 0.5 }, up ? [at, s * 0.46, 0] : [s * 0.46, at, 0], [0, 0, 0], up ? [0.045, 0.09, 0.045] : [0.09, 0.045, 0.045]); }
    return g.done(1);
  },
  crumb: () => new Painting().add(ball, "#dc983f", { brush: 1 }, [0, 0, 0], [0, 0, 0], [0.4, 0.32, 0.36]).done(1),
};
type Thing = keyof typeof models;

/** Where the show happens. Everything is measured from the one in front. */
type Stage = { t: number; /** +1 when the rival is to the right. */ dir: number; back: V3; foe: V3; still: boolean };
type Move = { x: number; y: number; z: number; size: number; turn?: V3 };
type Act = { thing: Thing; n: number; move: (i: number, s: Stage) => Move };

/** Up and away, spinning, all round the pair. */
const swirl = (tall: number, size: number, wide = 1) => (i: number, { t, back }: Stage): Move => {
  const u = clamp((t - 0.25 - mix(i) * 0.5) / 1.35), a = i * 2.4 + u * 6.5, r = wide * (0.35 + 0.75 * u) * (0.75 + mix(i, 2) * 0.5);
  return { x: back[0] / 2 + Math.cos(a) * r, y: 0.1 + u * tall * (0.7 + mix(i, 3) * 0.5), z: back[2] / 2 + Math.sin(a) * r, size: size * Math.sin(Math.PI * u) ** 0.6 * (0.7 + mix(i, 4) * 0.6), turn: [a, a * 0.7, a * 1.3] };
};
/** All the way there in a curve. */
const toss = (from: V3, to: V3, u: number, up: number): V3 => [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + Math.sin(Math.PI * u) * up, from[2] + (to[2] - from[2]) * u];
const ACTS: Record<TeamUpId, Act[]> = {
  rainbow: [{ thing: "puff", n: 2, move: (i, { t, back }) => { const u = spring((t - 0.15 - i * 0.55) / 0.35) * (1 - clamp((t - 2.05) / 0.3)), s = i ? 1 : -1; return { x: back[0] / 2 + s * 1.18, y: 0.95 + Math.sin(t * 2 + i) * 0.03, z: back[2] / 2 - 0.5, size: 0.72 * u }; } }],
  blossom: [{ thing: "petal", n: 26, move: swirl(2.3, 0.26, 1.15) }, { thing: "leaf", n: 8, move: swirl(1.9, 0.28, 1.2) }],
  ring: [{ thing: "mushroom", n: 9, move: (i, { t }) => { const a = (i / 9) * TAU + 0.35, u = spring((t - 0.25 - i * 0.075) / 0.32) * (1 - clamp((t - 2.05) / 0.3)); return { x: Math.sin(a) * 0.92, y: 0.21 * u * (1 + mix(i) * 0.5), z: Math.cos(a) * 0.92, size: 0.42 * u * (1 + mix(i) * 0.5), turn: [0, a, Math.sin(t * 6 + i) * 0.06] }; } }],
  spurt: [{ thing: "sweet", n: 7, move: (i, { t, back }) => { const u = clamp((t - 0.15 - i * 0.09) / 0.55), [x, y, z] = toss([back[0], 0.9, back[2] + 0.3], [0, 0.85, 0.5], u, 1.1 + mix(i) * 0.5); return { x, y, z, size: 0.36 * Math.min(1, u * 5) * (1 - clamp((u - 0.86) / 0.14)), turn: [0, u * 5, u * 8 + i] }; } }],
  toasted: [
    { thing: "marshmallow", n: 3, move: (i, { t, back }) => { const u = clamp((t - 0.15 - i * 0.12) / 0.5), pop = clamp((t - 1.35 - i * 0.1) / 0.6); return { x: back[0] / 2 + (i - 1) * 0.52, y: 0.5 + spring(u) * 1.55 + Math.sin(pop * Math.PI) * 0.5, z: back[2] / 2 + 0.25, size: 0.5 * Math.min(1, u * 4) * (1 - clamp((t - 2.05) / 0.3)), turn: [0.25, t * 2 + i, pop * TAU] }; } },
    { thing: "flame", n: 7, move: (i, { t, back }) => { const on = clamp((t - 0.6) / 0.2) * (1 - clamp((t - 1.65) / 0.3)); return { x: back[0] / 2 + (i - 3) * 0.24, y: 1.5 + Math.sin(t * 13 + i * 2) * 0.05, z: back[2] / 2 + 0.2, size: on * (0.36 + 0.12 * Math.sin(t * 17 + i * 3)), turn: [0, i, Math.sin(t * 11 + i) * 0.16] }; } },
  ],
  rider: [
    { thing: "flame", n: 14, move: (i, { t }) => { const u = clamp((t - 0.3 - i * 0.035) / 0.4), a = (i / 14) * TAU + t * 3.4, off = 1 - clamp((t - 1.95) / 0.35); return { x: Math.cos(a) * 0.95 * ease(u), y: 0.35 + u * 0.35 + Math.sin(a * 2 + t * 5) * 0.12, z: Math.sin(a) * 0.95 * ease(u), size: 0.42 * spring(u) * off, turn: [0, 0, Math.sin(t * 12 + i) * 0.2] }; } },
    { thing: "shield", n: 1, move: (_, { t }) => { const u = clamp((t - 0.55) / 0.4); return { x: 0, y: 2.3 + (1 - spring(u)) * 0.9, z: 0.1, size: 0.62 * Math.min(1, u * 4) * (1 - clamp((t - 2.05) / 0.3)), turn: [0, ease(clamp((t - 0.55) / 1.1)) * TAU, 0] }; } },
  ],
  squire: [{ thing: "shield", n: 1, move: (_, { t, back }) => { const u = clamp((t - 0.35) / 0.7), [x, y, z] = toss([back[0], 0.8, back[2] + 0.5], [0, 0.72, 0.62], ease(u), 1.3); return { x, y: y + Math.abs(Math.sin(clamp((t - 1.05) / 0.5) * TAU)) * 0.16, z, size: (0.5 + 0.34 * u) * Math.min(1, u * 6) * (1 - clamp((t - 2.05) / 0.3)), turn: [0, 0, (1 - ease(u)) * TAU * 1.5 - 0.06] }; } }],
  fetch: [{ thing: "tennis", n: 12, move: (i, { t, foe }) => {
    const u = (t - 0.3 - i * 0.085) / 0.42, hit = clamp(u), off = clamp((u - 1) / 0.75), side = mix(i, 2) * 2 - 1;
    const [x, y, z] = toss([0, 1.05, 0.4], [foe[0], 0.75 + mix(i) * 0.6, foe[2] + 0.25], hit, 0.25);
    return { x: x - off * (foe[0] * 0.35 + side * 0.4), y: Math.max(0.12, y + Math.sin(off * Math.PI) * 0.9 - off * 0.7), z: z + off * side * 0.9, size: u < 0 ? 0 : 0.27 * (1 - clamp((off - 0.7) / 0.3)), turn: [t * 9, i, t * 7] };
  } }],
  liftoff: [
    { thing: "puff", n: 13, move: (i, { t }) => { const u = clamp((t - 0.3 - (i % 5) * 0.09) / 1.1), a = i * 2.4; return { x: Math.cos(a) * (0.2 + 1.1 * ease(u)), y: 0.2 + u * 0.25, z: Math.sin(a) * (0.2 + 0.9 * ease(u)), size: 0.62 * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7, turn: [0, a, u] }; } },
    { thing: "bolt", n: 3, move: (i, { t }) => { const u = clamp((t - 0.85 - i * 0.1) / 0.8), a = (i / 3) * TAU + t * 4; return { x: Math.cos(a) * 0.75, y: 1.2 + u * 0.5, z: Math.sin(a) * 0.5 + 0.2, size: 0.5 * Math.sin(Math.PI * u), turn: [0, -a, 0] }; } },
  ],
  meteors: [{ thing: "meteor", n: 11, move: (i, { t, foe, dir }) => {
    const u = clamp((t - 0.3 - mix(i) * 0.75) / 0.5), x = foe[0] + (mix(i, 2) - 0.45) * 2.3, z = foe[2] + (mix(i, 3) - 0.5) * 1.4;
    return { x: x - dir * (1 - u) * 2.2, y: 0.2 + (1 - u) * 4.6, z, size: u <= 0 || u >= 1 ? 0 : 0.95, turn: [0, 0, dir * 0.45] };
  } }],
};
/** Fair Shares: a biscuit comes out of whoever has more, is snapped in two above them both, and each gets a half. */
const SHARE: Act[] = [
  { thing: "half", n: 2, move: (i, { t, foe, dir }) => {
    const come = ease(clamp((t - 0.1) / 0.55)), go = ease(clamp((t - 1.2) / 0.5)), snap = spring((t - 0.95) / 0.2), s = i ? 1 : -1;
    // The half on the left goes to whoever stands on the left.
    const mine = (s < 0) === (dir > 0), to: V3 = mine ? [0, 0.9, 0.45] : [foe[0], 0.9, foe[2] + 0.45], mid: V3 = [foe[0] / 2, 1.75, foe[2] / 2 + 0.5];
    const spin = (1 - come) * 4, apart = 0.17 + 0.17 * snap, [x, y, z] = go ? toss([mid[0] + s * apart, mid[1], mid[2]], to, go, 0.35) : toss([foe[0], 0.9, foe[2] + 0.45], mid, come, 0.3);
    return { x: x + (go ? 0 : s * apart * Math.cos(spin)), y: y + (go ? 0 : s * apart * Math.sin(spin)), z, size: 1.05 * Math.min(1, come * 3) * (1 - 0.45 * go) * (1 - clamp((t - 1.72) / 0.22)), turn: [0, 0, (i ? Math.PI : 0) + spin + s * go * 1.4 - s * 0.12 * snap] };
  } },
  { thing: "crumb", n: 16, move: (i, { t, foe }) => {
    const u = clamp((t - 0.95) / 0.75), a = mix(i) * TAU, r = u * (0.35 + mix(i, 2) * 0.7);
    return { x: foe[0] / 2 + Math.cos(a) * r, y: 1.75 + Math.sin(a) * r * 0.8 + (mix(i, 3) - 0.5) * 0.7 - u * u * 1.1, z: foe[2] / 2 + 0.55 + (mix(i, 4) - 0.5) * 0.6 * u, size: u > 0 && u < 1 ? 0.13 * (1 - u * 0.7) : 0, turn: [a + t * 5, t * 4, 0] };
  } },
];
/** Light Paws brings the chip over from whoever is opposite. Best Chip sends one to the teammate behind. A few stars of dust follow it. */
const chipAct = (give: boolean): Act[] => {
  const at = (t: number, { back, foe }: Stage): V3 => {
    const from: V3 = give ? [0, 1.05, 0.5] : [foe[0], 0.95, foe[2] + 0.5], to: V3 = give ? [back[0], 1, back[2] + 0.5] : [0, 1.05, 0.5];
    return toss(from, to, ease(clamp((t - 0.45) / 0.85)), 0.95);
  };
  return [
    { thing: "chip", n: 1, move: (_, s) => { const [x, y, z] = at(s.t, s); return { x, y, z, size: 0.72 * spring(s.t / 0.4) * (1 - ease(clamp((s.t - 1.5) / 0.4))), turn: [0, s.t * 5, Math.sin(s.t * 6) * 0.2] }; } },
    { thing: "crumb", n: 10, move: (i, s) => { const late = s.t - 0.1 - i * 0.05, [x, y, z] = at(late, s), on = clamp((s.t - 0.5) / 0.15) * (1 - clamp((late - 1.25) / 0.3)); return { x: x + (mix(i) - 0.5) * 0.3, y: y + (mix(i, 2) - 0.5) * 0.3, z, size: 0.11 * on * (1 - i * 0.06), turn: [late * 4, i, 0] }; } },
  ];
};
const POWER_ACTS = { share: SHARE, take: chipAct(false), give: chipAct(true) };
/** A new special using the power only it has. `pal` is the teammate next in line, or the special itself when it's alone. */
export function PowerShow({ power, start, front, foe, pal, still }: { power: keyof typeof POWER_ACTS; start: MutableRefObject<number>; front: V3; foe: V3; pal: V3; still: boolean }) {
  const from = (p: V3): V3 => [p[0] - front[0], 0, p[2] - front[2]], stage = { dir: Math.sign(foe[0] - front[0]) || 1, back: from(pal), foe: from(foe), still };
  return <group position={front}>{POWER_ACTS[power].map((act) => <Actors key={act.thing} act={act} start={start} stage={stage} />)}</group>;
}

/** What the pair themselves do meanwhile: the one in front grows, takes off, or just jumps for joy. */
export const STUNT: Partial<Record<TeamUpId, "grow" | "launch">> = { spurt: "grow", liftoff: "launch" };
/** How high the one in front is, and how big, `t` seconds in. */
export function stunt(id: TeamUpId, t: number, front: boolean): { up: number; size: number } {
  const hop = Math.max(0, Math.sin(clamp((t - 0.1 - (front ? 0.12 : 0)) / 0.5) * Math.PI)) * 0.28;
  if (front && STUNT[id] === "launch") return { up: t < 0.35 ? 0 : Math.sin(clamp((t - 0.35) / 1.3) * Math.PI) ** 0.8 * 1.5, size: 1 };
  if (front && STUNT[id] === "grow") return { up: 0, size: 1 + 0.42 * spring(clamp((t - 0.75) / 0.45)) * (1 - ease(clamp((t - 1.85) / 0.45))) };
  return { up: hop, size: 1 };
}

const BOW = `varying vec2 p; uniform float grown, gone;
void main(){
  float r = length(p), a = atan(p.y, p.x) / 3.14159, w = (r - .62) / .36;
  if (p.y < 0. || w < 0. || w > 1. || 1. - a > grown) discard;
  float k = floor(w * 6.);
  vec3 c = k < 1. ? vec3(.66,.5,1.) : k < 2. ? vec3(.36,.7,1.) : k < 3. ? vec3(.42,.87,.52) : k < 4. ? vec3(1.,.87,.35) : k < 5. ? vec3(1.,.64,.3) : vec3(1.,.43,.5);
  float brush = .93 + .07 * sin(a * 90. + k * 9.) * sin(r * 70.);
  gl_FragColor = vec4(c * brush, .94 * (1. - gone) * smoothstep(0., .04, w) * smoothstep(1., .96, w));
}`;
function Bow({ start, back }: { start: MutableRefObject<number>; back: V3 }) {
  const m = useMemo(() => new ShaderMaterial({ uniforms: { grown: { value: 0 }, gone: { value: 0 } }, vertexShader: "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: BOW, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }), []);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(() => {
    const t = beatClock(start.current);
    m.uniforms.grown.value = ease(clamp((t - 0.3) / 0.65));
    m.uniforms.gone.value = clamp((t - 2) / 0.35);
  });
  return <mesh position={[back[0] / 2, 0.95, back[2] / 2 - 0.55]} material={m} scale={3} renderOrder={4} raycast={() => null}><planeGeometry /></mesh>;
}

/** A column of light under the pair, in both their colours, so every one of the ten starts with the same promise. */
const GLOW = `varying vec2 p; uniform vec3 one, two; uniform float up;
void main(){ float x = p.x; gl_FragColor = vec4(mix(one, two, smoothstep(.2, .8, x)) + .25, up * pow(1. - p.y, 1.8) * .75); }`;
function Glow({ start, back, colours }: { start: MutableRefObject<number>; back: V3; colours: [string, string] }) {
  const tube = useMemo(() => new CylinderGeometry(0.72, 0.62, 1, 40, 1, true), []);
  const m = useMemo(() => new ShaderMaterial({ uniforms: { one: { value: new Color(colours[0]) }, two: { value: new Color(colours[1]) }, up: { value: 0 } }, vertexShader: "varying vec2 p; void main(){ p = vec2(abs(uv.x * 2. - 1.), uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: GLOW, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }), [colours[0], colours[1]]);
  const pair = useRef<Group>(null);
  useEffect(() => () => { tube.dispose(); m.dispose(); }, [tube, m]);
  useFrame(() => {
    const t = beatClock(start.current), u = clamp(t / 0.35) * (1 - clamp((t - 0.9) / 0.7));
    m.uniforms.up.value = u;
    pair.current!.visible = u > 0;
    for (const o of pair.current!.children) { o.scale.y = 0.4 + clamp(t / 0.5) * 1.9; o.position.y = o.scale.y / 2; }
  });
  return <group ref={pair} visible={false}>{[[0, 0, 0] as V3, back].map((at, i) => <mesh key={i} geometry={tube} material={m} position={at} renderOrder={3} raycast={() => null} />)}</group>;
}

function Actors({ act, start, stage }: { act: Act; start: MutableRefObject<number>; stage: Omit<Stage, "t"> }) {
  const all = useRef<Group>(null);
  const model = useMemo(() => models[act.thing](), [act]);
  const copies = useMemo(() => Array.from({ length: act.n }, () => model.clone()), [model, act]);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  useFrame(() => {
    // With less motion asked for, everything stands where it ends up.
    const t = stage.still ? 1.3 : beatClock(start.current);
    all.current?.children.forEach((o, i) => {
      const m = act.move(i, { ...stage, t });
      o.visible = m.size > 0.004;
      o.position.set(m.x, m.y, m.z);
      o.scale.setScalar(Math.max(0.001, m.size));
      if (m.turn) o.rotation.set(...m.turn);
    });
  });
  return <group ref={all}>{copies.map((o, i) => <primitive key={i} object={o} visible={false} />)}</group>;
}

/** Stars thrown out as it works. */
function Burst({ start, at }: { start: MutableRefObject<number>; at: V3 }) {
  const all = useRef<Group>(null);
  useFrame(({ camera }) => {
    const g = all.current!, t = beatClock(start.current) - TEAM_UP_AT;
    g.visible = t > 0 && t < 0.8;
    if (!g.visible) return;
    g.children.forEach((o, i) => {
      const a = i * 2.4, far = (1 - Math.exp(-t * 5)) * (0.9 + mix(i) * 0.9);
      o.position.set(Math.cos(a) * far, Math.sin(a) * far - t * t * 0.8, 0.4);
      o.quaternion.copy(camera.quaternion);
      o.rotateZ(a + t * 4);
      o.scale.setScalar(0.16 * (1 - t / 0.8));
    });
  });
  return (
    <group ref={all} position={[at[0], at[1] + 0.95, at[2]]} visible={false}>
      {Array.from({ length: 16 }, (_, i) => <mesh key={i} geometry={STAR} raycast={() => null}><meshBasicMaterial color={["#ffd95f", "#ffffff", "#ffc3dc"][i % 3]} side={DoubleSide} toneMapped={false} /></mesh>)}
    </group>
  );
}

export function TeamUpShow({ id, start, front, back, foe, still }: { id: TeamUpId; start: MutableRefObject<number>; front: V3; back: V3; foe: V3; still: boolean }) {
  const { pair, hurt } = teamUp(id);
  const from = (p: V3): V3 => [p[0] - front[0], p[1] - front[1], p[2] - front[2]];
  const stage = { dir: Math.sign(foe[0] - front[0]) || 1, back: from(back), foe: from(foe), still };
  return (
    <group position={front}>
      {!still && <Glow start={start} back={stage.back} colours={[familyColor(pair[0]), familyColor(pair[1])]} />}
      {id === "rainbow" && <Bow start={start} back={stage.back} />}
      {ACTS[id].map((act, i) => <Actors key={id + i} act={act} start={start} stage={stage} />)}
      {!still && <Burst start={start} at={hurt ? stage.foe : [0, 0, 0]} />}
    </group>
  );
}
