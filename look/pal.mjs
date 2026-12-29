// Temporary: films the shared Finiboo with the real models. The page's time is moved on by hand, frame by frame.
import { chromium } from "playwright"; import fs from "node:fs";
const [, , job, size] = process.argv, out = "look/out"; fs.mkdirSync(`${out}/${job}-${size}`, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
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
const phone = size === "phone", c = await b.newContext({ viewport: phone ? { width: 390, height: 720 } : { width: 1180, height: 720 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, timezoneId: "Europe/London", locale: "en-GB" }), p = await c.newPage(); let n = 0;
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300)));
await p.addInitScript(clock); await p.route(/(supabase\.co|sb\.test)/, (r) => r.abort());
await p.addInitScript(() => { localStorage.setItem("cute_tos_accepted_v1", "1"); });
const step = (ms) => p.evaluate((x) => window.__step(x), ms);
const roll = async (ms) => { for (let i = 0; i < ms / 50; i++) { await step(50); await p.screenshot({ path: `${out}/${job}-${size}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); } };
const skip = async (ms) => { for (let i = 0; i < ms / 100; i++) await step(100); };
const still = (s) => p.screenshot({ path: `${out}/${job}-${size}-${s}.jpg`, type: "jpeg", quality: 90, timeout: 120000 });
const tap = async (name) => { await p.evaluate((x) => { const q = [...document.querySelectorAll(".pair button")].find((e) => e.textContent.trim().startsWith(x)); if (!q) console.error("no " + x); q?.click(); }, name); await p.waitForTimeout(500); };
await p.goto("http://localhost:5199/together?try");
await p.waitForFunction(() => document.querySelector(".pair__place")?.style.getPropertyValue("--head"), null, { timeout: 90000 }); await p.waitForTimeout(1500);
await skip(6000);
if (job === "quick") { await still("calm"); for (const t of ["One more", "One more", "One more", "Fizzy"]) { await tap(t); await skip(4000); } await still("meltdown"); await tap("Noodles"); await skip(1500); await still("story"); }
else if (job === "talk") { console.log(new Date().toISOString()); await tap("Chat"); await skip(1500); await still("open"); console.log(new Date().toISOString()); await tap("Get Floss"); await skip(1200); await still("asks"); await p.fill(".talk input", "Sir Floats a Lot"); await p.click(".talk form button"); await skip(800); await still("kept"); }
else if (job === "stills") {
  await still("calm");
  for (const [t, s] of [["Fizzy", "fizzy"], ["Race", ""], ["Race", "race"], ["One more", "late"], ["Poke", ""], ["Poke", "poke"], ["Fizzy", "meltdown"]]) { await tap(t); await skip(s === "race" ? 900 : s === "meltdown" ? 7000 : 1500); if (s) await still(s); await skip(3500); }
  await tap("Calm it"); await tap("Hum"); await skip(2500); await still("tried"); await skip(4000);
  await tap("Noodles"); await skip(3000); await still("story"); await skip(3000);
  for (const [t, s] of [["Make cocoa", "cocoa"], ["Brush", "brush"], ["Breathe", "breathe"]]) { await tap("Calm it"); await tap(t); await skip(s === "breathe" ? 3600 : 2200); await still(s); await skip(6500); }
  await tap("Pass on"); await still("tell");
  await p.evaluate(() => document.querySelector(".pair__book").scrollIntoView()); await skip(400); await still("book");
}
else {
  await p.addStyleTag({ content: "header, nav, .site-nav, .home-says, .pair__sheet, .pair__book { display: none !important; } .pair__place { position: fixed !important; inset: 0; height: 608px !important; } .pair__place::after { content: none !important; }" });
  await p.setViewportSize({ width: 390, height: 608 }); await skip(1500); await p.screenshot({ timeout: 120000 }); await skip(200);
  const take = async (name, ms) => { console.log(name, new Date().toISOString()); const d = `${out}/${name}-sheet`; fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < ms / 1000 * 24; i++) { await step(1000 / 24); await p.screenshot({ path: `${d}/${String(i).padStart(3, "0")}.jpg`, type: "jpeg", quality: 92, timeout: 120000 }); } };
  const wind = async (...all) => { for (const t of all) { await tap(t); await skip(5200); } };
  const calm = async (t, n, ms) => { await tap("Calm it"); await tap(t); await take(n, ms); await skip(1500); };
  const up = async () => { await tap("Captain"); await skip(1500); await tap("Wind it"); await wind("One more", "One more"); };
  const other = async () => { await tap("Noodles"); await skip(5200); };
  if (job === "h") {
    // The window is open but out of the picture, and the Finiboo fills it as usual.
    await p.addStyleTag({ content: ".talk { opacity: 0; } .pair__place > :first-child { left: 0 !important; height: 608px !important; }" });
    const butt = async (n) => { await tap("Chat"); await skip(900); await tap("Get Floss"); await take(n, 3200); await p.fill(".talk input", "Me"); await p.click(".talk form button", { force: true }); await tap("Close"); await skip(2500); };
    await butt("ask"); await tap("Wind it"); await wind("One more", "One more"); await butt("ask-cross");
  }
  if (job === "a") { await wind("One more"); await take("wobbly", 3400); await tap("One more"); await take("late-cross", 4500); await skip(1500); await take("frazzled", 3400); await tap("Noodles"); await take("tale", 4300); }
  if (job === "b") { await tap("One more"); await take("late", 4500); await skip(1500); await wind("One more", "One more", "Fizzy"); await take("meltdown", 4000); }
  if (job === "c") { await up(); for (const [t, n, ms] of [["Give", "treat", 2800], ["Race", "race", 3600], ["Poke", "poke", 1700], ["Fizzy", "fizzy", 2800]]) { await tap(t); await take(n + "-cross", ms); await skip(2500); } }
  if (job === "d") { await up(); await calm("Hum", "hum-bit", 4600); await tap("Wind it"); await wind("One more"); await calm("Brush", "brush-bit", 3600); }
  if (job === "e") { await up(); await calm("Make cocoa", "cocoa-bit", 5000); await tap("Wind it"); await wind("One more"); await calm("Breathe", "breathe-bit", 6000); }
  if (job === "f") { await up(); await other(); await calm("Hum", "hum-gone", 4600); await up(); await other(); await calm("Brush", "brush-gone", 3600); }
  if (job === "g") { await up(); await other(); await calm("Make cocoa", "cocoa-gone", 5000); await up(); await other(); await calm("Breathe", "breathe-gone", 6000); }
}
await b.close();
