/** Turns somebody to marble, and back. The face stays, carved. */
import { type Material, type Mesh, MeshStandardMaterial, type Object3D, type Texture } from "three";

type Paint = Material & { map?: Texture | null };
const carved = new WeakMap<Material, MeshStandardMaterial>(), before = new WeakMap<Material, Material>();

function marble(m: Paint) {
  let s = carved.get(m);
  if (s) return s;
  s = new MeshStandardMaterial({ map: m.map ?? null, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, side: m.side, depthWrite: m.depthWrite, roughness: 0.85 });
  s.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      diffuseColor.rgb = mix(vec3(0.2, 0.19, 0.24), vec3(0.72, 0.7, 0.72), smoothstep(0.0, 0.55, grey));`);
  };
  carved.set(m, s);
  before.set(s, m);
  return s;
}
/** Safe to call every frame: a model that has only just arrived is turned too. */
export function petrify(root: Object3D, on: boolean) {
  const swap = (m: Material) => (on ? (before.has(m) ? m : marble(m)) : (before.get(m) ?? m));
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}
