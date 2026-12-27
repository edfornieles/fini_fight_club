/** Paints the widget's backgrounds: every place at every time of day, with nobody in it.
 *  Run `npm run widget:dev` first, then `node widget/scripts/worlds.mjs`. Only needed after changing Place.tsx. */
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const out = fileURLToPath(new URL("../web/public/worlds/", import.meta.url)), at = process.env.FINI_DEV ?? "http://localhost:5199/";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const jobs = ["meadow", "pitch", "garden", "den", "party"].flatMap((place) => ["day", "dusk", "night"].map((phase) => [place, phase]));
await Promise.all([0, 1, 2].map(async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  for (let job; (job = jobs.shift());) {
    await page.goto(`${at}?place=${job[0]}&phase=${job[1]}`);
    await page.waitForSelector("canvas");
    await page.waitForTimeout(3500);
    const url = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/webp", 0.82));
    const file = `${out}${job.join("-")}.webp`;
    writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    console.log(file.split("/").pop(), Math.round(statSync(file).size / 1024) + " KB");
  }
}));
await browser.close();
