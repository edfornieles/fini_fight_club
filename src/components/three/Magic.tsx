/** Light for the big moments of a battle: a flash when a hit lands, and slow golden rays behind whoever wins. */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, type Mesh, NormalBlending, ShaderMaterial, Vector3 } from "three";
import { beatClock, LAND_AT } from "../../game/dojo/beats";
import type { Shooters } from "./FiniShots";

const VERTEX = "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const light = (uniforms: ShaderMaterial["uniforms"], fragmentShader: string, blending: typeof AdditiveBlending | typeof NormalBlending = AdditiveBlending) =>
  new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, blending, toneMapped: false });

const HIT = `varying vec2 p; uniform vec3 tint; uniform float age, big;
float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  float r = length(p), a = atan(p.y, p.x), gone = exp(-age * 4.5), edge = smoothstep(1., .7, r);
  float out1 = 1. - exp(-age * 6.);
  float ring = smoothstep(.09 * gone + .012, 0., abs(r - out1 * .82));
  float rays = pow(max(0., sin(a * 9. + big * 2.)), 6.) * smoothstep(.95, .1, r);
  float sparks = 0.;
  for (int i = 0; i < 16; i++) {
    float n = float(i) + 3., way = h(n) * 6.283, fast = .45 + h(n + 9.) * .5;
    vec2 at = vec2(cos(way), sin(way)) * out1 * fast - vec2(0., age * age * .5);
    sparks += smoothstep(.055 * (.5 + h(n + 4.)), 0., length(p - at));
  }
  float hot = exp(-r * r * 9.) * exp(-age * 11.) * 1.6;
  vec3 c = tint * (ring * gone * 1.3 + rays * gone * big * .9 + sparks * gone * 1.6) + vec3(1., .97, .85) * (hot + sparks * gone * .8);
  gl_FragColor = vec4(c, edge);
}`;

/** One hit landing. The colour is the family's that threw it. */
export function Impact({ on, shooters, at, start, colour, power }: { on: string; shooters: Shooters; at: number; start: MutableRefObject<number>; colour: string; /** 0 blocked, 1 a hit, 2 a Mega. */ power: number }) {
  const mesh = useRef<Mesh>(null);
  const spot = useMemo(() => new Vector3(), []);
  const m = useMemo(() => light({ tint: { value: new Color() }, age: { value: 0 }, big: { value: 1 } }, HIT), []);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(({ camera }) => {
    const g = mesh.current!, target = shooters.get(on)?.group, age = beatClock(start.current) - at - LAND_AT;
    g.visible = !!target && age >= 0 && age < 1.1;
    if (!g.visible) return;
    target!.getWorldPosition(spot);
    g.position.set(spot.x, spot.y + 0.95, spot.z + 0.55);
    g.quaternion.copy(camera.quaternion);
    m.uniforms.tint.value.set(colour);
    m.uniforms.age.value = age;
    m.uniforms.big.value = power;
  });
  return <mesh ref={mesh} material={m} visible={false} renderOrder={8} scale={2.2 + power * 0.9} raycast={() => null}><planeGeometry /></mesh>;
}

const RAYS = `varying vec2 p; uniform vec3 tint; uniform float time, up;
void main(){
  float r = length(p), a = atan(p.y, p.x);
  float rays = .55 + .45 * sin(a * 9. + time * .5) * sin(a * 5. - time * .35);
  float fall = pow(max(0., 1. - r), 1.7);
  gl_FragColor = vec4(mix(vec3(1., .97, .86), tint, smoothstep(0., .75, r)), min(.92, rays * fall * 1.15 + exp(-r * 6.) * .5) * up);
}`;

/** Golden light turning behind a winner, or behind a trophy. */
export function Rays({ at, size = 5, colour = "#ffcf5c" }: { at: readonly [number, number, number]; size?: number; colour?: string }) {
  const m = useMemo(() => light({ tint: { value: new Color(colour) }, time: { value: 0 }, up: { value: 0 } }, RAYS, NormalBlending), [colour]);
  useEffect(() => () => m.dispose(), [m]);
  useFrame(({ clock }, dt) => {
    m.uniforms.time.value = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : clock.elapsedTime;
    m.uniforms.up.value = Math.min(1, m.uniforms.up.value + dt * 1.4);
  });
  return <mesh position={[...at]} material={m} scale={size} raycast={() => null}><planeGeometry /></mesh>;
}
