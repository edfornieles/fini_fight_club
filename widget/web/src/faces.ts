/** A Fini's face, drawn sharp at any size. Every Fini has the same face in the same place, with cheeks of its own colour.
 *  The website draws it in big pixels (public/face); up close, on a phone, those look like blocks. */
import { CanvasTexture, type Mesh, type MeshStandardMaterial, type Object3D, SRGBColorSpace, type Vector3 } from "three";

export type Eyes = "own" | "happy" | "closed" | "sleepy" | "wide" | "hearts" | "stars" | "sad" | "asleep" | "cross" | "welling" | "weeping" | "wink";
export type Mouth = "smile" | "grin" | "open" | "munch" | "flat" | "frown" | "o" | "wavy" | "smug" | "snooze" | "wobble" | "sob" | "yawn";
export type Brows = "none" | "raised" | "worried" | "cross";
export type Look = { eyes: Eyes; mouth: Mouth; brows: Brows };

// The face picture is 512 across. Only this part of it has anything in it.
const BOX = { x: 40, y: 118, w: 432, h: 256 }, SHARP = 2.3;
const LEFT = 117, RIGHT = 406, EYE = 217, MOUTH = 276, INK = "#120d10", TONGUE = "#ff7d9c";

type Pen = CanvasRenderingContext2D;
const line = (c: Pen, width: number, draw: () => void, colour = INK) => {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  draw();
  c.stroke();
};
const blob = (c: Pen, x: number, y: number, rx: number, ry: number, colour = INK) => {
  c.fillStyle = colour;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};

/** Where the wet track under each eye comes to, on the face picture, from its eye down. */
const TRACK = 128;
export const CHEEK = { L: [RIGHT + 4, EYE + TRACK], R: [LEFT - 4, EYE + TRACK] } as const;
/** The track itself: thin at the eye, and rounded where the next tear is gathering. */
const track = (c: Pen, side: number, from: number, to: number) => {
  const run = () => { c.moveTo(0, from); c.bezierCurveTo(side * 9, from + (to - from) * 0.35, side * -3, from + (to - from) * 0.7, side * 4, to); };
  line(c, 21, run, "#5ba6ea");
  line(c, 14, run, "#a9dcff");
  line(c, 4.5, () => { c.moveTo(-3, from + 16); c.quadraticCurveTo(side * 5 - 3, (from + to) / 2, side - 2, to - 12); }, "#ffffff");
};

