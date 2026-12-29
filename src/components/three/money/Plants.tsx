/** The garden a price grows. Seven plants for the last seven days, today's right beside the Finiboo. They are springy, living things:
 *  they shoot up, bud, open, bow in the wind, hang their heads, and can be lifted, watered and tickled. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, ShaderMaterial, type Vector3 } from "three";
import type { DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { FLAT, rgb, type Time, useDrawn } from "../weather/kit";
import { type Day, litBy, type Money } from "./moods";

type Kind = {
  petals: number; rows: number; long: number; colours: [tip: string, root: string];
  /** How long and wide a leaf is, and how many come up from the root. */ leaf: [long: number, wide: number, low: number];
  /** Blades of grass around its foot, so that it stands in the lawn and not on it. */ blades: number;
};
/** One kind of flower for the whole garden, drawn the way a painted background would have it: six petals, two tones, one clear shape. It is open
 *  on a good day and shut on a poor one, so its outline alone says how the day went, however small it is seen. */
const TULIP: Kind = { petals: 3, rows: 2, long: 0.29, colours: ["#ff8aa6", "#f4557f"], leaf: [1.5, 0.27, 3], blades: 20 };
/** And grass, which is all that grows between them. */
const TUFT: Kind = { petals: 0, rows: 0, long: 0, colours: ["#ffffff", "#ffffff"], leaf: [1, 0.1, 0], blades: 15 };
const STEM = 0, LEAF = 1, PETAL = 2, GRASS = 3;

/** One plant, as the shader likes it: every point knows which part it is, where along that part it sits, and whether it is the new shoot. */
function plant(k: Kind, seed: number) {
  const at: number[] = [], part: number[] = [], spin: number[] = [], young: number[] = [], idx: number[] = [];
  let n = 0, shoot = 0;
  const h = (i: number) => { const x = Math.sin(i * 91.7 + seed * 13.1) * 43758.5; return x - Math.floor(x); };
  const grid = (nu: number, nv: number, put: (u: number, v: number) => [number, number, number, number, number]) => {
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, p, a] = put(i / nu, j / nv); at.push(x, y, z); part.push(p); spin.push(a); young.push(shoot); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = n + i * (nv + 1) + j; idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    n += (nu + 1) * (nv + 1);
  };
  const leaf = (up: number, a: number) => grid(8, 4, (u, v) => [u, v * 2 - 1, up, LEAF, a]);
  for (let b = 0; b < k.blades; b++) { const a = b * 2.39996, far = Math.sqrt((b + 0.5) / k.blades); grid(4, 1, (u, v) => [u, v * 2 - 1, far, GRASS, a]); }
  if (k.petals) {
    grid(16, 7, (u, v) => [u, 0.021 * (1 - 0.4 * u), 0, STEM, v * Math.PI * 2]);
    for (let r = 0; r < k.rows; r++) for (let i = 0; i < k.petals; i++) grid(9, 6, (u, v) => [u, v * 2 - 1, r, PETAL, ((i + r * 0.5) / k.petals) * Math.PI * 2]);
    for (let l = 0; l < k.leaf[2]; l++) leaf(0.01 + 0.05 * h(l + 40), ((l + h(l) * 0.7) / k.leaf[2]) * Math.PI * 2);
    shoot = 1; // folded up at the root until a poor day calls for it
    grid(8, 5, (u, v) => [u, 0.015 * (1 - 0.4 * u), 0, STEM, v * Math.PI * 2]);
    leaf(0.45, 1.2); leaf(0.55, -1.5); leaf(0.9, 0.5); leaf(0.92, 3.4);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("part", new BufferAttribute(new Float32Array(part), 1));
  g.setAttribute("spin", new BufferAttribute(new Float32Array(spin), 1));
  g.setAttribute("young", new BufferAttribute(new Float32Array(young), 1));
  g.setIndex(idx);
  return g;
}

