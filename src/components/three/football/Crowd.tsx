/** The terrace, full of the other Finiboos. Each is a photograph of the real one, taken by widget/scripts/crowd.mjs: a row of thirty
 *  with their paws up, a row standing, and a row who have seen the score. One picture and one draw, however many turn up. */
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2 } from "three";
import { createRng } from "../../../game/rng";
import type { Gust } from "../PaintedMeadow";
import { cards, rgb, type Time, useDrawn } from "../weather/kit";
import type { Ground } from "./days";

/** How the photographs are laid out. scripts/crowd.mjs uses the same numbers. */
export const SHEET = { across: 10, down: 9, cell: 176, view: 2.35, foot: 0.12 };
export const POSES_DOWN = 3; // rows of ten for each pose
const ROWS = [{ y: 0.98, z: -3.42 }, { y: 0.64, z: -2.86 }, { y: 0.3, z: -2.3 }], GAP = 0.92, SIZE = 0.62;
export type Stir = { /** Sets a wave going round the ground, by the same clock. */ wave: number; /** An extra jump that dies away. */ leap: number };

export function Crowd({ who, ground, time, gust, lit, stir, colours, calm }: { /** Places in the photographs, in the order they like to stand. */ who: number[]; ground: Ground; time: Time; gust: Gust; lit: string; stir: MutableRefObject<Stir>; colours: [string, string]; calm: boolean }) {
  const seats = useMemo(() => {
    const rng = createRng(1907), all = who.map((cell, i) => { const row = i % 3, n = Math.floor(i / 3), x = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * GAP + (row === 1 ? GAP / 2 : 0) + (rng.next() - 0.5) * 0.14; return { cell, row, x, r: rng.next(), late: 0 }; });
    // The middle fills up first, more or less.
    [...all].sort((a, b) => Math.abs(a.x) + a.r * 3.2 - Math.abs(b.x) - b.r * 3.2).forEach((s, i) => { s.late = (i + 0.5) / all.length; });
    return all.sort((a, b) => a.row - b.row); // the back is drawn first
  }, [who]);
  const g = useDrawn(() => {
    const c = cards(seats.length, 11), at = new Float32Array(seats.length * 4), is = new Float32Array(seats.length * 2);
    seats.forEach((s, i) => { at.set([s.x, ROWS[s.row].y, ROWS[s.row].z, s.late], i * 4); is.set([s.cell, s.r], i * 2); });
    c.setAttribute("at", new InstancedBufferAttribute(at, 4));
    c.setAttribute("fan", new InstancedBufferAttribute(is, 2));
    return c;
  }, [seats]);
  const sheet = useDrawn(() => { const t = new TextureLoader().load("/crowd.webp"); t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; return t; }, []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uSheet: { value: sheet }, uLit: { value: rgb(lit) }, uFull: { value: ground.full }, uUp: { value: ground.up }, uGlum: { value: ground.glum ? 1 : 0 }, uBounce: { value: new Vector2(ground.bounce, ground.beat) }, uWave: { value: -99 }, uLeap: { value: 0 } },
    vertexShader: `attribute vec4 at, seed; attribute vec2 fan; uniform float uTime, uFull, uUp, uGlum, uWave, uLeap; uniform vec2 uBounce; varying vec2 vUv, vCell; varying float vIn;
      void main(){
        float here = smoothstep(at.w - .02, at.w + .03, uFull), since = uTime - uWave - (at.x + 5.) * .13, wave = since > 0. && since < .8 ? sin(since / .8 * 3.1416) : 0.;
        float beat = abs(sin((uTime * uBounce.y + seed.x * .22 + fan.y * .12) * 3.1416)), hop = beat * uBounce.x * mix(.5, 1.25, seed.y) + wave * .3 + uLeap * .32 * abs(sin(uTime * 7. + seed.z * 6.)) ;
        float up = max(step(seed.w, uUp), max(step(.25, wave), step(.25, uLeap))), pose = mix(1. + uGlum, 0., up);
        float squash = 1. - .07 * smoothstep(.25, 0., beat) * step(.04, uBounce.x);
        vec2 q = vec2(uv.x - .5, uv.y - ${(SHEET.foot / SHEET.view).toFixed(4)}) * ${(SHEET.view * SIZE).toFixed(4)}; q.y *= squash;
        float lean = sin(uTime * (.9 + uBounce.y * .8) + seed.x * 1.5 + at.x * .5) * (.03 + uBounce.x * .22); q = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * q;
        vUv = uv; vCell = vec2(mod(fan.x, ${SHEET.across}.), floor(fan.x / ${SHEET.across}.) + pose * ${POSES_DOWN}.); vIn = here * mix(.86, 1., smoothstep(-3.5, -2.2, at.z));
        vec4 v = viewMatrix * vec4(at.x, at.y + hop - (1. - here) * .35, at.z, 1.); v.xy += q; gl_Position = here > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform sampler2D uSheet; uniform vec3 uLit; varying vec2 vUv, vCell; varying float vIn;
      void main(){
        vec2 in_ = clamp(vUv, .006, .994), p = vec2((vCell.x + in_.x) / ${SHEET.across}., 1. - (vCell.y + 1. - in_.y) / ${SHEET.down}.);
        vec4 c = texture2D(uSheet, p); if (c.a < .02) discard;
        vec3 s = mix(c.rgb * 12.92, 1.055 * pow(c.rgb, vec3(1. / 2.4)) - .055, step(.0031308, c.rgb));
        gl_FragColor = vec4(s * uLit * vIn, c.a * smoothstep(0., .5, vIn));
      }`,
  }), [time, sheet, seats]);
  const fg = useDrawn(() => cards(10, 47), []);
  const flags = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: 2, uniforms: { uTime: time, uGust: gust, uLit: { value: rgb(lit) }, uA: { value: rgb(colours[0]) }, uB: { value: rgb(colours[1]) }, uMany: { value: 0 }, uFast: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uMany, uFast; varying vec2 vUv; varying float vK;
      void main(){
        float i = float(gl_InstanceID), side = mod(i, 2.) * 2. - 1., x = side * (.55 + floor(i / 2.) * .85) + seed.x * .3, sw = sin(uTime * (1.3 + uFast * 1.5) + i * 1.9) * (.12 + uFast * .26);
        vec2 q = vec2(uv.x * .74 - .02, uv.y * 1.15); q = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * q;
        vUv = uv; vK = i; vec4 v = viewMatrix * vec4(x - .25, 1.45 + mod(i * 7., 3.) * .2 - .5 * smoothstep(-.3, .1, x), -2.95 - mod(i, 3.) * .3, 1.); v.xy += q; gl_Position = i < uMany ? projectionMatrix * v : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying float vK; uniform float uTime, uFast; uniform vec3 uA, uB, uLit;
      void main(){
        vec2 p = vec2(vUv.x * .74 - .02, vUv.y * 1.15); float wob = sin(p.x * 9. - uTime * (4. + uFast * 3.) + vK) * .035 * smoothstep(0., .5, p.x), pole = step(abs(p.x), .012);
        vec2 f = vec2(p.x / .66, (p.y - .68 + wob) / .44); float cloth = step(0., f.x) * step(f.x, 1.) * step(0., f.y) * step(f.y, 1.);
        if (max(pole, cloth) < .5) discard;
        float kind = mod(vK, 3.); vec3 c = kind < 1. ? mix(uA, uB, step(.5, f.y)) : kind < 2. ? mix(uA, uB, step(.5, fract(f.x * 2.))) : mix(uA, uB, step(abs(f.y - .5), .17));
        c *= .93 + .12 * cos(p.x * 9. - uTime * (4. + uFast * 3.) + vK);
        gl_FragColor = vec4(mix(c, vec3(.93, .86, .74), pole * (1. - cloth)) * uLit, 1.);
      }`,
  }), [time, gust, colours]);
  useEffect(() => { for (const x of [m, flags]) (x.uniforms.uLit.value as { copy(v: unknown): void }).copy(rgb(lit)); m.uniforms.uGlum.value = ground.glum ? 1 : 0; }, [m, flags, lit, ground]);
  const st = useRef({ full: ground.full, up: ground.up, bounce: ground.bounce, flags: ground.flags }).current;
  useFrame((_, dt) => { // they come and go, they don't blink in and out
    const d = Math.min(dt, 0.05), k = Math.min(1, d * 1.1), u = m.uniforms, quiet = calm ? 0.25 : 1;
    st.full += (ground.full - st.full) * k;
    st.up += (ground.up - st.up) * Math.min(1, d * 3);
    st.bounce += (ground.bounce * quiet - st.bounce) * Math.min(1, d * 3);
    stir.current.leap *= 1 - Math.min(1, d * 0.9);
    u.uFull.value = st.full; u.uUp.value = st.up; (u.uBounce.value as Vector2).set(st.bounce, ground.beat); u.uWave.value = stir.current.wave; u.uLeap.value = calm ? 0 : stir.current.leap;
    flags.uniforms.uMany.value = ground.flags * Math.min(1, st.full + 0.1); flags.uniforms.uFast.value = Math.min(1.4, st.bounce * 5 + stir.current.leap * 0.6);
  });
  return (
    <>
      <mesh geometry={fg} material={flags} frustumCulled={false} raycast={() => null} renderOrder={1} />
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={2} />
    </>
  );
}
