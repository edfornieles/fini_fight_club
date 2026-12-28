/** Before a battle: a line of light across the grass from one of yours to the rival opposite.
 *  Green when yours hits that one harder, coral when softer. Beads of light run along it. */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Color, Float32BufferAttribute, QuadraticBezierCurve3, ShaderMaterial, Vector3 } from "three";

const STEPS = 40;

export function MatchLines({ from, to, bend, lead, good }: {
  from: readonly [number, number];
  to: readonly [number, number];
  /** How far it swings towards you, so lines side by side don't cross. */
  bend: number;
  /** These two begin the battle. */
  lead: boolean;
  /** Over 1 is strong, under 1 is weak. */
  good: number;
}) {
  const [ax, az] = from, [bx, bz] = to, wide = lead ? 0.2 : 0.11;
  const { shape, long } = useMemo(() => {
    const path = new QuadraticBezierCurve3(new Vector3(ax, 0, az), new Vector3((ax + bx) / 2, 0, (az + bz) / 2 + bend * 2), new Vector3(bx, 0, bz));
    const pos: number[] = [], uv: number[] = [], index: number[] = [], long = path.getLength();
    for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS, p = path.getPointAt(u), t = path.getTangentAt(u);
      for (const side of [-1, 1]) { pos.push(p.x - t.z * wide * side, 0.03, p.z + t.x * wide * side); uv.push(u, side); }
      if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(pos, 3)); shape.setAttribute("uv", new Float32BufferAttribute(uv, 2)); shape.setIndex(index);
    return { shape, long };
  }, [ax, az, bx, bz, bend, wide]);
  const paint = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: 2,
    uniforms: { time: { value: 0 }, tint: { value: new Color() }, reach: { value: 1 }, lead: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float time, reach, lead; uniform vec3 tint; varying vec2 v;
      void main(){
        float far = v.x * reach, ends = smoothstep(.62, .95, far) * smoothstep(.62, .95, reach - far);
        float bead = fract(far * 2.2 - time * 1.5) - .5;
        float light = smoothstep(1., .55, length(vec2(bead * 3.4 / (lead > .5 ? 1. : .6), v.y)));
        float glow = lead * smoothstep(1., 0., abs(v.y)) * .5;
        gl_FragColor = vec4(mix(tint, vec3(1.), light * .45), max(light * mix(.8, 1., lead), glow) * ends);
      }`,
  }), []);
  useEffect(() => () => shape.dispose(), [shape]);
  useEffect(() => () => paint.dispose(), [paint]);
  useEffect(() => {
    paint.uniforms.tint.value.set(good > 1 ? "#9bf58b" : good < 1 ? "#ff9d8c" : "#fff0b8");
    paint.uniforms.reach.value = long;
    paint.uniforms.lead.value = Number(lead);
  }, [paint, good, long, lead]);
  const calm = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => { if (!calm) paint.uniforms.time.value += Math.min(dt, 0.05); });
  return <mesh geometry={shape} material={paint} renderOrder={2} raycast={() => null} />;
}