const VERTEX = `attribute float part, spin, young;
  uniform float uTall, uDroop, uSide, uOpen, uSize, uLong, uTime, uSeed, uGust, uLost, uSince, uShoot, uBow; uniform vec2 uLeaf;
  #ifdef MANY
    attribute vec4 place;
  #endif
  varying vec3 vN; varying vec4 vP; varying float vUp, vLow, vNew, vOwn;
  float h1(float n){ return fract(sin(n) * 43758.5453); }
  void main(){
    #ifdef MANY
      float seed = place.w, tall = uTall * place.z;
    #else
      float seed = uSeed, tall = uTall;
    #endif
    tall = mix(tall, .46 * uShoot, young); vNew = young;
    float size = uSize, droop = mix(uDroop, -.3, young), lean = young * .62, s = part < .5 ? position.x : part < 1.5 ? position.z : part > 2.5 ? 0. : 1.;
    // Up the stem in small steps, each a little more bent than the last: a bend, not a hinge.
    vec3 p = vec3(lean * .1, 0., young * .03), T = vec3(0., 1., 0.); float side = 0., fwd = 0.;
    float air = sin(uTime * 1.25 + seed * 5.) * .07 + sin(uTime * 2.9 + seed * 9.) * .025;
    float blow = uGust * (.75 + .3 * sin(uTime * 4.6 - seed) + .1 * sin(uTime * 11. + seed * 3.));
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + .5) / 12.; if (k > s) break;
      float bow = droop * (.12 * k + .88 * k * k * k);
      side = uSide * k * k + air * k + blow * k * .95 + lean * (1.1 - .75 * k) + uBow * bow; fwd = bow * (1. - abs(uBow)) + young * .5 * (1. - k);
      T = normalize(vec3(sin(side) * cos(fwd), cos(side) * cos(fwd), sin(fwd)));
      p += T * tall / 12.;
    }
    vec3 F = normalize(vec3(0., 0., 1.) - T * T.z), R = cross(T, F);              // F faces you, R is to the side
    vec3 N = F; float up = 0.; vOwn = h1(seed * 3.7);
    if (part < .5) { vec3 out_ = cos(spin) * F + sin(spin) * R; p += out_ * position.y * (.7 + size * .4); N = out_; up = s; }
    else if (part < 1.5) {
      float u = position.x, w = position.y, low = step(position.z, .08), a = spin + low * seed * 7., len = .75 + .5 * h1(spin * 3. + seed);
      float big = .32 * uLeaf.x * size * len * (low > .5 ? 1. : 1.15 - s * .6) * smoothstep(0., .3, uTall) * mix(1., .18 * uShoot, young);
      vec3 out_ = cos(a) * F + sin(a) * R, across = cross(T, out_);
      float hang = .42 + min(max(droop, 0.), 1.4) * .3, rise = low > .5 ? 1.25 + .7 * h1(spin * 7. + seed) : .8;
      p += out_ * u * big * mix(1., .62, low) + T * big * (u * rise - u * u * hang * rise * 1.15) + across * w * big * uLeaf.y * .5 * sin(3.1416 * pow(u, .7)) + T * abs(w) * big * .06;
      p.x += (blow * .5 + air * .6) * u * u * big * .6; p.y = max(p.y, .012);
      N = normalize(T - out_ * (.75 - 2. * u * hang) * .6 - across * w * .5); up = u;
    } else if (part > 2.5) {
      // Grass, leaning out from the middle and always broadside on, the way it is painted.
      float u = position.x, own = h1(spin * 3.3 + seed), a = spin + seed * 5.;
      #ifdef MANY
        float high = tall * (.62 + .5 * own) * (1.1 - .35 * position.z), wide = .017 + .015 * place.z, room = .1 + place.z * .38;
      #else
        float high = (.15 + .17 * own) * (1.15 - .4 * position.z) * min(size * 1.4, 1.), wide = .02, room = .17;
      #endif
      vec2 foot = vec2(cos(a), sin(a) * .6) * position.z * room;
      float tip = (foot.x / room * .5 + (own - .5) * .7) + (air * 1.4 + blow * .9) * u;
      p = vec3(foot.x + tip * high * u * u * .8, high * u * (1. - .22 * u * abs(tip)), foot.y + .06 * u * u);
      p.x += position.y * wide * (1. - pow(u, 1.7)); N = vec3(tip * .4, 1., .3); up = u; vOwn = own * .5 + vOwn * .5;
    } else {
      // A petal is a piece of one smooth egg, closed at the tip on a poor day and flared on a good one.
      float u = position.x, w = position.y, len = uLong * size * mix(.72, 1., uOpen), a = spin + w * 1.02 * sqrt(max(0., 1. - pow(u, 3.5)));
      vec3 A = normalize(T + F * .18), E1 = -normalize(cross(A, vec3(1., 0., .0001))), E2 = -cross(A, E1), way = cos(a) * E1 + sin(a) * E2;
      vec3 q = way * len * (.36 * sin(3.1416 * pow(min(u * .84 + .06, 1.), .72)) + (uOpen - .62) * .3 * u * u * u) * (1. - .07 * position.z) + A * len * u * (1. - .04 * position.z);
      N = normalize(way + A * (u - .4) * .7); up = u;
      // One that lets go drifts down, rocking like a boat, and lies there a while before another does.
      float who = h1(spin * 1.7 + seed * .37 + position.z * .43), age = uTime - uSince - who * 30., gone = step(1. - uLost, h1(who * 91.)) * step(0., age);
      float turn = fract(age / 15.), drop = clamp((turn - .04) / .27, 0., 1.), t = drop * 9. + who * 20., back = smoothstep(.98, .9, turn) * smoothstep(0., .02, turn), broad = w * .3 * len * sin(3.1416 * pow(u, .7));
      vec3 lie = vec3(u * len * .8 * cos(who * 40.) - broad * sin(who * 40.), .012 + .03 * u * u * size, u * len * .8 * sin(who * 40.) + broad * cos(who * 40.));
      vec3 fall = vec3(mix(p.x, p.x + (who - .5) * .5 + uGust * .8, drop) + sin(t) * .11 * sin(drop * 3.14), mix(p.y, .012 + who * .004, drop * drop * .4 + drop * .6), mix(p.z, .1 + .3 * h1(who * 7.), drop));
      float flat_ = smoothstep(0., .25, drop); vec3 rock = mix(q, lie + vec3(0., u * cos(t) * .6 * len * (1. - drop), 0.), flat_);
      p = mix(p + q, fall + rock * back, gone); N = normalize(mix(N, vec3(sin(t) * .5 * (1. - drop), 1., .3), gone * flat_));
    }
    vLow = p.y;
    #ifdef MANY
      p += vec3(place.x, 0., place.y);
    #endif
    vN = normalize(mat3(modelMatrix) * N); vP = vec4(position, spin); vUp = part * 10. + up;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAGMENT = `varying vec3 vN; varying vec4 vP; varying float vUp, vLow, vNew, vOwn; uniform vec3 uTip, uRoot, uLit, uTurf; uniform float uPale;
  void main(){
    float part = floor(vUp / 10. + .02), u = vUp - part * 10.; vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    // Two tones and a soft line between them, as if each had been laid in with one stroke. The sun is high on the left; shade is cool, never grey.
    float sun = dot(n, normalize(vec3(-.52, .72, .46))), lit = smoothstep(-.12, .22, sun), through = smoothstep(.0, -.7, sun), green = step(part, 1.5) + step(2.5, part);
    vec3 c;
    if (part > 2.5) { // grass is the lawn, standing up: the same colour at the foot, lighter all the way to the tip
      c = mix(uTurf, mix(vec3(.6, .82, .34), vec3(.86, .94, .5), vOwn), u); lit = 1.; through = 0.;
    }
    else if (part < .5) c = mix(vec3(.42, .68, .3), vec3(.56, .79, .36), u);
    else if (part < 1.5) c = mix(vec3(.4, .69, .32), vec3(.6, .84, .4), smoothstep(.1, .9, u));
    else c = mix(uRoot, uTip, smoothstep(.12, .5, u)) * (1. - .06 * vP.z);
    c = mix(c, vec3(.74, .94, .46), vNew * .7);
    // A tired plant goes the way pressed flowers do: soft, a little gold at the edges, never grey.
    float l = dot(c, vec3(.35, .5, .15)), old = uPale * (1. - vNew) * step(part, 2.5); c = mix(c, mix(l * vec3(1.06, .97, .74), l * vec3(1.16, .94, .86), step(1.5, part)), old); c = mix(c, c * vec3(1.02, .86, .64), old * .7 * smoothstep(.72, 1., u) * step(.5, part));
    c = mix(c * mix(vec3(.88, .85, .96), vec3(.66, .84, .78), green), c, lit) + c * vec3(.2, .16, .04) * through * step(.5, part);
    c = mix(c, uTurf * .96, (1. - smoothstep(.0, .2, vLow)) * .75 * step(part, 1.5));         // stalks and leaves come up out of the grass, in its colour
    gl_FragColor = vec4(c * uLit, part > 2.5 ? smoothstep(.0, .4, u) : 1.);                   // grass has no feet: it fades up out of the lawn
  }`;

const make = (k: Kind, seed: number, time: Time, gust: Gust, many = false) => new ShaderMaterial({
  side: DoubleSide, transparent: true, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: many ? { MANY: 1 } : {},
  uniforms: {
    uTall: { value: 0.01 }, uDroop: { value: 0 }, uSide: { value: 0 }, uOpen: { value: 0 }, uSize: { value: 0.01 }, uLost: { value: 0 }, uSince: { value: 0 }, uShoot: { value: 0 }, uBow: { value: BOW }, uPale: { value: 0 },
    uLong: { value: k.long }, uLeaf: { value: [k.leaf[0], k.leaf[1]] }, uTime: time, uSeed: { value: seed }, uGust: gust,
    uTip: { value: rgb(k.colours[0]) }, uRoot: { value: rgb(k.colours[1]) }, uTurf: { value: rgb("#8fc552") }, uLit: { value: rgb("#ffffff") },
  },
});
/** Which way a sad head hangs: mostly to the left, where it is a clear shape. All the same way, like one thought. */
const BOW = -0.62;

/** The shade a plant throws on the lawn, deeper once it has been watered. No bare earth: the grass grows right up to it. */
function useShade() {
  return useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uWet: { value: 0 }, uLit: { value: rgb("#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uWet; uniform vec3 uLit;
      void main(){ vec2 p = (vUv - .5) * 2. - vec2(.12, -.06); gl_FragColor = vec4(vec3(.16, .42, .26) * uLit, smoothstep(.9, .1, length(p)) * (.38 + .3 * uWet)); }`,
  }), []);
}

