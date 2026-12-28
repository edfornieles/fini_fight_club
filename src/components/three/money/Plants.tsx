/** The garden a price grows. Seven plants for the last seven days, today's right beside the Finiboo. They are springy, living things:
 *  they shoot up, bud, open, bow in the wind, hang their heads, and can be lifted, watered and tickled. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, ShaderMaterial, type Vector3 } from "three";
import type { DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { FLAT, rgb, type Time, useDrawn } from "../weather/kit";
import { type Day, FEELS, litBy, type Money } from "./moods";

type Kind = {
  petals: number; long: number; wide: number; cup: number; rows: number; colours: [tip: string, root: string, eye: string];
  /** Every stalk from the one root: how long beside the tallest, how it leans, how far it comes forward, how big its flower is. The first is the plant itself. */
  stalks: [long: number, lean: number, fwd: number, size: number][];
  /** Flowers all the way up each stalk, this many, still in bud at the top. */ spire?: number;
  /** How long and wide a leaf is, how many go up a stalk, and how many sit around the root. */ leaf: [long: number, wide: number, up: number, low: number];
  /** How much a flower looks at the sky and not at you. */ up?: number;
  /** Blades of grass around its foot, so that it stands in the lawn and not on it. */ blades: number;
  /** How tall it grows beside the others. */ high: number;
};
/** The same graph of seven flowers in three kinds, while ed is choosing. */
const LOOK = (typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("garden")) || "tulip";
const ONE: Kind["stalks"][number] = [1, 0, 0, 1];
/** Drawn the way a painted background would have them: a few round petals, two tones, one clear shape each that can be told from across a room.
 *  `cup` is how far open one ever gets: a tulip never lies flat. */
const KINDS: Kind[] = [
  { petals: 8, long: 0.15, wide: 0.1, cup: 1.4, colours: ["#ffffff", "#fff0f4", "#ffc637"], rows: 1, stalks: [ONE, [0.74, -0.44, 0.2, 0.86], [0.62, 0.42, 0.3, 0.8]], leaf: [0.6, 0.3, 1, 0], blades: 20, high: 0.76 }, // daisies
  { petals: 5, long: 0.22, wide: 0.2, cup: 0.5, colours: ["#ff8fae", "#f8638d", "#ffe08a"], rows: 1, stalks: [ONE, [0.72, 0.36, 0.2, 0.86]], leaf: [1.5, 0.24, 0, 4], blades: 16, high: 0.86 }, // tulips
  { petals: 6, long: 0.18, wide: 0.155, cup: 1.3, colours: ["#cdb6ff", "#a88af5", "#fff0a8"], rows: 1, stalks: [ONE, [0.74, -0.46, 0.25, 0.84], [0.62, 0.42, 0.1, 0.78]], leaf: [0.7, 0.3, 1, 0], blades: 18, high: 1 }, // cosmos
  { petals: 4, long: 0.11, wide: 0.13, cup: 0.95, colours: ["#9cc0ff", "#6f93f2", "#ffffff"], rows: 1, stalks: [ONE, [0.7, -0.26, 0.05, 0.86]], spire: 9, leaf: [0.95, 0.4, 0, 3], blades: 18, high: 1.3 }, // bluebells, as tall as they like
  { petals: 5, long: 0.15, wide: 0.16, cup: 1.2, colours: ["#ffc3d3", "#fb8fb0", "#fff2b0"], rows: 1, stalks: [ONE, [0.66, 0.24, 0.05, 0.84]], spire: 7, leaf: [0.95, 0.55, 0, 3], blades: 18, high: 1.36 }, // hollyhock
  { petals: 4, long: 0.18, wide: 0.23, cup: 0.98, colours: ["#ff9a66", "#fb7147", "#6b3a30"], rows: 1, stalks: [ONE, [0.76, 0.38, 0.2, 0.88], [0.56, -0.36, 0.25, 0.8]], leaf: [0.8, 0.28, 0, 2], blades: 18, high: 0.94 }, // poppies
  { petals: 3, long: 0.29, wide: 0.2, cup: 0.42, up: 5, colours: ["#ff8aa6", "#f4557f", "#f4557f"], rows: 2, stalks: [ONE], leaf: [1.5, 0.27, 0, 3], blades: 20, high: 0.95 }, // a tulip by itself
  { petals: 9, long: 0.15, wide: 0.098, cup: 1.4, colours: ["#ffffff", "#fff3e6", "#ffc637"], rows: 1, stalks: [ONE], leaf: [0.6, 0.3, 1, 0], blades: 18, high: 0.7 }, // a daisy by itself
  { petals: 12, long: 0.25, wide: 0.098, cup: 1.38, colours: ["#ffd545", "#ffb42c", "#80502f"], rows: 1, stalks: [ONE], leaf: [1.15, 0.52, 3, 0], blades: 22, high: 1 }, // today's: a sunflower, the one the widget has always held
];
/** What grows between them. Mostly grass, and small flowers in drifts of one colour, so they are seen as a patch of light and not one by one. */
const FILL: Record<"grass" | "tall" | "drift", Kind> = {
  grass: { petals: 0, long: 0, wide: 0, cup: 0, colours: ["#ffffff", "#ffffff", "#ffffff"], rows: 0, stalks: [ONE], leaf: [1, 0.1, 0, 0], blades: 17, high: 1 },
  tall: { petals: 0, long: 0, wide: 0, cup: 0, colours: ["#ffffff", "#ffffff", "#ffffff"], rows: 0, stalks: [ONE], leaf: [1, 0.1, 0, 0], blades: 13, high: 1 },
  drift: { petals: 5, long: 0.058, wide: 0.06, cup: 1.35, colours: ["#ffffff", "#ffffff", "#ffd75a"], rows: 1, stalks: [ONE, [0.86, -0.7, 0.2, 1], [0.9, 0.66, 0.3, 1], [0.66, -0.2, 0.8, 1.1], [0.98, 0.25, -0.3, 0.9]], leaf: [0.5, 0.3, 0, 0], blades: 9, high: 1 },
};
const STEM = 0, LEAF = 1, PETAL = 2, EYE = 3, GRASS = 4;

