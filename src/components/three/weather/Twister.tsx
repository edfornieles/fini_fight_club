/** A tornado, a very long way off, seen from the door of a burrow. It is slow and quiet: something enormous going about its business over the hills. */
import { type MutableRefObject, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, type InstancedMesh, Object3D, Path, ShaderMaterial, Shape, ShapeGeometry } from "three";
import { createRng } from "../../../game/rng";
import type { DayPhase } from "../../../lib/daylight";
import { blend, type DayPart } from "../../../lib/dayparts";
import type { Gust } from "../PaintedMeadow";
import { FLAT, Mist, NOISE, Overcast, rgb, type Time, useDrawn } from "./kit";
import { Curls, Tumbling } from "./Windy";

const TINT: Record<DayPhase, { shade: string; high: string; low: string; dark: string; lit: string; mist: string; grass: string; soil: string }> = {
  day: { shade: "#9aa79b", high: "#8d9b92", low: "#d9dcbb", dark: "#465262", lit: "#aeb7ad", mist: "#b9c0ac", grass: "#7fa05c", soil: "#8a6a52" },
  dusk: { shade: "#a08fa4", high: "#a07f98", low: "#f0b99a", dark: "#4d4266", lit: "#c79d9c", mist: "#c6a3a6", grass: "#8a8a62", soil: "#7d5a56" },
  night: { shade: "#7485ae", high: "#33457c", low: "#6076b0", dark: "#141c3e", lit: "#5f73a6", mist: "#5c71a4", grass: "#4a6a72", soil: "#4d4660" },
};
const tint = (part: DayPart) => blend(TINT, part);
export const twisterShade = (phase: DayPart) => tint(phase).shade;

/** The funnel. It turns by sliding bands of dust round it, quicker near the edges, as a real cylinder would look. */
function Funnel({ time, phase, calm }: { time: Time; phase: DayPart; calm: boolean }) {
  const m = useDrawn(() => { const t = tint(phase); return new ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    uniforms: { uTime: time, uDark: { value: rgb(t.dark) }, uLit: { value: rgb(t.lit) }, uDust: { value: rgb(t.mist) }, uSpeed: { value: calm ? 0.25 : 1 } },
    fragmentShader: `varying vec2 vP; uniform float uTime, uSpeed; uniform vec3 uDark, uLit, uDust; ${NOISE}
      void main(){
        float t = uTime * uSpeed, up = vP.y + 13., y = clamp(up / 17., 0., 1.);
        // It leans and bends as it goes, most in the middle.
        float foot = sin(t * .16) * 1.2, mid = foot + sin(y * 3.4 + t * .33) * 1.3 * smoothstep(0., .4, y) + y * y * 3.4;
        float wide = .42 + 1.5 * y * y + 7. * pow(y, 7.) + (noise(vec2(y * 9., t * .8)) - .5) * .4;
        float x = (vP.x - mid) / wide, a = 0.; vec3 c = uDark;
        if (abs(x) < 1.) {
          float turn = asin(x);
          float band = fbm(vec2(turn * 1.5 - t * 1.25, y * 11. + turn * .55 - t * .22)), fine = noise(vec2(turn * 5. - t * 2.6, y * 44. + turn * 2.));
          c = mix(uDark, uLit, clamp(smoothstep(-1., .9, -x) * .5 + (band - .5) * 1.5 + (fine - .5) * .3, 0., 1.));
          a = smoothstep(1., .74 - .2 * y, abs(x) + (band - .5) * .16) * .95;
        }
        // The cloud it hangs from: a wide dark shelf, turning with it.
        float roll = fbm(vec2(vP.x * .13 - t * .12, up * .42 + 4.)), puff = noise(vec2(vP.x * .55 - t * .1, 3.)) * 1.1 + noise(vec2(vP.x * 1.5 - t * .16, 8.)) * .45;
        float under = up - 15.6 - abs(vP.x - mid) * .06 + (1. - puff) * 1.3, shelf = smoothstep(-.1, .5, under);
        float rows = fract(under * .3 + roll * .9 + sin(vP.x * .12) * .3); // it hangs in steps, each lit along its edge
        c = mix(c, mix(uDark, uLit, clamp((roll - .4) * .9 + smoothstep(.35, .0, rows) * .5 * smoothstep(0., .14, rows) + under * .018, 0., 1.)), shelf); a = max(a, shelf * .97);
        // Dust where it touches the ground, going round.
        vec2 d = vec2((vP.x - foot) / 3.6, (up - .5) / 1.9);
        float swirl = fbm(vec2(d.x * 2.6 - t * .9, d.y * 1.6 + t * .15)), dust = smoothstep(1.05, .2, length(d) + (swirl - .5) * 1.1) * .85;
        c = mix(c, mix(uDust, uLit, swirl), dust * (1. - a * .35)); a = max(a, dust);
        gl_FragColor = vec4(c, a);
      }`,
  }); }, [phase, time, calm]);
  return <mesh position={[-7.1, 15.6, -30]} material={m} raycast={() => null}><planeGeometry args={[90, 34]} /></mesh>;
}