type Clump = [x: number, z: number, tall: number];
/** Sows both sides from one plan, a little differently. */
function sown(n: number, seed: number, plan: (u: number, v: number) => Clump): Clump[] {
  const h = (i: number) => { const x = Math.sin(i * 78.233 + seed) * 43758.5; return x - Math.floor(x); };
  return Array.from({ length: n }, (_, i) => { const [x, z, tall] = plan(h(i), ((i >> 1) + h(i + 200)) / (n / 2)); return [i % 2 ? x : -x, z, tall * (0.85 + h(i + 400) * 0.3)]; });
}
/** Grass that rises on both sides like a nest round the Finiboo. At the back it is taller, and in the shade of the trees, which is what lets the flowers in front of it shine. */
const NEAR = sown(58, 11, (u, v) => [0.82 + u * 1.45 + v * 0.1, 0.95 - v * 3.5, 0.19 + v * 0.22 + u * 0.05]), FAR = sown(22, 5, (u, v) => [1.25 + u * 1.25, -0.5 - v * 2.4, 0.62 + v * 0.36]);

/** Many tufts in one go. */
function Tufts({ at, turf, lit, time, gust }: { at: Clump[]; turf: string; lit: string; time: Time; gust: Gust }) {
  const g = useDrawn(() => {
    const one = plant(TUFT, 3), g = new InstancedBufferGeometry();
    g.setIndex(one.index);
    for (const a in one.attributes) g.setAttribute(a, one.attributes[a]);
    g.setAttribute("place", new InstancedBufferAttribute(new Float32Array(at.flatMap(([x, z, tall], i) => [x, z, tall, i * 2.37 + 0.6])), 4));
    g.instanceCount = at.length;
    return g;
  }, [at]);
  const m = useDrawn(() => { const m = make(TUFT, 0, time, gust, true); m.uniforms.uTurf.value = rgb(turf); m.uniforms.uTall.value = 1; m.uniforms.uLit.value = rgb(lit); return m; }, [time, gust, turf]);
  const light = useMemo(() => rgb(lit), [lit]);
  useFrame((_, dt) => { m.uniforms.uLit.value.lerp(light, Math.min(1, dt * 2)); });
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />;
}
/** The long grass the flowers stand in. The widget's photographs have it too. */
export const LongGrass = ({ x = 0, money, phase, time, gust }: { /** Where the Finiboo stands. */ x?: number; money: Money; phase: DayPart; time: Time; gust: Gust }) => {
  const lit = litBy(money, phase);
  return <group position-x={x}><Tufts at={FAR} turf="#6fae4c" lit={lit} time={time} gust={gust} /><Tufts at={NEAR} turf="#8fc552" lit={lit} time={time} gust={gust} /></group>;
};