/** One plant, as the shader likes it: every point knows which part it is, where along that part it sits, and whose stalk it is on. */
function plant(k: Kind, seed: number, fine = true) {
  const at: number[] = [], part: number[] = [], spin: number[] = [], way: number[] = [], on: number[] = [], idx: number[] = [], bare = !k.petals;
  let n = 0, stalk: number[] = [1, 0, 0, 1], here = [1, 0];
  const h = (i: number) => { const x = Math.sin(i * 91.7 + seed * 13.1) * 43758.5; return x - Math.floor(x); };
  const grid = (nu: number, nv: number, put: (u: number, v: number) => [number, number, number, number, number]) => {
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, p, a] = put(i / nu, j / nv); at.push(x, y, z); part.push(p); spin.push(a); way.push(...stalk); on.push(...here); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = n + i * (nv + 1) + j; idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    n += (nu + 1) * (nv + 1);
  };
  const leaf = (up: number, a: number) => grid(fine ? 8 : 5, fine ? 4 : 2, (u, v) => [u, v * 2 - 1, up, LEAF, a]);
  const flower = (s: number, a: number, big: boolean) => {
    here = [s, a];
    for (let r = 0; r < k.rows; r++) for (let i = 0; i < k.petals; i++) grid(big ? 7 : 3, big ? 4 : 2, (u, v) => [u, v * 2 - 1, r, PETAL, ((i + r * 0.5) / k.petals) * Math.PI * 2]);
    if (fine || !k.spire) grid(big ? 5 : 2, big ? 14 : 6, (u, v) => [u, 0, 0, EYE, v * Math.PI * 2]);
    here = [1, 0];
  };
  k.stalks.forEach((st, i) => {
    stalk = st;
    if (!bare) grid(fine ? 16 : 7, fine ? 7 : 3, (u, v) => [u, (fine ? 0.021 : 0.009) * (i ? 0.75 : 1) * (1 - 0.4 * u), 0, STEM, v * Math.PI * 2]);
    for (let l = 0; l < k.leaf[2]; l++) leaf(0.2 + (0.5 * (l + h(i))) / k.leaf[2], l * 2.5 + i * 1.7 + seed);
    if (k.spire) for (let f = 0; f < k.spire; f++) { const u = (f + 0.5) / k.spire; flower(0.42 + 0.58 * u, (((f * 0.618) % 1) - 0.5) * 2.7, false); }
    else if (!bare) flower(1, 0, fine);
  });
  stalk = [1, 0, 0, 1];
  for (let l = 0; l < k.leaf[3]; l++) leaf(0.01 + 0.05 * h(l + 40), ((l + h(l) * 0.7) / k.leaf[3]) * Math.PI * 2);
  for (let b = 0; b < k.blades; b++) { const a = b * 2.39996, far = Math.sqrt((b + 0.5) / k.blades); grid(4, 1, (u, v) => [u, v * 2 - 1, far, GRASS, a]); }
  if (fine) { // a new shoot, folded up at the root until a poor day calls for it
    stalk = [-1, 0.62, 0.6, 0.45];
    grid(8, 5, (u, v) => [u, 0.015 * (1 - 0.4 * u), 0, STEM, v * Math.PI * 2]);
    leaf(0.45, 1.2); leaf(0.55, -1.5); leaf(0.9, 0.5); leaf(0.92, 3.4);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("part", new BufferAttribute(new Float32Array(part), 1));
  g.setAttribute("spin", new BufferAttribute(new Float32Array(spin), 1));
  g.setAttribute("way", new BufferAttribute(new Float32Array(way), 4));
  g.setAttribute("on", new BufferAttribute(new Float32Array(on), 2));
  g.setIndex(idx);
  return g;
}

