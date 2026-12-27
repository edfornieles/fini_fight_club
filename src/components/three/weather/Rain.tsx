/**
 * A rainy place: drifting cloud, falling rain at three distances, splashes, puddles you can jump in
 * and a big leaf to stand under. The graphics chip moves nearly all of it, so it costs little:
 * the drops, splashes and ripples are worked out from the time alone, with nothing to update per drop.
 *
 * Colours in these shaders are written as they should look on screen.
 */
import { forwardRef, type MutableRefObject, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry,
  type InstancedMesh, type Mesh, MeshLambertMaterial, Object3D, ShaderMaterial, SRGBColorSpace, TubeGeometry, Vector3, Vector4,
} from "three";
import { createRng } from "../../../game/rng";
import type { DayPhase } from "../../../lib/daylight";

const TINT: Record<DayPhase, { shade: string; high: string; low: string; drop: string; mist: string; pool: string; sky: string }> = {
  day: { shade: "#95b1c4", high: "#8398ae", low: "#dbe6ea", drop: "#f3fbff", mist: "#e4eff0", pool: "#4d7a8c", sky: "#e2eff4" },
  dusk: { shade: "#a3a4cf", high: "#7a789e", low: "#f0c9b6", drop: "#fff1ea", mist: "#ecd3cf", pool: "#6d6f92", sky: "#f7d6c4" },
  night: { shade: "#8fa0c4", high: "#1c2a55", low: "#4a639c", drop: "#c6d8ff", mist: "#7f96cc", pool: "#22386a", sky: "#7f9be0" },
};
/** How much a rainy day dims the painting behind it. */
export const rainShade = (phase: DayPhase) => TINT[phase].shade;

/** What keeps the rain off: a disc in the world (x, y, z, radius). */
export type Shelter = Vector4;
type Time = { value: number };

const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;

const rgb = (c: string) => { const o = { r: 0, g: 0, b: 0 }; new Color(c).getRGB(o, SRGBColorSpace); return new Vector3(o.r, o.g, o.b); };
const seeds = (n: number, seed: number) => {
  const rng = createRng(seed), a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = rng.next();
  return new InstancedBufferAttribute(a, 4);
};
/** Many copies of one flat card. */
function cards(n: number, seed: number) {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("seed", seeds(n, seed));
  g.instanceCount = n;
  return g;
}
function useDrawn<T extends { dispose(): void }>(make: () => T, on: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const it = useMemo(make, on);
  useEffect(() => () => it.dispose(), [it]);
  return it;
}

/* ------------------------------------------------------------------ the sky */
function Overcast({ time, phase }: { time: Time; phase: DayPhase }) {
  const t = TINT[phase];
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uHigh: { value: rgb(t.high) }, uLow: { value: rgb(t.low) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uHigh, uLow; ${NOISE}
      void main(){
        // Heaps of cloud in rows, the near ones bigger and higher. Each is lit along its crown and dark in the belly.
        float up = smoothstep(.1, .42, vUv.y);
        vec3 c = mix(uLow, uHigh, up * .8);
        for (int i = 0; i < 5; i++) {
          float k = float(i), size = 124. - k * 17., base = .085 + k * .048;
          float x = vUv.x * size + uTime * (.012 + k * .007) * 2. + k * 17.3;
          float heap = fbm(vec2(x * .55, k * 5.)) * .105 + abs(sin(x * 1.9 + noise(vec2(x, k)) * 3.)) * .015 + noise(vec2(x * 3.3, k)) * .01;
          float above = base + heap - vUv.y;                            // how far below its crown this point is
          float body = smoothstep(0., .0025, above);
          float depth = clamp(above / .085, 0., 1.);
          vec3 crown = mix(uLow, vec3(1.), .4 - k * .06), belly = mix(uHigh, uLow, .3 - k * .075);
          float dab = (noise(vec2(x * 2.6, vUv.y * 130.)) - .5) * .16;
          c = mix(c, mix(crown, belly, smoothstep(0., .8, depth + dab)), body * (.92 - depth * .12));
        }
        gl_FragColor = vec4(c, smoothstep(.0, .2, vUv.y));
      }`,
  }), [phase, time]);
  return <mesh position={[0, 12.6, -31]} material={m} raycast={() => null}><planeGeometry args={[136, 26]} /></mesh>;
}

function Mist({ time, phase }: { time: Time; phase: DayPhase }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time, uC: { value: rgb(TINT[phase].mist) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uC; ${NOISE}
      void main(){
        float n = fbm(vec2(vUv.x * 9. + uTime * .05, vUv.y * 2.4 - uTime * .02));
        float a = smoothstep(0., .28, vUv.y) * (1. - smoothstep(.3, 1., vUv.y)) * (.25 + n * .95);
        gl_FragColor = vec4(uC, a * .62);
      }`,
  }), [phase, time]);
  return (
    <>
      <mesh position={[0, 1.7, -10.6]} material={m} raycast={() => null}><planeGeometry args={[46, 4.6]} /></mesh>
      <mesh position={[5, 0.95, -4.3]} material={m} raycast={() => null}><planeGeometry args={[40, 2.3]} /></mesh>
    </>
  );
}

