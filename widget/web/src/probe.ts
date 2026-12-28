import { Box3, type SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
export async function probe(id: string) {
  const g = await new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/")).loadAsync(`/characters/${id}.glb`), out: string[] = [`== ${id}`];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!(m as { isMesh?: boolean }).isMesh) return;
    const p = m.geometry.attributes.position, box = new Box3(), v = new Vector3();
    out.push(`mesh ${m.name} ${p.count} parent=${m.parent?.name} ${m.isSkinnedMesh ? "skinned" : "rigid"}`);
    if (!m.isSkinnedMesh) { box.setFromObject(m); out.push(`   ${[...box.min.toArray(), ...box.max.toArray()].map((n) => n.toFixed(2))}`); return; }
    const by = new Map<string, { n: number; b: Box3 }>(), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < p.count; i++) {
      let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k;
      const name = m.skeleton.bones[si.getComponent(i, best)].name, e = by.get(name) ?? { n: 0, b: new Box3() };
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); e.n++; e.b.expandByPoint(v); by.set(name, e);
    }
    for (const [k, e] of by) out.push(`   ${k} ${e.n} ${[...e.b.min.toArray(), ...e.b.max.toArray()].map((n) => n.toFixed(2))}`);
  });
  for (const n of ["Fin_Bone_Shoulder_L", "Fin_Bone_UpperArm_L", "Fin_Bone_ForeArm_L", "Fin_Bone_Hand_L"]) out.push(`${n} ${g.scene.getObjectByName(n)?.getWorldPosition(new Vector3()).toArray().map((x) => x.toFixed(2))}`);
  return out.join("\n");
}
