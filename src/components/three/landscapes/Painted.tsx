/** One flat of scenery, stood up at its own distance like the flats of a pop-up book. */
import { useEffect, useMemo } from "react";
import { type CanvasTexture, CustomBlending, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor } from "three";
import type { Area } from "./common";

export type Look = { a: Area; lift: number; map: CanvasTexture };

function skin(map: CanvasTexture, lamp: { value: number }) {
  const m = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLamp = lamp;
    s.fragmentShader = "uniform float uLamp;\n" + s.fragmentShader.replace("#include <map_fragment>", `
      vec4 paint = texture2D(map, vMapUv);
      if (paint.a < .004) discard;
      vec3 seen = paint.rgb / paint.a;
      // A grey day dims everything but the lamps, which are only the cosier for it. After dark, nothing but a lamp is this bright.
      float lit = uLamp > .85 ? uLamp * smoothstep(.7, .9, seen.r) : uLamp * .6 * smoothstep(.24, .38, seen.r - seen.b) * smoothstep(.9, .99, seen.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), lit);
      diffuseColor *= vec4(pow(seen, vec3(2.2)), paint.a);`);
  };
  m.customProgramCacheKey = () => "painted flat";
  return m;
}

/** The whole flat, and over it the part people look at most, painted again at full sharpness. */
export function Painted({ z, looks, shade, lamp }: { z: number; looks: Look[]; shade: string; lamp: number }) {
  const on = useMemo(() => ({ value: 0 }), []);
  on.value = lamp;
  const skins = useMemo(() => looks.map(({ map }) => skin(map, on)), [looks, on]);
  useEffect(() => () => skins.forEach((m) => m.dispose()), [skins]);
  skins.forEach((m) => m.color.set(shade));
  return (
    <>
      {looks.map(({ a, lift }, i) => (
        <mesh key={lift} position={[(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, z + lift]} material={skins[i]} raycast={() => null}>
          <planeGeometry args={[a.x1 - a.x0, a.y1 - a.y0]} />
        </mesh>
      ))}
    </>
  );
}
