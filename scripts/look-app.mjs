// Temporary: the widget app, as it is and in the shared look.
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const font = fs.readFileSync("src/styles/fonts/familjen-grotesk-latin.woff2").toString("base64");
const css = `@font-face{font-family:"Familjen Grotesk";src:url(data:font/woff2;base64,${font});font-weight:400 700}` + fs.readFileSync("src/styles/finiboo.css", "utf8").replace(/@font-face \{[^}]*\}/g, "") + fs.readFileSync("scripts/widget-look.css", "utf8");
for (const [name, on] of [["app-now", 0], ["app-new", 1]]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.addInitScript((s) => { localStorage.setItem("fini", s); const D = Date, off = new D(2026, 11, 27, 17, 20) - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; }, JSON.stringify({ adult: true, finis: [1207, 1083, 1095, 1068, 121], favourite: 1207, names: {}, links: { 1207: { source: "weather", config: { value: "1", label: "Leeds" } } }, met: 1, quiet: true }));
  const p = await c.newPage(); p.on("pageerror", (e) => console.log(name, e.message.slice(0, 300)));
  await p.goto("http://localhost:5198/"); if (on) await p.addStyleTag({ content: css });
  await p.waitForTimeout(15000);
  const shot = async (n) => { await p.screenshot({ path: `shots/${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); console.log(n); };
  await shot(name);
  try { await p.locator(".dock button").last().dispatchEvent("click"); await p.waitForTimeout(2500); await p.locator(".chat input").fill("how are you?"); await p.locator(".chat form").evaluate((f) => f.requestSubmit()); await p.waitForTimeout(5000); await shot(name + "-chat"); } catch (e) { console.log(e.message.slice(0, 300)); }
  await c.close();
}
await b.close();
