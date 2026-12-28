// Temporary: walks through linking a Finiboo, with the real models and today's real data. The page's time is moved on by hand, frame by frame.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", jobs = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const VIEW = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }, tiny: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 } };
const IDS = ["moon", "weather", "wonder", "sports", "lights", "company", "sea", "station", "coin", "ground", "bigday", "game"];
const FIRST = { weather: "London", wonder: "Octopus", sports: "Arsenal", company: "Nintendo", sea: "Newquay", coin: "Bitcoin" };
function clock() { // everything on the page asks these what time it is
  const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance), st: setTimeout.bind(window) }, start = Date.now(), D = Date;
  let t = 0, last = real.now(), auto = true, id = 1, frames = new Map(), waits = new Map();
  const tick = (ms) => {
    t += ms;
    for (const [k, w] of [...waits]) if (w.at <= t && waits.has(k)) { if (w.every) w.at = t + w.every; else waits.delete(k); try { w.f(...w.a); } catch (e) { console.error(e); } }
    const now = [...frames.values()]; frames = new Map(); for (const f of now) try { f(t); } catch (e) { console.error(e); }
    if (!auto) for (const a of document.getAnimations()) { if (a.playState === "running") a.pause(); if (a.playState === "paused") { const end = a.effect.getComputedTiming().endTime; const n = (a.currentTime ?? 0) + ms; if (n >= end) a.finish(); else a.currentTime = n; } }
  };
  const loop = () => { const n = real.now(); if (auto) tick(Math.min(100, n - last)); last = n; real.raf(loop); }; real.raf(loop);
  window.requestAnimationFrame = (f) => { frames.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => frames.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => { if (typeof f !== "function") return 0; waits.set(++id, { f, at: t + ms, a }); return id; }; window.setInterval = (f, ms = 0, ...a) => { waits.set(++id, { f, at: t + ms, every: Math.max(ms, 1), a }); return id; };
  window.clearTimeout = window.clearInterval = (i) => { waits.delete(i); };
  performance.now = () => t;
  window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(start + t); } static now() { return start + t; } };
  window.__step = (ms) => { auto = false; tick(ms); }; window.__auto = (on) => { auto = on; last = real.now(); };
}
const [, , name, seed, word, which, more = ""] = process.argv, still = (n) => p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
const c = await b.newContext({ ...VIEW.phone, viewport: { width: 390, height: 720 }, timezoneId: more === "us" ? "America/New_York" : "Europe/London", locale: "en-GB" }), p = await c.newPage(), m = p.mouse; let n = 0;
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300)));
await p.addInitScript((s) => { let a = +s; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, seed);
await p.addInitScript(clock); await p.route(/(supabase\.co|sb\.test)/, (r) => r.abort());
fs.mkdirSync(`${out}/${name}`, { recursive: true });
const auto = (on) => p.evaluate((x) => window.__auto(x), on);
const roll = async (ms) => { for (let i = 0; i < ms / 40; i++) { await p.evaluate(() => window.__step(40)); await p.screenshot({ path: `${out}/${name}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); } };
const dot = (x, y, on) => p.evaluate(([x, y, on]) => { let d = document.getElementById("dot"); if (!d) { d = document.createElement("div"); d.id = "dot"; d.style.cssText = "position:fixed;z-index:9999;width:44px;height:44px;margin:-22px;border-radius:50%;background:#fff9;border:2px solid #fffd;box-shadow:0 2px 10px #0005;pointer-events:none"; document.body.append(d); } d.style.left = x + "px"; d.style.top = y + "px"; d.style.opacity = on ? 1 : 0; }, [x, y, on]);
const tap = async (l) => { const q = await l.boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; await dot(x, y, true); await roll(320); await m.click(x, y); await roll(80); await dot(x, y, false); await m.move(2, 330); };
const button = (n) => p.getByRole("button", { name: n, exact: typeof n === "string" }).first();
/** Real time to fetch things in, with the picture held still. */
const wait = async (ms) => p.waitForTimeout(ms);
await p.goto("http://localhost:5199/"); await p.waitForTimeout(12000);
await button("Rip the pack open").dispatchEvent("click"); await p.waitForTimeout(16000);
for (let i = 0; i < 5; i++) { await button("Turn it over").dispatchEvent("click").catch(() => {}); await p.waitForTimeout(3500); }
await p.waitForTimeout(3000); console.log(await p.evaluate(() => document.querySelector(".home-hero").innerText.replace(/\n+/g, " / ")));
await auto(false); await roll(1600); await still("1five"); await tap(button(/^Pick /)); await wait(5000); await roll(2200); await still("2name");
await tap(button("That's the one")); await roll(2800); await still("3asks");
if (more === "notnow") { await tap(button("Not now")); await wait(1500); await roll(2500); await still("4notnow"); }
else {
  await tap(button(word));
  if (which) { await roll(1700); await still("4which"); await tap(button(which)); }
  for (let i = 0; i < 60 && !(await p.evaluate(() => /[.!?]/.test(document.querySelector(".soul__panel h2")?.textContent ?? ""))); i++) { await wait(300); await p.evaluate(() => window.__step(20)); }
  console.log("reading |", await p.evaluate(() => document.querySelector(".soul__panel h2")?.textContent)); await roll(700); await still("5looks"); await roll(1500);
  for (const [t, w] of [[4200, "6inside"], [3000, "7moment"], [3400, "8after"]]) { await roll(t); await still(w); }
  await roll(900); for (let i = 0; i < 60 && !(await p.$(".them__place")); i++) { await wait(300); await p.evaluate(() => window.__step(40)); }
  await auto(true); for (let i = 0; i < 80 && !(await p.evaluate(() => document.querySelector(".them__place")?.style.getPropertyValue("--head"))); i++) await wait(200); await auto(false);
  await roll(6500); await still("9home"); console.log("home |", p.url(), await p.evaluate(() => document.querySelector(".home-says")?.textContent));
}
await b.close();
