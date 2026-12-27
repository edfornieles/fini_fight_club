// Remakes public/items/*.webp from src/components/three/itemModels.ts.
// Start the dev server, then: node scripts/item-icons/shoot.mjs http://localhost:5173 (CHROME=path uses that browser)
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const site = process.argv[2] ?? "http://localhost:5173";
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
await page.goto(site + "/privacy");
const pictures = await page.evaluate(async () => (await import("/scripts/item-icons/render.ts")).draw());
fs.mkdirSync("public/items", { recursive: true });
for (const [id, url] of Object.entries(pictures)) fs.writeFileSync(`public/items/${id}.webp`, Buffer.from(url.split(",")[1], "base64"));
console.log(Object.keys(pictures).length, "pictures made");
await browser.close();
