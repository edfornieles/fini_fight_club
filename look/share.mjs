// Temporary: node look/share.mjs <shot> <id> <width>
import { chromium } from "playwright"; import fs from "node:fs";
const [shot, id, w] = process.argv.slice(2), out = process.env.OUT; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: Number(w), height: 630 }, deviceScaleFactor: Number(w) > 1000 ? 1.5 : 1.75 });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300)));
await p.goto(`http://localhost:5199/look/share.html?shot=${shot}&id=${id}`); await p.waitForTimeout(30000);
await p.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 1000));
for (let i = 0; i < 16; i++) {
  for (let k = 0; k < 16; k++) { await p.clock.runFor(33).catch((e) => k || console.log(e.message.slice(0, 120))); await p.waitForTimeout(60); }
  await p.screenshot({ path: `${out}/${shot}-${id}-${String(i).padStart(2, "0")}.jpg`, type: "jpeg", quality: 93, timeout: 120000 });
}
await b.close();
