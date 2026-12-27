// Temporary: photographs My Guys and battles at phone sizes with the real Finis.
import { chromium } from "playwright";
import fs from "node:fs";
const [, , mode, part = "0"] = process.argv;
fs.mkdirSync("shots", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
if (ids.length !== 30) throw new Error("roster " + ids.length);
const trios = Array.from({ length: 10 }, (_, i) => [ids[i], ids[i + 10], ids[i + 20]]);
const sizes = { small: [360, 640], i13: [390, 844] };
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
async function open(size, team, dpr = 1) {
  const [width, height] = sizes[size];
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  const hand = [...team, ...ids.filter((x) => !team.includes(x))].slice(0, 10);
  await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, {
    "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": String(team[0]), cute_tos_accepted_v1: "1" });
  const p = await c.newPage();
  p.on("requestfailed", (r) => r.url().includes("fini-assets") && console.log("FAILED", r.url(), r.failure()?.errorText));
  return p;
}
const settle = async (p, ms) => { await p.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(ms); };
const shot = async (p, n) => { await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => /\(dev\)/.test(x.textContent)).forEach((x) => (x.style.display = "none"))); await p.screenshot({ path: `shots/${n}.jpg`, type: "jpeg", quality: 85, timeout: 90000 }); console.log(n); };
const tap = (l) => l.first().dispatchEvent("click");
async function tour(base, size, team, name, dpr, full) {
  const p = await open(size, team, dpr);
  try {
    if (full !== "fight") { await p.goto(base + "/start"); await settle(p, 7000); await shot(p, `${name}-room`); }
    await p.goto(base + "/run"); await tap(p.locator(".cup-isle__plate button")); await p.locator(".coach").first().waitFor(); await settle(p, 6000);
    if (full !== "fight") await shot(p, `${name}-camp`);
    if (full === "all" && await p.locator(".item-row, .camp-note").count()) {
      if (await p.locator(".camp-note__give").count()) { await tap(p.locator(".camp-note__give")); await p.waitForTimeout(1500); await shot(p, `${name}-given`); await tap(p.getByRole("button", { name: "Undo" })); }
      await tap(p.getByRole("button", { name: /Items$/ })); await p.waitForTimeout(1500); await shot(p, `${name}-items`);
      await tap(p.locator(".item-row__to.is-best, .item-row__to:not(:disabled)")); await p.waitForTimeout(1500); await shot(p, `${name}-gave`);
      await tap(p.getByRole("button", { name: /^Done/ })); await tap(p.locator(".coach").nth(1)); await p.waitForTimeout(1500); await shot(p, `${name}-detail`); await tap(p.locator(".coach").nth(1));
    }
    await tap(p.getByRole("button", { name: /^Do battle/ })); await p.waitForTimeout(3500);
    await tap(p.getByRole("button", { name: /Pause/ })); await p.waitForTimeout(3500); await shot(p, `${name}-fight`);
    if (full === "all") { for (const k of [1, 2]) { await tap(p.getByRole("button", { name: /^Next/ })); await p.waitForTimeout(4500); await shot(p, `${name}-fight${k}`); }
      await tap(p.getByRole("button", { name: /Skip/ })); await p.waitForTimeout(5000); await shot(p, `${name}-done`); }
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); process.exitCode = 1; await shot(p, `${name}-FAIL`).catch(() => {}); }
  await p.context().close();
}
async function snack(size, team, item, name) {
  const p = await open(size, team, 2);
  try {
    await p.goto("http://localhost:5199/run"); await p.waitForTimeout(3000); await tap(p.locator(".cup-isle__plate button")); await p.locator(".coach").first().waitFor(); await p.waitForTimeout(2000);
    await p.evaluate((i) => { const k = "fini.dojo.v2.guest", j = JSON.parse(localStorage.getItem(k)); j.cup.team[0].held = i; j.cup.team[0].hp += 6; localStorage.setItem(k, JSON.stringify(j)); }, item);
    await p.reload(); await p.locator(".coach").first().waitFor(); await settle(p, 5000); await tap(p.getByRole("button", { name: /^Do battle/ }));
    await p.locator(".arena-snack").first().waitFor({ timeout: 60000 }); await p.waitForTimeout(150); await shot(p, name); await p.waitForTimeout(500); await shot(p, name + "2");
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); process.exitCode = 1; await shot(p, `${name}-FAIL`).catch(() => {}); }
  await p.context().close();
}
if (mode === "snacks") {
  await snack("i13", [1077, 1068, 1052], "berry", "snack-pip-berry");
  await snack("i13", [ids[24], 1068, 1052], "honey", "snack-button-honey");
  await snack("small", [1052, 1068, 1077], "chili", "snack-minty-chili");
  await snack("i13", [1068, 1077, 1052], "chamomile", "snack-comet-chamomile");
} else if (mode === "compare") {
  const team = [1077, 1068, 1052];
  await tour("http://localhost:5198", "i13", team, "before", 2, "all");
  await tour("http://localhost:5199", "i13", team, "after", 2, "all");
  await tour("http://localhost:5199", "i13", [1077, 1068, ids[24]], "steps", 2, "all");
} else for (const t of [+part * 2, +part * 2 + 1]) {
  for (const s of ["i13", "small"]) await tour("http://localhost:5199", s, trios[t], `t${t}-${s}`, 1, "");
  for (const r of [1, 2]) await tour("http://localhost:5199", "i13", [...trios[t].slice(r), ...trios[t].slice(0, r)], `t${t}-lead${r}`, 1, "fight");
}
await b.close();
