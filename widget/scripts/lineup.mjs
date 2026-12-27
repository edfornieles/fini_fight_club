/** Draws every Fini once, so an odd one stands out: `node widget/scripts/lineup.mjs lineup.jpg`, with `npm run widget:dev` running. */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 393, height: 830 } });
await page.addInitScript(() => localStorage.setItem("fini", JSON.stringify({ adult: true, finis: [1077], favourite: 1077, links: { 1077: { source: "daylight", config: {} } } })));
await page.goto(process.env.FINI_DEV ?? "http://localhost:5199/");
await page.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 120000 });
const url = await page.evaluate(async () => {
  const { portrait } = await import("/src/portrait.ts"), { byId } = await import("/src/game.ts");
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 6 * 220;
  c.height = 5 * 240;
  g.fillStyle = "#b9d8b0";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#16121d";
  g.font = "16px sans-serif";
  let i = 0;
  for (const [id, f] of byId) {
    const x = (i % 6) * 220, y = Math.floor(i++ / 6) * 240, img = new Image();
    img.src = await portrait(id);
    await img.decode();
    g.drawImage(img, x, y);
    g.fillText(`${f.name} ${id}`, x + 60, y + 234);
  }
  return c.toDataURL("image/jpeg", 0.85);
});
writeFileSync(process.argv[2] ?? "lineup.jpg", Buffer.from(url.split(",")[1], "base64"));
await browser.close();
