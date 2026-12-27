/**
 * Two cards trading places. They draw back and gather light, whirl around each other until only their light is
 * left, burst, and come out in each other's place. Everything that flies is in the colours and signs of their elements.
 * On the swaps page the same two cards follow what the person does: see `Act`.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AddEquation, BufferAttribute, BufferGeometry, type CanvasTexture, Color, CustomBlending, DoubleSide, type Group, type MeshBasicMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector3 } from "three";
import { roster } from "../../game/run/roster";
import { ELEMENTS, elementsOf, type Element } from "../../world/cards";
import { canvas, Foil, useStudio } from "../home/foil";
import { CardWindow } from "../home/CardWindow";
import { useCardBack, useCardFront, useCardShape } from "../home/PackCards";
import { brightest, SHAPES } from "./signs";

const byId = new Map(roster.map((f) => [f.tokenId, f]));
const elementOf = (id: number) => brightest(elementsOf(byId.get(id)!));

/** Seconds from the first stir: they whirl, burst, fly apart (after one held breath) and land. */
const WHIRL = 0.95, OUT = 2.0, LAND = 2.5;
export const BURST = 1.9;
const REST = 1.1, LOOP = 6.4;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const part = (s: number, from: number, to: number) => clamp((s - from) / (to - from));
const smooth = (u: number) => u * u * (3 - 2 * u);
const back = (u: number) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;

/** What the two cards are doing, when they wait for someone: lying ready, drawn to each other, holding their breath,
 *  whirling into one offer, or tied together until a friend says yes. */
export type Act = "rest" | "pull" | "ask" | "seal" | "sealed";
const WAITS: Record<Act, number> = { rest: 0, pull: 0.45, ask: 0.8, seal: LAND + 3, sealed: LAND + 3 };

/** Half turns around the middle: an odd number in all, so they end up swapped. One fewer brings them back to their own places. */
const turned = (s: number, home: boolean) => -0.08 * smooth(part(s, 0, 0.8)) + (home ? 1.58 : 2.58) * part(s, WHIRL, BURST) ** 2.2 + 0.5 * (1 - (1 - part(s, OUT, LAND)) ** 3);
const reach = (s: number) => (s < OUT ? 0.8 + 0.13 * smooth(part(s, 0, 0.8)) - 0.67 * smooth(part(s, WHIRL, BURST)) : 0.26 + 0.54 * back(part(s, OUT, LAND)));
function place(s: number, i: number, turn: number, to: Vector3, home = false) {
  const a = Math.PI * (turn + i + turned(s, home)), r = reach(s);
  return to.set(-Math.cos(a) * r, Math.sin(a) * r * 0.55, Math.sin(a) * 0.8);
}
/** How far they have turned to light. */
const lit = (s: number) => (s < BURST ? smooth(part(s, 0.55, 1.5)) : 1 - smooth(part(s, OUT, OUT + 0.4)));

/** Light adds to whatever is behind it, the page too. `add` in a shader says how much of it is light. */
const paint = (uniforms: ShaderMaterial["uniforms"], vertexShader: string, fragmentShader: string) =>
  new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
const FLAT = "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

