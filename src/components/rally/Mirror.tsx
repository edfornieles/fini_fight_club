import { createPortal, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as T from "three";
import type { Race } from "../../game/rally/race";
export function mirrorSize(width: number, height: number) {
  const h = Math.round(Math.min(124, height * 0.168, width * 0.214));
  return { w: Math.round(h * 2.06), h, top: Math.round(Math.min(19, height * 0.023)) };
}

// Separate trim pass, in CSS pixel coordinates, surrounding the live front camera.
export function Mirror({ race }: { race: Race }) {
  const scene = useMemo(() => new T.Scene(), []);
  const camera = useMemo(() => new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), []);
  const housing = useRef<T.Group>(null),
    rim = useRef<T.MeshStandardMaterial>(null);
  const frame = useMemo(() => {
    const shape = new T.Shape();
    function rounded(path: T.Path, w: number, h: number, r: number) {
      path.moveTo(w - r, h);
      path.lineTo(-w + r, h);
      path.quadraticCurveTo(-w, h, -w, h - r);
      path.lineTo(-w, -h + r);
      path.quadraticCurveTo(-w, -h, -w + r, -h);
      path.lineTo(w - r, -h);
      path.quadraticCurveTo(w, -h, w, -h + r);
      path.lineTo(w, h - r);
      path.quadraticCurveTo(w, h, w - r, h);
    }
    rounded(shape, 104, 51, 20);
    const cut = new T.Path();
    rounded(cut, 96, 43, 15);
    shape.holes.push(cut);
    return shape;
  }, []);
  useFrame(({ gl, size }) => {
    const { h, top } = mirrorSize(size.width, size.height);
    camera.position.z = 50;
    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
    camera.updateProjectionMatrix();
    housing.current!.position.y = size.height / 2 - top - h / 2;
    housing.current!.scale.setScalar(h / 100);
    rim.current!.color.set(race.charge === 1 ? "#ffa51f" : "#456180");
    const clear = gl.autoClear;
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(scene, camera);
    gl.autoClear = clear;
  }, 2);
  return createPortal(
    <>
      <hemisphereLight args={["#fffbe4", "#3b3553", 1.6]} />
      <directionalLight position={[-4, 9, 6]} intensity={3} />
      <group ref={housing}>
        <RoundedBox position={[0, 65, -3]} args={[16, 42, 8]} radius={3}>
          <meshStandardMaterial color="#33425b" />
        </RoundedBox>
        <mesh position-z={-6}>
          <extrudeGeometry args={[frame, { depth: 5, bevelThickness: 3, bevelSize: 3, bevelSegments: 5 }]} />
          <meshStandardMaterial ref={rim} roughness={0.28} metalness={0.35} />
        </mesh>
        <mesh scale={[0.975, 0.95, 1]}>
          <extrudeGeometry args={[frame, { depth: 1, bevelThickness: 1, bevelSize: 1, bevelSegments: 3 }]} />
          <meshStandardMaterial color="#192437" />
        </mesh>
        {[-1, 1].map((n) => (
          <mesh key={n} position={[n * 101, 0, 1]}>
            <sphereGeometry args={[2.1, 10, 8]} />
            <meshStandardMaterial color="#ffd579" />
          </mesh>
        ))}
      </group>
    </>,
    scene,
  );
}
