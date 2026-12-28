/** Somewhere to live: a pop-up book of painted flats, with real ground in front. It is painted in the background and appears when it is done. Stands in for PaintedMeadow, with the same light and shade.
 *  `snow` paints the roofs, trees and rocks white; the ground is left for the weather to cover. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, type Group, type InstancedMesh, LinearMipmapLinearFilter, NoColorSpace, Object3D, SRGBColorSpace, type WebGLProgramParametersWithUniforms } from "three";
import { createRng } from "../../../game/rng";
import type { DayPart } from "../../../lib/dayparts";
import type { Gust, Leaves } from "../PaintedMeadow";
import { noise } from "./brush";
import { type Scene, turfAt } from "./common";
import { Life } from "./Life";
import { css, Light } from "./light";
import { type Look, Painted } from "./Painted";
import { order, type Painting } from "./painter";
import { Picture, useTall } from "./Picture";
import { type PictureOf, PICTURES } from "./pictures";
import { type LandName, SCENES } from "./scenes";
import { keyOf, type Order } from "./sheets";

type Wind = { value: number };
type Props = { name: LandName; phase: DayPart; light?: boolean; shade?: string; snow?: boolean; /** Turns the leaves of the painted cities. */ season?: Leaves; onReady?: () => void; /** How hard it blows this moment. */ gust?: Gust; /** Lays the weather's snow or rime on the ground, once there is ground. Give it a new `lies` whenever it changes. */ cover?: (ground: Object3D) => void; lies?: string };
const CALM: Gust = { value: 0 };
const SUN_FROM: Partial<Record<DayPart, [number, number, number]>> = { first: [8.5, 4.4, 3.6], morning: [7, 7, 4.4], golden: [-8.6, 4.4, 3.6], dusk: [-8.6, 5, 3.6] };

/** How sharply a place is painted: a little less on a phone. */
const sharpness = (light: boolean) => (light ? 0.8 : 1);
/** Have a place painted before anybody goes there. */
export const prepare = (name: LandName, phase: DayPart, light = false, snow = false) => { if (PICTURES[name]) fetchAhead(PICTURES[name]!); else void order({ name, phase, snow, k: sharpness(light) }); };
/** A picture only has to be fetched; the browser keeps it. */
const fetchAhead = (p: PictureOf) => { for (const url of [p.ground.url, p.ground.lit, ...p.layers.flatMap((l) => (l.lit ? [l.url, l.lit] : [l.url]))]) new Image().src = url; };

/** A painted place, ready to show. Until the next one is done, this is still the last. */
type Place = { order: Order; scene: Scene; l: Light; flats: Look[][]; movers: Look[][]; floor: Look[] };
const lookFor = (p: Painting): Look => {
  const map = new CanvasTexture(p.canvas), ground = p.flat < 0;
  map.premultiplyAlpha = !ground; // soft edges stay clean when the picture is shrunk
  map.colorSpace = ground ? SRGBColorSpace : NoColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = ground ? 8 : 4;
  return { a: p.a, lift: p.lift, map };
};
function usePlace(want: Order) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate), [place, setPlace] = useState<Place | null>(null), key = keyOf(want);
  useEffect(() => {
    let left = false;
    const maps: Look[] = [];
    void order(want).then(async (paintings) => {
      for (const p of paintings) {
        if (left) break;
        maps.push(lookFor(p));
        gl.initTexture(maps[maps.length - 1].map); // one at a time, so handing them over never holds up a frame
        await new Promise((r) => setTimeout(r, 16));
      }
      if (left) return maps.forEach((m) => m.map.dispose());
      const of = (mover: boolean, n: number) => Array.from({ length: n }, (_, i) => maps.filter((_, j) => paintings[j].flat === i && paintings[j].mover === mover)), scene = SCENES[want.name];
      setPlace({ order: want, scene, l: new Light(want.phase, want.snow), flats: of(false, scene.flats.length), movers: of(true, scene.movers?.length ?? 0), floor: maps.filter((_, j) => paintings[j].flat < 0) });
      invalidate();
    });
    return () => { left = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, gl]);
  useEffect(() => () => { if (place) [...place.flats, ...place.movers, place.floor].flat().forEach((m) => m.map.dispose()); }, [place]);
  return place;
}

export function Landscape(p: Props) {
  const picture = PICTURES[p.name];
  return picture ? <Pictured {...p} picture={picture} /> : <Drawn {...p} />;
}

