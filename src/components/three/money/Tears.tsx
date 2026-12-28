/** Tears. Each one gathers at the end of the wet track under an eye, gets too heavy, and falls. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type InstancedMesh, LatheGeometry, Object3D, ShaderMaterial, Vector2, Vector3 } from "three";
import { createRng } from "../../../game/rng";
import { useDrawn } from "../weather/kit";

const N = 18, BITS = 24, GATHERS = 0.4, o = new Object3D(), v = new Vector3();
type Drop = { p: Vector3; v: Vector3; age: number; side: "L" | "R"; size: number; on: "" | "gathers" | "falls" };

export function Tears({ flow, cheek, onLand }: { /** 0 none, 1 as many as there are. */ flow: MutableRefObject<number>; /** Where a tear leaves its face, in the world. False while there isn't one. */ cheek: (side: "L" | "R", out: Vector3) => boolean; onLand?: () => void }) {
  const mesh = useRef<InstancedMesh>(null), bits = useRef<InstancedMesh>(null), rng = useMemo(() => createRng(11), []);
  const drops = useMemo(() => Array.from({ length: N }, (): Drop => ({ p: new Vector3(), v: new Vector3(), age: 0, side: "L", size: 1, on: "" })), []);
  const splash = useMemo(() => Array.from({ length: BITS }, () => ({ p: new Vector3(), v: new Vector3(), left: 0 })), []);
  const st = useRef({ due: { L: 0.1, R: 0.5 }, next: 0, bit: 0 }).current;
  const shape = useDrawn(() => new LatheGeometry([[0, -0.5], [0.2, -0.46], [0.35, -0.32], [0.4, -0.14], [0.33, 0.06], [0.19, 0.26], [0.08, 0.42], [0, 0.56]].map(([x, y]) => new Vector2(x, y)), 18), []);
  const water = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vN; varying float vY; void main(){ vY = position.y; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 vN; varying float vY;
      void main(){
        vec3 n = normalize(vN);
        float rim = pow(1. - abs(n.z), 1.6), shine = smoothstep(.9, .97, dot(n, normalize(vec3(-.45, .5, .8))));
        vec3 c = mix(vec3(.62, .85, 1.), vec3(.25, .58, .96), rim * .85 + (.5 - vY) * .1);
        gl_FragColor = vec4(mix(c, vec3(1.), shine), .8 + rim * .2);
      }`,
  }), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    for (const side of ["L", "R"] as const) if (flow.current > 0.02 && (st.due[side] -= d) < 0) {
      st.due[side] = 0.42 + (1 - flow.current) * 1.5 + rng.next() * 0.35;
      Object.assign(drops[st.next++ % N], { on: "gathers", age: 0, side, size: 0.075 + rng.next() * 0.025 });
    }
    drops.forEach((t, i) => {
      t.age += d;
      let wide = 0, tall = 0;
      if (t.on === "gathers") {
        if (!cheek(t.side, t.p)) t.on = "";
        const u = Math.min(1, t.age / GATHERS);
        wide = tall = t.size * u;
        if (u >= 1) { t.on = "falls"; t.v.set((t.side === "L" ? 1 : -1) * 0.12, 0, 0.32); } // off the roundness of its cheek
      } else if (t.on === "falls") {
        t.v.y -= 6 * d;
        t.p.addScaledVector(t.v, d);
        wide = t.size;
        tall = t.size * (1 + Math.min(0.5, -t.v.y * 0.14));
        if (t.p.y < 0.03) {
          t.on = "";
          for (let k = 0; k < 4; k++) { const b = splash[st.bit++ % BITS], a = rng.next() * 6.28; b.p.copy(t.p); b.v.set(Math.cos(a) * 0.35, 0.7 + rng.next() * 0.4, Math.sin(a) * 0.35); b.left = 0.35; }
          onLand?.();
        }
      }
      o.position.copy(t.p);
      o.scale.set(wide, tall, wide);
      o.updateMatrix();
      mesh.current!.setMatrixAt(i, o.matrix);
    });
    splash.forEach((b, i) => {
      if ((b.left -= d) > 0) { b.v.y -= 5 * d; b.p.addScaledVector(b.v, d); }
      o.position.copy(v.copy(b.p));
      o.scale.setScalar(b.left > 0 ? 0.03 * Math.min(1, b.left * 6) : 0);
      o.updateMatrix();
      bits.current!.setMatrixAt(i, o.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = bits.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]} geometry={shape} material={water} frustumCulled={false} raycast={() => null} renderOrder={8} />
      <instancedMesh ref={bits} args={[undefined, undefined, BITS]} geometry={shape} material={water} frustumCulled={false} raycast={() => null} renderOrder={8} />
    </>
  );
}
