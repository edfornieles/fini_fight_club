/** Makes the WhatsApp stickers and GIFs from the real Finiboos. With `npm run widget:dev` running:
 *    node widget/scripts/stickers.mjs            all of them, into widget/stickers/out/<id>/
 *    node widget/scripts/stickers.mjs 0/5        that fifth of them
 *    node widget/scripts/stickers.mjs hi,nope    just those
 *    node widget/scripts/stickers.mjs moves 0/5  every move at ten moments, to choose from
 *  Add `more` at the end for the ones in more.json, which are for GIPHY and not in the app's pack.
 *  Then `python3 widget/scripts/pack_stickers.py` turns the frames into stickers and GIFs. What each one is: widget/stickers/moments.json. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), moves = process.argv[2] === "moves", which = process.argv[moves ? 3 : 2] ?? "0/1", list = process.argv.at(-1) === "more" ? "more" : "moments";
const share = (all) => { const [n, of] = which.split("/").map(Number); return which.includes("/") ? all.filter((_, i) => i % of === n) : all.filter((x) => which.split(",").includes(x)); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("page:", m.text().slice(0, 300)); });
await page.goto(`${process.env.FINI_DEV ?? "http://localhost:5199/"}?sticker=1`);
await page.waitForFunction(() => window.__load, null, { timeout: 60000 });
const save = (file, url) => writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));

if (moves) {
  mkdirSync(at("../stickers/out/moves/"), { recursive: true });
  for (const c of share(readdirSync(at("../../public/anim/")).filter((f) => /^fin_\w+\.glb$/.test(f)).map((f) => f.slice(0, -4)))) {
    try { save(at(`../stickers/out/moves/${c}.png`), await page.evaluate((c) => window.__survey(1077, c), c)); } catch (e) { console.log(c, String(e).slice(0, 200)); }
  }
} else for (const id of share(JSON.parse(readFileSync(at(`../stickers/${list}.json`), "utf8")).map((s) => s.id))) {
  const began = Date.now(), dir = at(`../stickers/out/${id}/`), frames = await page.evaluate((id) => window.__load(id), id);
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < frames; i++) for (const kind of ["sticker", "gif"]) save(`${dir}${kind}-${String(i).padStart(3, "0")}.png`, await page.evaluate(([i, k]) => window.__shoot(i, k), [i, kind]));
  console.log(id, frames, "frames", Math.round((Date.now() - began) / 1000) + "s");
  await page.reload(); // a clean stage for the next one
  await page.waitForFunction(() => window.__load, null, { timeout: 60000 });
}
await browser.close();
