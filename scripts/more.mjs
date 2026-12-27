// Takes the pictures on the cards: node scripts/cards/shoot.mjs, with `npm run dev -- --port 5199` running.
// Sheets of every pose to choose from: node scripts/cards/shoot.mjs try 0/4 (that quarter of them).
import { chromium } from "playwright";
import fs from "node:fs";
import { POSES } from "./cards/poses.mjs";

const trying = process.argv[2] === "try", [part, parts] = (process.argv[3] ?? "0/1").split("/").map(Number);
const TRY = [["fin_wave", 1], ["fin_neutral_wave", 1.2], ["fin_happy_jumpwave", 1], ["fin_superhappy_jumpwave", 1.2], ["fin_dance", 1.4], ["fin_happy_workout", 1], ["fin_happy_flying", 1], ["fin_happy_idle2", 1]];
const ids = Object.keys(POSES).filter((_, i) => i % parts === part);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
fs.mkdirSync("public/cards", { recursive: true });

/** The picture with the empty space around it cut away, `tall` pixels high. */
async function take(id, clip, at, tall, type) {
  await p.goto(`http://localhost:5199/scripts/cards/bake.html?id=${id}&clip=${clip}`);
  await p.waitForFunction(() => window.step);
  // Loading needs frames; the move starts once its file is in.
  for (let i = 0; i < 40; i++) { await p.evaluate((t) => window.step(t), i / 1000); await p.waitForTimeout(100); if (i > 8 && (await p.evaluate(() => window.drawn())) > 0 && (await p.evaluate(() => document.readyState === "complete" && performance.getEntriesByType("resource").length)) === (globalThis.last ?? -1)) break; globalThis.last = await p.evaluate(() => performance.getEntriesByType("resource").length); }
  return p.evaluate(([at, tall, type]) => {
    for (let t = 0.04; t <= at + 0.5; t += 0.04) window.step(t + 0.04);
    const c = document.querySelector("canvas"), w = c.width, h = c.height, k = document.createElement("canvas");
    k.width = w; k.height = h;
    const g = k.getContext("2d"); g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 <= x0) return null;
    const s = Math.min(1, tall / (y1 - y0 + 1)), o = document.createElement("canvas");
    o.width = Math.round((x1 - x0 + 1) * s); o.height = Math.round((y1 - y0 + 1) * s);
    const q = o.getContext("2d"); q.imageSmoothingQuality = "high";
    q.drawImage(k, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, o.width, o.height);
    return { url: o.toDataURL(type, 0.86), edge: x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1 };
  }, [at, tall, type]);
}

if (process.argv[2] === "more") {
  fs.mkdirSync("look-shots/cards", { recursive: true });
  const all = JSON.parse(fs.readFileSync("scripts/more.json", "utf8")).filter((_, i) => i % parts === part);
  for (const { id, pose } of all) {
    const got = await take(id, ...pose, 440, "image/webp").catch(() => null);
    if (got) fs.writeFileSync(`look-shots/cards/${id}.webp`, Buffer.from(got.url.split(",")[1], "base64"));
    console.log(id, got ? (got.edge ? "edge" : "ok") : "nothing");
  }
  await b.close(); process.exit(0);
}
const rows = [];
for (const id of ids) {
  if (!trying) {
    const got = await take(id, ...POSES[id], 760, "image/webp");
    if (!got) { console.log("nothing drawn for", id); process.exitCode = 1; continue; }
    fs.writeFileSync(`public/cards/${id}.webp`, Buffer.from(got.url.split(",")[1], "base64"));
    console.log(id, got.edge ? "touches the edge" : "ok");
  } else rows.push([id, await Promise.resolve().then(async () => { const all = []; for (const [clip, at] of TRY) all.push((await take(id, clip, at, 260, "image/png"))?.url ?? ""); return all; })]);
}
if (trying) {
  await p.setViewportSize({ width: 1700, height: 270 * rows.length });
  await p.setContent(`<style>body{margin:0;font:700 20px sans-serif;background:#cfc8e6}div{height:270px;display:grid;grid-template-columns:80px repeat(8,1fr);place-items:center}img{height:250px;max-width:195px;object-fit:contain}</style>` + rows.map(([id, all]) => `<div><b>${id}</b>${all.map((u) => `<img src="${u}">`).join("")}</div>`).join(""));
  await p.waitForTimeout(500);
  fs.mkdirSync("look-shots", { recursive: true });
  await p.screenshot({ path: `look-shots/poses-${part}.jpg`, type: "jpeg", quality: 82 });
}
await b.close();
