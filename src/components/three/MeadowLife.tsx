// Adapted from fini-companion/src/meadow.js in the shared Fini archive.
import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, InstancedMesh, Object3D } from "three";
import { createRng } from "../../game/rng";

const blade = new Float32Array([-0.035, 0, 0, 0.035, 0, 0, -0.023, 0.3, 0, 0.023, 0.3, 0, 0.04, 0.64, 0]);
const indices = new Uint16Array([0, 1, 2, 1, 3, 2, 2, 3, 4]);

export function MeadowLife() {
  const ref = useRef<InstancedMesh>(null);
  const wind = useRef({ value: 0 });
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const rng = createRng(4040);
    const obj = new Object3D(),
      color = new Color();
    let x = 0,
      z = 0;
    for (let i = 0; i < mesh.count; i++) {
      if (i % 6 === 0) {
        const angle = rng.range(0, Math.PI * 2),
          radius = rng.range(0.96, 1.95);
        x = Math.cos(angle) * 6.2 * radius;
        z = Math.sin(angle) * 4.6 * radius - 0.65;
      }
      obj.position.set(x + rng.range(-0.13, 0.13), -0.012, z + rng.range(-0.08, 0.08));
      obj.rotation.set(0, rng.range(-0.65, 0.65), rng.range(-0.5, 0.5));
      obj.scale.set(0.83, rng.range(0.16, 0.43), 0.83);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      mesh.setColorAt(i, color.setHSL(rng.range(0.19, 0.26), 0.26, rng.range(0.71, 0.94)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    wind.current.value = clock.elapsedTime;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 450]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[blade, 3]} />
        <bufferAttribute attach="index" args={[indices, 1]} />
      </bufferGeometry>
      <meshBasicMaterial
        color="#90b668"
        toneMapped={false}
        side={DoubleSide}
        onBeforeCompile={(shader) => {
          shader.uniforms.uWindTime = wind.current;
          shader.vertexShader =
            "uniform float uWindTime;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
 float phase=instanceMatrix[3].x*.6+instanceMatrix[3].z*.4;
 transformed.x+=sin(uWindTime*1.4+phase)*position.y*position.y*.28;
 transformed.z+=cos(uWindTime*.9+phase*.7)*position.y*position.y*.15;`,
            );
        }}
      />
    </instancedMesh>
  );
}
