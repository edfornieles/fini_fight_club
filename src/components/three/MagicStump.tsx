/** The oak stumps your three stand on: twisted trunks with their feet in the ground, gold running through the rings,
 *  and toadstools, moss and a new shoot that come out once the trunk is up. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, Color, CylinderGeometry, DoubleSide, type Group, LatheGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type DayPart, isDark } from "../../lib/dayparts";
import { calm } from "./diorama";
import type { Growth } from "./Growing";
import { leaf } from "./paintKit";

const SUN = new Vector3(-0.5, 0.75, 0.6).normalize();
const ROOTS = 6;

/** How far out the bark is at a height (0 to 1) and an angle: fluted, twisting, and spread into roots at the foot. */
const bark = (v: number, a: number, r: number) => {
  const turn = a + v * 0.9, foot = (1 - v) ** 3;
  return r * (1 + 0.035 * Math.sin(turn * 9) + 0.02 * Math.sin(turn * 17 + 2) + foot * (0.16 + 0.62 * Math.max(0, Math.sin(turn * ROOTS)) ** 2) - Math.sin(v * Math.PI) * 0.07);
};

function trunk(r: number, h: number) {
  const g = new LatheGeometry(Array.from({ length: 19 }, (_, k) => new Vector2(1, k / 18)), 96), pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const v = pos.getY(k), a = Math.atan2(pos.getZ(k), pos.getX(k)), d = bark(v, a, r);
    pos.setXYZ(k, Math.cos(a) * d, v * h, Math.sin(a) * d);
  }
  g.computeVertexNormals();
  // The two ends of the wrap meet facing the viewer: give them one normal, or it shows as a crease.
  const nor = g.attributes.normal, last = pos.count - 19;
  for (let k = 0; k < 19; k++) {
    const m = new Vector3().fromBufferAttribute(nor, k).add(new Vector3().fromBufferAttribute(nor, last + k)).normalize();
    nor.setXYZ(k, m.x, m.y, m.z); nor.setXYZ(last + k, m.x, m.y, m.z);
  }
  const n = new Vector3(), c = new Color(), [deep, mid, light, moss] = ["#4d2b1c", "#91592f", "#d49450", "#8fa63f"].map((x) => new Color(x)), out = new Float32Array(pos.count * 3);
  for (let k = 0; k < pos.count; k++) {
    const v = pos.getY(k) / h, a = Math.atan2(pos.getZ(k), pos.getX(k)), lit = n.fromBufferAttribute(nor, k).dot(SUN), groove = Math.sin((a + v * 0.9) * 9);
    c.copy(deep).lerp(mid, Math.min(1, Math.max(0, lit * 1.1 + 0.6 + groove * 0.28))).lerp(light, Math.min(1, Math.max(0, lit * 1.2 - 0.25 + groove * 0.2)));
    // Moss hangs down from the rim in tongues.
    c.lerp(moss, Math.min(0.85, Math.max(0, (v - 0.72 + 0.16 * Math.sin(a * 5 + 1) + 0.08 * Math.sin(a * 11)) * 5)));
    c.toArray(out, k * 3);
  }
  g.setAttribute("color", new BufferAttribute(out, 3));
  return g;
}

const RINGS = `
uniform float time, age, dark; uniform vec3 tint; varying vec2 p;
#define C(r, g, b) pow(vec3(r, g, b), vec3(2.2))
void main(){
  float a = atan(p.y, p.x), d = length(p) * (1. + .02 * sin(a * 3. + 1.) + .012 * sin(a * 7.));
  float n = d * 8.5, line = smoothstep(.34, .5, abs(fract(n) - .5));
  vec3 wood = mix(C(.96, .8, .53), C(.86, .62, .36), smoothstep(.2, 1., d)) * tint;
  wood = mix(wood, C(.66, .41, .2) * tint, line * .7);
  wood = mix(wood, C(.42, .26, .14) * tint, smoothstep(.93, .97, d));
  // The rings are drawn from the heart outwards, a year at a time; then the light keeps passing through them.
  float born = smoothstep(.0, 1., (age - .35) / 1.1) * 1.15, edge = exp(-abs(d - born) * 9.) * step(age, 1.9);
  float wave = exp(-abs(d - mod(time * .28, 1.7)) * 7.) * smoothstep(1.5, 2.5, age);
  float gold = line * (edge * 1.6 + wave * (.55 + .4 * dark)) + edge * .55;
  gl_FragColor = vec4(mix(wood, vec3(1., .8, .3), min(1., gold)) + vec3(1., .75, .3) * gold * .35, 1.);
  #include <colorspace_fragment>
}`;

