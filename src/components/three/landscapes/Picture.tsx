/** A place painted as one picture, cut into layers and stood up at the distances it was painted at. From where the painter stood it is the picture; from anywhere else the near things slide past the far ones.
 *  Leaves stir, water glitters, boats ride, lamps come on, and one set of layers is graded for every light of the day. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Color, type Group, LinearMipmapLinearFilter, ShaderMaterial, NoColorSpace, PlaneGeometry, type Texture, TextureLoader, Vector2, Vector3, Vector4 } from "three";
import type { DayPart } from "../../../lib/dayparts";
import type { Leaves } from "../PaintedMeadow";
import type { Layer, PictureOf } from "./pictures";

/** What each light does to a picture painted in late sun: its darks, its lights, how much colour is left, and the lamps. */
const GRADE: Record<DayPart, { dark: string; sun: string; colour: number; lamp: number; sky: [string, string] }> = {
  first: { dark: "#a9a4d6", sun: "#f6d3dc", colour: 0.82, lamp: 0.55, sky: ["#a9a6dc", "#ffd9d4"] },
  morning: { dark: "#d2e0f8", sun: "#fbfaf4", colour: 0.96, lamp: 0, sky: ["#e4f0ff", "#fffaf0"] },
  day: { dark: "#e6efff", sun: "#f6faff", colour: 1.05, lamp: 0, sky: ["#d2e6ff", "#e8f4ff"] },
  golden: { dark: "#ffffff", sun: "#ffffff", colour: 1, lamp: 0.25, sky: ["#ffffff", "#ffffff"] },
  dusk: { dark: "#a596cf", sun: "#ffd2bf", colour: 0.94, lamp: 0.75, sky: ["#a795dc", "#ffc8b8"] },
  evening: { dark: "#4c4e96", sun: "#8f84c4", colour: 0.72, lamp: 1, sky: ["#474c9c", "#b088bc"] },
  night: { dark: "#2c3f7c", sun: "#6480bc", colour: 0.55, lamp: 1, sky: ["#22387a", "#5f7fbe"] },
};
const vec = (c: string, v = new Vector3()) => { const o = new Color(c).getRGB({ r: 0, g: 0, b: 0 }, "srgb"); return v.set(o.r, o.g, o.b); };
/** What the season does to green leaves: the two colours they turn, and how many of them. */
const TURN: Record<Leaves, { to: [string, string]; much: number }> = {
  summer: { to: ["#ffffff", "#ffffff"], much: 0 }, spring: { to: ["#ffffff", "#ffffff"], much: 0 }, autumn: { to: ["#ffc04a", "#f0683a"], much: 1 }, winter: { to: ["#ffffff", "#ffffff"], much: 0 },
  acorn: { to: ["#ffc04a", "#f0683a"], much: 1 },
};
type Uniforms = Record<string, { value: unknown }>;

