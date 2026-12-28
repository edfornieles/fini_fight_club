// Temporary: films the new first steps, Statues and the Dance-off with the real Finiboos.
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
try {
  if (part === "first") {
    await open({}); await p.goto(base + "/versus#qs24jg92wu/v1.1034.4.6.first_bounce.1.-~1207.4.8.tea_time.1.-~1214.3.9.shell_up.1.-");
    await p.locator(".versus-invite").waitFor({ timeout: 60000 }); await calm(); await p.locator(".home-hero__key").dispatchEvent("click");
    await p.getByRole("button", { name: "Turn it over" }).waitFor({ timeout: 90000 }); await calm(4000);
    for (let k = 0; k < 3; k++) { await p.locator(".home-pick button").last().dispatchEvent("click"); await p.waitForTimeout(1800); }
    await freeze(); await roll(0.8); for (let k = 0; k < 2; k++) { await p.locator(".home-pick button").last().dispatchEvent("click"); await roll(1.7); } await snap("cards");
    await skip(() => p.locator(".home-hero--met").count()); await p.clock.resume(); await calm(5000); await freeze(); await roll(1.5); await snap("standing");
    for (const n of [1, 4]) { await p.locator(".home-pick [role=group] button").nth(n).dispatchEvent("click"); await roll(1.6); await snap("pick" + n); }
    await on(/^Pick /); await roll(1.4); await snap("name"); await on("That's the one"); await p.locator(".versus").waitFor({ timeout: 60000 }); await p.clock.resume(); await calm(); await freeze(); await roll(3); await snap("offer");
  } else {
    await open(mine); await p.goto(base + "/versus?solo"); await p.locator(".versus").waitFor({ timeout: 60000 }); await calm(); await freeze();
    await on(part === "statues" ? "Statues" : "Dance-off"); await roll(1.6); await snap("games"); await on("Play");
    await p.locator(".party").waitFor({ timeout: 60000 }); await p.clock.resume(); await calm(); await freeze(); await roll(1.4); await snap("choose"); await on("Play");
    await skip(async () => (await p.locator(".party-pad, .dance").count()) > 0);
    if (part === "statues") {
      let down = false, seen = {}; const pad = p.locator(".party-pad");
      const thumb = async (go) => { if (go !== down && (await pad.count())) { down = go; await pad.evaluate((el, go) => { el.setPointerCapture = () => {}; el.dispatchEvent(new PointerEvent(go ? "pointerdown" : "pointerup", { bubbles: true, pointerId: 1 })); }, go); } };
      const step = async (k) => { const s = await says(); const w = /Creep/.test(s) ? "safe" : /turning/.test(s) ? "turning" : /move/.test(s) ? "still" : /Stone/.test(s) ? "stone" : "";
        // The first time she looks, this thumb is too slow.
        await thumb(/Creep/.test(s) || (!seen.stone && !!w && w !== "stone"));
        if (w) { seen[w] = (seen[w] ?? 0) + 1; if (seen[w] === (w === "turning" ? 8 : 12)) await snap(w); } };
      await roll(19, step);
      await skip(async () => { await step(); return (await p.locator(".is-big[role=status]").count()) > 0; }, 100, 700); await roll(2.5); await snap("end");
    } else {
      await p.evaluate(() => { const done = new Set(); window.dance = () => { const pads = [...document.querySelectorAll(".dance-pads button")]; for (const n of document.querySelectorAll(".dance-note")) { if (n.style.display !== "block" || done.has(n)) continue; const r = n.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2; for (const q of pads) { const a = q.getBoundingClientRect(); if (x > a.left && x < a.right && y > a.top + a.height * 0.34) { done.add(n); if (done.size !== 13) q.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })); } } } return done.size; }; });
      const taps = []; const step = async () => { const n = await p.evaluate(() => window.dance()); while (taps.length < n) taps.push(i); };
      for (let k = 0; k < 22; k += 4) { await roll(Math.min(4, 22 - k), step); await snap("play" + k); } fs.writeFileSync("shots/dance.json", JSON.stringify({ hash: new URL(p.url()).hash, taps }));
      await skip(async () => { if (await p.locator(".dance").count()) await step(); return (await p.locator(".is-big[role=status]").count()) > 0; }, 50, 900); await roll(2.5); await snap("end");
    }
  }
  console.log("frames", i);
} catch (e) { console.log("FAIL", e.message.slice(0, 400)); await snap("FAIL").catch(() => {}); process.exitCode = 1; }
await b.close();
