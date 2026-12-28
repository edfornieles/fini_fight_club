// Temporary: the live site as a new person on a phone, looking only. Automatic browsers aren't counted as visitors.
import { chromium } from "playwright"; import fs from "node:fs";
const out = "look/out"; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "en-GB", timezoneId: "Europe/London" }), p = await c.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
let n = 0; const snap = async (w) => { await p.screenshot({ path: `${out}/live-${String(n++).padStart(2, "0")}-${w}.jpg`, type: "jpeg", quality: 80, timeout: 120000 }); console.log(w, "|", await p.evaluate(() => (document.querySelector(".home-hero, .soul, main")?.innerText ?? "").replace(/\n+/g, " / ").slice(0, 400))); };
const press = (name) => p.getByRole("button", { name }).first().dispatchEvent("click");
await p.goto("https://fini.boo/", { waitUntil: "load" }); await p.waitForTimeout(15000); await snap("open");
await press("Rip the pack open"); await p.waitForTimeout(25000); await snap("out");
for (let i = 0; i < 5; i++) { await press("Turn it over").catch(() => {}); await p.waitForTimeout(6000); } await snap("turned");
await press(/^Pick /); await p.waitForTimeout(8000); await snap("name");
await press("That's the one").catch(() => {}); await p.locator(".home-name .fb-button").click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(9000); await snap("named");
await p.waitForTimeout(9000); await snap("named-later");
console.log("where linking is", JSON.stringify(await p.locator("a[href*='meet?link']").evaluateAll((all) => all.map((a) => ({ words: a.innerText, ...a.getBoundingClientRect().toJSON(), size: getComputedStyle(a).fontSize })))));
await press(/Take today's gift/).catch(() => {}); await p.waitForTimeout(9000); await snap("gift");
await p.locator("a[href*='meet?link']").first().click().catch((e) => console.log(e.message.slice(0, 100))); await p.waitForTimeout(12000); await snap("ring");
await b.close();
