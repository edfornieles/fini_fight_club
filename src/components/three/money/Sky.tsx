/** Two skies money can have: a heavy one on a bad day, always with some light getting through, and one full of fireworks on a very good night. */
import { AdditiveBlending, InstancedBufferAttribute, ShaderMaterial } from "three";
import { createRng } from "../../../game/rng";
import { cards, FLAT, NOISE, rgb, type Time, useDrawn } from "../weather/kit";

/** Great soft heaps of cloud, rolling past slowly, or not so slowly. `rush` is how fast. */
export function Brood({ time, high, low, light, rush }: { time: Time; high: string; low: string; /** What gets through the gaps. */ light: string; rush: number }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uHigh: { value: rgb(high) }, uLow: { value: rgb(low) }, uLight: { value: rgb(light) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uHigh, uLow, uLight; ${NOISE}
      float heap(float x, float k){ // round tops of different sizes, side by side
        float h = 0.; for (int i = 0; i < 3; i++) { float s = 1. / (1. + float(i) * 1.15), c = x * (.2 + float(i) * .27) + k * 7.3 + float(i) * 3.7, id = floor(c), f = fract(c) - .5; float r = .36 + .14 * hash(vec2(id, k)); h = max(h, sqrt(max(0., r * r - f * f)) * (3.9 * s) + .7 * hash(vec2(id + 4., k)) * smoothstep(.5, .3, abs(f))); }
        return h + (noise(vec2(x * 2.1, k)) - .5) * .32; }
      void main(){
        vec2 p = vec2((vUv.x - .5) * 136., vUv.y * 26.);
        float glow = exp(-pow((p.x - 2.5) / 6.5, 2.) - pow((p.y - 8.5) / 4.6, 2.));         // the sun is behind there somewhere
        vec3 c = mix(uHigh, uLight, .25 + glow * .75);
        for (int i = 0; i < 5; i++) {                                                        // far to near: piled up like a wall, the near ones lowest
          float k = float(i), x = p.x * (.72 + k * .1) + uTime * ${rush.toFixed(2)} * (.45 + k * .2) + k * 11.;
          float below = 13.4 - k * 2.75 + heap(x, k + 1.) * 1.25 - p.y, deep = clamp(below / 3.4, 0., 1.);
          float puff = heap(x * 1.9 + 5., k + 9.), dab = (noise(vec2(x * 1.7, p.y * 2.1 + k * 9.)) - .5) * .3 + (fbm(vec2(x * .9, p.y * .9)) - .45) * .5;
          vec3 crown = mix(mix(uLow, uLight, .38), uLight, glow * .7 + .12), belly = mix(uHigh, uLow, .12 + k * .07);
          vec3 body = mix(crown, belly, smoothstep(.0, .62, deep + dab));
          body = mix(body, crown, .3 * smoothstep(.0, .1, puff - 1.2 - abs(below - 1.7) * 1.3) * (1. - deep));
          c = mix(c, body, smoothstep(0., .09, below));
        }
        c = mix(c, mix(uLow, uLight, .4), smoothstep(5.5, 1.5, p.y) * .7);                   // haze where it meets the hills
        gl_FragColor = vec4(c, smoothstep(.08, .16, vUv.y));
      }`,
  }), [high, low, light, time, rush]);
  return <mesh position={[0, 12.6, -31]} material={m} raycast={() => null}><planeGeometry args={[136, 26]} /></mesh>;
}

const SHELLS = 5, EACH = 64, PAINTS = ["#ff7fae", "#ffd66b", "#7fd8ff", "#a8f0b4", "#cfa4ff", "#ffab6b"];
/** The old fireworks, grown up: rockets that climb with a tail, open into drooping streaks, and crackle as they go out. */
export function Fireworks({ time, from }: { time: Time; /** When the first may go up, by the same clock. */ from: { value: number } }) {
  const g = useDrawn(() => {
    const c = cards(SHELLS * EACH, 41), rng = createRng(63), a = new Float32Array(SHELLS * EACH * 4);
    for (let i = 0; i < SHELLS * EACH; i++) { const n = i % EACH, up = 1 - (2 * (n + 0.5)) / EACH, r = Math.sqrt(1 - up * up), t = n * 2.39996; a.set([Math.cos(t) * r * (0.93 + rng.next() * 0.14), up * (0.93 + rng.next() * 0.14), Math.sin(t) * r, Math.floor(i / EACH)], i * 4); }
    c.setAttribute("way", new InstancedBufferAttribute(a, 4));
    return c;
  }, []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uFrom: from, uPaint: { value: PAINTS.map(rgb) } },
    vertexShader: `attribute vec4 seed, way; uniform float uTime, uFrom; uniform vec3 uPaint[6]; varying vec2 vUv; varying vec4 vC;
      float h(float n){ return fract(sin(n * 78.233) * 43758.5453); }
      void main(){
        float k = way.w, every = 5.6 + k * .55, since = uTime - uFrom - k * .62, round_ = floor(since / every), t = since - round_ * every, id = k * 13. + round_ * 7.;
        vec3 top = vec3((h(id) - .5) * 7.4, 4.5 + h(id + 1.) * 2.3, -6. - h(id + 2.) * 2.);
        float climb = .95, lead = step(gl_InstanceID < 0 ? 0. : mod(float(gl_InstanceID), ${EACH}.), .5);
        vec3 p, d; float a, wide, len;
        if (t < climb) { float u = t / climb, e = 1. - (1. - u) * (1. - u); p = vec3(top.x + sin(u * 9. + id) * .06, mix(.9, top.y, e), top.z); d = vec3(0., 1., 0.); a = lead * (1. - u * .5); wide = .07; len = .75 * (1.1 - u); }
        else {
          float s = t - climb, big = 1.35 + h(id + 3.) * .8, drag = 1. - exp(-s * 2.5);
          p = top + way.xyz * big * drag - vec3(0., .42 * s * s, 0.); d = way.xyz * big * 2.5 * exp(-s * 2.5) - vec3(0., .84 * s, 0.);
          float life = 1.7 + seed.x * .8, u = s / life; a = pow(max(0., 1. - u), 1.3) * (u > .55 ? step(.35, h(floor(uTime * 18.) + seed.y * 91.)) * 1.3 : 1.);
          wide = .05 + .03 * seed.z; len = .09 + length(d) * .2;
        }
        a *= step(0., since);
        vec3 paint = uPaint[int(mod(id + floor(id / 6.), 6.))], other = uPaint[int(mod(id * 5. + 2., 6.))];
        vC = vec4(mix(paint, other, step(.6, seed.w)), a); vUv = uv;
        vec4 v = viewMatrix * vec4(p, 1.); vec2 along = normalize((viewMatrix * vec4(d, 0.)).xy + vec2(0., .0001));
        v.xy += (along * (uv.y - .85) * len + vec2(along.y, -along.x) * (uv.x - .5) * wide) ; gl_Position = a > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC;
      void main(){ float across = 1. - abs(vUv.x - .5) * 2., tail = pow(vUv.y, 1.6) * smoothstep(1., .92, vUv.y), core = pow(across, 3.) * tail;
        gl_FragColor = vec4(mix(vC.rgb, vec3(1.), core * .6), (pow(across, 1.4) * tail * .75 + core) * vC.a); }`,
  }), [time, from]);
  // The air where one has just gone off glows for a moment.
  const h = useDrawn(() => cards(SHELLS, 5), []);
  const flash = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uFrom: from, uPaint: { value: PAINTS.map(rgb) } },
    vertexShader: `uniform float uTime, uFrom; uniform vec3 uPaint[6]; varying vec2 vUv; varying vec4 vC; float h(float n){ return fract(sin(n * 78.233) * 43758.5453); }
      void main(){ float k = float(gl_InstanceID), every = 5.6 + k * .55, since = uTime - uFrom - k * .62, round_ = floor(since / every), t = since - round_ * every, id = k * 13. + round_ * 7., s = t - .95;
        vec3 top = vec3((h(id) - .5) * 7.4, 4.5 + h(id + 1.) * 2.3, -6. - h(id + 2.) * 2.); vUv = uv; vC = vec4(uPaint[int(mod(id + floor(id / 6.), 6.))], step(0., since) * step(0., s) * exp(-s * 2.6) * .55);
        vec4 v = viewMatrix * vec4(top, 1.); v.xy += (uv - .5) * 6.5; gl_Position = projectionMatrix * v; }`,
    fragmentShader: "varying vec2 vUv; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, pow(max(0., 1. - length(vUv - .5) * 2.), 2.4) * vC.a); }",
  }), [time, from]);
  return (
    <>
      <mesh geometry={h} material={flash} frustumCulled={false} raycast={() => null} renderOrder={1} />
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={1} />
    </>
  );
}
