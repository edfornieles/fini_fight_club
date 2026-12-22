import { Atmosphere } from "./Atmosphere";
import { Effects } from "./Effects";
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { Kart, altitude, leanCamera } from "./Kart";
import { Valley } from "./Valley";
import { elevation, road, stars, pods, wrap, length } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";

const starShape = new T.Shape();
for (let i = 0; i < 10; i++) {
  const a = (i * Math.PI) / 5,
    r = i % 2 ? 0.265 : 0.52;
  if (!i) starShape.moveTo(0, r);
  else starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
}
starShape.closePath();
const star = new T.ExtrudeGeometry(starShape, {
  depth: 0.12,
  bevelSegments: 2,
  bevelSize: 0.045,
  bevelThickness: 0.05,
});
function Pickups({ race }: { race: Race }) {
  const group = useRef<T.Group>(null),
    hazards = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current!.children.forEach((g, i) => {
      const [s, lane] = i < stars.length ? stars[i] : pods[i - stars.length];
      const ahead = wrap(s - race.cars[0].distance);
      g.visible =
        (ahead < 78 || ahead > length - 7) &&
        !(i < stars.length && race.collected[i] === race.lap && ahead > length - 7);
      if (!g.visible) return;
      const p = road(s, lane);
      g.position.set(p.x, p.y + 1.12 + Math.sin(t * 3.4 + i) * 0.16, p.z);
      g.rotation.y = p.yaw + Math.PI + (i < stars.length ? Math.sin(t * 4 + i) * 0.94 : t * 1.8);
    });
    hazards.current!.children.forEach((g, i) => {
      const trap = race.traps[i];
      g.visible = !!trap;
      if (!trap) return;
      const p = road(trap.distance, trap.lane);
      g.position.set(p.x, p.y + 0.08, p.z);
      g.rotation.y = p.yaw;
      g.children[0].visible = trap.kind === "Honey";
      g.children[1].visible = trap.kind === "Puff";
      g.scale.setScalar(Math.min(1, trap.life));
    });
  });
  return (
    <>
      <group ref={group}>
        {stars.map((_, i) => (
          <group key={i}>
            <mesh geometry={star}>
              <meshStandardMaterial color="#ffbd13" emissive="#ff8f00" emissiveIntensity={0.53} />
            </mesh>
            <mesh geometry={star} scale={0.62} position-z={0.119}>
              <meshBasicMaterial color="#fff69a" />
            </mesh>
          </group>
        ))}
        {pods.map((_, i) => (
          <group key={"pod" + i}>
            <mesh rotation-z={0.785}>
              <boxGeometry args={[0.86, 0.86, 0.86]} />
              <meshStandardMaterial color="#982fff" emissive="#771cca" emissiveIntensity={0.58} />
            </mesh>
            <mesh rotation-x={1.57}>
              <torusGeometry args={[0.79, 0.058, 6, 24]} />
              <meshBasicMaterial color="#63ffff" />
            </mesh>
            {[-1, 1].map((n) => (
              <mesh key={n} geometry={star} scale={0.54} position-z={n * 0.44}>
                <meshBasicMaterial color="#fff3a7" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <group ref={hazards}>
        {Array.from({ length: 12 }, (_, i) => (
          <group key={i}>
            <group>
              <mesh scale={[1.3, 0.15, 1.1]}>
                <sphereGeometry args={[1, 20, 12]} />
                <meshStandardMaterial color="#ff9700" emissive="#ff6200" emissiveIntensity={0.52} />
              </mesh>
              <mesh rotation-x={1.57} position-y={0.11}>
                <torusGeometry args={[0.86, 0.064, 6, 20]} />
                <meshBasicMaterial color="#fff176" />
              </mesh>
            </group>
            <group>
              {[-1, 0, 1].map((n) => (
                <mesh key={n} position={[n * 0.66, 0.41 - n * n * 0.14, 0]}>
                  <sphereGeometry args={[0.66 - n * n * 0.16, 12, 10]} />
                  <meshStandardMaterial color="#ff6cb9" />
                </mesh>
              ))}
            </group>
          </group>
        ))}
      </group>
    </>
  );
}
export function mirrorSize(width: number, height: number) {
  const h = Math.round(Math.min(124, height * 0.168, width * 0.214));
  return { w: Math.round(h * 2.06), h, top: Math.round(Math.min(19, height * 0.023)) };
}
export function Circuit({
  race,
  ids,
  preview,
  advance,
  mirror,
}: {
  race: Race;
  ids: number[];
  preview: boolean;
  advance: (dt: number) => void;
  mirror: RefObject<HTMLDivElement>;
}) {
  const front = useMemo(() => new T.PerspectiveCamera(34, 2, 0.1, 120), []);
  const rivals = useRef<T.Group>(null);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => advance(dt), -2);
  useFrame(({ camera, gl, scene, size, clock }, dt) => {
    const car = race.cars[0],
      p = road(car.distance, car.lane);
    const cam = camera as T.PerspectiveCamera;
    const portrait = size.width < size.height * 0.91;
    const height = altitude(car);
    const fov = preview ? 36 : (portrait ? 69 : 56) + (race.boost && !reduced ? 8 : 0);
    cam.fov = preview ? fov : T.MathUtils.damp(cam.fov, fov, 9, dt);
    cam.updateProjectionMatrix();
    if (preview) {
      const a = 0.49 + (reduced ? 0 : 0.105 * Math.sin(clock.elapsedTime * 0.55)),
        d = portrait
          ? Math.max(7.6, (4.95 * size.height) / size.width)
          : Math.max(6.35, (10.05 * size.height) / size.width);
      cam.position.set(d * Math.sin(a), 1.95, d * Math.cos(a));
      cam.lookAt(portrait ? 0 : -1.31, portrait ? 0.9 : 0.98, portrait ? 0 : 0.7);
    } else {
      const d = portrait ? 6.75 : 6.65;
      const ahead = road(car.distance + 6, car.lane);
      cam.position.set(p.x - p.dx * d, elevation(p.x - p.dx * d) + 3.36 + height * 0.65, p.z - p.dz * d);
      cam.lookAt(
        p.x + (ahead.x - p.x) * 0.61,
        p.y + (ahead.y - p.y) * 0.61 + 1.08 + height * 0.52,
        p.z + (ahead.z - p.z) * 0.61,
      );
      if (!reduced) cam.rotateZ(leanCamera(car.slide));
    }
    // Keep a kart that has just been passed from driving through the chase camera.
    function showRivals(mirrorPass: boolean) {
      rivals.current?.children.forEach((group, i) => {
        const other = race.cars[i + 1],
          gap = other.distance - car.distance;
        const inView = mirrorPass ? gap < 0 : gap > -2 || Math.abs(other.lane - car.lane) > 2;
        group.visible = !other.finishTime && Math.abs(gap) < 96 && inView;
      });
    }
    showRivals(false);
    gl.render(scene, cam);
    if (!preview && mirror.current) {
      const { w, h, top } = mirrorSize(size.width, size.height);
      const x = Math.round((size.width - w) / 2),
        y = size.height - top - h;
      const frame = mirror.current;
      if (frame.style.left !== x + "px" || frame.style.width !== w + "px" || frame.style.top !== top + "px") {
        Object.assign(frame.style, { width: w + "px", height: h + "px", top: top + "px", left: x + "px" });
      }
      const yaw = p.yaw - car.slide * (race.drifting ? 0.038 : 0.015);
      front.position.set(p.x + Math.sin(yaw) * 2.35, p.y + 1.61 + height, p.z + Math.cos(yaw) * 2.35);
      front.lookAt(p.x, p.y + 1.39 + height, p.z);
      front.aspect = w / h;
      front.updateProjectionMatrix();
      gl.setViewport(x, y, w, h);
      gl.setScissor(x, y, w, h);
      gl.setScissorTest(true);
      showRivals(true);
      gl.render(scene, front);
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    }
  }, 1);
  return (
    <>
      <Atmosphere race={race} reduced={reduced} />
      <Valley />
      {!preview && (
        <>
          <Pickups race={race} />
          {!reduced && <Effects race={race} />}
        </>
      )}
      <Kart key={ids[0]} race={race} index={0} id={ids[0]} preview={preview} />
      {!preview && (
        <group ref={rivals}>
          {ids.slice(1).map((id, i) => (
            <Kart key={id} race={race} index={i + 1} id={id} preview={false} />
          ))}
        </group>
      )}
    </>
  );
}
