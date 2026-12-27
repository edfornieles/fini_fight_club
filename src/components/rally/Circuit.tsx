import { starReaction } from "../../game/rally/starReaction";
import { SunDrop, expressions } from "./SunDrop";
import { LuckyBox, useLuckyFace } from "./LuckyBox";
import { SpellLight } from "./SpellLight";
import { TrackMagic } from "./TrackMagic";
import { Ghost } from "./Ghost";
import type { Trace } from "../../game/rally/career";
import { Magic } from "./Magic";
import { Mirror, mirrorSize } from "./Mirror";
import { Atmosphere } from "./Atmosphere";
import { Effects } from "./Effects";
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { flyOn, flyStep } from "./flyCam";
import * as T from "three";
import { Kart, altitude, hopHeight, leanCamera } from "./Kart";
import { Valley } from "./Valley";
import { elevation, courses, stars, pods, wrap } from "../../game/rally/course";
import type { Race } from "../../game/rally/race";
import type { GearId } from "../../game/gear";

function Pickups({ race, reduced }: { race: Race; reduced: boolean }) {
  const face = useLuckyFace();
  const group = useRef<T.Group>(null),
    hazards = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current!.children.forEach((g, i) => {
      const [s, lane] = courses[race.track].pickups[i];
      const ahead = wrap(s - race.cars[0].distance);
      g.visible = ahead < 78 && race.readyAt[i] <= race.elapsed;
      if (!g.visible) return;
      const p = courses[race.track].road(s, lane);
      g.position.set(p.x, p.y + 1.12 + Math.sin(t * 3.4 + i) * 0.16, p.z);
      g.rotation.y = p.yaw + Math.PI;
      if (i < stars.length) {
        const reaction = starReaction(race, i);
        const panic = reaction === "scream" ? 2 : reaction === "gasp" ? 1 : 0;
        const star = g.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
        star.material = expressions[panic];
        const shake = reduced ? 0 : panic;
        g.rotation.y += panic ? 0 : Math.sin(t * 2.7 + i) * 0.42;
        g.rotation.z = reduced
          ? 0
          : shake
            ? Math.sin(t * 39 + i) * shake * 0.105
            : Math.sin(t * 2.1 + i) * 0.16;
        g.position.y += shake * (0.125 + 0.06 * Math.sin(t * 29));
        g.scale.set(1 + shake * 0.033, 1 + shake * 0.11, 1);
        g.children[1].scale.setScalar(reduced ? 1 : 1 + 0.12 * Math.sin(t * 5 + i));
      } else g.rotation.y += t * 1.8 + i * 0.41;
    });
    hazards.current!.children.forEach((g, i) => {
      const trap = race.traps[i];
      g.visible = !!trap;
      if (!trap) return;
      const p = courses[race.track].road(trap.distance, trap.lane);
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
          <SunDrop key={i} />
        ))}
        {pods.map((_, i) => (
          <group key={"box" + i}>
            <LuckyBox face={face} />
          </group>
        ))}
      </group>
      <group ref={hazards}>
        {Array.from({ length: 30 }, (_, i) => (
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
export function Circuit({
  race,
  ids,
  gear,
  paint,
  trace,
  view,
  advance,
  mirror,
}: {
  race: Race;
  ids: number[];
  /** What the player's Finiboo has on. */
  gear?: GearId;
  paint: string;
  trace: Trace;
  /** Off the track the camera goes round to the front, so you see who is driving. */
  view: "menu" | "race" | "paused" | "won";
  advance: (dt: number) => void;
  mirror: RefObject<HTMLDivElement>;
}) {
  const preview = view === "menu",
    facing = view !== "race";
  const front = useMemo(() => new T.PerspectiveCamera(34, 2, 0.1, 120), []);
  const surge = useRef(0);
  const fwd = useMemo(() => new T.Vector3(), []),
    upGoal = useMemo(() => new T.Vector3(), []),
    camUp = useMemo(() => new T.Vector3(0, 1, 0), []);
  const player = useRef<T.Group>(null);
  const rivals = useRef<T.Group>(null);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => advance(dt), -2);
  useFrame(({ camera, gl, scene, size, clock }, dt) => {
    const car = race.cars[0],
      p = courses[race.track].road(car.distance, car.lane);
    const cam = camera as T.PerspectiveCamera;
    const portrait = size.width < size.height * 0.91;
    const height = altitude(car) - hopHeight(car);
    surge.current = T.MathUtils.damp(
      surge.current,
      !reduced && !facing && race.boost ? 1 : 0,
      race.boost ? 12 : 5,
      dt,
    );
    const push = surge.current;
    const fov = facing ? (view === "paused" ? 50 : 36) : (portrait ? 69 : 56) + push * 8;
    cam.fov = facing ? fov : T.MathUtils.damp(cam.fov, fov, 9, dt);
    cam.updateProjectionMatrix();
    if (flyOn && !facing) {
      flyStep(cam, dt, { x: p.x, y: p.y, z: p.z, yaw: p.yaw });
    } else if (facing) {
      const { road } = courses[race.track],
        f0 = road(car.distance - 0.6, car.lane),
        f1 = road(car.distance + 0.6, car.lane);
      fwd.set(f1.x - f0.x, f1.y - f0.y, f1.z - f0.z).normalize();
      camUp.set(p.up[0], p.up[1], p.up[2]);
      const side = upGoal.crossVectors(camUp, fwd);
      const tall = size.height / size.width;
      const a = (view === "paused" ? 0.34 : 0.49) + (reduced ? 0 : 0.105 * Math.sin(clock.elapsedTime * 0.55)),
        d = view === "paused" ? (portrait ? Math.max(5.2, 3.3 * tall) : 6.4) : portrait ? Math.max(7.6, (view === "won" ? 6.7 : 5.5) * tall) : Math.max(6.35, 10.05 * tall);
      // On a tall screen the choices are at the bottom, so whoever is driving sits above them. On a wide one, beside them.
      const low = !portrait ? 0.98 : view === "won" ? -0.5 : view === "paused" ? -0.5 : 0.05,
        beside = portrait ? 0 : -1.5;
      const at = (n: number, u: number, f: number) =>
        new T.Vector3(p.x + side.x * n + camUp.x * u + fwd.x * f, p.y + side.y * n + camUp.y * u + fwd.y * f, p.z + side.z * n + camUp.z * u + fwd.z * f);
      cam.up.copy(camUp);
      cam.position.copy(at(d * Math.sin(a), 1.95, d * Math.cos(a)));
      cam.lookAt(at(beside, low, portrait ? 0 : 0.7));
    } else {
      const d = (portrait ? 6.75 : 6.65) - push * 0.56;
      const ahead = courses[race.track].road(car.distance + 6, car.lane);
      // Stay inside the guardrail even around the outside of a hairpin.
      // Aim through the kart as the camera moves inboard so it stays in frame.
      const edge = T.MathUtils.smoothstep(Math.abs(car.lane), 3.4, 6.05);
      const back = courses[race.track].road(car.distance - d, car.lane * 0.73);
      const dx = p.x - back.x,
        dz = p.z - back.z;
      const span = d / Math.max(1, Math.hypot(dx, dz));
      const armX = T.MathUtils.lerp(p.dx * d, dx * span, edge);
      const armZ = T.MathUtils.lerp(p.dz * d, dz * span, edge);
      if (race.track === "star") {
        // Anti-gravity camera: always straight behind the kart along the road's own direction and "up",
        // so tunnel walls and the loop feel like the floor. The up eases in so it never snaps.
        const f0 = courses[race.track].road(car.distance - 0.6, car.lane),
          f1 = courses[race.track].road(car.distance + 0.6, car.lane);
        fwd.set(f1.x - f0.x, f1.y - f0.y, f1.z - f0.z).normalize();
        upGoal.set(p.up[0], p.up[1], p.up[2]);
        camUp.lerp(upGoal, 1 - Math.exp(-dt * 6)).normalize();
        const dist = d,
          lift = 3.0 + height * 0.65;
        cam.up.copy(camUp);
        cam.position.set(
          p.x - fwd.x * dist + camUp.x * lift,
          p.y - fwd.y * dist + camUp.y * lift,
          p.z - fwd.z * dist + camUp.z * lift,
        );
        cam.lookAt(p.x + fwd.x * 5 + camUp.x * 1.1, p.y + fwd.y * 5 + camUp.y * 1.1, p.z + fwd.z * 5 + camUp.z * 1.1);
      } else {
      cam.up.set(0, 1, 0);
      cam.position.set(
        p.x - armX,
        elevation(p.x - armX) - p.bank * car.lane + 3.36 - push * 0.22 + height * 0.65,
        p.z - armZ,
      );
      cam.lookAt(
        p.x + T.MathUtils.lerp(ahead.x - p.x, armX, edge * 0.78) * 0.61,
        p.y + (ahead.y - p.y) * 0.61 + 1.08 + height * 0.52,
        p.z + T.MathUtils.lerp(ahead.z - p.z, armZ, edge * 0.78) * 0.61,
      );
      }
      if (!reduced) cam.rotateZ(leanCamera(car.slide));
    }
    // Keep a kart that has just been passed from driving through the chase camera.
    function showRivals(mirrorPass: boolean) {
      rivals.current?.children.forEach((group, i) => {
        const other = race.cars[i + 1],
          gap = other.distance - car.distance;
        const inView = mirrorPass ? gap < 0 : gap > -2 || Math.abs(other.lane - car.lane) > 2;
        group.visible = !facing && !other.finishTime && Math.abs(gap) < 96 && inView;
      });
    }
    showRivals(false);
    gl.render(scene, cam);
    if (!facing && mirror.current) {
      const { w, h, top } = mirrorSize(size.width, size.height);
      const x = Math.round((size.width - w) / 2),
        y = size.height - top - h;
      const frame = mirror.current;
      if (frame.style.left !== x + "px" || frame.style.width !== w + "px" || frame.style.top !== top + "px") {
        Object.assign(frame.style, { width: w + "px", height: h + "px", top: top + "px", left: x + "px" });
      }
      const yaw = p.yaw - car.steerYaw;
      front.position.set(p.x + Math.sin(yaw) * 2.35, p.y + 1.61 + altitude(car), p.z + Math.cos(yaw) * 2.35);
      front.lookAt(p.x + p.dz * car.slide * 0.009, p.y + 1.39 + altitude(car), p.z);
      front.aspect = w / h;
      front.updateProjectionMatrix();
      gl.setViewport(x, y, w, h);
      gl.setScissor(x, y, w, h);
      gl.setScissorTest(true);
      showRivals(true);
      // Render the driver over the reflection so rails, signs and nearby
      // projectiles cannot enter the space between the mirror and the face.
      const driver = player.current!;
      driver.visible = false;
      gl.render(scene, front);
      driver.visible = true;
      driver.traverse((o) => o.layers.enable(1));
      scene.children.forEach((o) => {
        if (o instanceof T.Light) o.layers.enable(1);
      });
      const background = scene.background,
        auto = gl.autoClear;
      scene.background = null;
      gl.autoClear = false;
      gl.clearDepth();
      front.layers.set(1);
      gl.render(scene, front);
      front.layers.set(0);
      scene.background = background;
      gl.autoClear = auto;
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    }
  }, 1);
  return (
    <>
      <Atmosphere race={race} reduced={reduced} />
      <Valley key={race.track} course={race.track} cup={race.cup} />
      {!facing && <Mirror race={race} />}
      {!preview && (
        <>
          <TrackMagic race={race} />
          <Pickups race={race} reduced={reduced} />
          <Magic race={race} />
          {trace.length > 0 && <Ghost trace={trace} race={race} />}
          {!reduced && (
            <>
              <Effects race={race} />
              <SpellLight race={race} />
            </>
          )}
        </>
      )}
      <group ref={player}>
        <Kart paint={paint} key={ids[0]} race={race} index={0} id={ids[0]} gear={gear} preview={preview} />
      </group>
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