/** Along the top of the bank, from its left foot to where it goes out of sight. */
const crest = (u: number): [number, number] => { const k = u * 5, i = Math.min(4, Math.floor(k)), f = k - i, P = [[-2.05, 0.9], [-1.62, 2.02], [-0.85, 2.7], [0.55, 3.05], [1.9, 3.08], [3.4, 2.7]]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
const FRONT = 0.34, DEEP = 1.5, STONES = 17;
/** A burrow in a bank of grass: a round doorway with stones about it, and lamplight inside. */
export function Burrow({ phase, high, gust, time }: { phase: DayPart; /** How tall whoever is in it is. */ high: MutableRefObject<number>; gust: Gust; time: Time }) {
  const all = useRef<Group>(null), t = tint(phase), R = 1.34, Y = 1.12;
  const hill = useDrawn(() => {
    const s = new Shape(), door = new Path();
    s.moveTo(-2.7, -0.1);
    s.bezierCurveTo(-1.95, 0.2, -2.05, 1.9, -1.2, 2.5);
    s.bezierCurveTo(-0.5, 2.96, 0.7, 3.2, 1.7, 3.1);
    s.bezierCurveTo(3.2, 2.9, 4.6, 1.6, 6, -0.1);
    door.absarc(0, Y, R, 0, Math.PI * 2, true);
    s.holes.push(door);
    return new ShapeGeometry(s, 40);
  }, []);
  const turf = useDrawn(() => new ShaderMaterial({
    side: DoubleSide, uniforms: { uG: { value: rgb(t.grass) }, uS: { value: rgb(t.soil) }, uShade: { value: rgb(t.dark) } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vP; uniform vec3 uG, uS, uShade; ${NOISE}
      void main(){
        float n = fbm(vP * 2.2), dab = noise(vec2(vP.x * 9., vP.y * 3.4)), near = length(vP - vec2(0., ${Y.toFixed(2)})) - ${R.toFixed(2)};
        vec3 c = uG * (.74 + .16 * smoothstep(0., 2.8, vP.y) + .3 * (n - .4) + .16 * (dab - .5));
        c = mix(uS * .8, c, smoothstep(.02, .3, near + (n - .5) * .22));
        gl_FragColor = vec4(mix(c, uShade, smoothstep(.9, -.1, vP.y) * .22), 1.);
      }`,
  }), [phase]);
  // Grass hanging over the door and along the top of the bank, blown about.
  const blades = useDrawn(() => {
    const rng = createRng(77), g = new BufferGeometry(), p: number[] = [], sway: number[] = [], hue: number[] = [];
    const blade = (x: number, y: number, up: number, lean: number, w: number, z: number) => { const h = rng.next(); for (const [dx, k] of [[-w, 0], [w, 0], [0, 1]] as const) { p.push(x + dx + lean * k, y + up * k, z); sway.push(k * Math.abs(up)); hue.push(h * 0.6 + k * 0.4); } };
    for (let i = 0; i < 170; i++) { const a = Math.PI * (0.06 + 0.88 * rng.next()), r = R + 0.2 + rng.next() * 0.12; blade(Math.cos(a) * r, Y + Math.sin(a) * r, -0.13 - rng.next() * 0.15, (rng.next() - 0.5) * 0.1, 0.03, 0.12); }
    for (let i = 0; i < 230; i++) { const [x, top] = crest(rng.next()), y = top - 0.04 - rng.next() * 0.26; blade(x, y, 0.18 + rng.next() * 0.3, (rng.next() - 0.5) * 0.16, 0.034, 0.02); }
    g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute("sway", new BufferAttribute(new Float32Array(sway), 1));
    g.setAttribute("hue", new BufferAttribute(new Float32Array(hue), 1));
    return g;
  }, []);
  const green = useDrawn(() => new ShaderMaterial({
    side: DoubleSide, uniforms: { uTime: time, uGust: gust, uG: { value: rgb(t.grass) } },
    vertexShader: "attribute float sway, hue; uniform float uTime, uGust; varying float vH; void main(){ vH = hue; vec3 p = position; p.x += sway * uGust * (.5 + .45 * sin(uTime * 5. - p.x * 3.) + .2 * sin(uTime * 11. + p.x * 7.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }",
    fragmentShader: "varying float vH; uniform vec3 uG; void main(){ gl_FragColor = vec4(uG * mix(.68, 1.22, vH), 1.); }",
  }), [phase, time, gust]);
  const inside = useDrawn(() => new ShaderMaterial({
    side: DoubleSide, uniforms: { uIn: { value: rgb("#ffd596") }, uOut: { value: rgb("#8a5648") } }, vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform vec3 uIn, uOut; ${NOISE} void main(){ vec2 p = vUv - vec2(.3, .56); gl_FragColor = vec4(mix(uIn, uOut, smoothstep(.02, .62, length(p) + (noise(vUv * 14.) - .5) * .05)), 1.); }`,
  }), []);
  const laid = useMemo(() => { const rng = createRng(9); return Array.from({ length: STONES }, () => [rng.next(), rng.next(), rng.next()]); }, []);
  const lay = (it: InstancedMesh | null) => {
    if (!it) return;
    const o = new Object3D();
    laid.forEach(([a, b, c], i) => {
      const at = (i / STONES) * Math.PI * 2 + (a - 0.5) * 0.05;
      o.position.set(Math.cos(at) * (R + 0.1), Y + Math.sin(at) * (R + 0.1), FRONT + 0.04);
      o.rotation.set(0, 0, at + (b - 0.5) * 0.16);
      o.scale.set(0.17 + c * 0.05, 0.225 + a * 0.03, 0.15);
      o.updateMatrix();
      it.setMatrixAt(i, o.matrix);
    });
    it.instanceMatrix.needsUpdate = true;
  };
  useFrame(() => all.current!.scale.setScalar(Math.max(1, (high.current + 0.1) / (Y + R))));
  return (
    <group ref={all}>
      <mesh geometry={hill} material={turf} position-z={FRONT} raycast={() => null} />
      <mesh geometry={blades} material={green} position-z={FRONT + 0.08} raycast={() => null} frustumCulled={false} />
      <mesh position={[0, Y, FRONT - DEEP]} material={inside} raycast={() => null}><circleGeometry args={[R * 1.02, 48]} /></mesh>
      <mesh position={[0, Y, FRONT - DEEP / 2]} rotation-x={Math.PI / 2} raycast={() => null}><cylinderGeometry args={[R * 1.02, R * 1.02, DEEP, 48, 1, true]} /><meshLambertMaterial color="#b57a58" emissive="#7a4632" side={DoubleSide} /></mesh>
      <mesh position={[0, 0.015, FRONT - DEEP / 2 + 0.1]} rotation-x={-Math.PI / 2} raycast={() => null}><planeGeometry args={[1.62, DEEP + 0.2]} /><meshLambertMaterial color="#e2b98a" emissive="#5e3f28" /></mesh>
      <instancedMesh ref={lay} args={[undefined, undefined, STONES]} raycast={() => null}><sphereGeometry args={[1, 14, 10]} /><meshLambertMaterial color="#cfc6b8" emissive="#4a4550" /></instancedMesh>
      {/* The door, standing open: planks, two bars and a brass knob. */}
      <group position={[R + 0.12, Y, FRONT + 0.1]} rotation-y={-0.5}>
        <group position={[R * 0.86, 0, 0]} scale={0.86}>
          <mesh rotation-x={Math.PI / 2} raycast={() => null} castShadow><cylinderGeometry args={[R, R, 0.1, 40]} /><meshLambertMaterial color="#5f9c8f" emissive="#1f4a44" /></mesh>
          {[-0.8, -0.27, 0.27, 0.8].map((x) => <mesh key={x} position={[x, 0, 0.055]} raycast={() => null}><planeGeometry args={[0.02, 2 * Math.sqrt(R * R - x * x) * 0.96]} /><meshBasicMaterial color="#2f5f58" /></mesh>)}
          {[-0.6, 0.6].map((y) => <mesh key={y} position={[0, y, 0.07]} raycast={() => null}><boxGeometry args={[2.1, 0.12, 0.05]} /><meshLambertMaterial color="#8c6a4c" emissive="#3a2818" /></mesh>)}
          <mesh position={[R * 0.72, 0, 0.1]} raycast={() => null}><sphereGeometry args={[0.09, 16, 12]} /><meshLambertMaterial color="#ffd06a" emissive="#8a5a1a" /></mesh>
        </group>
      </group>
    </group>
  );
}

export function Twister({ phase, time, gust, calm = false }: { phase: DayPart; time: Time; gust: Gust; calm?: boolean }) {
  const t = tint(phase);
  useFrame(({ clock }) => { time.value = clock.elapsedTime; }, -1);
  return (
    <>
      <Overcast time={time} high={t.high} low={t.low} />
      <Funnel time={time} phase={phase} calm={calm} />
      <Mist time={time} colour={t.mist} thick={0.5} />
      <Curls time={time} phase={phase} count={calm ? 2 : 6} />
      <Tumbling time={time} phase={phase} count={calm ? 8 : 34} gust={gust} />
    </>
  );
}
