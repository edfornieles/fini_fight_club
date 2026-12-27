/** Photographs the real Finiboos for the football terrace, into widget/web/public/crowd.webp. Run it again when a Finiboo is added or
 *  changes: `npm run widget:prepare && npm run widget:dev`, then `node widget/scripts/crowd.mjs [out.webp]`. */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const out = process.argv[2] ?? fileURLToPath(new URL("../web/public/crowd.webp", import.meta.url)), at = process.env.FINI_DEV ?? "http://localhost:5199/";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage();
page.on("pageerror", (e) => console.log("page:", e.message));
page.setDefaultTimeout(600_000);
await page.goto(`${at}?crowd=1`);
await page.waitForFunction(() => window.__crowd);
const bytes = Buffer.from((await page.evaluate(() => window.__crowd)).split(",")[1], "base64");
writeFileSync(out, bytes);
console.log(`${out}: ${Math.round(bytes.length / 1024)} KB`);
await browser.close();
