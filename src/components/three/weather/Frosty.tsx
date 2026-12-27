/** A hard frost under a clear sky: every blade white, ice dust winking as it hangs in the air, and one puddle frozen right over. */
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, ShaderMaterial, Vector2 } from "three";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart, isDark } from "../../../lib/dayparts";
import { cards, FLAT, Mist, NOISE, rgb, type Time, useDrawn } from "./kit";
import { Starry } from "./Starry";
import { Sunny } from "./Sunny";

const TINT: Record<DayPhase, { shade: string; rime: string; ice: string; deep: string; glint: string; mist: string; hoar: string; low: string }> = {
  day: { shade: "#e8f1ff", rime: "#f6fbff", ice: "#e4f5ff", deep: "#8fc4e6", glint: "#ffffff", mist: "#ffe6e6", hoar: "#eaf4ff", low: "#ffd2c4" },
  dusk: { shade: "#ecdcf4", rime: "#ffeef2", ice: "#ffe6ee", deep: "#b39ad0", glint: "#fff0e0", mist: "#ffdfe2", hoar: "#ffeaf4", low: "#ffb59c" },
  night: { shade: "#a3b4e2", rime: "#b9ccf8", ice: "#a9c6f6", deep: "#3f5aa6", glint: "#dfeaff", mist: "#7f95d2", hoar: "#a9bdea", low: "#8f86d8" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const frostShade = (phase: DayPart) => tint(phase).shade;
/** The colour everything has turned, and how far. */
export const hoar = (phase: DayPart): [number, string] => [isDark(phase) ? 0.62 : 0.78, tint(phase).hoar];

/** Ice dust. Each speck turns as it sinks, and flashes when a face of it catches the light. */
function Dust({ time, phase, count }: { time: Time; phase: DayPart; count: number }) {
  const g = useDrawn(() => cards(count, 87), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uC: { value: rgb(tint(phase).glint) } },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vA;
      void main(){
        float H = 4.6, y = H - mod(seed.y * H + uTime * (.07 + seed.w * .09), H);
        vec3 p = vec3((seed.x - .5) * 7.4 + sin(uTime * .3 + seed.w * 40.) * .25, y, 2.6 - seed.z * 6.);
        float flash = pow(.5 + .5 * sin(uTime * (1.1 + seed.w * 2.2) + seed.x * 90.), 14.);
        vA = (.1 + .9 * flash) * smoothstep(H, H - .8, y) * smoothstep(0., .2, y);
        vUv = uv; vec4 v = viewMatrix * vec4(p, 1.);
        v.xy += (uv - .5) * (.05 + .13 * flash * (.4 + seed.x));
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec2 vUv; varying float vA; uniform vec3 uC;
      void main(){ vec2 q = abs(vUv - .5) * 2.; float d = length(q);
        float a = smoothstep(.22, .0, d) + .7 * smoothstep(1., 0., q.x + q.y * 11.) + .7 * smoothstep(1., 0., q.y + q.x * 11.);
        gl_FragColor = vec4(uC, min(1., a) * vA); }`,
  }), [phase, time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}

/** Rime on the grass round your feet, and the glitter in it. */
function Rime({ time, phase }: { time: Time; phase: DayPart }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(tint(phase).rime) } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uC; ${NOISE}
      void main(){
        vec2 p = vW.xz; float edge = smoothstep(1., .3, length((vUv - .5) * 2.));
        // Little strokes, the way blades lie when they are stiff with it.
        float blades = noise(vec2(p.x * 52. + noise(p * 3.) * 2., p.y * 15.)), patch_ = smoothstep(.25, .8, fbm(p * 1.3 + 4.));
        float a = (.2 + .5 * patch_) * smoothstep(.35, .85, blades);
        vec2 g = p * 13., id = floor(g); float h = hash(id);
        float wink = step(.82, h) * smoothstep(.2, .03, length(fract(g) - .25 - .5 * vec2(hash(id + 3.), hash(id + 7.)))) * pow(.5 + .5 * sin(uTime * (1. + h * 1.6) + h * 80. + cameraPosition.x * 40.), 6.);
        gl_FragColor = vec4(uC + wink, clamp(a + wink, 0., 1.) * edge);
      }`,
  }), [phase, time]);
  return <mesh position={[0, 0.006, 0.3]} rotation-x={-Math.PI / 2} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[15, 10]} /></mesh>;
}

