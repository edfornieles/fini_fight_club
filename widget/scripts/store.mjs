/** Makes the pictures for the Google Play page, into widget/store: seven phone pictures, the banner and the icon.
 *  Needs the real Finiboos: `npm run widget:prepare`, `STORE=1 npm run widget:dev`, then `node widget/scripts/store.mjs [names]`. */
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const at = process.env.FINI_DEV ?? "http://localhost:5199/", root = fileURLToPath(new URL("../../", import.meta.url)), out = `${root}widget/store/`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const font = `data:font/woff2;base64,${readFileSync(`${root}src/styles/fonts/familjen-grotesk-latin.woff2`).toString("base64")}`;
const css = `@font-face{font-family:F;src:url(${font});font-weight:400 700}*{margin:0;box-sizing:border-box}body{font-family:F;letter-spacing:-.04em;color:#16121d;overflow:hidden}`;

/** Teams nobody could mistake for real ones, and nothing that says "test". */
const TEAMS = { "Example FC": "Acorn Rovers", "Test United": "Puddle United", "Sample Town": "Pebble Town", "Sample City": "Teacup City", "Sample Rovers": "Mitten Rovers", "Sat 2 Jan": "Sat 20 Feb" };
const OURS = [1077, 1068, 1046, 1095, 1003, 1207, 1, 1034, 1179, 2078, 1563, 10, 1083, 1030, 1251];
/** With an account there are more than a thousand to find. */
const MORE = [2347, 6484, 9178, 245, 9976, 827, 2519, 620, 443, 238, 2483, 3420, 1725, 9433, 8467, 5945, 1740, 9640, 488, 7843, 2485, 9077, 513, 6655, 1189, 731];
const SHIFT = new Date(2027, 1, 17, 12).getTime() - Date.now();
async function phone(state) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2.4 });
  page.setDefaultTimeout(240_000);
  page.on("pageerror", (e) => console.log("page:", e.message.slice(0, 200)));
  await page.route(/\/pretend\.ts/, async (r) => {
    const res = await r.fetch();
    let body = await res.text();
    for (const [a, b] of Object.entries(TEAMS)) body = body.replaceAll(a, b);
    await r.fulfill({ response: res, body });
  });
  // the middle of February: no fairy lights up, and no blossom yet
  await page.addInitScript((ms) => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ms); } static now() { return D.now() + ms; } }; }, SHIFT);
  await page.addInitScript((s) => { if (!localStorage.getItem("fini")) localStorage.setItem("fini", s); }, JSON.stringify(state));
  await page.goto(`${at}?desk`);
  await page.waitForSelector(state.favourite ? ".widget" : ".inside canvas");
  await page.waitForTimeout(4000);
  return page;
}
const minute = Math.floor((Date.now() + SHIFT) / 60_000), day = Math.floor(minute / 1440);
/** Picking a kind of day shows the first one that isn't the favourite, because that one is never out on an adventure. */
const home = (who, source = "weather", config = { value: "53.79648,-1.54785", label: "Leeds" }) => ({
  adult: true, finis: [who, ...OURS.filter((id) => id !== who)], favourite: OURS.at(who === OURS.at(-1) ? -2 : -1), met: minute - 3 * 1440, unwrapped: day, woke: day, finds: [], out: [],
  links: Object.fromEntries(OURS.map((id) => [id, { source, config }])),
});
const pick = (page, group, name) => page.locator(`[aria-label="${group}"] button`).getByText(name, { exact: true }).click();
/** The widget, once its pictures of the Finiboo have been taken. */
async function widget(page) {
  if (!(await page.locator(".homescreen").count())) await page.click(".homebar");
  await page.waitForSelector(".pat img[data-pose]");
  await page.waitForTimeout(6000);
}

const SHOTS = {
  "1-widget": ["Your Finiboo lives on your Home Screen", "#8fc6ff", async () => { const p = await phone(home(1077)); await pick(p, "Weather", "Rain"); await pick(p, "Time of day", "Midday"); await widget(p); return p; }],
  "2-weather": ["Your weather is their weather", "#ffd95f", async () => { const p = await phone(home(1207)); await pick(p, "Weather", "Snow"); await pick(p, "Time of day", "Midday"); await p.waitForTimeout(14_000); return p; }],
  "3-team": ["When your team wins, so do they", "#9fdc8b", async () => { const p = await phone(home(1068, "football")); await pick(p, "Kind of day", "Win"); await pick(p, "Time of day", "Midday"); await widget(p); return p; }],
  "4-pack": ["Rip open a pack to meet yours", "#ff9ec0", async () => { const p = await phone({ ...home(1077), finis: [], favourite: 0, links: {} }); await p.waitForTimeout(4000); return p; }],
  // on the widget, because in the app they wake up when you look in
  "5-night": ["At night they curl up and sleep", "#a99bf0", async () => { const p = await phone(home(1095)); await pick(p, "Weather", "Clear"); await pick(p, "Time of day", "Asleep"); await widget(p); await p.waitForSelector('.pat img[data-pose="asleep"]'); return p; }],
  "6-play": ["Play ball together", "#ffb48a", async () => { const p = await phone(home(1077)); await pick(p, "Weather", "Clear"); await pick(p, "Time of day", "Golden hour"); await p.waitForTimeout(8000); await p.click('[aria-label="Play"]'); await p.waitForTimeout(5000); return p; }],
  "7-collection": ["Every one is somebody", "#8fdcd0", async () => { const p = await phone({ ...home(1077), finis: [...OURS, ...MORE], account: { id: "picture", email: "" } }); await pick(p, "Weather", "Clear"); await p.waitForTimeout(3000); await p.click(".inside .who"); await p.waitForTimeout(4000); await p.getByText("Only mine").click(); await p.waitForTimeout(12_000); return p; }],
};
const only = process.argv.slice(2), wanted = (n) => !only.length || only.includes(n);

