/** Packs a whole phone into one web page, home screen, widget and app, for trying on a computer: widget/dist/finiboo-phone.html.
 *  Run it after `widget:prepare`. The readings in it are made up, because only the phone can fetch real ones. */
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const web = at("../dist/laptop/"), page = at("../dist/finiboo-phone.html");
process.env.DESK = "1"; // the phone around the app (Desk.tsx)
await build({
  configFile: at("../web/vite.config.ts"), logLevel: "warn",
  build: { outDir: web, assetsInlineLimit: (f) => f.endsWith(".webp") || undefined, rollupOptions: { output: { inlineDynamicImports: true } } },
});

cpSync(at("../samples/"), `${web}worlds/`, { recursive: true }); // the painted cities behind the widget: samples, so never in the app itself

const kinds = { glb: "model/gltf-binary", png: "image/png", svg: "image/svg+xml", webp: "image/webp", woff2: "font/woff2", js: "text/javascript", wasm: "application/wasm", json: "application/json" };
const all = readdirSync(web, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => statSync(web + f).isFile());
const data = [], where = {};
for (const f of all.filter((f) => !/^assets|\.html$|encoder/.test(f))) {
  const b = readFileSync(web + f).toString("base64"), seen = data.indexOf(b);
  where["/" + f] = [seen < 0 ? data.push(b) - 1 : seen, kinds[f.split(".").pop()] ?? "application/octet-stream"];
}
const asset = (end) => readFileSync(web + all.find((f) => f.startsWith("assets/") && f.endsWith(end)), "utf8");
const css = asset(".css").replace(/url\((\/fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${data[where[f][0]]})`)
  .replace(/url\(\/?(assets\/[^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(web + f).toString("base64")})`);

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
})();`;
const safe = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

writeFileSync(page, `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Finiboo phone</title>
<style>${css}</style>
</head>
<body><div id="root"></div>
<script type="application/json" id="files">${JSON.stringify({ data, where })}</script>
<script>${files}</script>
<script type="module">${safe(asset(".js"))}</script>
</body></html>`);
rmSync(web, { recursive: true });
console.log(`${page}: ${(statSync(page).size / 1e6).toFixed(1)} MB`);
