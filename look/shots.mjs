// Temporary: photographs the new Finiboo page. STANDIN=file.glb where the real models can't be reached.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const day = (h) => `2026-12-28T${h}:00Z`;
const week = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10));
const links = { 112: ["weather", { city: "London" }], 1207: ["weather", { city: "London" }], 1145: ["weather", { city: "Lapland" }], 1081: ["sports", { team: "Manchester United" }] };
const VIEW = { small: { viewport: { width: 375, height: 548 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, tiny: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, mid: { viewport: { width: 1210, height: 760 }, deviceScaleFactor: 1 }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };
const SHOTS = [
  // name, screen, who, hour, weather code, what to do
  ["phone-rain", "phone", 1207, "12:30", 63], ["phone-snow", "phone", 1145, "12:30", 73], ["phone-football", "phone", 1081, "12:30", 0], ["phone-plain", "phone", 1052, "12:30", 0],
  ["phone-feed", "phone", 1207, "12:30", 0, "Feed"], ["phone-play", "phone", 1207, "12:30", 0, "Play ball"], ["phone-night", "phone", 1207, "02:00", 0], ["phone-about", "phone", 1207, "12:30", 63, "about"],
  ["phone-chat", "phone", 1081, "12:30", 0, "chat"], ["phone-chat-small", "tiny", 1081, "12:30", 0, "chat"], ["mid-chat", "mid", 1207, "12:30", 0, "chat"], ["phone-home-chat", "phone", "", "12:30", 0, "chat"], ["desk-home-chat", "desk", "", "12:30", 0, "chat"],
  ["type-them", "phone", 1081, "12:30", 0, "type"], ["type-small", "small", 1081, "12:30", 0, "type"], ["type-home", "phone", "", "12:30", 0, "type"], ["type-home-small", "small", "", "12:30", 0, "type"],
  ["phone-whole", "phone", 1081, "12:30", 0, "whole"], ["narrow-whole", "tiny", 1081, "12:30", 0, "whole"], ["desk-whole", "desk", 1081, "12:30", 0, "whole"],
  ["desk-stars", "desk", 1207, "20:30", 0], ["phone-stars", "phone", 1207, "20:30", 0], ["desk-sun", "desk", 1207, "12:30", 0], ["desk-night-chat", "desk", 1207, "20:30", 0, "chat"], ["desk-tall", "desk", 1, "12:30", 0], ["desk-small", "desk", 112, "20:30", 0],["phone-small", "phone", 112, "12:30", 0],
  ["phone-stranger", "phone", 1095, "12:30", 0],
  ["desk-rain", "desk", 1207, "12:30", 63], ["desk-plain", "desk", 1052, "12:30", 0], ["desk-football", "desk", 1081, "12:30", 0], ["desk-feed", "desk", 1207, "12:30", 0, "Feed"], ["desk-about", "desk", 1207, "12:30", 63, "about"],
].filter((s) => !only.length || only.includes(s[0]));
const shoot = async ([name, screen, id, hour, code, act]) => {
  const c = await b.newContext({ ...VIEW[screen], timezoneId: "UTC", locale: "en-GB" }), p = await c.newPage();
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 300)));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) console.log(name, "LOG", m.text().slice(0, 300)); });
  await p.addInitScript(([links]) => {
    if (localStorage.getItem("fini.account.active")) return;
    const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
    put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.bestBud", "1081");
    put("fini.account.guest.v1", { hand: [1207, 1563, 1081, 1145, 121, 1052, 10, 1095, 1030, 1029], starters: [1207, 1145, 1081], bench: [1563, 121, 1052, 10], stars: 300 });
    put("fini.account.guest.diary", [["2026-12-27T20:00Z", "We lost to Player team. It's okay. Next time I'll try even harder."], ["2026-12-27T18:00Z", "We beat Player team together. I think I'm getting braver."], ["2026-12-23T18:00Z", "You gave me a strawberry at the offering tray. Yum!"]].map(([d, text]) => ({ at: Date.parse(d), icon: "", text })));
    put("fini.account.guest.friendship", { care: { 1207: 9, 1081: 9 } });
    put("fini.account.guest.energy", { energy: {}, pantry: { berry: 3, acorn: 2, honey: 1, chili: 1 }, gear: {}, equipped: {}, budGiftDay: "2026-12-28" }); put("fini.woke.1207", new Date().toDateString());
    put("fini-mood-links-v1", { state: { linksByToken: Object.fromEntries(Object.entries(links).map(([k, [sourceId, config]]) => [k, { sourceId, config }])) }, version: 0 });
  }, [links]);
  if (process.env.STANDIN) await p.route(/\/characters\/\d+\.glb/, (r) => r.fulfill({ path: process.env.STANDIN, contentType: "model/gltf-binary" }));
  await p.route(/geocoding-api/, (r) => { const q = new URL(r.request().url()).searchParams.get("name"); return r.fulfill({ json: { results: [q === "London" ? { name: q, latitude: 51.5, longitude: -0.13 } : { name: q, latitude: 67.9, longitude: 23.7 }] } }); });
  await p.route(/\/\/api\.open-meteo\.com/, (r) => r.fulfill({ json: { current: { temperature_2m: code === 73 ? -4 : 9, weather_code: code, is_day: hour > "08" && hour < "17" ? 1 : 0, wind_speed_10m: 8, wind_gusts_10m: 14 }, daily: { time: week, weather_code: [3, 61, 63, 2, 0, 45, code], temperature_2m_max: [8, 9, 10, 7, 6, 8, 9] } } }));
  const game = { idEvent: "1", strTimestamp: "2026-12-26T15:00:00", strHomeTeam: "Manchester United", strAwayTeam: "Leeds United", intHomeScore: "2", intAwayScore: "1", dateEvent: "2026-12-26", strSport: "Soccer" };
  await p.route(/\/api\/sports|thesportsdb/, (r) => { const u = r.request().url(); return r.fulfill({ json: /searchteams/.test(u) ? { teams: [{ idTeam: "9", strTeam: "Manchester United", strColour1: "#DA291C", strColour2: "#FBE122", strSport: "Soccer" }] } : /eventslast/.test(u) ? { results: [game] } : /thesportsdb/.test(u) ? { events: [] } : { team: { idTeam: "9", strTeam: "Manchester United", strColour1: "#DA291C", strColour2: "#FBE122", strSport: "Soccer" }, results: [game], next: null } }); });
  await p.route(/supabase\.co/, (r) => r.abort()); await p.route(/api\/bud-chat/, (r) => r.fulfill({ json: { text: "Don't talk to me about it. We won 2–1 on the 26th, and I'm still not sure I got over it. Next up is Nottingham Forest, so I've packed the scarf.", remember: null } }));
  await p.clock.install({ time: new Date(day(hour)) });
  const began = Date.now(); await p.goto(`${process.env.AT ?? "http://localhost:5199"}/${id && `fini/${id}`}`);
  // Drawn in software, some of them take a second a frame, so the page's clock is stepped by hand.
  await p.clock.pauseAt(new Date(+new Date(day(hour)) + 30000)).catch(() => {});
  const step = async (n, ms = 60) => { for (let i = 0; i < n; i++) { await p.clock.runFor(ms / 2); await p.waitForTimeout(20); } };
  const here = () => p.evaluate(() => !!(document.querySelector(".them__place") ? document.querySelector(".them__place").style.getPropertyValue("--head") : document.querySelector(".home-says p")));
  for (let i = 0; i < 150 && !(await here()); i++) { await p.clock.runFor(17); await p.waitForTimeout(400); }
  if (!(await here())) console.log(name, "nobody came");
  await step(+(process.env.FRAMES ?? 60));
  if (act && !["about", "chat", "whole", "type"].includes(act)) { await p.getByRole("button", { name: act }).dispatchEvent("click"); await step(40); }
  if (act === "chat") {
    await p.evaluate(async () => (await import("/src/state/accountStore.ts")).useAccount.setState({ email: "a@example.com" })); await step(4);
    await p.fill(".home-chat input", "How are we doing?"); await p.press(".home-chat input", "Enter"); await step(6);
    const see = () => p.evaluate(() => { const r = document.querySelector(".home-says p")?.getBoundingClientRect(), l = [...document.querySelectorAll("a[href='/'],a[href='/#']")][0]?.getBoundingClientRect(); return `${document.querySelector(".home-says p")?.textContent} [${[r?.left, r?.top, r?.right, r?.bottom].map(Math.round)}] menu ${Math.round(l?.bottom)} star ${Math.round(document.querySelector(".them__fav")?.getBoundingClientRect().left)}`; });
    console.log(name, "1", await see()); await p.locator('.home-told [aria-label="Next"]').dispatchEvent("click"); await step(8); console.log(name, "2", await see());
    if (process.env.HOLD) { await p.locator('.home-told [aria-label="Back"]').dispatchEvent("click"); await step(1, 11000); console.log(name, "waits", (await see()).slice(0, 30)); await p.locator('.home-told [aria-label="Next"]').dispatchEvent("click"); await step(2, 11000); console.log(name, "last", await see()); }
  }
  if (act === "type") {
    await p.evaluate(async () => (await import("/src/state/accountStore.ts")).useAccount.setState({ email: "a@example.com" })); await step(4);
    const kb = (h, pan = 0) => p.evaluate(([h, pan]) => { const v = visualViewport; Object.defineProperty(v, "height", { configurable: true, get: () => innerHeight - h }); Object.defineProperty(v, "offsetTop", { configurable: true, get: () => pan });
      document.getElementById("kb")?.remove(); if (h) { const k = document.createElement("div"); k.id = "kb"; k.style.cssText = `position:fixed;z-index:9999;left:0;right:0;bottom:0;height:${h - pan}px;background:#d1d3da;border-radius:22px 22px 0 0;pointer-events:none`; document.body.append(k); } v.dispatchEvent(new Event("resize")); }, [h, pan]);
    const at = () => p.evaluate(() => { const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && [b.top, b.bottom].map(Math.round); }; const h = document.querySelector(".home-hero"); return JSON.stringify({ y: scrollY, typing: h.dataset.typing, page: document.documentElement.scrollHeight, hero: r(".home-hero"), pic: r(".home-scene"), chat: r(".home-chat"), says: r(".home-says p"), nav: r(".site-nav-links"), focus: document.activeElement.tagName, head: h.style.getPropertyValue("--head") }); });
    const K = screen === "small" ? 260 : 380;
    await p.evaluate(() => scrollTo(0, 30)); console.log(name, "before", await at());
    await p.tap(".home-chat input"); await kb(K); await step(12); await p.keyboard.type("Hey"); console.log(name, "typing", await at());
    await p.screenshot({ path: `${out}/${name}-typing.jpg`, type: "jpeg", quality: 88, timeout: 150000 });
    await p.tap('.home-chat button[type="submit"]'); await step(8); console.log(name, "reply", await at());
    await p.screenshot({ path: `${out}/${name}-reply.jpg`, type: "jpeg", quality: 88, timeout: 150000 });
    await p.locator('.home-told [aria-label="Next"]').tap().catch(() => {}); await step(3); console.log(name, "next", await at());
    await kb(K, 40); await step(2); console.log(name, "panned", await at()); await kb(0); await step(6); console.log(name, "keyboard down, still in the box", await at());
    await p.tap(".home-chat input"); await kb(K); await step(3); console.log(name, "again", await at());
    await p.evaluate(() => document.activeElement.blur()); await kb(0); await step(8); console.log(name, "after", await at());
    await p.tap(".home-chat input"); await step(50); console.log(name, "real keyboard", await at()); await p.evaluate(() => document.activeElement.blur()); await step(3);
  }
  if (act === "about") await p.evaluate(() => document.getElementById("about").scrollIntoView());
  await (act === "about" ? p.locator(".them__about") : p).screenshot({ fullPage: act === "whole" || undefined, path: `${out}/${name}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
  console.log(Math.round((Date.now() - began) / 1000), name, await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector(".them__place")?.style.cssText].join(" "))); await c.close();
};
const todo = [...SHOTS]; await Promise.all(Array.from({ length: +(process.env.AT_ONCE ?? 2) }, async () => { while (todo.length) { const s = todo.shift(); await shoot(s).catch((e) => console.log(s[0], "FAILED", e.message.slice(0, 300))); } }));
await b.close();
if (!process.env.STANDIN) for (const id of new Set(SHOTS.map((x) => x[2]))) {
  const g = Buffer.from(await (await fetch(`http://localhost:5199/fini-assets/characters/${id}.glb`)).arrayBuffer()), j = JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)));
  console.log("MODEL", id, (g.length / 1e6).toFixed(1), "MB", Math.round(j.meshes.flatMap((m) => m.primitives).reduce((n, q) => n + (j.accessors[q.indices]?.count ?? 0) / 3, 0)), "triangles");
}
// again