/** Where each point of the picture stands, seen from where it was painted. */
function shape(p: PictureOf, l: Layer) {
  const [x0, y0, x1, y1] = l.cut ?? l.box, cols = l.foot ? 48 : 1, eye = l.eye ?? p.eye, g = new BufferGeometry();
  const far = (x: number) => {
    if (typeof l.depth === "number") return l.depth;
    const at = l.foot!, i = Math.max(1, at.findIndex(([fx]) => fx >= x)), last = at[at.length - 1];
    if (x >= last[0]) return stand(last[1]);
    if (x <= at[0][0]) return stand(at[0][1]);
    const [ax, ay] = at[i - 1], [bx, by] = at[i];
    return stand(ay + ((by - ay) * (x - ax)) / (bx - ax));
  };
  const stand = (row: number) => (p.eye * p.lens) / (row - p.horizon);
  const pos: number[] = [], spot: number[] = [], index: number[] = [], middle = p.from - far((x0 + x1) / 2);
  for (let i = 0; i <= cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols, d = far(x);
    for (const y of [y1, y0]) {
      const up = eye - ((y - p.horizon) / p.lens) * d;
      pos.push(((x - p.middle) / p.lens) * d, l.low ? up * l.low : up, p.from - d - middle); spot.push(x * d, y * d, d);
    }
    if (i) { const a = i * 2; index.push(a - 2, a, a - 1, a, a + 1, a - 1); }
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("spot", new BufferAttribute(new Float32Array(spot), 3)); // which pixel this is, times its distance: that way it stays true across a slanted piece
  g.setIndex(index);
  return { g, middle };
}

const vertex = "attribute vec3 spot; varying vec3 vSpot; void main(){ vSpot = spot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const fragment = `
  uniform sampler2D map, lit; uniform vec3 dark, sun, shade; uniform vec3 turn[2]; uniform float turned, leafy, white, cap, stars, colour, lamp, time, gust; uniform vec4 box; uniform vec4 stir[4]; uniform vec2 much[4]; uniform bool water, hasLit;
  varying vec3 vSpot;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 onto(vec2 p){ return vec2((p.x - box.x) / (box.z - box.x), (box.w - p.y) / (box.w - box.y)); }
  void main(){
    vec2 px = vSpot.xy / vSpot.z, at = px;
    ${"" /* leaves and washing: strongest in the middle of each patch, still at its edge */}
    for (int i = 0; i < 4; i++) {
      float k = 1. - smoothstep(.25, 1., length((px - stir[i].xy) / stir[i].zw));
      if (k > 0.) at += k * much[i].x * (1. + gust * 2.4) * vec2(sin(time * 1.25 + px.x * .006 + px.y * .009) + .45 * sin(time * 3.1 + px.x * .03 + px.y * .021) + gust * 1.2, .5 * sin(time * 1.6 + px.x * .011) + .25 * sin(time * 3.7 + px.y * .03));
    }
    float spark = 0.;
    if (water) {
      float near = smoothstep(box.y + 50., box.w, px.y), k = smoothstep(box.y + 45., box.y + 75., px.y);
      at += k * vec2((2. + near * 5.) * sin(px.y * mix(.7, .16, near) - time * 1.5 + sin(px.x * .012 + time * .3) * 2.), (.8 + near * 1.6) * sin(px.x * .025 + px.y * .2 + time * 1.1));
      ${"" /* a few round winks of light, bigger towards you */}
      vec2 q = vec2(px.x / 42., pow(max(0., px.y - box.y), .75) / 5.), id = floor(q), p = fract(q) - .5; float n = hash(id);
      spark = k * step(.72, n) * smoothstep(.34, .1, length(p * vec2(1., 1.5))) * pow(.5 + .5 * sin(time * (.7 + n) + n * 80.), 5.);
    }
    vec4 paint = texture2D(map, onto(at));
    if (paint.a < .004) discard;
    vec3 c = paint.rgb / paint.a;
    float bright = dot(c, vec3(.3, .59, .11));
    c += spark * smoothstep(.45, .8, bright) * .55 * vec3(1., .95, .82);
    float clear = smoothstep(.12, .3, c.b - c.r);
    if (turned * leafy > 0.) { // green leaves turn, some more than others
      float leaf = smoothstep(-.02, .1, c.g - c.r) * smoothstep(.04, .16, c.g - c.b), way = .5 + .5 * sin(px.x * .011 + sin(px.y * .013) * 2.) * cos(px.y * .009);
      c = mix(c, mix(turn[0], turn[1], way) * (bright * 1.25 + .06), leaf * turned * leafy * smoothstep(1.2 - turned, 1.5 - turned, way + .3));
    }
    c = mix(vec3(bright), c, colour);
    if (white > 0.) { // snow lies along the top of everything, and a cold day has less colour
      float open = 1. - texture2D(map, onto(at - vec2(0., cap))).a, deep = 1. - texture2D(map, onto(at - vec2(0., cap * .45))).a;
      c = mix(c, vec3(bright) * vec3(.94, 1., 1.08) + .06, .34);
      c = mix(c, vec3(.93, .96, 1.), smoothstep(.3, .8, max(open * .8, deep)));
    }
    c *= mix(dark, sun, smoothstep(.12, .82, bright));
    if (stars > 0.) for (int i = 0; i < 2; i++) {
      vec2 q = px / (24. + float(i) * 17.), id = floor(q), p = fract(q) - .5; float n = hash(id + float(i) * 40.);
      c += stars * clear * step(.8, n) * smoothstep(.13, 0., length(p - (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .6)) * (.55 + .45 * sin(time * (1. + n * 2.) + n * 90.)) * vec3(.85, .92, 1.);
    }
    c *= shade;
    if (hasLit) { vec3 glow = texture2D(lit, onto(at)).rgb * lamp; c = 1. - (1. - min(c, 1.)) * (1. - glow); }
    gl_FragColor = vec4(c * paint.a, paint.a);
  }`;

/** An upright phone sees only the middle of a picture, so there everything is moved in to where it can be seen. */
export const useTall = () => useThree((s) => { const a = s.size.width / Math.max(1, s.size.height); return Math.round(Math.min(1, Math.max(0, (1.25 - a) / 0.7)) * 20) / 20; });
const loader = new TextureLoader();
const load = (url: string, soft: boolean) => loader.loadAsync(url).then((t) => { t.colorSpace = NoColorSpace; t.premultiplyAlpha = soft; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t; });
type Loaded = { of: PictureOf; maps: Texture[]; lit: (Texture | null)[]; ground: Texture; pool: Texture };

export function Picture({ picture, phase, shade, snow, season, wind, gust, onReady }: { picture: PictureOf; phase: DayPart; shade: string; snow: boolean; season: Leaves; wind: { value: number }; gust: { value: number }; onReady?: () => void }) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate), [got, setGot] = useState<Loaded | null>(null);
  useEffect(() => {
    let left = false;
    const all = Promise.all([load(picture.ground.url, false), load(picture.ground.lit, false), ...picture.layers.flatMap((l) => [load(l.url, true), l.lit ? load(l.lit, false) : Promise.resolve(null)])]);
    void all.then(([ground, pool, ...rest]) => {
      if (left) return [ground, pool, ...rest].forEach((t) => t?.dispose());
      [ground, pool, ...rest].forEach((t) => t && gl.initTexture(t));
      setGot({ of: picture, ground: ground!, pool: pool!, maps: rest.filter((_, i) => i % 2 === 0) as Texture[], lit: rest.filter((_, i) => i % 2 === 1) });
      invalidate();
    }).catch(() => undefined); // offline before it was ever fetched: the plain air stays
    return () => { left = true; };
  }, [picture, gl, invalidate]);
  useEffect(() => () => { got?.ground.dispose(); got?.pool.dispose(); [...(got?.maps ?? []), ...(got?.lit ?? [])].forEach((t) => t?.dispose()); }, [got]);
  useEffect(() => { if (got) { performance.mark("place"); onReady?.(); } }, [got, onReady]);
  const grade = GRADE[phase];
  const common = useMemo<Uniforms>(() => ({ dark: { value: new Vector3() }, sun: { value: new Vector3() }, shade: { value: new Vector3() }, colour: { value: 1 }, lamp: { value: 0 }, stars: { value: 0 }, white: { value: 0 }, turned: { value: 0 }, turn: { value: [new Vector3(), new Vector3()] }, time: wind, gust }), [wind, gust]);
  const above = useMemo<Uniforms>(() => ({ ...common, dark: { value: new Vector3() }, sun: { value: new Vector3() }, stars: { value: 0 }, white: { value: 0 } }), [common]);
  vec(grade.dark, common.dark.value as Vector3); vec(grade.sun, common.sun.value as Vector3); vec(shade, common.shade.value as Vector3);
  vec(grade.sky[0], above.dark.value as Vector3); vec(grade.sky[1], above.sun.value as Vector3);
  common.turned.value = TURN[season].much; TURN[season].to.forEach((c, i) => vec(c, (common.turn.value as Vector3[])[i]));
  common.white.value = snow ? 1 : 0;
  above.stars.value = phase === "night" ? 1 : phase === "evening" ? 0.5 : 0;
  common.colour.value = grade.colour; common.lamp.value = grade.lamp;
  if (!got) return null;
  return (
    <>
      {got.of.layers.map((l, i) => <Sheet key={i} p={got.of} l={l} map={got.maps[i]} lit={got.lit[i]} light={l.sky ? above : common} />)}
      <Ground p={got.of} map={got.ground} lit={got.pool} light={common} />
    </>
  );
}

function skin(light: Uniforms, map: Texture, lit: Texture | null, box: [number, number, number, number], l?: Layer) {
  const still = new Vector4(0, 0, 1, 1);
  return new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: !!l, depthWrite: !l, premultipliedAlpha: true,
    uniforms: {
      map: { value: map }, lit: { value: lit }, hasLit: { value: !!lit }, cap: { value: l?.foot || l?.low || l?.cut ? 26 : 9 }, stars: { value: 0 }, box: { value: new Vector4(...box) }, water: { value: !!l?.water }, leafy: { value: l && !l.sky && !l.water && !l.rides ? 1 : 0 },
      stir: { value: [0, 1, 2, 3].map((i) => (l?.stir?.[i] ? new Vector4(...(l.stir[i].slice(0, 4) as [number, number, number, number])) : still)) },
      ...light,
      much: { value: [0, 1, 2, 3].map((i) => new Vector2(l?.stir?.[i]?.[4] ?? 0, 0)) },
    },
  });
}
function Sheet({ p, l, map, lit, light }: { p: PictureOf; l: Layer; map: Texture; lit: Texture | null; light: Uniforms }) {
  const at = useRef<Group>(null), tall = useTall(), { g, middle } = useMemo(() => shape(p, l), [p, l]), m = useMemo(() => skin(light, map, lit, l.box, l), [light, map, lit, l]);
  useEffect(() => () => g.dispose(), [g]);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(({ clock }) => {
    if (!l.rides || !at.current) return;
    const t = clock.elapsedTime, [far, secs] = l.rides;
    at.current.position.set(Math.sin((t / secs) * Math.PI * 2) * far, Math.sin(t * 0.9 + secs) * 0.035, 0);
  });
  if (l.only && !tall) return null;
  return <group ref={at}><mesh geometry={g} material={m} position={[(l.tall ?? 0) * tall, (l.lift ?? 0) * tall, middle]} raycast={() => null} frustumCulled={false} /></group>;
}
function Ground({ p, map, lit, light }: { p: PictureOf; map: Texture; lit: Texture; light: Uniforms }) {
  const [x0, z0, x1, z1] = p.ground.box, g = useMemo(() => {
    const plane = new PlaneGeometry(x1 - x0, z1 - z0), uv = plane.getAttribute("uv");
    return plane.setAttribute("spot", new BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap((i) => [uv.getX(i), 1 - uv.getY(i), 1])), 3));
  }, [x0, z0, x1, z1]), m = useMemo(() => skin(light, map, lit, [0, 0, 1, 1]), [light, map, lit]);
  useEffect(() => () => { g.dispose(); m.dispose(); }, [g, m]);
  return <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]} geometry={g} material={m} raycast={() => null} />;
}
