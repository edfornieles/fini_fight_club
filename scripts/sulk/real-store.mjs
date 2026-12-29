// Opens /sulk with Finiboos from the real store and says which ones came, for a newcomer and for a few teams.
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const base = process.argv[2] ?? "http://127.0.0.1:4173";
const teams = { new: null, first: [1068, 1024, 1071], others: process.env.OTHERS.split(",").map(Number) };
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
await Promise.all(Object.entries(teams).map(async ([name, team]) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), got = {};
  await p.addInitScript((team) => {
    localStorage.setItem("cute_tos_accepted_v1", "1");
    if (team) { localStorage.setItem("fini.account.active", "guest"); localStorage.setItem("fini.account.guest.bestBud", String(team[0])); localStorage.setItem("fini.account.guest.v1", JSON.stringify({ hand: [...team, 1004, 1034, 1039, 1052, 1095, 1563, 1565], starters: team, bench: [], stars: 300 })); }
  }, team);
  p.on("pageerror", (e) => { bad++; console.log(name, "ERROR", (e.stack ?? e.message).slice(0, 400)); });
  p.on("console", (m) => m.type() === "error" && console.log(name, "console", m.text().slice(0, 200)));
  const note = (url, what) => { const m = url.match(/characters\/(\d+)\.glb|(draco[^?]*)/); if (m) got[m[1] ?? m[2].split("/").pop()] = what; };
  p.on("response", (r) => note(r.url(), r.status())); p.on("requestfailed", (r) => note(r.url(), r.failure()?.errorText));
  await p.goto(base + "/sulk"); const f = p.frameLocator("iframe");
  await f.locator("#go:not([disabled])").waitFor({ timeout: 90000 });
  await p.waitForTimeout(6000); await p.screenshot({ path: `shots/${name}-a.png` });
  await f.locator("#go").click({ force: true }); await p.waitForTimeout(12000); await p.screenshot({ path: `shots/${name}-b.png` });
  console.log(name, await f.locator("#home").textContent().catch(() => ""), JSON.stringify(got));
  if (team && !team.every((id) => got[id] === 200)) { bad++; console.log(name, "a Finiboo of the team is missing"); }
  if (process.env.PICTURES) console.log("PIC", name, (await p.screenshot({ type: "jpeg", quality: 45 })).toString("base64")); if (Object.values(got).some((s) => s !== 200 && s !== 304)) bad++;
}));
await b.close(); process.exit(bad ? 1 : 0);
