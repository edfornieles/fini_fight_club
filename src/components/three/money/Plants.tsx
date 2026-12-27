/** The garden a price grows. Seven plants for the last seven days, today's right beside the Finiboo. They are springy, living things:
 *  they shoot up, bud, open, bow in the wind, hang their heads, and can be lifted, watered and tickled. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, type Mesh, ShaderMaterial, type Vector3 } from "three";
import type { DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { FLAT, rgb, type Time, useDrawn } from "../weather/kit";
import { type Day, FEELS, litBy, type Money } from "./moods";

type Kind = { petals: number; long: number; wide: number; cup: number; colours: [tip: string, root: string, eye: string]; rows: number };
/** Old garden favourites. `cup` is how far open it ever gets: a tulip never lies flat. */
const KINDS: Kind[] = [
  { petals: 13, long: 0.2, wide: 0.07, cup: 1.45, colours: ["#ffffff", "#ffe9f1", "#ffc53d"], rows: 1 },
  { petals: 6, long: 0.24, wide: 0.17, cup: 0.62, colours: ["#ff8fae", "#ff4f7d", "#ffe08a"], rows: 1 },
  { petals: 9, long: 0.2, wide: 0.12, cup: 1.25, colours: ["#c9b0ff", "#8d6cf0", "#fff0b5"], rows: 2 },
  { petals: 7, long: 0.21, wide: 0.16, cup: 1.05, colours: ["#ffb27a", "#ff7a4d", "#7a3d2b"], rows: 1 },
  { petals: 11, long: 0.19, wide: 0.1, cup: 1.3, colours: ["#9fd4ff", "#5b93ee", "#fff6d0"], rows: 2 },
  { petals: 6, long: 0.24, wide: 0.16, cup: 0.7, colours: ["#fff0a0", "#ffc13d", "#ff9d3d"], rows: 1 },
  { petals: 15, long: 0.27, wide: 0.1, cup: 1.38, colours: ["#ffd84a", "#ff9f1f", "#7b4a2a"], rows: 2 }, // today's: a sunflower, the one the widget has always held
];
const STEM = 0, LEAF = 1, PETAL = 2, EYE = 3;

/** One plant, as the shader likes it: every point knows which part it is and where along that part it sits. */
function plant(k: Kind, seed: number) {
  const at: number[] = [], part: number[] = [], spin: number[] = [], idx: number[] = [];
  let n = 0;
  const grid = (nu: number, nv: number, put: (u: number, v: number) => [number, number, number, number, number]) => {
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, p, a] = put(i / nu, j / nv); at.push(x, y, z); part.push(p); spin.push(a); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = n + i * (nv + 1) + j; idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    n += (nu + 1) * (nv + 1);
  };
  grid(18, 7, (u, v) => [u, 0.024 - 0.009 * u, 0, STEM, v * Math.PI * 2]);
  [0.16, 0.3, 0.46, 0.6].forEach((up, i) => grid(8, 4, (u, v) => [u, v * 2 - 1, up, LEAF, i * 2.5 + seed]));
  for (let r = 0; r < k.rows; r++) for (let i = 0; i < k.petals; i++) grid(7, 4, (u, v) => [u, v * 2 - 1, r, PETAL, ((i + r * 0.5) / k.petals) * Math.PI * 2]);
  grid(6, 14, (u, v) => [u, 0, 0, EYE, v * Math.PI * 2]);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("part", new BufferAttribute(new Float32Array(part), 1));
  g.setAttribute("spin", new BufferAttribute(new Float32Array(spin), 1));
  g.setIndex(idx);
  return g;
}