/** The sun never gets far up: a band of rose along the bottom of the sky, behind the trees. */
function Low({ phase }: { phase: DayPart }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uC: { value: rgb(tint(phase).low) } }, vertexShader: FLAT,
    fragmentShader: "varying vec2 vUv; uniform vec3 uC; void main(){ float y = vUv.y; gl_FragColor = vec4(mix(uC, vec3(1.), .25 * smoothstep(.5, 0., y)), pow(1. - y, 1.7) * .92 * smoothstep(0., .04, y)); }",
  }), [phase]);
  return <mesh position={[0, 7.6, -29.5]} material={m} raycast={() => null}><planeGeometry args={[130, 15]} /></mesh>;
}

/** Where the last skid went: from x to x, and how fresh it is. */
export type Skid = Vector2;
/** The frozen puddle. `half` is half its width and depth. */
export function Ice({ at, half, time, phase, skid, onPress }: { at: [number, number, number]; half: [number, number]; time: Time; phase: DayPart; skid: Skid; onPress?: () => void }) {
  const t = tint(phase);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uIce: { value: rgb(t.ice) }, uDeep: { value: rgb(t.deep) }, uRim: { value: rgb(t.rime) }, uSkid: { value: skid } },
    vertexShader: "varying vec2 vP; void main(){ vP = (uv - .5) * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec3 uIce, uDeep, uRim; uniform vec2 uSkid; ${NOISE}
      void main(){
        float a = atan(vP.y, vP.x), r = length(vP) + (noise(vec2(cos(a), sin(a)) * 1.9 + 3.) - .5) * .26;
        float body = smoothstep(.94, .9, r); if (body < .01) discard;
        vec2 p = vP * vec2(3.2, 1.);
        vec3 c = mix(uDeep, uIce, .3 + .6 * fbm(p * 1.6 + 2.));
        // Ferns of frost growing in from the edge.
        float fern = noise(vec2(a * 9., r * 16.)) * noise(vec2(a * 23. + r * 8., r * 5.));
        c = mix(c, uRim, clamp(smoothstep(.55, .93, r) * (.45 + fern * 1.7), 0., 1.));
        // Bubbles caught in it, and a bright slant of sky.
        vec2 g = p * 4., id = floor(g); float h = hash(id + 11.), b = length(fract(g) - .3 - .4 * vec2(hash(id), hash(id + 5.)));
        c = mix(c, uRim, step(.72, h) * smoothstep(.12, .09, b) * smoothstep(.04, .08, b) * .7);
        float s = p.x + p.y * 1.5 + sin(uTime * .25) * .5 + cameraPosition.x * .6;
        c += (smoothstep(.34, .0, abs(s - .7)) * .22 + smoothstep(.09, .0, abs(s - 1.25)) * .2) * smoothstep(.85, .5, r);
        // The marks its feet have left.
        float skid = smoothstep(.035, .012, min(abs(vP.y + .12 + noise(vec2(vP.x * 3., 1.)) * .08), abs(vP.y - .2 + noise(vec2(vP.x * 3., 8.)) * .08))) * smoothstep(.72, .6, abs(vP.x));
        c = mix(c, uRim, skid * uSkid.x * .8);
        gl_FragColor = vec4(c, body * .95);
      }`,
  }), [phase, time, skid]);
  return (
    <mesh position={at} rotation-x={-Math.PI / 2} material={m} raycast={onPress ? undefined : () => null} renderOrder={2} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <planeGeometry args={[half[0] * 2, half[1] * 2]} />
    </mesh>
  );
}

export function Frosty({ phase, time, calm = false }: { phase: DayPart; time: Time; calm?: boolean }) {
  const count = useMemo(() => (calm ? 60 : 240), [calm]), t = tint(phase);
  useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
  return (
    <>
      {isDark(phase) ? <Starry time={time} when={phase === "evening" ? "evening" : "night"} /> : <Sunny phase={phase} time={time} calm beams={0.35} />}
      <Low phase={phase} />
      <Mist time={time} colour={t.mist} thick={0.34} />
      <Rime time={time} phase={phase} />
      <Dust time={time} phase={phase} count={count} />
    </>
  );
}
