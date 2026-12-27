import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1566, height: 760 } });
p.on("pageerror", (e) => console.log("ERR", e.message));
p.on("console", (m) => { if (m.type() === "error") console.log("CON", m.text().slice(0, 300)); });
await p.goto("http://localhost:5173/.github/tmp/cards.html");
await p.waitForTimeout(60000);
await p.screenshot({ path: "widget/shots/cards.jpg", type: "jpeg", quality: 85, timeout: 120000 });
await b.close();
