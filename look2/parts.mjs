// Lists the separate pieces of a few models and the paint on each, next to the original artwork.
import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import draco3d from "draco3d";
import sharp from "sharp";
const B = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule() });
const get = async (u) => { for (let t = 0; t < 7; t++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch {} await new Promise((s) => setTimeout(s, 2000 * (t + 1))); } return null; };
fs.mkdirSync("look2/out", { recursive: true });
const all = {};
await Promise.all(JSON.parse(fs.readFileSync("look2/ids.json")).map(async (id) => {
  try {
    const doc = await io.readBinary(new Uint8Array(await get(`${B}characters/${id}.glb`))), root = doc.getRoot(), joints = root.listSkins()[0].listJoints().map((j) => j.getName());
    const parts = [];
    for (const p of root.listMeshes()[0].listPrimitives()) {
      const mat = p.getMaterial(), tex = mat.getBaseColorTexture(), img = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const pos = p.getAttribute("POSITION"), uv = p.getAttribute("TEXCOORD_0"), jo = p.getAttribute("JOINTS_0"), we = p.getAttribute("WEIGHTS_0"), ix = p.getIndices().getArray(), n = pos.getCount();
      const up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), v = [], u = [], j = [], w = [];
      for (let i = 0; i < n; i++) { pos.getElement(i, v); const k = v.map((x) => Math.round(x * 5000)).join(); if (at.has(k)) up[find(i)] = find(at.get(k)); else at.set(k, i); }
      for (let i = 0; i < ix.length; i += 3) { up[find(ix[i])] = find(ix[i + 1]); up[find(ix[i + 2])] = find(ix[i + 1]); }
      const sets = new Map();
      for (let i = 0; i < n; i++) {
        const r = find(i); if (!sets.has(r)) sets.set(r, { mat: mat.getName(), n: 0, lo: [9, 9, 9], hi: [-9, -9, -9], bones: {}, paint: {} });
        const s = sets.get(r); s.n++; pos.getElement(i, v); for (let a = 0; a < 3; a++) { s.lo[a] = Math.min(s.lo[a], v[a]); s.hi[a] = Math.max(s.hi[a], v[a]); }
        jo.getElement(i, j); we.getElement(i, w); const b = joints[j[w.indexOf(Math.max(...w))]]; s.bones[b] = (s.bones[b] ?? 0) + 1;
        uv.getElement(i, u); const { width: W, height: H } = img.info, o = (Math.min(H - 1, Math.max(0, Math.floor(u[1] * H))) * W + Math.min(W - 1, Math.max(0, Math.floor(u[0] * W)))) * 3;
        const c = [0, 1, 2].map((q) => (img.data[o + q] >> 4).toString(16)).join(""); s.paint[c] = (s.paint[c] ?? 0) + 1;
      }
      const top = (o, k) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => `${a}:${b}`).join(" ");
      const list = [...sets.values()].sort((a, b) => b.n - a.n);
      parts.push({ mat: mat.getName(), verts: n, pieces: list.length, list: list.slice(0, 14).map((s) => ({ n: s.n, lo: s.lo.map((x) => +x.toFixed(2)), hi: s.hi.map((x) => +x.toFixed(2)), bones: top(s.bones, 4), paint: top(s.paint, 5) })) });
    }
    all[id] = parts;
    const d = JSON.parse(await get(`https://api-public.finiliar.com/metadata/${id}`));
    for (const g of ["https://permagate.io/", "https://ar-io.dev/", "https://arweave.net/"]) { const r = await fetch(d.image.replace("ar://", g), { signal: AbortSignal.timeout(30000) }).catch(() => null); if (r?.ok) { await sharp(Buffer.from(await r.arrayBuffer())).resize(420).jpeg({ quality: 88 }).toFile(`look2/out/${id}.jpg`); break; } }
  } catch (e) { all[id] = all[id] ?? String(e); console.log(id, e); }
}));
fs.writeFileSync("look2/out/parts.json", JSON.stringify(all));
