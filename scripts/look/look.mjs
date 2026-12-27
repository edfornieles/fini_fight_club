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

const A = "http://localhost:5199", KEY = "fini.dojo.v2.guest";
const edit = (p, f, a) => p.evaluate(`(() => { const j = JSON.parse(localStorage.getItem("${KEY}")); (${f})(j.cup, ${JSON.stringify(a ?? null)}); localStorage.setItem("${KEY}", JSON.stringify(j)); })()`);
async function steps(size, team, name) {
  const p = await open(size, team, 2);
  try {
    await p.goto(A + "/run"); await p.waitForTimeout(3000); await tap(p.locator(".cup-isle__plate button")); await p.locator(".pack-bag").waitFor(); await settle(p, 1500);
    for (const n of ["Honey", "Chili", "Chili"]) await tap(p.getByRole("button", { name: new RegExp("^Pack " + n) })); await p.waitForTimeout(500); await shot(p, name + "-pack");
    await tap(p.getByRole("button", { name: "Pack for me" })); await p.waitForTimeout(500); await shot(p, name + "-full"); await tap(p.getByRole("button", { name: /Set off/ }));
    await p.locator(".coach").first().waitFor(); await settle(p, 6000); await shot(p, name + "-camp");
    await tap(p.getByRole("button", { name: /Bag ·/ })); await p.waitForTimeout(800); await tap(p.locator(".item-row__to.is-best, .item-row__to:not(:disabled)")); await p.waitForTimeout(1500); await shot(p, name + "-sheet");
    await tap(p.getByRole("button", { name: /^Done/ })); await tap(p.locator(".coach").nth(0)); await p.waitForTimeout(1200); await shot(p, name + "-detail");
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); process.exitCode = 1; await shot(p, `${name}-FAIL`).catch(() => {}); }
  await p.context().close();
}
async function eat(team, item, name) {
  const p = await open("i13", team, 2);
  try {
    await p.goto(A + "/run"); await p.waitForTimeout(3000); await tap(p.locator(".cup-isle__plate button")); await tap(p.getByRole("button", { name: "Pack for me" })); await tap(p.getByRole("button", { name: /Set off/ })); await p.locator(".coach").first().waitFor(); await p.waitForTimeout(1500);
    await edit(p, "(c, i) => { c.team[0].held = i; c.team[0].hp += 6; }", item); await p.reload(); await p.locator(".coach").first().waitFor(); await settle(p, 6000);
    await tap(p.getByRole("button", { name: /^Do battle/ })); await p.locator(".arena-snack").first().waitFor({ timeout: 60000 }); for (const t of ["", "2", "3", "4"]) { await p.waitForTimeout(900); await shot(p, name + t); }
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); process.exitCode = 1; await shot(p, `${name}-FAIL`).catch(() => {}); }
  await p.context().close();
}
const T = [1077, 1068, 1052];
if (mode === "steps") { await steps("i13", T, "i13"); await steps("small", [1068, ids[24], 1052], "small"); }
else { await eat(T, "berry", "eat-berry"); await eat([1068, 1077, 1052], "chamomile", "eat-chamomile"); await eat([1052, 1068, 1077], "chili", "eat-chili"); await eat([ids[24], 1068, 1052], "honey", "eat-honey"); }
await b.close();
