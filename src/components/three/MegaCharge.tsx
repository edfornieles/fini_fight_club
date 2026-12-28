import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, MathUtils, ShaderMaterial, type Group } from "three";
import { MEGA_FULL } from "../../game/dojo";
import { beatClock, FIRE_AT, MEGA_WIND } from "../../game/dojo/beats";
import { STAR } from "./FiniShots";

type Props = {
  /** How full the Mega bar is, 0 to MEGA_FULL. */
  charge: number;
  /** Badly hurt: the ring flickers and shivers. */
  shaky: boolean;
  calm: boolean;
  start: RefObject<number>;
  fireAt?: number;
};

const MOTES = 16;
const RING = `
uniform float level, time, shake, full, up; varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5) * 2.; float r = length(p), a = fract(atan(p.x, -p.y) / 6.2832 + 1.);
  float edge = level + shake * (sin(time * 23.) * .022 + sin(time * 37.) * .014);
  float on = max(full, smoothstep(edge + .004, edge - .004, a)), tip = smoothstep(.05, 0., abs(a - edge)) * step(.01, level) * (1. - full);
  float track = smoothstep(.79, .81, r) * smoothstep(.95, .93, r), glow = exp(-abs(r - .87) * 17.);
  float blink = 1. - shake * .45 * step(.55, fract(time * 5.3 + sin(time * 3.)));
  float run = .5 + .5 * sin(a * 25. - time * 9.);
  vec3 c = mix(vec3(1., .66, .16), vec3(1., .92, .55), max(tip, full * run));
  float k = track * (on * .95 + .16) + glow * on * (.35 + full * .5) + glow * tip * 1.3;
  gl_FragColor = vec4(c, clamp(k * blink * up, 0., 1.));
}`;

/** The Mega bar around their feet. It fills as they fight, shivers when they are badly hurt, and is drawn up into the shot. */
export function MegaCharge({ charge, shaky, calm, start, fireAt }: Props) {
  const root = useRef<Group>(null), motes = useRef<Group>(null), phase = useRef(0);
  const ready = charge >= MEGA_FULL;
  const ring = useMemo(() => new ShaderMaterial({
    uniforms: { level: { value: 0 }, time: { value: 0 }, shake: { value: 0 }, full: { value: 0 }, up: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: RING, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
  }), []);
  useEffect(() => () => ring.dispose(), [ring]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), u = ring.uniforms;
    const wind = fireAt === undefined ? 0 : MathUtils.clamp((beatClock(start.current!) - fireAt + MEGA_WIND) / (MEGA_WIND + FIRE_AT), 0, 1);
    const pull = calm ? 0 : wind ** 5;
    root.current!.visible = wind < 1;
    u.level.value = calm ? charge / MEGA_FULL : MathUtils.damp(u.level.value, charge / MEGA_FULL, 7, dt);
    u.full.value = MathUtils.damp(u.full.value, ready ? 1 : 0, 8, dt);
    u.shake.value = MathUtils.damp(u.shake.value, shaky && !calm ? 1 : 0, 8, dt);
    u.up.value = 1 - pull;
    if (!calm) { u.time.value += dt; phase.current += dt * (1.6 + 7 * wind ** 2); }
    motes.current!.visible = ready;
    if (!ready) return;
    const t = phase.current, radius = (0.8 + 0.07 * wind) * (1 - pull);
    motes.current!.children.forEach((star, i) => {
      const h = (t * 0.32 + i * 0.618) % 1, a = i * 2.4 - t;
      // Keep high glints on the silhouette, clear of eyes and expressions.
      star.position.set(radius * Math.cos(a), MathUtils.lerp(h * 1.9, 1, pull), -radius * Math.abs(Math.sin(a)));
      star.scale.setScalar(0.07 * Math.sin(Math.PI * h) * (1 + 0.6 * wind) * (1 - pull));
    });
  });
  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.035} material={ring} raycast={() => null}>
        <planeGeometry args={[2.1, 2.1]} />
      </mesh>
      <Billboard follow lockX lockZ>
        <group ref={motes}>
          {Array.from({ length: MOTES }, (_, i) => (
            <Billboard key={i}>
              <mesh geometry={STAR}><meshBasicMaterial color="#fff9b0" toneMapped={false} /></mesh>
            </Billboard>
          ))}
        </group>
      </Billboard>
    </group>
  );
}
