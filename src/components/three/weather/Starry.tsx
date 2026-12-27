/** A clear night: deep sky, a river of stars, a big soft moon, and shooting stars to wish on. */
import { forwardRef, useImperativeHandle, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, ShaderMaterial, Vector3, Vector4 } from "three";
import { cards, FLAT, NOISE, rgb, type Time, useDrawn } from "./kit";

/** Sends a shooting star across, from the left of the picture to the right. */
export type StarApi = () => void;
const LONG = 1.45; // seconds it takes

/** An evening still remembers the sun along its edge, and has fewer stars. */
const SKY = {
  evening: { top: "#141b52", mid: "#4a4191", low: "#e59aa8", hill: "#3b3d78", many: 0.55 },
  night: { top: "#0d1440", mid: "#27357f", low: "#7d7fc6", hill: "#31457f", many: 1 },
};
type When = keyof typeof SKY;
function Heavens({ time, shot, when }: { time: Time; shot: Vector4; when: When }) {
  const t = SKY[when];
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uTop: { value: rgb(t.top) }, uMid: { value: rgb(t.mid) }, uLow: { value: rgb(t.low) }, uHill: { value: rgb(t.hill) }, uShot: { value: shot }, uMany: { value: t.many } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec3 uTop, uMid, uLow, uHill; uniform vec4 uShot; uniform float uMany; ${NOISE}
      vec3 stars(vec2 p, float cell, float much, float big){
        vec2 g = p / cell, id = floor(g); vec3 sum = vec3(0.);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 c = id + vec2(float(i), float(j)); float h = hash(c + cell * 3.);
          if (h > much) continue;
          vec2 o = vec2(hash(c + 1.7), hash(c + 5.3)); float size = big * (.45 + .55 * hash(c + 9.1)), d = length((g - c - o) * cell);
          float tw = .62 + .38 * sin(uTime * (1.1 + 2.4 * hash(c + 2.2)) + h * 90.);
          vec3 tint = mix(vec3(.78, .87, 1.), vec3(1., .91, .78), hash(c + 4.4));
          vec2 q = abs(g - c - o) * cell;
          float cross = big > .08 ? .5 * smoothstep(size * 4.5, 0., q.x + q.y * 9.) + .5 * smoothstep(size * 4.5, 0., q.y + q.x * 9.) : 0.;
          sum += tint * tw * (smoothstep(size, size * .2, d) + .3 * exp(-d / size * 1.1) + cross * tw * .7);
        }
        return sum;
      }
      void main(){
        float up = vP.y / 26. + .5; vec3 c = mix(uLow, uMid, smoothstep(.12, .42, up)); c = mix(c, uTop, smoothstep(.36, .95, up));
        // The river of stars, leaning across the sky.
        vec2 q = mat2(.80, .60, -.60, .80) * (vP - vec2(-1., 2.));
        float bank = exp(-pow(q.y / 3.3, 2.)), cloud = fbm(q * vec2(.32, .55) + 3.), rift = smoothstep(.42, .68, fbm(q * vec2(.42, 1.1) + 11.));
        float river = bank * (.35 + cloud * 1.1) * uMany * (1. - rift * .65 * exp(-pow(q.y / 1.5, 2.)));
        c += vec3(.42, .42, .78) * river * .42 + vec3(.72, .45, .68) * river * river * .3;
        float clear = smoothstep(.16, .42, up) * uMany;
        c += stars(vP, .62, .55, .032) * .75 * clear * (.7 + river) + stars(vP + 40., .3, .5 * bank, .017) * .8 * clear + stars(vP + 90., 2.3, .42, .085) * clear;

        // A shooting star: bright head, long fading tail, and a few sparks that linger.
        float age = uTime - uShot.x, u = age / ${LONG.toFixed(2)};
        if (u > 0. && u < 2.) {
          vec2 a = vec2(-6.6, uShot.y), b = vec2(6.4, uShot.y - uShot.z), at = mix(a, b, min(1., u)); vec2 dir = normalize(b - a);
          vec2 r = vP - at; float along = dot(r, dir), off = abs(dot(r, vec2(-dir.y, dir.x)));
          float tail = 6.2 * smoothstep(0., .3, u), k = along < 0. ? clamp(1. + along / max(.01, tail), 0., 1.) : 0.;
          float live = smoothstep(0., .06, u) * smoothstep(1.02, .86, u);
          c += vec3(.8, .92, 1.) * k * k * smoothstep(.13 * k + .02, 0., off) * live * 1.3;
          c += vec3(1., .97, .86) * (smoothstep(.2, .03, length(r)) + .55 * exp(-length(r) * 2.6)) * live;
          float past = dot(vP - a, dir) / length(b - a), cool = u - past;
          float spark = step(.8, hash(floor(vP * 6.5))) * smoothstep(.34, .0, off) * smoothstep(0., .1, past) * smoothstep(1., .9, past);
          c += vec3(1., .88, .62) * spark * step(0., cool) * exp(-cool * 3.4) * (.5 + .5 * sin(uTime * 21. + hash(floor(vP * 6.5) + 3.) * 40.)) * smoothstep(.11, .02, length(fract(vP * 6.5) - .5) / 3.);
        }
        // Hills, so the sky has something to stand on.
        float ridge = -9.3 + noise(vec2(vP.x * .16, 3.)) * 3.1 + noise(vec2(vP.x * .55, 8.)) * .7;
        c = mix(c, mix(uHill, uLow, .32), smoothstep(.12, -.12, vP.y - ridge));
        gl_FragColor = vec4(c, smoothstep(-12.2, -9.8, vP.y));
      }`,
  }), [time, shot, when]);
  return <mesh position={[0, 12.6, -31]} material={m} raycast={() => null}><planeGeometry args={[136, 26]} /></mesh>;
}

/** Which way the sun is, for a moon that has come this far round: 0 is full, half a turn is new, and above 0 it is growing. */
export const sunOnMoon = (round: number) => new Vector3(Math.sin(round) * 0.94, Math.sin(round) * -0.34, Math.cos(round));
/** How much of it that lights up, 0 to 1. */
export const moonlit = (round: number) => (1 + Math.cos(round)) / 2;
function Moon({ time, when, round = 0, big = 1 }: { time: Time; when: When; round?: number; big?: number }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uSun: { value: sunOnMoon(round) }, uPart: { value: moonlit(round) } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uPart; uniform vec3 uSun; ${NOISE}
      void main(){
        vec2 p = (vUv - .5) * 9.; float r = length(p);
        float disc = smoothstep(1.02, .985, r);
        float seas = smoothstep(.45, .72, fbm(p * 1.35 + 4.)) * .8, z = sqrt(max(0., 1. - r * r));
        float lit = smoothstep(-.35, .75, dot(vec3(p, z), normalize(vec3(-.55, .35, .8))));
        vec3 c = mix(vec3(1., .985, .9), vec3(.83, .82, .84), seas) * (.72 + .3 * lit);
        for (int i = 0; i < 5; i++) { float k = float(i); vec2 o = vec2(sin(k * 2.4 + 1.), cos(k * 3.7)) * (.3 + .1 * k); float d = length(p - o) / (.07 + .035 * mod(k, 3.)); c *= 1. - .09 * smoothstep(1., .8, d) + .07 * smoothstep(.2, 0., abs(d - 1.)); }
        float glow = .5 * exp(-(r - 1.) * 1.5) + .17 * exp(-(r - 1.) * .55); glow *= smoothstep(4.5, 2.4, r) * (.96 + .04 * sin(uTime * .6));
        // The part the sun can't see: only a breath of light, borrowed from us.
        float day = max(step(.999, uPart), smoothstep(-.03, .12, dot(vec3(p, z), uSun)));
        glow *= .1 + .9 * uPart; c = mix(vec3(.2, .25, .5) * (.8 + .3 * c.r) + .12 * smoothstep(.75, 1., r), c, day);
        gl_FragColor = vec4(mix(vec3(.80, .86, 1.), c, disc), max(disc * mix(.42, 1., day), clamp(glow, 0., 1.)));
      }`,
  }), [time, round]);
  return <mesh position={when === "evening" ? [4.1, 8.6, -30.4] : [3.7, 11.2, -30.4]} scale={big} material={m} raycast={() => null}><planeGeometry args={[13, 13]} /></mesh>;
}

