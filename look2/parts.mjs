// Which way round do the paint coordinates of the damaged models fit their paint?
import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import draco3d from "draco3d";
import sharp from "sharp";
const B = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule() });
const get = async (u) => { for (let t = 0; t < 7; t++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch {} await new Promise((s) => setTimeout(s, 2000 * (t + 1))); } return null; };
fs.mkdirSync("look2/out", { recursive: true });
const WAYS = { asis: (u, v) => [u, v], v: (u, v) => [u, 1 - v], u: (u, v) => [1 - u, v], uv: (u, v) => [1 - u, 1 - v], t: (u, v) => [v, u], t1: (u, v) => [v, 1 - u], t2: (u, v) => [1 - v, u], t3: (u, v) => [1 - v, 1 - u] };
const ids = JSON.parse(fs.readFileSync("look2/ids.json")), show = new Set(ids.slice(0, 6)), out = {};
const one = async (id) => {
  try {
    const doc = await io.readBinary(new Uint8Array(await get(`${B}characters/${id}.glb`))), root = doc.getRoot();
    const said = []; out[id] = said;
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), info = mat.getBaseColorTextureInfo(), tex = mat.getBaseColorTexture();
      if (!tex || mat.getName() === "faceMesh") continue;
      const img = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: W, height: H } = img.info;
      const ix = p.getIndices().getArray(), pos = p.getAttribute("POSITION");
      const row = { mat: mat.getName(), attrs: p.listSemantics(), use: info.getTexCoord(), wrap: [info.getWrapS(), info.getWrapT()], ext: info.listExtensions().map((e) => [e.extensionName, e.getOffset?.(), e.getScale?.()]), textures: root.listTextures().map((t) => [t.getName(), t.getSize(), root.listTextures().indexOf(t) === root.listTextures().indexOf(tex)]), fit: {} };
      for (const name of p.listSemantics().filter((s) => s.startsWith("TEXCOORD"))) {
        const at = p.getAttribute(name), n = at.getCount(), a = [], lo = [9, 9], hi = [-9, -9];
        for (let i = 0; i < n; i++) { at.getElement(i, a); lo[0] = Math.min(lo[0], a[0]); lo[1] = Math.min(lo[1], a[1]); hi[0] = Math.max(hi[0], a[0]); hi[1] = Math.max(hi[1], a[1]); }
        row.fit[name] = { lo, hi };
        for (const [way, f] of Object.entries(WAYS)) {
          let black = 0, area = 0, rough = 0; const q = [[], [], []], P = [[], [], []];
          for (let i = 0; i < ix.length; i += 3) {
            for (let k = 0; k < 3; k++) { at.getElement(ix[i + k], q[k]); pos.getElement(ix[i + k], P[k]); }
            const s = [0, 1, 2].map((c) => P[1][c] - P[0][c]), t = [0, 1, 2].map((c) => P[2][c] - P[0][c]);
            const A = Math.hypot(s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]);
            const px = (w) => { let [u, v] = f(q[0][0] * w[0] + q[1][0] * w[1] + q[2][0] * w[2], q[0][1] * w[0] + q[1][1] * w[1] + q[2][1] * w[2]); u -= Math.floor(u); v -= Math.floor(v); const o = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 3; return [img.data[o], img.data[o + 1], img.data[o + 2]]; };
            const c = px([1 / 3, 1 / 3, 1 / 3]), d = px([0.8, 0.1, 0.1]);
            area += A; if (c[0] + c[1] + c[2] < 24) black += A; rough += A * (Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]));
          }
          row.fit[name][way] = [+(black / area).toFixed(3), +(rough / area).toFixed(1)];
        }
        if (show.has(id)) {
          const S = 900, lines = []; const q = [[], [], []];
          for (let i = 0; i < ix.length; i += 3) { for (let k = 0; k < 3; k++) at.getElement(ix[i + k], q[k]); lines.push("M" + q.map((x) => `${(x[0] * S).toFixed(1)} ${(x[1] * S).toFixed(1)}`).join("L") + "Z"); }
          const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><path d="${lines.join("")}" fill="none" stroke="#0f0" stroke-width=".5"/></svg>`);
          const flat = await sharp(Buffer.from(tex.getImage())).removeAlpha().resize(S, S).png().toBuffer();
          const both = await sharp(flat).composite([{ input: svg }]).png().toBuffer();
          await sharp({ create: { width: S * 2, height: S, channels: 3, background: "#000" } }).composite([{ input: flat, left: 0, top: 0 }, { input: both, left: S, top: 0 }]).jpeg({ quality: 80 }).toFile(`look2/out/fit-${id}-${mat.getName()}-${name}.jpg`);
        }
      }
      said.push(row);
    }
  } catch (e) { out[id] = String(e); console.log(id, e); }
};
const line = [...ids]; await Promise.all(Array.from({ length: 5 }, async () => { while (line.length) await one(line.shift()); }));
fs.writeFileSync("look2/out/fit.json", JSON.stringify(out));
