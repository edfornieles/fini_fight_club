/** In a city there are no leaves this big, so it hides under a newspaper: The Daily Puddle, which is nobody's but ours.
 *  A sheet with a fold across the middle. It lies over whatever is on its head, and its front corners go wherever the paws take them.
 *  A paw that comes down lets go, and with nobody under it the sheet stands on the ground like a little tent. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, type Group, type InstancedMesh, MeshLambertMaterial, Object3D, SRGBColorSpace, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import { type DayPart, isDark } from "../../../lib/dayparts";
import { NOISE, type Time, useDrawn } from "./kit";
import type { Shelter } from "./Rain";

export type PaperPose = {
  /** Its two paws, in the world, and how hard each holds on: 0 has let go. */
  left: Vector3; right: Vector3; holdL: number; holdR: number;
  /** The top of whatever is on its head, and how wide it is. */
  head: Vector3; half: number;
  /** 1 stands on the ground on its own. */
  tent: number;
  /** How wet it is, 0 to 1. */
  soak: number;
  shown: boolean;
};

const NU = 26, NV = 20, W = 1024, H = 1024;
const INK = "#4a4650", PALE = "#8f8a90";

/** The front page. The fold is across the middle: what faces you is the half with the name on it. */
export function paintPaper() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, rng = createRng(31);
  c.width = W;
  c.height = H;
  g.fillStyle = "#fbf3df";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { // paper has a grain, and this world is painted
    g.globalAlpha = 0.06;
    g.fillStyle = rng.next() < 0.5 ? "#ffffff" : "#d9c79c";
    g.beginPath();
    g.ellipse(rng.range(0, W), rng.range(0, H), rng.range(20, 90), rng.range(6, 18), rng.range(-0.3, 0.3), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  const words = (x: number, y: number, w: number, rows: number, gap = 17) => { // too small to read, as it always is
    g.fillStyle = PALE;
    for (let r = 0; r < rows; r++) {
      const end = r === rows - 1 ? w * rng.range(0.4, 0.8) : w;
      for (let at = 0; at < end - 8; ) { const long = Math.min(end - at, rng.range(14, 46)); g.fillRect(x + at, y + r * gap, long, 6); at += long + 8; }
    }
  };
  const line = (y: number, thick: number) => { g.fillStyle = INK; g.fillRect(46, y, W - 92, thick); };
  const say = (text: string, x: number, y: number, size: number, wide: number, colour = INK) => { g.fillStyle = colour; g.font = `900 ${size}px Georgia, "Noto Serif", serif`; g.textAlign = "center"; g.fillText(text, x, y, wide); };

  // The back half: a crossword nobody has finished, and the small print.
  words(60, 60, 270, 22);
  words(376, 60, 270, 9);
  words(376, 380, 270, 5);
  g.fillStyle = "#ffffff"; g.fillRect(376, 220, 140, 140);
  g.strokeStyle = INK; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { if (rng.next() < 0.28) { g.fillStyle = INK; g.fillRect(376 + i * 28, 220 + j * 28, 28, 28); } g.strokeRect(376 + i * 28, 220 + j * 28, 28, 28); }
  words(692, 60, 270, 22);

  // The half everybody sees.
  say("THE DAILY PUDDLE", W / 2, 618, 84, 570);
  line(638, 6);
  line(649, 2);
  say("RAIN AGAIN!", W / 2, 760, 112, 530, "#d9466f");
  words(60, 690, 150, 17);
  words(W - 210, 690, 150, 17);
  words(236, 800, 126, 11);
  words(664, 800, 126, 11);
  // And its picture: a cloud having a lovely time.
  g.save();
  g.translate(-215, 208);
  g.scale(0.9, 0.84);
  const sky = g.createLinearGradient(0, 706, 0, 986);
  sky.addColorStop(0, "#8fc3e2"); sky.addColorStop(1, "#d8eef2");
  g.fillStyle = sky; g.fillRect(650, 706, 314, 282);
  g.fillStyle = "#6fa9cf"; g.beginPath(); g.ellipse(807, 958, 118, 20, 0, 0, 7); g.fill();
  g.strokeStyle = "#f7fdff"; g.lineWidth = 7; g.lineCap = "round";
  for (const [x, y] of [[738, 884], [784, 898], [830, 884], [876, 898]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y + 30); g.stroke(); }
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of [[744, 824, 46], [806, 796, 62], [870, 822, 48], [806, 836, 52]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = INK;
  for (const x of [782, 832]) { g.beginPath(); g.arc(x, 812, 8, 0, 7); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(807, 818, 15, 0.25, Math.PI - 0.25); g.stroke();
  g.fillStyle = "#ff9db5"; for (const x of [758, 856]) { g.beginPath(); g.ellipse(x, 832, 13, 8, 0, 0, 7); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(650, 706, 314, 282);
  g.restore();

  const fold = g.createLinearGradient(0, H / 2 - 26, 0, H / 2 + 26); // where it was folded to go through a letterbox
  fold.addColorStop(0, "rgba(120,96,70,0)"); fold.addColorStop(0.48, "rgba(120,96,70,.34)"); fold.addColorStop(0.52, "rgba(255,255,255,.7)"); fold.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fold; g.fillRect(0, H / 2 - 26, W, 52);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const o = new Object3D(), a = new Vector3(), b = new Vector3();
const clamp = (x: number) => Math.max(-0.2, Math.min(0.2, x));
const step = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export function Paper({ pose, shelter, time, phase }: { pose: MutableRefObject<PaperPose>; shelter: Shelter; time: Time; phase: DayPart }) {
  const whole = useRef<Group>(null), drips = useRef<InstancedMesh>(null), wet = useRef({ value: 0 }).current;
  const page = useDrawn(paintPaper, []);
  const skin = useDrawn(() => {
    const m = new MeshLambertMaterial({ map: page, emissiveMap: page, emissive: new Color(isDark(phase) ? "#39466a" : "#8d8a84"), side: DoubleSide });
    m.onBeforeCompile = (s) => { // rain comes through in blots
      s.uniforms.uWet = wet;
      s.fragmentShader = `uniform float uWet; ${NOISE}\n${s.fragmentShader}`.replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float blot = smoothstep(1. - uWet * .85, 1.12 - uWet * .85, fbm(vMapUv * 5.) * .75 + noise(vMapUv * 21.) * .35);
        gl_FragColor.rgb *= mix(vec3(1.), vec3(.74, .78, .86), blot);`);
    };
    m.customProgramCacheKey = () => "newspaper";
    return m;
  }, [page, phase]);
  const sheet = useDrawn(() => {
    const g = new BufferGeometry(), uv: number[] = [], idx: number[] = [], n = NU + 1;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      uv.push(i / NU, 1 - j / NV); // j runs from the back edge to the front one
      if (i < NU && j < NV) { const k = j * n + i; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    }
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * (NV + 1) * 3), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    return g;
  }, []);
  const st = useRef({ grow: 0, at: new Vector3(), was: new Vector3(), head: new Vector3(), flap: 0, flapping: 0, sway: 0, swaying: 0, ready: false, l: new Vector3(), r: new Vector3(), hl: 0, hr: 0 }).current;
  const beads = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ u: i / 8, beat: 1.0 + ((i * 7) % 5) * 0.27, off: (i * 0.37) % 1, y: 0 })), []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), p = pose.current, t = time.value;
    st.grow += ((p.shown ? 1 : 0) - st.grow) * Math.min(1, d * 7);
    const s = st.grow < 0.02 ? 0 : st.grow;
    whole.current!.visible = drips.current!.visible = s > 0;
    wet.value = p.soak;
    if (!s) { shelter.w = 0; return; }
    if (!st.ready) { st.at.copy(p.head); st.was.copy(p.head); st.head.copy(p.head); st.l.copy(p.left); st.r.copy(p.right); st.hl = p.holdL; st.hr = p.holdR; st.ready = true; }
    const quick = 1 - Math.exp(-20 * d);
    // It drifts down after its head, but a leap takes it along at once: the head drawn next is already a frame further on.
    b.copy(p.head).sub(st.head);
    st.head.copy(p.head);
    const y = Math.max(st.at.y + (p.head.y - st.at.y) * quick, p.head.y + Math.min(0.3, Math.max(0, b.y) * 1.3) - 0.02);
    st.at.set(p.head.x + clamp(b.x), y, p.head.z + clamp(b.z));
    st.l.lerp(p.left, 1 - Math.exp(-40 * d));
    st.r.lerp(p.right, 1 - Math.exp(-40 * d));
    st.hl += (p.holdL - st.hl) * Math.min(1, d * 9);
    st.hr += (p.holdR - st.hr) * Math.min(1, d * 9);
    // Paper is light: its edges go up as it comes down, and trail behind when it goes along.
    b.copy(st.at).sub(st.was).divideScalar(Math.max(d, 0.001));
    st.was.copy(st.at);
    st.flapping += ((Math.max(-1.4, Math.min(1.4, -b.y * 0.55)) - st.flap) * 160 - st.flapping * 9) * d;
    st.flap = Math.max(-1, Math.min(1.3, st.flap + st.flapping * d));
    st.swaying += ((Math.max(-1, Math.min(1, -b.x * 0.4)) - st.sway) * 90 - st.swaying * 8) * d;
    st.sway += st.swaying * d;

    const T = step(p.tent), wide = Math.max(0.86, Math.min(1.1, p.half + 0.2)), deep = 0.66, top = st.at.y + 0.1;
    const heavy = 1 + p.soak * 0.55, xyz = sheet.attributes.position as BufferAttribute;
    /** Where the sheet is before the paws pull at it. */
    const lie = (u: number, v: number, out: Vector3) => {
      const front = Math.max(0, v), back = Math.max(0, -v), edge = Math.abs(u), ripple = Math.sin(t * 5.1 + u * 5 + v * 3) * 0.006 * (edge + front) + Math.sin(u * 9 + v * 2) * 0.008;
      const y = top - (0.33 * front ** 1.15 + 0.3 * back ** 1.6 + 0.1 * edge ** 2.2) * heavy + st.flap * 0.13 * Math.max(edge, front, back) ** 2 + ripple + u * st.sway * 0.1;
      const x = st.at.x + u * wide * (1 - 0.05 * edge), z = st.at.z + v * deep * (1 - 0.1 * Math.abs(v)) + 0.05;
      // On the ground: two sides leaning on each other.
      const tx = -1.12 + u * 0.56 + v * 0.05, ty = 0.68 * (1 - Math.abs(v)) + 0.015 + Math.sin(Math.abs(v) * Math.PI) * -0.03, tz = -0.62 + v * 0.4;
      return out.set(x * (1 - T) + tx * T, y * (1 - T) + ty * T, z * (1 - T) + tz * T);
    };
    // The paws have it by its sides, which come down to them; over the head it stays flat.
    const V0 = 0.45, pull = [st.l, st.r].map((paw, i) => { const side = (i ? -1 : 1) * 1, hold = (i ? st.hr : st.hl) * (1 - T); lie(side, V0, b); return { side, hold, x: (paw.x + Math.sign(side) * 0.05 - b.x) * 0.62, y: paw.y + 0.05 - b.y, z: paw.z + 0.05 - b.z }; });
    for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
      const u = (i / NU) * 2 - 1, v = (j / NV) * 2 - 1;
      lie(u, v, a);
      for (const q of pull) {
        const near = q.hold * Math.exp(-(((u - q.side) / 0.42) ** 2) - ((v - V0) / 0.8) ** 2);
        a.x += q.x * near; a.y += q.y * near; a.z += q.z * near;
      }
      // It opens out from its middle, and folds up the same way.
      xyz.setXYZ(k, st.at.x * (1 - T) - 1.12 * T + (a.x - st.at.x * (1 - T) + 1.12 * T) * s, a.y, a.z);
    }
    xyz.needsUpdate = true;
    sheet.computeVertexNormals();
    shelter.set(st.at.x * (1 - T) - 1.12 * T, top * (1 - T) + 0.6 * T, st.at.z * (1 - T) - 0.62 * T, s * ((wide * 0.5 + deep * 0.5) * (1 - T) + 0.48 * T));

    beads.forEach((r, i) => { // it runs to the front edge, lets go, and falls
      const at = NV * (NU + 1) + Math.round(r.u * NU), u = (t / r.beat + r.off) % 1, hang = 0.4, fall = Math.max(0, u - hang) * r.beat;
      if (u < hang) r.y = xyz.getY(at);
      o.position.set(xyz.getX(at), r.y - 0.012 - 4.4 * fall * fall, xyz.getZ(at));
      const size = 0.0125 * Math.min(1, u / 0.3);
      if (o.position.y > 0.02) o.scale.set(size, size * (1.15 + fall * 4), size); else o.scale.setScalar(0);
      o.updateMatrix();
      drips.current!.setMatrixAt(i, o.matrix);
    });
    drips.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={whole}><mesh geometry={sheet} material={skin} castShadow frustumCulled={false} raycast={() => null} /></group>
      <instancedMesh ref={drips} args={[undefined, undefined, 9]} frustumCulled={false} raycast={() => null} renderOrder={5}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial color={isDark(phase) ? "#c6d8ff" : "#f3fbff"} transparent opacity={0.92} toneMapped={false} fog={false} />
      </instancedMesh>
    </>
  );
}
