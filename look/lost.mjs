// Temporary: the results of a race for each place, with the real Finiboos.
import { chromium } from "playwright"; import fs from "node:fs";
fs.mkdirSync("look/out", { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const [view, place] = process.argv[2].split("-"), phone = view === "phone", at = +place;
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 700 } : { width: 1100, height: 700 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 })).newPage();
await p.addInitScript(() => { if (localStorage.getItem("fini.account.active")) return; const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.v1", { hand: [1145, 1207, 1095, 1068, 1052, 1563, 1081, 10, 1024, 121], starters: [1145, 1207, 1095], bench: [1068], stars: 183 }); put("fini.rally.learned", "steer drift item"); put("fini.rally.coveOpen", "1"); });
await p.goto("http://localhost:5199/race"); await p.waitForSelector(".race-pick .race-go", { timeout: 60000 }); await p.waitForTimeout(15000);
await p.locator(".race-pick .race-go").dispatchEvent("click"); await p.waitForFunction(() => rally.elapsed > 0.5, null, { timeout: 120000 });
if (!phone) await p.keyboard.down("ArrowUp");
await p.evaluate(async (at) => { const n = (await import("/src/game/rally/race.ts")).finish; rally.cars.forEach((c, i) => { c.distance = n - (i === 0 ? 14 : i < at ? 1 : 80); }); rally.lap = 3; }, at);
await p.getByRole("button", { name: "Race again" }).waitFor({ timeout: 120000 }); await p.waitForTimeout(8000);
await p.screenshot({ path: `look/out/${view}-${place}.jpg`, type: "jpeg", quality: 90, timeout: 90000 });
console.log(await p.evaluate(() => rally.place)); await b.close();
// again
