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
const [, , name, size] = process.argv, still = (n) => p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
const c = await b.newContext({ ...VIEW[size], viewport: size === "phone" ? { width: 390, height: 720 } : { width: 1120, height: 630 }, deviceScaleFactor: size === "phone" ? 1.5 : 1, timezoneId: "Europe/London", locale: "en-GB" }), p = await c.newPage(); let n = 0, score = [0, 0], minute = 21, told2 = "";
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300)));
await p.addInitScript(clock); await p.route(/(supabase\.co|sb\.test)/, (r) => r.abort());
await p.addInitScript(() => { const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.bestBud", "1145"); put("fini.account.guest.v1", { hand: [1207,1563,1081,1145,121,1052,10,1095,1030,1029], starters: [1207,1145,1081], bench: [1563,121,1052,10], stars: 300 }); put("fini-mood-links-v1", { state: { linksByToken: { 1207: { sourceId: "sports", config: { team: "Arsenal" } } } }, version: 0 }); });
// A made-up game, told the way SportScore tells a real one.
const kick = new Date(Date.now() - 21 * 6e4).toISOString();
await p.route(/sportscore\.com/, (r) => { told2 = score.join(); return r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { matches: [{ home: "Arsenal", away: "Everton", home_slug: "arsenal", away_slug: "everton", home_score: String(score[0]), away_score: String(score[1]), status: "live", live_minute: String(minute), time: kick }] } }); });
fs.mkdirSync(`${out}/${name}`, { recursive: true });
const auto = (on) => p.evaluate((x) => window.__auto(x), on);
const roll = async (ms) => { for (let i = 0; i < ms / 40; i++) { await p.evaluate(() => window.__step(40)); await p.screenshot({ path: `${out}/${name}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); } };
const skip = async (ms) => { for (let i = 0; i < ms / 100; i++) await p.evaluate(() => window.__step(100)); await p.waitForTimeout(800); };
/** On to the moment the new score arrives. */
const until = async () => { for (let i = 0; i < 1500 && told2 !== score.join(); i++) await p.evaluate(() => window.__step(100)); await p.waitForTimeout(700); console.log("arrived", told2); };
const told = (w) => p.evaluate(() => document.querySelector(".them__place, main")?.innerText.replace(/\n+/g, " / ").slice(0, 200)).then((x) => console.log(w, x));
await p.goto("http://localhost:5199/fini/1207"); await p.waitForTimeout(25000); await auto(false); await skip(1500);
await roll(2600); await still("1level"); await told("level"); await skip(6000);
score = [1, 0]; minute = 23; await until(); await roll(6500); await still("2goal"); await told("goal");
score = [1, 1]; minute = 40; await until(); await roll(5000); await still("3theirs"); await told("theirs");
score = [1, 2]; minute = 62; await until(); await roll(5500); await still("4behind"); await told("behind");
await b.close();
