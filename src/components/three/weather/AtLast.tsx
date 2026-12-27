/** The day the weather changes: a rainbow, flowers coming up, and water flying off a Fini that has had enough of it. */
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type InstancedMesh, MeshBasicMaterial, Object3D, ShaderMaterial, type Vector3 } from "three";
import { createRng } from "../../../game/rng";
import { cards, FLAT, NOISE, type Time, useDrawn } from "./kit";

/** Comes out slowly, a soft double bow behind the trees. */
export function Rainbow({ time }: { time: Time }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
      vec3 bow(float t){ // red outside to violet inside, in the pastels of the place
        vec3 c = mix(vec3(1., .42, .5), vec3(1., .72, .38), smoothstep(0., .2, t));
        c = mix(c, vec3(1., .93, .5), smoothstep(.2, .4, t)); c = mix(c, vec3(.55, .9, .56), smoothstep(.4, .58, t));
        c = mix(c, vec3(.45, .76, 1.), smoothstep(.58, .78, t)); return mix(c, vec3(.72, .55, 1.), smoothstep(.78, 1., t)); }
      void main(){
        vec2 p = (vUv - vec2(.5, 0.)) * vec2(2., 1.); float r = length(p), along = atan(p.y, -p.x) / 3.1416;
        float one = (.93 - r) / .13, two = (r - .985) / .05;
        float here = smoothstep(0., .12, one) * smoothstep(1., .82, one), faint = smoothstep(0., .3, two) * smoothstep(1., .7, two) * .22;
        float grown = smoothstep(along - .02, along + .12, (uTime - .4) * .42);       // drawn from the left
        float air = .78 + .22 * noise(vec2(along * 9., uTime * .15));
        float foot = smoothstep(.0, .22, p.y);
        gl_FragColor = vec4(bow(one > -.1 ? one : 1. - two), (here * .74 + faint) * grown * air * foot);
      }`,
  }), [time]);
  return <mesh position={[0.8, 5.4, -29.8]} material={m} raycast={() => null} renderOrder={1}><planeGeometry args={[21, 13]} /></mesh>;
}

const COLOURS = ["#ff8fb8", "#ffd45c", "#ffffff", "#b79bff", "#ff9d6b"];
/** Little flowers that push up through the grass one after another, and sway. */
export function Blooms({ time, count = 38 }: { time: Time; count?: number }) {
  const g = useDrawn(() => cards(count, 88), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: `attribute vec4 seed; uniform float uTime; varying vec2 vUv; varying vec4 vS;
      void main(){
        float side = seed.x < .5 ? -1. : 1., when = .5 + seed.w * 4.2, t = max(0., uTime - when);
        float up = 1. - exp(-t * 5.) * cos(t * 11.);                                    // springs up, over, and settles
        float size = (.2 + seed.z * .14) * clamp(up, 0., 1.4);
        vec3 p = vec3(side * (.72 + fract(seed.x * 7.3) * 1.5), 0., 1.25 - seed.y * 2.7);
        float sway = sin(uTime * 1.5 + seed.y * 20.) * .12;
        p += vec3(position.x * size * .8 + sway * position.y * size, position.y * size, 0.);
        vUv = uv; vS = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vS;
      void main(){
        vec2 p = vec2((vUv.x - .5) * .8, vUv.y); vec2 f = p - vec2(0., .74); float a = atan(f.y, f.x), r = length(f);
        float stem = smoothstep(.034, .02, abs(p.x + sin(p.y * 3.) * .02)) * step(p.y, .74);
        float leaf = smoothstep(.02, -.01, length((p - vec2(.1, .28)) * mat2(.8, .6, -.6, .8) * vec2(1., 2.6)) - .11);
        float petals = smoothstep(.015, -.015, r - (.155 + .065 * abs(cos(a * 2.5 + vS.w * 6.)))), eye = smoothstep(.01, -.01, r - .068);
        float k = vS.z * 5.; vec3 c = k < 1. ? vec3(${rgbText(COLOURS[0])}) : k < 2. ? vec3(${rgbText(COLOURS[1])}) : k < 3. ? vec3(${rgbText(COLOURS[2])}) : k < 4. ? vec3(${rgbText(COLOURS[3])}) : vec3(${rgbText(COLOURS[4])});
        vec3 green = mix(vec3(.24, .55, .3), vec3(.42, .74, .36), vUv.y);
        vec3 col = mix(green, c * mix(.86, 1., smoothstep(.0, .2, r)), petals); col = mix(col, k > 1. && k < 2. ? vec3(.85, .5, .2) : vec3(1., .82, .32), eye);
        float alpha = max(max(stem, leaf), petals); if (alpha < .02) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  }), [time]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={2} />;
}
function rgbText(c: string) { return [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(","); }

export type ShakenApi = (from: Vector3, size: number, count?: number) => void;
const N = 70, o = new Object3D();
/** Drops flung off in a spiral, the way a wet dog does it. */
export const Shaken = forwardRef<ShakenApi>(function Shaken(_, api) {
  const at = useRef<InstancedMesh>(null), rng = useMemo(() => createRng(7), []);
  const drops = useMemo(() => Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wait: 0, life: 0, size: 0 })), []), next = useRef(0);
  const m = useDrawn(() => new MeshBasicMaterial({ color: "#e4f5ff", transparent: true, opacity: 0.88, toneMapped: false, fog: false }), []);
  useImperativeHandle(api, () => (from, size, count = N) => {
    for (let i = 0; i < count; i++) {
      const d = drops[next.current++ % N], a = (i / count) * Math.PI * 9, out = (1.5 + rng.next() * 1.6) * size;
      Object.assign(d, { x: from.x + Math.cos(a) * 0.45 * size, y: from.y + (rng.next() - 0.6) * 0.8 * size, z: from.z + Math.sin(a) * 0.3, vx: Math.cos(a) * out, vy: (0.7 + rng.next() * 1.6) * Math.sqrt(size), vz: Math.sin(a) * out * 0.5, wait: count < 10 ? 0 : (i / count) * 0.62, life: 1, size: 0.014 + rng.next() * 0.02 });
    }
  }, [drops, rng]);
  useFrame((_, dt) => {
    const mesh = at.current, d = Math.min(dt, 0.05);
    if (!mesh) return;
    drops.forEach((p, i) => {
      let s = 0;
      if (p.life > 0) {
        if (p.wait > 0) p.wait -= d;
        else {
          p.vy -= 7 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.life -= d * 0.9;
          if (p.y < 0.02) p.life = 0;
          s = p.life > 0 ? p.size : 0;
        }
      }
      o.position.set(p.x, p.y, p.z);
      o.rotation.z = Math.atan2(p.vy, p.vx) - Math.PI / 2;
      o.scale.set(s, s * 1.7, s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={at} args={[undefined, undefined, N]} material={m} frustumCulled={false} raycast={() => null} renderOrder={6}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>;
});