const VERTEX = `attribute float part, spin; attribute vec4 way; attribute vec2 on;
  uniform float uTall, uDroop, uSide, uOpen, uSize, uLong, uWide, uCup, uTime, uSeed, uGust, uLost, uSince, uShoot, uBow, uUp; uniform vec2 uLeaf; uniform vec3 uTip, uRoot, uEye;
  #ifdef MANY
    attribute vec4 place; attribute vec3 tip, root;
  #endif
  varying vec3 vN, vTip, vRoot; varying vec4 vP; varying float vUp, vLow, vNew, vOwn;
  float h1(float n){ return fract(sin(n) * 43758.5453); }
  void main(){
    #ifdef MANY
      float seed = place.w, tall = uTall * place.z; vTip = tip; vRoot = root;
    #else
      float seed = uSeed, tall = uTall; vTip = uTip; vRoot = uRoot;
    #endif
    float shoot = step(way.x, 0.), mine = way.y + way.x * 7., main_ = step(abs(way.y), .001);
    tall = mix(tall * way.x, .46 * uShoot, shoot); vNew = shoot;
    float size = uSize * way.w, droop = uDroop * mix(.72 + .5 * h1(mine + seed), 1., main_) * (1. - shoot) - shoot * .3;
    float s = part < .5 ? position.x : part < 1.5 ? position.z : part > 3.5 ? 0. : on.x;
    // Up the stem in small steps, each a little more bent than the last: a bend, not a hinge.
    vec3 p = vec3(way.y * .1, 0., way.z * .05), T = vec3(0., 1., 0.); float side = 0., fwd = 0.;
    float air = sin(uTime * 1.25 + seed * 5. + mine) * .07 + sin(uTime * 2.9 + seed * 9. + mine) * .025;
    float blow = uGust * (.75 + .3 * sin(uTime * 4.6 - seed) + .1 * sin(uTime * 11. + seed * 3.));
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + .5) / 12.; if (k > s) break;
      side = uSide * k * k + air * k + blow * k * .95 + way.y * (1.1 - .75 * k); { float bow = droop * (.12 * k + .88 * k * k * k); side += uBow * bow; fwd = bow * (1. - abs(uBow)); } fwd += way.z * (1. - k) * .8;
      T = normalize(vec3(sin(side) * cos(fwd), cos(side) * cos(fwd), sin(fwd)));
      p += T * tall / 12.;
    }
    vec3 F = normalize(vec3(0., 0., 1.) - T * T.z), R = cross(T, F);              // F faces you, R is to the side
    vec3 N = F; float up = 0.; vOwn = h1(seed * 3.7);
    if (part < .5) { vec3 out_ = cos(spin) * F + sin(spin) * R; p += out_ * position.y * (.7 + size * .4); N = out_; up = s; }
    else if (part < 1.5) {
      float u = position.x, w = position.y, low = step(position.z, .08), a = spin + low * seed * 7., len = .75 + .5 * h1(spin * 3. + mine + seed);
      #ifdef MANY
        float big = uLeaf.x * tall * .62 * len;
      #else
        float big = .32 * uLeaf.x * uSize * len * (low > .5 ? 1. : 1.15 - s * .6) * smoothstep(0., .3, uTall) * mix(1., .4 * uShoot, shoot);
      #endif
      vec3 out_ = cos(a) * F + sin(a) * R, across = cross(T, out_);
      float hang = .42 + min(max(droop, 0.), 1.4) * .3, rise = low > .5 ? 1.25 + .7 * h1(spin * 7. + seed) : .8;
     
      p += out_ * u * big * mix(1., .62, low) + T * big * (u * rise - u * u * hang * rise * 1.15) + across * w * big * uLeaf.y * .5 * sin(3.1416 * pow(u, .7)) + T * abs(w) * big * .06;
      p.x += (blow * .5 + air * .6) * u * u * big * .6; p.y = max(p.y, .012);
      N = normalize(T - out_ * (.75 - 2. * u * hang) * .6 - across * w * .5); up = u;
    } else if (part > 3.5) {
      // Grass, leaning out from the middle and always broadside on, the way it is painted.
      float u = position.x, own = h1(spin * 3.3 + seed), a = spin + seed * 5.;
      #ifdef MANY
        float high = tall * (.62 + .5 * own) * (1.1 - .35 * position.z), wide = .017 + .05 * place.z * .3, room = .1 + place.z * .38;
      #else
        float high = (.15 + .17 * own) * (1.15 - .4 * position.z) * min(uSize * 1.4, 1.), wide = .02, room = .17;
      #endif
      vec2 foot = vec2(cos(a), sin(a) * .6) * position.z * room;
      float lean = (foot.x / room * .5 + (own - .5) * .7) + (air * 1.4 + blow * .9) * u;
      p = vec3(foot.x + lean * high * u * u * .8, high * u * (1. - .22 * u * abs(lean)), foot.y + .06 * u * u);
      p.x += position.y * wide * (1. - pow(u, 1.7)); N = vec3(lean * .4, 1., .3); up = u; vOwn = own * .5 + vOwn * .5;
    } else {
      // The head: it looks out at you when it is well, and at the ground when it is not. Up a spire they look every way there is to look.
      #ifdef SPIRE
        vec3 A = normalize((cos(on.y) * F + sin(on.y) * R) + T * (.1 - .5 * clamp(droop, 0., 1.)));
        float top = (on.x - .42) / .58, open = uOpen * smoothstep(1.15, .55, top + .3 * (1. - min(uOpen, 1.))); size *= mix(1.15, .5, top * top); p += A * .02;
      #else
        vec3 A = normalize(F * .9 + T * uUp + R * way.y * .6); float open = uOpen;
      #endif
      vec3 E1 = -normalize(cross(A, vec3(1., 0., .0001))), E2 = -cross(A, E1);
      float who = h1(spin * 1.7 + seed * .37 + position.z * .43 + on.x * 5. + mine), age = uTime - uSince - who * 30., gone = step(1. - uLost, h1(who * 91.)) * step(0., age);
      if (part < 2.5) {
        float u = position.x, w = position.y, phi = mix(.1, uCup, clamp(open, 0., 1.15)) - position.z * .32, len = uLong * size * mix(.72, 1., open);
        vec3 rad = cos(spin) * E1 + sin(spin) * E2, dir = sin(phi) * rad + cos(phi) * A, nor = -cos(phi) * rad + sin(phi) * A, across = cross(dir, nor);
        float shape = pow(u, .7) * sqrt(max(0., 1. - pow(u, 5.))) * 1.12;
        vec3 q = rad * .045 * size * step(.12, uLong) + dir * u * len + across * w * uWide * size * shape + nor * len * (.2 * u * u * open - .1 * (1. - w * w) * u) + A * position.z * .018;
        N = normalize(nor - across * w * .55 + dir * (.1 - u * .35)); up = u;
        if (uUp > 2.) { // a cup: each petal is a piece of one smooth egg, closed at the tip on a poor day and flared on a good one
          float a = spin + w * 1.02 * sqrt(max(0., 1. - pow(u, 3.5))), out_ = len * (.36 * sin(3.1416 * pow(min(u * .84 + .06, 1.), .72)) + (open - .62) * .3 * u * u * u) * (1. - .07 * position.z);
          vec3 way_ = cos(a) * E1 + sin(a) * E2; q = way_ * out_ + A * len * u * (1. - .04 * position.z); N = normalize(way_ + A * (u - .4) * .7);
        }
        // One that lets go drifts down, rocking like a boat, and lies there a while before another does.
        float turn = fract(age / 15.), drop = clamp((turn - .04) / .27, 0., 1.), t = drop * 9. + who * 20., back = smoothstep(.98, .9, turn) * smoothstep(0., .02, turn);
        vec3 lie = vec3(u * len * cos(who * 40.) - w * uWide * size * shape * sin(who * 40.), .012 + .03 * u * u * size, u * len * sin(who * 40.) + w * uWide * size * shape * cos(who * 40.));
        vec3 land = vec3(p.x + (who - .5) * .5 + uGust * .8, .012 + who * .004, .1 + .3 * h1(who * 7.)) ;
        vec3 fall = vec3(mix(p.x, land.x, drop) + sin(t) * .11 * sin(drop * 3.14), mix(p.y, land.y, drop * drop * .4 + drop * .6), mix(p.z, land.z, drop));
        float flat_ = smoothstep(0., .25, drop); vec3 rock = mix(q, lie + vec3(0., (u * cos(t) * .6) * len * (1. - drop), 0.), flat_);
        p = mix(p + q, fall + rock * back, gone); N = normalize(mix(N, vec3(sin(t) * .5 * (1. - drop), 1., .3), gone * flat_));
      } else {
        float r = position.x * min(.088, uLong * .42) * size * (.55 + .45 * open); vec3 rad = cos(spin) * E1 + sin(spin) * E2;
        p += rad * r + A * size * min(.05, uLong * .22) * (.4 + sqrt(max(0., 1. - position.x * position.x))); N = normalize(rad * position.x + A * (1.1 - position.x)); up = position.x;
      }
    }
    vLow = p.y;
    #ifdef MANY
      p += vec3(place.x, 0., place.y);
    #endif
    vN = normalize(mat3(modelMatrix) * N); vP = vec4(position, spin); vUp = part * 10. + up;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAGMENT = `varying vec3 vN, vTip, vRoot; varying vec4 vP; varying float vUp, vLow, vNew, vOwn; uniform float uMany; uniform vec3 uEye, uLit, uTurf; uniform float uPale;
  void main(){
    float part = floor(vUp / 10. + .02), u = vUp - part * 10.; vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    // Two tones and a soft line between them, as if each had been laid in with one stroke. The sun is high on the left; shade is cool, never grey.
    float sun = dot(n, normalize(vec3(-.52, .72, .46))), lit = smoothstep(-.12, .22, sun), through = smoothstep(.0, -.7, sun), green = step(part, 1.5) + step(3.5, part);
    vec3 c;
    if (part > 3.5) { // grass is the lawn, standing up: the same colour at the foot, lighter all the way to the tip
      c = mix(uTurf, mix(vec3(.6, .82, .34), vec3(.86, .94, .5), vOwn), smoothstep(.0, 1., u)); lit = 1.; through = 0.;
    }
    else if (part < .5) c = mix(vec3(.42, .68, .3), vec3(.56, .79, .36), u);
    else if (part < 1.5) c = mix(vec3(.4, .69, .32), vec3(.6, .84, .4), smoothstep(.1, .9, u));
    else if (part < 2.5) c = mix(vRoot, vTip, smoothstep(.12, .5, u)) * (.93 + .09 * step(.5, fract(vP.w * uMany / 12.566 + vP.z * .5)));
    else c = mix(uEye * 1.1, uEye * .86, smoothstep(.45, .8, u));
    c = mix(c, vec3(.74, .94, .46), vNew * .7);
    // A tired plant goes the way pressed flowers do: soft, a little gold at the edges, never grey.
    float l = dot(c, vec3(.35, .5, .15)), old = uPale * (1. - vNew) * step(part, 3.5); c = mix(c, mix(l * vec3(1.06, .97, .74), l * vec3(1.16, .94, .86), step(1.5, part)), old); c = mix(c, c * vec3(1.02, .86, .64), old * .7 * smoothstep(.72, 1., u) * step(.5, part));
    vec3 shadow = c * mix(vec3(.88, .85, .96), vec3(.66, .84, .78), green);
    c = mix(shadow, c, lit) + c * vec3(.2, .16, .04) * through * step(.5, part);
    c = mix(c, uTurf * .96, (1. - smoothstep(.0, .2, vLow)) * .75 * step(part, 1.5));         // stalks and leaves come up out of the grass, in its colour
    gl_FragColor = vec4(c * uLit, part > 3.5 ? smoothstep(.0, .4, u) : 1.);                   // grass has no feet: it fades up out of the lawn
  }`;

const make = (k: Kind, seed: number, time: Time, gust: Gust, many = false) => new ShaderMaterial({
  side: DoubleSide, transparent: true, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...(many && { MANY: 1 }), ...(k.spire && { SPIRE: 1 }) },
  uniforms: {
    uTall: { value: 0.01 }, uDroop: { value: 0 }, uSide: { value: 0 }, uOpen: { value: 0 }, uSize: { value: 0.01 }, uLost: { value: 0 }, uSince: { value: 0 }, uShoot: { value: 0 }, uBow: { value: 0 }, uUp: { value: k.up ?? 0.5 }, uPale: { value: 0 },
    uMany: { value: k.petals }, uLong: { value: k.long }, uWide: { value: k.wide }, uCup: { value: k.cup }, uLeaf: { value: [k.leaf[0], k.leaf[1]] }, uTime: time, uSeed: { value: seed }, uGust: gust,
    uTip: { value: rgb(k.colours[0]) }, uRoot: { value: rgb(k.colours[1]) }, uEye: { value: rgb(k.colours[2]) }, uTurf: { value: rgb("#8fc552") }, uLit: { value: rgb("#ffffff") },
  },
});

/** The shade a plant throws on the lawn, deeper once it has been watered. No bare earth: the grass grows right up to it. */
function useShade() {
  return useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uWet: { value: 0 }, uLit: { value: rgb("#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uWet; uniform vec3 uLit;
      void main(){ vec2 p = (vUv - .5) * 2. - vec2(.12, -.06); gl_FragColor = vec4(vec3(.16, .42, .26) * uLit, smoothstep(.9, .1, length(p)) * (.38 + .3 * uWet)); }`,
  }), []);
}

