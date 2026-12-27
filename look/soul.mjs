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
async function open({ screen = "phone", who = 1207, calm = false, link = null, where = `meet?link=${who}`, film = null }) {
  const c = await b.newContext({ ...VIEW[screen], timezoneId: "Europe/London", locale: "en-GB", reducedMotion: calm ? "reduce" : "no-preference" }), p = await c.newPage(), name = film ?? "page";
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 300)));
  p.on("console", (m) => { if (m.type() === "error" && !/supabase/i.test(m.text())) console.log(name, "LOG", m.text().slice(0, 300)); });
  await p.addInitScript(([link, who]) => {
    if (localStorage.getItem("fini.account.active")) return;
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.bestBud", String(who));
    put("fini.account.guest.v1", { hand: [1207, 1563, 1081, 1145, 121, 1052, 10, 1095, 1030, 1029], starters: [1207, 1145, 1081], bench: [1563, 121, 1052, 10], stars: 300 });
    if (link) put("fini-mood-links-v1", { state: { linksByToken: { [who]: link } }, version: 0 });
  }, [link, who]);
  await p.addInitScript(clock);
  await p.route(/supabase\.co/, (r) => r.abort());
  await p.goto(`http://localhost:5199/${where}`);
  return { c, p, n: 0, name, film };
}
const step = (s, ms, by = 40) => s.p.evaluate(([n, by]) => { for (let i = 0; i < n; i++) window.__step(by); }, [Math.ceil(ms / by), by]);
const snap = (s, name) => s.p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 85, timeout: 120000 });
const auto = (s, on) => s.p.evaluate((x) => window.__auto(x), on);
/** Films `ms` of the page, 25 pictures a second. */
const roll = async (s, ms, each) => { fs.mkdirSync(`${out}/${s.film}`, { recursive: true }); for (let i = 0; i < ms / 40; i++) { await each?.(i * 40); await s.p.evaluate(() => window.__step(40)); await s.p.screenshot({ path: `${out}/${s.film}/${String(s.n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 90, timeout: 120000 }); } };
const steady = async (s, ms = 9000) => { await s.p.waitForSelector(".soul__scene canvas, .them__place", { timeout: 60000 }); await s.p.waitForTimeout(ms); };
const press = (s, name) => s.p.getByRole("button", { name, exact: true }).first().dispatchEvent("click");
/** From the ring to the point of pressing and holding. */
async function pick(s, id) {
  await press(s, "This one"); await s.p.waitForTimeout(600);
  if (id === "bigday") { await s.p.locator(".soul__day input").first().fill("Last exam"); await s.p.locator(".soul__day input[type=date]").fill("2027-01-15"); await press(s, "That's the day"); }
  else if (FIRST[id]) await press(s, FIRST[id]);
  await s.p.waitForSelector(".soul__hold:enabled, .soul__panel h2:has-text('Nothing')", { timeout: 25000 }).catch(() => console.log(id, "no answer"));
}
const linkOf = (id) => ({ sourceId: id, config: {} });
const J = {
  // Every one of them, waiting to be picked, and what it says today.
  async ring(screen, ids) { for (const id of ids ? ids.split(",") : IDS) { const s = await open({ screen, link: linkOf(id), film: id }); await steady(s, 11000); await auto(s, false); await step(s, 600); await snap(s, `ring-${screen}-${id}`); console.log(id, "|", await s.p.locator(".soul__pick p").textContent()); await s.c.close(); } },
  // The whole way through one, stopping to look.
  async walk(screen, id, calm, who) {
    const s = await open({ screen, link: linkOf(id), film: id, calm: calm === "calm", who: who ? +who : 1207 }), tag = `${screen}-${id}${calm === "calm" ? "-calm" : ""}`; await steady(s, 9000); await press(s, "This one").catch(() => {});
    await s.p.waitForTimeout(900); if (FIRST[id] || id === "bigday") await snap(s, `walk-${tag}-0ask`);
    if (id === "bigday") { await s.p.locator(".soul__day input").first().fill("Last exam"); await s.p.locator(".soul__day input[type=date]").fill("2027-01-15"); await press(s, "That's the day"); } else if (FIRST[id]) await press(s, FIRST[id]);
    await s.p.waitForSelector(".soul__hold:enabled", { timeout: 25000 }).catch(() => console.log(id, "no answer")); await s.p.waitForTimeout(1500); await auto(s, false); await step(s, 1200); await snap(s, `walk-${tag}-1hold`); console.log(id, "|", await s.p.locator(".soul__panel h2").textContent());
    await s.p.locator(".soul__hold").evaluate((e) => e.click());
    let at = 0; for (const t of calm === "calm" ? [0.8, 2.3, 3.6, 5.2] : [0.9, 2.6, 4.9, 6.1, 7.9, 9.3]) { await step(s, (t - at) * 1000); at = t; await snap(s, `walk-${tag}-2at${t}`); }
    await step(s, 2600); await auto(s, true); await s.p.waitForSelector(".them__place", { timeout: 60000 }).catch(() => console.log(id, "never arrived", s.p.url())); await s.p.waitForTimeout(1200);
    for (let i = 0; i < 60 && !(await s.p.evaluate(() => document.querySelector(".them__place")?.style.getPropertyValue("--head"))); i++) await s.p.waitForTimeout(400);
    await s.p.waitForTimeout(2500); await auto(s, false); await step(s, 800); await snap(s, `walk-${tag}-3home`); console.log(id, "home |", await s.p.evaluate(() => document.querySelector(".home-says")?.textContent)); await s.c.close();
  },
  // The whole thing as you would see it: its page, the ring, the choice, the moment, and home again.
  async film(name, screen, who, from, id, short) {
    const s = await open({ screen, who: +who, film: name, link: short ? linkOf(from) : null, where: short ? undefined : `fini/${who}` }), { p } = s, m = p.mouse, turn = IDS.indexOf(id) - IDS.indexOf(from), W = VIEW[screen].viewport.width, H = VIEW[screen].viewport.height;
    const dot = (x, y, on) => p.evaluate(([x, y, on]) => { let d = document.getElementById("dot"); if (!d) { d = document.createElement("div"); d.id = "dot"; d.style.cssText = "position:fixed;z-index:9999;width:44px;height:44px;margin:-22px;border-radius:50%;background:#fff9;border:2px solid #fffd;box-shadow:0 2px 10px #0005;pointer-events:none"; document.body.append(d); } d.style.left = x + "px"; d.style.top = y + "px"; d.style.opacity = on ? 1 : 0; }, [x, y, on]);
    const mid = async (l) => { const q = await l.boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
    const tap = async (l) => { const [x, y] = await mid(l); await dot(x, y, true); await roll(s, 320); await m.click(x, y); await roll(s, 80); await dot(x, y, false); };
    const button = (n) => p.getByRole("button", { name: n, exact: true }).first();
    if (!short) {
      await p.waitForSelector(".them__place", { timeout: 60000 }); for (let i = 0; i < 80 && !(await p.evaluate(() => document.querySelector(".them__place")?.style.getPropertyValue("--head"))); i++) await p.waitForTimeout(400);
      await p.waitForTimeout(3000); await auto(s, false); await roll(s, 1400); await tap(p.locator("a[href*='meet?link']").first());
    }
    await auto(s, true); await steady(s, 10000); await auto(s, false); await roll(s, short ? 500 : 1200);
    for (let i = 0; i < Math.abs(turn); i++) { const y = H * 0.56, a = W / 2 + Math.sign(turn) * Math.min(W * 0.3, 160), b2 = W / 2 - Math.sign(turn) * Math.min(W * 0.3, 160); await m.move(a, y); await m.down(); await roll(s, 320, async (t) => { const x = a + (b2 - a) * Math.min(1, (t + 40) / 320); await m.move(x, y); await dot(x, y, true); }); await m.up(); await dot(b2, y, false); await roll(s, 760); }
    await roll(s, 700); await tap(button("This one")); await roll(s, 500);
    if (FIRST[id]) { await roll(s, 900); await tap(button(FIRST[id])); }
    await auto(s, true); await p.waitForSelector(".soul__hold:enabled", { timeout: 25000 }); await auto(s, false); await roll(s, 1500);
    const [x, y] = await mid(p.locator(".soul__hold")); await dot(x, y, true); await m.move(x, y); await m.down(); await roll(s, 1600); await m.up(); await dot(x, y, false);
    await roll(s, 11000); // the moment, and the light it ends in
    await auto(s, true); await p.waitForSelector(".them__place", { timeout: 60000 }); for (let i = 0; i < 80 && !(await p.evaluate(() => document.querySelector(".them__place")?.style.getPropertyValue("--head"))); i++) await p.waitForTimeout(300);
    await auto(s, false); await roll(s, short ? 4000 : 9000); await s.c.close();
  },
  async all(screen) { const s = await open({ screen, link: linkOf("moon") }); await steady(s, 7000); await s.p.locator(".soul__quiet button").first().dispatchEvent("click"); await s.p.waitForTimeout(700); await snap(s, `all-${screen}`); await s.c.close(); },
  // Does each of them answer a browser, today?
  async data() {
    const s = await open({ link: linkOf("moon") }); await s.p.waitForTimeout(3000);
    for (const [id, config] of [["moon", {}], ["weather", { city: "London", at: "51.507,-0.128" }], ["wonder", { page: "Octopus" }], ["wonder", { page: "Black hole" }], ["sports", { team: "Arsenal" }], ["sports", { team: "Kansas City Chiefs" }], ["lights", {}], ["company", { symbol: "7974.T", name: "Nintendo" }], ["company", { symbol: "GRG.L", name: "Greggs" }], ["sea", { beach: "Newquay", at: "50.420,-5.110" }], ["sea", { beach: "Brighton", at: "50.800,-0.140" }], ["sea", { beach: "Nazaré", at: "39.605,-9.085" }], ["sea", { beach: "Bondi Beach", at: "-33.895,151.285" }], ["sea", { beach: "Malibu", at: "34.020,-118.690" }], ["sea", { beach: "Waikiki", at: "21.265,-157.835" }], ["station", {}], ["coin", { coin: "bitcoin", name: "Bitcoin" }], ["coin", { coin: "dogecoin", name: "Dogecoin" }], ["ground", {}], ["bigday", { what: "Last exam", date: "2027-01-15" }], ["game", {}]])
      console.log("DATA", id, JSON.stringify(await s.p.evaluate(async ([id, config]) => { const m = await import("/src/lib/moodSources.ts"), t = Date.now(); try { const { series, ...r } = await m.moodSourceById(id).resolve(config, { tokenId: 1207, gameRecord: { wins: 6, losses: 3, draws: 0 } }); return { ms: Date.now() - t, ...r, series: series?.length }; } catch (e) { return { failed: String(e) }; } }, [id, config])).slice(0, 420));
    for (const [id, q] of [["wonder", "stray k"], ["wonder", "suicide"], ["company", "ninten"], ["sea", "whitby"], ["weather", "glasg"], ["sports", "leeds"]]) console.log("FIND", id, q, JSON.stringify(await s.p.evaluate(async ([id, q]) => { const m = await import("/src/components/soul/souls.ts"); try { return await m.SOULS.find((x) => x.id === id).ask.find(q); } catch (e) { return String(e); } }, [id, q])).slice(0, 500));
    await s.c.close();
  },
};
for (const j of jobs) { const [what, ...a] = j.split(":"), t = Date.now(); await J[what](...a).catch((e) => console.log(j, "FAILED", e.message.slice(0, 400))); console.log(j, Math.round((Date.now() - t) / 1000), "s"); }
await b.close();
