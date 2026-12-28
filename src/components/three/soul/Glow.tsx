/** Light with a job to do: a trail of footprints, a breath you can follow, and taps on the glass. */
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { AdditiveBlending, CatmullRomCurve3, InstancedBufferAttribute, ShaderMaterial, Vector3 } from "three";
import { cards, FLAT, type Time, useDrawn } from "../weather/kit";

/** Where you went today, out of the trees, round in front, and up to its feet. The light runs along them, again and again. `much` is how gold they are. */
const PRINTS = 44, WAY = [[0.05, 0.5], [0.6, 1.05], [0.3, 1.75], [-0.65, 1.8], [-1.3, 1], [-1.3, -0.3], [-0.75, -1.7], [-1.05, -3.4], [-0.3, -5.4]];
export function Trail({ time, from, much }: { time: Time; /** When it starts to appear. */ from: Time; much: number }) {
  const g = useDrawn(() => {
    const c = cards(PRINTS, 41), at = new Float32Array(PRINTS * 4), way = new CatmullRomCurve3(WAY.map(([x, z]) => new Vector3(x, 0, z))), p = new Vector3(), on = new Vector3();
    for (let i = 0; i < PRINTS; i++) {
      const u = i / (PRINTS - 1), side = i % 2 ? 1 : -1;
      way.getPointAt(u, p); way.getTangentAt(u, on);
      const turn = Math.atan2(-on.x, on.z); // walking towards it
      at.set([p.x + on.z * side * 0.085, p.z - on.x * side * 0.085, turn + side * 0.12, 1 - u], i * 4);
    }
    c.setAttribute("at", new InstancedBufferAttribute(at, 4));
    return c;
  }, []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uFrom: from, uMuch: { value: much } },
    vertexShader: `attribute vec4 at; uniform float uTime, uFrom; varying vec2 vUv; varying float vA, vRun;
      void main(){
        float since = uTime - uFrom - at.w * 2.6; vA = smoothstep(0., .5, since); vRun = pow(max(0., 1. - abs(fract(uTime * .16 - at.w * .72) - .5) * 5.), 1.5);
        vec2 q = (uv - .5) * .35 * (1. + .35 * exp(-max(0., since) * 3.)); float s = sin(at.z), c = cos(at.z);
        vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x + q.x * c - q.y * s, .02, at.y - q.x * s - q.y * c, 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying float vA, vRun; uniform float uMuch;
      float blob(vec2 p, vec2 r){ return length(p / r) - 1.; }
      void main(){
        vec2 p = (vUv - .5) * 2.; float d = blob(p - vec2(0., -.28), vec2(.42, .36));
        d = min(d, blob(p - vec2(-.45, .16), vec2(.15, .2))); d = min(d, blob(p - vec2(-.17, .42), vec2(.15, .21))); d = min(d, blob(p - vec2(.17, .42), vec2(.15, .21))); d = min(d, blob(p - vec2(.45, .16), vec2(.15, .2)));
        float a = smoothstep(.12, -.1, d), halo = smoothstep(1.7, 0., length(p) * 1.7);
        vec3 c = mix(vec3(1., .66, .12), vec3(1., .95, .62), clamp(vRun * 1.1, 0., 1.)); c = mix(c, vec3(.86, .48, .08), smoothstep(-.22, .02, d) * .55 * a);
        gl_FragColor = vec4(c, vA * uMuch * max(a * (.86 + .14 * vRun), halo * (.1 + .5 * vRun)));
      }`,
  }), [time, from, much]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={1} />;
}