/** Fireflies: warm, slow, each with its own rhythm of glowing and going out. */
function Fireflies({ time }: { time: Time }) {
  const g = useDrawn(() => cards(26, 88), []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying float vA;
      void main(){
        float t = uTime * (.16 + seed.w * .16) + seed.x * 40.;
        vec3 p = vec3((seed.x - .5) * 5.4 + sin(t * 1.3) * .5, .22 + seed.y * 1.7 + sin(t * 1.9) * .22, 1.6 - seed.z * 4.2 + cos(t) * .45);
        vA = pow(max(0., sin(uTime * (.7 + seed.w * .7) + seed.z * 50.)), 1.6); vUv = uv;
        vec4 v = viewMatrix * vec4(p, 1.); v.xy += (uv - .5) * (.17 + .1 * seed.w); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: "varying vec2 vUv; varying float vA; void main(){ float d = length(vUv - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .72, .25), vec3(1., .98, .78), smoothstep(.3, .05, d)), (smoothstep(.2, .08, d) + .42 * pow(max(0., 1. - d), 2.)) * vA); }",
  }), [time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={5} />;
}

/** Moonlight lying on the grass, with a glint of dew here and there. */
function Moonlit({ time }: { time: Time }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uC: { value: rgb("#a9c4ff") } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uC; ${NOISE}
      void main(){
        float pool = smoothstep(1., .1, length(vUv - .5) * 2.) * (.5 + .6 * fbm(vW.xz * 1.1));
        vec2 g = vW.xz * 7., id = floor(g); float h = hash(id);
        float dew = step(.86, h) * smoothstep(.16, .02, length(fract(g) - .3 - .4 * vec2(hash(id + 3.), hash(id + 7.)))) * pow(.5 + .5 * sin(uTime * (1. + h) + h * 60.), 4.);
        gl_FragColor = vec4(uC, pool * .2 + dew * .8 * smoothstep(1., .4, length(vUv - .5) * 2.));
      }`,
  }), [time]);
  return <mesh position={[0.2, 0.014, 0.6]} rotation-x={-Math.PI / 2} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[7.4, 6]} /></mesh>;
}

export const Starry = forwardRef<StarApi, { time: Time; when: When; onSky?: () => void; /** See sunOnMoon. */ round?: number; big?: number }>(function Starry({ time, when, onSky, round, big }, api) {
  const shot = useMemo(() => new Vector4(-99, 1, 3, 0), []);
  useImperativeHandle(api, () => () => { shot.set(time.value, 0.6 + Math.random() * 1.6, 2 + Math.random() * 1.6, 0); }, [shot, time]);
  useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
  return (
    <>
      <Heavens time={time} shot={shot} when={when} />
      <Moon time={time} when={when} round={round} big={big} />
      <Moonlit time={time} />
      <Fireflies time={time} />
      {onSky && <mesh position={[0, 12, -24]} visible={false} onPointerDown={(e) => { e.stopPropagation(); onSky(); }}><planeGeometry args={[60, 22]} /></mesh>}
    </>
  );
});