/* ----------------------------------------------------------------- the rain */
function Drops({ time, shelter, phase, count }: { time: Time; shelter: Shelter; phase: DayPhase; count: number }) {
  const g = useDrawn(() => cards(count, 21), [count]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uTime: time, uShelter: { value: shelter }, uC: { value: rgb(TINT[phase].drop) }, uNight: { value: phase === "night" ? 0.7 : 1 } },
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec4 uShelter; varying vec2 vUv; varying float vA;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        // Three in five fall far away as a fine veil, a few very close and soft, the rest around the Fini.
        float veil = step(seed.w, .56), close = step(.965, seed.w), H = 8.5;
        float speed = mix(9.2, 11.5, seed.z), fall = seed.y * H * 3. + uTime * speed, trip = floor(fall / H);
        float y = H - mod(fall, H);
        float x = h1(seed.x * 91.7 + trip * 3.1) - .5, z = h1(seed.z * 47.3 + trip * 7.7);
        vec3 p = mix(vec3(x * 7.6, y, 2.6 - z * 5.6), vec3(x * 19., y, -3.2 - z * 7.), veil);
        p = mix(p, vec3(x * 2.4, y, 3.7 + z * .8), close);
        float lean = .085 + .03 * sin(uTime * .37);
        p.x += (y - 1.) * lean;
        vA = mix(mix(.95, .62, veil), .3, close) * (.65 + .35 * seed.x) * smoothstep(H, H - 1.2, y);
        float len = mix(mix(.34, .52, veil), .62, close) * (.75 + .5 * seed.z), wide = mix(mix(.0125, .02, veil), .026, close);
        vec3 along = normalize(vec3(lean, 1., 0.)), side = normalize(cross(along, cameraPosition - p));
        bool dry = p.y < uShelter.y && distance(p.xz, uShelter.xz) < uShelter.w;
        vUv = uv;
        gl_Position = dry ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p + along * position.y * len + side * position.x * wide, 1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying float vA; uniform vec3 uC; uniform float uNight;
      void main(){ float edge = 1. - abs(vUv.x - .5) * 2.; gl_FragColor = vec4(uC, vA * uNight * smoothstep(0., .9, edge) * smoothstep(0., .1, vUv.y) * (1. - vUv.y * .85)); }`,
  }), [phase, time, shelter]);
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={4} />;
}

/** Where drops land: a spreading ring on the ground, and a tiny crown of droplets thrown up. Some land on the leaf. */
function Splashes({ time, shelter, phase, count }: { time: Time; shelter: Shelter; phase: DayPhase; count: number }) {
  const g = useDrawn(() => cards(count, 77), [count]);
  const both = useDrawn(() => {
    const make = (flat: boolean) => new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { uTime: time, uShelter: { value: shelter }, uC: { value: rgb(TINT[phase].drop) } },
      vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec4 uShelter; varying vec2 vUv; varying float vU, vS;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          float beat = mix(.42, .7, seed.x), k = uTime / beat + seed.y * 9., trip = floor(k), onLeaf = step(seed.w, ${flat ? "-1." : ".16"});
          float a = h1(seed.z * 71.3 + trip * 5.3), b = h1(seed.w * 39.1 + trip * 2.9);
          vec3 p = vec3((a - .5) * 6.4, .02, 2.7 - b * 5.6);
          float r = sqrt(a) * uShelter.w * .86, t = b * 6.2832;
          vec3 top = uShelter.xyz + vec3(cos(t) * r, .03 - .3 * r * r / max(.01, uShelter.w * uShelter.w), sin(t) * r);
          p = mix(p, top, onLeaf);
          bool dry = onLeaf < .5 && distance(p.xz, uShelter.xz) < uShelter.w;
          vU = fract(k); vS = seed.x; vUv = uv;
          float size = mix(.8, 1.3, seed.z);
          ${flat
            ? "vec3 q = p + vec3((uv.x - .5) * .3, 0., (uv.y - .5) * .3) * size;"
            : "vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 q = p + (side * position.x * .24 + vec3(0., position.y * .17, 0.)) * size;"}
          gl_Position = dry || uShelter.w < .01 && onLeaf > .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.);
        }`,
      fragmentShader: `varying vec2 vUv; varying float vU, vS; uniform vec3 uC;
        void main(){
          ${flat
            ? "float d = length(vUv - .5) * 2., r = .15 + vU * .75; float a = smoothstep(.13, .0, abs(d - r)) * (1. - vU) * .5;"
            : `float a = 0.;
               for (int i = 0; i < 5; i++) {
                 float s = (float(i) - 2.) * .2 + (vS - .5) * .1, v = 1.75 - abs(s) * 1.4 + fract(vS * 7. + float(i) * .37) * .5;
                 vec2 at = vec2(.5 + s * vU * 1.1, .04 + v * vU - 2. * vU * vU);
                 a += smoothstep(.062, .02, length((vUv - at) * vec2(1.4, 1.)));
               }
               a = min(1., a) * (1. - vU * vU) * .9;`}
          if (a < .01) discard;
          gl_FragColor = vec4(uC, a);
        }`,
    });
    const flat = make(true), up = make(false);
    return { flat, up, dispose: () => { flat.dispose(); up.dispose(); } };
  }, [phase, time, shelter]);
  return (
    <>
      <mesh geometry={g} material={both.flat} frustumCulled={false} raycast={() => null} renderOrder={2} />
      <mesh geometry={g} material={both.up} frustumCulled={false} raycast={() => null} renderOrder={4} />
    </>
  );
}

