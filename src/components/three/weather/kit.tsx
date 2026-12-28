/** What every weather is made with. Colours in these shaders are written as they should look on screen. */
import { createContext, useContext, forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, Color, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { createRng } from "../../../game/rng";

export type Time = { value: number };

export const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;

/** A colour as it should look on screen, for these shaders. */
export const rgb = (c: string) => { const o = { r: 0, g: 0, b: 0 }; new Color(c).getRGB(o, SRGBColorSpace); return new Vector3(o.r, o.g, o.b); };
const seeds = (n: number, seed: number) => {
  const rng = createRng(seed), a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = rng.next();
  return new InstancedBufferAttribute(a, 4);
};
/** Many copies of one flat card. */
export function cards(n: number, seed: number) {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("seed", seeds(n, seed));
  g.instanceCount = n;
  return g;
}
/** Something the graphics chip holds on to: let go of when it is no longer needed. */
export function useDrawn<T extends { dispose(): void }>(make: () => T, on: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const it = useMemo(make, on);
  useEffect(() => () => it.dispose(), [it]);
  return it;
}
/** The vertex shader of a plain flat picture. */
export const FLAT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** True in a place painted as a picture. It has its own skyline, so the night brings no hills, and clouds are softer, to match its brush. */
export const Skyline = createContext(false);

/** A sky full of cloud, over the painted one. */
export function Overcast({ time, high, low }: { time: Time; high: string; low: string }) {
  const soft = useContext(Skyline);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uSoft: { value: soft ? 1 : 0 }, uTime: time, uHigh: { value: rgb(high) }, uLow: { value: rgb(low) } },
    vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uSoft; uniform vec3 uHigh, uLow; ${NOISE}
      void main(){
        // Heaps of cloud in rows, the near ones bigger and higher. Each is lit along its crown and dark in the belly.
        float up = smoothstep(.1, .42, vUv.y);
        vec3 c = mix(uLow, uHigh, up * .8);
        for (int i = 0; i < 5; i++) {
          float k = float(i), size = 124. - k * 17., base = .085 + k * .048;
          float x = vUv.x * size + uTime * (.012 + k * .007) * 2. + k * 17.3;
          float heap = fbm(vec2(x * .55, k * 5.)) * .105 + abs(sin(x * 1.9 + noise(vec2(x, k)) * 3.)) * .015 + noise(vec2(x * 3.3, k)) * .01;
          if (uSoft > .5) heap = fbm(vec2(x * .34, k * 5.)) * .15 + pow(abs(sin(x * .8 + noise(vec2(x * .5, k)) * 2.)), .6) * .022;
          float above = base + heap - vUv.y;                            // how far below its crown this point is
          float body = smoothstep(0., mix(.0025, .03, uSoft), above);
          float depth = clamp(above / .085, 0., 1.);
          vec3 crown = mix(uLow, vec3(1.), .4 - k * .06), belly = mix(uHigh, uLow, .3 - k * .075);
          float dab = (noise(vec2(x * 2.6, vUv.y * 130.)) - .5) * .16;
          c = mix(c, mix(crown, belly, smoothstep(0., .8, depth + dab)), body * (.92 - depth * .12));
        }
        gl_FragColor = vec4(c, smoothstep(.0, .2, vUv.y));
      }`,
  }), [high, low, time, soft]);
  return <mesh position={[0, 12.6, -31]} material={m} raycast={() => null}><planeGeometry args={[136, 26]} /></mesh>;
}

/** Low mist between the trees. */
export function Mist({ time, colour, thick = 0.62 }: { time: Time; colour: string; thick?: number }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(colour) } },
    vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uC; ${NOISE}
      void main(){
        float n = fbm(vec2(vUv.x * 9. + uTime * .05, vUv.y * 2.4 - uTime * .02));
        float a = smoothstep(0., .28, vUv.y) * (1. - smoothstep(.3, 1., vUv.y)) * (.25 + n * .95);
        gl_FragColor = vec4(uC, a * ${thick.toFixed(2)});
      }`,
  }), [colour, time, thick]);
  return (
    <>
      <mesh position={[0, 1.7, -10.6]} material={m} raycast={() => null}><planeGeometry args={[46, 4.6]} /></mesh>
      <mesh position={[5, 0.95, -4.3]} material={m} raycast={() => null}><planeGeometry args={[40, 2.3]} /></mesh>
    </>
  );
}

