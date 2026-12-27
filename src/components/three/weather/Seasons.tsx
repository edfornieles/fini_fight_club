/** The time of year: petals, dandelion seeds or leaves coming down. And for a few nights, fireworks, or little lights strung between the trees. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, type Group, InstancedMesh, MeshBasicMaterial, Object3D, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import { cards, type Time, rgb, useDrawn } from "./kit";

export type Falling = "petal" | "seed" | "leaf";
const COLOURS: Record<Falling, [string, string, string]> = {
  petal: ["#ffd3e2", "#ffb3cd", "#fff3f7"], seed: ["#ffffff", "#fff8e4", "#ffffff"], leaf: ["#f2a03d", "#d9572f", "#f5cc4f"],
};
/** One of them, drawn on a card: the same picture whether it is falling or on the end of somebody's nose. */
const PICTURE = /* glsl */ `
vec4 petal(vec2 p, vec3 a, vec3 b){ p.y += .08; float w = .62 * sqrt(max(0., 1. - p.y * p.y)) * (.62 + p.y * .45); float d = w - abs(p.x) - smoothstep(.12, 0., abs(p.x)) * smoothstep(.6, 1., p.y) * .3;
  return vec4(mix(b, a, smoothstep(-1., .5, p.y)), smoothstep(0., .07, d)); }
vec4 leaf(vec2 p, vec3 a, vec3 b){ float w = .58 * pow(max(0., 1. - p.y * p.y), .8) * (1. - p.y * .3); float vein = smoothstep(.05, .015, abs(p.x)) + smoothstep(.05, .0, abs(fract((p.y - abs(p.x) * .8) * 3.2) - .5) - .02) * .4;
  float stem = smoothstep(.05, .02, abs(p.x)) * step(p.y, -.8);
  return vec4(mix(mix(a, b, smoothstep(-.6, .7, p.x + p.y * .5)), b * .72, clamp(vein, 0., 1.) * .5), max(stem, smoothstep(0., .05, w - abs(p.x)))); }
vec4 seedling(vec2 p, vec3 a){ vec2 q = p - vec2(0., .35); float r = length(q), an = atan(q.x, -q.y); float hairs = smoothstep(.55, 1., cos(an * 11.)) * smoothstep(.62, .5, r) * step(.0, r);
  float fluff = max(hairs * .85, smoothstep(.6, .1, r) * .32); float stem = smoothstep(.045, .015, abs(p.x)) * step(p.y, .35) * step(-.75, p.y); float pip = smoothstep(.14, .08, length((p - vec2(0., -.78)) * vec2(1.7, 1.)));
  return vec4(mix(a, vec3(.86, .76, .56), max(pip, stem * .4)), max(fluff, max(stem * .7, pip))); }`;
const pick = (k: Falling) => (k === "petal" ? "petal(p, uA, uB)" : k === "leaf" ? "leaf(p, uA, uB)" : "seedling(p, uA)");

/** `gust` is how hard it is blowing, 0 to 1. `dim` is what the light does to them. */
export function Drift({ kind, time, gust, count, dim }: { kind: Falling; time: Time; gust: { value: number }; count: number; dim: string }) {
  const g = useDrawn(() => cards(count, 17), [count]), blown = useMemo(() => ({ value: 0 }), []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: time, uBlown: blown, uA: { value: rgb(COLOURS[kind][0]) }, uB: { value: rgb(COLOURS[kind][1]) }, uC: { value: rgb(COLOURS[kind][2]) }, uDim: { value: rgb(dim) } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uBlown; varying vec2 vUv; varying float vPick, vA;
      void main(){
        float fall = ${kind === "seed" ? "-.035" : kind === "leaf" ? ".085" : ".06"} * (.7 + seed.w * .6), life = fract(seed.y ${kind === "seed" ? "- fall" : "+ fall"} * uTime * ${kind === "seed" ? "-1." : "1."});
        float up = ${kind === "seed" ? "life" : "1. - life"};
        vec3 p = vec3(fract(seed.x + uTime * .012 + uBlown * .5) * 8. - 4., -.05 + up * 4.6, 2.2 - seed.z * 6.5);
        float swing = uTime * (1. + seed.w) + seed.x * 40.;
        p.x += sin(swing) * ${kind === "leaf" ? ".34" : ".22"}; p.y += abs(cos(swing)) * ${kind === "leaf" ? ".12" : ".05"};
        // It turns as it swings, so it shows its edge, then its face.
        vec2 q = vec2(position.x, position.y - .5) * (${kind === "seed" ? ".25" : kind === "leaf" ? ".17" : ".145"} * (.7 + seed.w * .6));
        float roll = ${kind === "seed" ? "sin(swing) * .3" : "sin(swing) * .9 + seed.x * 6."}, tip = ${kind === "seed" ? "1." : "cos(uTime * (1.3 + seed.w * 1.4) + seed.z * 30.)"};
        q.x *= tip; q = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * q;
        vec4 e = modelViewMatrix * vec4(p, 1.); e.xy += q;
        vUv = uv; vPick = seed.w; vA = smoothstep(0., .06, life) * smoothstep(1., .92, life) * smoothstep(1.2, 2.2, -e.z);
        gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `varying vec2 vUv; varying float vPick, vA; uniform vec3 uA, uB, uC, uDim; ${PICTURE}
      void main(){ vec2 p = vUv * 2. - 1.; vec4 c = ${pick(kind)}; c.rgb = mix(c.rgb, c.rgb * uC * 1.15, step(.6, vPick) * ${kind === "leaf" ? ".75" : "0."}); if (c.a * vA < .02) discard; gl_FragColor = vec4(c.rgb * uDim, c.a * vA); }`,
  }), [kind, time, blown, dim]);
  useFrame((_, dt) => { blown.value += Math.min(dt, 0.05) * gust.value * 0.42; });
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} renderOrder={4} />;
}

