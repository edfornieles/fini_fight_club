/** Somewhere to live: a pop-up book of painted flats, with real ground in front. Stands in for PaintedMeadow, with the same light and shade.
 *  `snow` paints the roofs, trees and rocks white; the ground is left for the weather to cover. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, type Group, type InstancedMesh, LinearMipmapLinearFilter, Object3D, SRGBColorSpace, type WebGLProgramParametersWithUniforms } from "three";
import { createRng } from "../../../game/rng";
import type { DayPart } from "../../../lib/dayparts";
import { noise } from "./brush";
import { type Scene, turfAt } from "./common";
import { Life } from "./Life";
import { css, Light } from "./light";
import { Painted } from "./Painted";
import { type LandName, SCENES } from "./scenes";

type Wind = { value: number };
type Props = { name: LandName; phase: DayPart; light?: boolean; shade?: string; snow?: boolean };
const SUN_FROM: Partial<Record<DayPart, [number, number, number]>> = { first: [8.5, 4.4, 3.6], morning: [7, 7, 4.4], golden: [-8.6, 4.4, 3.6], dusk: [-8.6, 5, 3.6] };

export function Landscape({ name, phase, light = false, shade = "#ffffff", snow = false }: Props) {
  const scene = SCENES[name], l = useMemo(() => new Light(phase, snow), [phase, snow]), wind = useRef<Wind>({ value: 0 }).current;
  const paints = useMemo(() => scene.flats.map((f) => (g: CanvasRenderingContext2D) => f.paint(g, l)), [scene, l]);
  useFrame(({ clock }) => { wind.value = clock.elapsedTime; });
  const fog = useMemo(() => new Color(l.mix.haze).multiply(new Color(shade)), [l, shade]), k = light ? 0.8 : 1;
  return (
    <>
      <color attach="background" args={[fog]} />
      <fog attach="fog" args={[fog, 17, 52]} />
      {scene.flats.map((f, i) => <Painted key={`${name} ${i}`} z={f.z} area={f.area} fine={f.fine} dots={(f.dots ?? 28) * k} sharp={(f.sharp ?? 84) * k} paint={paints[i]} shade={shade} lamp={l.mix.lamp > 0.5 ? l.mix.lamp : 0} />)}
      {scene.movers?.map((m, i) => <Mover key={`${name} mover ${i}`} m={m} l={l} k={k} shade={shade} />)}
      <Floor scene={scene} l={l} shade={shade} />
      {/* Crisp cast shadows, tinted cool like a painter would. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} receiveShadow raycast={() => null}>
        <planeGeometry args={[18, 13]} />
        <shadowMaterial color={scene.grass ? "#235a5c" : "#3f3566"} opacity={0.4} depthWrite={false} />
      </mesh>
      <directionalLight castShadow intensity={0.001} position={SUN_FROM[phase] ?? [-5, 9, 4.6]} shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={24} shadow-radius={3} />
      {scene.grass && <Grass grass={scene.grass} back={scene.floor.back} l={l} shade={shade} wind={wind} count={light ? 9000 : 15000} />}
      {/* After dark, lamplight catches the edge of whoever is standing here. */}
      {l.mix.lamp > 0 && scene.lamps?.map((at, i) => <pointLight key={i} position={at} color="#ffb45e" intensity={9 * l.mix.lamp} distance={7} decay={1.6} />)}
      <Life scene={scene} l={l} shade={shade} time={wind} calm={light} />
    </>
  );
}

function Mover({ m, l, k, shade }: { m: NonNullable<Scene["movers"]>[number]; l: Light; k: number; shade: string }) {
  const at = useRef<Group>(null), born = useRef<number | null>(null), { flat } = m;
  const paint = useCallback((g: CanvasRenderingContext2D) => flat.paint(g, l), [flat, l]);
  useFrame(({ clock }) => {
    born.current ??= clock.elapsedTime;
    const t = (clock.elapsedTime - born.current + m.at * m.secs) % (m.secs + (m.wait ?? 0));
    at.current!.position.set(m.from + (m.to - m.from) * (t / m.secs), m.bob ? Math.sin(clock.elapsedTime * 0.9) * m.bob : 0, 0);
    at.current!.visible = t < m.secs;
  });
  return <group ref={at}><Painted z={flat.z} area={flat.area} dots={(flat.dots ?? 60) * k} paint={paint} shade={shade} lamp={l.mix.lamp > 0.5 ? l.mix.lamp : 0} /></group>;
}

const NEAR = { x0: -8, x1: 8, z0: -6, z1: 6 };
function Floor({ scene, l, shade }: { scene: Scene; l: Light; shade: string }) {
  const back = scene.floor.back, areas = useMemo(() => [{ x0: -22, x1: 22, z0: back, z1: 9, dots: 40, y: -0.02 }, { ...NEAR, dots: 128, y: -0.012 }], [back]);
  const maps = useMemo(() => areas.map(({ x0, x1, z0, z1, dots }) => {
    const c = document.createElement("canvas"), g = (c.width = (x1 - x0) * dots, c.height = Math.round((z1 - z0) * dots), c.getContext("2d")!);
    g.setTransform(dots, 0, 0, dots, -x0 * dots, -z0 * dots);
    scene.floor.paint(g, l, x0, x1, z0, z1);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 8;
    return t;
  }), [areas, scene, l]);
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps]);
  return (
    <>
      {areas.map(({ x0, x1, z0, z1, y }, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} raycast={() => null}>
          <planeGeometry args={[x1 - x0, z1 - z0]} />
          <meshBasicMaterial key={maps[i].uuid} map={maps[i]} color={shade} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </>
  );
}

function Grass({ grass, back, l, shade, wind, count }: { grass: NonNullable<Scene["grass"]>; back: number; l: Light; shade: string; wind: Wind; count: number }) {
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
    s.uniforms.uWind = wind;
    s.vertexShader = "uniform float uWind;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float gust = sin(uWind * 1.3 - instanceMatrix[3].x * .55 + instanceMatrix[3].z * .3);
      transformed.x += (gust * .16 + sin(uWind * 3.1 + instanceMatrix[3].x * 4.) * .035) * position.y * position.y;`);
  }, [wind]);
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
