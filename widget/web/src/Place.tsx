/** Where a Fini lives. Its link decides: a pitch for football, a garden that grows with your money, a den for games. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { AdditiveBlending, CanvasTexture, Color, type Group, type InstancedMesh, Object3D, SRGBColorSpace } from "three";
import { type Gust, PaintedMeadow } from "../../../src/components/three/PaintedMeadow";
import { Landscape } from "../../../src/components/three/landscapes/Landscape";
import type { LandName } from "../../../src/components/three/landscapes/scenes";
import { rainShade } from "../../../src/components/three/weather/Rain";
import { frostShade, hoar } from "../../../src/components/three/weather/Frosty";
import { heatShade } from "../../../src/components/three/weather/Heat";
import { frost, snowShade } from "../../../src/components/three/weather/Snowy";
import { fogShade } from "../../../src/components/three/weather/Foggy";
import { windShade } from "../../../src/components/three/weather/Windy";
import { type Game, GROUNDS, groundShade } from "../../../src/components/three/football/days";
import { Stand } from "../../../src/components/three/football/Stand";
import { type Money, moneyShade } from "../../../src/components/three/money/moods";
import { stormShade } from "../../../src/components/three/weather/Stormy";
import { twisterShade } from "../../../src/components/three/weather/Twister";
import { sunShade } from "../../../src/components/three/weather/Sunny";
import { Shine } from "./Shine";
import type { Season } from "./seasons";
import { type DayPart, isDark, partLight } from "../../../src/lib/dayparts";

export type PlaceName = "meadow" | "pitch" | "garden" | "den" | "party";
// The same choices as World.java, so the app and the widget always match.
export const placeFor = (source: string): PlaceName =>
  source === "football" ? "pitch" : source === "company" || source === "investments" ? "garden" : source === "steam" || source === "chess" ? "den" : source === "countdown" ? "party" : "meadow";

export function Place({ name, phase, sky, series, bare = false, alive: weather = false, money = null, game = null, gust, season, land = null, photo }: { /** Nobody is in it: it is having its picture taken. */ photo?: boolean; /** The painted place its own town looks like. Without a town it lives in the meadow. */ land?: LandName | null; name: PlaceName; phase: DayPart; sky: string; series: number[]; bare?: boolean; /** The sky and what falls from it are drawn elsewhere. */ alive?: boolean; /** The garden is a living one, drawn elsewhere: only its light is needed here. */ money?: Money | null; /** The ground is a living one: the crowd, the scoreboard and the ball are drawn elsewhere. */ game?: Game | null; /** How hard it blows this moment. */ gust?: Gust; season?: Season | null }) {
  const day = game?.kind, alive = weather || !!money || !!day, light = partLight(phase), dim = day && GROUNDS[day].lights && isDark(phase) ? 1.02 : day === "bigloss" ? 0.78 : day === "loss" ? 0.88 : money === "bigdown" ? 0.72 : money === "down" ? 0.84 : isDark(phase) ? (alive && sky !== "rain" ? 0.8 : 0.62) : sky === "storm" || sky === "tornado" ? 0.7 : sky === "rain" || (alive && sky === "fog") ? 0.86 : alive && sky === "snow" ? 0.84 : 1;
  const sunny = money ? { bigdown: 0.3, down: 0.95, level: 0.9, shut: 0.6 }[money as string] ?? 1.1 : /^(rain|storm|tornado|fog)$/.test(sky) ? 0 : sky === "cloud" || sky === "snow" ? 0.4 : day === "bigloss" ? 0.35 : day === "loss" ? 0.6 : 1;
  const meadow = useRef<Group>(null), white = alive && (sky === "snow" || sky === "frost");
  const shade = day ? groundShade(day, phase) : money ? moneyShade(money, phase) : sky === "rain" ? rainShade(phase) : alive && sky === "wind" ? windShade(phase) : alive && sky === "fog" ? fogShade(phase) : alive && sky === "storm" ? stormShade(phase) : alive && sky === "tornado" ? twisterShade(phase) : alive && sky === "hot" ? heatShade(phase) : alive && sky === "frost" ? frostShade(phase) : white ? snowShade(phase) : alive ? sunShade(phase) : undefined;
  const cold = (ground: Object3D) => frost(ground, phase, sky === "frost" ? hoar(phase) : undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (white && !land) cold(meadow.current!); }, [white, phase, sky, land]);
  const floor = name === "pitch" ? game?.sport ?? "" : "", indoors = floor === "basketball" || floor === "hockey";
  useLayoutEffect(() => { // the site looks from further away: up close, the nearest flowers are only big white blobs
    meadow.current!.traverse((m) => {
      const f = m as InstancedMesh;
      if (!f.isInstancedMesh || f.geometry.type !== "CircleGeometry") return;
      for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, o.matrix); if (o.matrix.elements[14] > 1.6) f.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); }
      f.instanceMatrix.needsUpdate = true;
    });
  }, [floor, white, land]);
  // No grass comes up through a floor, or the ice, or a raked infield.
  useLayoutEffect(() => {
    if (!indoors && floor !== "baseball") return;
    meadow.current!.traverse((m) => {
      const f = m as InstancedMesh;
      if (!f.isInstancedMesh || f.position.y > 0.5) return;
      for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, o.matrix); const [x, y, z] = [12, 13, 14].map((k) => o.matrix.elements[k]); if (y < 0.4 && (indoors ? z > -1.75 && Math.abs(x) < 7 : Math.hypot(x * 0.86, z - 0.05) < 2.05)) f.setMatrixAt(i, o.matrix.makeScale(0, 0, 0)); }
      f.instanceMatrix.needsUpdate = true;
    });
  }, [indoors, floor]);
  return (
    <>
      <group ref={meadow}>{land ? <Landscape name={land} phase={phase} light gust={gust} season={(!white && season) || undefined} shade={shade} snow={white} lies={white ? `${sky} ${phase}` : ""} cover={white ? cold : undefined} /> : <PaintedMeadow key={white ? `${sky} ${phase}` : `grass ${floor}`} phase={phase} light gust={gust} season={(!white && season) || undefined} shade={shade} />}</group>
      <hemisphereLight args={["#eef6ff", light.bounce, 1.3 * dim]} />
      <directionalLight position={[-3, 6.5, 6]} intensity={1.95 * dim} color={light.key} />
      <directionalLight position={[4.5, 3.2, -3.5]} intensity={1.1} color={light.rim} />
      {!indoors && <Shine phase={phase} much={sunny} photo={photo} painted={!!land} />}
      {name === "pitch" && <Stand colours={game?.colours} look={game?.look} sport={game?.sport} lights={day ? floodlit(day, phase) : isDark(phase) ? 1 : 0} dark={isDark(phase)} gust={gust} />}
      {name === "garden" && !bare && !money && <Garden series={series} />}
      {name === "den" && <Den />}
      {name === "party" && <Party />}
      {!bare && sky !== "rain" && !alive && <Sky sky={sky} />}
      {isDark(phase) && sky !== "rain" && sky !== "storm" && !alive && <Fireflies />}
    </>
  );
}