const COLOURS = "uniform vec3 one, two; uniform float t, charge, age;";
const RAYS = `varying vec2 p; ${COLOURS}
void main(){
  float r = length(p), a = atan(p.y, p.x), edge = smoothstep(1., .35, r);
  vec3 side = mix(one, two, smoothstep(-.25, .25, sin(a + t * 3.)));
  float after = age < 0. ? 0. : exp(-age * 1.9);
  float rays = smoothstep(.15, .75, sin(a * 11. + t * 1.6) * .5 + sin(a * 5. - t * 2.3) * .5);
  float glow = exp(-r * 4.2) * (charge * 1.1 + after * 1.5);
  gl_FragColor = vec4((side * (glow + rays * edge * (charge * .3 + after * 1.1)) + vec3(1.) * exp(-r * 9.) * (charge * .7 + after)) , 0.);
}`;
const FLASH = `varying vec2 p; ${COLOURS}
float ring(float r, float at, float w){ return smoothstep(w, 0., abs(r - at)); }
void main(){
  float r = length(p), a = atan(p.y, p.x), b = max(age, 0.), on = step(0., age);
  float hit = on * exp(-b * 6.5);
  float star = max(exp(-abs(p.y) * 46.) * exp(-abs(p.x) * 2.2), exp(-abs(p.x) * 46.) * exp(-abs(p.y) * 3.2));
  float out1 = 1. - exp(-b * 3.6), out2 = 1. - exp(-max(b - .09, 0.) * 3.), gone = on * exp(-b * 2.6);
  float lines = pow(max(0., sin(a * 37. + floor(t * 22.) * 2.4)), 14.) * smoothstep(.22, .6, r) * smoothstep(1., .75, r);
  vec3 c = vec3(1.) * (exp(-r * r * 14.) * hit * 2.4 + star * hit * 2.);
  c += one * ring(r, out1 * .92, .055) * gone * 1.7 + two * ring(r, out2 * .74, .04) * gone * 1.7;
  c += vec3(1.) * ring(r, out1 * .92, .014) * gone;
  c += mix(one, two, step(0., p.x)) * lines * (smoothstep(.75, 1., charge) * .7 + hit);
  gl_FragColor = vec4(c * smoothstep(1., .93, r), 0.);
}`;
/** One line of light around both cards and between them, in front of them and behind, with two sparks running along it. */
const TIE_V = `attribute vec2 at; uniform float t; varying vec2 p; varying float side;
vec3 path(float u){ float a = u * 6.28319; return vec3(cos(a) * 1.72, sin(a * 2.) * 1.36 + sin(t * .9 + a) * .05, sin(a * 2.) * .5); }
void main(){
  vec4 a = modelViewMatrix * vec4(path(at.x), 1.), b = modelViewMatrix * vec4(path(at.x + .002), 1.);
  vec2 along = normalize(b.xy - a.xy);
  a.xy += vec2(-along.y, along.x) * at.y * .13 * length(modelMatrix[0].xyz);
  p = at; side = path(at.x).x; gl_Position = projectionMatrix * a;
}`;
const TIE = `varying vec2 p; varying float side; uniform vec3 one, two; uniform float t, tie;
void main(){
  float y = p.y * p.y, k = fract(p.x * 2. - t * .42), run = pow(k, 5.) * smoothstep(1., .965, k);
  vec3 c = mix(one, two, smoothstep(-.5, .5, side));
  gl_FragColor = vec4((mix(c, vec3(1.), .25) * exp(-y * 5.) * (.32 + run * 1.3) + vec3(1.) * exp(-y * 40.) * (.45 + run)) * smoothstep(1., .7, abs(p.y)) * tie, 0.);
}`;
const HALO = `varying vec2 p; uniform vec3 one; uniform float power;
void main(){
  vec2 q = abs(p * vec2(1.66, 2.3)) - vec2(.83, 1.4525) + .12;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .12;
  float g = d < 0. ? 0. : exp(-d * 6.5) * smoothstep(1., .8, max(abs(p.x), abs(p.y)));
  gl_FragColor = vec4(mix(one, vec3(1.), .25 * power) * g * power * 1.5, 0.);
}`;
const TRAIL_V = "attribute vec2 at; varying vec2 p; void main(){ p = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const TRAIL = `varying vec2 p; uniform vec3 one; uniform float power;
void main(){
  float y = abs(p.y), k = 1. - p.x, streak = .55 + .45 * sin(p.y * 19. + p.x * 5.);
  gl_FragColor = vec4((one * streak * smoothstep(1., .3, y) + vec3(1.) * exp(-y * y * 26.) * .8) * k * k * power, 0.);
}`;

/** What flies: drawn in, then flung out, then shaken off where each card lands. One draw for all of it. */
const FLY_V = `attribute vec4 seed; attribute vec3 kind; attribute vec3 tint; ${COLOURS} uniform float tall; uniform vec2 land; varying vec3 hue; varying vec2 look; varying float fade, add, cell;
void main(){
  hue = tint; cell = kind.y; add = kind.z; look = vec2(seed.y * 6.28 + t * (seed.z - .5) * 9., 1.);
  vec3 at = vec3(0.); float size = seed.w, a = seed.x * 6.2832; fade = 0.;
  if (kind.x < .5) {
    float u = fract(t * (.7 + seed.z * .5) + seed.y), r = (1. - u) * (1.1 + seed.z * .9);
    a += u * 3.4;
    at = vec3(cos(a) * r, sin(a) * r * .8, .3);
    fade = charge * smoothstep(0., .25, u) * (1. - smoothstep(.85, 1., u)); size *= .5 + u * .5;
  } else if (kind.x < 1.5) {
    float b = age, far = (1. - exp(-b * 2.7)) * (.7 + seed.y * 1.9);
    at = vec3(cos(a) * far, sin(a) * far * .85 + b * .25 - b * b * .5, .5 + seed.z * far * .9);
    fade = step(0., b) * (1. - smoothstep(.75 + seed.z * .7, 1.35 + seed.z * .8, b));
    look.y = abs(cos(b * (5. + seed.z * 9.) + seed.y * 6.));
    if (cell < 2.5) look = vec2(sin(b * 4. + seed.y * 6.) * .5, 1.);
  } else {
    float side = kind.x < 2.5 ? -1. : 1., b = side < 0. ? land.x : land.y, far = 1. - exp(-b * 4.);
    at = vec3(side * .8 + cos(a) * far * (.75 + seed.y * .5), sin(a) * far * (.95 + seed.y * .4), .5);
    fade = step(0., b) * (1. - smoothstep(.25, .8 + seed.z * .3, b));
  }
  vec4 mv = modelViewMatrix * vec4(at, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = fade > 0. ? size * tall * .5 * projectionMatrix[1][1] * length(modelMatrix[0].xyz) / -mv.z : 0.;
}`;
const FLY = `uniform sampler2D map; varying vec3 hue; varying vec2 look; varying float fade, add, cell;
void main(){
  vec2 q = gl_PointCoord - .5; float c = cos(look.x), s = sin(look.x);
  q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.x /= max(look.y, .12);
  if (max(abs(q.x), abs(q.y)) > .5) discard;
  vec4 m = texture2D(map, vec2((q.x + .5 + cell) / 4., .5 - q.y));
  float k = m.a * fade;
  gl_FragColor = vec4(m.rgb * hue * k * (1. + (1. - look.y) * .5), k * (1. - add));
}`;

/** Their two signs, a glint and a scrap of foil, side by side. */
const sheet = (of: Element[]) => canvas(512, 128, (g) => {
  of.forEach((e, i) => {
    g.fillStyle = ELEMENTS[e].color;
    g.strokeStyle = "#fff";
    g.lineWidth = 7;
    g.beginPath();
    g.arc(i * 128 + 64, 64, 55, 0, 7);
    g.fill();
    g.stroke();
    g.save();
    g.translate(i * 128 + 64 - 45, 64 - 45);
    g.scale(3.75, 3.75);
    g.fillStyle = "#fff";
    g.fill(new Path2D(SHAPES[e]), "evenodd");
    g.restore();
  });
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(320, 4);
  for (const [x, y] of [[380, 64], [320, 124], [260, 64], [320, 4]]) g.quadraticCurveTo(320, 64, x, y);
  g.fill();
  const shine = g.createLinearGradient(400, 20, 490, 110);
  ["#ffffff", "#ffc4ea", "#bfeaff", "#fff3b8", "#ffffff"].forEach((c, i) => shine.addColorStop(i / 4, c));
  g.fillStyle = shine;
  g.beginPath();
  g.moveTo(412, 26);
  g.lineTo(492, 14);
  g.lineTo(482, 100);
  g.lineTo(404, 116);
  g.fill();
});
/** As it is on the page, since these shaders write straight to the screen. */
const onScreen = (hex: string) => new Color(hex).convertLinearToSRGB();

/** `signs`: a card that lands throws off its own signs too. */
function flying(one: Color, two: Color, signs: boolean) {
  const seed: number[] = [], kind: number[] = [], tint: number[] = [], white = new Color(1, 1, 1);
  const add = (n: number, when: number, cell: (i: number) => number, light: number, size: [number, number], c: (i: number) => Color) => {
    for (let i = 0; i < n; i++) {
      seed.push((i + Math.random() * 0.8) / n, Math.random(), Math.random(), size[0] + Math.random() * (size[1] - size[0]));
      kind.push(when, cell(i), light);
      tint.push(...c(i).toArray());
    }
  };
  const own = (i: number) => (i % 2 ? one : two), pale = (i: number) => (i % 3 ? own(i).clone().lerp(white, 0.35) : white);
  add(46, 0, () => 2, 1, [0.08, 0.2], pale);
  add(70, 1, () => 3, 0, [0.07, 0.19], pale);
  add(36, 1, () => 2, 1, [0.12, 0.34], pale);
  add(14, 1, (i) => i % 2, 0, [0.17, 0.3], () => white);
  add(16, 2, () => 2, 1, [0.1, 0.24], () => white);
  add(16, 3, () => 2, 1, [0.1, 0.24], () => white);
  if (signs) for (const side of [0, 1]) { add(11, 2 + side, () => side, 0, [0.16, 0.32], () => white); add(14, 2 + side, () => 3, 0, [0.07, 0.17], pale); }
  const g = new BufferGeometry(), n = seed.length / 4;
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("seed", new BufferAttribute(new Float32Array(seed), 4));
  g.setAttribute("kind", new BufferAttribute(new Float32Array(kind), 3));
  g.setAttribute("tint", new BufferAttribute(new Float32Array(tint), 3));
  return g;
}

const STEPS = 30;
function ribbon(steps = STEPS) {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let k = 0; k <= steps; k++) {
    at.push(k / steps, -1, k / steps, 1);
    if (k < steps) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array((steps + 1) * 6), 3));
  g.setAttribute("at", new BufferAttribute(new Float32Array(at), 2));
  g.setIndex(index);
  return g;
}

const v = new Vector3();
/** Nobody chosen yet: the light on that side. */
const NOBODY = ["#ff9fd3", "#7fd0fb"];
/** `once`: a single trade that ends in the burst, where the page takes over. `act`: they wait for the person instead, and nobody may be chosen yet. `still`: nothing moves. */
export function SwapFx({ ids, once = false, act, still = false, onTime, onDim, onLand }: { ids: [number | null, number | null]; once?: boolean; act?: Act; still?: boolean; /** Seconds from the first stir, on every frame. */ onTime?: (s: number) => void; /** How dark it should be behind them, 0 to 1. */ onDim?: (dark: number) => void; /** Someone new has turned face up. */ onLand?: () => void }) {
  const [a, b] = ids, anyone = roster[0].tokenId;
  // On the swaps page whoever is on a card is there in 3D. The endless one is only a picture of a swap, so it has pictures.
  const real = !!act || once;
  const env = useStudio(), shape = useCardShape(), logo = useCardBack(), mine = useCardFront(a ?? anyone, !real), theirs = useCardFront(b ?? anyone, !real);
  const tall = useThree((s) => s.size.height * s.viewport.dpr);
  const all = useRef<Group>(null), cards = useRef<(Group | null)[]>([]), whites = useRef<(MeshBasicMaterial | null)[]>([]), time = useRef(act ? 0 : once ? -0.45 : -REST), turn = useRef(0);
  // How many half turns each card still has to make to show its face, and how long ago it did.
  const show = useRef([0, 1].map((i) => ({ id: act && !still ? null : ids[i], left: act && (!still || ids[i] === null) ? 1 : 0, since: 9 }))).current, tied = useRef(0), dark = useRef(act === "rest" ? 0 : 1);
  const staged = !!act;
  const [paints] = useState(() => {
    const shared = { one: { value: new Color() }, two: { value: new Color() }, t: { value: 0 }, charge: { value: 0 }, age: { value: -1 } };
    const map = { value: null as CanvasTexture | null }, tallness = { value: 1 }, land = { value: new Vector2(-1, -1) }, tie = { value: 0 };
    const sides = [shared.one, shared.two];
    return {
      shared, map, tall: tallness, land, tie, glow: [new Color(), new Color()],
      rays: paint(shared, FLAT, RAYS), flash: paint(shared, FLAT, FLASH), fly: paint({ ...shared, map, tall: tallness, land }, FLY_V, FLY),
      halos: sides.map((one) => paint({ one, power: { value: 0 } }, FLAT, HALO)),
      trails: sides.map((one) => ({ geometry: ribbon(), material: paint({ one, power: { value: 0 } }, TRAIL_V, TRAIL) })),
      line: { geometry: ribbon(160), material: paint({ ...shared, tie }, TIE_V, TIE) },
    };
  });
  const fx = useMemo(() => {
    const els = [a, b].map((id, i): Element => (id === null ? (i ? "sky" : "light") : elementOf(id)));
    const colours = [a, b].map((id, i) => (id === null ? NOBODY[i] : ELEMENTS[els[i]].color)), [one, two] = colours.map(onScreen), map: CanvasTexture = sheet(els);
    map.colorSpace = NoColorSpace; // As painted: see `onScreen`.
    return { one, two, map, glow: colours.map((c) => new Color(c).lerp(new Color("#fff"), 0.5)), geometry: flying(one, two, staged) };
  }, [a, b, staged]);
  useLayoutEffect(() => {
    paints.shared.one.value.copy(fx.one);
    paints.shared.two.value.copy(fx.two);
    paints.map.value = fx.map;
    fx.glow.forEach((c, i) => [0, 1].forEach((k) => whites.current[i * 2 + k]?.color.copy(c)));
    return () => { fx.map.dispose(); fx.geometry.dispose(); };
  }, [fx, paints]);
  useEffect(() => () => [paints.rays, paints.flash, paints.fly, ...paints.halos, ...[...paints.trails, paints.line].flatMap((r) => [r.geometry, r.material])].forEach((x) => x.dispose()), [paints]);

  useFrame(({ clock }, dt) => {
    const d = Math.min(Math.max(dt, 0), 0.05);
    if (act) {
      const to = WAITS[act], now = time.current;
      // Ready for the next one, or already tied: straight there, because the cards look the same at both ends.
      if (to < WHIRL ? now > WHIRL : act === "sealed" && now < BURST) time.current = to < WHIRL ? 0 : to;
      else if (!still) time.current = now < to ? Math.min(to, now + d) : Math.max(to, now - d * 2);
    } else if (!still) time.current += d;
    if (!act && !once && time.current > LOOP - REST) { time.current -= LOOP; turn.current++; }
    const s = time.current, t = still ? 0 : clock.elapsedTime, light = lit(s), age = s - BURST, charge = s < BURST ? smooth(part(s, 0.1, 1.5)) : 0;
    const calmly = 1 - part(s, 0, 0.4) + part(s, LAND, LAND + 0.6), fast = s < BURST ? part(s, WHIRL + 0.15, BURST - 0.25) : 1 - part(s, OUT + 0.15, LAND + 0.1);
    const home = !!act, toTie = act === "sealed" || (act === "seal" && s > OUT) ? 1 : act === "pull" ? 0.6 : act === "ask" ? 0.85 : 0;
    tied.current = still ? toTie : tied.current + (toTie - tied.current) * Math.min(1, d * 5);
    paints.tie.value = tied.current;
    paints.shared.t.value = t;
    paints.shared.charge.value = charge;
    paints.shared.age.value = age;
    paints.land.value.setScalar(once || home ? -1 : s - LAND);
    paints.tall.value = tall;
    const shake = age > 0 ? Math.exp(-age * 6) * 0.09 : 0;
    all.current!.position.set(Math.sin(t * 71) * shake, Math.cos(t * 83) * shake, 0);

    cards.current.forEach((c, i) => {
      if (!c) return;
      const own = show[i];
      if (own.id !== ids[i]) {
        // Whips around to whoever was chosen, or back to nobody.
        own.left = still ? +(ids[i] === null) : ids[i] === null ? Math.round(own.left) + 2 : Math.round(own.left) % 2 ? 3 : 4;
        own.since = ids[i] === null || still ? 9 : -0.3;
        own.id = ids[i];
      }
      const rest = ids[i] === null ? 1 : 0;
      own.left = rest + (own.left - rest) * Math.exp(-d * 7);
      const before = own.since;
      own.since += d;
      if (before < 0 && own.since >= 0) onLand?.();
      if (home) paints.land.value.setComponent(i, own.since < 3 ? own.since : s - LAND);
      place(s, i, turn.current, c.position, home);
      const side = c.position.x / 0.8, tremble = charge * (s < WHIRL ? 1 : 0) * 0.018, land = s > LAND ? Math.exp(-(s - LAND) * 8) * Math.cos((s - LAND) * 22) * 0.07 : 0;
      c.position.x += Math.sin(t * 67 + i) * tremble;
      c.position.y += Math.sin(t * 2 + i * 2) * 0.035 * calmly + Math.cos(t * 59 + i) * tremble + (once ? -(1 - smooth(part(s, -0.45, 0.1))) * 2.6 : 0);
      const spin = part(s, WHIRL, BURST) ** 2 * 4 + (1 - (1 - part(s, OUT, LAND + 0.1)) ** 3) * 2;
      c.rotation.set(0, Math.PI * (spin + own.left) - side * 0.22 + Math.sin(t * 1.1 + i) * 0.1 * calmly, -side * (0.13 + charge * 0.12));
      const hop = own.since < 1.2 ? Math.sin(Math.PI * part(own.since, -0.3, 0.12)) * 0.16 + (own.since > 0 ? Math.exp(-own.since * 7) * Math.cos(own.since * 20) * 0.09 : 0) : 0;
      c.scale.setScalar(0.8 * (1 + hop - 0.3 * smooth(part(s, WHIRL, BURST)) + 0.3 * smooth(part(s, OUT, LAND)) + 0.12 * Math.sin(Math.PI * part(s, OUT, LAND + 0.15)) + land));
      c.visible = !once || age < 0;
      whites.current[i * 2]!.opacity = whites.current[i * 2 + 1]!.opacity = light;
      paints.halos[i].uniforms.power.value = still ? 0.4 : 0.35 + Math.max(charge, light) * 1.1;

      const trail = paints.trails[i], p = trail.geometry.attributes.position as BufferAttribute;
      trail.material.uniforms.power.value = once && age > 0 ? 0 : fast * 0.95;
      if (!fast) return;
      for (let k = 0; k <= STEPS; k++) {
        place(Math.max(s < OUT ? WHIRL : OUT, s - k * 0.0085), i, turn.current, v, home);
        const half = 0.76 * (1 - (k / STEPS) * 0.55);
        p.setXYZ(k * 2, v.x, v.y - half, v.z - 0.06);
        p.setXYZ(k * 2 + 1, v.x, v.y + half, v.z - 0.06);
      }
      p.needsUpdate = true;
    });
    if (act) {
      // Bright while they choose. Dark as soon as there are two, so the light shows.
      const to = act === "rest" ? 0 : 1;
      dark.current = still ? to : dark.current + (to - dark.current) * Math.min(1, d * 6);
      onDim?.(dark.current);
    } else onDim?.(still ? 0 : s < BURST ? smooth(part(s, 0, 1.1)) : 1 - smooth(part(s, LAND, LAND + 0.9)));
    onTime?.(s);
  });

  return (
    <group ref={all}>
      <mesh position-z={-1.1} material={paints.rays} renderOrder={-2}><planeGeometry args={[6.4, 6.4]} /></mesh>
      {paints.trails.map((r, i) => <mesh key={i} geometry={r.geometry} material={r.material} frustumCulled={false} renderOrder={-1} />)}
      {[mine, theirs].map((front, i) => (
        <group key={i} ref={(g) => { cards.current[i] = g; }} scale={0.8}>
          <mesh geometry={shape}><Foil map={front} env={env} cut /></mesh>
          {real && ids[i] !== null && <CardWindow key={ids[i]} id={ids[i]} at={i} out />}
          <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.012}><Foil map={logo} env={env} cut /></mesh>
          {[0, 1].map((k) => <mesh key={k} geometry={shape} rotation-y={k * Math.PI} position-z={k ? -0.02 : 0.008}><meshBasicMaterial ref={(m) => { whites.current[i * 2 + k] = m; }} transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>)}
          <mesh material={paints.halos[i]} position-z={-0.006}><planeGeometry args={[3.32, 4.6]} /></mesh>
        </group>
      ))}
      <mesh position-z={1.1} material={paints.flash} renderOrder={5}><planeGeometry args={[5.6, 5.6]} /></mesh>
      {act && <mesh geometry={paints.line.geometry} material={paints.line.material} frustumCulled={false} renderOrder={4} />}
      <points geometry={fx.geometry} material={paints.fly} frustumCulled={false} renderOrder={6} />
    </group>
  );
}
