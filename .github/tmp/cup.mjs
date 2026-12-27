// plays a cup and photographs each battle: cup.mjs w h ids...
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const [, , w, h, ...t] = process.argv, team = t.map(Number), phone = +w < 600, name = phone ? "cup-phone" : "cup";
const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
const hand = [...team, ...ids.filter((x) => !team.includes(x))].slice(0, 10);
await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }, { "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand, starters: team, bench: [], stars: 250 }), "fini.account.guest.bestBud": String(team[0]), cute_tos_accepted_v1: "1" });
const p = await c.newPage(), tap = (l) => l.first().dispatchEvent("click");
p.on("pageerror", (e) => console.log("page:", e.message)); p.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 200)));
let n = 0; const shot = async (s) => { await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => /\(dev\)/.test(x.textContent)).forEach((x) => (x.style.display = "none"))); await p.screenshot({ path: `shots/${name}-${String(++n).padStart(2, 0)}-${s}.jpg`, type: "jpeg", quality: 82, timeout: 90000 }); };
try {
  await p.goto("http://localhost:5198/run"); await p.waitForTimeout(4000); await tap(p.locator(".cup-isle__plate button")); await tap(p.getByRole("button", { name: "Pack for me" })); await tap(p.getByRole("button", { name: /Set off/ }));
  for (let r = 1; r < 5; r++) {
    await p.getByRole("button", { name: /^Do battle/ }).first().waitFor({ timeout: 90000 }); await p.waitForTimeout(r > 1 ? 1500 : 15000); await shot(`r${r}-camp-early`); await p.waitForTimeout(9000); await shot(`r${r}-camp`);
    console.log(r, await p.evaluate(() => performance.getEntriesByName("place").map((e) => Math.round(e.startTime))));
    await tap(p.getByRole("button", { name: /^Do battle/ })); await p.waitForTimeout(7000); await shot(`r${r}-fight`); await p.waitForTimeout(4000);
    for (let i = 0; i < 4 && !(await p.getByRole("button", { name: /Claim win|Continue|Next round|Try again|Carry on/ }).count()); i++) { await tap(p.getByRole("button", { name: /^Skip/ })).catch(() => {}); await p.waitForTimeout(3000); }
    await shot(`r${r}-end`); console.log((await p.getByRole("button").allTextContents()).join(" | ").slice(0, 200));
    await tap(p.getByRole("button", { name: /Claim win|Continue|Next round|Try again|Carry on/ }));
  }
} catch (e) { console.log("STOP", e.message.slice(0, 300)); await shot("stop").catch(() => {}); }
await b.close();
