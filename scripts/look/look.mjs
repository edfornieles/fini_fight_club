// Temporary: films the boss, the order, the surprises and a final on a phone, with the real Finiboos.
import { chromium } from "playwright";
import fs from "node:fs";
const cup = process.argv[2], tier = { Acorn: "meadow", Beach: "sunset", Electric: "moonlit" }[cup], FPS = 20;
fs.mkdirSync("shots", { recursive: true }); fs.mkdirSync("frames", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const team = [1077, 1068, 1052], hand = [...team, ...ids.filter((x) => !team.includes(x) && x !== 1020)].slice(0, 10), K = "fini.dojo.v2.guest";
const page = async (n0) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  await p.clock.install();
  await p.addInitScript(([s, n0]) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = n0; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, [{
    "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": "1077", cute_tos_accepted_v1: "1",
    [K]: JSON.stringify({ xpByToken: Object.fromEntries(team.map((t) => [t, 400])) }) }, n0]);
  p.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 200)));
  return p;
};
const shot = (p, n) => p.screenshot({ path: `shots/${cup}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 });
const tap = (l) => l.first().dispatchEvent("click");
const btn = (p, name) => p.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
const settle = async (p, ms) => { await p.waitForLoadState("networkidle", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(ms); };
let i = 0;
const roll = async (p, s) => { for (let k = 0; k < s * FPS; k++) { await p.clock.runFor(1000 / FPS); await p.screenshot({ path: `frames/${String(i++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }); } };
const freeze = async (p, on = 2000) => p.clock.pauseAt(new Date((await p.evaluate(() => Date.now())) + on));
const enter = async (p) => { await p.goto("http://localhost:5199/run"); await tap(btn(p, cup)); await tap(p.locator(".cup-pick .fight-foot > .fb-button")); await p.locator(".meet-boss").waitFor(); };
const pack = async (p) => { await tap(btn(p, "Pack your snacks")); await tap(btn(p, "Pick for me")); await tap(btn(p, /Set off/)); await p.locator(".coach").first().waitFor(); };
const give = async (p) => { for (let i = 0; i < 3; i++) { const g = btn(p, "Give"); if (!(await g.count())) break; await tap(g); await p.waitForTimeout(400); } };
const now = (p) => p.evaluate((K) => JSON.parse(localStorage.getItem(K)).cup, K);
const quick = async (p) => { await give(p); await tap(btn(p, "Battle")); await tap(btn(p, /Skip/)); await p.locator(".is-over").waitFor(); await tap(p.locator(".is-over .fight-foot .fb-button--light").last()); await p.waitForTimeout(600); return now(p); };
const pick = (p, c) => p.locator(".cup-pick .fight-choice button", { hasText: c }).click();
try {
  const p = await page(11);
  await p.goto("http://localhost:5199/run"); await p.locator(".cup-pick").waitFor(); await settle(p, 12000);
  if (cup === "Grow") {
    for (const c of ["Acorn", "Electric", "Beach"]) { await pick(p, c); await settle(p, 9000); }
    await freeze(p);
    for (const [c, s] of [["Acorn", 5], ["Beach", 3.6], ["Electric", 3.6]]) {
      await pick(p, c); await roll(p, 0.9); await shot(p, c + "-1"); await roll(p, 0.5); await shot(p, c + "-2"); await roll(p, s - 1.4); await shot(p, c + "-3");
    }
  } else {
    await tap(p.locator(".cup-pick .fight-foot > .fb-button")); await p.locator(".meet-boss").waitFor(); await pack(p);
    await p.evaluate((K) => { const j = JSON.parse(localStorage.getItem(K)); j.cup = { ...j.cup, phase: "won", round: 3, wins: 3, rewardSouvenir: { id: "cup", label: "x", emoji: "x" } }; localStorage.setItem(K, JSON.stringify(j)); }, K);
    await p.reload(); await p.locator(".cup-end").waitFor(); await settle(p, 14000); await freeze(p); await shot(p, "1"); await roll(p, 2);
  }
  console.log("frames", i);
} catch (e) { console.log("FAIL", e.message.slice(0, 300)); process.exitCode = 1; }
await b.close();