for (const [name, [words, colour, make]] of Object.entries(SHOTS)) {
  if (!wanted(name)) continue;
  const page = await make().catch((e) => console.log(`FAIL ${name}`, e.message.slice(0, 300)));
  if (!page) { process.exitCode = 1; continue; }
  const glass = (await page.locator(".glass").screenshot({ timeout: 240_000 })).toString("base64");
  await page.close();
  const card = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await card.setContent(`<style>${css}body{background:${colour};text-align:center}h1{height:330px;padding:0 90px;display:flex;align-items:center;justify-content:center;font-size:86px;line-height:1;font-weight:700;text-wrap:balance}img{width:742px;border-radius:72px;border:14px solid #16121d;background:#16121d;display:block;margin:0 auto}</style><h1>${words}</h1><img src="data:image/png;base64,${glass}">`);
  await card.waitForTimeout(500);
  await card.screenshot({ path: `${out}${name}.jpg`, type: "jpeg", quality: 92 });
  await card.close();
  console.log("ok  ", name);
}

if (wanted("banner")) {
  const page = await browser.newPage();
  await page.goto(`${at}?look=poses&only=happy&finis=1068,1207,1077,1095,1003`);
  await page.waitForFunction(() => document.body.dataset.done, null, { timeout: 240_000 });
  // each one cut out close, so they can stand in a row
  const faces = await page.evaluate(() => [...document.querySelectorAll("canvas")].map((c) => {
    const { width: w, height: h } = c, d = c.getContext("2d").getImageData(0, 0, w, h).data;
    let l = w, r = 0, t = h, b = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const cut = document.createElement("canvas");
    Object.assign(cut, { width: r - l + 1, height: b - t + 1 }).getContext("2d").drawImage(c, -l, -t);
    return cut.toDataURL("image/png");
  }));
  await page.close();
  const card = await browser.newPage({ viewport: { width: 1024, height: 500 } }), logo = readFileSync(`${root}public/finiboo-logo.svg`).toString("base64");
  await card.setContent(`<style>${css}body{background:#5b3fe0;height:500px;position:relative}.l{position:absolute;top:44px;left:50%;width:500px;transform:translateX(-50%)}.f{position:absolute;bottom:24px;left:44px;right:44px;display:flex;justify-content:space-between;align-items:flex-end}.f img{max-height:250px;max-width:180px}</style><img class="l" src="data:image/svg+xml;base64,${logo}"><div class="f">${faces.map((f) => `<img src="${f}">`).join("")}</div>`);
  await card.waitForTimeout(500);
  await card.screenshot({ path: `${out}banner.png` });
  await card.close();
  console.log("ok   banner");
}
if (wanted("icon")) {
  const xml = readFileSync(`${root}widget/android/app/src/main/res/drawable/icon_front.xml`, "utf8"), n = (k) => xml.match(new RegExp(`android:${k}="([^"]+)"`))?.[1];
  const paths = [...xml.matchAll(/<path([^>]*)>/g)].map(([, a]) => { const v = (k) => a.match(new RegExp(`android:${k}="([^"]+)"`))?.[1]; return `<path d="${v("pathData")}" fill="${v("fillColor") ?? "none"}" ${v("strokeColor") ? `stroke="${v("strokeColor")}" stroke-width="${v("strokeWidth")}" stroke-linejoin="round"` : ""}/>`; }).join("");
  const card = await browser.newPage({ viewport: { width: 512, height: 512 } });
  // the middle 72 of 108, which is what a phone shows
  await card.setContent(`<style>${css}svg{display:block}</style><svg width="512" height="512" viewBox="18 18 72 72"><rect width="108" height="108" fill="#1D1730"/><g transform="translate(${n("translateX")} ${n("translateY")}) scale(${n("scaleX")} ${n("scaleY")})">${paths}</g></svg>`);
  await card.screenshot({ path: `${out}icon.png` });
  await card.close();
  console.log("ok   icon");
}
await browser.close();
