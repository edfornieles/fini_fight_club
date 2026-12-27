import { Coachwork } from "./Coachwork";
import { Grip } from "./Grip";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Mesh, type Group, type Material, type Object3D } from "three";
import type { GearId } from "../../game/gear";
import { itemModel } from "../three/itemModels";
import { FiniModel } from "../three/FiniModel";
import { ArenaErrorBoundary } from "../three/ArenaErrorBoundary";
import { applyExpression } from "../../lib/finiFaceMood";
import { slope, ramp, courses, wrap } from "../../game/rally/course";
import { clamp, type Race } from "../../game/rally/race";

const paints = ["#fb2441", "#13adc4", "#f99222", "#a46ae3", "#65c628"];
export const hopHeight = (car: Race["cars"][number]) =>
  car.air ? 0 : 0.235 * Math.sin((Math.PI * car.hop) / 0.24);
export function altitude(car: Race["cars"][number]) {
  const d = wrap(car.distance);
  if (car.air) return Math.sin(Math.PI * car.air) * (car.soaring ? 4.8 : 2.9) + car.air;
  return hopHeight(car) + (d >= ramp - 7 && d < ramp && Math.abs(car.lane) < 2.9 ? (d - ramp + 7) * 0.15 : 0);
}
const faces = {
  smile: [0, 0, 0],
  focused: [0, 3, 2],
  zoom: [7, 7, 1],
  whoa: [4, 6, 1],
  bump: [8, 5, 3],
  happy: [1, 7, 0],
  ready: [7, 1, 1],
  blink: [2, 0, 0],
};
function SpareDriver() {
  return (
    <group position-y={0.94}>
      <mesh>
        <sphereGeometry args={[0.5]} />
        <meshStandardMaterial color="#fff4df" />
      </mesh>
      {[-1, 1].map((n) => (
        <mesh key={n} position={[0.17 * n, 0, 0.467]}>
          <sphereGeometry args={[0.047]} />
          <meshBasicMaterial color="#2a2240" />
        </mesh>
      ))}
      <mesh position={[0, -0.055, 0.49]} rotation-z={Math.PI}>
        <torusGeometry args={[0.066, 0.018, 6, 12, Math.PI]} />
        <meshBasicMaterial color="#381f26" />
      </mesh>
    </group>
  );
}
export function Kart({
  race,
  index,
  id,
  preview,
  paint,
  gear,
  chase = false,
}: {
  race: Race;
  index: number;
  id: number;
  preview: boolean;
  paint?: string;
  gear?: GearId;
  chase?: boolean;
}) {
  const base = useRef<Group>(null),
    body = useRef<Group>(null),
    driver = useRef<Group>(null),
    fire = useRef<Group>(null),
    wheels = useRef<Group>(null);
  const rig = useRef<Object3D | null>(null),
    last = useRef("");
  const charm = useRef<Group>(null),
    shield = useRef<Group>(null);
  const color = paint ?? paints[index];
  const wheel = useRef<Group>(null);
  useFrame(({ clock }) => {
    const car = race.cars[index],
      p = courses[race.track].road(car.distance, car.lane),
      height = altitude(car),
      t = clock.elapsedTime;

    charm.current!.visible = !!car.bud;
    charm.current!.rotation.y = Math.sin(t * 5) * 0.48;
    shield.current!.visible = !!car.shield;
    shield.current!.rotation.y = t * 4;
    body.current!.scale.setScalar(car.tiny ? 0.68 : car.phase ? 0.86 : 1);
    base.current!.position.set(p.x, p.y, p.z);
    base.current!.rotation.set(0, p.yaw, p.pitch ? 0 : slope(p.x), "ZXY");
    if (p.pitch) base.current!.rotateX(-p.pitch);
    base.current!.rotateZ(p.roll);
    const b = body.current!,
      drift = !index && race.drifting,
      boost = index ? car.turbo > 0 : race.boost > 0;
    const alarm = (!index && chase) || race.shots.some((s) => s.target === index);
    // A racer who has finished bounces in the seat until they are asked to go again.
    const cheer = index ? 0 : race.finished ? Math.abs(Math.sin(t * 5.2)) * 1.4 : Math.sin((race.passed / 0.7) * Math.PI);
    wheel.current!.rotation.z = car.slide * 0.024 - car.rack * 0.48 + (chase ? 0.42 * Math.sin(t * 5) : 0);
    b.position.y = height + 0.012 * Math.sin(t * 27);
    b.rotation.set(
      car.air ? Math.cos(car.air * Math.PI) * 0.18 : 0,
      -car.steerYaw,
      -car.slide * 0.009 + (index === 0 && race.bump ? Math.sin(t * 35) * 0.08 : 0),
    );
    driver.current!.rotation.z =
      car.slide * 0.031 + Math.sin(t * 3) * 0.023 + cheer * 0.16 + (alarm ? 0.06 * Math.sin(t * 19) : 0);
    driver.current!.position.y = 0.34 + cheer * 0.13;
    driver.current!.rotation.y = alarm ? 0.27 * Math.sin(t * 6) : car.slide * -0.018;
    driver.current!.rotation.x = alarm ? -0.19 : boost ? -0.12 : drift ? 0.12 : 0;
    wheels.current!.children.forEach((w) =>
      w.rotation.set(chase ? t * 17 : car.distance / 0.324, w.position.z > 0 ? -car.rack * 0.29 : 0, 0, "YXZ"),
    );
    fire.current!.visible = boost || drift;
    fire.current!.scale.z = (boost ? 1.9 : 0.48) * (0.94 + 0.16 * Math.sin(t * 49));
    if (index === 0 && rig.current) {
      const expression = race.finished
        ? "happy"
        : alarm
          ? "whoa"
          : race.bump
            ? "bump"
            : car.air
              ? "whoa"
              : race.passed
                ? "happy"
                : race.charge === 1
                  ? "ready"
                  : boost
                    ? "zoom"
                    : drift
                      ? "focused"
                      : t % 3.7 < 0.13
                        ? "blink"
                        : "smile";
      if (last.current !== expression) {
        const [eyes, mouth, brows] = faces[expression];
        if (applyExpression(rig.current, { eyes, mouth, brows })) last.current = expression;
      }
    }
  });
  return (
    <group ref={base} visible={chase || !preview || !index}>
      <mesh position-y={0.056} rotation-x={-Math.PI / 2} scale={[1.14, 1.4, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#573333" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <group ref={body}>
        <Coachwork paint={color} index={index} />
        <group ref={shield} position-y={0.92}>
          <mesh>
            <sphereGeometry args={[1.51, 24, 12]} />
            <meshBasicMaterial transparent depthWrite={false} opacity={0.24} color="#58efff" />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[1.2, i * 2.1, 0.48]}>
              <torusGeometry args={[1.53, 0.025, 6, 42]} />
              <meshBasicMaterial color={["#9ffff2", "#fff9a6", "#ffade7"][i]} />
            </mesh>
          ))}
        </group>
        <group ref={charm} position={[0.56, 1.14, 0.87]}>
          <mesh>
            <sphereGeometry args={[0.21]} />
            <meshStandardMaterial color="#ffbe33" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[Math.sin(i * 1.257) * 0.22, Math.cos(i * 1.257) * 0.22, 0]}>
              <sphereGeometry args={[0.13]} />
              <meshStandardMaterial color="#b4ffa1" />
            </mesh>
          ))}
        </group>
        <group ref={driver} position={[0, 0.34, -0.11]}>
          <ArenaErrorBoundary fallback={<SpareDriver />} resetKey={id}>
            <Suspense fallback={<SpareDriver />}>
              <FiniModel tokenId={id} rigRef={rig} clip="fin_happy_idle" timeScale={0.7} />
            </Suspense>
          </ArenaErrorBoundary>
        </group>
        <RoundedBox args={[1.54, 0.25, 2.21]} radius={0.11} smoothness={2} position-y={0.274}>
          <meshStandardMaterial color="#30233b" />
        </RoundedBox>
        <RoundedBox args={[1.48, 0.43, 2.12]} radius={0.19} smoothness={2} position-y={0.49}>
          <meshStandardMaterial color={color} roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0.55, 0.71]} scale={[0.77, 0.34, 0.58]}>
          <sphereGeometry args={[1, 24, 12]} />
          <meshStandardMaterial color={color} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.58, 0.729]} scale={[0.2, 0.33, 0.58]}>
          <sphereGeometry args={[1, 20, 12]} />
          <meshStandardMaterial color="#fff5d4" />
        </mesh>
        <Grip rig={rig} wheel={wheel} race={race} index={index} />
        <group ref={wheel} position={[0, 0.94, 0.35]} rotation-x={-0.65}>
          <mesh>
            <torusGeometry args={[0.255, 0.036, 8, 24]} />
            <meshStandardMaterial color="#422939" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.48, 0.048, 0.036]} />
            <meshStandardMaterial color="#713340" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.066]} />
            <meshStandardMaterial color="#ffcc55" />
          </mesh>
        </group>
        {index === 1 && (
          <group>
            <RoundedBox args={[1.52, 0.44, 0.59]} position={[0, 0.67, 0.92]} radius={0.1}>
              <meshStandardMaterial color={color} />
            </RoundedBox>
            <mesh position={[0, 0.64, 1.23]}>
              <boxGeometry args={[1.16, 0.25, 0.12]} />
              <meshStandardMaterial color="#34445b" />
            </mesh>
            {[-1, 1].map((n) => (
              <mesh key={n} position={[n * 0.49, 0.89, 1.24]}>
                <sphereGeometry args={[0.158]} />
                <meshStandardMaterial color="#fff3a9" />
              </mesh>
            ))}
          </group>
        )}
        {index === 2 && (
          <group>
            <mesh rotation-x={1.57} position={[0, 0.62, 1]}>
              <coneGeometry args={[0.42, 1.35, 16]} />
              <meshStandardMaterial color={color} />
            </mesh>
            <RoundedBox args={[1.93, 0.14, 0.4]} position={[0, 0.33, 1.34]} radius={0.06}>
              <meshStandardMaterial color="#552f76" />
            </RoundedBox>
            {[-1, 1].map((n) => (
              <mesh key={n} position={[0.81 * n, 0.85, -0.72]} rotation-x={-0.42}>
                <coneGeometry args={[0.24, 1.1, 5]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ))}
          </group>
        )}
        <RoundedBox args={[1.12, 0.66, 0.28]} radius={0.13} smoothness={2} position={[0, 0.8, -0.51]}>
          <meshStandardMaterial color="#603946" />
        </RoundedBox>
        <group ref={wheels}>
          {[-1, 1].flatMap((n) =>
            [-1, 1].map((f) => (
              <group
                key={n + "-" + f}
                scale={index === 1 ? 1.35 : 1}
                position={[n * (index === 1 ? 0.91 : 0.77), index === 1 ? 0.46 : 0.349, f * 0.69]}
              >
                <group rotation-z={Math.PI / 2}>
                  <mesh>
                    <cylinderGeometry args={[0.342, 0.342, 0.41, 24]} />
                    <meshStandardMaterial color="#282336" />
                  </mesh>
                  <mesh position-y={-n * 0.206} rotation-x={Math.PI / 2}>
                    <torusGeometry args={[0.287, 0.013, 5, 28]} />
                    <meshStandardMaterial color="#ffe8b3" />
                  </mesh>
                  <mesh position-y={-n * 0.21}>
                    <cylinderGeometry args={[0.225, 0.225, 0.04, 16]} />
                    <meshStandardMaterial color="#ffba35" />
                  </mesh>
                  <mesh position-y={-n * 0.24}>
                    <cylinderGeometry args={[0.125, 0.125, 0.056, 6]} />
                    <meshStandardMaterial color="#fff2d1" />
                  </mesh>
                </group>
              </group>
            )),
          )}
        </group>
        {[-1, 1].map((n) => (
          <group key={n}>
            <mesh position={[n * 0.82, 0.95, -0.94]} rotation-z={n * 0.3}>
              <boxGeometry args={[0.064, 0.23, 0.4]} />
              <meshStandardMaterial color="#ffce55" />
            </mesh>
            <mesh position={[n * 0.66, 0.684, -1.05]}>
              <sphereGeometry args={[0.071, 12, 8]} />
              <meshBasicMaterial color="#ff5640" />
            </mesh>
            <mesh position={[n * 0.48, 0.586, 1.094]}>
              <sphereGeometry args={[0.148]} />
              <meshStandardMaterial color="#fff8ba" emissive="#ffe58e" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[n * 0.45, 0.489, -1.06]} rotation-x={1.57}>
              <cylinderGeometry args={[0.154, 0.154, 0.26, 16]} />
              <meshStandardMaterial color="#524766" />
            </mesh>
            <mesh position={[n * 0.45, 0.489, -1.197]}>
              <circleGeometry args={[0.113, 14]} />
              <meshBasicMaterial color="#ff7041" side={2} />
            </mesh>
            <mesh position={[n * 0.52, 0.69, -0.86]}>
              <boxGeometry args={[0.07, 0.39, 0.19]} />
              <meshStandardMaterial color="#323045" />
            </mesh>
          </group>
        ))}
        <RoundedBox args={[1.8, 0.135, 0.37]} radius={0.055} smoothness={1} position={[0, 0.9, -0.94]}>
          <meshStandardMaterial color={color} />
        </RoundedBox>
        <mesh position={[0, 0.9, -0.94]}>
          <boxGeometry args={[0.41, 0.14, 0.38]} />
          <meshStandardMaterial color="#fff7e4" />
        </mesh>
        <mesh position={[0, 0.49, -1.071]}>
          <boxGeometry args={[0.42, 0.215, 0.031]} />
          <meshStandardMaterial color="#fff6d7" />
        </mesh>
        {[-1, 1].map((n) => (
          <mesh key={n} position={[n * 0.056, 0.49, -1.095]} rotation-z={n * 0.72}>
            <boxGeometry args={[0.13, 0.075, 0.016]} />
            <meshBasicMaterial color="#ff485b" />
          </mesh>
        ))}
        {gear && <CarriedGear key={gear} id={gear} />}
        <group ref={fire} position-z={-1.2}>
          {[-1, 1].map((n) => (
            <group key={n} position={[n * 0.45, 0.49, 0]}>
              <mesh rotation-x={-Math.PI / 2} position-z={-0.42}>
                <coneGeometry args={[0.17, 0.94, 10]} />
                <meshBasicMaterial color="#51f6ff" transparent opacity={0.85} />
              </mesh>
              <mesh rotation-x={-Math.PI / 2} position-z={-0.21}>
                <coneGeometry args={[0.176, 0.58, 10]} />
                <meshBasicMaterial color="#fff7a1" />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

/** Gear rides on the back of the kart, where it shows from behind all race long. Finiboos' heads and feet are too different to dress alike. */
function CarriedGear({ id }: { id: GearId }) {
  const model = useMemo(() => itemModel(id), [id]),
    sway = useRef<Group>(null);
  useEffect(
    () => () =>
      model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
      }),
    [model],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    sway.current!.rotation.set(0, Math.PI + 0.3 * Math.sin(t * 1.7), 0.07 * Math.sin(t * 6));
    sway.current!.position.y = 1.28 + 0.03 * Math.sin(t * 8);
  });
  return (
    <group ref={sway} position={[0, 1.28, -1.02]} scale={0.66}>
      <primitive object={model} />
    </group>
  );
}

export function leanCamera(slide: number) {
  return clamp(-slide * 0.004, -0.05, 0.05);
}