/** One eye, drawn around 0,0. `side` is -1 for the left one. */
const EYE_ART: Record<Eyes, (c: Pen, side: number) => void> = {
  own: (c) => blob(c, 0, 0, 27, 34),
  happy: (c) => line(c, 15, () => { c.moveTo(-28, 14); c.quadraticCurveTo(0, -34, 28, 14); }),
  closed: (c) => line(c, 14, () => { c.moveTo(-27, 2); c.quadraticCurveTo(0, 10, 27, 2); }),
  sleepy: (c) => { // heavy lids over half an eye
    c.save();
    c.beginPath();
    c.rect(-50, 0, 100, 60);
    c.clip();
    blob(c, 0, 2, 27, 27);
    c.restore();
    line(c, 13, () => { c.moveTo(-31, 0); c.quadraticCurveTo(0, -5, 31, 0); });
  },
  /** One shut, one open. */
  wink: (c, side) => (side < 0 ? EYE_ART.own(c, side) : EYE_ART.happy(c, side)),
  asleep: (c) => line(c, 14, () => { c.moveTo(-28, -2); c.quadraticCurveTo(0, 30, 28, -2); }),
  wide: (c) => { blob(c, 0, 0, 36, 39); blob(c, -11, -14, 11, 12, "#fff"); blob(c, 13, 14, 5.5, 6, "#fff"); },
  hearts: (c) => {
    c.fillStyle = "#e8475f";
    c.beginPath();
    c.moveTo(0, 36);
    c.bezierCurveTo(-58, 0, -40, -42, -14, -34);
    c.quadraticCurveTo(-3, -30, 0, -19);
    c.quadraticCurveTo(3, -30, 14, -34);
    c.bezierCurveTo(40, -42, 58, 0, 0, 36);
    c.fill();
    c.save();
    c.rotate(-0.6);
    blob(c, -4, -27, 8, 4.5, "#ffb3c1");
    c.restore();
  },
  stars: (c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 19 : 37, a = (i * Math.PI) / 5;
      c[i ? "lineTo" : "moveTo"](Math.sin(a) * r, -Math.cos(a) * r);
    }
    c.closePath();
    c.fillStyle = c.strokeStyle = "#ffcf3d";
    c.lineWidth = 9;
    c.lineJoin = "round";
    c.stroke();
    c.fill();
  },
  sad: (c, side) => { // big and wet, lids sloping away
    c.save();
    c.beginPath();
    c.moveTo(-60, side < 0 ? 4 : -26);
    c.lineTo(60, side < 0 ? -26 : 4);
    c.lineTo(60, 60);
    c.lineTo(-60, 60);
    c.clip();
    blob(c, 0, 2, 29, 32);
    c.restore();
    blob(c, -9, -2, 7.5, 8, "#fff");
    blob(c, 8, 17, 11, 5, "#8fc8ff");
  },
  welling: (c, side) => { // trying very hard not to
    EYE_ART.sad(c, side);
    c.save();
    c.beginPath();
    c.ellipse(0, 2, 29, 32, 0, 0, Math.PI * 2);
    c.clip();
    blob(c, 0, 33, 34, 17, "#8fd0ff");
    c.restore();
    blob(c, side * 15, 33, 9, 10, "#a9dcff");
    blob(c, side * 15 - 3, 30, 3, 3.5, "#fff");
  },
  weeping: (c, side) => {
    track(c, side, 14, TRACK);
    line(c, 15, () => { c.moveTo(-29, side < 0 ? 12 : -4); c.quadraticCurveTo(0, 25, 29, side < 0 ? -4 : 12); });
  },
  cross: (c, side) => {
    c.save();
    c.beginPath();
    c.moveTo(-60, side < 0 ? -30 : 2);
    c.lineTo(60, side < 0 ? 2 : -30);
    c.lineTo(60, 60);
    c.lineTo(-60, 60);
    c.clip();
    blob(c, 0, 0, 27, 33);
    c.restore();
  },
};