/** A place that was painted as a picture. */
function Pictured({ picture, phase, light = false, snow = false, season = "summer", shade = "#ffffff", onReady, gust = CALM, cover, lies = "" }: Props & { picture: PictureOf }) {
  const ground = useRef<Group>(null), wind = useRef<Wind>({ value: 0 }).current, l = useMemo(() => new Light(phase), [phase]), [ready, setReady] = useState(false), tall = useTall();
  const done = useCallback(() => { setReady(true); onReady?.(); }, [onReady]);
  useFrame(({ clock }) => { wind.value = clock.elapsedTime; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (ready && ground.current) cover?.(ground.current); }, [ready, lies]);
  const fog = useMemo(() => new Color(l.mix.haze).multiply(new Color(shade)), [l, shade]), scene = useMemo<Scene>(() => ({ flats: [], floor: { back: 0, paint: () => undefined }, smoke: picture.smoke, birds: picture.birds }), [picture]);
  return (
    <>
      <color attach="background" args={[fog]} /><fog attach="fog" args={[fog, 17, 52]} />
      <Picture picture={picture} phase={phase} shade={shade} snow={snow} season={season} wind={wind} gust={gust} onReady={done} />
      <group ref={ground} key={lies} />
      {ready && <>
        <Shadows phase={phase} colour="#3f3566" />
        {l.mix.lamp > 0 && picture.lamps?.map((at, i) => <pointLight key={i} position={at} color="#ffb45e" intensity={9 * l.mix.lamp} distance={7} decay={1.6} />)}
        <group position-x={-2.6 * tall}><Life scene={scene} l={l} shade={shade} time={wind} calm={light} /></group>
      </>}
    </>
  );
}

/** Crisp cast shadows, tinted cool like a painter would. */
function Shadows({ phase, colour }: { phase: DayPart; colour: string }) {
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow raycast={() => null}>
        <planeGeometry args={[18, 13]} />
        <shadowMaterial color={colour} opacity={0.4} depthWrite={false} />
      </mesh>
      <directionalLight castShadow intensity={0.001} position={SUN_FROM[phase] ?? [-5, 9, 4.6]} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={24} shadow-radius={3} />
    </>
  );
}

function Drawn({ name, phase, light = false, shade = "#ffffff", snow = false, onReady, gust = CALM, cover, lies = "" }: Props) {
  const ground = useRef<Group>(null);
  const wind = useRef<Wind>({ value: 0 }).current, place = usePlace({ name, phase, snow, k: sharpness(light) }), at = place?.order.phase ?? phase;
  const l = useMemo(() => place?.l ?? new Light(phase, snow), [place, phase, snow]);
  useFrame(({ clock }) => { wind.value = clock.elapsedTime; });
  useEffect(() => { if (!place) return; performance.mark("place"); onReady?.(); }, [place, onReady]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (ground.current) cover?.(ground.current); }, [place, lies]);
  const fog = useMemo(() => new Color(l.mix.haze).multiply(new Color(shade)), [l, shade]), lamp = l.mix.lamp > 0.5 ? l.mix.lamp : 0;
  const air = (<><color attach="background" args={[fog]} /><fog attach="fog" args={[fog, 17, 52]} /></>);
  if (!place) return air;
  const { scene } = place;
  return (
    <>
      {air}
      {scene.flats.map((f, i) => <Painted key={`${keyOf(place.order)} ${i}`} z={f.z} looks={place.flats[i]} shade={shade} lamp={lamp} />)}
      {scene.movers?.map((m, i) => <Mover key={`${keyOf(place.order)} mover ${i}`} m={m} looks={place.movers[i]} shade={shade} lamp={lamp} />)}
      <group ref={ground} key={`${keyOf(place.order)} ${lies}`}>
        <Floor looks={place.floor} shade={shade} />
        {scene.grass && <Grass grass={scene.grass} back={scene.floor.back} l={l} shade={shade} wind={wind} gust={gust} count={light ? 9000 : 15000} />}
      </group>
      <Shadows phase={at} colour={scene.grass ? "#235a5c" : "#3f3566"} />
      {/* After dark, lamplight catches the edge of whoever is standing here. */}
      {l.mix.lamp > 0 && scene.lamps?.map((at, i) => <pointLight key={i} position={at} color="#ffb45e" intensity={9 * l.mix.lamp} distance={7} decay={1.6} />)}
      <Life scene={scene} l={l} shade={shade} time={wind} calm={light} />
    </>
  );
}

function Mover({ m, looks, shade, lamp }: { m: NonNullable<Scene["movers"]>[number]; looks: Look[]; shade: string; lamp: number }) {
  const at = useRef<Group>(null), born = useRef<number | null>(null);
  useFrame(({ clock }) => {
    born.current ??= clock.elapsedTime;
    const t = (clock.elapsedTime - born.current + m.at * m.secs) % (m.secs + (m.wait ?? 0));
    at.current!.position.set(m.from + (m.to - m.from) * (t / m.secs), m.bob ? Math.sin(clock.elapsedTime * 0.9) * m.bob : 0, 0);
    at.current!.visible = t < m.secs;
  });
  return <group ref={at}><Painted z={m.flat.z} looks={looks} shade={shade} lamp={lamp} /></group>;
}