const VERTEX = `attribute float part, spin; uniform float uTall, uDroop, uSide, uOpen, uSize, uLong, uWide, uCup, uTime, uSeed, uGust, uLost;
  varying vec3 vN; varying vec4 vP; varying float vUp;
  void main(){
    float s = part < .5 ? position.x : part < 1.5 ? position.z : 1.;
    // Up the stem in small steps, each a little more bent than the last: a bend, not a hinge.
    vec3 p = vec3(0.), T = vec3(0., 1., 0.); float side = 0., fwd = 0.;
    float air = sin(uTime * 1.25 + uSeed * 5.) * .07 + sin(uTime * 2.9 + uSeed * 9.) * .025;
    float blow = uGust * (.75 + .3 * sin(uTime * 4.6 - uSeed) + .1 * sin(uTime * 11. + uSeed * 3.));
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + .5) / 12.; if (k > s) break;
      side = (uSide * k * k + air * k + blow * k * .95) * 1.; fwd = uDroop * (.18 * k + .82 * k * k * k);
      T = normalize(vec3(sin(side) * cos(fwd), cos(side) * cos(fwd), sin(fwd)));
      p += T * uTall / 12.;
    }
    vec3 F = normalize(vec3(0., 0., 1.) - T * T.z), R = cross(T, F);              // F faces you, R is to the side
    vec3 N = F; float up = 0.;
    if (part < .5) { vec3 out_ = cos(spin) * F + sin(spin) * R; p += out_ * position.y * (.7 + uSize * .4); N = out_; up = s; }
    else if (part < 1.5) {
      float u = position.x, w = position.y, big = .34 * uSize * (1.15 - s * .7) * smoothstep(0., .25, uTall);
      vec3 out_ = cos(spin) * F + sin(spin) * R, across = cross(T, out_);
      float hang = .35 + min(max(uDroop, 0.), 1.4) * .34;
      p += out_ * u * big + T * big * (u * .75 - u * u * hang) + across * w * big * .3 * sin(3.1416 * pow(u, .75)) + T * abs(w) * big * .07;
      N = normalize(T - out_ * (.75 - 2. * u * hang) * .6 - across * w * .5); up = u;
    } else {
      // The head: it looks out at you when it is well, and at the ground when it is not.
      vec3 A = normalize(F * .9 + T * .5), E1 = normalize(cross(A, vec3(1., 0., .0001))), E2 = cross(A, E1);
      E1 = -E1; float gone = step(1. - uLost, fract(spin * 1.7 + uSeed * .37 + position.z * .43));
      if (part < 2.5) {
        float u = position.x, w = position.y, phi = mix(.1, uCup, clamp(uOpen, 0., 1.15)) - position.z * .32, len = uLong * uSize * mix(.72, 1., uOpen) * (1. - gone * .999);
        vec3 rad = cos(spin) * E1 + sin(spin) * E2, dir = sin(phi) * rad + cos(phi) * A, nor = -cos(phi) * rad + sin(phi) * A, across = cross(dir, nor);
        float shape = pow(u, .55) * sqrt(max(0., 1. - pow(u, 3.2))) * 1.12;
        p += rad * .045 * uSize + dir * u * len + across * w * uWide * uSize * shape * (1. - gone) + nor * len * (.24 * u * u * uOpen - .13 * (1. - w * w) * u) + A * position.z * .018;
        N = normalize(nor - across * w * .55 + dir * (.1 - u * .35)); up = u;
      } else {
        float r = position.x * .088 * uSize * (.55 + .45 * uOpen); vec3 rad = cos(spin) * E1 + sin(spin) * E2;
        p += rad * r + A * (.02 + .05 * uSize * sqrt(max(0., 1. - position.x * position.x))); N = normalize(rad * position.x + A * (1.1 - position.x)); up = position.x;
      }
    }
    vN = normalize(mat3(modelMatrix) * N); vP = vec4(position, spin); vUp = part * 10. + up;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAGMENT = `varying vec3 vN; varying vec4 vP; varying float vUp; uniform vec3 uTip, uRoot, uEye, uLit; uniform float uPale;
  void main(){
    float part = floor(vUp / 10. + .02), u = vUp - part * 10.; vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    float sun = dot(n, normalize(vec3(-.42, .78, .5))), lit = smoothstep(-.35, .75, sun);
    vec3 c;
    if (part < .5) c = mix(vec3(.23, .5, .28), vec3(.45, .73, .36), u);
    else if (part < 1.5) { c = mix(vec3(.27, .57, .3), vec3(.5, .79, .38), u); c = mix(c, c * 1.16 + .04, smoothstep(.09, .02, abs(vP.y))); }
    else if (part < 2.5) { c = mix(uRoot, uTip, smoothstep(.05, .8, u)); c *= 1. - .09 * smoothstep(.12, .0, abs(abs(vP.y) - .38)) * (1. - u); }
    else { c = mix(uEye * 1.1, uEye * .8, u); vec2 q = vec2(cos(vP.w), sin(vP.w)) * vP.x * 5.; c *= .9 + .2 * step(.5, fract(sin(dot(floor(q * 1.6), vec2(12.9, 78.2))) * 43758.5)); }
    c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.02, .96, .86), uPale);                       // a tired plant loses its colour
    vec3 shadow = c * vec3(.62, .62, .86);
    c = mix(shadow, c, lit) + vec3(1., .95, .8) * .12 * smoothstep(.65, 1., sun);
    gl_FragColor = vec4(c * uLit, 1.);
  }`;

/** Earth: a soft little mound, darker once it has been watered. */
function useEarth() {
  return useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uWet: { value: 0 }, uLit: { value: rgb("#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uWet; uniform vec3 uLit;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      void main(){ vec2 p = (vUv - .5) * 2.; float a = atan(p.y, p.x), r = length(p) * (1. + .07 * sin(a * 7.) + .05 * sin(a * 13. + 2.));
        vec3 c = mix(vec3(.55, .39, .28), vec3(.72, .54, .37), smoothstep(-.4, .7, p.y - r * .3)); c *= .93 + .12 * h(floor(p * 9.));
        c = mix(c, vec3(.33, .23, .2), uWet * smoothstep(.95, .3, r));
        float soil = smoothstep(.72, .64, r), shade = smoothstep(1., .3, r) * .3;
        gl_FragColor = vec4(mix(vec3(.1, .2, .18), c * uLit, soil), max(soil, shade)); }`,
  }), []);
}

