// Temporary: films a lost battle, a lost cup and the room afterwards with the real Finiboos.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const FPS = 20, part = process.argv[2], base = "http://localhost:5199", WAIT = Number(process.env.WAIT ?? 9000);
for (const d of ["shots", "frames"]) fs.mkdirSync(d, { recursive: true });
const ids = [...fs.readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["[^"]+", (\d+), \d/gm)].map((m) => +m[1]).filter((x) => x !== 1020);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true });
const account = (t) => JSON.stringify({ hand: [...t, ...ids.filter((x) => !t.includes(x))].slice(0, 10), starters: t, bench: [], stars: 250 });
const mine = { "fini.account.active": "guest", "fini.account.guest.v1": account([1077, 1068, 1052]), "fini.account.guest.bestBud": "1077", cute_tos_accepted_v1: "1" };
if (process.env.QUIET) { await c.route("**/fini-assets/**", (r) => r.abort()); await c.addInitScript(() => { for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[k] = () => {}; }); }
let p, i = 0;
const open = async (store) => { p = await c.newPage(); await p.clock.install(); p.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 200))); await p.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, store); };
const calm = async (ms = WAIT) => { await p.waitForLoadState("networkidle", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(ms); };
const freeze = async () => { for (let k = 0; ; k++) try { return await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 6000); } catch (e) { if (k > 6) throw e; } };
const snap = (n) => p.screenshot({ path: `shots/${part}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 90000 });
const roll = async (s, each) => { for (let k = 0; k < s * FPS; k++) { if (each) await each(k); await p.clock.runFor(1000 / FPS); await p.screenshot({ path: `frames/${String(i++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }); } };
const on = (name) => p.getByRole("button", { name, exact: typeof name === "string" }).first().dispatchEvent("click", {}, { timeout: 60000 });
const skip = async (test, step = 200, most = 400) => { for (let k = 0; k < most; k++) { if (await test()) return; await p.clock.runFor(step); await p.waitForTimeout(40); } throw new Error("waited too long"); };
const says = () => p.locator(".party-says").innerText({ timeout: 1500 }).catch(() => "");
/** A cup whose battle in this round is lost. */
const loseIn = (round) => p.evaluate(async ([team, round]) => {
  const d = await import("/src/game/dojo/index.ts");
  for (let seed = 1; seed < 4000; seed++) {
    let r = { ...d.newDojoRun(seed, team, {}, "meadow"), entered: true }, ok;
    for (;;) {
      r = d.stepDojo(r, { type: "fight" });
      if (r.round === round) { ok = r.battle.outcome === "them"; break; }
      r = d.stepDojo(r, { type: "continue" });
      if (r.offer) r = d.stepDojo(r, { type: "take", index: 0, target: 0 });
      if (r.phase !== "camp") { ok = false; break; }
    }
    if (ok) { const k = "fini.dojo.v2.guest"; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? "{}"), cup: r })); return seed; }
  }
}, [[1077, 1068, 1052], round]);
try {
  await open(mine); await p.goto(base + "/start"); await p.waitForTimeout(2500); console.log("seed", await loseIn(3));
  await p.goto(base + "/run"); await p.locator(".is-battle").waitFor({ timeout: 60000 }); await on(/Skip/); await p.locator(".is-over").waitFor({ timeout: 60000 }); await calm();
  if (part === "cup") {
    await freeze(); await roll(6); await snap("over"); await p.clock.resume();
    await p.locator(".is-over .fight-foot > .fb-button--light").dispatchEvent("click"); await p.locator(".cup-end").waitFor({ timeout: 60000 }); await calm(); await freeze(); await roll(6.5); await snap("cup-end");
  } else {
    await p.locator(".is-over .fight-foot > .fb-button--light").dispatchEvent("click"); await p.locator(".cup-end").waitFor({ timeout: 60000 });
    await p.goto(base + "/start"); await p.locator(".guys-keys").first().waitFor({ state: "attached", timeout: 60000 }); await calm(); await freeze(); await roll(4.5); await snap("room");
    const key = (t) => p.locator(".guys-keys button").filter({ hasText: t }).first().dispatchEvent("click");
    await key("Be with"); await roll(3); await snap("close"); await key("Cuddle"); await roll(4.5); await snap("cuddled");
  }
  console.log("frames", i);
} catch (e) { console.log("FAIL", e.message.slice(0, 400)); await snap("FAIL").catch(() => {}); process.exitCode = 1; }
await b.close();