/** A breath made of light: a ring on the grass and a soft bubble round it, as big as its breath is. Set `full` from 0 (empty) to 1, and `on` to show it. */
export function Breath({ time, full, on }: { time: Time; full: Time; on: Time }) {
  const uniforms = useMemo(() => ({ uTime: time, uFull: full, uOn: on }), [time, full, on]);
  const ring = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uFull, uOn;
      void main(){
        vec2 p = (vUv - .5) * 4.4; float r = length(p), at = mix(.52, 1.62, uFull), a = atan(p.y, p.x);
        float line = exp(-pow((r - at) / .045, 2.)) * .95 + exp(-pow((r - at) / .22, 2.)) * .42, inside = smoothstep(at, at - .9, r) * .0 + smoothstep(at + .02, 0., r) * .16;
        float bead = exp(-pow((r - at) / .07, 2.)) * pow(.5 + .5 * sin(a * 14. + uTime * .7), 14.);
        vec3 c = mix(vec3(.46, .84, 1.), vec3(1., .78, .93), uFull); gl_FragColor = vec4(c * (line + inside + bead) * uOn * .72, 1.);
      }`,
  }), [uniforms]);
  const bubble = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uFull, uOn;
      void main(){
        vec2 p = (vUv - .5) * 4.6; float r = length(p), at = mix(.72, 1.42, uFull);
        float rim = exp(-pow((r - at) / .1, 2.)) * .3, body = smoothstep(at, at * .2, r) * .14 + exp(-max(0., r - at) * 3.2) * .1 * step(at, r);
        float shine = exp(-dot(p - at * vec2(-.56, .62), p - at * vec2(-.56, .62)) / .03) * .35;
        vec3 c = mix(vec3(.45, .80, 1.), vec3(1., .74, .92), clamp(uFull * .8 + p.y * .12, 0., 1.)); gl_FragColor = vec4(c * (rim + body + shine) * uOn, 1.);
      }`,
  }), [uniforms]);
  const g = useDrawn(() => cards(34, 77), []);
  const motes = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms,
    vertexShader: `attribute vec4 seed; uniform float uTime, uFull; varying vec2 vUv; varying float vA;
      void main(){
        float a = seed.x * 6.283 + uTime * (.05 + seed.w * .08), r = (.55 + seed.y * .55) * mix(.75, 1.75, uFull);
        vec4 v = viewMatrix * vec4(cos(a) * r, .25 + seed.z * 1.5 + uFull * .35 * seed.w, sin(a) * r * .7, 1.); v.xy += (uv - .5) * (.05 + .07 * seed.w);
        vA = .35 + .65 * pow(.5 + .5 * sin(uTime * (1. + seed.w) + seed.x * 40.), 2.); vUv = uv; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: "varying vec2 vUv; varying float vA; uniform float uFull, uOn; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(mix(vec3(.6, .9, 1.), vec3(1., .86, .96), uFull) * (smoothstep(.45, .1, d) + .4 * pow(max(0., 1. - d), 2.)) * vA * uOn, 1.); }",
  }), [uniforms]);
  return (
    <>
      <mesh position-y={0.022} rotation-x={-Math.PI / 2} material={ring} raycast={() => null} renderOrder={2}><planeGeometry args={[4.4, 4.4]} /></mesh>
      <mesh position={[0, 0.82, -0.55]} material={bubble} raycast={() => null} renderOrder={2}><planeGeometry args={[4.6, 4.6]} /></mesh>
      <mesh geometry={g} material={motes} frustumCulled={false} raycast={() => null} renderOrder={5} />
    </>
  );
}

/** Knocks on the inside of your screen: rings run out from where it tapped. `hard` is 0 to 1. */
export type TapApi = (at: Vector3, hard?: number) => void;
const KEEP = 5;
export const Taps = forwardRef<TapApi, { time: Time; /** How far the rings go: 1 is a knock, less is a heartbeat. */ wide?: number }>(function Taps({ time, wide = 1 }, api) {
  const taps = useMemo(() => Array.from({ length: KEEP }, () => new Vector3(0, 0, -99)), []), next = useRef(0);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms: { uTime: time, uTaps: { value: taps }, uWide: { value: wide } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uWide; uniform vec3 uTaps[${KEEP}];
      void main(){
        vec2 p = vec2((vUv.x - .5) * 6., vUv.y * 6.); float a = 0.;
        for (int i = 0; i < ${KEEP}; i++) {
          float t = uTime - uTaps[i].z; if (t < 0. || t > 1.5) continue;
          float r = length(p - uTaps[i].xy), gone = pow(1. - t / 1.5, 1.6);
          for (int k = 0; k < 3; k++) { float at = .05 + t * uWide * (.95 - float(k) * .27) - float(k) * .03; if (at > 0.) a += exp(-pow((r - at) / (.012 + t * .02), 2.)) * gone * (.9 - float(k) * .22); }
          a += smoothstep(.13, 0., r) * exp(-t * 7.) * .8;
        }
        gl_FragColor = vec4(1., 1., 1., clamp(a, 0., .85) * mix(.6, 1., uWide));
      }`,
  }), [time, taps, wide]);
  useImperativeHandle(api, () => (at) => { taps[next.current++ % KEEP].set(at.x, at.y, time.value); }, [taps, time]);
  // Drawn on the glass, which is just in front of its paw. Its own middle is at the foot of the picture.
  return <mesh position={[0, 3, 1.75]} material={m} frustumCulled={false} raycast={() => null} renderOrder={12}><planeGeometry args={[6, 6]} /></mesh>;
});
