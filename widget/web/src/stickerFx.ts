/** The little things that fly about a Finiboo in a sticker. Everything is modelled, and every `tick` ends where it began, so a sticker loops without a jump. */
import { Group, type Material, MeshStandardMaterial, type Object3D, PlaneGeometry, type Shape } from "three";
import { ball, cut, drawn, flat, group, lathe, m, ring, rod, skin, soft, star, tube } from "./props";

/** `u` runs from 0 to 1 over the sticker. `on` is what it moves with: the head turns and nods, the ground doesn't. */
export type Fx = { on: "head" | "ground"; make: () => Object3D; tick: (g: Object3D, u: number) => void };

const TAU = Math.PI * 2, bump = (v: number, inn = 6, out = 5) => Math.max(0.001, Math.min(1, v * inn, (1 - v) * out)), frac = (v: number) => ((v % 1) + 1) % 1;
const many = (n: number, f: (i: number) => Object3D) => group([0, 0, 0], ...Array.from({ length: n }, (_, i) => f(i)));
/** Springs up from nothing, a little too big, and settles. */
const pop = (v: number) => (v <= 0 ? 0.001 : v >= 1 ? 1 : 1 + Math.pow(2, -9 * v) * Math.sin((v * 8 - 0.75) * (TAU / 3)));

const DROP = lathe([[0, -0.075], [0.04, -0.066], [0.066, -0.035], [0.068, 0], [0.045, 0.05], [0.018, 0.1], [0, 0.125]]);
const TEAR = () => skin("#5cc3ff", 0.15, 0.35);
const four = (r: number) => (s: Shape) => { s.moveTo(0, r); for (let i = 1; i <= 4; i++) { const a = (i * Math.PI) / 2; s.quadraticCurveTo(0, 0, Math.sin(a) * r, Math.cos(a) * r); } };
const GOLDEN: Material = skin("#ffce3a", 0.3, 0.4);
const bang = () => group([0, 0, 0], m(lathe([[0, 0.1], [0.035, 0.1], [0.075, 0.36], [0.06, 0.4], [0, 0.41]]), skin("#ff5a4e", 0.3, 0.35)), m(ball(0.052), skin("#ff5a4e", 0.3, 0.35), [0, 0.02, 0]));
const ask = (c: string) => group([0, 0, 0], m(tube(0.04, [-0.1, 0.32, 0], [-0.07, 0.42, 0], [0.03, 0.45, 0], [0.11, 0.37, 0], [0.07, 0.27, 0], [0.005, 0.21, 0], [0, 0.13, 0]), skin(c, 0.3, 0.35)), m(ball(0.04), skin(c, 0.3, 0.35), [-0.1, 0.32, 0]), m(ball(0.04), skin(c, 0.3, 0.35), [0, 0.13, 0]), m(ball(0.052), skin(c, 0.3, 0.35), [0, 0.02, 0]));

/** One firework: long streaks outside, short ones within, and a star in the middle. */
const SKY = [[-0.98, 1.72, 1], [0.98, 1.8, 1], [0, 2.42, 0.95], [1.12, 0.92, 0.72]] as const;
const burst = (i: number) => {
  const [a, b] = [["#ff2f6d", "#ffc21a"], ["#7a3cf0", "#19c9c0"], ["#ffa500", "#ff4fa8"], ["#1597e5", "#ffd23a"]][i], ray = (n: number, k: number, long: number, c: string) => {
    const spoke = group([0, 0, 0], m(soft(0.062, long, 0.05, 0.024), skin(c, 0.3, 0.6)));
    spoke.rotation.z = (k / n) * TAU + (n < 10 ? TAU / 16 : 0);
    return spoke;
  };
  return group([SKY[i][0], SKY[i][1], -0.5], m(cut(star(0.1), 0.04, 0.015), skin("#fff0a0", 0.3, 0.7)), ...Array.from({ length: 12 }, (_, k) => ray(12, k, 0.17, a)), ...Array.from({ length: 8 }, (_, k) => ray(8, k, 0.11, b)));
};
const bursting = (g: Object3D, v: number, i: number) => {
  const open = 1 - Math.pow(1 - v, 3), size = SKY[i][2] * bump(v, 9, 3.2);
  g.position.y = SKY[i][1] - v * 0.07;
  g.children.forEach((c, k) => { if (!k) { c.scale.setScalar(size); c.rotation.z = v * 1.5; return; } c.scale.setScalar(size); (c.children[0] as Object3D).position.y = (k <= 12 ? 0.14 + open * 0.26 : 0.08 + open * 0.12) * SKY[i][2] / Math.max(0.2, size); });
};
const digit = (n: string, colour: string) => {
  const map = drawn(256, 256, (c) => { c.fillStyle = colour; c.fillRect(0, 0, 256, 256); c.fillStyle = "#ffffff"; c.font = "600 210px Sticker"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n, 128, 140); });
  return group([0, 2.42, 0.1], m(rod(0.4, 0.1), skin(colour, 0.35, 0.3), [0, 0, 0], [Math.PI / 2, 0, 0]), m(new PlaneGeometry(0.52, 0.52), new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.3, roughness: 0.5 }), [0, 0, 0.056]));
};

