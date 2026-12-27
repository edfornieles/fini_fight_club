// Temporary: photographs the home page.
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.env.OUT ?? "shots", at = "http://localhost:5199"; fs.mkdirSync(out, { recursive: true });
const only = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const now = Date.now(), chat = [["assistant", "Back already? I'd only just sat down."], ["user", "got my mock results. not great"], ["assistant", "Ah. That's a rubbish feeling. Which one's bugging you?"], ["user", "maths, obviously"], ["assistant", "Maths started it. Moan first, or make a plan?"]].map(([role, text], i) => ({ role, text, at: now - 60000 + i }));
const seed = (bud, talk) => ({ "fini.account.active": "guest", "fini.account.guest.v1": JSON.stringify({ hand: [1207, 1083, 1095, 1068, 121, 1077, 1034, 1004, 1029, 1052], starters: [bud, ...[1083, 1095, 1068].filter((x) => x !== bud)].slice(0, 3), bench: [1068, 121, 1034].filter((x) => x !== bud), stars: 683 }), "fini.account.guest.bestBud": String(bud), cute_tos_accepted_v1: "1", "fini-mood-links-v1": JSON.stringify({ state: { linksByToken: { [bud]: { sourceId: "weather", config: { city: "Leeds" } } } }, version: 0 }), ...(talk ? { "fini.account.guest.chatmemory": JSON.stringify({ [bud]: { lines: chat, facts: [] } }) } : {}) });
const D = { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5 }, P = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const jobs = [
  ["desk-dusk", D, "/?sky=dusk", seed(1207, 1), 1], ["desk-day", D, "/?sky=day", seed(1207, 0)], ["desk-night", D, "/?sky=night", seed(1068, 1)],
  ["phone-dusk", P, "/?sky=dusk", seed(1207, 1), 1], ["phone-night", P, "/?sky=night", seed(1068, 0)],
["phone-day", P, "/?sky=day", seed(1034, 1)],
].filter(([n]) => !only || only.split(",").includes(n));
for (const [name, ctx, url, store, more] of jobs) {
  const c = await b.newContext(ctx); await c.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, store);
  const p = await c.newPage(); p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 200))); p.on("requestfailed", (r) => /fini-assets|hero\//.test(r.url()) && console.log("FAILED", r.url()));
  const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); console.log(n); };
  await p.goto(at + url); await p.waitForSelector("canvas").catch(() => {}); await p.waitForLoadState("networkidle", { timeout: +(process.env.IDLE ?? 40000) }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 9000)); await shot(name);
  if (more) for (const s of [".home-team", ".home-games", ".fini-shop"]) { await p.locator(s).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY)); await p.waitForLoadState("networkidle", { timeout: +(process.env.IDLE ?? 25000) }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 9000)); await shot(name + s.replace(".", "-")); }
  await c.close();
}
if (/start|collection|play/.test(only ?? "")) {
  const [n, page] = only.split("-"), c = await b.newContext(n === "desk" ? D : P);
  await c.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, { ...seed(1207, 1), "fini.account.guest.v1": JSON.stringify({ hand: [1207, 1083, 1095, 1068, 121, 1077, 1034, 1004, 1029, 1052], starters: [1207, 1083, 1095], bench: [1068, 121, 1034, 1077, 1004], stars: 683 }) });
  const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
  const settle = async (ms) => { await p.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(ms); };
  const shot = async (k) => { await p.screenshot({ path: `${out}/${n}-${page}-${k}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); console.log(n, k); };
  await p.goto(`${at}/${page}`); await settle(9000); await shot(1);
  for (let i = 2; i <= (page === "play" ? 1 : n === "desk" ? 3 : 4); i++) { await p.evaluate((y) => window.scrollTo(0, innerHeight * y), (i - 1) * 0.88); await settle(7000); await shot(i); }
  if (page === "collection") {
    await p.evaluate(() => window.scrollTo(0, 0)); await p.click(".pack-band__words .fb-button"); await settle(6000); await shot("open-1");
    await p.click(".pack-open .fb-button"); await p.waitForTimeout(900); await shot("open-2"); await p.waitForSelector(".pack-open .home-pick .fb-button:enabled:has-text('Bring')", { timeout: 90000 }); await p.waitForTimeout(2500); await shot("open-3");
  }
  await c.close();
}
if (!only || only.includes("rip")) {
  const c = await b.newContext({ viewport: { width: 860, height: 820 } }), p = await c.newPage();
  await p.goto(at + "/scripts/pack-art.html"); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(8000);
  await p.screenshot({ path: `${out}/pack-art.png`, omitBackground: true }); await c.close();
  fs.mkdirSync("public/pack", { recursive: true }); fs.copyFileSync(`${out}/pack-art.png`, "public/pack/finiboos.webp");
  for (const [n, ctx] of [["desk", D], ["phone", P]]) {
    if (!only?.includes(n) && only !== "rip") continue;
    const c = await b.newContext(ctx), p = await c.newPage(); p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
    const shot = async (k) => { await p.screenshot({ path: `${out}/${n}-rip-${k}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); console.log(n, k); };
    await p.goto(at + "/?sky=dusk"); await p.waitForSelector("canvas"); await p.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(6000); await shot("1-sealed");
    const v = ctx.viewport; await p.mouse.click(v.width * (n === "desk" ? 0.69 : 0.5), v.height * (n === "desk" ? 0.45 : 0.6));
    await p.waitForTimeout(500); await shot("2-ripping"); await p.waitForSelector(".home-pick"); await p.waitForTimeout(1500); await shot("3-first");
    await p.waitForSelector(".home-pick .fb-button:enabled", { timeout: 90000 }); await p.waitForTimeout(2500); await shot("4-all");
    await p.click(".home-pick__names button:nth-child(3)"); await p.waitForTimeout(1500); await p.click(".home-pick .fb-button"); await p.waitForTimeout(4000); await shot("5-name");
    await p.click(".home-name .fb-button"); await p.waitForTimeout(4000); await shot("6-home"); await c.close();
  }
}
await b.close();
