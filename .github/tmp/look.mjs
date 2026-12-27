// look.mjs <query> <out.jpg> <width>
import { chromium } from "playwright";
const [q, out, width = 1200] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: +width, height: 1000 } });
p.on("pageerror", (e) => console.log("page:", e.message));
p.on("console", (m) => { if (m.type() === "error") console.log("page:", m.text().slice(0, 400)); });
await p.goto(`http://localhost:5199/?look=${q}`);
await p.waitForSelector("body[data-done]", { state: "attached", timeout: 240000 });
const h = await p.evaluate(() => { const g = document.body.firstElementChild, l = g.lastElementChild.getBoundingClientRect(); return Math.ceil(l.bottom); });
await p.setViewportSize({ width: +width, height: h });
await p.screenshot({ path: out, type: "jpeg", quality: 84 });
await b.close();
