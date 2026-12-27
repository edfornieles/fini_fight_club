// Temporary: pictures of the new My Guys. DUMMY=1 where the real models can't be reached.
import { chromium } from "playwright"; import fs from "node:fs";
const out = process.env.OUT ?? "look/out", only = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const S = process.env.DUMMY ? 1 : 2, VIEW = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: S, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1440, height: 860 }, deviceScaleFactor: S === 2 ? 1.5 : 1 } };
const night = "sky=night&asleep=0,2&says=Shh. They've only just gone off.&head=Keep your voice down&line=Zip and Ember are asleep.", ember = "sky=day&pick=2&says=I could eat.&line=A bit tired. One treat should do it.";
const SHOTS = [["phone-day", "phone", "sky=day"], ["phone-dusk", "phone", "sky=dusk&says=Stay for a bit.&head=Good evening&line=They won one today. You missed the dancing."], ["phone-night", "phone", night], ["phone-pick", "phone", ember], ["phone-swap", "phone", "sky=day&swap=1"], ["phone-below", "phone", "sky=day", 1], ["desk-day", "desk", "sky=day&post=1&talk=0&says=There you are. We saved you a spot."], ["desk-night", "desk", night], ["desk-below", "desk", "sky=day", 1]].filter((s) => !only.length || only.includes(s[0]));
await Promise.all(SHOTS.map(async ([name, screen, query, below]) => {
  const c = await b.newContext(VIEW[screen]), p = await c.newPage();
  p.on("pageerror", (e) => console.log(name, "ERR", e.message.slice(0, 300))); p.on("console", (m) => m.type() === "error" && console.log(name, "LOG", m.text().slice(0, 200)));
  await p.addInitScript(() => { const put = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); put("cute_tos_accepted_v1", "1"); put("fini.account.active", "guest"); put("fini.account.guest.v1", { hand: [1207, 1145, 1095], starters: [1207, 1145, 1095], bench: [], stars: 183 }); });
  await p.goto(`http://localhost:5199/guys-mock?${encodeURI(query)}${process.env.DUMMY ? "&dummy=1" : ""}`);
  await p.waitForFunction(() => window.__ready >= 3, null, { timeout: 90000 }).catch(() => console.log(name, "not everyone came"));
  await p.waitForTimeout(+(process.env.WAIT ?? 9000));
  if (below) await p.locator(".gm-below").screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88, timeout: 90000 });
  else await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90, timeout: 90000 });
  console.log(name, "ok"); await c.close();
}));
await b.close();
