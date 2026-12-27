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
  ["desk-new", D, "/?sky=dusk&visitor=1", { cute_tos_accepted_v1: "1" }], ["phone-new", P, "/?sky=dusk&visitor=1", { cute_tos_accepted_v1: "1" }], ["phone-day", P, "/?sky=day", seed(1034, 1)],
].filter(([n]) => !only || only.split(",").includes(n));
for (const [name, ctx, url, store, more] of jobs) {
  const c = await b.newContext(ctx); await c.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, store);
  const p = await c.newPage(); p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 200))); p.on("requestfailed", (r) => /fini-assets|hero\//.test(r.url()) && console.log("FAILED", r.url()));
  const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 }); console.log(n); };
  await p.goto(at + url); await p.waitForSelector("canvas").catch(() => {}); await p.waitForLoadState("networkidle", { timeout: +(process.env.IDLE ?? 40000) }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 9000)); await shot(name);
  if (more) for (const s of [".home-team", ".home-games", ".fini-shop"]) { await p.locator(s).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY)); await p.waitForLoadState("networkidle", { timeout: +(process.env.IDLE ?? 25000) }).catch(() => {}); await p.waitForTimeout(+(process.env.WAIT ?? 9000)); await shot(name + s.replace(".", "-")); }
  await c.close();
}
await b.close();
