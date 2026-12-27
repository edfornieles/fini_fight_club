/**
 * Two cards trading places. They draw back and gather light, whirl around each other until only their light is
 * left, burst, and come out in each other's place. Everything that flies is in the colours and signs of their elements.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { AddEquation, BufferAttribute, BufferGeometry, type CanvasTexture, Color, CustomBlending, DoubleSide, type Group, type MeshBasicMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from "three";
import { roster } from "../../game/run/roster";
import { ELEMENTS, elementsOf, type Element } from "../../world/cards";
import { canvas, Foil, useStudio } from "../home/foil";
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

/** Half turns around the middle: an odd number in all, so they end up swapped. */
const turned = (s: number) => -0.08 * smooth(part(s, 0, 0.8)) + 2.58 * part(s, WHIRL, BURST) ** 2.2 + 0.5 * (1 - (1 - part(s, OUT, LAND)) ** 3);
const reach = (s: number) => (s < OUT ? 0.8 + 0.13 * smooth(part(s, 0, 0.8)) - 0.67 * smooth(part(s, WHIRL, BURST)) : 0.26 + 0.54 * back(part(s, OUT, LAND)));
function place(s: number, i: number, turn: number, to: Vector3) {
  const a = Math.PI * (turn + i + turned(s)), r = reach(s);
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
const FLY_V = `attribute vec4 seed; attribute vec3 kind; attribute vec3 tint; ${COLOURS} uniform float tall, land; varying vec3 hue; varying vec2 look; varying float fade, add, cell;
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
    float b = land, side = kind.x < 2.5 ? -1. : 1., far = 1. - exp(-b * 4.);
    at = vec3(side * .8 + cos(a) * far * (.75 + seed.y * .5), sin(a) * far * (.95 + seed.y * .4), .2);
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

function flying(one: Color, two: Color) {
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
  const g = new BufferGeometry(), n = seed.length / 4;
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("seed", new BufferAttribute(new Float32Array(seed), 4));
  g.setAttribute("kind", new BufferAttribute(new Float32Array(kind), 3));
  g.setAttribute("tint", new BufferAttribute(new Float32Array(tint), 3));
  return g;
}

const STEPS = 30;
function ribbon() {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let k = 0; k <= STEPS; k++) {
    at.push(k / STEPS, -1, k / STEPS, 1);
    if (k < STEPS) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array((STEPS + 1) * 6), 3));
  g.setAttribute("at", new BufferAttribute(new Float32Array(at), 2));
  g.setIndex(index);
  return g;
}

const v = new Vector3();
/** `once`: a single trade that ends in the burst, where the page takes over. `still`: nothing moves. */
export function SwapFx({ ids, once = false, still = false, onTime, onDim }: { ids: [number, number]; once?: boolean; still?: boolean; /** Seconds from the first stir, on every frame. */ onTime?: (s: number) => void; /** How dark it should be behind them, 0 to 1. */ onDim?: (dark: number) => void }) {
  const env = useStudio(), shape = useCardShape(), logo = useCardBack(), mine = useCardFront(ids[0], true), theirs = useCardFront(ids[1], true);
  const tall = useThree((s) => s.size.height * s.viewport.dpr);
  const all = useRef<Group>(null), cards = useRef<(Group | null)[]>([]), whites = useRef<(MeshBasicMaterial | null)[]>([]), time = useRef(once ? -0.45 : -REST), turn = useRef(0);
  const [a, b] = ids;
  const fx = useMemo(() => {
    const els = [elementOf(a), elementOf(b)], [one, two] = els.map((e) => onScreen(ELEMENTS[e].color)), map: CanvasTexture = sheet(els), white = new Color("#fff");
    map.colorSpace = NoColorSpace; // As painted: see `onScreen`.
    const shared = { one: { value: one }, two: { value: two }, t: { value: 0 }, charge: { value: 0 }, age: { value: -1 } };
    return {
      shared, map, glow: els.map((e) => new Color(ELEMENTS[e].color).lerp(white, 0.5)), tall: { value: 1 }, land: { value: -1 }, geometry: flying(one, two),
      rays: paint(shared, FLAT, RAYS), flash: paint(shared, FLAT, FLASH),
      halos: [one, two].map((c) => paint({ one: { value: c }, power: { value: 0 } }, FLAT, HALO)),
      trails: [one, two].map((c) => ({ geometry: ribbon(), material: paint({ one: { value: c }, power: { value: 0 } }, TRAIL_V, TRAIL) })),
    };
  }, [a, b]);
  const fly = useMemo(() => paint({ ...fx.shared, map: { value: fx.map }, tall: fx.tall, land: fx.land }, FLY_V, FLY), [fx]);
  useEffect(() => () => {
    [fx.map, fx.geometry, fx.rays, fx.flash, fly, ...fx.halos, ...fx.trails.flatMap((r) => [r.geometry, r.material])].forEach((x) => x.dispose());
  }, [fx, fly]);

  useFrame(({ clock }, dt) => {
    if (!still) time.current += Math.min(Math.max(dt, 0), 0.05);
    if (!once && time.current > LOOP - REST) { time.current -= LOOP; turn.current++; }
    const s = time.current, t = still ? 0 : clock.elapsedTime, light = lit(s), age = s - BURST, charge = s < BURST ? smooth(part(s, 0.1, 1.5)) : 0;
    const calmly = 1 - part(s, 0, 0.4) + part(s, LAND, LAND + 0.6), fast = s < BURST ? part(s, WHIRL + 0.15, BURST - 0.25) : 1 - part(s, OUT + 0.15, LAND + 0.1);
    fx.shared.t.value = t;
    fx.shared.charge.value = charge;
    fx.shared.age.value = age;
    fx.land.value = once ? -1 : s - LAND;
    fx.tall.value = tall;
    const shake = age > 0 ? Math.exp(-age * 6) * 0.09 : 0;
    all.current!.position.set(Math.sin(t * 71) * shake, Math.cos(t * 83) * shake, 0);

    cards.current.forEach((c, i) => {
      if (!c) return;
      place(s, i, turn.current, c.position);
      const side = c.position.x / 0.8, tremble = charge * (s < WHIRL ? 1 : 0) * 0.018, land = s > LAND ? Math.exp(-(s - LAND) * 8) * Math.cos((s - LAND) * 22) * 0.07 : 0;
      c.position.x += Math.sin(t * 67 + i) * tremble;
      c.position.y += Math.sin(t * 2 + i * 2) * 0.035 * calmly + Math.cos(t * 59 + i) * tremble + (once ? -(1 - smooth(part(s, -0.45, 0.1))) * 2.6 : 0);
      const spin = part(s, WHIRL, BURST) ** 2 * 4 + (1 - (1 - part(s, OUT, LAND + 0.1)) ** 3) * 2;
      c.rotation.set(0, Math.PI * spin - side * 0.22 + Math.sin(t * 1.1 + i) * 0.1 * calmly, -side * (0.13 + charge * 0.12));
      c.scale.setScalar(0.8 * (1 - 0.3 * smooth(part(s, WHIRL, BURST)) + 0.3 * smooth(part(s, OUT, LAND)) + 0.12 * Math.sin(Math.PI * part(s, OUT, LAND + 0.15)) + land));
      c.visible = !once || age < 0;
      whites.current[i * 2]!.opacity = whites.current[i * 2 + 1]!.opacity = light;
      fx.halos[i].uniforms.power.value = still ? 0.4 : 0.35 + Math.max(charge, light) * 1.1;

      const trail = fx.trails[i], p = trail.geometry.attributes.position as BufferAttribute;
      trail.material.uniforms.power.value = once && age > 0 ? 0 : fast * 0.95;
      if (!fast) return;
      for (let k = 0; k <= STEPS; k++) {
        place(Math.max(s < OUT ? WHIRL : OUT, s - k * 0.0085), i, turn.current, v);
        const half = 0.76 * (1 - (k / STEPS) * 0.55);
        p.setXYZ(k * 2, v.x, v.y - half, v.z - 0.06);
        p.setXYZ(k * 2 + 1, v.x, v.y + half, v.z - 0.06);
      }
      p.needsUpdate = true;
    });
    onDim?.(still ? 0 : s < BURST ? smooth(part(s, 0, 1.1)) : 1 - smooth(part(s, LAND, LAND + 0.9)));
    onTime?.(s);
  });

  return (
    <group ref={all}>
      <mesh position-z={-1.1} material={fx.rays} renderOrder={-2}><planeGeometry args={[6.4, 6.4]} /></mesh>
      {fx.trails.map((r, i) => <mesh key={i} geometry={r.geometry} material={r.material} frustumCulled={false} renderOrder={-1} />)}
      {[mine, theirs].map((front, i) => (
        <group key={i} ref={(g) => { cards.current[i] = g; }} scale={0.8}>
          <mesh geometry={shape}><Foil map={front} env={env} cut /></mesh>
          <mesh geometry={shape} rotation-y={Math.PI} position-z={-0.012}><Foil map={logo} env={env} cut /></mesh>
          {[0, 1].map((k) => <mesh key={k} geometry={shape} rotation-y={k * Math.PI} position-z={k ? -0.02 : 0.008}><meshBasicMaterial ref={(m) => { whites.current[i * 2 + k] = m; }} color={fx.glow[i]} transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>)}
          <mesh material={fx.halos[i]} position-z={-0.006}><planeGeometry args={[3.32, 4.6]} /></mesh>
        </group>
      ))}
      <mesh position-z={1.1} material={fx.flash} renderOrder={5}><planeGeometry args={[5.6, 5.6]} /></mesh>
      <points geometry={fx.geometry} material={fly} frustumCulled={false} renderOrder={6} />
    </group>
  );
}
