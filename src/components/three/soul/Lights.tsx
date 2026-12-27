/** The northern lights, and a moon small enough to hold. Colours are written as they should look on screen. */
import { useMemo } from "react";
import { AdditiveBlending, ShaderMaterial } from "three";
import { FLAT, NOISE, type Time, useDrawn } from "../weather/kit";
import { moonlit, sunOnMoon } from "../weather/Starry";

/** Curtains of light, hanging in folds and blowing about. `much` is 0 for a dark sky and 1 for a night to remember. */
export function Aurora({ time, much }: { time: Time; much: number }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uMuch: { value: much } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uMuch; ${NOISE}
      void main(){
        vec2 p = vec2((vUv.x - .5) * 34., vUv.y * 21.); float t = uTime * (.1 + .16 * uMuch); vec3 sum = vec3(0.);
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          // Its hem: long slow bends, with smaller ones running along them.
          float hem = 5.6 + k * 2.5 + sin(p.x * .21 + t * 1.1 + k * 2.1) * 1.9 + sin(p.x * .52 - t * 1.7 + k) * .75 + (noise(vec2(p.x * .8 + t * 2.2, k * 9.)) - .5) * 1.1;
          float up = p.y - hem, tall = 4.2 + 3.2 * noise(vec2(p.x * .3 + k * 7., t * .8)) * (.6 + uMuch);
          // Threads of light, closer together where the cloth turns away.
          float turn = cos(p.x * .21 + t * 1.1 + k * 2.1), threads = noise(vec2(p.x * (3.4 + 2. * abs(turn)) + t * 5. + k * 31., t * .7)) * .6 + noise(vec2(p.x * 9. - t * 7., k + t)) * .4;
          float shine = smoothstep(-.12, .42, up) * exp(-max(0., up) / tall * 2.4) * (.3 + 1.05 * threads * threads + .35 * abs(turn));
          float comes = smoothstep(.28, .7, noise(vec2(p.x * .16 - t * .9 + k * 13., t * .35 + k)) + uMuch * .3);
          float h = clamp(up / tall, 0., 1.);
          vec3 c = mix(vec3(.24, 1., .5), vec3(.2, .82, .9), smoothstep(.3, .75, h)); c = mix(c, vec3(.78, .36, .98), smoothstep(.45, 1., h)); c = mix(c, vec3(1., .5, .72), smoothstep(.12, 0., h) * smoothstep(.7, 1.2, uMuch) * .75);
          sum += c * shine * comes * (1. - k * .22);
        }
        float edge = smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x) * smoothstep(1., .72, vUv.y) * smoothstep(0., .12, vUv.y);
        sum *= uMuch * .95 * edge; gl_FragColor = vec4(sum / (1. + sum * .32), 1.);
      }`,
  }), [time, much]);
  return <mesh position={[0, 12.7, -30.7]} material={m} raycast={() => null}><planeGeometry args={[44, 24]} /></mesh>;
}

/** Radius 1. Put it where you like, and it lights itself as the real one is lit tonight. */
export function LittleMoon({ time, round }: { time: Time; round: number }) {
  const sun = useMemo(() => sunOnMoon(round), [round]), part = moonlit(round);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, uniforms: { uTime: time, uSun: { value: sun }, uPart: { value: part } },
    vertexShader: "varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 vN, vP; uniform vec3 uSun; uniform float uTime, uPart; ${NOISE}
      void main(){
        float seas = smoothstep(.42, .7, fbm(vP.xy * 1.7 + vP.z + 4.));
        vec3 c = mix(vec3(1., .975, .84), vec3(.93, .85, .74), seas * .8);
        for (int i = 0; i < 6; i++) { float k = float(i); vec3 o = normalize(vec3(sin(k * 2.4 + .4), cos(k * 1.9), .9 + .3 * sin(k))); float d = length(vP - o) / (.16 + .07 * mod(k, 3.)); c *= 1. - .1 * smoothstep(1., .7, d) + .08 * smoothstep(.22, 0., abs(d - 1.)); }
        float day = max(step(.999, uPart), smoothstep(-.08, .22, dot(vN, uSun)));
        float rim = pow(1. - max(0., vN.z), 2.4); c = mix(vec3(.34, .38, .72), c, day) + vec3(.45, .5, .7) * rim * .8;
        gl_FragColor = vec4(c, mix(.42 + .5 * rim, 1., day));
      }`,
  }), [time, sun, part]);
  const glow = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uPart: { value: part } }, vertexShader: FLAT,
    fragmentShader: "varying vec2 vUv; uniform float uTime, uPart; void main(){ float r = length(vUv - .5) * 2.; float a = pow(max(0., 1. - r), 2.2) * (.34 + .04 * sin(uTime * 2.1)) * (.45 + .55 * uPart); gl_FragColor = vec4(vec3(1., .93, .72) * a, 1.); }",
  }), [time, part]);
  return (
    <>
      <mesh material={m} raycast={() => null} renderOrder={3}><sphereGeometry args={[1, 40, 28]} /></mesh>
      <mesh material={glow} position-z={-0.3} raycast={() => null} renderOrder={2}><planeGeometry args={[6.4, 6.4]} /></mesh>
    </>
  );
}
