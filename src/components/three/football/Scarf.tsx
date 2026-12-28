/** The scarf, once it is off its neck: held out wide, whirled round its head, or still on the needles. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, type Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { useDrawn } from "../weather/kit";
import type { Colours } from "./days";

export type Wool = {
  how: "" | "held" | "whirled" | "knitted";
  /** The two paws, in the world. */ left: Vector3; right: Vector3;
  /** Whirling: which way it points now. */ angle: number;
  /** Knitting: how long it has got, 0 to 1. */ long: number;
};
const N = 34, WIDE = 0.19, v = new Vector3(), w = new Vector3(), mid = new Vector3(), was = new Vector3();

export function Scarf({ wool, colours: [a, b, c = b] }: { wool: MutableRefObject<Wool>; colours: Colours }) {
  const mesh = useRef<Mesh>(null), pins = useRef<(Mesh | null)[]>([]);
  const map = useDrawn(() => {
    const cv = document.createElement("canvas"), g = cv.getContext("2d")!;
    cv.width = 128; cv.height = 64;
    g.fillStyle = a; g.fillRect(0, 0, 128, 64);
    g.fillStyle = b; g.fillRect(64, 0, 64, 64);
    if (c !== b) { g.fillStyle = c; g.fillRect(86, 0, 20, 64); }
    for (let x = 0; x < 128; x += 8) for (let y = 0; y < 64; y += 8) { g.fillStyle = (x / 8 + y / 8) % 2 ? "rgba(40,20,50,.07)" : "rgba(255,255,255,.1)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 5); g.lineTo(x + 8, y); g.lineTo(x + 8, y + 3); g.lineTo(x + 4, y + 8); g.lineTo(x, y + 3); g.fill(); } // stitches
    const t = new CanvasTexture(cv);
    t.wrapS = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
  }, [a, b, c]);
  const m = useDrawn(() => new MeshStandardMaterial({ map, roughness: 0.95, side: DoubleSide, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.14 }), [map]);
  const needle = useDrawn(() => new MeshStandardMaterial({ color: "#e9c48c", roughness: 0.5 }), []);
  const g = useDrawn(() => {
    const g = new BufferGeometry(), idx: number[] = [], uv = new Float32Array(N * 4);
    g.setAttribute("position", new BufferAttribute(new Float32Array(N * 6), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(N * 6), 3));
    for (let i = 0; i < N; i++) uv.set([i / 5, 1, i / 5, 0], i * 4);
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    return g;
  }, []);
  const st = useMemo(() => ({ swing: 0, speed: 0, size: 0, how: "" as Wool["how"] }), []);
  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05), t = clock.elapsedTime, { how, left: L, right: R, angle, long } = wool.current, at = g.attributes.position as BufferAttribute;
    if (how) st.how = how;
    st.size += ((how ? 1 : 0) - st.size) * Math.min(1, d * 10);
    mesh.current!.visible = st.size > 0.03;
    pins.current.forEach((p) => { if (p) p.visible = st.how === "knitted" && st.size > 0.5; });
    if (st.size <= 0.03) return;
    mid.copy(L).add(R).multiplyScalar(0.5);
    // It trails behind the paws, and swings back.
    st.speed += ((-(mid.x - was.x) / Math.max(d, 0.001)) * 0.22 - st.swing * 40 - st.speed * 5) * d;
    st.swing = Math.max(-0.2, Math.min(0.2, st.swing + st.speed * d));
    was.copy(mid);
    const put = (i: number, p: Vector3, across: Vector3) => { const k = (WIDE / 2) * st.size; at.setXYZ(i * 2, p.x + across.x * k, p.y + across.y * k, p.z + across.z * k); at.setXYZ(i * 2 + 1, p.x - across.x * k, p.y - across.y * k, p.z - across.z * k); };
    if (st.how === "held") {
      const tail = 7, inner = N - tail * 2, far = L.distanceTo(R);
      for (let i = 0; i < N; i++) {
        if (i < tail || i >= N - tail) { // the ends hang down outside its paws
          const left = i < tail, k = left ? (tail - i) / tail : (i - (N - tail) + 1) / tail, side = left ? 1 : -1, p = left ? L : R, open = Math.min(1, k * 2.2);
          v.set(p.x + side * (0.05 + open * 0.05) + st.swing * k * 1.3, p.y + 0.05 - k * 0.36, p.z + 0.13 + Math.sin(t * 2.2 + k * 3) * 0.012);
          w.set(side * open, 1 - open * 0.9, 0).normalize();
        } else {
          const u = (i - tail) / (inner - 1), sag = Math.sin(u * Math.PI);
          v.copy(L).lerp(R, u);
          v.y += 0.04 - sag * (0.1 + Math.max(0, 1.25 - far) * 0.1) + Math.sin(t * 3 + u * 5) * 0.008;
          v.z += 0.13 + sag * 0.32; // round the front of it
          v.x += st.swing * sag * 0.4;
          w.set(0, 1, 0.12 * sag).normalize();
        }
        put(i, v, w);
      }
    } else if (st.how === "whirled") {
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1), r = 0.06 + k * 0.78, th = angle - k * 1.9;
        // Round and round beside it, like a windmill: on the way past its own face it goes behind.
        const side = Math.cos(th), behind = Math.max(0, side);
        v.set(R.x - 0.06 + side * r, R.y + 0.12 + Math.sin(th) * r, R.z + 0.14 - behind * Math.min(1, k * 6) * (0.45 + k * 0.5));
        w.set(-Math.sin(th), side, 0.35).normalize();
        put(i, v, w);
      }
    } else {
      const reach = 0.42 + long * 1.35;
      for (let i = 0; i < N; i++) { // off the needles, over its lap, and away across the grass
        const s = (i / (N - 1)) * reach, lap = Math.min(1, s / 0.42), out = Math.max(0, s - 0.42), e = lap * lap * (3 - 2 * lap);
        v.set(mid.x + e * 0.1 + out * 0.86, Math.max(0.03, (mid.y - 0.04) * (1 - e) + 0.03 + Math.sin(Math.min(1, out * 4) * Math.PI) * 0.015), mid.z + 0.1 + e * 0.27 + Math.sin(out * 5.2) * 0.12);
        w.set(1 - e, 0.12 * (1 - e) + 0.3 * e, -e).normalize();
        if (out > 0) w.set(0.25, 0.3, -1).normalize();
        put(i, v, w);
      }
      pins.current.forEach((p, i) => { if (!p) return; const paw = i ? R : L, side = i ? -1 : 1; p.position.set(paw.x * 0.55 + mid.x * 0.45, paw.y + 0.07, paw.z + 0.12); p.rotation.set(0.35, 0, side * (0.95 + Math.sin(t * 9 + i * 3) * 0.05)); });
    }
    at.needsUpdate = true;
    g.computeVertexNormals();
  });
  return (
    <>
      <mesh ref={mesh} geometry={g} material={m} frustumCulled={false} castShadow raycast={() => null} />
      {[0, 1].map((i) => <mesh key={i} ref={(x) => void (pins.current[i] = x)} material={needle} visible={false} raycast={() => null}><capsuleGeometry args={[0.012, 0.42, 4, 8]} /></mesh>)}
    </>
  );
}