/** Inside a mouth: dark, with a tongue, and perhaps teeth. */
const inside = (c: Pen, path: () => void, tongue: [number, number, number, number], teeth = 0) => {
  c.save();
  c.beginPath();
  path();
  c.closePath();
  c.fillStyle = INK;
  c.fill();
  c.clip();
  blob(c, ...tongue, TONGUE);
  if (teeth) { c.fillStyle = "#fff"; c.fillRect(-80, -60, 160, 60 + teeth); }
  c.restore();
  line(c, 9, () => { path(); c.closePath(); });
};
const MOUTH_ART: Record<Mouth, (c: Pen) => void> = {
  smile: (c) => line(c, 13, () => { c.moveTo(-58, -15); c.bezierCurveTo(-34, 17, 34, 17, 58, -15); }),
  smug: (c) => line(c, 13, () => { c.moveTo(-36, 4); c.bezierCurveTo(-8, 18, 28, 12, 46, -16); }),
  grin: (c) => inside(c, () => { c.moveTo(-54, -17); c.quadraticCurveTo(0, -9, 54, -17); c.bezierCurveTo(46, 34, -46, 34, -54, -17); }, [0, 27, 26, 13], -3),
  open: (c) => inside(c, () => { c.moveTo(-46, -16); c.bezierCurveTo(-30, -30, 30, -30, 46, -16); c.bezierCurveTo(56, 44, -56, 44, -46, -16); }, [0, 30, 29, 17]),
  munch: (c) => line(c, 13, () => { c.moveTo(-54, -10); c.quadraticCurveTo(-30, 22, -2, -4); c.quadraticCurveTo(28, 22, 54, -10); }),
  flat: (c) => line(c, 13, () => { c.moveTo(-42, 1); c.quadraticCurveTo(0, 5, 42, 1); }),
  frown: (c) => line(c, 13, () => { c.moveTo(-48, 18); c.bezierCurveTo(-28, -14, 28, -14, 48, 18); }),
  wobble: (c) => line(c, 13, () => { c.moveTo(-42, 16); c.bezierCurveTo(-34, -8, -22, -10, -12, -2); c.bezierCurveTo(-4, 4, 4, 4, 12, -2); c.bezierCurveTo(22, -10, 34, -8, 42, 16); }),
  sob: (c) => inside(c, () => { c.moveTo(-40, 22); c.bezierCurveTo(-34, -30, 34, -30, 40, 22); c.bezierCurveTo(22, 12, -22, 12, -40, 22); }, [0, 21, 22, 11]),
  o: (c) => { blob(c, 0, 2, 21, 25); blob(c, 0, 15, 12, 8, TONGUE); },
  yawn: (c) => { blob(c, 0, 14, 33, 43); blob(c, 0, 36, 21, 15, TONGUE); },
  snooze: (c) => { blob(c, 0, 2, 14, 12); },
  wavy: (c) => line(c, 13, () => { c.moveTo(-54, 8); c.bezierCurveTo(-38, -20, -28, -14, -18, 4); c.bezierCurveTo(-8, 20, 6, 16, 16, 0); c.bezierCurveTo(28, -18, 40, -10, 54, 8); }),
};
const BROW_ART: Record<Brows, (c: Pen, side: number) => void> = {
  none: () => {},
  raised: (c) => line(c, 11, () => { c.moveTo(-26, 5); c.quadraticCurveTo(0, -14, 26, 5); }),
  worried: (c, s) => line(c, 11, () => { c.moveTo(s * 26, 11); c.quadraticCurveTo(s * 2, 4, s * -24, -13); }),
  cross: (c, s) => line(c, 13, () => { c.moveTo(s * 28, -11); c.lineTo(s * -24, 13); }),
};

export function drawFace(look: Look, cheeks: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d", { willReadFrequently: true })!;
  canvas.width = Math.round(BOX.w * SHARP);
  canvas.height = Math.round(BOX.h * SHARP);
  const at = (x: number, y: number, draw: () => void) => { c.save(); c.scale(SHARP, SHARP); c.translate(x - BOX.x, y - BOX.y); draw(); c.restore(); };
  for (const x of [114, 410]) at(x, 331, () => blob(c, 0, 0, 53, 33, cheeks));
  for (const [x, side] of [[LEFT, -1], [RIGHT, 1]] as const) {
    at(x, EYE, () => EYE_ART[look.eyes](c, side));
    at(x, look.eyes === "wide" || look.eyes === "stars" || look.eyes === "hearts" ? 157 : 163, () => BROW_ART[look.brows](c, side));
  }
  at(255, MOUTH, () => { c.scale(1.14, 1.14); MOUTH_ART[look.mouth](c); });

  // Give the see-through parts the colour next to them, or the edges pick up a dark rim when the picture is shrunk.
  const all = c.getImageData(0, 0, canvas.width, canvas.height), d = all.data, w = canvas.width, split = Math.round((296 - BOX.y) * SHARP);
  const n = parseInt(cheeks.slice(1), 16), cheek = [n >> 16, (n >> 8) & 255, n & 255], near = (i: number) => d[i + 3] > 200;
  for (let y = 0, i = 0; y < canvas.height; y++) for (let x = 0; x < w; x++, i += 4) {
    if (d[i + 3] > 200) continue;
    let from = -1;
    for (const k of [4, -4, w * 4, -w * 4, 8, -8, w * 8, -w * 8, 12, -12]) if (near(i + k)) { from = i + k; break; }
    const low = y > split;
    d[i] = from < 0 ? (low ? cheek[0] : 18) : d[from];
    d[i + 1] = from < 0 ? (low ? cheek[1] : 13) : d[from + 1];
    d[i + 2] = from < 0 ? (low ? cheek[2] : 16) : d[from + 2];
    if (!d[i + 3]) d[i + 3] = 1; // a canvas forgets the colour of anything fully clear
  }
  c.putImageData(all, 0, 0);
  return canvas;
}

