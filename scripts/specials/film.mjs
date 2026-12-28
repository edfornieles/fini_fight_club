/** Draws the film: node film.mjs <all|crowd|him> <wide|tall> <out folder> [first] [last] [every]
 *  205 pictures, 25 a second, as .webp with see-through parts. Vite has to be on 5199. CHROME is the browser to use. */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [layer, shape, out, first = 0, last = 204, every = 1] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: shape === "tall" ? { width: 800, height: 1240 } : { width: 1600, height: 760 } });
p.on("pageerror", (e) => console.log("page:", String(e).slice(0, 400)));
p.on("response", (r) => r.status() >= 400 && !r.url().endsWith("favicon.ico") && console.log(r.status(), r.url()));
await p.goto(`http://localhost:5199/scripts/specials/index.html?layer=${layer}${shape === "tall" ? "&tall" : ""}`);
await p.waitForFunction(() => window.step, null, { timeout: 120000 });
const draw = (t) => p.evaluate((x) => { window.step(x); return window.drawn(); }, t);
let k = 0;
for (; k < 600 && !(await p.evaluate(() => window.everyone)); k++) { await draw(k / 1e5); await p.waitForTimeout(300); }
if (k === 600) throw new Error("Not everyone arrived");
for (let i = 0; i < 6; i++) { await draw((k + i) / 1e5); await p.waitForTimeout(400); } // faces and moves
const LOOP = await p.evaluate(() => window.loop);
// From the second time round, when everything that fades in at the start has settled.
console.log(layer, shape, await draw(LOOP + first / 25 - 0.5), "triangles");
for (let f = +first; f <= +last; f += +every) {
  const u = await p.evaluate((t) => { window.step(t); return document.querySelector("canvas").toDataURL("image/webp", 0.96); }, LOOP + f / 25);
  writeFileSync(`${out}/${String(f).padStart(4, "0")}.webp`, Buffer.from(u.split(",")[1], "base64"));
}
await b.close();
