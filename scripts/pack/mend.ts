/** Gives the few models with broken paint the same new colours as on the site (src/lib/mendPaint.ts), saved into the file itself.
 *  Give it a model that plain.mjs has unpacked: npx vite-node scripts/pack/mend.ts <from.glb> <to.glb> [<to.glb>...]
 *  Needs @gltf-transform/core and @gltf-transform/extensions, like plain.mjs. */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { copyFileSync } from "node:fs";
import { basename } from "node:path";
import type { BufferAttribute, InterleavedBufferAttribute, Mesh, MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { isMended, mendPaint } from "../../src/lib/mendPaint";

const [from, first, ...more] = process.argv.slice(2), id = Number(basename(from, ".glb"));
if (!isMended(id)) throw new Error(`${id} has no new paint in mendPaint.ts.`);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(from);

// three.js can't open pictures outside a browser, and the new paint only needs the shape.
const bare = await io.read(from);
bare.getRoot().listTextures().forEach((t) => t.dispose());
const bytes = await io.writeBinary(bare);
const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "");
mendPaint(scene, id);

const listed = (a: BufferAttribute | InterleavedBufferAttribute) => Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)]).flat();
const painted: { material: string; at: number[]; color: Float32Array }[] = [];
scene.traverse((o) => {
  const { geometry, material } = o as Mesh, color = geometry?.getAttribute("color");
  if (color && (material as MeshStandardMaterial).vertexColors) painted.push({ material: (material as MeshStandardMaterial).name, at: listed(geometry.getAttribute("position")), color: color.array as Float32Array });
});
let done = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) {
  const where = part.getAttribute("POSITION")!, at = Array.from({ length: where.getCount() }, (_, i) => where.getElement(i, [])).flat(), material = part.getMaterial();
  const mine = painted.find((p) => p.material === material?.getName() && p.at.length === at.length && at.every((v, i) => Math.abs(v - p.at[i]) < 1e-5));
  if (!mine || !material) continue;
  part.setAttribute("COLOR_0", doc.createAccessor().setType("VEC3").setArray(mine.color).setBuffer(doc.getRoot().listBuffers()[0]));
  material.setBaseColorTexture(null).setBaseColorFactor([1, 1, 1, material.getBaseColorFactor()[3]]);
  done++;
}
if (!done || done !== painted.length) throw new Error(`${id}: painted ${done} of ${painted.length} parts.`);
for (const t of doc.getRoot().listTextures()) if (t.listParents().every((p) => p === doc.getRoot())) t.dispose();
await io.write(first, doc);
for (const to of more) copyFileSync(first, to);
console.log(id, "mended,", done, "parts");