function Floor({ looks, shade }: { looks: Look[]; shade: string }) {
  return (
    <>
      {looks.map(({ a, lift, map }) => (
        <mesh key={map.uuid} rotation-x={-Math.PI / 2} position={[(a.x0 + a.x1) / 2, lift, (a.y0 + a.y1) / 2]} raycast={() => null}>
          <planeGeometry args={[a.x1 - a.x0, a.y1 - a.y0]} />
          <meshBasicMaterial map={map} color={shade} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </>
  );
}

function Grass({ grass, back, l, shade, wind, gust, count }: { grass: NonNullable<Scene["grass"]>; back: number; l: Light; shade: string; wind: Wind; gust: Gust; count: number }) {
  const blades = useRef<InstancedMesh>(null), flowers = useRef<InstancedMesh>(null);
  const blade = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-0.034, 0, 0, 0.034, 0, 0, -0.024, 0.5, 0.02, 0.024, 0.5, 0.02, 0.012, 1, 0.09]), 3));
    // The root matches the soil, the tip catches the sun.
    g.setAttribute("color", new BufferAttribute(new Float32Array([0.93, 0.95, 0.93, 0.93, 0.95, 0.93, 1.06, 1.05, 0.95, 1.06, 1.05, 0.95, 1.3, 1.22, 0.98]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    return g;
  }, []);
  useEffect(() => () => blade.dispose(), [blade]);
  const blow = useCallback((s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uWind: wind, uGust: gust });
    s.vertexShader = "uniform float uWind, uGust;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float gust = sin(uWind * 1.3 - instanceMatrix[3].x * .55 + instanceMatrix[3].z * .3);
      transformed.x += (gust * .16 + sin(uWind * 3.1 + instanceMatrix[3].x * 4.) * .035) * position.y * position.y;
      transformed.x += uGust * (.5 + .34 * sin(uWind * 5.2 - instanceMatrix[3].x * .9 + instanceMatrix[3].z * .4) + .07 * sin(uWind * 13. + instanceMatrix[3].x * 5.)) * position.y * position.y;
      transformed.y -= uGust * .16 * position.y * position.y;`);
  }, [wind, gust]);
  useLayoutEffect(() => {
    const rng = createRng(4040), o = new Object3D(), c = new Color(), mesh = blades.current!, dots = flowers.current!;
    for (let i = 0; i < count; i++) {
      const x = rng.range(-14, 14), z = back + (7.4 - back) * rng.next(), d = Math.hypot(x / 6.1, (z - 0.2) / 3.7), thick = Math.min(1, Math.max(0, (d - 0.86) * 2.6));
      o.position.set(x, -0.02, z);
      o.rotation.set(rng.range(-0.15, 0.3), rng.range(-0.75, 0.75), rng.range(-0.28, 0.28));
      o.scale.set(0.8 + thick * 0.6, (0.06 + thick * rng.range(0.14, 0.36) * (0.7 + noise(x * 0.8, z * 0.8) * 0.7)) * grass.tall, 0.8);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(css(l.grass(turfAt(x, z, grass.colours), l.open))).multiplyScalar(rng.range(0.9, 1.07)));
    }
    o.rotation.set(0, 0, 0);
    for (let i = 0; i < dots.count; i++) {
      const a = rng.range(Math.PI, Math.PI * 2), r = rng.range(0.98, 1.9);
      o.position.set(Math.cos(a) * 5.4 * r, rng.range(0.14, 0.3) * grass.tall, Math.max(back + 0.3, Math.sin(a) * 3.7 * r));
      o.scale.setScalar(rng.range(0.026, 0.05));
      o.updateMatrix();
      dots.setMatrixAt(i, o.matrix);
      dots.setColorAt(i, c.set(css(l.tone(rng.pick(grass.flowers), 1))));
    }
    for (const m of [mesh, dots]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }, [count, grass, back, l]);
  return (
    <>
      <instancedMesh ref={blades} args={[blade, undefined, count]} frustumCulled={false} raycast={() => null}><meshBasicMaterial vertexColors color={shade} side={DoubleSide} toneMapped={false} fog={false} onBeforeCompile={blow} /></instancedMesh>
      <instancedMesh ref={flowers} args={[undefined, undefined, 220]} frustumCulled={false} raycast={() => null}><circleGeometry args={[1, 7]} /><meshBasicMaterial color={shade} toneMapped={false} fog={false} /></instancedMesh>
    </>
  );
}