/** What the scene may do to today's plant. */
export type Today = {
  /** Where it stands, and where its head is this moment. */ root: Vector3; head: Vector3;
  /** Held up by a pair of paws: 0 to 1. */ lift: number;
  /** A push. Sideways, and squashing up and down. */ nudge: (side: number, hop?: number) => void;
  /** Has the news reached it yet? Until then it still looks the way it did yesterday. */ told: boolean;
  /** 0 dry, 1 soaked. It dries by itself. */ wet: number;
};
/** A graph: a day to a flower, oldest on the left, all on one line so their heights can be compared. Today's is the big one within the Finiboo's reach, on its other side. */
export const BEDS: [number, number][] = [[-1.5, -0.62], [-1.2, -0.6], [-0.9, -0.62], [-0.62, -0.6], [0.58, -0.6], [0.88, -0.62], [1.1, 0]];
/** The whole garden feels the same thing at once: open, a little bowed, or hanging its head. */
const LOOKS: Record<Money, [droop: number, open: number, lost: number, pale: number]> = {
  bigup: [-0.06, 1.1, 0, 0], up: [0, 1, 0, 0], rebound: [0, 1.08, 0, 0], level: [0.08, 0.9, 0, 0], swing: [0.15, 0.9, 0, 0], shut: [0.12, 0.36, 0, 0], down: [1.1, 0.4, 0, 0.04], bigdown: [2.35, 0.21, 0.4, 0.2],
};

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

