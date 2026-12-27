/** The small things that move in a landscape: light on water, chimney smoke, birds a long way off. */
import { useMemo } from "react";
import { Color, InstancedBufferAttribute, ShaderMaterial, Vector3 } from "three";
import { cards, FLAT, NOISE, type Time, useDrawn } from "../weather/kit";
import type { Scene } from "./common";
import { type Light, rgb } from "./light";

/** A colour for these shaders, already dimmed by the weather. */
const dim = (c: string, shade: string) => { const a = rgb(c), b = rgb("#" + new Color(shade).getHexString()); return new Vector3(a[0] * b[0], a[1] * b[1], a[2] * b[2]); };

export function Life({ scene, l, shade, time, calm }: { scene: Scene; l: Light; shade: string; time: Time; calm: boolean }) {
  return (
    <>
      {scene.glints && <Glints at={scene.glints} l={l} shade={shade} time={time} />}
      {scene.smoke?.map((p, i) => <Smoke key={i} at={p} l={l} shade={shade} time={time} seed={i + 1} />)}
      {scene.birds && !l.starry && <Birds at={scene.birds} l={l} shade={shade} time={time} count={calm ? 5 : 8} />}
    </>
  );
}

function Glints({ at, l, shade, time }: { at: NonNullable<Scene["glints"]>; l: Light; shade: string; time: Time }) {
  const w = at.x1 - at.x0, h = at.y1 - at.y0;
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: dim(l.mix.cloud[2], shade) }, uSize: { value: new Vector3(w, h, 0) }, uSun: { value: l.from } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uSun; uniform vec3 uC, uSize; ${NOISE}
      void main(){
        // Little flat sparks, packed closer towards the horizon.
        float d = 1. - vUv.y, a = 0.;
        for (int i = 0; i < 2; i++) {
          float row = pow(d, .5) * (26. + float(i) * 15.), r = floor(row);
          float x = vUv.x * uSize.x * mix(3.6, 1.3, d) + r * 7.31 + uTime * .06, c = floor(x), n = hash(vec2(c, r + float(i) * 50.));
          float wink = pow(.5 + .5 * sin(uTime * (.8 + n * 1.6) + n * 60.), 9.);
          vec2 q = vec2(fract(x) - .5, fract(row) - .5);
          a += step(.62, n) * wink * smoothstep(.42, .05, abs(q.x)) * smoothstep(.2, .02, abs(q.y));
        }
        float edge = smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x) * smoothstep(0., .1, d);
        gl_FragColor = vec4(uC, clamp(a, 0., 1.) * edge * .85);
      }`,
  }), [at, l, shade, time]);
  return <mesh position={[(at.x0 + at.x1) / 2, (at.y0 + at.y1) / 2, at.z]} material={m} raycast={() => null}><planeGeometry args={[w, h]} /></mesh>;
}

function Smoke({ at, l, shade, time, seed }: { at: [number, number, number]; l: Light; shade: string; time: Time; seed: number }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: dim(l.mix.cloud[2], shade) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uC; ${NOISE}
      void main(){
        float y = vUv.y, t = uTime * .22 + ${seed.toFixed(1)}, drift = (noise(vec2(y * 2.2 - t, ${seed.toFixed(1)})) - .5) * .5 * y + y * y * .22;
        float x = vUv.x - .4 - drift, wide = .035 + y * .15;
        float puff = fbm(vec2(x * 7. + ${seed.toFixed(1)}, y * 6. - t * 3.));
        gl_FragColor = vec4(uC, smoothstep(wide, wide * .2, abs(x)) * smoothstep(.22, .62, puff) * smoothstep(1., .25, y) * smoothstep(0., .04, y) * .7);
      }`,
  }), [l, shade, time, seed]);
  return <mesh position={[at[0] + 0.24, at[1] + 1.5, at[2] + 0.05]} material={m} raycast={() => null}><planeGeometry args={[2.4, 3]} /></mesh>;
}

function Birds({ at, l, shade, time, count }: { at: NonNullable<Scene["birds"]>; l: Light; shade: string; time: Time; count: number }) {
  const g = useDrawn(() => {
    const c = cards(count, 71), where = new Float32Array(count * 2); // strung out in a loose arrow
    for (let i = 0; i < count; i++) { const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); where[i * 2] = -Math.abs(k) * 0.62; where[i * 2 + 1] = k * 0.3; }
    c.setAttribute("where", new InstancedBufferAttribute(where, 2));
    return c;
  }, [count]);
  const colour = useMemo(() => dim(l.of("#ffffff", 0.55, 0.15), shade), [l, shade]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: colour } },
    vertexShader: `attribute vec4 seed; attribute vec2 where; uniform float uTime; varying vec2 vUv; varying float vFlap;
      void main(){
        float x = mod(uTime * .55 + 9., 44.) - 22.;
        vec3 p = vec3(x + where.x + sin(uTime * .4 + seed.x * 6.) * .2, ${at.y.toFixed(1)} + where.y + sin(uTime * .3 + seed.y * 6.) * .25 + sin(x * .2) * .5, ${at.z.toFixed(1)});
        float glide = smoothstep(-.2, .5, sin(uTime * .5 + seed.z * 6.));
        vFlap = sin(uTime * 7. + seed.w * 6.) * glide; vUv = uv;
        vec4 v = viewMatrix * vec4(p, 1.); v.xy += (uv - .5) * vec2(.8, .5); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec2 vUv; varying float vFlap; uniform vec3 uC;
      void main(){
        vec2 p = (vUv - .5) * 2.; float x = abs(p.x), arch = (sin(min(x, 1.) * 2.4) * .5 + .02) * (.45 + vFlap * .75) - x * x * .28;
        float a = smoothstep(.1, .045, abs(p.y - arch) / mix(1.15, .35, x)) * step(x, .96);
        if (a < .02) discard; gl_FragColor = vec4(uC, a);
      }`,
  }), [colour, time, at]);
  // The shader places them; the position here only tells three.js what they fly behind.
  return <mesh position={[0, at.y, at.z]} geometry={g} material={m} frustumCulled={false} raycast={() => null} />;
}
