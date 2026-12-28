/** Makes the sound of the episode, in the browser, with the site's own voices (src/lib/finiBabble.ts): node sound.mjs <out.wav>. Vite has to be on 5199. */
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log(String(e)));
await p.goto("http://localhost:5199/scripts/drama/sound.html");
await p.waitForFunction(() => window.wav, null, { timeout: 60000 });
writeFileSync(process.argv[2], Buffer.from(await p.evaluate(() => window.wav()), "base64"));
writeFileSync(process.argv[2].replace(/\.wav$/, ".json"), JSON.stringify(await p.evaluate(() => window.script), null, 1));
await b.close();
