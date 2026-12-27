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
async function open(size, team, dpr = 1, extra = {}) {
  const [width, height] = sizes[size];
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  const hand = [...team, ...ids.filter((x) => !team.includes(x))].slice(0, 10);
  await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, {
    "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": String(team[0]), cute_tos_accepted_v1: "1", ...extra });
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

const B = process.env.BASE ?? "http://localhost:5198", A = "http://localhost:5199", KINDS = { "🍓": "berry", "🌶️": "chili", "🍯": "honey", "🌰": "acorn" };
const pics = (p) => p.evaluate((K) => { const w = document.createTreeWalker(document.querySelector(".dojo-stage-full") ?? document.body, 4), hit = []; while (w.nextNode()) for (const k in K) if (w.currentNode.data.includes(k)) hit.push([w.currentNode, k]);
  for (const [n, k] of hit) { const s = document.createElement("span"); s.innerHTML = n.data.replace(k, `<img src="/look3d/${K[k]}.png" style="display:inline-block;height:1.45em;width:1.45em;vertical-align:-0.38em;margin:-0.2em -0.1em">`); n.replaceWith(s); } return Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); }, KINDS);
async function run(base, size, item, name, d3, steps) {
  const team = [1077, 1068, 1052], p = await open(size, team, 2, d3 ? { look3d: "1" } : {});
  try {
    await p.goto(base + "/run"); await p.waitForTimeout(3000); await tap(p.locator(".cup-isle__plate button")); await p.locator(".coach").first().waitFor(); await p.waitForTimeout(2000);
    await p.evaluate(async (i) => { const { SNACKS } = await import("/src/game/dojo/items.ts"), k = "fini.dojo.v2.guest", j = JSON.parse(localStorage.getItem(k)); j.cup.team[0].held = i; j.cup.team[0].hp += 6; j.cup.coins = 12;
      const o = j.cup.shop.find((x) => x && x.item.id in SNACKS); j.cup.shop = ["berry", "chili", "honey", "acorn"].map((id) => ({ ...o, item: SNACKS[id], frozen: false })); localStorage.setItem(k, JSON.stringify(j)); }, item);
    await p.reload(); await p.locator(".coach").first().waitFor(); await settle(p, 6000);
    if (steps) { if (d3) await pics(p); await shot(p, name + "-camp"); await tap(p.getByRole("button", { name: /Items$/ })); await p.waitForTimeout(1500); if (d3) await pics(p); await shot(p, name + "-items"); await p.context().close(); return; }
    await tap(p.getByRole("button", { name: /^Do battle/ })); await p.addStyleTag({ content: ".arena-snack *{animation:none!important}" }); await p.locator(".arena-snack").first().waitFor({ timeout: 60000 }); for (const t of ["", "2", "3"]) { await p.waitForTimeout(350); await shot(p, name + t); }
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); process.exitCode = 1; await shot(p, `${name}-FAIL`).catch(() => {}); }
  await p.context().close();
}
if (mode === "camp") { if (!process.env.BASE) await run(B, "i13", "berry", "old", 0, 1); await run(A, "i13", "berry", "emoji", 0, 1); await run(A, "i13", "berry", "model", 1, 1); }
else for (const i of ["berry", "chili", "honey"]) { await run(A, "i13", i, `eat-${i}-emoji`, 0); await run(A, "i13", i, `eat-${i}-model`, 1); }
await b.close();
