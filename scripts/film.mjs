// Temporary: films the first screen with the page's own clock stepped, so it plays at true speed.
import { chromium } from "playwright"; import fs from "node:fs";
const what = process.argv[2], phone = what.startsWith("phone"), max = +(process.env.N ?? 999), dir = `shots/${what}`; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 764 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await p.clock.install(); await p.goto("http://localhost:5199/"); await p.waitForSelector("canvas"); await p.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 9000));
await p.clock.pauseAt(Date.now() + 60000);
let n = 0; const shoot = async () => { await p.screenshot({ path: `${dir}/${String(n++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); };
const run = async (s) => { for (let i = 0; i < s * 25 && n < max; i++) { await p.clock.runFor(40); await shoot(); } };
const press = (words) => p.evaluate((w) => [...document.querySelectorAll("button")].find((x) => x.textContent.startsWith(w))?.click(), words);
await run(what.endsWith("first") ? 7 : 1);
if (what.endsWith("turn")) {
  await press("Rip"); await run(2.6);
  await p.clock.resume(); await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 6000)); await p.clock.pauseAt(Date.now() + 240000); await run(0.4);
  for (let i = 0; i < 5; i++) { await press("Turn"); await run(1.7); }
  await run(2.2);
}
console.log(what, n, await p.locator(".home-hero h1").textContent()); await b.close();
