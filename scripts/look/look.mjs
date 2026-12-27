// Temporary: photographs the battle screens at phone size with the real Finiboos.
import { chromium } from "playwright";
import fs from "node:fs";
const mode = process.argv[2], desk = mode === "desk";
fs.mkdirSync("shots", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const team = [1077, 1068, 1052], hand = [...team, ...ids.filter((x) => !team.includes(x) && x !== 1020)].slice(0, 10);
const c = await b.newContext({ viewport: desk ? { width: 1280, height: 800 } : { width: 390, height: 844 }, deviceScaleFactor: desk ? 1 : 2, isMobile: !desk, hasTouch: !desk });
await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, {
  "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": "1077", cute_tos_accepted_v1: "1" });
const p = await c.newPage();
p.on("requestfailed", (r) => r.url().includes("fini-assets") && console.log("FAILED", r.url(), r.failure()?.errorText));
const settle = async (ms) => { await p.waitForLoadState("networkidle", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(ms); };
const shot = async (n) => { await p.screenshot({ path: `shots/${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 }); console.log(n); };
const tap = (l) => l.first().dispatchEvent("click"), btn = (name) => p.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
const edit = (v) => p.evaluate((v) => { const k = "fini.dojo.v2.guest", j = JSON.parse(localStorage.getItem(k)); j.cup = { ...j.cup, ...v }; localStorage.setItem(k, JSON.stringify(j)); }, v);
const camp = async () => { await p.locator(".coach").first().waitFor(); await settle(9000); };
try {
  await p.goto("http://localhost:5199/run"); await p.locator(".cup-pick .fight-foot > .fb-button").waitFor();
  if (mode === "start" || desk) { await settle(14000); await shot(`${mode}-1-cup`); await p.waitForTimeout(1500); await shot(`${mode}-1-cup-b`); }
  await tap(p.locator(".cup-pick .fight-foot > .fb-button")); await p.locator(".pack-bag").waitFor(); await settle(800);
  if (mode === "start") { for (const n of ["Honey", "Chili", "Lucky"]) await tap(btn(new RegExp("^Take " + n))); await p.waitForTimeout(900); await shot("start-2-pack"); }
  await tap(btn("Pick for me")); await tap(btn(/Set off/)); await p.locator(".coach").first().waitFor();
  if (mode === "won" || mode === "lost") { await edit({ phase: mode, round: 3, wins: 2, rewardSouvenir: { id: "cup", label: "x", emoji: "x" } }); await p.reload(); await p.locator(".cup-end").waitFor(); await settle(12000); for (const i of "abc") { await shot(`${mode}-${i}`); await p.waitForTimeout(900); } }
  else {
    if (mode === "final") { await edit({ round: 3, wins: 2 }); await p.reload(); }
    await camp(); await shot(`${mode}-3-camp`);
    if (mode === "start") { await tap(p.locator(".basket > button")); await p.waitForTimeout(700); await shot("start-4-give"); }
    else {
      await tap(btn("Battle"));
      for (let i = 0; i < 14; i++) { await p.waitForTimeout(1300); if (await p.locator(".is-over").count()) break; await shot(`${mode}-5-fight-${String(i).padStart(2, "0")}`); }
      if (!(await p.locator(".is-over").count())) await tap(btn(/Skip/)); await p.locator(".is-over").waitFor({ timeout: 60000 }); await p.waitForTimeout(4000); await shot(`${mode}-6-over`);
    }
  }
} catch (e) { console.log("FAIL", mode, e.message.slice(0, 300)); process.exitCode = 1; await shot(`${mode}-FAIL`).catch(() => {}); }
await b.close();
