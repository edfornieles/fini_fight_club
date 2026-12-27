import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const [, , where, when, w, h, ...t] = process.argv, team = t.map(Number), phone = +w < 600;
const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
const hand = [...team, ...ids.filter((x) => !team.includes(x))].slice(0, 10);
await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, { where, when, "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": String(team[0]), cute_tos_accepted_v1: "1" });
const p = await c.newPage(), tap = (l) => l.first().dispatchEvent("click"), name = `battle-${where}${phone ? "-phone" : ""}`;
p.on("pageerror", (e) => console.log("page:", e.message));
const shot = async (n) => { await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => /\(dev\)/.test(x.textContent)).forEach((x) => (x.style.display = "none"))); await p.screenshot({ path: `shots/${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 }); console.log(n); };
try {
  await p.goto("http://localhost:5198/run"); await p.waitForTimeout(4000); await tap(p.locator(".cup-isle__plate button")); await tap(p.getByRole("button", { name: "Pack for me" })); await tap(p.getByRole("button", { name: /Set off/ }));
  await p.locator(".coach").first().waitFor({ timeout: 60000 }); await p.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(12000); await shot(name + "-camp");
  await tap(p.getByRole("button", { name: /^Do battle/ })); for (let i = 1; i < 7; i++) { await p.waitForTimeout(3500); await shot(`${name}-${i}`); }
} catch (e) { console.log("FAIL", e.message.slice(0, 300)); await shot(name + "-FAIL").catch(() => {}); }
await b.close();
