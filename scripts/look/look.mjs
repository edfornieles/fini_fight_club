// Temporary: films one battle of each cup on a phone, with the real Finiboos.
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
const toCamp = async (p) => {
  await p.goto("http://localhost:5199/run"); await tap(btn(p, cup)); await tap(p.locator(".cup-pick .fight-foot > .fb-button"));
  await tap(btn(p, "Pick for me")); await tap(btn(p, /Set off/)); await p.locator(".coach").first().waitFor();
  for (let i = 0; i < 3; i++) { const g = btn(p, "Give"); if (!(await g.count())) break; await tap(g); await p.waitForTimeout(500); }
};
try {
  // Find a battle that shows the bar fill, slip and go off, on the real rules.
  let pick = 7;
  if (!process.env.PICK) {
    for (let n = 7; n < 60; n += 4) {
      const p = await page(n); await toCamp(p); await tap(btn(p, "Battle")); await p.waitForTimeout(400);
      const got = await p.evaluate((K) => { const f = JSON.parse(localStorage.getItem(K)).cup?.battle; if (!f) return null; const h = f.frames.flatMap((x) => x.hits); return { won: f.outcome, slips: h.filter((x) => x.slipped).length, megas: h.filter((x) => x.mega).length, hits: h.length }; }, K);
      console.log(n, JSON.stringify(got)); await p.context().close();
      if (got && got.won === "you" && got.slips >= 1 && got.megas >= 2 && got.hits <= 17) { pick = n; break; }
    }
  } else pick = +process.env.PICK;
  if (process.env.FIND) process.exit();
  const p = await page(pick);
  if (cup !== "Acorn") { await p.goto("http://localhost:5199/run"); await tap(btn(p, cup)); await settle(p, 12000); await shot(p, "1-cup"); }
  await toCamp(p); await settle(p, 10000); await shot(p, "2-camp");
  await p.clock.pauseAt(new Date(Date.now() + 5000));
  let i = 0; const roll = async (s) => { for (let k = 0; k < s * FPS; k++) { await p.clock.runFor(1000 / FPS); await p.screenshot({ path: `frames/${String(i++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }); } };
  await roll(1.2); await tap(btn(p, "Battle"));
  const t0 = Date.now(); let over = 0;
  while (over < 4 && Date.now() - t0 < 32 * 60000) { await roll(1); if (await p.locator(".is-over").count()) over++; }
  console.log("frames", i, "seconds spent", (Date.now() - t0) / 1000);
} catch (e) { console.log("FAIL", e.message.slice(0, 300)); process.exitCode = 1; }
await b.close();