/** What the scene may do to today's plant. */
export type Today = {
  /** Where it stands, and where its head is this moment. */ root: Vector3; head: Vector3;
  /** Held up by a pair of paws: 0 to 1. */ lift: number;
  /** A push. Sideways, and squashing up and down. */ nudge: (side: number, hop?: number) => void;
  /** Has the news reached it yet? Until then it still looks the way it did yesterday. */ told: boolean;
  /** 0 dry, 1 soaked. It dries by itself. */ wet: number;
};
/** Around the Finiboo, oldest on the far left. None of them stands behind it, where nobody would see. */
const BEDS: [number, number][] = [[-1.22, 0.3], [-1.62, -0.75], [-1.02, -1.2], [-1.5, -2.5], [1.5, -2.5], [1.42, -1.1], [0.84, 0.06]];

export function Plants({ days, money, phase, time, gust, today, onTouch }: { days: Day[]; money: Money; phase: DayPart; time: Time; gust: Gust; today: MutableRefObject<Today>; onTouch: (today: boolean, x: number) => void }) {
  return (
    <>
      {days.map((d, i) => {
        const bed = BEDS.length - days.length + i, last = i === days.length - 1;
        return <Plant key={bed} bed={bed} day={d} was={last ? days[i - 1] : undefined} money={money} phase={phase} time={time} gust={gust} today={last ? today : undefined} wait={0.05 + i * 0.09} onTouch={onTouch} />;
      })}
    </>
  );
}