const kept = new Map<string, CanvasTexture>();
function texture(look: Look, cheeks: string) {
  const key = `${look.eyes} ${look.mouth} ${look.brows} ${cheeks}`;
  let t = kept.get(key);
  if (!t) {
    t = new CanvasTexture(drawFace(look, cheeks));
    t.colorSpace = SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 8;
    t.repeat.set(512 / BOX.w, 512 / BOX.h);
    t.offset.set(-BOX.x / BOX.w, -BOX.y / BOX.h);
  } else kept.delete(key);
  kept.set(key, t); // newest last
  if (kept.size > 48) { // one still being worn is simply sent to the graphics chip again
    const [old, gone] = kept.entries().next().value!;
    kept.delete(old);
    gone.dispose();
  }
  return t;
}

const colours = new WeakMap<object, string>();
/** The colour of the cheeks in a Fini's own picture. */
function cheeksOf(image: CanvasImageSource & { width: number; height: number }): string {
  let c = colours.get(image);
  if (!c) {
    const one = document.createElement("canvas"), g = one.getContext("2d")!;
    one.width = one.height = 1;
    g.drawImage(image, (104 / 512) * image.width, (322 / 512) * image.height, (20 / 512) * image.width, (18 / 512) * image.height, 0, 0, 1, 1);
    const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data;
    c = a < 128 ? "#ee9999" : `#${((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1)}`;
    colours.set(image, c);
  }
  return c;
}

/** The spot on its face where a tear leaves it. It goes wherever the face goes. */
export function cheekSpots(root: Object3D): ((side: "L" | "R", out: Vector3) => Vector3) | null {
  let found: Mesh | null = null;
  root.traverse((o) => { const m = o as Mesh; if (m.isMesh && (m.material as MeshStandardMaterial)?.name === "faceMesh") found ??= m; });
  const mesh = found as Mesh | null, uv = mesh?.geometry.attributes.uv;
  if (!mesh || !uv) return null;
  const near = ([x, y]: readonly [number, number]) => {
    let best = 0, least = Infinity;
    for (let i = 0; i < uv.count; i++) { const d = (uv.getX(i) * 512 - x) ** 2 + (uv.getY(i) * 512 - y) ** 2; if (d < least) { least = d; best = i; } }
    return best;
  };
  const at = { L: near(CHEEK.L), R: near(CHEEK.R) };
  return (side, out) => mesh.localToWorld(mesh.getVertexPosition(at[side], out));
}

type Face = Mesh & { __cheeks?: string };
export function wearLook(root: Object3D, look: Look) {
  root.traverse((o) => {
    const mesh = o as Face, mat = mesh.material as MeshStandardMaterial;
    if (!mesh.isMesh || mat?.name !== "faceMesh" || !mat.map?.image) return;
    if (!mesh.__cheeks) { // the first time: a material of its own, with soft edges instead of cut ones
      mesh.__cheeks = cheeksOf(mat.map.image as HTMLImageElement);
      const own = mat.clone();
      Object.assign(own, { transparent: true, alphaTest: 0.02, depthWrite: false });
      mesh.material = own;
    }
    (mesh.material as MeshStandardMaterial).map = texture(look, mesh.__cheeks);
  });
}
