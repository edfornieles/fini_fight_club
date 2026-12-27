// Counts which characters have a model and what each one is. Copies no model files.
import fs from "node:fs";
const B = "https://pub-af40a5ba16d9438ab2141f56ff0bbcfe.r2.dev/raw/temp_fini_upload/";
const M = "https://api-public.finiliar.com/metadata/";
const unknown = new Set(JSON.parse(fs.readFileSync("public/data/clanTokens.json")).unknown.map(Number));
const get = async (url, opt) => { let last = "err"; for (let t = 0; t < 6; t++) { try { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) }); if (r.ok || r.status === 404) return r; last = r.status; } catch (e) { last = String(e.name); } await new Promise((s) => setTimeout(s, 800 * 2 ** t)); } return { ok: false, status: last }; };
const out = []; let at = 0;
await Promise.all(Array.from({ length: 24 }, async () => {
  while (at < 10000) {
    const id = at++, h = await get(`${B}characters/${id}.glb`, { method: "HEAD" });
    const row = { id, s: h.status, kb: h.ok ? Math.round(+h.headers.get("content-length") / 1024) : 0 };
    const i = await get(`${B}characters_info/${id}.json`);
    if (i.ok) { try { row.i = await i.json(); } catch { row.i = "bad"; } } else row.i = i.status;
    if (unknown.has(id)) { const m = await get(M + id); if (m.ok) { const d = await m.json(); row.name = d.name; row.a = Object.fromEntries((d.attributes ?? []).map((x) => [x.trait_type, x.value])); } else row.a = m.status; }
    out.push(row);
    if (out.length % 1000 === 0) console.log(out.length, out.filter((r) => r.s === 200).length);
  }
}));
out.sort((a, b) => a.id - b.id);
fs.mkdirSync("look/out", { recursive: true });
fs.writeFileSync("look/out/probe.json", out.map((r) => JSON.stringify(r)).join("\n"));
