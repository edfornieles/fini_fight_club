import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { createRng } from "../../game/rng";
import { courses, length } from "../../game/rally/course";

// Iridescent sea spray drifts up beside the rails, in one transparent batch.
export function SeaMist() {
  const mist = useRef<T.InstancedMesh>(null);
  const o = useMemo(() => new T.Object3D(), []);
  const bubbles = useMemo(() => {
    const rng = createRng(930);
    return Array.from({ length: 490 }, (_, i) => {
      const s = rng.range(0, length);
      return {
        ...courses.cove.road(s, (i % 2 ? 1 : -1) * rng.range(6.8, 10.8)),
        phase: rng.next(),
        speed: rng.range(0.063, 0.136),
        radius: rng.range(0.09, 0.85),
      };
    });
  }, []);
  useFrame(({ clock, camera }) => {
    const mesh = mist.current!,
      t = clock.elapsedTime;
    let count = 0;
    for (const p of bubbles) {
      if ((p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2 > 42 ** 2) continue;
      const age = (p.phase + t * p.speed) % 1;
      o.position.set(
        p.x + 0.7 * Math.sin(t + p.phase * 11),
        p.y + age * 7,
        p.z + 0.62 * Math.cos(t * 0.92 + p.phase * 23),
      );
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(Math.sin(age * Math.PI) * p.radius);
      o.updateMatrix();
      mesh.setMatrixAt(count++, o.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mist} args={[undefined, undefined, bubbles.length]} frustumCulled={false}>
      <planeGeometry />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`
 varying vec2 v;
 void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
 `}
        fragmentShader={`
 varying vec2 v;
 void main(){
 float r=length(v);
 float shine=1.-smoothstep(.06,.21,length((v-vec2(-.4,.55))*vec2(.82,1.23)));
 float edge=smoothstep(.64,.98,r);
 vec3 tint=mix(vec3(.38,1.,1.),vec3(1.,.55,.82),.5+.5*sin(6.*v.y+v.x));
 gl_FragColor=vec4(mix(tint,vec3(1.),shine),(.06+.46*edge+shine)*(1.-smoothstep(.92,1.,r)));
 #include <colorspace_fragment>
 }`}
      />
    </instancedMesh>
  );
}
