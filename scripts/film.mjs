// Temporary: films the binder and an open card with the page's clock and its animations stepped, so it plays at true speed.
import { chromium } from "playwright"; import fs from "node:fs";
const what = process.argv[2], phone = what.startsWith("phone"), dir = `shots/${what}`, every = +(process.env.EVERY ?? 1); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
p.on("pageerror", (e) => { if (!/Could not load/.test(e.message)) console.log("ERR", e.message.slice(0, 160)); });
await p.addInitScript(() => { localStorage.setItem("cute_tos_accepted_v1", "1"); localStorage.setItem("fini.account.active", "guest"); localStorage.setItem("fini.account.guest.v1", JSON.stringify({ hand: [1207, 1563, 1081, 1145, 121, 1052, 10, 1095, 1030, 1029], starters: [1207, 1145, 1081], bench: [1563, 121, 1052, 10, 1095, 1030, 1029, 1068, 1251, 1004, 1003, 1071, 1034, 1039], stars: 300 })); });
// The extra pictures are only here for this film.
await p.route(/\/cards\/\d+\.webp/, (r) => { const id = r.request().url().match(/(\d+)\.webp/)[1], at = ["public/cards", "look-shots/cards"].map((d) => `${d}/${id}.webp`).find((f) => fs.existsSync(f)); return at ? r.fulfill({ path: at, contentType: "image/webp" }) : r.fulfill({ status: 404 }); });
await p.clock.install(); await p.goto("http://localhost:5199/collection?collector"); await p.waitForSelector(".pocket img"); await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
await p.addStyleTag({ content: ":focus-visible{outline:none!important}" });
const down = () => p.evaluate(() => scrollTo(0, document.querySelector(".cards-filter").getBoundingClientRect().top + scrollY - 76));
let n = 0, day = 60000; await p.clock.pauseAt(Date.now() + day);
const frame = async () => {
  await p.clock.runFor(40);
  await p.evaluate(async () => { document.getAnimations().forEach((a) => { if (a.playState !== "finished") { a.pause(); const end = a.effect.getComputedTiming().endTime, t = (a.currentTime ?? 0) + 40; if (t >= end) a.finish(); else a.currentTime = t; } }); });
  await Promise.race([p.evaluate(() => Promise.all([...document.querySelectorAll(".binder img")].map((i) => i.complete || i.decode().catch(() => {})))), new Promise((go) => setTimeout(go, 200))]).catch(() => {});
  await p.screenshot({ path: `${dir}/${String(n).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); n++;
};
const run = async (s, each) => { const all = Math.round(s * 25); for (let i = 0; i < all; i++) { if (each) await each(i / all); await frame(); } };
const next = async (s = 1.3) => { await p.locator(".binder__turn button").last().dispatchEvent("click"); await run(s); };
const tab = async (name, s = 1.3) => { await p.locator(`.binder__tabs button[title="${name}"]`).dispatchEvent("click"); await run(s); };
await run(1); await down(); await run(1.2);
await next(); await next(); await tab("Drakelings", 1.5); await next(); await tab("Gumdrops", 1.6);
await p.selectOption(".cards-filter select", "clan"); await run(1.4); await next(); await next(); await tab("Honey Monsters", 1.5);
await p.selectOption(".cards-filter select", "rarity"); await run(1.8);
await p.screenshot({ path: `shots/${what}-rarest.png`, timeout: 60000 });
for (const who of phone ? ["Truffle"] : ["Nimbus", "Truffle"]) {
  for (let i = 0; i < 12 && !(await p.locator(`.pocket[aria-label^="${who}"]`).count()); i++) { await p.locator(".binder__turn button").last().dispatchEvent("click"); await p.clock.runFor(900); }
  await p.locator(`.pocket[aria-label^="${who}"]`).first().dispatchEvent("click");
  await p.clock.resume(); await p.waitForTimeout(+(process.env.WAIT ?? 8000)); await p.clock.pauseAt(Date.now() + (day += 600000));
  const box = await p.locator(".card-open__card").boundingBox();
  await run(3, (u) => p.mouse.move(box.x + box.width * (0.5 + Math.sin(u * Math.PI * 2) * 0.42), box.y + box.height * (0.5 + Math.sin(u * Math.PI * 4) * 0.3)));
  await p.screenshot({ path: `shots/${what}-${who}.png`, timeout: 60000 });
  await p.locator(".card-open__card").dispatchEvent("click"); await run(1.3); await p.locator(".card-open__card").dispatchEvent("click"); await run(1.1);
  await p.getByText("Close", { exact: true }).dispatchEvent("click"); await p.clock.runFor(600);
}
console.log(what, n); await b.close();