/** On for the game, and for anybody still there after dark. */
const floodlit = (day: Game["kind"], phase: DayPart) => (GROUNDS[day].lights ? 1 : isDark(phase) && day === "matchday" ? 0.8 : 0);
const Matte = ({ c, glow = 0 }: { c: string; glow?: number }) => <meshStandardMaterial color={c} roughness={0.85} emissive={c} emissiveIntensity={glow} />;

function Bunting({ y, z }: { y: number; z: number }) {
  const flags = useRef<Group>(null);
  useFrame(({ clock }) => flags.current?.children.forEach((f, i) => { f.rotation.x = Math.sin(clock.elapsedTime * 2.4 + i * 0.7) * 0.28; }));
  return (
    <group ref={flags} position={[0, y, z]}>
      {Array.from({ length: 13 }, (_, i) => {
        const x = (i - 6) * 0.42;
        return (
          <group key={i} position={[x, 0.028 * x * x - 0.2, 0]}>
            <mesh position-y={-0.15} rotation-z={Math.PI} scale={[1, 1, 0.12]}><coneGeometry args={[0.16, 0.32, 3]} /><Matte c={["#ff7eb6", "#ffd84d", "#6fd3ff", "#8be08b"][i % 4]} glow={0.25} /></mesh>
          </group>
        );
      })}
    </group>
  );
}

