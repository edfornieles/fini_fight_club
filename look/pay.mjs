import { chromium } from "playwright"; import fs from "node:fs";
fs.mkdirSync("look/out", { recursive: true });
const local = !!process.env.CHROME, wait = (p, a, b = 4000) => p.waitForTimeout(local ? b : a);
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const spec of process.argv.slice(2)) {
  const [size, usedS] = spec.split("_"), [w, h, s] = size.split("x").map(Number), used = Number(usedS), name = spec, phone = w < 821;
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: s, isMobile: phone, hasTouch: phone }), p = await c.newPage(); p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 200)));
  await p.addInitScript(({ used }) => {
    if (localStorage.getItem("looked")) return; localStorage.setItem("looked", "1");
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)), team = [1068, 2078, 1024];
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest");
    put("fini.account.guest.v1", { hand: [...team, 1077, 1029, 1081, 1046, 1045, 121, 1083], starters: team, bench: [], stars: 183 }); put("fini.account.guest.bestBud", "1068");
    put("fini.dojo.v2.guest", { history: [], races: [], paid: { day: new Date().toISOString().slice(0, 10), used } });
  }, { used });
  const shot = async (n) => { await p.screenshot({ path: `look/out/${name}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 }); };
  const at = (process.env.AT ?? "http://localhost:5200");
  try {
    await p.goto(at + "/run", { waitUntil: "domcontentloaded" }); await wait(p, 15000, 6000);
    console.log(name, "cups:", (await p.locator(".fight-title").innerText()).replace(/\n/g, " | ")); await shot("cup");
    await p.goto(at + "/race", { waitUntil: "domcontentloaded" }); await wait(p, 14000, 6000);
    console.log(name, "race:", (await p.locator(".race-go").innerText()).replace(/\n/g, " | ")); await shot("race");
    await p.locator(".race-go").evaluate((e) => e.click()); await wait(p, 9000, 7000);
    await p.evaluate(() => { window.__end = 1; }); await p.locator(".race-prize").waitFor({ timeout: 60000 }); await p.waitForTimeout(2500);
    console.log(name, "won:", (await p.locator(".race-prize").innerText()).replace(/\n/g, " | "), await p.evaluate(() => JSON.stringify([JSON.parse(localStorage.getItem("fini.account.guest.v1")).stars, JSON.parse(localStorage.getItem("fini.dojo.v2.guest")).paid]))); await shot("result");
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); }
  await c.close();
}
await b.close();
