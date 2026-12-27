// Says how each model's parts are painted, and fetches a small copy of the original artwork to compare with.
import fs from "node:fs";
import { chromium } from "playwright";
const B = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/";
const clans = JSON.parse(fs.readFileSync("public/data/clanTokens.json"));
const ids = [...clans.choccies.slice(0, 26), ...clans.flowsies.slice(0, 6), ...clans.sweeties.slice(0, 2), "699", "1207"];
fs.mkdirSync("look/out", { recursive: true });
const all = {}, thumbs = [];
const retry = async (u) => { for (let t = 0; t < 5; t++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch {} await new Promise((s) => setTimeout(s, 1500 * (t + 1))); } return null; };
for (const id of ids) {
  const b = await retry(`${B}characters/${id}.glb`); if (!b) { all[id] = "no file"; continue; }
  const n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  all[id] = { gen: j.asset, ext: j.extensionsUsed, meshes: j.meshes.map((m) => ({ name: m.name, p: m.primitives.map((p) => ({ mat: p.material, at: Object.fromEntries(Object.entries(p.attributes).map(([k, a]) => [k, [j.accessors[a].componentType, j.accessors[a].count, k.startsWith("TEX") ? [j.accessors[a].min, j.accessors[a].max] : 0]])), x: Object.keys(p.extensions ?? {}) })) })), materials: j.materials, textures: j.textures, images: j.images?.map((i) => ({ ...i, size: j.bufferViews[i.bufferView]?.byteLength })), samplers: j.samplers };
  if (["1020", "1830", "62", "96"].includes(id)) (j.images ?? []).forEach((im, k) => { const v = j.bufferViews[im.bufferView], s = v.byteOffset ?? 0; thumbs.push([`${id} image ${k} ${im.name ?? ""}`, `data:${im.mimeType};base64,${bin.subarray(s, s + v.byteLength).toString("base64")}`]); });
}
fs.writeFileSync("look/out/inspect.json", JSON.stringify(all));
for (const id of ["1020", "1830", "62", "96", "1409", "1573"]) {
  try {
    const d = JSON.parse(await retry(`https://api-public.finiliar.com/metadata/${id}`)); console.log(id, d.image, d.animation_url);
    for (const g of ["https://permagate.io/", "https://ar-io.dev/", "https://arweave.net/"]) { const r = await fetch(d.image.replace("ar://", g), { signal: AbortSignal.timeout(40000) }).catch(() => null); console.log(g, r?.status, r?.headers.get("content-type")); if (r?.ok) { thumbs.push([`${id} original`, `data:${r.headers.get("content-type")};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`]); break; } }
  } catch (e) { console.log(id, String(e)); }
}
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } });
await p.setContent(`<style>body{margin:8px;background:#8a8;font:14px sans-serif}div{display:inline-block;width:230px;margin:4px;vertical-align:top}img{width:230px;display:block}</style>` + thumbs.map(([n, u]) => `<div><img src="${u}">${n}</div>`).join(""));
await p.waitForTimeout(3000); await p.screenshot({ path: "look/out/inspect.jpg", type: "jpeg", quality: 85, fullPage: true }); await b.close();
