/** A windy day: cloud racing over, long curls of wind, leaves torn off and tumbling, and a kite on a string. It all blows from left to right. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { cards, FLAT, NOISE, rgb, type Time, useDrawn } from "./kit";

const TINT: Record<DayPhase, { shade: string; high: string; low: string; curl: string }> = {
  day: { shade: "#dfeaf0", high: "#8fbbe0", low: "#fdf9ee", curl: "#ffffff" },
  dusk: { shade: "#e0cfe0", high: "#9b86bd", low: "#ffd2b4", curl: "#fff0e2" },
  night: { shade: "#a9b7dd", high: "#22326b", low: "#6076b4", curl: "#d3defe" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const windShade = (phase: DayPart) => tint(phase).shade;

/** Fair-weather cloud, torn along by the wind: the high ones small and slow, the low ones big and quick. */
function Scud({ time, high, low }: { time: Time; high: string; low: string }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uHigh: { value: rgb(high) }, uLow: { value: rgb(low) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uHigh, uLow; ${NOISE}
      void main(){
        vec2 q = vec2(vUv.x * 136., vUv.y * 40.); vec4 all = vec4(uLow, 0.);
        for (int i = 0; i < 4; i++) {
          float k = float(i), wide = 13. + k * 5., base = 26. - k * 5.2, x = q.x - uTime * (.5 + k * .42) + k * 31.;
          float id = floor(x / wide), h = hash(vec2(id, k * 7. + 1.));
          vec2 p = vec2((fract(x / wide) - .5) * wide, q.y - base - (h - .5) * 3.4);
          float s = (1.5 + k * .62) * (.7 + .5 * h), body = 0., lit = 0.;
          // A row of round heaps on a flat floor, leaning the way it is going.
          for (int j = 0; j < 6; j++) {
            float a = float(j), g = hash(vec2(id * 3. + a, k + 4.));
            vec2 c = vec2((a - 2.5) * .78 * s + .3 * s * g, (.5 + .75 * g) * s * (1. - abs(a - 2.8) * .24)); float r = s * (.62 + .4 * g) * (1. - abs(a - 2.5) * .11);
            vec2 d = (p - c - vec2((p.y) * .25, 0.)) / r; float l = length(d) + (fbm(p * 1.1 + a) - .5) * .32;
            float b = smoothstep(1., .9, l); body = max(body, b); lit = mix(lit, clamp(.55 + d.y * .5 - d.x * .22, 0., 1.), b);
          }
          body *= smoothstep(-.12 * s, .3 * s, p.y + (noise(p * 1.3) - .5) * .5);
          vec3 c = mix(mix(uHigh, uLow, .55), mix(uLow, vec3(1.), .45), smoothstep(.2, .8, lit + (noise(p * 2.2) - .5) * .2));
          // The tail end is pulled into threads.
          float torn = smoothstep(.5, .75, fbm(vec2(p.x * .35 + 3., p.y * 2.2 + h * 9.))) * smoothstep(-3.2 * s, -1.2 * s, p.x) * smoothstep(0., -1.8 * s, p.x) * smoothstep(1.3 * s, .3 * s, abs(p.y - .5 * s)) * .55;
          float a = max(body * .97, torn);
          all = vec4(mix(all.rgb, body > torn ? c : uLow, a), max(all.a, a));
        }
        gl_FragColor = vec4(all.rgb, all.a * smoothstep(.02, .16, vUv.y));
      }`,
  }), [high, low, time]);
  return <mesh position={[0, 15, -31]} material={m} raycast={() => null}><planeGeometry args={[136, 40]} /></mesh>;
}

/** Wind you can see: a line drawn quickly across the air, with a curl in the middle of it. */
export function Curls({ time, phase, count }: { time: Time; phase: DayPart; count: number }) {
  const g = useDrawn(() => {
    const strip = new PlaneGeometry(1, 1, 90, 1), g = new InstancedBufferGeometry(), rng = createRng(12), a = new Float32Array(count * 4);
    g.setIndex(strip.index);
    g.setAttribute("position", strip.attributes.position);
    for (let i = 0; i < a.length; i++) a[i] = rng.next();
    g.setAttribute("seed", new InstancedBufferAttribute(a, 4));
    g.instanceCount = count;
    return g;
  }, [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: time, uC: { value: rgb(tint(phase).curl) } },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying float vA, vY;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      vec3 way(float s, vec4 r){
        float y = mix(.35, 3.3, r.x), z = mix(-3.2, 1.1, r.y), R = mix(.13, .3, r.z), k = clamp((s - .5) / .17, 0., 1.), t = k * 6.2832;
        return vec3((s - .5) * 6.2 + R * sin(t) - .4 * k, y + sin(s * 5. + r.w * 6.) * .16 + R * (1. - cos(t)), z);
      }
      void main(){
        float beat = mix(1.7, 2.9, seed.x), n = uTime / beat + seed.y * 7., trip = floor(n), u = fract(n);
        vec4 r = vec4(h1(trip * 3.7 + seed.x * 91.), h1(trip * 5.1 + seed.y * 57.), h1(trip * 1.9 + seed.z * 33.), seed.w);
        float s = position.x + .5; vec3 p = way(s, r), q = way(s + .004, r);
        vec2 along = normalize(q.xy - p.xy + vec2(1e-5, 0.));
        float head = u * 1.55, tail = head - .46, on = smoothstep(tail, tail + .3, s) * smoothstep(head, head - .03, s);
        p.xy += vec2(-along.y, along.x) * position.y * mix(.026, .055, r.z) * (.25 + .75 * on);
        vA = on * smoothstep(0., .06, s) * smoothstep(1., .9, s) * mix(.5, .95, seed.z); vY = position.y * 2.;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: "varying float vA, vY; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, vA * smoothstep(1., .3, abs(vY))); }",
  }), [phase, time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}

/** Leaves going past, end over end. `gust` sends more of them. */
export function Tumbling({ time, phase, count, gust }: { time: Time; phase: DayPart; count: number; gust: Gust }) {
  const g = useDrawn(() => cards(count, 44), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: time, uGust: gust, uC: { value: rgb(tint(phase).shade) } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uGust; varying vec2 vUv; varying float vA, vHue, vLit;
      mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
      mat3 rz(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
      void main(){
        float t = seed.x * 9. + uTime * mix(.2, .38, seed.y), u = fract(t), close = step(.93, seed.w);
        float bob = sin(uTime * (1.7 + seed.z) + seed.x * 40.);
        vec3 p = vec3((u - .5) * 9., .15 + 3.4 * seed.z * seed.z + bob * .28 + sin(u * 12.) * .22, 1.9 - fract(seed.w * 7.) * 5.);
        p = mix(p, vec3(p.x * .6, p.y * .7 + .5, 3.7), close);
        float a = uTime * mix(3., 7., seed.y) + seed.x * 30.;
        vec3 q = rz(a * .7) * rx(a) * vec3((uv.x - .5), (uv.y - .5) * .62, 0.) * mix(.1, .2, seed.y);
        vA = step(seed.x, .55 + uGust * .3) * smoothstep(0., .05, u) * smoothstep(1., .95, u) * mix(1., .55, close); vHue = seed.z; vUv = uv;
        vLit = .78 + .3 * abs(cos(a));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying float vA, vHue, vLit; uniform vec3 uC;
      void main(){
        vec2 p = (vUv - .5) * 2.; float wide = (1. - p.x * p.x) * (.82 - p.x * .16), d = wide - abs(p.y);
        if (d < .0 || vA < .01) discard;
        vec3 c = vHue < .35 ? vec3(.56, .79, .33) : vHue < .7 ? vec3(.97, .77, .3) : vec3(.93, .54, .28);
        c = mix(c * 1.25, c, smoothstep(.02, .12, abs(p.y)));
        gl_FragColor = vec4(c * vLit * mix(vec3(1.), uC, .7), vA * smoothstep(0., .12, d));
      }`,
  }), [phase, time, gust]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}

