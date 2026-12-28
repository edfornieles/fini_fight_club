/** Things that rise out of the ground by magic, with somebody standing on them: a ring of light opens, sparks wind
 *  upwards, and up it comes. Whoever stands on top asks `lift` how high they are, so both move as one. */
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, type Group, ShaderMaterial } from "three";
import { calm } from "./diorama";

/** Seconds: how long one takes, and how far apart the three of them start. */
const GROW = 1.15, APART = 0.24;
/** The one in the middle first, then either side. */
const TURN = [1, 0, 2];

/** Starts once whoever stands there can be seen, so nobody misses it. */
export class Growth {
  private born = 0;
  private from: number | null = null;
  private seen = new Set<number>();
  private now = () => performance.now() / 1000;
  /** How long place `i` has been growing. Below zero while it waits. */
  age(i: number) {
    if (calm()) return 99;
    this.born ||= this.now();
    if (this.from === null && (this.seen.size > 2 || this.now() - this.born > 3)) this.from = this.now() + 0.15;
    return this.from === null ? -1 : this.now() - this.from - TURN[i] * APART;
  }
  /** 0 to 1, a little past it, then settling back. */
  up(i: number) {
    const u = Math.min(1, Math.max(0, this.age(i) / GROW));
    if (u === 0 || u === 1) return u;
    const s = u * u * (3 - 2 * u);
    return s + Math.sin(u * Math.PI) * u * u * 0.32;
  }
  /** For whoever stands at place `i`. */
  lift(i: number) {
    this.seen.add(i);
    return this.up(i);
  }
}

const SPARKS = 70, FLIES = 7;