/** The one that lands on a nose. `at` is where it is, and `turn` how it is lying. */
export function OnTheNose({ kind, at }: { kind: Falling; at: MutableRefObject<{ at: Vector3; turn: number; size: number }> }) {
  const group = useRef<Group>(null);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, uniforms: { uA: { value: rgb(COLOURS[kind][0]) }, uB: { value: rgb(COLOURS[kind][1]) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vUv; uniform vec3 uA, uB; ${PICTURE} void main(){ vec2 p = vUv * 2. - 1.; vec4 c = ${pick(kind)}; if (c.a < .02) discard; gl_FragColor = c; }`,
  }), [kind]);
  useFrame(({ camera }) => {
    const g = group.current!, a = at.current;
    g.visible = a.size > 0.01;
    g.position.copy(a.at);
    g.quaternion.copy(camera.quaternion);
    g.rotateZ(a.turn);
    g.scale.setScalar(a.size);
  });
  return <group ref={group} visible={false}><mesh material={m} raycast={() => null} renderOrder={12}><planeGeometry args={[0.24, 0.24]} /></mesh></group>;
}

const SHELLS = 7, SPARKS = 130, EVERY = 6.3;
/** Fireworks behind the trees. `onBang` hears each one, with where it is. */
export function Fireworks({ time, onBang }: { time: Time; onBang?: (at: Vector3, big: number) => void }) {
  const spots = useMemo(() => { const r = createRng(2027); return Array.from({ length: SHELLS }, (_, i) => ({ after: (i / SHELLS) * EVERY + r.next() * 0.35, big: 0.7 + r.next() * 0.6, seed: r.next() * 50 })); }, []);
  const tall = useMemo(() => ({ value: 800 }), []);
  const g = useDrawn(() => {
    const r = createRng(9), n = SHELLS * SPARKS, dir = new Float32Array(n * 3), of = new Float32Array(n * 4), g = new BufferGeometry();
    for (let i = 0; i < n; i++) {
      const s = spots[Math.floor(i / SPARKS)], z = r.next() * 2 - 1, a = r.next() * Math.PI * 2, k = Math.sqrt(1 - z * z), hard = Math.floor(i / SPARKS) % 3 === 1 ? 1 : 0.55 + r.next() * 0.45; // some are a clean ring of a ball, some are full
      dir.set([Math.cos(a) * k * hard, z * hard, Math.sin(a) * k * hard], i * 3);
      of.set([s.after, s.big, s.seed, r.next()], i * 4);
    }
    g.setAttribute("position", new BufferAttribute(dir, 3));
    g.setAttribute("of", new BufferAttribute(of, 4));
    return g;
  }, [spots]);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uTall: tall },
    vertexShader: `attribute vec4 of; uniform float uTime, uTall; varying vec3 vC; varying float vA;
      float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
      void main(){
        float t = uTime - of.x, turn = floor(t / ${EVERY}), u = t - turn * ${EVERY}, k = of.z + turn * 7.3;
        vec3 c = vec3(h(k) * 6. - 3., 5.1 + h(k + 1.) * 2.1, -12.);
        float rise = .9, b = max(0., u - rise);
        // Going up: a short trail. Then out, slowing in the air, and falling as they go cold.
        vec3 p = c + position * of.y * 1.9 * (1. - exp(-b * 2.6)) + vec3(0., -b * b * .32, 0.);
        if (u < rise) { float q = u / rise; p = c - vec3(sin(q * 9.) * .03, (1. - q) * (1. - q) * 5. + of.w * .5 * (1. - q), 0.); }
        vec3 one = clamp(abs(fract(h(k + 2.) + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.), two = vec3(1., .72, .3); // one clear colour each, with gold in it
        one = mix(vec3(1.), one, .8);
        vC = mix(mix(vec3(1.), one, smoothstep(0., .12, b)), two, step(.72, of.w));
        float twinkle = .65 + .35 * sin(uTime * 26. + of.w * 60.);
        vA = (t < 0.) ? 0. : u < rise ? .35 * step(of.w, .25) : (.45 + .75 * smoothstep(0., .5, b)) * exp(-b * .95) * mix(1., twinkle, smoothstep(.6, 1.6, b)) * smoothstep(3.4, 2.4, b);
        vec4 e = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * e;
        gl_PointSize = (u < rise ? .1 : .15 * (1. + .5 * of.w) * exp(-b * .2)) * uTall * projectionMatrix[1][1] / -e.z;
      }`,
    fragmentShader: "varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .0, r); gl_FragColor = vec4(mix(vC, vec3(1.), smoothstep(.3, 0., r) * .3 * vA), a * vA); }",
  }), [time]);
  useFrame(({ gl }) => { tall.value = gl.domElement.height * 0.5; });
  const was = useRef(0), at = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const t = time.value, h = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
    for (const s of spots) {
      const now = (t - s.after - 0.9) / EVERY, then = (was.current - s.after - 0.9) / EVERY;
      if (Math.floor(now) > Math.floor(then) && now >= 0) { const k = s.seed + Math.floor(now) * 7.3; onBang?.(at.set(h(k) * 6 - 3, 5.1 + h(k + 1) * 2.1, -12), s.big); }
    }
    was.current = t;
  });
  return <points geometry={g} material={m} frustumCulled={false} raycast={() => null} />;
}

const BULBS = ["#ffd36b", "#ff8f8f", "#8fe0ff", "#a8f0a0", "#ffb0e0"];
/** Coloured bulbs on a wire, tree to tree. `bright` is 1 at night. */
export function StringLights({ time, bright }: { time: Time; bright: number }) {
  const spans = useMemo(() => [[-3.7, 3.15, -1.75, 2.7, -2.4], [-1.75, 2.7, 0.1, 2.85, -2.7], [0.1, 2.85, 1.9, 2.65, -2.7], [1.9, 2.65, 3.9, 3.2, -2.4]].map(([x, y, X, Y, z]) => new CatmullRomCurve3([new Vector3(x, y, z), new Vector3((x + X) / 2, (y + Y) / 2 - 0.42, z + 0.1), new Vector3(X, Y, z)])), []);
  const wire = useDrawn(() => new MeshBasicMaterial({ color: "#3f4a45", toneMapped: false }), []);
  const tubes = useMemo(() => spans.map((c) => new TubeGeometry(c, 20, 0.011, 5)), [spans]);
  const lamps = useMemo(() => {
    const at = spans.flatMap((c) => [0.12, 0.31, 0.5, 0.69, 0.88].map((u) => c.getPoint(u))), o = new Object3D(), c = new Color();
    const mesh = new InstancedMesh(new SphereGeometry(0.058, 12, 9), new MeshBasicMaterial({ toneMapped: false }), at.length);
    at.forEach((p, i) => { p.y -= 0.075; o.position.copy(p); o.scale.set(1, 1.25, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(BULBS[i % BULBS.length])); });
    mesh.raycast = () => {};
    const halo = new BufferGeometry().setFromPoints(at);
    halo.setAttribute("tint", new BufferAttribute(new Float32Array(at.flatMap((_, i) => rgb(BULBS[i % BULBS.length]).toArray())), 3));
    return { bulbs: mesh, halo, at };
  }, [spans]);
  const c = useMemo(() => new Color(), []), tall = useMemo(() => ({ value: 800 }), []);
  const shine = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uTall: tall, uB: { value: bright } },
    vertexShader: "attribute vec3 tint; uniform float uTime, uTall; varying vec3 vC; void main(){ vC = tint * (.72 + .28 * sin(uTime * 1.7 + position.x * 5.)); vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = .8 * uTall * projectionMatrix[1][1] / -e.z; }",
    fragmentShader: "uniform float uB; varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC, pow(max(0., 1. - r), 2.6) * .75 * uB); }",
  }), [time, bright]);
  useFrame(({ gl }) => {
    lamps.at.forEach((_, i) => {
      const on = 0.72 + 0.28 * Math.sin(time.value * 1.7 + i * 2.1);
      lamps.bulbs.setColorAt(i, c.set(BULBS[i % BULBS.length]).lerp(WHITE, 0.25 * bright * on));
    });
    lamps.bulbs.instanceColor!.needsUpdate = true;
    tall.value = gl.domElement.height * 0.5;
  });
  return <>{tubes.map((t, i) => <mesh key={i} geometry={t} material={wire} raycast={() => null} />)}<primitive object={lamps.bulbs} /><points geometry={lamps.halo} material={shine} raycast={() => null} /></>;
}
const WHITE = new Color("#ffffff");