const HIGH = (tall: number) => 0.7 + tall * 0.9;
/** One of them by itself, for the widget's pictures. */
export function Plant({ bed, day, was, money, phase, time, gust, today, wait, onTouch }: { bed: number; day: Day; was?: Day; money: Money; phase: DayPart; time: Time; gust: Gust; today?: MutableRefObject<Today>; wait: number; onTouch: (today: boolean, x: number) => void }) {
  const k = KINDS[bed], all = useRef<Group>(null), earth = useRef<Mesh>(null), touch = useRef<Mesh>(null), lit = useMemo(() => { const l = rgb(litBy(money, phase)); return today && money !== "down" && money !== "bigdown" ? l.lerp(l.clone().set(1, 0.97, 0.9), 0.5) : l; }, [money, phase, today]); // today's has a light of its own
  const g = useDrawn(() => plant(k, bed), [k, bed]), soil = useEarth();
  const m = useDrawn(() => new ShaderMaterial({
    side: DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      uTall: { value: 0.01 }, uDroop: { value: 0 }, uSide: { value: 0 }, uOpen: { value: 0 }, uSize: { value: 0.01 }, uLost: { value: 0 }, uPale: { value: 0 },
      uLong: { value: k.long }, uWide: { value: k.wide }, uCup: { value: k.cup }, uTime: time, uSeed: { value: bed * 1.37 }, uGust: gust,
      uTip: { value: rgb(k.colours[0]) }, uRoot: { value: rgb(k.colours[1]) }, uEye: { value: rgb(k.colours[2]) }, uLit: { value: rgb("#ffffff") },
    },
  }), [k, bed, time, gust]);
  const st = useRef({ age: 0, tall: 0, vt: 0, droop: 0, vd: 0, side: 0, vs: 0, open: 0, vo: 0, lost: 0, size: 0, wet: 0 }).current;
  if (today) today.current.nudge = (side, hop = 0) => { st.vs += side; st.vt += hop; };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), feel = FEELS[money], u = m.uniforms;
    st.age += d;
    const up = st.age > wait, told = !today || today.current.told, now = told ? day : was ?? day;
    let droop = feel.droop + (now.rose ? 0 : 0.42) + bed * 0.02, open = feel.open * (now.rose ? 1 : 0.7), tall = HIGH(now.tall), lost = now.rose ? 0 : 0.12, size = 1;
    if (today) {
      const big = { bigup: 1.4, up: 1.15, rebound: 1.25, level: 1, swing: 1, shut: 1, down: 0.95, bigdown: 0.86 }[money];
      size = told ? big : 0.95;
      if (!told) { droop = 0.12; open = 0.5; lost = 0; }
      else if (money === "bigup") { tall = 1.95; droop = -0.05; open = 1.1; }          // over everyone's head
      else if (money === "rebound") { droop = 0; open = 1.08; }
      else if (money === "up") { droop = 0.05; open = 1; }
      else if (money === "down") { tall = Math.max(0.98, tall); droop = 1.75; open = 0.55; lost = 0.16; }
      else if (money === "bigdown") { tall = Math.max(0.95, tall); droop = 2.5; open = 0.42; lost = 0.42; }
      const held = today.current.lift;
      droop *= 1 - held * 0.82; open += held * 0.25;
    }
    // Springs, all four of them, so nothing ever just arrives.
    const pull = (v: number, x: number, to: number, stiff: number, damp: number) => v + ((to - x) * stiff - v * damp) * d;
    st.vt = pull(st.vt, st.tall, up ? tall : 0, 46, 7.4); st.tall = Math.max(0.01, st.tall + st.vt * d);
    st.vd = pull(st.vd, st.droop, droop, 22, 5); st.droop += st.vd * d;
    st.vs = pull(st.vs, st.side, today ? -0.1 : BEDS[bed][0] < 0 ? -0.06 : 0.08, 40, 3.2); st.side += st.vs * d;
    st.vo = pull(st.vo, st.open, up && st.tall > tall * 0.6 ? open : 0, 30, 6); st.open += st.vo * d;
    st.size += ((up ? size : 0) - st.size) * Math.min(1, d * 4);
    st.lost += (lost - st.lost) * Math.min(1, d * 0.8);
    u.uTall.value = st.tall; u.uDroop.value = st.droop; u.uSide.value = st.side; u.uOpen.value = Math.max(0, st.open); u.uSize.value = Math.max(0.01, st.size); u.uLost.value = st.lost;
    u.uPale.value += ((!told ? 0 : money === "bigdown" ? (today ? 0.4 : 0.3) : money === "down" ? (today ? 0.28 : 0.12) : 0) * (1 - (today?.current.lift ?? 0) * 0.6) - u.uPale.value) * Math.min(1, d * 1.5);
    u.uLit.value.lerp(lit, Math.min(1, d * 2));
    soil.uniforms.uLit.value.copy(u.uLit.value);
    const [x, z] = BEDS[bed], at = all.current!;
    at.position.set(today ? today.current.root.x : x, 0, today ? today.current.root.z : z);
    earth.current!.scale.setScalar(Math.min(1, st.age * 2.5));
    // Where its head has got to: the same bend, worked out again here so paws and faces can find it.
    let hx = 0, hy = 0, hz = 0;
    for (let i = 0; i < 12; i++) { const q = (i + 0.5) / 12, f = st.droop * (0.18 * q + 0.82 * q ** 3), s = st.side * q * q + gust.value * 0.75 * q * 0.95; hx += Math.sin(s) * Math.cos(f); hy += Math.cos(s) * Math.cos(f); hz += Math.sin(f); }
    hx *= st.tall / 12; hy *= st.tall / 12; hz *= st.tall / 12;
    touch.current!.position.set(hx, hy, hz);
    if (today) {
      const t = today.current;
      t.head.set(at.position.x + hx, hy, at.position.z + hz);
      t.wet = Math.max(0, t.wet - d * 0.05);
      st.wet += (t.wet - st.wet) * Math.min(1, d * 3);
      soil.uniforms.uWet.value = st.wet;
    }
  });
  return (
    <group ref={all} position={[BEDS[bed][0], 0, BEDS[bed][1]]}>
      <mesh ref={earth} position-y={0.012 + bed * 0.0005} rotation-x={-Math.PI / 2} material={soil} raycast={() => null} renderOrder={1}><planeGeometry args={[0.62, 0.5]} /></mesh>
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />
      <mesh ref={touch} visible={false} onPointerDown={(e) => { e.stopPropagation(); const s = e.point.x > all.current!.position.x + st.side ? -1 : 1; st.vs += s * 2.6; st.vt -= 0.7; onTouch(!!today, all.current!.position.x); }}><sphereGeometry args={[0.3, 8, 6]} /></mesh>
    </group>
  );
}