/** The last week of prices, grown as flowers: tall means high. */
function Garden({ series }: { series: number[] }) {
  const v = series.slice(-7), lo = Math.min(...v), hi = Math.max(...v), bed = useRef<Group>(null), born = useRef(0);
  useEffect(() => { born.current = 0; }, [series]);
  useFrame(({ clock }, dt) => {
    born.current += dt;
    bed.current?.children.forEach((f, i) => {
      const u = Math.max(0, Math.min(1, (born.current - i * 0.13) / 0.7)), back = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; // grows a little past, then settles
      f.scale.setScalar(Math.max(0.001, back));
      f.rotation.z = Math.sin(clock.elapsedTime * 1.5 + i * 0.8) * 0.05;
    });
  });
  if (v.length < 2) return null;
  return (
    <group ref={bed} position={[0, 0, -1.7]}>
      {v.map((p, i) => {
        const h = 0.75 + (hi === lo ? 0.5 : (p - lo) / (hi - lo)) * 1.75, c = ["#ff7eb6", "#ffc94d", "#a98bff"][i % 3];
        return (
          <group key={i} position={[(i - (v.length - 1) / 2) * (3 / Math.max(3, v.length - 1)), 0, (i % 2) * -0.2]}>
            <mesh position-y={h / 2} castShadow><cylinderGeometry args={[0.028, 0.04, h, 7]} /><Matte c="#4c9a55" /></mesh>
            <mesh position={[0.12, h * 0.4, 0]} rotation-z={-0.9} scale={[0.07, 0.2, 0.03]}><sphereGeometry args={[1, 10, 8]} /><Matte c="#6cba62" /></mesh>
            {Array.from({ length: 6 }, (_, k) => (
              <mesh key={k} position={[Math.cos((k * Math.PI) / 3) * 0.13, h + Math.sin((k * Math.PI) / 3) * 0.13, 0]} scale={[1, 1, 0.5]} castShadow><sphereGeometry args={[0.105, 12, 10]} /><Matte c={c} glow={0.18} /></mesh>
            ))}
            <mesh position={[0, h, 0.05]}><sphereGeometry args={[0.095, 12, 10]} /><Matte c="#fff3c4" glow={0.25} /></mesh>
          </group>
        );
      })}
    </group>
  );
}

