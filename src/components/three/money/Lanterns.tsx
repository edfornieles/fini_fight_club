/** The last month of prices, hung between the trees: a string of paper lanterns that rises and falls the way the price did.
 *  The old arena had two price lines drifting in the sky behind the fight. This is that idea, made into something you could touch. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, InstancedBufferAttribute, type Mesh, ShaderMaterial } from "three";
import { type DayPart, isDark } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { cards, rgb, type Time, useDrawn } from "../weather/kit";
import type { Money } from "./moods";

const FROM = -2.75, TO = 2.75, FINE = 5;
export function Lanterns({ month, money, phase, time, gust, lit }: { month: number[]; money: Money; phase: DayPart; time: Time; gust: Gust; lit: string }) {
  const n = month.length, dark = isDark(phase) || phase === "dusk", down = money === "down" || money === "bigdown";
  const high = useMemo(() => {
    const lo = Math.min(...month), hi = Math.max(...month), span = Math.max(hi - lo, Math.abs(hi) * 0.03, 1e-9), mid = (hi + lo) / 2;
    return month.map((v) => 3.12 + ((v - mid) / span) * 0.95);
  }, [month]);
  const string = useDrawn(() => {
    const g = new BufferGeometry(), many = (n - 1) * FINE + 1, idx: number[] = [];
    g.setAttribute("position", new BufferAttribute(new Float32Array(many * 6), 3));
    for (let i = 0; i < many - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    return g;
  }, [n]);
  const g = useDrawn(() => { const c = cards(n, 19); c.setAttribute("at", new InstancedBufferAttribute(new Float32Array(n * 4), 4)); return c; }, [n]);
  const thread = useDrawn(() => new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uC: { value: rgb(dark ? "#4a4f86" : "#7a6a58") } }, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, .85); }" }), [dark]);
  /** `at.w` is how brightly it is lit; the last one is today's. */
  const paper = (halo: boolean) => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: halo ? AdditiveBlending : 1, uniforms: { uTime: time, uLast: { value: n - 1 }, uLit: { value: rgb(lit) } },
    vertexShader: `attribute vec4 seed, at; uniform float uTime, uLast; varying vec2 vUv; varying float vOn, vHue;
      void main(){
        float last = step(uLast - .5, float(gl_InstanceID)), size = ${halo ? "mix(.62, 1.25, last)" : "mix(.15, .27, last)"};
        float swing = sin(uTime * 1.7 + float(gl_InstanceID) * .8) * .12, c = cos(swing), s = sin(swing);
        vec2 q = vec2(uv.x - .5, ${halo ? "uv.y - .5" : "uv.y - 1."}) * vec2(1., ${halo ? "1." : "1.2"}) * size; q = mat2(c, s, -s, c) * q;
        vUv = uv; vOn = at.w; vHue = mix(fract(float(gl_InstanceID) * .37), 2., last); vec4 v = viewMatrix * vec4(at.xyz - vec3(0., ${halo ? "mix(.1, .17, last)" : "0."}, 0.), 1.); v.xy += q; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: halo
      ? "varying vec2 vUv; varying float vOn, vHue; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(1., .72, .36, pow(max(0., 1. - d), 2.2) * .34 * vOn); }"
      : `varying vec2 vUv; varying float vOn, vHue; uniform vec3 uLit;
        void main(){
          vec2 p = (vUv - vec2(.5, .43)) * 2.; float body = smoothstep(1., .93, length(p * vec2(1.06, 1.14))), cap = step(abs(p.x), .3) * step(.76, p.y) * step(p.y, 1.0), hook = step(abs(p.x), .035) * step(1.0, p.y);
          vec3 c = vHue > 1.5 ? vec3(1., .82, .35) : vHue < .33 ? vec3(1., .6, .66) : vHue < .66 ? vec3(1., .88, .62) : vec3(.72, .66, 1.);
          c *= .9 + .1 * cos(asin(clamp(p.x / max(.05, sqrt(max(0., 1. - p.y * p.y))), -1., 1.)) * 9.);           // folded paper
          c = mix(c * uLit, mix(c * 1.05, vec3(1., .95, .74), .85 * smoothstep(.85, .0, length(p + vec2(0., .2)))), vOn);
          c = mix(c, vec3(.36, .27, .36) * uLit, max(cap, hook));
          float a = max(body, max(cap, hook)); if (a < .02) discard; gl_FragColor = vec4(c, a);
        }`,
  });
  const skin = useDrawn(() => paper(false), [time, lit, n]), halo = useDrawn(() => paper(true), [time, lit, n]);
  const st = useRef({ age: 0, on: 0 }).current, line = useRef<Mesh>(null);
  useFrame((_, dt) => {
    st.age += Math.min(dt, 0.05);
    const t = time.value, at = g.attributes.at as InstancedBufferAttribute, p = string.attributes.position as BufferAttribute, blow = gust.value;
    const place = (u: number) => { // u counts lanterns
      const i = Math.min(n - 2, Math.floor(u)), f = u - i, s = f * f * (3 - 2 * f), a = u / (n - 1), drop = Math.max(0, 1 - Math.max(0, st.age * 1.5 - a * 1.1)) ** 2;
      return [FROM + a * (TO - FROM) + blow * Math.sin(a * Math.PI) * 0.12, high[i] + (high[i + 1] - high[i]) * s - Math.sin(f * Math.PI) * 0.035 + Math.sin(t * (1.1 + blow * 3) + u * 0.45) * (0.018 + blow * 0.07) + drop * 2.2, -1.9 - Math.sin(a * Math.PI) * 0.5 + Math.sin(t * 1.4 + u * 0.3) * blow * 0.12] as const;
    };
    for (let i = 0; i < n; i++) {
      const [x, y, z] = place(i), last = i === n - 1, flick = blow > 0.5 ? 0.55 + 0.45 * Math.sin(t * 9 + i * 5) * Math.sin(t * 5.3 + i) : 1;
      // By day only today's is lit. On a very bad day the wind has most of them out, but never the last one.
      at.setXYZW(i, x, y, z, (last ? 0.85 + 0.15 * Math.sin(t * 2.2) : dark ? (money === "bigdown" && i % 3 ? 0.08 : down ? 0.6 : 0.9) * flick : money === "bigup" ? 0.5 : 0.06) * Math.min(1, Math.max(0, st.age * 1.2 - 1 - i * 0.03)));
    }
    at.needsUpdate = true;
    for (let j = 0; j <= (n - 1) * FINE; j++) { const [x, y, z] = place(Math.min(n - 1.0001, j / FINE)); p.setXYZ(j * 2, x, y + 0.007, z - 0.01); p.setXYZ(j * 2 + 1, x, y - 0.007, z - 0.01); }
    p.needsUpdate = true;
  });
  if (n < 3) return null;
  return (
    <>
      <mesh ref={line} geometry={string} material={thread} frustumCulled={false} raycast={() => null} renderOrder={2} />
      <mesh geometry={g} material={skin} frustumCulled={false} raycast={() => null} renderOrder={3} />
      <mesh geometry={g} material={halo} frustumCulled={false} raycast={() => null} renderOrder={4} />
    </>
  );
}
