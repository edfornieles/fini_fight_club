/** Draws shots: node film.mjs <out folder> <shots, such as 0,3,5 or all> [every picture, every 12th, or "still"]
 *  1080 by 1920, 25 a second, as .jpg named shot-frame. Vite has to be on 5199. CHROME is the browser to use.
 *  STAND_IN=1 puts Marxboo in every part, for checking a scene where the model store can't be reached. Never show those to anyone. */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";

const [out, which = "all", every = 1] = process.argv.slice(2), size = Number(process.env.SIZE ?? 1);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1080 * size, height: 1920 * size } });
p.on("pageerror", (e) => console.log("page:", String(e).slice(0, 600)));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
if (process.env.STAND_IN) {
  await p.route("**/fini-assets/characters/*", (r) => r.fulfill({ body: readFileSync("public/characters/11818.glb"), contentType: "model/gltf-binary" }));
  await p.route("**/fini-assets/animations/*", (r) => r.fulfill({ body: readFileSync("public/anim/fin_dance.glb"), contentType: "model/gltf-binary" }));
}
await p.goto("http://localhost:5199/scripts/drama/favourite/index.html");
await p.waitForFunction(() => window.step, null, { timeout: 180000 });
let k = 0;
for (; k < 600 && !(await p.evaluate(() => window.everyone)); k++) { await p.evaluate(() => window.step(0, 0)); await p.waitForTimeout(300); }
if (k === 600) throw new Error("Not everyone arrived");
const shots = await p.evaluate(() => window.shots), list = which === "all" ? shots.map((_, i) => i) : which.split(",").map(Number), samples = Number(process.env.LENS ?? 20);
for (const s of list) {
  // `still`: only the picture for the storyboard.
  const n = Math.round(shots[s][1] * 25), t0 = Date.now(), frames = every === "still" ? [Math.round(shots[s][2] * 25)] : Array.from({ length: Math.ceil(n / +every) }, (_, i) => i * +every);
  for (const f of frames) {
    const u = await p.evaluate(([s, t, k]) => { window.step(s, t, k); return document.querySelector("canvas").toDataURL("image/jpeg", 0.95); }, [s, f / 25, samples]);
    writeFileSync(`${out}/${String(s).padStart(2, "0")}-${String(f).padStart(4, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64"));
  }
  console.log(shots[s][0], frames.length, "pictures", ((Date.now() - t0) / frames.length / 1000).toFixed(2), "s each");
}
await b.close();