function Den() {
  const screen = useRef<CanvasTexture | null>(null), game = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 48;
    screen.current = new CanvasTexture(cv);
    screen.current.colorSpace = SRGBColorSpace;
    screen.current.magFilter = 1003;
    return cv.getContext("2d")!;
  }, []);
  const last = useRef(-1);
  useFrame(({ clock }) => { // a tiny game that plays itself
    const t = Math.floor(clock.elapsedTime * 10);
    if (t === last.current) return;
    last.current = t;
    game.fillStyle = "#241b45";
    game.fillRect(0, 0, 64, 48);
    game.fillStyle = "#6be3c8";
    game.fillRect(0, 40, 64, 8);
    game.fillStyle = "#ffd84d";
    for (let i = 0; i < 4; i++) game.fillRect(((i * 21 - t * 2) % 84 + 84) % 84 - 8, 24, 4, 4);
    game.fillStyle = "#ff7eb6";
    game.fillRect(((70 - t * 2) % 84 + 84) % 84 - 8, 34, 6, 6);
    game.fillStyle = "#fff";
    game.fillRect(14, 32 - Math.max(0, Math.sin(t * 0.33)) * 14, 8, 8);
    screen.current!.needsUpdate = true;
  });
  return (
    <>
      <group position={[-1.25, 0, -1.6]} rotation-y={0.42}>
        <RoundedBox args={[1, 2.1, 0.8]} radius={0.09} position-y={1.05} castShadow><Matte c="#7c6bf2" /></RoundedBox>
        <RoundedBox args={[1.06, 0.32, 0.86]} radius={0.08} position-y={2.05}><Matte c="#ffd84d" glow={0.35} /></RoundedBox>
        <RoundedBox args={[0.84, 0.66, 0.08]} radius={0.04} position={[0, 1.45, 0.39]}><Matte c="#241b45" /></RoundedBox>
        <mesh position={[0, 1.45, 0.436]}><planeGeometry args={[0.72, 0.54]} /><meshBasicMaterial map={screen.current} toneMapped={false} /></mesh>
        <RoundedBox args={[0.94, 0.12, 0.42]} radius={0.05} position={[0, 0.95, 0.5]} rotation-x={0.2}><Matte c="#5a49cf" /></RoundedBox>
        <mesh position={[-0.24, 1.08, 0.52]}><sphereGeometry args={[0.075, 14, 12]} /><Matte c="#ff5d7e" glow={0.2} /></mesh>
        {[0.1, 0.27].map((x, i) => <mesh key={x} position={[x, 1.03, 0.52]} rotation-x={0.2}><cylinderGeometry args={[0.055, 0.055, 0.05, 14]} /><Matte c={i ? "#6fd3ff" : "#8be08b"} glow={0.3} /></mesh>)}
      </group>
      <Pawn x={1.35} z={-1.5} c="#fff3df" s={1.15} />
      <Pawn x={1.75} z={-0.75} c="#5b4a70" s={0.8} />
      <Bunting y={3.3} z={-2.4} />
    </>
  );
}
const Pawn = ({ x, z, c, s }: { x: number; z: number; c: string; s: number }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position-y={0.09} castShadow><cylinderGeometry args={[0.36, 0.42, 0.18, 24]} /><Matte c={c} /></mesh>
    <mesh position-y={0.52} castShadow><cylinderGeometry args={[0.13, 0.3, 0.75, 24]} /><Matte c={c} /></mesh>
    <mesh position-y={0.9}><cylinderGeometry args={[0.23, 0.23, 0.07, 24]} /><Matte c={c} /></mesh>
    <mesh position-y={1.13} castShadow><sphereGeometry args={[0.24, 24, 18]} /><Matte c={c} /></mesh>
  </group>
);

