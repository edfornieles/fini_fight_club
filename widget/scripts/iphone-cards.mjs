/** Puts the simulated iPhone's own pictures (store-1-widget.png and so on, from `iphone.sh store`) on the App Store's coloured cards,
 *  in the two sizes Apple asks for: `node widget/scripts/iphone-cards.mjs <folder of pictures> [folder for the cards]`. */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../../", import.meta.url)), [from, out = `${root}widget/store/iphone`] = process.argv.slice(2);
if (!from) { console.error("Say which folder the pictures are in"); process.exit(1); }
const SIZES = { large: [1320, 2868], medium: [1206, 2622] };
// The same words and colours as Android's, in store.mjs.
const CARDS = Object.fromEntries([...readFileSync(`${root}widget/scripts/store.mjs`, "utf8").matchAll(/^ {2}"(\d-\w+)": \["([^"]+)", "(#\w+)"/gm)].map(([, name, words, colour]) => [name, [words, colour]]));
if (Object.keys(CARDS).length !== 7) { console.error("store.mjs has changed: its cards can't be read"); process.exit(1); }
const font = readFileSync(`${root}src/styles/fonts/familjen-grotesk-latin.woff2`).toString("base64");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
for (const [name, [words, colour]] of Object.entries(CARDS)) {
  const file = [`${from}/store-${name}.png`, `${from}/store-${name}.jpg`].find(existsSync);
  if (!file) { console.log("MISSING", name); process.exitCode = 1; continue; }
  const glass = `data:image/${file.endsWith("png") ? "png" : "jpeg"};base64,${readFileSync(file).toString("base64")}`;
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    mkdirSync(`${out}/${size}`, { recursive: true });
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font});font-weight:400 700}*{margin:0;box-sizing:border-box}
body{font-family:F;letter-spacing:-.04em;color:#16121d;background:${colour};text-align:center;overflow:hidden}
h1{height:32vw;padding:0 8vw;display:flex;align-items:center;justify-content:center;font-size:8.6vw;line-height:1;text-wrap:balance}
img{width:80vw;border-radius:12vw;border:1.4vw solid #16121d;background:#16121d;display:block;margin:0 auto}</style><h1>${words}</h1><img src="${glass}">`);
    await page.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
    await page.screenshot({ path: `${out}/${size}/${name}.jpg`, type: "jpeg", quality: 92 });
    await page.close();
  }
  console.log("ok  ", name);
}
await browser.close();