type Clump = [x: number, z: number, tall: number, tip: string, root: string];
const WHITE: [string, string] = ["#ffffff", "#fff3f6"], SKY: [string, string] = ["#bcd8ff", "#9bbffb"], BUTTER: [string, string] = ["#fff0a6", "#ffdf74"], ROSE: [string, string] = ["#ffcfdd", "#ffb0c8"];
/** The planting itself, drawn on paper first: grass that rises on both sides like a nest round the Finiboo, dark at the back and light in front, with
 *  drifts of one small flower running through it. The front corner on the right is only grass: the app has its three small icons there. */
const BORDER: Record<keyof typeof FILL, Clump[]> = {
  grass: sown(58, 11, (u, v) => [0.82 + u * 1.45 + v * 0.1, 0.95 - v * 3.5, 0.19 + v * 0.22 + u * 0.05]),
  tall: sown(22, 5, (u, v) => [1.25 + u * 1.25, -0.5 - v * 2.4, 0.62 + v * 0.36]),
  drift: LOOK === "daisy" ? sown(84, 23, (u, v) => [0.72 + u * 1.5 + v * 0.1, 1.05 - v * 3.7, 0.2 + v * 0.26 + u * 0.06]).map(([x, z, t]) => [x, z, t, ...WHITE]) : [
    [-1.3, 0.86, 0.24, ...WHITE], [-1.55, 0.62, 0.3, ...WHITE], [-0.98, 0.9, 0.18, ...WHITE], [-1.72, 0.2, 0.34, ...WHITE],
    [-0.8, -0.42, 0.24, ...SKY], [-1.06, -0.72, 0.3, ...SKY], [-1.78, -0.9, 0.42, ...SKY], [-1.36, -1.3, 0.4, ...SKY],
    [1.2, -0.3, 0.27, ...ROSE], [1.86, -0.35, 0.36, ...ROSE], [1.02, -0.62, 0.25, ...ROSE],
    [1.12, 0.62, 0.17, ...BUTTER], [1.05, -1.45, 0.34, ...BUTTER], [1.75, -1.5, 0.44, ...BUTTER],
  ],
};
/** Sows both sides from one plan, a little differently. */
function sown(n: number, seed: number, plan: (u: number, v: number) => [x: number, z: number, tall: number]): Clump[] {
  const h = (i: number) => { const x = Math.sin(i * 78.233 + seed) * 43758.5; return x - Math.floor(x); };
  return Array.from({ length: n }, (_, i) => { const [x, z, tall] = plan(h(i), ((i >> 1) + h(i + 200)) / (n / 2)); return [i % 2 ? x : -x, z, tall * (0.85 + h(i + 400) * 0.3), "", ""]; });
}
/** The grass at the back is in the shade of the trees, which is what lets the flowers in front of it shine. */
const TURF = { grass: "#8fc552", tall: "#6fae4c", drift: "#8fc552" };