function Party() {
  const all = useRef<Group>(null);
  useFrame(({ clock }) => all.current?.children.forEach((b, i) => {
    b.position.y = 2 + (i % 3) * 0.42 + Math.sin(clock.elapsedTime * 0.9 + i * 1.7) * 0.09;
    b.rotation.z = Math.sin(clock.elapsedTime * 0.7 + i) * 0.07;
  }));
  return (
    <>
      <group ref={all}>
        {[[-1.55, -1.5], [-1.05, -2.1], [1.1, -2], [1.6, -1.4], [-1.95, -2.2], [2, -2.3]].map(([x, z], i) => (
          <group key={x} position={[x, 2, z]}>
            <mesh scale={[1, 1.18, 1]} castShadow><sphereGeometry args={[0.33, 24, 18]} /><meshStandardMaterial color={["#ff7eb6", "#ffd84d", "#6fd3ff", "#b79bff"][i % 4]} roughness={0.3} emissive={["#ff7eb6", "#ffd84d", "#6fd3ff", "#b79bff"][i % 4]} emissiveIntensity={0.2} /></mesh>
            <mesh position-y={-1.25}><cylinderGeometry args={[0.008, 0.008, 1.75, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </group>
        ))}
      </group>
      {[[-1.35, -1, 0.62, "#6fd3ff", "#ff7eb6"], [1.4, -0.9, 0.5, "#ffd84d", "#7c6bf2"], [1.05, -1.5, 0.72, "#ff9cc0", "#ffffff"]].map(([x, z, s, c, r]) => (
        <group key={x as number} position={[x as number, (s as number) / 2, z as number]} rotation-y={(x as number) * 0.4}>
          <RoundedBox args={[s as number, s as number, s as number]} radius={0.05} castShadow><Matte c={c as string} /></RoundedBox>
          <mesh scale={[(s as number) * 1.02, (s as number) * 1.02, 0.12]}><boxGeometry /><Matte c={r as string} glow={0.1} /></mesh>
          <mesh scale={[0.12, (s as number) * 1.02, (s as number) * 1.02]}><boxGeometry /><Matte c={r as string} glow={0.1} /></mesh>
          {[-1, 1].map((k) => <mesh key={k} position={[k * 0.11, (s as number) / 2 + 0.07, 0]} rotation-z={k * 0.6} scale={[0.14, 0.08, 0.07]}><sphereGeometry args={[1, 12, 10]} /><Matte c={r as string} glow={0.1} /></mesh>)}
        </group>
      ))}
      <Bunting y={3.5} z={-2.6} />
    </>
  );
}

const o = new Object3D();
function Sky({ sky }: { sky: string }) {
  const rain = sky === "storm", snow = sky === "snow", n = rain ? 260 : snow ? 220 : 0;
  const mesh = useRef<InstancedMesh>(null), flash = useRef<Group>(null);
  const drops = useMemo(() => Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 9, y: Math.random() * 7, z: 2.2 - Math.random() * 7, s: 0.7 + Math.random() * 0.6 })), [n]);
  useFrame(({ clock }, dt) => {
    if (!mesh.current) return;
    const d = Math.min(dt, 0.05), t = clock.elapsedTime;
    drops.forEach((p, i) => {
      p.y -= (rain ? 9 : 0.75) * p.s * d;
      if (p.y < 0) p.y += 7;
      o.position.set(p.x + (snow ? Math.sin(t * 0.8 + i) * 0.25 : p.y * 0.1), p.y, p.z);
      o.rotation.z = rain ? -0.1 : 0;
      if (rain) o.scale.set(0.012, 0.26 * p.s, 0.012); else o.scale.setScalar(0.032 * p.s);
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (flash.current) flash.current.visible = t % 9 < 0.08 || (t % 9 > 0.18 && t % 9 < 0.24);
  });
  return (
    <>
      {(rain || sky === "cloud" || sky === "fog") && (
        <mesh position={[0, 6, -9]} raycast={() => null}><planeGeometry args={[60, 26]} /><meshBasicMaterial color={sky === "fog" ? "#eef3f6" : sky === "storm" ? "#3c4a72" : "#7f93ad"} transparent opacity={sky === "fog" ? 0.72 : sky === "storm" ? 0.62 : rain ? 0.45 : 0.24} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      )}
      {n > 0 && (
        <instancedMesh key={sky} ref={mesh} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
          {rain ? <cylinderGeometry args={[1, 1, 1, 4]} /> : <sphereGeometry args={[1, 8, 6]} />}
          <meshBasicMaterial color={rain ? "#d8efff" : "#ffffff"} transparent opacity={rain ? 0.62 : 0.95} toneMapped={false} />
        </instancedMesh>
      )}
      {sky === "storm" && <group ref={flash} visible={false}><mesh position={[0, 6, -8.9]}><planeGeometry args={[60, 26]} /><meshBasicMaterial color="#f2f0ff" transparent opacity={0.55} depthWrite={false} toneMapped={false} fog={false} /></mesh></group>}
      {(sky === "clear" || sky === "") && <Pollen />}
    </>
  );
}

function specks(count: number) { return Array.from({ length: count }, (_, i) => ({ x: Math.sin(i * 12.9) * 2.6, y: 0.4 + ((i * 0.37) % 1) * 2.8, z: Math.cos(i * 7.7) * 2.4 - 0.6, p: i * 1.9 })); }
function Specks({ count, color, size, wander, glow }: { count: number; color: string; size: number; wander: number; glow?: boolean }) {
  const mesh = useRef<InstancedMesh>(null), all = useMemo(() => specks(count), [count]);
  useLayoutEffect(() => { for (let i = 0; i < count; i++) mesh.current!.setColorAt(i, new Color(color)); }, [count, color]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    all.forEach((s, i) => {
      o.position.set(s.x + Math.sin(t * 0.4 + s.p) * wander, s.y + Math.sin(t * 0.6 + s.p * 2) * wander * 0.6, s.z);
      o.rotation.z = 0;
      o.scale.setScalar(size * (glow ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6 + s.p * 3)) : 1));
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial transparent opacity={0.85} blending={glow ? AdditiveBlending : undefined} depthWrite={false} toneMapped={false} fog={false} />
    </instancedMesh>
  );
}
const Fireflies = () => <Specks count={26} color="#ffe98a" size={0.045} wander={0.5} glow />;
const Pollen = () => <Specks count={18} color="#fffbe6" size={0.018} wander={0.35} />;
