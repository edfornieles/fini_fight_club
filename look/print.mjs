import { chromium } from "playwright";
import fs from "node:fs";
import { POSES } from "../scripts/cards/poses.mjs";
const [part, parts] = process.argv[2].split("/").map(Number);
const jobs = Object.entries(POSES).filter(([id]) => id !== "121").map(([id, [clip, at]]) => [id, clip, at, 0.2, "a"]);
for (const id of [1024, 1034, 1207, 112, 1095, 10, 1039, 1052, 1214, 2078, 1029, 1003, 1179, 1045, 1083, 1004]) {
  jobs.push([id, "fin_happy_flying", 1, -0.35, "fly"], [id, "fin_dance", 0.9, -0.2, "dance"], [id, "fin_happy_idle2", 1, 0, "stand"]);
}
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1000, height: 1200 } });
p.on("pageerror", (e) => console.log("page", String(e).slice(0, 200)));
fs.mkdirSync("out", { recursive: true });
for (const [id, clip, at, turn, tag] of jobs.filter((_, i) => i % parts === part)) try {
  await p.goto(`http://localhost:5199/look/print.html?id=${id}&clip=${clip}&turn=${turn}`);
  await p.waitForFunction(() => window.step);
  let last = -1;
  for (let i = 0; i < 60; i++) { await p.evaluate((t) => window.step(t), i / 1000); await p.waitForTimeout(100); const n = await p.evaluate(() => performance.getEntriesByType("resource").length); if (i > 12 && n === last && (await p.evaluate(() => window.drawn())) > 0) break; last = n; }
  const url = await p.evaluate(async (at) => {
    let t = 0.04; for (; t <= at + 0.5; t += 0.04) window.step(t);
    window.big(3.2); await new Promise((r) => setTimeout(r, 60)); window.step(t);
    return [document.querySelector("canvas").width, document.querySelector("canvas").toDataURL("image/png")];
  }, at);
  fs.writeFileSync(`out/${id}-${tag}.png`, Buffer.from(url[1].split(",")[1], "base64")); console.log(id, tag, url[0]);
} catch (e) { console.log("FAILED", id, tag, String(e).slice(0, 200)); }
await b.close();
