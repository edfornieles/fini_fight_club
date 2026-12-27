// Temporary: films the binder and an open card with the page's clock and its animations stepped, so it plays at true speed.
import { chromium } from "playwright"; import fs from "node:fs";
const what = process.argv[2], phone = what.startsWith("phone"), dir = `shots/${what}`, every = +(process.env.EVERY ?? 1); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
p.on("pageerror", (e) => { if (!/Could not load/.test(e.message)) console.log("ERR", e.message.slice(0, 160)); });
await p.addInitScript(() => { localStorage.setItem("cute_tos_accepted_v1", "1"); localStorage.setItem("fini.account.active", "guest"); localStorage.setItem("fini.account.guest.v1", JSON.stringify({ hand: [1207, 1563, 1081, 1145, 121, 1052, 10, 1095, 1030, 1029], starters: [1207, 1145, 1081], bench: [1563, 121, 1052, 10, 1095, 1030, 1029, 1068, 1251, 1004, 1003, 1071, 1034, 1039], stars: 300 })); });
await p.clock.install(); await p.goto("http://localhost:5199/collection"); await p.waitForSelector(".pocket img"); await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
await p.evaluate(() => { const y = document.querySelector(".cards-filter").getBoundingClientRect().top + scrollY - 76; scrollTo(0, y); });
await p.addStyleTag({ content: ":focus-visible{outline:none!important}" });
if (what === "stills") {
  for (const who of ["Truffle", "Nimbus", "Reed"]) {
    if (!(await p.locator(`.pocket[aria-label^=${who}]`).count())) { await p.locator(".binder__turn button").last().dispatchEvent("click"); await p.waitForTimeout(3000); }
    await p.locator(`.pocket[aria-label^=${who}]`).first().dispatchEvent("click"); await p.waitForTimeout(9000);
    await p.locator(".card-open__card").screenshot({ path: `shots/${who}-card.png`, timeout: 60000 });
    await p.getByText("Close", { exact: true }).click(); await p.waitForTimeout(2500);
  }
  await b.close(); process.exit(0);
}
let n = 0, day = 60000; await p.clock.pauseAt(Date.now() + day);
const frame = async () => {
  await p.clock.runFor(40);
  await p.evaluate(() => document.getAnimations().forEach((a) => { if (a.playState !== "finished") { a.pause(); const end = a.effect.getComputedTiming().endTime, t = (a.currentTime ?? 0) + 40; if (t >= end) a.finish(); else a.currentTime = t; } }));
  if (n % every === 0) await p.screenshot({ path: `${dir}/${String(n).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); n++;
};
const run = async (s, each) => { const all = Math.round(s * 25); for (let i = 0; i < all; i++) { if (each) await each(i / all); await frame(); } };
await run(1);
for (let i = 0; i < (phone ? 2 : 1); i++) { await p.locator(".binder__turn button").last().dispatchEvent("click"); await run(1.7); }
await p.locator(".pocket[aria-label^=Floss]").first().dispatchEvent("click");
await p.clock.resume(); await p.waitForTimeout(+(process.env.WAIT ?? 7000)); await p.clock.pauseAt(Date.now() + 10 * day);
const box = await p.locator(".card-open__card").boundingBox();
const lean = (k) => (u) => p.mouse.move(box.x + box.width * (0.5 + Math.sin(u * Math.PI * 2 * k) * 0.42), box.y + box.height * (0.5 + Math.sin(u * Math.PI * 4 * k) * 0.3));
await run(4.4, lean(1)); await p.locator(".card-open__card").dispatchEvent("click"); await run(1.6); await p.locator(".card-open__card").dispatchEvent("click"); await run(1.4);
await p.screenshot({ path: `shots/${what}-card.png`, timeout: 60000 });
console.log(what, n); await b.close();
