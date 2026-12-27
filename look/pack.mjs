// Temporary: films a pack being opened with the real models.
import { chromium } from "playwright"; import fs from "node:fs";
const what = process.argv[2], b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ALL = [2078,10,121,1207,1563,1081,1145,1052,1095,1030,1029,1068,1251,1004,1003,1071,1034,1039,112,1,1020,1024,1045,1046,1075,1077,1083,1179,1214,1565], acc = (three) => ({ hand: [...three, ...ALL.filter((x) => !three.includes(x))].slice(0, 10), starters: three, bench: ALL.filter((x) => !three.includes(x)).slice(0, 20), stars: 71 });
fs.mkdirSync("look/out", { recursive: true });
async function open(three, w, h, m, s = 1) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, deviceScaleFactor: s });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300))); p.on("console", (c) => { if (c.type() === "error") console.log(c.text().slice(0, 200)); });
  await p.addInitScript((a) => { localStorage.setItem("cute_tos_accepted_v1", "1"); localStorage.setItem("fini.account.active", "guest"); localStorage.setItem("fini.account.guest.v1", JSON.stringify(a)); }, acc(three));
  await p.goto("http://localhost:5199/collection?packdemo"); await p.waitForSelector(".home-hero__key", { state: "attached" }); await p.waitForTimeout(6000);
  await p.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 1000)); await p.evaluate(() => document.querySelector(".home-hero__key").click());
  while (!(await p.evaluate(() => !!document.querySelector(".home-hero--out")))) { await p.clock.runFor(33); await p.waitForTimeout(30); }
  return p;
}
const press = (p) => p.evaluate(() => document.querySelector(".home-pick .fb-button").click());
if (what === "desk" || what === "phone") {
  const p = await open([2078, 10, 121], ...(what === "desk" ? [1280, 800, false] : [393, 760, true])), d = `/tmp/${what}`; fs.mkdirSync(d, { recursive: true });
  await p.waitForTimeout(8000);
  for (let i = 0; i < 345; i++) { if ([42, 112, 182].includes(i)) await press(p); if (i === 9999) await p.keyboard.press("Shift"); await p.clock.runFor(33); await p.screenshot({ path: `${d}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90 }); }
} else {
  const n = +what, three = ALL.slice(n * 3, n * 3 + 3), p = await open(three, 1280, 800, false);
  for (let i = 0; i < 40; i++) await p.clock.runFor(33);
  for (let k = 0; k < 3; k++) { await press(p); for (let i = 0; i < 50; i++) { await p.clock.runFor(33); if (i % 10 === 0) await p.waitForTimeout(400); } }
  for (let s = 0; s < 2; s++) { for (let i = 0; i < 14; i++) await p.clock.runFor(33); await p.screenshot({ path: `look/out/all-${String(n).padStart(2, "0")}-${s}.jpg`, type: "jpeg", quality: 80, timeout: 150000, clip: { x: 290, y: 230, width: 700, height: 440 } }); }
}
await b.close();