/** One sort of plant, many times over, in one go. */
function Fill({ what, money, lit, time, gust }: { what: keyof typeof FILL; money: Money; lit: string; time: Time; gust: Gust }) {
  const k = FILL[what], spots = BORDER[what], feel = FEELS[money];
  const g = useDrawn(() => {
    const one = plant(k, 3, false), g = new InstancedBufferGeometry(), put = (name: string, n: number, v: number[]) => g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(v), n));
    g.setIndex(one.index);
    for (const a in one.attributes) g.setAttribute(a, one.attributes[a]);
    put("place", 4, spots.flatMap(([x, z, tall], i) => [x, z, tall, i * 2.37 + 0.6]));
    put("tip", 3, spots.flatMap((s) => rgb(s[3] || "#ffffff").toArray()));
    put("root", 3, spots.flatMap((s) => rgb(s[4] || "#ffffff").toArray()));
    g.instanceCount = spots.length;
    return g;
  }, [k, spots]);
  const m = useDrawn(() => { const m = make(k, 0, time, gust, true); m.uniforms.uTurf.value = rgb(TURF[what]); m.uniforms.uLit.value = rgb(lit); return m; }, [k, time, gust]);
  const grown = useRef(0), light = useMemo(() => rgb(lit), [lit]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), u = m.uniforms, near = (x: { value: number }, to: number, by: number) => { x.value += (to - x.value) * Math.min(1, d * by); };
    grown.current = Math.min(1, grown.current + d * 1.6);
    const up = 1 - (1 - grown.current) ** 3;
    u.uTall.value = up; u.uSize.value = up;
    near(u.uDroop, { bigdown: 2, down: 1.3, shut: 0.3 }[money as string] ?? 0, 1.6); near(u.uOpen, Math.max(0.42, feel.open), 1.6); near(u.uPale, money === "bigdown" ? 0.22 : money === "down" ? 0.08 : 0, 1.2);
    u.uLost.value = money === "bigdown" && k.spire === undefined ? 0.12 : 0;
    u.uLit.value.lerp(light, Math.min(1, d * 2));
  });
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />;
}

