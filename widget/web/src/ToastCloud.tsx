/** A cloudy day: one cloud drifts by that looks a bit like a slice of toast, if you tell it so. It is up in the sky with the others;
 *  the Fini is only looking at it. Every so often the cloud thinks better of it and is any old shape again. */
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Mesh, ShaderMaterial, Vector3 } from "three";
import { FLAT, NOISE, rgb, useDrawn } from "../../../src/components/three/weather/kit";
import { blend, type DayPart } from "../../../src/lib/dayparts";
import type { ActorApi } from "./Actor";
import type { Sees } from "./life";

const LIT = { day: { top: "#ffffff", low: "#bccfe2" }, dusk: { top: "#fff3e6", low: "#d9a9bb" }, night: { top: "#b9c6ea", low: "#7387bd" } };
const ROUND = 26, HOME = new Vector3(0.42, 3.36, -7);

export function ToastCloud({ actor, phase, sees }: { actor: MutableRefObject<ActorApi | null>; phase: DayPart; sees: MutableRefObject<Sees> }) {
  const cloud = useRef<Mesh>(null), st = useRef({ t: 5, grow: 0, told: false }).current, it = useMemo(() => ({ at: HOME.clone() }), []);
  const m = useDrawn(() => new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uToast: { value: 1 }, uShow: { value: 0 }, uTop: { value: rgb(blend(LIT, phase).top) }, uLow: { value: rgb(blend(LIT, phase).low) } },
    vertexShader: FLAT,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uToast, uShow; uniform vec3 uTop, uLow; ${NOISE}
      float ball(vec2 p, vec2 c, float r){ return length(p - c) - r; }
      float join(float a, float b){ float h = clamp(.5 + .5 * (b - a) / .1, 0., 1.); return mix(b, a, h) - .1 * h * (1. - h); }
      float slab(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float shape(vec2 p){
        float toast = join(slab(p - vec2(0., -.13), vec2(.375, .31), .1), slab(p - vec2(0., .16), vec2(.45, .17), .16));
        float any = join(join(ball(p, vec2(-.4, -.12), .17), ball(p, vec2(-.13, .06), .25)), join(ball(p, vec2(.2, -.02), .23), ball(p, vec2(.46, -.14), .14)));
        any = join(any, slab(p - vec2(0., -.2), vec2(.5, .11), .1));
        return mix(any, toast, uToast);
      }
      // Heaps of round puffs, so its edge is never a straight one.
      float puffs(vec2 p, float n){
        float d = 1.; vec2 g = p * n, id = floor(g);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = id + vec2(float(i), float(j)); vec2 o = c + .5 + .42 * vec2(sin(uTime * .3 + hash(c) * 6.3), cos(uTime * .26 + hash(c + 7.) * 6.3)); d = min(d, length(g - o) - .36 - .22 * hash(c + 3.)); }
        return d / n;
      }
      void main(){
        vec2 p = (vUv - .5) * vec2(1.7, 1.36);
        float d = shape(p) + puffs(p, 6.) * .3 + (fbm(p * 7. + uTime * .04) - .5) * .05, soft = .028;
        float a = smoothstep(soft, -soft, d);
        // Lit from above left, puff by puff.
        float lit = clamp((puffs(p + vec2(-.05, .07), 3.6) - puffs(p, 3.6)) * 1.9 + (fbm(p * 4. + 3.) - .5) * .7 + .62 + p.y * .85, 0., 1.);
        vec3 c = mix(uLow, uTop, smoothstep(.02, .95, lit));
        gl_FragColor = vec4(c, a * uShow * .97);
      }`,
  }), [phase]);
  useEffect(() => () => { if (sees.current === it) sees.current = null; }, [sees, it]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    st.t += d;
    st.grow += (1 - st.grow) * Math.min(1, d * 1.6);
    const u = (st.t % ROUND) / ROUND, toast = Math.min(1, Math.max(0, (0.5 - Math.abs(u - 0.42)) / 0.12)); // toast for most of it
    cloud.current!.position.set(HOME.x + Math.sin((st.t * Math.PI * 2) / 47) * 0.15, HOME.y + Math.sin(st.t * 0.5) * 0.025, HOME.z);
    it.at.set(cloud.current!.position.x * 0.5, 2.9, 2.6); // the way to look, from where it stands
    sees.current = it;
    m.uniforms.uTime.value = st.t;
    m.uniforms.uShow.value = st.grow;
    m.uniforms.uToast.value = toast * toast * (3 - 2 * toast) * 0.86;
    if (toast < 0.2) st.told = false;
    if (toast > 0.9 && !st.told) { st.told = true; actor.current?.face("open", 1100); } // there it is again
  });
  return <mesh ref={cloud} material={m} raycast={() => null}><planeGeometry args={[2.5, 2]} /></mesh>;
}
