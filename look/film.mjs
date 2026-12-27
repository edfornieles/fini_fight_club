// Temporary: plays the race with real touches and films it one frame at a time. Usage: film.mjs from to (frames)
import { chromium } from "playwright"; import fs from "node:fs";
const [from, to] = process.argv.slice(2).map(Number), out = process.env.OUT ?? "look/out/film", FPS = 24, every = +(process.env.EVERY ?? 1); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: +(process.env.DPR ?? 2), isMobile: true, hasTouch: true }), p = await c.newPage(), cdp = await c.newCDPSession(p);
p.on("pageerror", (e) => !e.message.startsWith("Could not load") && console.log("ERR", e.message.slice(0, 300)));
await p.addInitScript(() => {
  const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.rally.coveOpen", "1");
  put("fini.account.guest.v1", { hand: [1145, 1207, 1095, 1068, 1052, 1563, 1081, 10, 1024, 121], starters: [1207, 1145, 1095], bench: [1068, 1052, 1563, 1081, 10], stars: 183 });
  let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // A clock that only moves when told to.
  const real = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window); let now = null, q = new Map(), id = 0;
  performance.now = () => now ?? real();
  window.requestAnimationFrame = (f) => { const n = ++id; if (now === null) raf((t) => now === null ? f(t) : q.set(n, f)); else q.set(n, f); return n; };
  window.cancelAnimationFrame = (n) => q.delete(n);
  for (const G of [WebGL2RenderingContext.prototype]) for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) { const f = G[k]; G[k] = function (...a) { if (!window.blind) return f.apply(this, a); }; }
  window.freeze = () => { now = real(); };
  window.tick = (ms) => { now += ms; const run = [...q.values()]; q = new Map(); for (const f of run) f(now); for (const a of document.getAnimations()) { if (a.t0 === undefined) { a.pause(); a.t0 = now; } a.currentTime = now - a.t0; } };
  addEventListener("DOMContentLoaded", () => { const d = document.createElement("div"); d.id = "fingers"; d.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none"; document.documentElement.append(d);
    const show = (e) => { d.innerHTML = [...e.touches].map((t) => `<i style="position:absolute;left:${t.clientX - 24}px;top:${t.clientY - 24}px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid rgba(22,18,29,.55)"></i>`).join(""); }; for (const k of ["touchstart", "touchmove", "touchend", "touchcancel"]) addEventListener(k, show, { capture: true, passive: true }); });
});
await p.goto("http://localhost:5199/race"); await p.waitForSelector(".race-go"); await p.waitForTimeout(+(process.env.WAIT ?? 25000));
await p.evaluate(async () => { window.C = (await import("/src/game/rally/course.ts")).courses; freeze(); });
const down = new Map(); const send = (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
const put = async (id, x, y) => { const had = down.has(id); down.set(id, [x, y]); await send(had ? "touchMove" : "touchStart"); }, lift = async (id) => { const at = down.get(id); if (down.delete(id)) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ id, x: at[0], y: at[1] }] }); };
const mid = async (name) => { const r = await p.getByRole("button", { name }).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const DR = [310, 610], IT = [304, 496]; let drift = 0, tap = 0, x0 = 96, u = 0;
await p.evaluate(() => { window.blind = false; });
for (let f = 0; f < to; f++) {
  const seen = f >= from && (f - from) % every === 0; await p.evaluate((v) => { window.blind = !v; }, seen); await p.evaluate((ms) => tick(ms), 1000 / FPS);
  if (seen) await p.screenshot({ path: `${out}/${String(f).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92, animations: "allow" });
  if (f === 30) await put(9, ...(await mid(/^Race$/))); if (f === 35) await lift(9);
  const s = await p.evaluate(() => { const r = window.rally, k = r.cars[0], bend = C[r.track].bend; return { m: document.querySelector(".rally").className, t: r.elapsed, lane: k.lane, v: k.speed, b: bend(k.distance + 4), b2: bend(k.distance + 7), ch: r.charge, d: r.drifting, held: k.held && !k.roulette, box: C[r.track].pickups.filter(([a], i) => { const g = (a - k.distance % 663 + 663) % 663; return g > 2 && g < 26 && i >= 0; }).map((q) => q[1]), txt: document.querySelector(".race-count b")?.textContent }; });
  if (s.m.includes("is-count")) { if (s.txt === "2" && !down.has(2)) await put(2, ...DR); if (f % 6 === 0 && !down.has(1)) await put(1, x0, 640); }
  if (s.m.includes("is-driving")) {
    if (s.t > 0.35 && s.t < 0.5) await lift(2);
    const want = s.box.length ? s.box.reduce((a, q) => (Math.abs(q - s.lane) < Math.abs(a - s.lane) ? q : a)) : 0;
    let w = (want - s.lane) * 0.35 + s.b * s.v * (s.d ? 0.17 : 0.46); w = Math.max(-1, Math.min(1, w)); u += (w - u) * 0.4;
    if (s.t > 1.2) await put(1, x0 + u * 46, 640 - Math.abs(u) * 5);
    if (s.t > 2 && !drift && !tap && Math.abs(s.b) > 0.018 && s.v > 14) { drift = f; await put(2, ...DR); }
    if (drift && (s.ch >= 0.75 || (Math.abs(s.b2) < 0.008 && f - drift > 10)) ) { drift = 0; await lift(2); }
    if (s.held && !drift && !tap) tap = f; if (tap && f === tap + 22) await put(3, ...IT); if (tap && f === tap + 26) { await lift(3); } if (tap && f > tap + 50) tap = 0;
  }
  if (f % 48 === 0) console.log(f, s.m, s.t.toFixed(1), s.lane.toFixed(1), s.held || "", s.ch.toFixed(2));
}
await b.close();
