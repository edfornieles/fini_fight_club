/** Saves every thing in list.tsx as a GLB: `node scripts/pack/things/make.mjs <folder> [id ...]`. Needs Playwright's Chromium. */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createServer } from "vite";
const { chromium } = createRequire(import.meta.url.startsWith("file:///home") ? "/opt/" : import.meta.url)("playwright");
const [out, ...some] = process.argv.slice(2);
const server = await createServer({ configFile: new URL("vite.config.ts", import.meta.url).pathname, server: { port: 5199 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), page = await browser.newPage(), said = [];
page.on("pageerror", (e) => said.push(e.message));
await page.route("**/blank", (r) => r.fulfill({ contentType: "text/html", body: "<body>" }));
await page.goto("http://localhost:5199/blank");
await page.evaluate(async () => { const r = await import("/@react-refresh"); r.injectIntoGlobalHook(window); window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => (t) => t; window.__vite_plugin_react_preamble_installed__ = true; });
const ids = await page.evaluate(async () => { window.bake = await import("/scripts/pack/things/bake.tsx"); return window.bake.ids; });
mkdirSync(join(out, "things"), { recursive: true });
const cards = [];
for (const id of some.length ? some : ids) {
  try {
    const { glb, picture, odd, ...card } = await page.evaluate((id) => window.bake.make(id), id), file = Buffer.from(glb, "base64");
    writeFileSync(join(out, "things", `${id}.glb`), file);
    writeFileSync(join(out, "things", `${id}.webp`), Buffer.from(picture, "base64"));
    cards.push({ ...card, by: "Ed Fornieles Studios", model: `things/${id}.glb`, picture: `things/${id}.webp` });
    console.log(id.padEnd(20), `${(file.length / 1024).toFixed(0)} KB`.padStart(8), `${card.triangles} triangles`.padStart(18), card.size.join(" x "), card.parts.join(" "), [...new Set(odd)].join());
  } catch (e) { console.log(id.padEnd(20), "FAILED", e.message.split("\n").slice(0, 3).join(" | ")); }
}
if (!some.length) writeFileSync(join(out, "things.json"), `[\n${cards.map((c) => JSON.stringify(c)).join(",\n")}\n]\n`);
if (said.length) console.log("The page said:", [...new Set(said)].slice(0, 8));
await browser.close(); await server.close();