/** Cap, stalk and dots of a toadstool in one piece, about 0.3 across. */
function toadstool() {
  const paint = (g: SphereGeometry | CylinderGeometry, colour: (y: number) => Color) => {
    const pos = g.attributes.position, out = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) colour(pos.getY(k)).toArray(out, k * 3);
    g.setAttribute("color", new BufferAttribute(out, 3));
    return g;
  };
  const low = new Color("#d9442e"), high = new Color("#ff9a4d"), c = new Color(), cream = new Color("#fff1d2");
  const parts = [
    paint(new CylinderGeometry(0.035, 0.055, 0.2, 10).translate(0, 0.1, 0) as CylinderGeometry, () => cream),
    paint(new SphereGeometry(0.15, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 0.8, 1).translate(0, 0.19, 0) as SphereGeometry, (y) => c.copy(low).lerp(high, (y - 0.17) * 8)),
    ...[[0, 1.15], [1.1, 0.7], [2.3, 0.55], [3.6, 0.72], [4.9, 0.6]].map(([a, up]) => paint(new SphereGeometry(0.024, 8, 6).translate(Math.sin(a) * Math.cos(up) * 0.15, 0.19 + Math.sin(up) * 0.12, Math.cos(a) * Math.cos(up) * 0.15) as SphereGeometry, () => cream)),
  ];
  const all = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return all;
}

/** Springs from nothing to full size, past it, and back. */
const pop = (u: number) => (u <= 0 ? 0.001 : u >= 1 ? 1 : 1 - Math.cos(u * 9) * Math.exp(-u * 5) );

/** What comes out round the edge: [angle, size, seconds after the trunk starts]. Different on each stump. */
const CAPS: [number, number, number][][] = [
  [[2.35, 1.25, 0.95], [2.75, 0.8, 1.1], [0.75, 0.7, 1.2]],
  [[2.55, 0.85, 1.0], [0.6, 1.1, 1.05], [0.98, 0.65, 1.2]],
  [[0.85, 1.25, 0.95], [0.45, 0.8, 1.1], [2.4, 0.7, 1.2]],
];

export function MagicStump({ growth, i, r, h, tint, phase }: { growth: Growth; i: number; r: number; h: number; tint: string; phase: DayPart }) {
  const wood = useMemo(() => trunk(r, h), [r, h]), cap = useMemo(toadstool, []), blade = useMemo(() => leaf(0.26, 0.13, { curl: 0.5 }), []);
  const rings = useMemo(() => new ShaderMaterial({
    uniforms: { time: { value: 0 }, age: { value: 0 }, dark: { value: 0 }, tint: { value: new Color() } }, fragmentShader: RINGS, toneMapped: false,
    vertexShader: "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  }), []);
  useEffect(() => () => wood.dispose(), [wood]);
  useEffect(() => () => { cap.dispose(); blade.dispose(); rings.dispose(); }, [cap, blade, rings]);
  useEffect(() => { rings.uniforms.tint.value.set(tint); rings.uniforms.dark.value = Number(isDark(phase)); }, [rings, tint, phase]);
  const caps = useRef<Group>(null), shoot = useRef<Group>(null), still = useMemo(calm, []);
  useFrame(({ clock }) => {
    const age = growth.age(i), t = still ? 0 : clock.elapsedTime + i * 2;
    rings.uniforms.age.value = age; rings.uniforms.time.value = t;
    caps.current!.children.forEach((g, k) => { g.scale.setScalar(CAPS[i][k][1] * pop((age - CAPS[i][k][2]) / 0.8)); g.rotation.z = Math.sin(t * 1.4 + k * 2) * 0.04; });
    // Two leaves uncurl as the shoot comes up, then it sways.
    const s = shoot.current!, open = Math.min(1, Math.max(0, (age - 1.15) / 0.9)), soft = open * open * (3 - 2 * open);
    s.scale.setScalar(Math.max(0.001, soft));
    s.rotation.z = Math.sin(t * 1.1) * 0.08;
    s.children[1].rotation.z = -0.15 - soft * 0.95; s.children[2].rotation.z = 0.15 + soft * 0.95;
  });
  const side = i === 2 ? -1 : 1, spot = side > 0 ? 0.25 : Math.PI - 0.25;
  return (
    <>
      <mesh geometry={wood}><meshBasicMaterial vertexColors color={tint} toneMapped={false} side={DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h} material={rings}><circleGeometry args={[r * 1.02, 56]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={h + 0.004} receiveShadow><circleGeometry args={[r, 40]} /><shadowMaterial color="#4a2a3c" opacity={0.4} depthWrite={false} /></mesh>
      <group ref={caps}>
        {CAPS[i].map(([a], k) => (
          <group key={k} position={[Math.cos(a) * r * 1.42, 0.01, Math.sin(a) * r * 1.42]} scale={0.001}>
            <mesh geometry={cap}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
          </group>
        ))}
      </group>
      <group ref={shoot} position={[Math.cos(spot) * r * 0.93, h, Math.sin(spot) * r * 0.93]} scale={0.001}>
        <mesh position-y={0.07}><cylinderGeometry args={[0.012, 0.018, 0.15, 6]} /><meshBasicMaterial color="#6f9a3a" toneMapped={false} /></mesh>
        <mesh geometry={blade} position-y={0.13}><meshBasicMaterial color="#a9cf54" toneMapped={false} side={DoubleSide} /></mesh>
        <mesh geometry={blade} position-y={0.13}><meshBasicMaterial color="#86b845" toneMapped={false} side={DoubleSide} /></mesh>
      </group>
    </>
  );
}
