// Temporary: films the rip with the page's own clock stepped, so it plays at true speed.
import { chromium } from "playwright"; import fs from "node:fs";
const what = process.argv[2], phone = what.startsWith("phone"), dir = `shots/${what}`, every = +(process.env.EVERY ?? 1); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 764 } });
p.on("pageerror", (e) => { if (!/Could not load/.test(e.message)) console.log("ERR", e.message.slice(0, 160)); });
await p.clock.install(); await p.goto("http://localhost:5199/"); await p.waitForSelector("canvas"); await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 8000));
await p.clock.pauseAt(Date.now() + 60000);
let n = 0; const run = async (s) => { for (let i = 0; i < s * 25; i++) { await p.clock.runFor(40); if (n % every === 0) await p.screenshot({ path: `${dir}/${String(n).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); n++; } };
await run(process.env.EVERY ? 0.4 : 2.4);
// A real press on the pack itself.
if (phone) await p.touchscreen.tap(195, 520); else await p.mouse.click(810, 360);
await run(4);
console.log(what, n, await p.locator(".home-hero").getAttribute("class")); await b.close();