/** A sign for a door, with a Finiboo on it: a plain one, one in trousers, one in a skirt, or one with a heart for everybody. */
const signFor = (who: "trousers" | "skirt" | "everyone", colour: string) => {
  const map = drawn(256, 300, (c) => {
    c.fillStyle = colour; c.fillRect(0, 0, 256, 300);
    c.fillStyle = "#ffffff"; c.strokeStyle = "#ffffff"; c.lineCap = "round"; c.lineWidth = 26;
    c.beginPath(); c.ellipse(128, 98, 66, 58, 0, 0, TAU); c.fill(); // the head: most of a Finiboo
    c.beginPath(); c.moveTo(88, 176); c.lineTo(62, 206); c.moveTo(168, 176); c.lineTo(194, 206); c.stroke();
    c.beginPath();
    if (who === "skirt") { c.moveTo(104, 156); c.lineTo(152, 156); c.lineTo(188, 238); c.lineTo(68, 238); } else c.roundRect(92, 150, 72, 92, 22);
    c.fill();
    c.beginPath(); c.moveTo(110, 236); c.lineTo(110, 262); c.moveTo(146, 236); c.lineTo(146, 262); c.stroke();
    if (who === "trousers") { c.strokeStyle = colour; c.lineWidth = 7; c.beginPath(); c.moveTo(128, 206); c.lineTo(128, 274); c.stroke(); }
    c.fillStyle = colour;
    for (const x of [106, 150]) { c.beginPath(); c.ellipse(x, 100, 7, 9, 0, 0, TAU); c.fill(); }
    if (who === "everyone") { c.beginPath(); c.moveTo(128, 222); c.bezierCurveTo(84, 190, 104, 160, 128, 182); c.bezierCurveTo(152, 160, 172, 190, 128, 222); c.fill(); }
  });
  const face = new MeshStandardMaterial({ map, roughness: 0.5, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.16 });
  return group([0, 0, 0], m(soft(0.5, 0.58, 0.05, 0.02), skin(colour, 0.4)), m(new PlaneGeometry(0.46, 0.54), face, [0, 0, 0.028]));
};

