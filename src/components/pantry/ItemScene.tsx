/** One thing from the pantry, held up to the light. `pop` goes up by one each time something happens to it: it jumps and throws sparks. */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, type Group, type Material, Mesh, ShaderMaterial } from "three";
import { itemModel, type ItemId } from "../three/itemModels";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SPARKS = 70, DUST = 26;

export default function ItemScene({ id, pop, glow }: { id: ItemId; pop: number; glow: string }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ fov: 26, position: [0, 0.5, 3.6] }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)} aria-hidden="true">
      <Held key={id} id={id} pop={pop} />
      <Magic pop={pop} glow={glow} />
    </Canvas>
  );
}

function Held({ id, pop }: { id: ItemId; pop: number }) {
  const g = useRef<Group>(null), since = useRef(9), born = useRef(0), model = useMemo(() => itemModel(id), [id]);
  useEffect(() => () => model.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }), [model]);
  useEffect(() => { if (pop) since.current = 0; }, [pop]);
  useFrame((_, dt) => {
    if (!g.current) return;
    const step = Math.min(dt, 0.05), t = (born.current += step), s = (since.current += step);
    if (calm()) { g.current.rotation.y = -0.25; return; }
    // It leaps off the shelf, turning, then hangs in the air.
    const come = Math.min(1, t / 0.7), out = 1 + 2.2 * (come - 1) ** 3 + 1.2 * (come - 1) ** 2, hop = s < 0.7 ? Math.sin((s / 0.7) * Math.PI) : 0, squash = s < 0.12 ? s / 0.12 : Math.exp(-(s - 0.12) * 6);
    g.current.position.y = Math.sin(t * 1.7) * 0.035 + hop * 0.17 - (1 - out) * 0.7;
    g.current.rotation.set(Math.sin(t * 0.9) * 0.05, -0.25 + Math.sin(t * 0.8) * 0.55 + (1 - out) * -5 + (s < 0.8 ? (1 - Math.cos((s / 0.8) * Math.PI)) * Math.PI : 0), Math.sin(t * 1.3) * 0.03);
    g.current.scale.set(out * (1 + squash * 0.1), out * (1 - squash * 0.12), out * (1 + squash * 0.1));
  });
  return <group ref={g} scale={calm() ? 1 : 0.001}><primitive object={model} /></group>;
}

/** Motes that drift up all the time, and a burst of sparks when it pops. One set of points for both. */
function Magic({ pop, glow }: { pop: number; glow: string }) {
  const { shape, paint } = useMemo(() => {
    const n = SPARKS + DUST, seed = new Float32Array(n * 4), shape = new BufferGeometry();
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    shape.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3)); shape.setAttribute("seed", new BufferAttribute(seed, 4));
    shape.setAttribute("spark", new BufferAttribute(new Float32Array(n).map((_, i) => (i < SPARKS ? 1 : 0)), 1));
    const paint = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      uniforms: { t: { value: 0 }, age: { value: 9 }, size: { value: 1 }, glow: { value: new Color() } },
      vertexShader: /* glsl */ `
        attribute vec4 seed; attribute float spark; uniform float t, age, size; varying float vA; varying float vStar;
        void main() {
          float turn = seed.x * 6.2832, life = fract(seed.y + t * (0.05 + seed.z * 0.05));
          vec3 mote = vec3(sin(turn + t * 0.2) * (0.35 + seed.z * 0.75), life * 1.9 - 0.95, cos(turn) * 0.5);
          float far = (1.0 - exp(-age * 3.6)) * (0.55 + seed.y * 0.75), up = seed.z * 2.0 - 0.75;
          vec3 fly = vec3(sin(turn) * far, up * far * 0.8 - age * age * 0.45, cos(turn) * far * 0.6);
          vA = mix(sin(life * 3.1416) * 0.75, smoothstep(1.3, 0.25, age), spark); vStar = spark;
          vec4 eye = modelViewMatrix * vec4(mix(mote, fly, spark), 1.0);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = size * mix(0.035 + seed.w * 0.03, (0.07 + seed.w * 0.11) * step(age, 1.3), spark) / -eye.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 glow; varying float vA; varying float vStar;
        void main() {
          vec2 p = abs(gl_PointCoord * 2.0 - 1.0); float r = length(p);
          float star = max(0.0, 1.0 - (sqrt(p.x) + sqrt(p.y)) * 1.0) * 3.0 + smoothstep(0.35, 0.0, r);
          float a = mix(smoothstep(1.0, 0.0, r), min(1.0, star), vStar) * vA;
          gl_FragColor = vec4(mix(glow, vec3(1.0, 0.96, 0.8), 0.55), a);
          #include <colorspace_fragment>
        }`,
    });
    return { shape, paint };
  }, []);
  useEffect(() => () => { shape.dispose(); paint.dispose(); }, [shape, paint]);
  useEffect(() => { paint.uniforms.glow.value.set(glow); }, [glow, paint]);
  useEffect(() => { if (pop) paint.uniforms.age.value = 0; }, [pop, paint]);
  useFrame(({ gl, camera }, dt) => {
    const u = paint.uniforms, step = Math.min(dt, 0.05);
    if (!calm()) { u.t.value += step; u.age.value += step; }
    u.size.value = gl.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
  });
  return <points geometry={shape} material={paint} frustumCulled={false} />;
}
