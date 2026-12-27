// Temporary: films the joined version with the real models. Frames are stepped, so the film is smooth however slow the machine is.
import { chromium } from "playwright"; import fs from "node:fs";
const [name, size] = process.argv.slice(2), wide = size === "desk";
const SCENES = {
  home: ["/", 150, { 45: "Pick" }, 0], collection: ["/collection", 120, {}, 1500], guys: ["/start", 150, {}, 700], fini: ["/fini/2078", 150, {}, 1100],
  swap: ["/trade?shakedemo=swap", 200, {}, 0], pantry: ["/pantry", 110, {}, 700], board: ["/leaderboard", 110, {}, 500], newone: ["/fini/1031", 100, {}, 0],
  battle: ["/run", 560, { 30: "Enter", 75: "Pack your", 105: "Pick for me", 135: "Set off", 190: "Battle", 370: "Skip to", 420: "Next battle", 480: "Full Mega|Honey|Fallen|Chili|Berry|Acorn|Lucky|Cham|Fizzy" }, 0], makers: ["/", 120, {}, -1], race: ["/race", 330, { 60: "Race" }, 0],
};
const [url, frames, presses, scroll] = SCENES[name], dir = `/tmp/f/${name}`; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const A = [2078, 10, 121, 1207, 1563, 1081, 1145, 1052, 1095, 1030, 1029, 1068, 1251];
const p = await b.newPage({ viewport: wide ? { width: 1280, height: 800 } : { width: 393, height: 760 }, isMobile: !wide, hasTouch: !wide });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.addInitScript((a) => { localStorage.setItem("cute_tos_accepted_v1", "1"); localStorage.setItem("fini.account.active", "guest"); if (!localStorage.getItem("fini.account.guest.v1")) localStorage.setItem("fini.account.guest.v1", JSON.stringify(a)); }, { hand: A.slice(0, 10), starters: A.slice(0, 3), bench: A.slice(3), stars: 71 });
await p.goto("http://localhost:5199" + url); await p.waitForTimeout(12000);
await p.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 1000));
const step = async () => { await p.clock.runFor(33); await p.evaluate(() => { for (const a of document.getAnimations()) { if (a.playState === "finished") continue; a.pause(); const end = a.effect?.getComputedTiming().endTime ?? Infinity, t = Number(a.currentTime ?? 0) + 33; if (t >= end) a.finish(); else a.currentTime = t; } }); };
const end = Date.now() + 11 * 60000;
for (let i = 0; i < frames && Date.now() < end; i++) {
  if (presses[i]) { const ok = await p.evaluate((w) => { const e = [...document.querySelectorAll("button,a")].find((x) => x.offsetParent && !x.disabled && !x.closest("header,nav") && (x.getAttribute("aria-label") || x.innerText).trim().match(new RegExp("^(" + w + ")"))); e?.click(); return !!e; }, presses[i]); console.log(presses[i], ok); for (let k = 0; k < 12; k++) { await p.clock.runFor(5); await p.waitForTimeout(400); } }
  if (name === "race" && i === 118) await p.keyboard.down("ArrowUp");
  if (scroll > 0 && i > frames / 3) await p.evaluate((y) => scrollTo(0, y), Math.min(scroll, scroll * (1 - Math.cos(Math.PI * Math.min(1, (i - frames / 3) / (frames * .55)))) / 2));
  if (name === "makers" && i === 0) { await p.evaluate(() => document.querySelector(".makers").scrollIntoView({ block: "center", behavior: "instant" })); for (let k = 0; k < 15; k++) { await p.clock.runFor(33); await p.waitForTimeout(700); } }
  await step(); await p.screenshot({ path: `${dir}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
}
await b.close();
