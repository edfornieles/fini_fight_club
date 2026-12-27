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
try {
  if (cup === "Acorn") {
    const p = await page(11); await enter(p); await settle(p, 12000); await freeze(p); await shot(p, "1"); await roll(p, 3);
    await tap(btn(p, "Pack your snacks")); await roll(p, 1.6); await tap(btn(p, "Pick for me")); await roll(p, 0.8); await tap(btn(p, /Set off/));
    await p.clock.resume(); await settle(p, 12000); await freeze(p); await shot(p, "2"); await roll(p, 1);
    const y = 844 * 0.5, at = [0.2, 0.8, 0.5, 0.2].map((x) => x * 390);
    await p.mouse.move(at[0], y); await p.mouse.down();
    for (let k = 1; k <= 26; k++) { await p.mouse.move(at[0] + (at[1] - at[0]) * (k / 26), y); await roll(p, 1 / FPS); }
    await roll(p, 0.5); await shot(p, "3"); await p.mouse.up(); await roll(p, 1.6);
    console.log("order", (await now(p)).team.map((u) => u.name).join());
  } else if (cup === "Beach") {
    let p, run, n = 5;
    for (; n < 80; n += 4) { p = await page(n); await enter(p); await pack(p); run = await quick(p); if (run.offer?.some((x) => x.kind === "friend") && run.offer.some((x) => x.kind === "mega" || x.kind === "star")) break; await p.context().close(); }
    console.log(n, run.offer.map((x) => x.kind).join());
    await settle(p, 14000); await freeze(p); await shot(p, "1"); await roll(p, 2.2);
    const k = run.offer.findIndex((x) => x.kind === "friend");
    await tap(p.locator(".surprises__three .coach").nth(k)); await roll(p, 1.6); await shot(p, "2");
    await tap(p.locator(".coach").nth(1)); await roll(p, 1.3); await p.clock.runFor(1000);
    await p.clock.resume(); await settle(p, 12000); await freeze(p); await shot(p, "3"); await roll(p, 1.8);
  } else {
    let p, run;
    for (let n = 5; n < 200; n += 4) {
      p = await page(n); await enter(p); await pack(p); run = await quick(p);
      for (let r = 0; r < 2 && run.phase === "camp" && run.offer; r++) {
        await tap(p.locator(".surprises__three .coach").first()); await p.waitForTimeout(300);
        if (await btn(p, "Take something else").count()) await tap(p.locator(".coach").first());
        await p.waitForTimeout(2000); if ((await now(p)).round === 3) break; run = await quick(p);
      }
      run = await now(p); console.log(n, run.phase, run.round);
      if (run.phase === "camp" && run.round === 3) { await give(p); break; } await p.context().close();
    }
    const q = await page(9); await enter(q); await settle(q, 12000); await freeze(q); await shot(q, "1"); await roll(q, 2.6); await q.context().close();
    await settle(p, 12000); await shot(p, "2"); await tap(btn(p, "Battle")); await freeze(p, 1500); await roll(p, 9); await shot(p, "3");
  }
  console.log("frames", i);
} catch (e) { console.log("FAIL", e.message.slice(0, 300)); process.exitCode = 1; }
await b.close();