/** One of them by itself, for the widget's pictures. */
export function Plant({ bed, day, was, money, phase, time, gust, today, wait, onTouch }: { bed: number; day: Day; was?: Day; money: Money; phase: DayPart; time: Time; gust: Gust; today?: MutableRefObject<Today>; wait: number; onTouch: (today: boolean, x: number) => void }) {
  const all = useRef<Group>(null), ground = useRef<Mesh>(null), touch = useRef<Mesh>(null), lit = useMemo(() => { const l = rgb(litBy(money, phase)); return today && money !== "bigdown" ? l.lerp(l.clone().set(1, 0.97, 0.9), 0.5) : l.lerp(l.clone().set(1, 0.97, 0.94), 0.3); }, [money, phase, today]); // today's has a light of its own
  const g = useDrawn(() => plant(TULIP, bed), [bed]), shade = useShade();
  const m = useDrawn(() => make(TULIP, bed * 1.37, time, gust), [bed, time, gust]);
  const st = useRef({ age: 0, tall: 0, vt: 0, droop: 0, vd: 0, side: 0, vs: 0, open: 0, vo: 0, size: 0, wet: 0 }).current;
  if (today) today.current.nudge = (side, hop = 0) => { st.vs += side; st.vt += hop; };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), u = m.uniforms;
    st.age += d;
    const up = st.age > wait, told = !today || today.current.told, now = told ? day : was ?? day;
    let [droop, open, lost, pale] = told ? LOOKS[money] : LOOKS.up, tall = 0.62 + now.tall * 0.95, size = 1;
    if (today) {
      const held = today.current.lift;
      size = 1.5; tall = Math.max(told && money === "bigup" ? 1.75 : 0.95, tall * 1.08); // on the best days it is over everyone's head
      droop *= 1 - held * 0.82; open += held * 0.25; pale *= 1 - held * 0.6;
    } else droop *= 0.8; // the week keeps its height, so the graph can still be read
    // Springs, all four of them, so nothing ever just arrives.
    const pull = (v: number, x: number, to: number, stiff: number, damp: number) => v + ((to - x) * stiff - v * damp) * d;
    st.vt = pull(st.vt, st.tall, up ? tall : 0, 46, 7.4); st.tall = Math.max(0.01, st.tall + st.vt * d);
    st.vd = pull(st.vd, st.droop, droop, 22, 5); st.droop += st.vd * d;
    st.vs = pull(st.vs, st.side, today ? -0.1 : BEDS[bed][0] < 0 ? -0.06 : 0.08, 40, 3.2); st.side += st.vs * d;
    st.vo = pull(st.vo, st.open, up && st.tall > tall * 0.6 ? open : 0, 30, 6); st.open += st.vo * d;
    st.size += ((up ? size : 0) - st.size) * Math.min(1, d * 4);
    if (lost && !u.uLost.value) u.uSince.value = time.value - (today ? 0 : 40); // today's go one by one while you watch; the others have been at it for days
    u.uShoot.value += ((up && !now.rose && told ? 1 : 0) - u.uShoot.value) * Math.min(1, d * (today ? 0.35 : 1.5));
    u.uTall.value = st.tall; u.uDroop.value = st.droop; u.uSide.value = st.side; u.uOpen.value = Math.max(0, st.open); u.uSize.value = Math.max(0.01, st.size); u.uLost.value = lost;
    u.uPale.value += (pale - u.uPale.value) * Math.min(1, d * 1.5);
    u.uLit.value.lerp(lit, Math.min(1, d * 2));
    shade.uniforms.uLit.value.copy(u.uLit.value);
    const [x, z] = BEDS[bed], at = all.current!;
    at.position.set(today ? today.current.root.x + 0.2 : x, 0, today ? today.current.root.z : z);
    ground.current!.scale.setScalar(Math.min(1, st.age * 2.5));
    // Where its head has got to: the same bend, worked out again here so paws and faces can find it.
    let hx = 0, hy = 0, hz = 0;
    for (let i = 0; i < 12; i++) { const q = (i + 0.5) / 12, b = st.droop * (0.12 * q + 0.88 * q ** 3), f = b * (1 - Math.abs(BOW)), s = st.side * q * q + gust.value * 0.75 * q * 0.95 + b * BOW; hx += Math.sin(s) * Math.cos(f); hy += Math.cos(s) * Math.cos(f); hz += Math.sin(f); }
    hx *= st.tall / 12; hy *= st.tall / 12; hz *= st.tall / 12;
    touch.current!.position.set(hx, hy, hz);
    if (today) {
      const t = today.current;
      t.head.set(at.position.x + hx, hy, at.position.z + hz);
      t.wet = Math.max(0, t.wet - d * 0.05);
      st.wet += (t.wet - st.wet) * Math.min(1, d * 3);
      shade.uniforms.uWet.value = st.wet;
    }
  });
  return (
    <group ref={all} position={[BEDS[bed][0], 0, BEDS[bed][1]]}>
      <mesh ref={ground} position-y={0.012 + bed * 0.0005} rotation-x={-Math.PI / 2} material={shade} raycast={() => null} renderOrder={1}><planeGeometry args={[0.95, 0.62]} /></mesh>
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />
      <mesh ref={touch} visible={false} onPointerDown={(e) => { e.stopPropagation(); const s = e.point.x > all.current!.position.x + st.side ? -1 : 1; st.vs += s * 2.6; st.vt -= 0.7; onTouch(!!today, all.current!.position.x); }}><sphereGeometry args={[0.3, 8, 6]} /></mesh>
    </group>
  );
}