/** The light a thing grows out of: a ring on the ground, sparks winding up round it, and a few that stay. */
function Spell({ growth, i, r, h, colour }: { growth: Growth; i: number; r: number; h: number; colour: string }) {
  const [shape, sparks, ring, shaft] = useMemo(() => {
    const n = SPARKS + FLIES, shape = new BufferGeometry(), seed = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) seed.set([(k * 0.618 + i * 0.3) % 1, (k * 0.381 + 0.13) % 1, (k * 0.755 + 0.41) % 1, k < SPARKS ? 1 : 0], k * 4);
    shape.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
    shape.setAttribute("seed", new BufferAttribute(seed, 4));
    const look = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false };
    const uniforms = () => ({ age: { value: -1 }, time: { value: 0 }, tint: { value: new Color(colour) }, size: { value: 1 }, r: { value: r }, h: { value: h } });
    const sparks = new ShaderMaterial({
      ...look, uniforms: uniforms(),
      vertexShader: `attribute vec4 seed; uniform float age, time, size, r, h; varying float a;
        void main(){
          // A burst winds up around the trunk and opens out above it.
          float u = clamp((age - seed.x * .75) / 1.05, 0., 1.), turn = seed.y * 6.283 + u * 5.5;
          float wide = r * (1.18 + .5 * u * u + seed.z * .25);
          vec3 burst = vec3(cos(turn) * wide, u * (h + .9 + seed.z * .7), sin(turn) * wide);
          // Fireflies wander close by afterwards.
          float w = seed.y * 6.283 + time * (.25 + seed.z * .25);
          vec3 fly = vec3(cos(w) * r * (1.15 + seed.z * .35), h * .4 + .28 + sin(time * .8 + seed.x * 9.) * .3 + seed.x * .3, sin(w) * r * (1.15 + seed.z * .35));
          a = seed.w > .5 ? sin(u * 3.1416) : smoothstep(1.2, 2.4, age) * (.35 + .65 * pow(.5 + .5 * sin(time * 1.7 + seed.x * 20.), 2.));
          vec4 eye = modelViewMatrix * vec4(seed.w > .5 ? burst : fly, 1.);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = size * (seed.w > .5 ? .13 + seed.z * .17 : .13) / -eye.z;
        }`,
      fragmentShader: `uniform vec3 tint; varying float a;
        void main(){
          vec2 p = abs(gl_PointCoord * 2. - 1.); float d = length(p);
          float star = max(0., 1. - sqrt(p.x) - sqrt(p.y)) * 3. + smoothstep(.4, 0., d) + smoothstep(1., 0., d) * .25;
          gl_FragColor = vec4(mix(tint, vec3(1., .98, .88), smoothstep(.5, 0., d)), min(1., star) * a);
        }`,
    });
    const ring = new ShaderMaterial({
      ...look, uniforms: uniforms(),
      vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float age, time, r; uniform vec3 tint; varying vec2 p;
        void main(){
          float d = length(p), open = 1. - exp(-max(0., age + .15) * 4.), out1 = r * (.3 + 1.35 * open), left = exp(-max(0., age) * 1.5);
          float line = exp(-abs(d - out1) * 16.), glow = exp(-max(0., d - r * .9) * 3.2) * smoothstep(0., r, d);
          float rays = .7 + .3 * sin(atan(p.y, p.x) * 11. + time * 2.);
          float on = smoothstep(-.15, .1, age);
          gl_FragColor = vec4(mix(tint, vec3(1., .97, .85), line * .6), (line * left + glow * rays * (left * .9 + .2)) * on * smoothstep(2.2 * r, 1.5 * r, d));
        }`,
    });
    const shaft = new ShaderMaterial({
      ...look, uniforms: uniforms(), side: DoubleSide,
      vertexShader: "varying vec2 p; void main(){ p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float age, time; uniform vec3 tint; varying vec2 p;
        void main(){
          float on = smoothstep(-.1, .25, age) * exp(-max(0., age - .5) * 1.9), a = p.x * 6.283;
          float rays = .45 + .3 * sin(a * 7. + time * 1.6) + .25 * sin(a * 13. - time * 2.3);
          gl_FragColor = vec4(tint, pow(1. - p.y, 1.8) * max(0., rays) * on * .75);
        }`,
    });
    return [shape, sparks, ring, shaft];
  }, [i, r, h, colour]);
  useEffect(() => () => { shape.dispose(); sparks.dispose(); ring.dispose(); shaft.dispose(); }, [shape, sparks, ring, shaft]);
  useFrame(({ gl, camera, clock }) => {
    const age = growth.age(i), t = calm() ? 1 : clock.elapsedTime;
    for (const m of [sparks, ring, shaft]) { m.uniforms.age.value = age; m.uniforms.time.value = t + i * 3; }
    sparks.uniforms.size.value = gl.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} material={ring} renderOrder={1} raycast={() => null}><planeGeometry args={[r * 4.6, r * 4.6]} /></mesh>
      <mesh position-y={(h + 1.5) / 2} material={shaft} renderOrder={5} raycast={() => null}><cylinderGeometry args={[r * 1.45, r * 1.12, h + 1.5, 40, 1, true]} /></mesh>
      <points geometry={shape} material={sparks} renderOrder={6} frustumCulled={false} raycast={() => null} />
    </>
  );
}

/** Puts something at a place and grows it. `twist` is how far it turns on the way up. */
export function Growing({ growth, i, at, r, h, colour, twist = 0, children }: { growth: Growth; i: number; at: [number, number]; r: number; h: number; colour: string; twist?: number; children: ReactNode }) {
  const body = useRef<Group>(null);
  useFrame(() => {
    const up = growth.up(i), g = body.current!, wide = 0.45 + 0.55 * Math.min(1, up * 1.4);
    g.visible = up > 0;
    g.scale.set(wide, Math.max(0.001, up), wide);
    g.rotation.y = (up - 1) * twist;
  });
  return (
    <group position={[at[0], 0, at[1]]}>
      <group ref={body} visible={false}>{children}</group>
      <Spell growth={growth} i={i} r={r} h={h} colour={colour} />
    </group>
  );
}