/* --------------------------------------------------------------- the puddles */
/** Newest big splashes: x, z, when, how hard. Shared by every puddle. */
export type Hits = Vector4[];

function Puddle({ at, size, seed, time, hits, shelter, phase, onPress }: { at: [number, number]; size: [number, number]; seed: number; time: Time; hits: Hits; shelter: Shelter; phase: DayPhase; onPress?: () => void }) {
  const t = TINT[phase];
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uSeed: { value: seed }, uHits: { value: hits }, uShelter: { value: shelter }, uDeep: { value: rgb(t.pool) }, uSky: { value: rgb(t.sky) }, uSize: { value: size } },
    vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float uTime, uSeed; uniform vec4 uHits[4], uShelter; uniform vec3 uDeep, uSky; uniform vec2 uSize; ${NOISE}
      // One layer of raindrop rings: a drop per cell, each at its own time and place.
      vec2 rings(vec2 p, float cell, float beat){
        vec2 g = p / cell, id = floor(g), sum = vec2(0.);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 c = id + vec2(float(i), float(j));
          float h = hash(c + uSeed), k = uTime / beat + h * 7., u = fract(k), trip = floor(k);
          vec2 o = c + .2 + .6 * vec2(hash(c + trip * 1.7 + uSeed), hash(c + trip * 2.3 + 9.));
          if (distance(o * cell, uShelter.xz) < uShelter.w) continue;
          vec2 d = g - o; float l = length(d), x = l - u * 1.05;
          sum += d / max(l, .001) * sin(x * 30.) * smoothstep(.17, 0., abs(x)) * (1. - u) * (1. - u);
        }
        return sum;
      }
      void main(){
        vec2 q = (vUv - .5) * 2.; float ang = atan(q.y, q.x);
        float rim = .86 + .1 * sin(ang * 2. + uSeed) + .07 * sin(ang * 3. - uSeed * 2.) + .035 * sin(ang * 7. + uSeed * 3.);
        float d = (rim - length(q)) * min(uSize.x, uSize.y) * .5;
        if (d < 0.) discard;
        vec2 n = rings(vW.xz, .34, .95) * .8 + rings(vW.xz + 3.7, .22, .7) * .5;
        n += (vec2(noise(vW.xz * 5. + uTime * .6), noise(vW.xz * 5. - uTime * .5 + 9.)) - .5) * .22;
        for (int i = 0; i < 4; i++) {
          float age = uTime - uHits[i].z; if (age < 0. || age > 2.2) continue;
          vec2 v = vW.xz - uHits[i].xy; float l = length(v), x = l - age * .95;
          n += v / max(l, .001) * sin(x * 34.) * smoothstep(.34, 0., abs(x)) * exp(-age * 1.9) * 2.6 * uHits[i].w;
        }
        // It mirrors the pale sky near its far side and shows its own depth near you.
        float far = clamp(vUv.y * .85 + .12 + n.y * .34 + (fbm(vW.xz * 1.5 + vec2(uTime * .03, uSeed)) - .5) * .5, 0., 1.);
        vec3 c = mix(uDeep, uSky, far);
        float glint = smoothstep(.5, 1.15, dot(n, normalize(vec2(-.5, .85))));
        c = mix(c, vec3(1.), glint * .8);
        c *= 1. - .34 * smoothstep(.05, .0, d);                       // a dark, wet lip
        c += .2 * smoothstep(.02, .0, abs(d - .055));                  // and a bright line just inside it
        gl_FragColor = vec4(c, smoothstep(0., .02, d) * .94);
      }`,
  }), [phase, time, seed]);
  return (
    <mesh position={[at[0], 0.012, at[1]]} rotation-x={-Math.PI / 2} material={m} renderOrder={1} raycast={onPress ? undefined : () => null} onPointerDown={onPress && ((e) => { e.stopPropagation(); onPress(); })}>
      <planeGeometry args={size} />
    </mesh>
  );
}

/* --------------------------------------------------------------- the big splash */
export type SplashApi = (at: Vector3, power: number) => void;
const N = 120, o = new Object3D(), _d = new Vector3();
const Splash = forwardRef<SplashApi, { time: Time; phase: DayPhase; hits: Hits }>(function Splash({ time, phase, hits }, api) {
  const drops = useRef<InstancedMesh>(null), sheet = useRef<Mesh>(null);
  const bits = useMemo(() => Array.from({ length: N }, () => ({ p: new Vector3(), v: new Vector3(), age: 9, life: 1, size: 0 })), []);
  const rng = useMemo(() => createRng(404), []), turn = useRef(0), born = useRef(-9), power = useRef(1), nextHit = useRef(0);
  const crown = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uU: { value: 2 }, uC: { value: rgb(TINT[phase].drop) }, uP: { value: 1 }, uSeed: { value: 0 } },
    vertexShader: `uniform float uU, uP, uSeed; varying float vH, vEdge;
      void main(){
        float a = atan(position.z, position.x), h = uv.y;
        float spikes = .55 + .3 * sin(a * 9. + uSeed) * sin(a * 4. + uSeed * 2.) + .25 * abs(sin(a * 7. - uSeed));
        float r = (.24 + .5 * (1. - pow(1. - uU, 2.2))) * (1. + h * .42), tall = 4. * uU * (1. - uU) * spikes * .62;
        vH = h; vEdge = spikes;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r * uP, h * tall * uP, sin(a) * r * uP * .82, 1.);
      }`,
    fragmentShader: "uniform float uU; uniform vec3 uC; varying float vH, vEdge; void main(){ float a = (.16 + .62 * vH * vH) * (1. - uU) * 1.25; gl_FragColor = vec4(mix(uC * .86, vec3(1.), vH), min(.9, a)); }",
  }), [phase]);
  useImperativeHandle(api, () => (at, hard) => {
    hits[nextHit.current++ % hits.length].set(at.x, at.z, time.value, hard);
    if (hard > 0.3) {
      born.current = time.value;
      power.current = 0.55 + hard * 0.5;
      sheet.current!.position.set(at.x, 0.015, at.z);
      crown.uniforms.uSeed.value = rng.next() * 6;
    }
    for (let i = 0, n = Math.round(4 + hard * 72); i < n; i++) {
      const b = bits[turn.current++ % N], a = rng.next() * 6.283, out = 0.35 + rng.next() * 1.25;
      b.p.set(at.x + Math.cos(a) * 0.2 * hard, at.y + 0.03, at.z + Math.sin(a) * 0.16 * hard);
      b.v.set(Math.cos(a) * out, 1.1 + rng.next() * 2.5, Math.sin(a) * out * 0.9).multiplyScalar(0.45 + hard * 0.62);
      b.age = 0;
      b.life = 1.5;
      b.size = (0.006 + rng.next() ** 2 * 0.02) * (0.7 + hard * 0.5);
    }
  }, [bits, crown, hits, rng, time]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), u = (time.value - born.current) / 0.52;
    sheet.current!.visible = u >= 0 && u < 1;
    crown.uniforms.uU.value = Math.min(1, Math.max(0, u));
    crown.uniforms.uP.value = power.current;
    let any = false;
    bits.forEach((b, i) => {
      if (b.age < b.life) {
        any = true;
        b.age += d;
        b.v.y -= 8.4 * d;
        b.p.addScaledVector(b.v, d);
        if (b.p.y < 0.01) b.age = b.life;
      }
      o.position.copy(b.p);
      _d.copy(b.v);
      const fast = _d.length();
      o.quaternion.setFromUnitVectors(o.up, fast > 0.01 ? _d.divideScalar(fast) : o.up); // drops stretch the way they fly
      if (b.age < b.life) o.scale.set(b.size, b.size * (1 + fast * 0.55), b.size); else o.scale.setScalar(0);
      o.updateMatrix();
      drops.current!.setMatrixAt(i, o.matrix);
    });
    drops.current!.visible = any;
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh ref={sheet} material={crown} frustumCulled={false} visible={false} raycast={() => null} renderOrder={5}><cylinderGeometry args={[1, 1, 1, 72, 5, true]} /></mesh>
      <instancedMesh ref={drops} args={[undefined, undefined, N]} frustumCulled={false} raycast={() => null} renderOrder={5}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color={TINT[phase].drop} transparent opacity={0.9} toneMapped={false} fog={false} />
      </instancedMesh>
    </>
  );
});

/* ------------------------------------------------------------------ the leaf */
/** The outline of a taro leaf: two round lobes at the stem, a soft point in front. 1 is its widest. */
const outline = (a: number) => {
  const back = Math.max(0, Math.cos(a)); // a = 0 points behind the Fini, where the notch is
  return 0.9 + 0.1 * Math.cos(2 * a) * -0.6 - 0.34 * back ** 14 + 0.13 * Math.max(0, -Math.cos(a)) ** 9 + 0.012 * Math.sin(a * 11);
};
export function leafShape() {
  const R = 14, A = 72, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= R; i++)
    for (let j = 0; j <= A; j++) {
      const a = (j / A) * Math.PI * 2, r = (i / R) * outline(a), x = Math.sin(a) * r, z = -Math.cos(a) * r, q = i / R;
      const veins = Math.abs(Math.sin(a * 3.5)) * 0.045 * q * (1 - q * 0.4), crease = -0.075 * Math.exp(-((x * 7) ** 2)) * q;
      pos.push(x, 0.02 - 0.3 * r * r - 0.12 * r ** 6 + veins + crease + Math.sin(a * 5) * 0.03 * q ** 4, z);
      uv.push(0.5 + x * 0.48, 0.5 - z * 0.44);
      if (i < R && j < A) { const k = i * (A + 1) + j; idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function paintLeaf() {
  const c = document.createElement("canvas"), S = (c.width = c.height = 512), g = c.getContext("2d")!, rng = createRng(9), mid = S / 2;
  const f = g.createRadialGradient(mid, mid, 10, mid, mid, mid);
  f.addColorStop(0, "#c5ea86");
  f.addColorStop(0.35, "#8fcf5e");
  f.addColorStop(0.8, "#5fb052");
  f.addColorStop(1, "#7cc45c");
  g.fillStyle = f;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) { // brush dabs, so it belongs in the painted meadow
    const a = rng.range(0, 6.283), r = rng.range(20, mid);
    g.globalAlpha = 0.1;
    g.fillStyle = rng.next() < 0.5 ? "#d8f08c" : "#3f9450";
    g.beginPath();
    g.ellipse(mid + Math.cos(a) * r, mid + Math.sin(a) * r, rng.range(9, 30), rng.range(3, 8), a, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.lineCap = "round";
  const vein = (a: number, len: number, w: number) => {
    const x = mid + Math.cos(a) * len, y = mid + Math.sin(a) * len;
    g.strokeStyle = "#dcf5a6";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(mid, mid);
    g.quadraticCurveTo(mid + Math.cos(a - 0.14) * len * 0.55, mid + Math.sin(a - 0.14) * len * 0.55, x, y);
    g.stroke();
    for (let k = 1; k < 3; k++) for (const s of [-1, 1]) {
      const l = len * (0.36 + k * 0.17), bx = mid + Math.cos(a - 0.06) * l, by = mid + Math.sin(a - 0.06) * l;
      g.lineWidth = w * 0.34;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx + Math.cos(a + s * 0.62) * len * 0.15, by + Math.sin(a + s * 0.62) * len * 0.15);
      g.stroke();
    }
  };
  for (let i = 0; i < 9; i++) if (i !== 0) vein(-Math.PI / 2 + (i / 9) * Math.PI * 2, mid * 0.92, 5);
  vein(Math.PI / 2, mid * 0.95, 9);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export type LeafPose = {
  /** Where the stem is held, in the world. */
  grip: Vector3;
  /** The middle of the leaf, measured from the grip. */
  over: Vector3;
  /** Half its width. */
  radius: number;
  /** Drawn at all: it grows in and shrinks away. */
  shown: boolean;
};
/** A leaf big enough to stand under. It has weight: it trails behind the paw, flops on a landing and drips from its rim. */
export function Leaf({ pose, shelter, time, phase }: { pose: MutableRefObject<LeafPose>; shelter: Shelter; time: Time; phase: DayPhase }) {
  const top = useRef<Group>(null), stem = useRef<Mesh>(null), drips = useRef<InstancedMesh>(null);
  const shape = useDrawn(leafShape, []), paint = useDrawn(paintLeaf, []);
  const skin = useDrawn(() => new MeshLambertMaterial({ map: paint, emissiveMap: paint, emissive: new Color(phase === "night" ? "#2c4a5c" : "#6f8f62"), side: DoubleSide }), [paint, phase]);
  const st = useRef({ grow: 0, at: new Vector3(), was: new Vector3(), sway: new Vector3(), swing: new Vector3(), flop: 1, flopping: 0, ready: false, stemAt: new Vector3(9, 9, 9), radius: 1 }).current;
  const rim = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ a: 0.5 + (i / 11) * 5.4, beat: 1.1 + ((i * 7) % 5) * 0.31, off: (i * 0.37) % 1, y: 0 })), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), p = pose.current, t = time.value;
    st.grow += ((p.shown ? 1 : 0) - st.grow) * Math.min(1, d * 7);
    const s = st.grow < 0.02 ? 0 : st.grow;
    top.current!.visible = stem.current!.visible = drips.current!.visible = s > 0;
    shelter.w = s * p.radius * 0.97;
    if (!s) return;
    if (!st.ready) { st.at.copy(p.grip).add(p.over); st.was.copy(st.at); st.ready = true; }
    // It follows the paw on a soft spring, so quick moves make it swing.
    _a.copy(p.grip).add(p.over);
    st.at.lerp(_a, 1 - Math.exp(-17 * d));
    st.at.y = Math.max(st.at.y, _a.y - 0.05); // but never down onto its hat
    _b.copy(st.at).sub(st.was).divideScalar(Math.max(d, 0.001));
    st.was.copy(st.at);
    const wind = Math.sin(t * 1.3) * 0.028 + Math.sin(t * 2.9) * 0.012;
    for (const k of ["x", "z"] as const) {
      const want = -_b[k] * 0.16 + (k === "x" ? wind : 0);
      st.swing[k] += ((want - st.sway[k]) * 90 - st.swing[k] * 9) * d;
      st.sway[k] = Math.max(-0.5, Math.min(0.5, st.sway[k] + st.swing[k] * d));
    }
    // Falling pushes the rim up; landing drops it again.
    st.flopping += ((1 + Math.max(-0.7, Math.min(1.5, _b.y * 0.34)) - st.flop) * 130 - st.flopping * 8.5) * d;
    st.flop = Math.max(-0.35, Math.min(1.35, st.flop + st.flopping * d));
    st.radius = p.radius;
    top.current!.position.copy(st.at);
    top.current!.rotation.set(-0.13 - st.sway.z, 0.12, st.sway.x - 0.05);
    top.current!.scale.set(p.radius * s, p.radius * s * st.flop, p.radius * s);
    shelter.set(st.at.x, st.at.y, st.at.z, shelter.w);

    if (st.stemAt.distanceToSquared(_a.copy(st.at).sub(p.grip)) > 0.00004) { // the stem bends to reach the leaf
      st.stemAt.copy(_a);
      const out = p.over.x < 0 ? 1 : p.over.x > 0 ? -1 : 0, bow = Math.min(0.24, Math.abs(p.over.x) * 0.5);
      stem.current!.geometry.dispose();
      stem.current!.geometry = new TubeGeometry(new CatmullRomCurve3([
        new Vector3(-_a.x * 0.1, -0.2, -0.02), new Vector3(), new Vector3(_a.x * 0.12 + out * bow * 0.7, _a.y * 0.42, _a.z * 0.2), new Vector3(_a.x * 0.45 + out * bow * 0.6, _a.y * 0.8, _a.z * 0.6), _a.clone(),
      ]), 22, 0.021, 7);
    }
    stem.current!.position.copy(p.grip);

    top.current!.updateMatrixWorld();
    rim.forEach((r, i) => { // a bead gathers on the rim, lets go, and falls
      const u = (t / r.beat + r.off) % 1, edge = outline(r.a) * 0.99;
      _a.set(Math.sin(r.a) * edge, 0.02 - 0.3 * edge * edge - 0.12 * edge ** 6 - 0.01, -Math.cos(r.a) * edge).applyMatrix4(top.current!.matrixWorld);
      const hang = 0.45, fall = Math.max(0, u - hang) * r.beat;
      if (u < hang) r.y = _a.y;
      o.position.set(_a.x, r.y - 4.4 * fall * fall, _a.z);
      const size = 0.0125 * Math.min(1, u / 0.3);
      o.quaternion.identity();
      if (o.position.y > 0.02) o.scale.set(size, size * (1.15 + fall * 4), size); else o.scale.setScalar(0);
      o.updateMatrix();
      drips.current!.setMatrixAt(i, o.matrix);
    });
    drips.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={top}><mesh geometry={shape} material={skin} castShadow raycast={() => null} /></group>
      <mesh ref={stem} castShadow raycast={() => null}><meshLambertMaterial color="#8dbf58" emissive="#3c5a2c" /></mesh>
      <instancedMesh ref={drips} args={[undefined, undefined, 11]} frustumCulled={false} raycast={() => null} renderOrder={5}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial color={TINT[phase].drop} transparent opacity={0.92} toneMapped={false} fog={false} />
      </instancedMesh>
    </>
  );
}
const _a = new Vector3(), _b = new Vector3();

/** Everything that rains. `puddle` is the one to jump in; the others are only there to look wet. */
export const Rain = forwardRef<SplashApi, { phase: DayPhase; shelter: Shelter; time: Time; puddle: { at: [number, number]; size: [number, number] }; onPuddle?: () => void; calm?: boolean }>(
  function Rain({ phase, shelter, time, puddle, onPuddle, calm = false }, api) {
    const hits = useMemo<Hits>(() => Array.from({ length: 4 }, () => new Vector4(0, 0, -9, 0)), []);
    useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
    const pool = { time, hits, shelter, phase };
    return (
      <>
        <Overcast time={time} phase={phase} />
        <Mist time={time} phase={phase} />
        <Puddle at={[-2.0, -1.9]} size={[1.7, 0.95]} seed={2.2} {...pool} />
        <Puddle at={[2.1, -1.1]} size={[1.5, 0.8]} seed={4.9} {...pool} />
        <Puddle at={[-1.15, 1.75]} size={[0.8, 0.42]} seed={7.4} {...pool} />
        <Puddle at={puddle.at} size={puddle.size} seed={1.1} onPress={onPuddle} {...pool} />
        <Splashes time={time} shelter={shelter} phase={phase} count={calm ? 40 : 110} />
        <Drops time={time} shelter={shelter} phase={phase} count={calm ? 260 : 760} />
        <Splash ref={api} time={time} phase={phase} hits={hits} />
      </>
    );
  },
);
