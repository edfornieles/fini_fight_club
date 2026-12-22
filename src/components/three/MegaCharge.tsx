import { useRef, type RefObject } from "react";
import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { MEGA_AT } from "../../game/dojo";
import { FIRE_AT, MEGA_WIND } from "../../game/dojo/beats";
import { STAR } from "./FiniShots";

type Props = {
  sparks: number;
  calm: boolean;
  start: RefObject<number>;
  fireAt?: number;
};

const circle = Math.PI * 2;

/** A star for each charge. Pull the orbit into the shot just before release. */
export function MegaCharge({ sparks, calm, start, fireAt }: Props) {
  const root = useRef<Group>(null);
  const orbit = useRef<Group>(null);
  const motes = useRef<Group>(null);
  const ready = sparks >= MEGA_AT;
  const phase = useRef(0);
  useFrame((_, dt) => {
    const elapsed = (performance.now() - start.current!) / 1000;
    const wind =
      fireAt === undefined ? 0 : MathUtils.clamp((elapsed - fireAt + MEGA_WIND) / (MEGA_WIND + FIRE_AT), 0, 1);
    const pull = calm ? 0 : wind ** 5;
    root.current!.visible = wind < 1;
    if (!root.current!.visible) return;
    if (!calm) phase.current += Math.min(dt, 0.05) * (0.65 * sparks + 7 * wind ** 2);
    const angle = phase.current;
    const radius = (0.65 + 0.045 * sparks + 0.07 * wind) * (1 - pull);
    orbit.current!.rotation.y = angle;
    orbit.current!.scale.setScalar(radius);
    orbit.current!.position.y = 0.045 + pull;
    motes.current!.children.forEach((star, i) => {
      const large = i < sparks;
      const a = (i * circle) / sparks + (large ? angle : i * 2.4 - angle);
      const h = large ? 0.18 + 0.09 * Math.sin(angle * 2 + i) : (angle * 0.32 + i * 0.618) % 1;
      const y = large ? h + wind * 0.48 : h * 1.82;
      // Keep high glints on the silhouette, clear of eyes and expressions.
      const x = Math.cos(a);
      const z = Math.sin(a);
      star.position.set(radius * x, MathUtils.lerp(y, 1, pull), radius * (large ? z : -Math.abs(z)));
      const size = large ? 0.115 : 0.062 * Math.sin(Math.PI * h);
      star.scale.setScalar(size * (1 + 0.6 * wind) * (1 - pull));
    });
  });

  return (
    <group ref={root}>
      <group ref={orbit}>
        {Array.from({ length: sparks }, (_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, (i * circle) / MEGA_AT]}>
            <ringGeometry args={[0.94, 1, 32, 1, 0.06, circle / MEGA_AT - 0.12]} />
            <meshBasicMaterial color={ready ? "#fff6a1" : "#ffcc36"} toneMapped={false} />
          </mesh>
        ))}
        {ready && (
          <mesh rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.76, 1.07, 48]} />
            <meshBasicMaterial
              color="#ffb62e"
              transparent
              opacity={0.46}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
      <Billboard follow lockX lockZ>
        <group ref={motes}>
          {Array.from({ length: sparks + (ready ? 14 : sparks === 2 ? 5 : 0) }, (_, i) => (
            <Billboard key={i}>
              <mesh geometry={STAR}>
                <meshBasicMaterial color={i < sparks ? "#ffad13" : "#fff9b0"} toneMapped={false} />
              </mesh>
              {i < sparks && (
                <mesh geometry={STAR} scale={0.68} position-z={0.008}>
                  <meshBasicMaterial color="#fffbc1" toneMapped={false} />
                </mesh>
              )}
            </Billboard>
          ))}
        </group>
      </Billboard>
    </group>
  );
}