/** Soft little clouds: thrown snow, breath on a cold day. `power` is how fast they leave, `up` how much of that is upwards. */
export type PuffApi = (at: Vector3, how: { count: number; size: number; power: number; up: number; life: number; fall: number; spread: number; forward?: number }) => void;
const MANY = 220;
export const Puffs = forwardRef<PuffApi, { colour: string; opacity?: number }>(function Puffs({ colour, opacity = 0.9 }, api) {
  const g = useDrawn(() => {
    const c = cards(MANY, 3);
    c.setAttribute("at", new InstancedBufferAttribute(new Float32Array(MANY * 4), 4)); // x, y, z, size
    c.setAttribute("fade", new InstancedBufferAttribute(new Float32Array(MANY), 1));
    return c;
  }, []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uC: { value: rgb(colour) } },
    vertexShader: "attribute vec4 at; attribute float fade; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = fade; vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xy += (uv - .5) * at.w; gl_Position = fade > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.); }",
    fragmentShader: `varying vec2 vUv; varying float vA; uniform vec3 uC; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(uC, smoothstep(1., .25, d) * vA * ${opacity.toFixed(2)}); }`,
  }), [colour, opacity]);
  const bits = useMemo(() => Array.from({ length: MANY }, () => ({ p: new Vector3(), v: new Vector3(), age: 9, life: 1, size: 0, fall: 0 })), []);
  const rng = useMemo(() => createRng(515), []), turn = useRef(0);
  useImperativeHandle(api, () => (at, how) => {
    for (let i = 0; i < how.count; i++) {
      const b = bits[turn.current++ % MANY], a = rng.next() * 6.283, r = Math.sqrt(rng.next());
      b.p.set(at.x + Math.cos(a) * r * how.spread, at.y + (rng.next() - 0.5) * how.spread, at.z + Math.sin(a) * r * how.spread * 0.6);
      b.v.set(Math.cos(a) * r * (1 - how.up * 0.55), how.up * (0.55 + rng.next() * 0.6), Math.sin(a) * r * (1 - how.up * 0.55) * 0.7 + (how.forward ?? 0)).multiplyScalar(how.power);
      b.age = 0;
      b.life = how.life * (0.65 + rng.next() * 0.6);
      b.size = how.size * (0.35 + rng.next() ** 2 * 1.1);
      b.fall = how.fall;
    }
  }, [bits, rng]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), at = g.attributes.at as InstancedBufferAttribute, fade = g.attributes.fade as InstancedBufferAttribute;
    bits.forEach((b, i) => {
      if (b.age >= b.life) { fade.setX(i, 0); return; }
      b.age += d;
      b.v.y -= b.fall * d;
      if (b.v.y < 0) b.v.y *= 1 - 3.2 * d; // it is light: it floats back down
      b.v.x *= 1 - 1.5 * d;
      b.v.z *= 1 - 1.5 * d;
      b.p.addScaledVector(b.v, d);
      if (b.p.y < 0.02) { b.p.y = 0.02; b.v.set(0, 0, 0); }
      const u = b.age / b.life;
      at.setXYZW(i, b.p.x, b.p.y, b.p.z, b.size * (1 + u * 0.7));
      fade.setX(i, Math.max(0.001, Math.min(1, u * 8) * (1 - u) ** 0.7));
    });
    at.needsUpdate = fade.needsUpdate = true;
  });
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={6} />;
});
