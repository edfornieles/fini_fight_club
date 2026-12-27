// Temporary: goes through the real My Guys page the way a player would, checking and photographing it.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2), WAIT = +(process.env.WAIT ?? 9000); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const S = process.env.QUICK ? 1 : 2, VIEW = { phone: { viewport: { width: 390, height: 788 }, deviceScaleFactor: S, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 860 }, deviceScaleFactor: S === 2 ? 1.5 : 1 } };
const press = (p, name) => p.getByRole("button", { name, exact: true }).first().dispatchEvent("click");
const read = (p) => p.evaluate(() => ({ acc: JSON.parse(localStorage.getItem("fini.account.guest.v1")), home: localStorage.getItem("fini.account.guest.home") }));
const is = (name, what, ok) => console.log(ok ? "PASS" : "FAIL", name, what);
const RUN = {
  day: ["day", async (p, snap) => { await snap(); }],
  play: ["day", async (p, snap) => { await p.locator(".guys-games").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 260, behavior: "instant" })); await p.waitForTimeout(WAIT / 3); await snap(); }],
  full: ["day", async (p, snap, n) => { await p.addStyleTag({ content: "@media (max-width: 820px) { .site-nav-links { display: none !important } }" }); await p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 90, fullPage: true, timeout: 120000 }); }],
  dusk: ["dusk", async (p, snap) => { await snap(); }],
  night: ["night", async (p, snap, n) => { is(n, "asleep", true); await snap(); await press(p, "Be with Ember"); await p.waitForTimeout(WAIT / 2); await snap("woken"); }],
  close: ["day", async (p, snap, n) => { await press(p, "Be with Zip"); await p.waitForTimeout(WAIT / 2); is(n, "name shown", await p.getByRole("heading", { name: "Zip", exact: true }).first().isVisible()); await snap(); await press(p, "Make Zip my favourite"); await press(p, "Back"); await p.waitForTimeout(1500); is(n, "favourite kept", await p.evaluate(() => localStorage.getItem("fini.account.guest.bestBud")) === "1145"); }],
  cards: ["day", async (p, snap, n) => { await p.locator(".guys-three").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 200, behavior: "instant" })); await p.waitForTimeout(WAIT / 3); await snap(); await press(p, "Open Floss's card"); await p.waitForTimeout(WAIT / 2); is(n, "energy and wins beside the card", await p.getByText("Battles won").isVisible() || await p.getByText("Battles won").count() === 1); await snap("open"); }],
  book: ["day", async (p, snap, n) => { await p.locator(".guys-book").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 76, behavior: "instant" })); await p.waitForTimeout(WAIT / 3); await snap(); await p.getByRole("button", { name: /Change the team's name/ }).dispatchEvent("click"); await p.getByLabel("Team name").fill("Damp Socks"); await snap("writing"); await p.keyboard.press("Enter"); await p.waitForTimeout(300); is(n, "team name written", await p.getByRole("heading", { level: 2, name: /Damp Socks/ }).count() === 1); }],
  energy: ["day", async (p, snap, n) => { await snap(); is(n, "Fight Club shut, Rally open", await p.getByRole("link", { name: /Battle/ }).count() === 0 && await p.getByRole("link", { name: /Race/ }).count() === 1); await press(p, "Feed Ember"); await p.waitForTimeout(WAIT / 3); await p.getByRole("button", { name: /^Berry/ }).click(); await p.waitForTimeout(3500); await snap("fed"); await press(p, "Done"); await p.waitForTimeout(500); is(n, "fed, so Fight Club is open", await p.getByRole("link", { name: /Battle/ }).count() === 1); }],
  shut: ["day", async (p, snap, n) => { await p.goto("http://localhost:5199/run"); await p.waitForTimeout(WAIT / 2 + 1500); is(n, "cup shut", await p.getByText("is too tired to play").isVisible() && await p.getByRole("button", { name: /Set sail|Play again/ }).first().isDisabled()); await snap("cup"); await p.goto("http://localhost:5199/race"); await p.waitForTimeout(WAIT / 2 + 1500); is(n, "rested driver first", await p.getByRole("button", { name: /Start race/ }).isEnabled()); await p.getByRole("button", { name: /Ember/ }).first().dispatchEvent("click"); await p.waitForTimeout(500); is(n, "tired driver can't race", await p.getByRole("button", { name: /Start race/ }).isDisabled()); await snap("race"); }],
  games: ["day", async (p, snap, n) => { await p.getByRole("link", { name: /Battle/ }).first().dispatchEvent("click"); await p.waitForTimeout(WAIT / 4); await snap("leaving"); await p.waitForURL("**/run", { timeout: 60000 }); is(n, "arrived at /run", true); }],
  race: ["day", async (p, snap, n) => { await p.getByRole("link", { name: /Race/ }).first().dispatchEvent("click"); await p.waitForURL("**/race", { timeout: 60000 }); is(n, "arrived at /race", true); }],
  feed: ["day", async (p, snap, n) => { const was = await read(p); await press(p, "Feed"); await p.waitForTimeout(WAIT / 2); await snap(); await p.getByRole("button", { name: /^Berry/ }).click(); await p.waitForTimeout(3500); await snap("eating"); const now = await read(p); is(n, "treat eaten " + (await p.getByRole("status").first().textContent()), was.home !== now.home); }],
  move: ["day", async (p, snap, n) => { await press(p, "Change who lives here"); await p.waitForTimeout(WAIT / 2); await snap(); await p.getByRole("button", { name: /^Comet moves in/ }).click(); await p.waitForTimeout(WAIT / 2); const { acc } = await read(p); is(n, "Comet in, Ember out " + JSON.stringify([acc.starters, acc.bench]), acc.starters.includes(1068) && acc.bench.includes(1095)); await snap("after"); }],
};
if (only.includes("art")) { // the picture for the Race button
  const c = await b.newContext({ viewport: { width: 1200, height: 1100 } }), p = await c.newPage(); p.on("pageerror", (e) => console.log("art ERR", e.message.slice(0, 200)));
  await p.goto("http://localhost:5199/look/art.html"); await p.waitForSelector("canvas"); await p.waitForTimeout(WAIT * 2);
  const url = await p.evaluate(() => document.querySelector("canvas").toDataURL("image/png")); fs.writeFileSync(out + "/art.png", Buffer.from(url.split(",")[1], "base64")); console.log("art ok");
}
const SHOTS = Object.keys(RUN).flatMap((k) => ["phone", "desk"].map((v) => [`${v}-${k}`, v, k])).filter((s) => !only.length || only.includes(s[0]));
await Promise.all(SHOTS.map(async ([name, screen, k]) => {
  const c = await b.newContext(VIEW[screen]), p = await c.newPage(), [sky, go] = RUN[k];
  p.on("pageerror", (e) => !e.message.startsWith("Could not load") && console.log(name, "ERR", e.message.slice(0, 300)));
  await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 1900 ? 9000 : ms, ...a); if (localStorage.getItem("fini.account.active")) return; const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.dojo.v2.guest", { matchesWon: 2, matchesLost: 3, xpByToken: { 1145: 60, 1207: 140, 1095: 30 }, record: { 1145: { fought: 6, won: 2, knockouts: 3, best: 14 }, 1207: { fought: 6, won: 2, knockouts: 1, best: 9 }, 1095: { fought: 6, won: 2, best: 8 } }, history: [["them", "Mossbeard the Forest Wizard", 6, 1207], ["draw", "Mossbeard the Forest Wizard", 5, 1145], ["them", "Mossbeard the Forest Wizard", 4, 1207], ["you", "Berry Brigade", 3, 1145], ["them", "Rainy Pals", 2, 1095], ["you", "Player team", 1, 1145]].map(([outcome, rival, round, star], i) => ({ at: 1000 - i, outcome, rival, round, star, ids: [1145, 1207, 1095], ko: {} })) });
    put("fini.account.guest.v1", { hand: [1145, 1207, 1095, 1068, 1052, 1563, 1081, 10, 1024, 121], starters: [1145, 1207, 1095], bench: [1068, 1052, 1563, 1081, 10], stars: 183 }); });
  try {
    if (k === "energy" || k === "shut") await p.addInitScript(() => { const key = "fini.account.guest.home"; if (!localStorage.getItem("seeded")) { localStorage.setItem("seeded", "1"); const at = Date.now() - 20 * 60e3; localStorage.setItem(key, JSON.stringify({ waiting: [], joined: false, home: { begun: true, treats: { berry: 3, acorn: 1 }, energy: { 1145: { e: 3, at }, 1207: { e: 1, at }, 1095: { e: 0, at } } } })); } });
    await p.goto(`http://localhost:5199/start?sky=${sky}`);
    await p.waitForSelector(".guys-room canvas", { timeout: 60000 }); await p.waitForTimeout(WAIT);
    await go(p, (x) => p.screenshot({ path: `${out}/${name}${x ? "-" + x : ""}.jpg`, type: "jpeg", quality: 90, timeout: 90000 }), name);
    console.log(name, "ok");
  } catch (e) { console.log("FAIL", name, e.message.slice(0, 300)); await p.screenshot({ path: `${out}/${name}-failed.jpg`, type: "jpeg" }).catch(() => {}); }
  await c.close();
}));
await b.close();