/** Everything in the garden that isn't a day of the price. The widget's photographs have it in too. */
export const Border = ({ x = 0, money, phase, time, gust }: { /** Where the Finiboo stands. */ x?: number; money: Money; phase: DayPart; time: Time; gust: Gust }) => {
  const lit = litBy(money, phase);
  return <group position-x={x}>{(Object.keys(FILL) as (keyof typeof FILL)[]).filter((k) => LOOK === "daisy" || k !== "drift").map((k) => <Fill key={k} what={k} money={money} lit={lit} time={time} gust={gust} />)}</group>;
};

/** What the scene may do to today's plant. */
export type Today = {
  /** Where it stands, and where its head is this moment. */ root: Vector3; head: Vector3;
  /** Held up by a pair of paws: 0 to 1. */ lift: number;
  /** A push. Sideways, and squashing up and down. */ nudge: (side: number, hop?: number) => void;
  /** Has the news reached it yet? Until then it still looks the way it did yesterday. */ told: boolean;
  /** 0 dry, 1 soaked. It dries by itself. */ wet: number;
};
/** Around the Finiboo, oldest at the front on the left and then round the back: low by its feet, tall behind. None is right behind it, where nobody would see. */
export
const BEDS: [number, number][] = [[-1.5, -0.62], [-1.2, -0.6], [-0.9, -0.62], [-0.62, -0.6], [0.58, -0.6], [0.88, -0.62], [1.1, 0]];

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
  const k = KINDS[LOOK === "tulip" ? 6 : LOOK === "daisy" ? 7 : 8], all = useRef<Group>(null), earth = useRef<Mesh>(null), touch = useRef<Mesh>(null), lit = useMemo(() => { const l = rgb(litBy(money, phase)); return today && money !== "bigdown" ? l.lerp(l.clone().set(1, 0.97, 0.9), 0.5) : l.lerp(l.clone().set(1, 0.97, 0.94), 0.3); }, [money, phase, today]); // today's has a light of its own
  const g = useDrawn(() => plant(k, bed), [k, bed]), soil = useShade();
  const m = useDrawn(() => make(k, bed * 1.37, time, gust), [k, bed, time, gust]);
  const st = useRef({ age: 0, tall: 0, vt: 0, droop: 0, vd: 0, side: 0, vs: 0, open: 0, vo: 0, size: 0, wet: 0 }).current;
  if (today) today.current.nudge = (side, hop = 0) => { st.vs += side; st.vt += hop; };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), u = m.uniforms;
    st.age += d;
    const up = st.age > wait, stiff = k.spire ? 0.5 : 1, told = !today || today.current.told, now = told ? day : was ?? day;
    // The whole garden feels the same thing at once: up, a little bowed, or right down.
    const MOOD: Record<Money, [droop: number, open: number, lost: number]> = { bigup: [-0.06, 1.1, 0], up: [0, 1, 0], rebound: [0, 1.08, 0], level: [0.08, 0.9, 0], swing: [0.15, 0.9, 0], shut: [0.3, 0.4, 0], down: [1.35, 0.78, 0.08], bigdown: [2.35, 0.5, 0.4] };
    let [droop, open, lost] = told ? MOOD[money] : [0, 1, 0], tall = HIGH(now.tall) * k.high, size = 1;
    tall = (0.62 + now.tall * 0.95) * (LOOK === "daisy" ? 0.95 : 1); size = LOOK === "sun" ? 0.62 : LOOK === "daisy" ? 1.05 : 1;
    if (LOOK === "tulip") { open *= droop > 0.5 ? 0.42 : 1; if (money === "down") lost = 0; } // a sad tulip is a closed one
    if (today) { size *= 1.5; tall = Math.max(told && money === "bigup" ? 1.75 : 0.95, tall * 1.08); } else droop *= 0.8; // the week keeps its height, so the graph can still be read
    if (today) {
      const held = today.current.lift;
      droop *= 1 - held * 0.82; open += held * 0.25;
    }
    droop *= stiff;
    // Springs, all four of them, so nothing ever just arrives.
    const pull = (v: number, x: number, to: number, stiff: number, damp: number) => v + ((to - x) * stiff - v * damp) * d;
    st.vt = pull(st.vt, st.tall, up ? tall : 0, 46, 7.4); st.tall = Math.max(0.01, st.tall + st.vt * d);
    st.vd = pull(st.vd, st.droop, droop, 22, 5); st.droop += st.vd * d;
    st.vs = pull(st.vs, st.side, today ? -0.1 : BEDS[bed][0] < 0 ? -0.06 : 0.08, 40, 3.2); st.side += st.vs * d;
    st.vo = pull(st.vo, st.open, up && st.tall > tall * 0.6 ? open : 0, 30, 6); st.open += st.vo * d;
    st.size += ((up ? size : 0) - st.size) * Math.min(1, d * 4);
    if (lost && !u.uLost.value) u.uSince.value = time.value - (today ? 0 : 40); // today's go one by one while you watch; the others have been at it for days
    u.uShoot.value += ((up && !now.rose && told ? 1 : 0) - u.uShoot.value) * Math.min(1, d * (today ? 0.35 : 1.5));
    const bow = -0.62; // all the same way, like one thought, and today's towards the Finiboo
    u.uBow.value = bow;
    u.uTall.value = st.tall; u.uDroop.value = st.droop; u.uSide.value = st.side; u.uOpen.value = Math.max(0, st.open); u.uSize.value = Math.max(0.01, st.size); u.uLost.value = lost;
    u.uPale.value += ((!told ? 0 : money === "bigdown" ? (today ? 0.2 : 0.25) : money === "down" ? (today ? 0.06 : 0.08) : 0) * (1 - (today?.current.lift ?? 0) * 0.6) - u.uPale.value) * Math.min(1, d * 1.5);
    u.uLit.value.lerp(lit, Math.min(1, d * 2));
    soil.uniforms.uLit.value.copy(u.uLit.value);
    const [x, z] = BEDS[bed], at = all.current!;
    at.position.set(today ? today.current.root.x + 0.2 : x, 0, today ? today.current.root.z : z);
    earth.current!.scale.setScalar(Math.min(1, st.age * 2.5));
    // Where its head has got to: the same bend, worked out again here so paws and faces can find it.
    let hx = 0, hy = 0, hz = 0;
    for (let i = 0; i < 12; i++) { const q = (i + 0.5) / 12, b = st.droop * (0.12 * q + 0.88 * q ** 3), f = b * (1 - Math.abs(bow)), s = st.side * q * q + gust.value * 0.75 * q * 0.95 + b * bow; hx += Math.sin(s) * Math.cos(f); hy += Math.cos(s) * Math.cos(f); hz += Math.sin(f); }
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
      <mesh ref={earth} position-y={0.012 + bed * 0.0005} rotation-x={-Math.PI / 2} material={soil} raycast={() => null} renderOrder={1}><planeGeometry args={[0.95, 0.62]} /></mesh>
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />
      <mesh ref={touch} visible={false} onPointerDown={(e) => { e.stopPropagation(); const s = e.point.x > all.current!.position.x + st.side ? -1 : 1; st.vs += s * 2.6; st.vt -= 0.7; onTouch(!!today, all.current!.position.x); }}><sphereGeometry args={[0.3, 8, 6]} /></mesh>
    </group>
  );
}