export const FX = {
  /** Sobbing: tears leap from both eyes. */
  sobs: {
    on: "head", make: () => many(12, () => m(DROP, TEAR())),
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, v = frac(u * 2 + Math.floor(i / 2) / 6), far = 0.24 + (i % 3) * 0.07;
      c.position.set(side * (0.27 + v * far * 1.7), 0.96 + 0.55 * v - 1.45 * v * v, 0.42 - v * 0.05);
      c.rotation.z = -side * Math.min(2.7, 0.7 + v * 2.2);
      c.scale.setScalar(bump(v, 7, 7) * 1.15);
    }),
  },
  /** Laughing so much it cries. */
  joy: {
    on: "head", make: () => many(2, () => m(DROP, TEAR())),
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i ? 1 : -1;
      c.position.set(side * 0.36, 1.0, 0.37);
      c.rotation.z = side * 0.95;
      c.scale.setScalar(1.15 + Math.sin(u * TAU * 4 + i * 2) * 0.22);
    }),
  },
  bangs: {
    on: "ground", make: () => many(3, bang),
    tick: (g, u) => g.children.forEach((c, i) => {
      const k = i - 1;
      c.position.set(k * 0.28, 1.98 - Math.abs(k) * 0.07, 0.25);
      c.rotation.z = -k * 0.28 + Math.sin(u * TAU * 6 + i) * 0.05;
      c.scale.setScalar(0.9 + Math.sin(u * TAU * 3 + i * 0.9) * 0.09);
    }),
  },
  asks: {
    on: "ground", make: () => group([0, 0, 0], ask("#8a6bff"), ask("#ff8fb4"), ask("#38bfa7")),
    tick: (g, u) => g.children.forEach((c, i) => {
      c.position.set([0.78, -0.8, 0.5][i], [1.3, 1.42, 1.78][i] + Math.sin(u * TAU + i * 2) * 0.05, 0.2);
      c.rotation.z = [-0.25, 0.22, -0.1][i] + Math.sin(u * TAU + i) * 0.1;
      c.scale.setScalar([1, 0.72, 0.62][i]);
    }),
  },
  /** The cross mark from comics, and steam from both ears. */
  temper: {
    on: "head",
    make: () => {
      const red = skin("#f0364d", 0.3, 0.35), mark = group([0.33, 1.32, 0.34], ...[0, 1, 2, 3].map((i) => { const g = group([0, 0, 0], m(tube(0.022, [0.035, 0.13, 0], [0.045, 0.045, 0], [0.13, 0.035, 0]), red), m(ball(0.022), red, [0.035, 0.13, 0]), m(ball(0.022), red, [0.13, 0.035, 0])); g.rotation.z = (i * Math.PI) / 2; return g; }));
      return group([0, 0, 0], mark, ...Array.from({ length: 6 }, () => m(ball(0.085), skin("#ffffff", 0.9, 0.3))));
    },
    tick: (g, u) => g.children.forEach((c, i) => {
      if (!i) return void c.scale.setScalar(1.15 + Math.sin(u * TAU * 4) * 0.16);
      const side = i % 2 ? 1 : -1, v = frac(u * 2 + Math.floor((i - 1) / 2) / 3);
      c.position.set(side * (0.5 + v * 0.42), 1.02 + v * 0.22, 0.1);
      c.scale.setScalar(bump(v, 5, 2) * (0.6 + v * 0.7));
    }),
  },
  confetti: {
    on: "ground",
    make: () => many(34, (i) => { const c = ["#ff725a", "#ffce3a", "#8a6bff", "#38bfa7", "#ff8fb4", "#4fb3ff"][i % 6]; return i % 4 === 3 ? m(cut(star(0.075), 0.02), skin(c, 0.4, 0.3)) : m(soft(0.1, 0.06, 0.018, 0.008), skin(c, 0.5, 0.3)); }),
    tick: (g, u) => g.children.forEach((c, i) => {
      const v = frac(u + i * 0.6180), x = (((i * 7) % 34) / 33 - 0.5) * 2.1;
      c.position.set(x + Math.sin(u * TAU + i) * 0.07, 2.15 - v * 2.1, Math.abs(x) < 0.62 ? -0.6 : 0.5); // never across its face
      c.rotation.set(u * TAU * (1 + (i % 2)) + i, i, u * TAU + i * 2);
      c.scale.setScalar(bump(v, 9, 7));
    }),
  },
  /** One goes over with a tail behind it, and the rest twinkle. */
  wish: {
    on: "ground",
    make: () => {
      const tail = Array.from({ length: 9 }, (_, i) => m(ball(0.052 * (1 - i / 10)), skin(["#ffe9a0", "#ffc9df", "#cdbcff"][Math.floor(i / 3)], 0.4, 0.5)));
      return group([0, 0, 0], m(cut(star(0.17), 0.05, 0.02), GOLDEN), ...tail, ...Array.from({ length: 5 }, (_, i) => m(cut(four(0.12), 0.02), skin(["#ffce3a", "#ff8fb4", "#8a6bff"][i % 3], 0.4, 0.45))));
    },
    tick: (g, u) => g.children.forEach((c, i) => {
      if (i < 10) {
        const v = frac(u) - i * 0.022, a = 2.75 - v * 2.4;
        c.position.set(Math.cos(a) * 1.0, 1.05 + Math.sin(a) * 0.98, 0.1);
        c.scale.setScalar(v < 0 ? 0.001 : bump(frac(u), 8, 7));
        if (!i) c.rotation.z = -u * TAU;
      } else {
        const [x, y] = [[-0.92, 0.95], [0.95, 0.6], [0.88, 1.35], [-0.85, 0.35], [-0.72, 1.55]][i - 10];
        c.position.set(x, y, 0.2);
        c.scale.setScalar(0.62 + Math.sin(u * TAU * 2 + i * 1.9) * 0.38);
      }
    }),
  },
  twinkles: {
    on: "ground", make: () => many(5, (i) => m(cut(four(0.14), 0.02), i % 2 ? skin("#ff8fb4", 0.3, 0.45) : GOLDEN)),
    tick: (g, u) => g.children.forEach((c, i) => {
      const [x, y] = [[-0.85, 1.35], [0.9, 1.15], [0.72, 1.7], [-0.95, 0.65], [0.95, 0.45]][i];
      c.position.set(x, y, 0.25);
      c.scale.setScalar(Math.max(0.001, 0.55 + Math.sin(u * TAU * 2 + i * 2.3) * 0.5));
      c.rotation.z = Math.sin(u * TAU + i) * 0.2;
    }),
  },
  /** Running so fast the ground can't keep up. It runs to the right. */
  dust: {
    on: "ground", make: () => group([0, 0, 0], ...Array.from({ length: 7 }, () => m(ball(0.13), skin("#efe6da", 0.9, 0.25))), ...[0.55, 0.85, 1.15].map((y, i) => m(soft([0.34, 0.5, 0.3][i], 0.045, 0.02, 0.01), skin("#8fd0ff", 0.5, 0.4), [0, y, -0.1]))),
    tick: (g, u) => g.children.forEach((c, i) => {
      if (i < 7) {
        const v = frac(u * 3 + i / 7);
        c.position.set(-0.3 - v * 0.85, 0.09 + Math.sin(v * 3) * 0.13 + (i % 2) * 0.04, 0.1 + (i % 3) * 0.08);
        c.scale.setScalar(bump(v, 6, 2) * (0.6 + v * 0.6));
      } else {
        const v = frac(u * 4 + i * 0.37);
        c.position.x = -0.6 - v * 0.5;
        c.scale.set(bump(v, 4, 3), 1, 1);
      }
    }),
  },
  /** A watch hanging in the air, going round much too slowly to be any help. */
  watch: {
    on: "ground",
    make: () => {
      const hand = (l: number, w: number, c: string) => { const g = group([0, 0, 0.045], m(soft(w, l, 0.015, 0.007), c, [0, l / 2 - 0.02, 0])); return g; };
      return group([0.74, 1.42, 0.15], m(rod(0.27, 0.06), skin("#ffffff", 0.3, 0.4), [0, 0, 0], [Math.PI / 2, 0, 0]), m(ring(0.27, 0.042), skin("#ff725a", 0.3, 0.3)), m(rod(0.05, 0.08), skin("#ff725a", 0.3, 0.3), [0, 0.34, 0]),
        ...[0, 1, 2, 3].map((i) => m(ball(0.02), "#4b4260", [Math.sin((i * Math.PI) / 2) * 0.2, Math.cos((i * Math.PI) / 2) * 0.2, 0.035])), Object.assign(hand(0.21, 0.035, "#2b2430"), { name: "minute" }), Object.assign(hand(0.14, 0.045, "#2b2430"), { name: "hour" }), m(ball(0.03), "#ff725a", [0, 0, 0.055]));
    },
    tick: (g, u) => {
      g.getObjectByName("minute")!.rotation.z = -u * TAU;
      g.getObjectByName("hour")!.rotation.z = -1.1 - Math.sin(u * TAU) * 0.04;
      g.rotation.z = Math.sin(u * TAU * 2) * 0.06;
    },
  },
  /** Popcorn hopping out of the tub and back, too excited to sit still. */
  kernels: {
    on: "ground", make: () => many(3, () => m(ball(0.055), "#fff3c9")),
    tick: (g, u) => g.children.forEach((c, i) => {
      const v = frac(u * 2 + i / 3);
      c.position.set([-0.24, 0.24, 0.3][i] * (0.5 + v), 0.58 + Math.sin(v * Math.PI) * [0.2, 0.17, 0.1][i], 0.66);
      c.scale.setScalar(bump(v, 6, 6));
    }),
  },
  /** Hearts going up on both sides, clear of even the biggest hair. */
  hearts: {
    on: "ground",
    make: () => { const h = cut((s) => { s.moveTo(0, -0.1); s.bezierCurveTo(-0.18, 0.02, -0.09, 0.145, 0, 0.055); s.bezierCurveTo(0.09, 0.145, 0.18, 0.02, 0, -0.1); }, 0.03, 0.02); return many(6, (i) => m(h, skin(i % 3 ? "#ff8fb4" : "#ff3f78", 0.3, 0.35))); },
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, v = frac(u + i / 6);
      c.position.set(side * (0.84 + Math.sin(v * 6 + i) * 0.08), 0.35 + v * 1.35, 0.55);
      c.rotation.z = -side * 0.2 + Math.sin(v * 5) * 0.2;
      c.scale.setScalar(bump(v, 5, 4) * (i % 3 ? 1.1 : 1.45));
    }),
  },
  /** Snoring, in a colour that shows up on white. */
  snores: {
    on: "ground",
    make: () => { const z = cut((s) => { s.moveTo(-0.1, 0.12); s.lineTo(0.1, 0.12); s.lineTo(0.1, 0.065); s.lineTo(-0.02, -0.065); s.lineTo(0.1, -0.065); s.lineTo(0.1, -0.12); s.lineTo(-0.1, -0.12); s.lineTo(-0.1, -0.065); s.lineTo(0.02, 0.065); s.lineTo(-0.1, 0.065); }, 0.04, 0.015); return many(3, () => m(z, skin("#7a5cf0", 0.4, 0.4))); },
    tick: (g, u) => g.children.forEach((c, i) => {
      const v = frac(u + i / 3);
      c.position.set(0.66 + v * 0.62 + Math.sin(v * 7) * 0.04, 0.98 + v * 0.95, 0.4);
      c.rotation.z = -0.15 + Math.sin(v * 6) * 0.2;
      c.scale.setScalar(bump(v, 6, 5) * (0.6 + v * 0.75));
    }),
  },
  /** Dreaming of a doughnut. */
  craving: {
    on: "ground",
    make: () => {
      const cloud = () => skin("#9fd4ff", 0.6, 0.35), bits = ["#ffce3a", "#5b3fe0", "#38bfa7", "#ffffff"];
      const bubble = group([0.76, 1.68, 0], ...[[0, 0, 0.26], [-0.22, -0.03, 0.19], [0.23, -0.02, 0.18], [-0.11, 0.15, 0.19], [0.13, 0.14, 0.18], [0.02, -0.14, 0.19]].map(([x, y, r]) => m(ball(r), cloud(), [x, y, -0.35])),
        Object.assign(group([0, 0, 0.08], m(ring(0.12, 0.068), skin("#e2a35c", 0.6, 0.25)), m(ring(0.12, 0.06), skin("#ff6fa5", 0.25, 0.35), [0, 0, 0.022]), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.1 : 0.142; return m(soft(0.036, 0.014, 0.014, 0.006), skin(bits[i % 4], 0.4, 0.4), [Math.sin(a) * r, Math.cos(a) * r, 0.08], [0, 0, i * 1.9]); })), { name: "treat" }));
      return group([0, 0, 0], bubble, m(ball(0.07), cloud(), [0.62, 1.28, 0]), m(ball(0.045), cloud(), [0.53, 1.13, 0.1]));
    },
    tick: (g, u) => {
      g.children[0].position.y = 1.68 + Math.sin(u * TAU) * 0.03;
      g.getObjectByName("treat")!.rotation.z = Math.sin(u * TAU * 2) * 0.2;
    },
  },
  /** Big fireworks, one after another, all clear of its face. They open slowly, so nothing flashes. */
  fireworks: { on: "ground", make: () => many(4, (i) => burst(i)), tick: (g, u) => g.children.forEach((c, i) => bursting(c, frac(u + [0, 0.52, 0.27, 0.78][i]), i)) },
  /** Three, two, one, and then the fireworks. */
  countdown: {
    on: "ground",
    make: () => group([0, 0, 0], ...["3", "2", "1"].map((n, i) => digit(n, ["#ff3f7e", "#7a3cf0", "#1597e5"][i])), ...[0, 1, 2, 3].map((i) => burst(i))),
    tick: (g, u) => g.children.forEach((c, i) => {
      if (i < 3) { const v = (u - i * 0.18) / 0.18; c.scale.setScalar(v < 0 || v > 1 ? 0.001 : Math.min(pop(v * 2.2), bump(v, 99, 6))); c.rotation.z = Math.sin(v * Math.PI) * 0.1 * (i % 2 ? -1 : 1); }
      else { const v = (u - 0.54 - [0, 0.06, 0.03, 0.09][i - 3]) / 0.37; bursting(c, v < 0 || v > 1 ? 0 : v, i - 3); }
    }),
  },
  /** Fat snowflakes, blue enough to show up on white. */
  flakes: {
    on: "ground",
    make: () => many(12, () => { const ice = skin("#7cc8ff", 0.35, 0.4); return group([0, 0, 0], ...[0, 1, 2].map((k) => m(soft(0.17, 0.034, 0.03, 0.012), ice, [0, 0, 0], [0, 0, (k * Math.PI) / 3]))); }),
    tick: (g, u) => g.children.forEach((c, i) => {
      const v = frac(u + i * 0.618), side = i % 2 ? 1 : -1;
      c.position.set(side * (0.68 + ((i * 5) % 6) * 0.09) + Math.sin(u * TAU + i) * 0.06, 2 - v * 1.85, 0.2);
      c.rotation.z = side * u * TAU / 3 + i; // a sixth of a turn looks the same
      c.scale.setScalar(bump(v, 7, 6) * (0.8 + (i % 3) * 0.2));
    }),
  },
  /** Two red lanterns, swinging. */
  lanterns: {
    on: "ground",
    make: () => many(2, () => group([0, 0, 0], m(rod(0.01, 0.3), "#b8862b", [0, 0.31, 0]), m(ball(0.2), skin("#ee2f3f", 0.35, 0.35), [0, 0, 0], [0, 0, 0], [1.1, 0.85, 1.1]), ...[-1, 1].map((k) => m(rod(0.1, 0.04), GOLDEN, [0, k * 0.165, 0])), ...[-0.03, 0, 0.03].map((x) => m(rod(0.011, 0.17), GOLDEN, [x, -0.26, 0])))),
    tick: (g, u) => g.children.forEach((c, i) => { c.position.set(i ? 0.92 : -0.92, i ? 1.5 : 1.68, 0); c.rotation.z = Math.sin(u * TAU + i * 1.4) * 0.13; }),
  },
  /** Two door signs, each hoping to be picked. */
  signs: {
    on: "ground", make: () => group([0, 0, 0], signFor("trousers", "#1fa6a0"), signFor("skirt", "#f0803c")),
    tick: (g, u) => g.children.forEach((c, i) => { const hop = Math.max(0, Math.sin(u * TAU * 2 + i * Math.PI)); c.position.set(i ? 0.98 : -0.98, 1.3 + hop * 0.12, 0); c.rotation.z = (i ? -1 : 1) * (0.06 + hop * 0.07); c.rotation.y = i ? -0.2 : 0.2; }),
  },
  /** One door for everybody. It opens and shuts, and there is light behind it. */
  door: {
    on: "ground",
    make: () => group([1.05, 0, -0.35], m(soft(0.86, 1.62, 0.06, 0.03), skin("#5b3fe0", 0.5), [0, 0.81, -0.06]), m(soft(0.72, 1.5, 0.05, 0.02), skin("#fff0b0", 0.6, 0.7), [0, 0.76, -0.02]),
      Object.assign(group([-0.36, 0, 0.03], m(soft(0.72, 1.5, 0.05, 0.02), skin("#ff8fb4", 0.5), [0.36, 0.76, 0]), Object.assign(signFor("everyone", "#5b3fe0"), { name: "sign" }), m(ball(0.04), GOLDEN, [0.63, 0.7, 0.05])), { name: "leaf" })),
    tick: (g, u) => { g.getObjectByName("sign")!.position.set(0.36, 1.08, 0.035); g.getObjectByName("leaf")!.rotation.y = -0.34 - Math.sin(u * TAU) * 0.26; },
  },
  /** Sand: grains blowing by, and a small dune that has already swallowed its feet. */
  sand: {
    on: "ground",
    make: () => group([0, 0, 0], m(ball(1), skin("#f0c27a", 0.95, 0.18), [0, -0.06, 0.12], [0, 0, 0], [1.05, 0.26, 0.55]), m(ball(1), skin("#f0c27a", 0.95, 0.18), [0.62, -0.05, 0.3], [0, 0, 0], [0.6, 0.2, 0.36]), ...Array.from({ length: 16 }, (_, i) => m(ball(0.03 + (i % 3) * 0.009), skin(i % 2 ? "#e6a94f" : "#d8923a", 0.9, 0.25)))),
    tick: (g, u) => g.children.forEach((c, i) => {
      if (i < 2) return;
      const n = i - 2, v = frac(u * 2 + n * 0.618);
      c.position.set(-1.1 + v * 2.2, 0.3 + ((n * 7) % 16) * 0.1 + Math.sin(v * 9 + n) * 0.05, n % 3 ? -0.5 : 0.62);
      c.scale.setScalar(bump(v, 6, 6));
    }),
  },
  /** A small robot getting on with the sweeping. */
  robot: {
    on: "ground",
    make: () => {
      const shell = () => skin("#4fd0c0", 0.35, 0.22), dark = "#3b3350";
      const broom = group([-0.27, 0.3, 0.16], m(rod(0.016, 0.66), "#b9804e", [0, 0.1, 0]), m(soft(0.2, 0.13, 0.08, 0.03), skin("#ffce3a", 0.6, 0.25), [0, -0.24, 0]));
      return group([1.12, 0, 0.1], m(ball(0.13), dark, [0, 0.13, 0], [0, 0, 0], [0.7, 1, 1]), m(soft(0.42, 0.36, 0.32, 0.1), shell(), [0, 0.42, 0]),
        Object.assign(group([0, 0.8, 0], m(soft(0.5, 0.38, 0.34, 0.12), shell()), m(soft(0.38, 0.25, 0.04, 0.06), dark, [0, 0, 0.165]), ...[-0.08, 0.08].map((x) => m(ball(0.034), flat("#9dfcff"), [x, 0.02, 0.17])), m(tube(0.011, [-0.045, -0.055, 0.192], [0, -0.075, 0.192], [0.045, -0.055, 0.192]), flat("#9dfcff")), m(rod(0.014, 0.14), dark, [0, 0.25, 0]), m(ball(0.045), skin("#ff5f9e", 0.3, 0.5), [0, 0.34, 0])), { name: "head" }),
        m(ball(0.05), dark, [-0.24, 0.46, 0.1]), Object.assign(broom, { name: "broom" }));
    },
    tick: (g, u) => { g.position.x = 1.12 + Math.sin(u * TAU) * 0.05; g.getObjectByName("broom")!.rotation.z = Math.sin(u * TAU * 2) * 0.3; g.getObjectByName("head")!.rotation.z = Math.sin(u * TAU) * 0.08; },
  },
  /** A rainbow behind it, with a cloud at each end. */
  rainbow: {
    on: "ground",
    make: () => group([0, 0.72, -0.55], ...["#f0364a", "#ff8a2b", "#ffd23a", "#2fbf71", "#2f7df0", "#8a4be0"].map((c, i) => m(ring(1.3 - i * 0.066, 0.036, Math.PI), skin(c, 0.4, 0.4))), ...[-1, 1].flatMap((k) => [[0, 0, 0.2], [-0.17, -0.03, 0.14], [0.17, -0.03, 0.14]].map(([x, y, r]) => m(ball(r), skin("#d9e8ff", 0.6, 0.3), [k * 1.13 + x, y, 0.1])))),
    tick: (g, u) => g.children.forEach((c, i) => { if (i < 6) c.scale.setScalar(1 + Math.sin(u * TAU * 2 - i * 0.7) * 0.012); else c.position.y = (i % 3 ? -0.03 : 0) + Math.sin(u * TAU + (i > 8 ? 2 : 0)) * 0.03; }),
  },
  /** Out among the planets. */
  space: {
    on: "ground",
    make: () => group([0, 0, 0], group([0.98, 1.72, -0.3], m(ball(0.2), skin("#ff8a5c", 0.5, 0.3)), m(ring(0.31, 0.03), skin("#ffce3a", 0.4, 0.45), [0, 0, 0], [1.25, 0.25, 0])), group([-0.98, 1.22, -0.3], m(ball(0.14), skin("#5cc3ff", 0.5, 0.3)), m(ball(0.05), "#3a93e0", [0.05, 0.04, 0.105]), m(ball(0.035), "#3a93e0", [-0.06, -0.03, 0.115])),
      ...[[-0.88, 1.86], [0.98, 1.08], [-1.05, 0.62], [0.95, 0.5], [-0.62, 2.12]].map(([x, y], i) => m(cut(four(0.13), 0.04, 0.012), skin(i % 2 ? "#ffce3a" : "#b48cff", 0.3, 0.5), [x, y, 0]))),
    tick: (g, u) => g.children.forEach((c, i) => { if (i < 2) { c.position.y = (i ? 1.22 : 1.72) + Math.sin(u * TAU + i * 2) * 0.05; c.rotation.z = Math.sin(u * TAU + i) * 0.12; } else { c.scale.setScalar(0.85 + Math.sin(u * TAU * 2 + i * 1.7) * 0.4); c.rotation.z = Math.sin(u * TAU + i) * 0.3; } }),
  },
  /** Enough for everybody: doughnuts, biscuits and pizza coming down on both sides. */
  snacks: {
    on: "ground",
    make: () => many(8, (i) => [
      () => group([0, 0, 0], m(ring(0.095, 0.055), skin("#e2a35c", 0.6, 0.25)), m(ring(0.095, 0.05), skin("#ff6fa5", 0.25, 0.35), [0, 0, 0.018])),
      () => group([0, 0, 0], m(rod(0.135, 0.045), skin("#dd9d55", 0.7, 0.2), [0, 0, 0], [Math.PI / 2, 0, 0]), ...[[0.05, 0.05], [-0.06, 0.03], [0.01, -0.06], [0.075, -0.03]].map(([x, y]) => m(ball(0.022), "#5a3420", [x, y, 0.025]))),
      () => group([0, 0, 0], m(cut((s) => { s.moveTo(-0.13, 0.11); s.lineTo(0.13, 0.11); s.lineTo(0, -0.16); }, 0.03, 0.012), skin("#ffc94a", 0.5, 0.3)), m(soft(0.29, 0.06, 0.07, 0.025), skin("#d98b45", 0.6, 0.2), [0, 0.125, 0.015]), ...[[-0.04, 0.05], [0.05, 0.02], [0, -0.06]].map(([x, y]) => m(ball(0.03), skin("#f0453a", 0.4, 0.25), [x, y, 0.036]))),
    ][i % 3]()),
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, v = frac(u + i * 0.375);
      c.position.set(side * (0.86 + ((i * 5) % 8) * 0.035), 2.0 - v * 1.75, i % 4 < 2 ? 0.3 : -0.3);
      c.rotation.z = Math.sin(v * TAU + i) * 0.6;
      c.scale.setScalar(bump(v, 7, 7) * 1.15);
    }),
  },
  /** A heap of gold that keeps hopping about. */
  gold: {
    on: "ground",
    make: () => many(26, () => group([0, 0, 0], m(rod(0.105, 0.035), GOLDEN), m(rod(0.075, 0.041), skin("#ffb01f", 0.3, 0.35)))),
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), row = n < 6 ? 0 : n < 10 ? 1 : 2, along = n < 6 ? n : n < 10 ? n - 6 + 0.5 : n - 10 + 1, hop = n > 9 ? Math.abs(Math.sin(u * TAU * 2 + i)) * 0.22 : 0;
      c.position.set(side * (0.5 + along * 0.13), 0.04 + row * 0.11 + hop, 0.35 + ((i * 7) % 5) * 0.05);
      c.rotation.set(0.35 + ((i * 3) % 7) * 0.12 + hop * 4, 0, ((i * 5) % 9 - 4) * 0.08);
    }),
  },
  /** Two small ghosts, friendly ones, drifting by. */
  ghosts: {
    on: "ground",
    make: () => many(2, (i) => { const c = () => skin(i ? "#a9c4ff" : "#c9b2ff", 0.4, 0.4); return group([0, 0, 0], m(ball(0.17), c(), [0, 0.08, 0]), m(rod(0.17, 0.2), c(), [0, -0.02, 0]), ...[-0.112, 0, 0.112].map((x) => m(ball(0.062), c(), [x, -0.13, 0.04])), ...[-0.055, 0.055].map((x) => m(ball(0.022), "#3b3350", [x, 0.09, 0.158])), m(ball(0.015), "#3b3350", [0, 0.035, 0.162])); }),
    tick: (g, u) => g.children.forEach((c, i) => { const a = u * TAU + i * 2.2; c.position.set((i ? 1 : -1) * (0.98 + Math.sin(a) * 0.05), (i ? 0.95 : 1.5) + Math.cos(a) * 0.12, 0.1); c.rotation.z = Math.sin(a) * 0.16; c.rotation.y = i ? -0.35 : 0.35; }),
  },
  /** Coming apart into bright little squares, and back together. */
  glitch: {
    on: "ground",
    make: () => many(18, (i) => m(soft(0.11, 0.11, 0.07, 0.012), skin(["#22d3c5", "#ff3fa4", "#7a5cf0", "#ffce3a"][i % 4], 0.3, 0.55))),
    tick: (g, u) => g.children.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, v = frac(u + i * 0.29);
      c.position.set(side * (0.68 + Math.round(v * 4) * 0.12), 0.3 + ((i * 5) % 9) * 0.19, -0.15);
      c.scale.setScalar(bump(v, 5, 3) * (0.7 + (i % 3) * 0.35));
    }),
  },
  /** A bar that fills up, gets there, and starts again. */
  loading: {
    on: "ground",
    make: () => group([0, 2.28, 0.2], m(soft(1.5, 0.26, 0.08, 0.1), skin("#3b3350", 0.4, 0.2)), ...Array.from({ length: 9 }, (_, i) => m(soft(0.125, 0.16, 0.05, 0.035), skin(["#ff3f5e", "#ff6a3d", "#ffce3a"][Math.floor(i / 3)], 0.3, 0.5), [-0.608 + i * 0.152, 0, 0.05]))),
    tick: (g, u) => g.children.forEach((c, i) => { if (i) c.scale.setScalar(u > 0.96 ? 0.001 : pop(Math.max(0, (u - (i - 1) * 0.085) * 9))); }),
  },
  /** Golden flames all round it: plenty of aura. */
  aura: {
    on: "ground",
    make: () => many(17, (i) => m(DROP, skin(i % 2 ? "#ffce3a" : "#ff9d3c", 0.4, 0.6))),
    tick: (g, u) => g.children.forEach((c, i) => {
      const a = ((i / 16) * 2 - 1) * 2.35, beat = 0.5 + 0.5 * Math.sin(u * TAU * 3 + i * 2.1);
      c.position.set(Math.sin(a) * (0.86 + beat * 0.05), 0.92 + Math.cos(a) * (0.98 + beat * 0.06), -0.45);
      c.rotation.z = -a * 0.75;
      c.scale.set(1.5, 1.9 + beat * 1.3, 1.5);
    }),
  },
  /** One good idea. */
  bulb: {
    on: "head", make: () => group([0.5, 1.62, 0.1], m(ball(0.15), skin("#ffe26a", 0.2, 0.55)), m(rod(0.075, 0.09), skin("#b9b1c6", 0.3), [0, -0.16, 0]), ...Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.62; return m(soft(0.03, 0.1, 0.02, 0.01), flat("#ffce3a"), [Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0], [0, 0, -a]); })),
    tick: (g, u) => { g.scale.setScalar(pop(Math.min(1, frac(u + 0.85) * 5)) * bump(frac(u + 0.85), 99, 12)); g.rotation.z = Math.sin(u * TAU * 2) * 0.08; },
  },
} satisfies Record<string, Fx>;
export type FxName = keyof typeof FX;

export function start(names: FxName[]) {
  const all = names.map((n) => ({ fx: FX[n] as Fx, object: FX[n].make(), hold: new Group() }));
  all.forEach((a) => a.hold.add(a.object));
  return all;
}
