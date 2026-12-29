/** Unpacks models so any program can open them: no Draco, and pictures as PNG or, with nothing see-through in them, JPEG. node plain.mjs <from> <to> */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import draco3d from "draco3dgltf";
import sharp from "sharp";
import { tieToBones } from "./bones.mjs";
import { mkdirSync, readdirSync, statSync } from "node:fs";
const [from, to] = process.argv.slice(2);
mkdirSync(to, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule() });
for (const f of readdirSync(from)) {
  const doc = await io.read(`${from}/${f}`), root = doc.getRoot(), sizes = [];
  const mended = tieToBones(doc);
  for (const t of root.listTextures()) {
    const s = sharp(t.getImage()), m = await s.metadata();
    sizes.push(m.width);
    const solid = m.width > 512 && (!m.hasAlpha || (await s.clone().stats()).channels[3].min > 250);
    t.setImage(new Uint8Array(await (solid ? s.flatten().jpeg({ quality: 88, mozjpeg: true }) : s.png({ compressionLevel: 9 })).toBuffer())).setMimeType(solid ? "image/jpeg" : "image/png").setURI("");
    sizes.push(solid ? "jpg" : "png");
  }
  for (const e of root.listExtensionsUsed()) if (["KHR_draco_mesh_compression", "EXT_texture_webp"].includes(e.extensionName)) e.dispose();
  await io.write(`${to}/${f}`, doc);
  console.log(f, (statSync(`${from}/${f}`).size / 1024) | 0, "->", (statSync(`${to}/${f}`).size / 1024) | 0, "kB", sizes.join(","), mended ? `mended ${mended} points` : "", root.listExtensionsUsed().map((e) => e.extensionName).join());
}