/* ---------------------------------------------------------------- the kite */
function paintKite() {
  const c = document.createElement("canvas"), g = (c.width = c.height = 256, c.getContext("2d")!);
  const diamond = () => { g.beginPath(); g.moveTo(128, 6); g.quadraticCurveTo(190, 62, 236, 96); g.quadraticCurveTo(182, 172, 128, 250); g.quadraticCurveTo(74, 172, 20, 96); g.quadraticCurveTo(66, 62, 128, 6); };
  diamond();
  g.save();
  g.clip();
  for (const [x, y, colour] of [[0, 0, "#ff8fb4"], [128, 0, "#ffd45c"], [0, 96, "#8fd0ff"], [128, 96, "#b79bff"]] as const) { g.fillStyle = colour; g.fillRect(x, y, 128, y ? 160 : 96); }
  g.restore();
  g.lineWidth = 9;
  g.strokeStyle = "#ffffff";
  diamond();
  g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(128, 8); g.lineTo(128, 248); g.moveTo(22, 96); g.lineTo(234, 96); g.stroke();
  g.fillStyle = "#3b2a44"; // it is having a lovely time
  for (const x of [96, 160]) { g.beginPath(); g.ellipse(x, 112, 8, 11, 0, 0, 7); g.fill(); }
  g.fillStyle = "#ff7d9c99";
  for (const x of [76, 180]) { g.beginPath(); g.ellipse(x, 130, 12, 7, 0, 0, 7); g.fill(); }
  g.strokeStyle = "#3b2a44";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.beginPath(); g.arc(128, 122, 15, 0.35, Math.PI - 0.35); g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
/** A soft ribbon through a run of points, always facing you. */
function ribbon(n: number) {
  const g = new BufferGeometry(), idx: number[] = [];
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 6), 3));
  for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(idx);
  return g;
}
const _d = new Vector3();
function lay(g: BufferGeometry, pts: Vector3[], wide: (u: number) => number) {
  const p = g.attributes.position as BufferAttribute;
  pts.forEach((q, i) => {
    _d.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
    const w = wide(i / (pts.length - 1)) / 2;
    p.setXYZ(i * 2, q.x - _d.y * w, q.y + _d.x * w, q.z);
    p.setXYZ(i * 2 + 1, q.x + _d.y * w, q.y - _d.x * w, q.z);
  });
  p.needsUpdate = true;
}
/** Where the string is held, where the kite would like to be, and how hard it is pulling (0 slack, 1 tight). */
export type KitePose = { grip: Vector3; to: Vector3; pull: number; shown: boolean };
const LINE = 26, TAIL = 22;
export function Kite({ pose, time, onPress }: { pose: MutableRefObject<KitePose>; time: Time; onPress?: () => void }) {
  const kite = useRef<Group>(null), string = useRef<Mesh>(null), tail = useRef<Mesh>(null), bows = useRef<Group>(null);
  const paint = useDrawn(paintKite, []), skin = useDrawn(() => new MeshBasicMaterial({ map: paint, alphaTest: 0.5, side: DoubleSide, toneMapped: false, fog: false }), [paint]);
  const lineShape = useDrawn(() => ribbon(LINE), []), tailShape = useDrawn(() => ribbon(TAIL), []);
  const line = useMemo(() => Array.from({ length: LINE }, () => new Vector3()), []), trail = useMemo(() => Array.from({ length: TAIL }, () => new Vector3()), []);
  const st = useRef({ v: new Vector3(), ready: false, lean: 0, grow: 0 }).current;
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), p = pose.current, k = kite.current!, t = time.value;
    st.grow += ((p.shown ? 1 : 0) - st.grow) * Math.min(1, d * 5);
    k.visible = string.current!.visible = tail.current!.visible = bows.current!.visible = st.grow > 0.03;
    if (!k.visible) return;
    if (!st.ready) { k.position.copy(p.to); st.ready = true; }
    _d.copy(p.to).sub(k.position);
    st.v.addScaledVector(_d, 16 * d).multiplyScalar(1 - 3 * d);
    k.position.addScaledVector(st.v, d);
    st.lean += (-0.38 - st.v.x * 0.35 + Math.sin(t * 2.3) * 0.1 - st.lean) * Math.min(1, d * 6);
    k.rotation.set(-0.25 + Math.sin(t * 3.1) * 0.08, 0.3 + Math.sin(t * 1.9) * 0.16, st.lean);
    k.scale.setScalar(0.62 * st.grow);
    const sag = (1 - p.pull) * 0.26 + 0.03;
    line.forEach((q, i) => { const u = i / (LINE - 1); q.lerpVectors(p.grip, k.position, u); q.y -= Math.sin(u * Math.PI) * sag; q.x += Math.sin(u * 9 - t * 9) * 0.012 * Math.sin(u * Math.PI); });
    lay(lineShape, line, () => 0.014);
    // Its tail streams off behind, in a wave that grows along it.
    const cx = Math.sin(st.lean) * 0.3, cy = -Math.cos(st.lean) * 0.3;
    trail.forEach((q, i) => { const u = i / (TAIL - 1); q.set(k.position.x + cx + u * 0.6, k.position.y + cy - u * 0.42 + Math.sin(u * 8.5 - t * 7.5) * 0.12 * u, k.position.z - 0.02); });
    lay(tailShape, trail, (u) => 0.03 * (1 - u * 0.4));
    bows.current!.children.forEach((b, i) => { const at = trail[Math.round(((i + 1) / 4) * (TAIL - 1))]; b.position.copy(at); b.rotation.z = Math.sin(t * 7.5 - i * 2) * 0.6 - 0.5; });
  });
  return (
    <>
      <group ref={kite} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
        <mesh material={skin} castShadow><planeGeometry args={[1, 1.15]} /></mesh>
      </group>
      <mesh ref={string} geometry={lineShape} frustumCulled={false} raycast={() => null} renderOrder={6}><meshBasicMaterial color="#ffffff" transparent opacity={0.92} side={DoubleSide} toneMapped={false} fog={false} /></mesh>
      <mesh ref={tail} geometry={tailShape} frustumCulled={false} raycast={() => null}><meshBasicMaterial color="#ff8fb4" side={DoubleSide} toneMapped={false} fog={false} /></mesh>
      <group ref={bows}>
        {["#ffd45c", "#8fd0ff", "#b79bff", "#ff8fb4"].map((c) => (
          <group key={c}>{[-1, 1].map((s) => <mesh key={s} position={[s * 0.045, 0, 0]} rotation-z={(s * Math.PI) / 2} raycast={() => null}><circleGeometry args={[0.055, 3]} /><meshBasicMaterial color={c} side={DoubleSide} toneMapped={false} fog={false} /></mesh>)}</group>
        ))}
      </group>
    </>
  );
}

export function Windy({ phase, time, gust, calm = false }: { phase: DayPart; time: Time; gust: Gust; calm?: boolean }) {
  const t = tint(phase), rush = useMemo(() => ({ value: 0 }), []);
  useFrame(({ clock }, dt) => { time.value = clock.elapsedTime; rush.value += Math.min(dt, 0.05) * (calm ? 0.7 : 2.6); }, -1);
  return (
    <>
      <Scud time={rush} high={t.high} low={t.low} />
      <Curls time={time} phase={phase} count={calm ? 3 : 9} />
      <Tumbling time={time} phase={phase} count={calm ? 10 : 46} gust={gust} />
    </>
  );
}
