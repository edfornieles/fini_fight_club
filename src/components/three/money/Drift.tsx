/** Things that come down slowly and lie where they fall: gold leaves on a very good day, petals on a poor one, seeds when nothing is happening.
 *  They turn the way the old money rain did, on two axes at once, so they flutter like paper. */
import { InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, DoubleSide, ShaderMaterial } from "three";
import type { Gust } from "../PaintedMeadow";
import { createRng } from "../../../game/rng";
import { rgb, type Time, useDrawn } from "../weather/kit";

export type Drifting = "gold" | "petals" | "seeds" | "torn" | "tape";
const LOOK: Record<Drifting, { count: number; size: [number, number]; long: number; fall: [number, number]; colours: [string, string, string]; shine: number; shape: number; thick: number }> = {
  gold: { count: 64, size: [0.08, 0.17], long: 0.6, fall: [5.5, 9], colours: ["#ffd34d", "#ffe9a0", "#ffae2e"], shine: 1, shape: 0, thick: 1 },
  petals: { count: 26, size: [0.07, 0.12], long: 0.72, fall: [9, 14], colours: ["#ffb3c7", "#ffd9a0", "#cbb7ff"], shine: 0.15, shape: 1, thick: 1 },
  seeds: { count: 16, size: [0.07, 0.11], long: 1, fall: [16, 24], colours: ["#ffffff", "#fff7e0", "#f0f6ff"], shine: 0, shape: 2, thick: 0.85 },
  /** Paper thrown from a terrace. */
  tape: { count: 70, size: [0.06, 0.12], long: 0.5, fall: [6, 10], colours: ["#e5395c", "#ffffff", "#fff3cf"], shine: 0.35, shape: 3, thick: 1 },
  torn: { count: 60, size: [0.07, 0.15], long: 0.6, fall: [2.6, 4.4], colours: ["#ff9ab5", "#8fbf5c", "#e8b765"], shine: 0.1, shape: 0, thick: 1 },
};

export function Drift({ what, time, gust, lit, calm = false, colours }: { what: Drifting; time: Time; gust: Gust; lit: string; calm?: boolean; /** Instead of its own. */ colours?: [string, string, string] }) {
  const k = LOOK[what], paint = colours ?? k.colours, count = calm ? Math.ceil(k.count / 3) : k.count;
  const g = useDrawn(() => {
    const flat = new PlaneGeometry(1, 1, 4, 1), g = new InstancedBufferGeometry(), rng = createRng(77 + k.count), a = new Float32Array(count * 4);
    g.setIndex(flat.index);
    g.setAttribute("position", flat.attributes.position);
    for (let i = 0; i < a.length; i++) a[i] = rng.next();
    g.setAttribute("seed", new InstancedBufferAttribute(a, 4));
    g.instanceCount = count;
    return g;
  }, [count, k]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uTime: time, uGust: gust, uA: { value: rgb(paint[0]) }, uB: { value: rgb(paint[1]) }, uC: { value: rgb(paint[2]) }, uLit: { value: rgb(lit) } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uGust; varying vec2 vP; varying float vA, vHue, vShine;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
      mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
      void main(){
        float long_ = mix(${k.fall[0].toFixed(1)}, ${k.fall[1].toFixed(1)}, seed.y), n = uTime / long_ + seed.x + .35 * seed.z, trip = floor(n), u = fract(n);
        float down = min(1., u / .68), rest = step(.68, u), side = h1(trip * 3.1 + seed.x * 71.), deep = h1(trip * 5.3 + seed.w * 37.);
        float t = down * long_ * .68, sway = sin(t * 1.6 + seed.z * 20.);
        vec3 p = vec3((side - .5) * 4.6, 3.7 * (1. - down) + .02, mix(-2.4, 1.7, deep));
        p.x += sway * .24 * (1. - rest) + uGust * down * 5. - uGust * 2.; p.y += cos(t * 3.2 + seed.z * 20.) * .07 * (1. - down);
        float still = smoothstep(.62, .69, u), big = mix(${k.size[0].toFixed(3)}, ${k.size[1].toFixed(3)}, seed.w);
        vec3 q = vec3(position.x, position.y * ${k.long.toFixed(2)}, .35 * position.x * position.x) * big;
        // In the air it turns both ways at once. On the ground it lies down flat, whichever way it happened to land.
        vec3 fly = ry(t * mix(1., 2.6, seed.z) + seed.x * 9.) * rx(t * mix(1.5, 3.6, seed.w)) * q, lie = ry(seed.x * 9.) * rx(1.45) * q;
        vP = position.xy * 2.; vHue = seed.z * 3.; vShine = pow(abs(cos(t * mix(1.5, 3.6, seed.w) + .6)), 7.) * (1. - still);
        vA = smoothstep(0., .05, u) * smoothstep(1., .9, u);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + mix(fly, lie, still), 1.);
      }`,
    fragmentShader: `varying vec2 vP; varying float vA, vHue, vShine; uniform vec3 uA, uB, uC, uLit;
      void main(){
        float d;
        if (${k.shape} == 2) { // a dandelion seed: a tuft of light on a thread
          float r = length(vP - vec2(0., .35)), a = atan(vP.y - .35, vP.x); d = smoothstep(.62, .2, r) * (.35 + .65 * pow(abs(cos(a * 5.)), 6.)) + smoothstep(.05, .02, abs(vP.x)) * step(vP.y, .35) * step(-.9, vP.y);
          if (d < .02) discard;
        } else {
          float wide = ${k.shape} == 3 ? 1. : ${k.shape} == 0 ? (1. - vP.x * vP.x) * (.9 - vP.x * .18) : sqrt(max(0., 1. - vP.x * vP.x)) * (.72 + .28 * vP.x) - .22 * smoothstep(.75, 1., vP.x);
          d = smoothstep(0., .1, wide - abs(vP.y)); if (d < .02) discard;
        }
        vec3 c = vHue < 1. ? uA : vHue < 2. ? uB : uC;
        c *= 1. - .14 * smoothstep(.07, .0, abs(vP.y)) * float(${k.shape} == 0);
        c = c * mix(uLit, vec3(1.), ${(k.shine * 0.5).toFixed(2)}) + vec3(1., .95, .7) * vShine * ${(k.shine * 0.6).toFixed(2)};
        gl_FragColor = vec4(c, d * vA * ${k.thick.toFixed(2)});
      }`,
  }), [time, gust, lit, k, paint.join()]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}
