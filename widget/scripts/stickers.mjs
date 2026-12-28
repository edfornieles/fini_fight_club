/** Makes the WhatsApp stickers and GIFs from the real Finiboos. With `npm run widget:dev` running:
 *    node widget/scripts/stickers.mjs            all of them, into widget/stickers/out/<id>/
 *    node widget/scripts/stickers.mjs 0/5        that fifth of them
 *    node widget/scripts/stickers.mjs hi,nope    just those
 *    node widget/scripts/stickers.mjs moves 0/5  every move at ten moments, to choose from
 *    node widget/scripts/stickers.mjs newyear,newyear.es   events.json too, and in Spanish (.es) or Portuguese (.pt)
 *    node widget/scripts/stickers.mjs newyear.bare   without its words, to put in a picture
 *    node widget/scripts/stickers.mjs events 0/5   that fifth of events.json, in every language it has
 *  Add `plain` at the end for no words and a thinner edge, into out/plain/<id>/. Then `python3 widget/scripts/pack_wechat.py` makes the WeChat pack.
 *  Then `python3 widget/scripts/pack_stickers.py` turns the frames into stickers and GIFs. What each one is: widget/stickers/moments.json. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), moves = process.argv[2] === "moves", events = process.argv[2] === "events", which = process.argv[moves || events ? 3 : 2] ?? "0/1", plain = process.argv.at(-1) === "plain";
const share = (all) => { const [n, of] = which.split("/").map(Number); return which.includes("/") ? all.filter((_, i) => i % of === n) : all.filter((x) => which.split(",").includes(x)); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page:", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("page:", m.text().slice(0, 300)); });
await page.goto(`${process.env.FINI_DEV ?? "http://localhost:5199/"}?sticker=1${plain ? "&plain" : ""}`);
await page.waitForFunction(() => window.__load, null, { timeout: 60000 });
const save = (file, url) => writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));

const read = (f) => JSON.parse(readFileSync(at(`../stickers/${f}.json`), "utf8")), tongues = (all) => all.flatMap((s) => [s.id, ...Object.keys(s.also ?? {}).map((t) => `${s.id}.${t}`), `${s.id}.bare`]);
function asked() {
  if (plain) return share(read("wechat").map((s) => s.id));
  if (events) return share(tongues(read("events")).filter((n) => !n.endsWith(".bare")));
  return share(which.includes("/") ? read("moments").map((s) => s.id) : tongues([...read("moments"), ...read("events"), ...read("bold"), ...read("cast")]));
}
if (moves) {
  mkdirSync(at("../stickers/out/moves/"), { recursive: true });
  for (const c of share(readdirSync(at("../../public/anim/")).filter((f) => /^fin_\w+\.glb$/.test(f)).map((f) => f.slice(0, -4)))) {
    try { save(at(`../stickers/out/moves/${c}.png`), await page.evaluate((c) => window.__survey(1077, c), c)); } catch (e) { console.log(c, String(e).slice(0, 200)); }
  }
} else for (const id of asked()) {
  const began = Date.now(), actor = id.startsWith("c-"), dir = at(`../stickers/out/${plain ? "plain/" : ""}${id}/`), frames = await page.evaluate((id) => window.__load(id), id);
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < frames; i++) for (const kind of actor ? ["bare"] : plain ? (i ? ["sticker"] : ["sticker", "bare"]) : ["sticker", "gif"]) save(`${dir}${kind}-${String(i).padStart(3, "0")}.png`, await page.evaluate(([i, k]) => window.__shoot(i, k), [i, kind]));
  console.log(id, frames, "frames", Math.round((Date.now() - began) / 1000) + "s");
  await page.reload(); // a clean stage for the next one
  await page.waitForFunction(() => window.__load, null, { timeout: 60000 });
}
await browser.close();
