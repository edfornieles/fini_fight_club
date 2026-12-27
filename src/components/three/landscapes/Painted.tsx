/** One flat of scenery: painted once in code, stood up at its own distance like the flats of a pop-up book. */
import { useEffect, useMemo } from "react";
import { CanvasTexture, CustomBlending, LinearMipmapLinearFilter, MeshBasicMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor } from "three";
import type { G } from "./brush";

export type Paint = (g: G) => void;
type Area = { x0: number; x1: number; y0: number; y1: number };

function canvasFor({ x0, x1, y0, y1 }: Area, dots: number, paint: Paint) {
  const c = document.createElement("canvas"), g = (c.width = Math.round((x1 - x0) * dots), c.height = Math.round((y1 - y0) * dots), c.getContext("2d")!);
  g.setTransform(dots, 0, 0, -dots, -x0 * dots, y1 * dots);
  g.lineCap = g.lineJoin = "round";
  paint(g);
  const t = new CanvasTexture(c);
  t.premultiplyAlpha = true; // soft edges stay clean when the picture is shrunk
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}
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

/** `fine` is the part people look at most, painted again at full sharpness. */
export function Painted({ z, area, fine, dots = 28, sharp = 84, paint, shade, lamp }: { z: number; area: Area; fine?: Area; dots?: number; sharp?: number; paint: Paint; shade: string; lamp: number }) {
  const on = useMemo(() => ({ value: 0 }), []);
  on.value = lamp;
  const made = useMemo(() => [{ a: area, m: skin(canvasFor(area, dots, paint), on), lift: 0 }, ...(fine ? [{ a: fine, m: skin(canvasFor(fine, sharp, paint), on), lift: 0.01 }] : [])],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paint, dots, sharp]);
  useEffect(() => () => made.forEach(({ m }) => { m.map!.dispose(); m.dispose(); }), [made]);
  made.forEach(({ m }) => m.color.set(shade));
  return (
    <>
      {made.map(({ a, m, lift }) => (
        <mesh key={lift} position={[(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, z + lift]} material={m} raycast={() => null}>
          <planeGeometry args={[a.x1 - a.x0, a.y1 - a.y0]} />
        </mesh>
      ))}
    </>
  );
}
