/** Packs the whole app into one web page, drawn at phone size, for trying on a computer: widget/dist/fini-on-your-laptop.html.
 *  Run it after `widget:prepare`. The readings in it are made up, because only the phone can fetch real ones. */
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const web = at("../dist/laptop/"), page = at("../dist/fini-on-your-laptop.html");
await build({
  configFile: at("../web/vite.config.ts"), logLevel: "warn",
  build: { outDir: web, rollupOptions: { output: { inlineDynamicImports: true } } },
});

const kinds = { glb: "model/gltf-binary", png: "image/png", woff2: "font/woff2", js: "text/javascript", wasm: "application/wasm", json: "application/json" };
const all = readdirSync(web, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => statSync(web + f).isFile());
const data = [], where = {};
for (const f of all.filter((f) => !/^assets|^worlds|\.html$|encoder/.test(f))) {
  const b = readFileSync(web + f).toString("base64"), seen = data.indexOf(b);
  where["/" + f] = [seen < 0 ? data.push(b) - 1 : seen, kinds[f.split(".").pop()] ?? "application/octet-stream"];
}
const asset = (end) => readFileSync(web + all.find((f) => f.startsWith("assets/") && f.endsWith(end)), "utf8");
const css = asset(".css").replace(/url\((\/fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${data[where[f][0]]})`);

// The app asks for its files by path. Here they are already in the page, so hand them over.
const files = `(() => {
  const {data,where}=JSON.parse(document.getElementById("files").textContent), made={};
  const file=(u)=>{ const p=Object.keys(where).find((k)=>String(u).endsWith(k)); if(!p) return null;
    return made[p]??=new Blob([Uint8Array.from(atob(data[where[p][0]]),(c)=>c.charCodeAt(0))],{type:where[p][1]}); };
  const get=window.fetch.bind(window);
  window.fetch=(r,o)=>{ const b=file(r.url??r); return b?Promise.resolve(new Response(b)):get(r,o); };
  const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");
  Object.defineProperty(HTMLImageElement.prototype,"src",{...src,set(u){ const b=file(u); src.set.call(this,b?URL.createObjectURL(b):u); }});
  try { localStorage.getItem("fini"); } catch { const kept={}; Object.defineProperty(window,"localStorage",{value:{getItem:(k)=>kept[k]??null,setItem:(k,v)=>{kept[k]=v},removeItem:(k)=>{delete kept[k]}}}); }
  // Always a Pixel 4's screen, drawn smaller when the window is short.
  const fit=()=>document.documentElement.style.setProperty("--fit",Math.min(1,(innerHeight-40)/830)); fit(); addEventListener("resize",fit);
  document.getElementById("again").onclick=()=>{ localStorage.removeItem("fini"); location.reload(); };
})();`;
const safe = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

writeFileSync(page, `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fini Widget on your laptop</title>
<style>${css}</style>
<style>
.beside { display: none; }
@media (min-width: 700px) {
  html, body { background: #3a2b4d; }
  body { display: flex; min-height: 0; align-items: center; justify-content: center; gap: 48px; }
  /* A transform makes the app's fixed layers fill this box, not the window. */
  #root { flex: none; width: 393px; height: 830px; transform: scale(var(--fit)); margin: calc(415px * (var(--fit) - 1)) calc(196px * (var(--fit) - 1)); border-radius: 44px; box-shadow: 0 0 0 10px #1d1428, 0 24px 60px rgba(0, 0, 0, .4); }
  .beside { display: block; width: 260px; color: #fff; }
  .beside h2 { margin: 0 0 8px; font: 600 28px/1.1 Fredoka, sans-serif; }
  .beside button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 22px; background: #d92f76; color: #fff; font: 600 17px Fredoka, sans-serif; cursor: pointer; }
}
</style></head>
<body><div id="root"></div>
<aside class="beside"><h2>Fini Widget</h2><p>Use the mouse as your finger. Drag across the top of the pack to rip it.</p><p>The weather, scores and prices here are made up, and the home screen widget only exists on an Android phone.</p><button id="again">Start again</button></aside>
<script type="application/json" id="files">${JSON.stringify({ data, where })}</script>
<script>${files}</script>
<script type="module">${safe(asset(".js"))}</script>
</body></html>`);
rmSync(web, { recursive: true });
console.log(`${page}: ${(statSync(page).size / 1e6).toFixed(1)} MB`);
