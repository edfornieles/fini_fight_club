/** The garden a price grows. Seven plants for the last seven days, today's right beside the Finiboo. They are springy, living things:
 *  they shoot up, bud, open, bow in the wind, hang their heads, and can be lifted, watered and tickled. */
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, ShaderMaterial, type Vector3 } from "three";
import type { DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { FLAT, NOISE, rgb, type Time, useDrawn } from "../weather/kit";
import { type Day, FEELS, litBy, type Money } from "./moods";

type Kind = {
  petals: number; long: number; wide: number; cup: number; rows: number; colours: [tip: string, root: string, eye: string];
  /** Every stalk from the one root: how long beside the tallest, how it leans, how far it comes forward, how big its flower is. The first is the plant itself. */
  stalks: [long: number, lean: number, fwd: number, size: number][];
  /** Flowers all the way up each stalk, this many, still in bud at the top. */ spire?: number;
  /** How long and wide a leaf is, how many go up a stalk, and how many sit around the root. */ leaf: [long: number, wide: number, up: number, low: number];
  /** How tall it grows beside the others. */ high: number;
};
const ONE: Kind["stalks"][number] = [1, 0, 0, 1];
/** Old garden favourites, no two alike. `cup` is how far open one ever gets: a tulip never lies flat. */
const KINDS: Kind[] = [
  { petals: 14, long: 0.15, wide: 0.05, cup: 1.4, colours: ["#ffffff", "#ffe3ef", "#ffbf2e"], rows: 1, stalks: [ONE, [0.82, -0.42, 0.2, 0.84], [0.7, 0.4, 0.3, 0.8], [0.52, -0.18, 0.55, 0.7], [0.94, 0.2, -0.1, 0.72], [0.45, 0.62, 0.3, 0.6]], leaf: [0.7, 0.3, 2, 9], high: 0.72 }, // a clump of daisies
  { petals: 6, long: 0.23, wide: 0.165, cup: 0.55, colours: ["#ff9db8", "#f0447a", "#ffe08a"], rows: 1, stalks: [ONE, [0.8, -0.3, 0.2, 0.9], [0.66, 0.34, 0.24, 0.82]], leaf: [1.5, 0.2, 0, 8], high: 0.84 }, // tulips, all strap leaves
  { petals: 8, long: 0.17, wide: 0.115, cup: 1.3, colours: ["#dcc8ff", "#9a78f2", "#ffe79a"], rows: 1, stalks: [ONE, [0.78, -0.46, 0.25, 0.8], [0.72, 0.44, 0.1, 0.86], [0.55, 0.16, 0.5, 0.66]], leaf: [0.8, 0.22, 3, 6], high: 0.98 }, // cosmos
  { petals: 5, long: 0.1, wide: 0.075, cup: 1.05, colours: ["#a9c8ff", "#5a72e8", "#fffbe6"], rows: 1, stalks: [ONE, [0.8, -0.24, 0.05, 0.9], [0.68, 0.26, 0.15, 0.85]], spire: 17, leaf: [1.05, 0.42, 1, 8], high: 1.34 }, // delphinium
  { petals: 5, long: 0.13, wide: 0.115, cup: 1.2, colours: ["#ffd0dc", "#f56d9b", "#fff2b0"], rows: 1, stalks: [ONE, [0.76, 0.22, 0.05, 0.86]], spire: 13, leaf: [1.05, 0.55, 2, 7], high: 1.4 }, // hollyhock
  { petals: 6, long: 0.17, wide: 0.15, cup: 0.95, colours: ["#ffb36b", "#ff6a3d", "#5d2f2a"], rows: 1, stalks: [ONE, [0.84, 0.36, 0.2, 0.86], [0.7, -0.38, 0.25, 0.9], [0.5, 0.12, 0.55, 0.6]], leaf: [0.95, 0.2, 1, 10], high: 0.92 }, // poppies
  { petals: 16, long: 0.27, wide: 0.072, cup: 1.38, colours: ["#ffe062", "#ff9c1a", "#7b4a2a"], rows: 2, stalks: [ONE, [0.5, 0.5, 0.25, 0.42]], leaf: [1.15, 0.5, 4, 4], high: 1 }, // today's: a sunflower, the one the widget has always held
];
/** What fills the beds between them, low at the front and feathery at the back. */
const FILL: Record<"cushion" | "lavender" | "fern" | "grass", Kind> = {
  cushion: { petals: 5, long: 0.055, wide: 0.05, cup: 1.35, colours: ["#ffffff", "#ffffff", "#ffd75a"], rows: 1, stalks: [ONE, [0.9, -0.5, 0.2, 1], [0.95, 0.46, 0.3, 1], [0.8, -0.25, 0.7, 1.1], [0.72, 0.3, 0.8, 1], [0.86, -0.9, 0.3, 0.9], [0.84, 0.9, 0.25, 0.9], [0.62, 0, 1, 1.1], [1.02, -0.2, -0.2, 0.85], [1, 0.25, -0.3, 0.9]], leaf: [0.52, 0.42, 1, 12], high: 1 },
  lavender: { petals: 3, long: 0.045, wide: 0.035, cup: 0.8, colours: ["#ffffff", "#ffffff", "#ffffff"], rows: 1, stalks: [ONE, [0.86, -0.3, 0.2, 1], [0.9, 0.28, 0.15, 1], [0.72, -0.55, 0.3, 0.9], [0.76, 0.52, 0.3, 0.9], [0.94, -0.12, -0.2, 1], [0.8, 0.12, 0.45, 1]], spire: 9, leaf: [0.8, 0.09, 0, 14], high: 1 },
  fern: { petals: 0, long: 0, wide: 0, cup: 0, colours: ["#ffffff", "#ffffff", "#ffffff"], rows: 0, stalks: [ONE], leaf: [1.35, 0.44, 0, 13], high: 1 },
  grass: { petals: 0, long: 0, wide: 0, cup: 0, colours: ["#ffffff", "#ffffff", "#ffffff"], rows: 0, stalks: [ONE], leaf: [2, 0.075, 0, 26], high: 1 },
};
const STEM = 0, LEAF = 1, PETAL = 2, EYE = 3;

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
  uniform float uTall, uDroop, uSide, uOpen, uSize, uLong, uWide, uCup, uTime, uSeed, uGust, uLost, uSince, uShoot; uniform vec2 uLeaf; uniform vec3 uTip, uRoot, uEye;
  #ifdef MANY
    attribute vec4 place; attribute vec3 tip, root;
  #endif
  varying vec3 vN, vTip, vRoot; varying vec4 vP; varying float vUp, vLow, vNew;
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
    float s = part < .5 ? position.x : part < 1.5 ? position.z : on.x;
    // Up the stem in small steps, each a little more bent than the last: a bend, not a hinge.
    vec3 p = vec3(way.y * .1, 0., way.z * .05), T = vec3(0., 1., 0.); float side = 0., fwd = 0.;
    float air = sin(uTime * 1.25 + seed * 5. + mine) * .07 + sin(uTime * 2.9 + seed * 9. + mine) * .025;
    float blow = uGust * (.75 + .3 * sin(uTime * 4.6 - seed) + .1 * sin(uTime * 11. + seed * 3.));
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + .5) / 12.; if (k > s) break;
      side = uSide * k * k + air * k + blow * k * .95 + way.y * (1.1 - .75 * k); fwd = droop * (.18 * k + .82 * k * k * k) + way.z * (1. - k) * .8;
      T = normalize(vec3(sin(side) * cos(fwd), cos(side) * cos(fwd), sin(fwd)));
      p += T * tall / 12.;
    }
    vec3 F = normalize(vec3(0., 0., 1.) - T * T.z), R = cross(T, F);              // F faces you, R is to the side
    vec3 N = F; float up = 0.;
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
      float wave = 1. + .1 * sin(u * 19. + spin * 3.) * step(.3, uLeaf.y);
      p += out_ * u * big * mix(1., .62, low) + T * big * (u * rise - u * u * hang * rise * 1.15) + across * w * big * uLeaf.y * .5 * wave * sin(3.1416 * pow(u, .7)) + T * abs(w) * big * .06;
      p.x += (blow * .5 + air * .6) * u * u * big * .6; p.y = max(p.y, .012);
      N = normalize(T - out_ * (.75 - 2. * u * hang) * .6 - across * w * .5); up = u;
    } else {
      // The head: it looks out at you when it is well, and at the ground when it is not. Up a spire they look every way there is to look.
      #ifdef SPIRE
        vec3 A = normalize((cos(on.y) * F + sin(on.y) * R) + T * (.1 - .5 * clamp(droop, 0., 1.)));
        float top = (on.x - .42) / .58, open = uOpen * smoothstep(1.05, .5, top + .35 * (1. - min(uOpen, 1.))); size *= mix(1.12, .4, top * top); p += A * .02;
      #else
        vec3 A = normalize(F * .9 + T * .5 + R * way.y * .6); float open = uOpen;
      #endif
      vec3 E1 = -normalize(cross(A, vec3(1., 0., .0001))), E2 = -cross(A, E1);
      float who = h1(spin * 1.7 + seed * .37 + position.z * .43 + on.x * 5. + mine), age = uTime - uSince - who * 30., gone = step(1. - uLost, h1(who * 91.)) * step(0., age);
      if (part < 2.5) {
        float u = position.x, w = position.y, phi = mix(.1, uCup, clamp(open, 0., 1.15)) - position.z * .32, len = uLong * size * mix(.72, 1., open);
        vec3 rad = cos(spin) * E1 + sin(spin) * E2, dir = sin(phi) * rad + cos(phi) * A, nor = -cos(phi) * rad + sin(phi) * A, across = cross(dir, nor);
        float shape = pow(u, .55) * sqrt(max(0., 1. - pow(u, 3.2))) * 1.12;
        vec3 q = rad * .045 * size * step(.12, uLong) + dir * u * len + across * w * uWide * size * shape + nor * len * (.24 * u * u * open - .13 * (1. - w * w) * u) + A * position.z * .018;
        N = normalize(nor - across * w * .55 + dir * (.1 - u * .35)); up = u;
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
const FRAGMENT = `varying vec3 vN, vTip, vRoot; varying vec4 vP; varying float vUp, vLow, vNew; uniform vec3 uEye, uLit, uLeafy; uniform float uPale;
  void main(){
    float part = floor(vUp / 10. + .02), u = vUp - part * 10.; vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    // The sun is high on the left. What it shines through glows, and what it doesn't reach is cool.
    vec3 sunward = normalize(vec3(-.52, .72, .46)); float sun = dot(n, sunward), lit = smoothstep(-.45, .7, sun), through = smoothstep(.1, -.8, sun), green = step(part, 1.5);
    vec3 c;
    if (part < .5) c = mix(vec3(.3, .55, .27), vec3(.55, .78, .37), u);
    else if (part < 1.5) { c = mix(vec3(.24, .52, .28), vec3(.56, .8, .36), u * .8 + .1) * uLeafy; float rib = abs(vP.y); c = mix(c, c * 1.18 + .05, smoothstep(.1, .02, rib)); c *= .95 + .07 * smoothstep(.0, .5, sin(u * 34. - rib * 9.)); }
    else if (part < 2.5) { c = mix(vRoot * .94, vTip, smoothstep(.08, .85, u)); c *= 1. - .1 * smoothstep(.12, .0, abs(abs(vP.y) - .38)) * (1. - u); c += .07 * smoothstep(.75, 1., u); c *= (1. - .16 * pow(abs(vP.y), 4.)) * (1. - .1 * vP.z); }
    else { c = mix(uEye * 1.12, uEye * .8, u); vec2 q = vec2(cos(vP.w), sin(vP.w)) * vP.x * 5.; c *= .88 + .24 * step(.5, fract(sin(dot(floor(q * 1.6), vec2(12.9, 78.2))) * 43758.5)); }
    c = mix(c, vec3(.68, .9, .42), vNew * .6);
    // A tired plant goes the way pressed flowers do: soft, a little gold at the edges, never grey.
    float l = dot(c, vec3(.35, .5, .15)); c = mix(c, mix(l * vec3(1.06, .97, .74), l * vec3(1.16, .94, .86), step(1.5, part)), uPale * (1. - vNew)); c = mix(c, c * vec3(1.02, .86, .64), uPale * .7 * smoothstep(.72, 1., u) * step(.5, part) * (1. - vNew));
    vec3 shadow = c * mix(vec3(.72, .68, .92), vec3(.52, .74, .74), green);
    c = mix(shadow, c, lit) + c * vec3(.34, .28, .06) * through * step(.5, part) + vec3(1., .93, .74) * .13 * smoothstep(.6, 1., sun);
    c *= mix(1., .6 + .4 * smoothstep(-.02, .22, vLow), green);                               // deep down among the stalks it is dim
    gl_FragColor = vec4(c * uLit, 1.);
  }`;

const make = (k: Kind, seed: number, time: Time, gust: Gust, many = false) => new ShaderMaterial({
  side: DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...(many && { MANY: 1 }), ...(k.spire && { SPIRE: 1 }) },
  uniforms: {
    uTall: { value: 0.01 }, uDroop: { value: 0 }, uSide: { value: 0 }, uOpen: { value: 0 }, uSize: { value: 0.01 }, uLost: { value: 0 }, uSince: { value: 0 }, uShoot: { value: 0 }, uPale: { value: 0 },
    uLong: { value: k.long }, uWide: { value: k.wide }, uCup: { value: k.cup }, uLeaf: { value: [k.leaf[0], k.leaf[1]] }, uTime: time, uSeed: { value: seed }, uGust: gust,
    uTip: { value: rgb(k.colours[0]) }, uRoot: { value: rgb(k.colours[1]) }, uEye: { value: rgb(k.colours[2]) }, uLeafy: { value: rgb("#ffffff") }, uLit: { value: rgb("#ffffff") },
  },
});

/** Earth: a soft little mound, darker once it has been watered. */
function useEarth() {
  return useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uWet: { value: 0 }, uLit: { value: rgb("#ffffff") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uWet; uniform vec3 uLit;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      void main(){ vec2 p = (vUv - .5) * 2.; float a = atan(p.y, p.x), r = length(p) * (1. + .07 * sin(a * 7.) + .05 * sin(a * 13. + 2.));
        vec3 c = mix(vec3(.36, .29, .23), vec3(.52, .4, .29), smoothstep(-.4, .7, p.y - r * .3)); c *= .93 + .12 * h(floor(p * 9.));
        c = mix(c, vec3(.27, .2, .18), uWet * smoothstep(.95, .3, r));
        float soil = smoothstep(.72, .5, r), shade = smoothstep(1., .2, r) * .42;
        gl_FragColor = vec4(mix(vec3(.08, .2, .15), c * uLit, soil), max(soil * .9, shade)); }`,
  }), []);
}

type Clump = [x: number, z: number, tall: number, tip: string, root: string];
/** The planting itself, drawn on paper first: two beds that open like arms around the Finiboo. Low and bright at its feet, feathery at the back,
 *  and quiet leaves in between, so the eye always comes home to the middle. The front corner on the right is only leaves: the app has its three small icons there. */
const BORDER: Record<keyof typeof FILL, Clump[]> = {
  cushion: [
    [-1.32, 0.95, 0.26, "#fff4fb", "#ffc2dc"], [-0.92, 0.82, 0.2, "#b7d6ff", "#7aa4f4"], [-1.5, 0.42, 0.32, "#a9ccff", "#6f97ef"], [-0.78, 0.2, 0.2, "#fff3c9", "#ffd873"], [-1.12, -0.3, 0.3, "#ffd3e2", "#ff9dbd"], [-1.85, -0.3, 0.38, "#ffffff", "#ffe9b8"], [-0.8, -0.95, 0.26, "#b7d6ff", "#7aa4f4"],
    [1.12, 0.62, 0.2, "#b7d6ff", "#7aa4f4"], [1.26, -0.02, 0.27, "#ffd3e2", "#ff9dbd"], [1.82, -0.15, 0.34, "#fff3c9", "#ffd873"], [0.95, -0.7, 0.24, "#ffffff", "#ffe0ec"], [1.05, -1.5, 0.3, "#b7d6ff", "#7aa4f4"],
  ],
  lavender: [
    [-1.92, 0.55, 0.62, "#c9b4ff", "#7f63dd"], [-1.62, -1.35, 0.8, "#c9b4ff", "#7f63dd"], [-2.15, -1.0, 0.85, "#d8b8f6", "#9a6fd6"], [-0.95, -2.0, 0.72, "#ffc7dc", "#ee7fae"],
    [2.1, 0.15, 0.64, "#c9b4ff", "#7f63dd"], [1.95, -1.25, 0.86, "#d8b8f6", "#9a6fd6"], [0.98, -2.2, 0.74, "#c9b4ff", "#7f63dd"], [2.3, -2.1, 0.95, "#ffc7dc", "#ee7fae"],
  ],
  fern: [[-1.15, 0.6, 0.27, "", ""], [-1.7, 0.05, 0.42, "", ""], [-0.72, -0.5, 0.28, "", ""], [-1.35, -1.75, 0.6, "", ""], [-2.1, -1.9, 0.75, "", ""], [1.45, 0.62, 0.24, "", ""], [1.5, 0.2, 0.38, "", ""], [1.82, 0.5, 0.36, "", ""], [1.62, -0.6, 0.45, "", ""], [1.0, -1.05, 0.34, "", ""], [1.65, -1.75, 0.62, "", ""], [0.86, 0.6, 0.15, "", ""]],
  grass: [[-2.2, 0.0, 0.6, "", ""], [-1.75, -2.45, 0.9, "", ""], [-1.05, -2.75, 0.7, "", ""], [2.15, -0.6, 0.62, "", ""], [1.75, -2.6, 0.92, "", ""], [1.05, -2.85, 0.7, "", ""], [-1.62, 0.75, 0.3, "", ""], [1.92, 0.45, 0.3, "", ""]],
};
const LEAFY = { cushion: "#e6f2d6", lavender: "#d3e6dc", fern: "#d2ecc0", grass: "#e4eebc" };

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
  const m = useDrawn(() => { const m = make(k, 0, time, gust, true); m.uniforms.uLeafy.value = rgb(LEAFY[what]); m.uniforms.uLit.value = rgb(lit); return m; }, [k, time, gust]);
  const grown = useRef(0), light = useMemo(() => rgb(lit), [lit]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), u = m.uniforms, near = (x: { value: number }, to: number, by: number) => { x.value += (to - x.value) * Math.min(1, d * by); };
    grown.current = Math.min(1, grown.current + d * 1.6);
    const up = 1 - (1 - grown.current) ** 3;
    u.uTall.value = up; u.uSize.value = up;
    near(u.uDroop, feel.droop * 0.75, 1.6); near(u.uOpen, Math.max(0.3, feel.open), 1.6); near(u.uPale, money === "bigdown" ? 0.22 : money === "down" ? 0.08 : 0, 1.2);
    u.uLost.value = money === "bigdown" && k.spire === undefined ? 0.12 : 0;
    u.uLit.value.lerp(light, Math.min(1, d * 2));
  });
  return <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />;
}

/** The dark, crumbly ground the beds are dug in, with a soft edge where the lawn starts. */
function Dug({ lit }: { lit: string }) {
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uLit: { value: rgb(lit) } },
    vertexShader: "varying vec2 vAt; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vAt = vec2(position.x, -position.y); gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `varying vec2 vAt; uniform vec3 uLit; ${NOISE}
      float to(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
      void main(){
        vec2 p = vAt; float x = abs(p.x + .03);
        float d = min(to(vec2(x, p.y), vec2(1.32, .72), vec2(1.66, -.5)), min(to(vec2(x, p.y), vec2(1.66, -.5), vec2(1.7, -1.6)), to(vec2(x, p.y), vec2(1.7, -1.6), vec2(1.35, -2.6))));
        d += (noise(p * 4.) - .5) * .2 + (noise(p * 13.) - .5) * .07;
        float soil = smoothstep(.56, .47, d), shade = smoothstep(.86, .4, d);
        vec3 c = mix(vec3(.27, .24, .19), vec3(.44, .35, .25), noise(p * 7.)); c *= .86 + .28 * noise(p * 38.); c = mix(c, vec3(.2, .33, .2), .5 * smoothstep(.45, .7, noise(p * 3.1 + 4.)));
        gl_FragColor = vec4(mix(vec3(.06, .22, .14), c * uLit, soil), max(soil * .94, shade * .34));
      }`,
  }), []);
  useEffect(() => { m.uniforms.uLit.value = rgb(lit); }, [m, lit]);
  return <mesh position={[0, 0.008, -0.8]} rotation-x={-Math.PI / 2} material={m} raycast={() => null} renderOrder={0}><planeGeometry args={[6, 5]} onUpdate={(g) => g.translate(0, 0, 0)} /></mesh>;
}

/** Everything in the garden that isn't a day of the price. The widget's photographs have it in too. */
export const Border = ({ x = 0, money, phase, time, gust }: { /** Where the Finiboo stands. */ x?: number; money: Money; phase: DayPart; time: Time; gust: Gust }) => {
  const lit = litBy(money, phase);
  return <group position-x={x}><Dug lit={lit} />{(Object.keys(FILL) as (keyof typeof FILL)[]).map((k) => <Fill key={k} what={k} money={money} lit={lit} time={time} gust={gust} />)}</group>;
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
const BEDS: [number, number][] = [[-1.0, 0.44], [-1.4, -0.42], [-1.0, -1.35], [-1.42, -2.2], [1.36, -2.3], [1.5, -1.05], [0.84, 0.06]];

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
  const m = useDrawn(() => make(k, bed * 1.37, time, gust), [k, bed, time, gust]);
  const st = useRef({ age: 0, tall: 0, vt: 0, droop: 0, vd: 0, side: 0, vs: 0, open: 0, vo: 0, size: 0, wet: 0 }).current;
  if (today) today.current.nudge = (side, hop = 0) => { st.vs += side; st.vt += hop; };

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), feel = FEELS[money], u = m.uniforms;
    st.age += d;
    const up = st.age > wait, stiff = k.spire ? 0.5 : 1, told = !today || today.current.told, now = told ? day : was ?? day;
    let droop = feel.droop + (now.rose ? 0 : 0.42) + bed * 0.02, open = feel.open * (now.rose ? 1 : 0.7), tall = HIGH(now.tall) * k.high, lost = now.rose ? 0 : 0.12, size = 1;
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
    u.uTall.value = st.tall; u.uDroop.value = st.droop; u.uSide.value = st.side; u.uOpen.value = Math.max(0, st.open); u.uSize.value = Math.max(0.01, st.size); u.uLost.value = lost;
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
      <mesh ref={earth} position-y={0.012 + bed * 0.0005} rotation-x={-Math.PI / 2} material={soil} raycast={() => null} renderOrder={1}><planeGeometry args={[0.8, 0.6]} /></mesh>
      <mesh geometry={g} material={m} frustumCulled={false} raycast={() => null} />
      <mesh ref={touch} visible={false} onPointerDown={(e) => { e.stopPropagation(); const s = e.point.x > all.current!.position.x + st.side ? -1 : 1; st.vs += s * 2.6; st.vt -= 0.7; onTouch(!!today, all.current!.position.x); }}><sphereGeometry args={[0.3, 8, 6]} /></mesh>
    </group>
  );
}
