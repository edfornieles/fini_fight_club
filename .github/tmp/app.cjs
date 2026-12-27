const { chromium } = require("playwright");
const ids = [1077, 1068, 1046, 1095, 1003], m = Math.floor(Date.now() / 60000);
const base = (source, more = {}) => ({ adult: true, finis: ids, favourite: 1077, met: m - 4320, unwrapped: Math.floor(m / 1440), finds: ["pond", "duck", "robot", "goal"], out: ["pond", "duck"], best: 60, ball: "beach", links: Object.fromEntries(ids.map((i) => [i, { source, config: { label: "Leeds" } }])), ...more });
const jobs = {
  win: [base("football"), async (p) => p.waitForSelector(".theirs", { timeout: 40000 }).catch(() => {})],
  rain: [base("weather"), async (p) => p.waitForTimeout(4000)],
  gift: [base("weather", { unwrapped: 0, finds: ["pond"], out: ["pond"] }), async (p) => { await p.click("text=See what"); await p.waitForTimeout(4000); }],
  play: [base("daylight", { out: [] }), async (p) => { await p.click(".dock >> text=Play"); await p.waitForTimeout(4000); const c = "c=document.querySelector('canvas'),e=(t,y)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:126,clientY:y,pointerId:1,buttons:1}))"; await p.evaluate(`(async()=>{const ${c};e('pointerdown',536);await new Promise(r=>setTimeout(r,30));e('pointermove',470)})()`); await p.waitForTimeout(500); }],
  finds: [base("steam", { finds: ["pond", "duck", "robot", "goal", "arcade", "trophy", "campfire", "gnome", "cake", "igloo", "rocket", "tent"] }), async (p) => { await p.click(".trip"); await p.waitForTimeout(5000); }],
  chess: [base("chess", { out: ["robot", "arcade", "tent"] }), async (p) => p.waitForTimeout(3000)],
};
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const [name, [state, act]] of Object.entries(jobs)) try {
    const x = await b.newContext({ viewport: { width: 393, height: 830 }, deviceScaleFactor: 2 }), p = await x.newPage();
    p.on("pageerror", (e) => console.log("PAGEERR", name, e.message));
    await p.addInitScript((s) => localStorage.setItem("fini", s), JSON.stringify(state));
    await p.goto("http://localhost:5199/");
    await p.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 90000 });
    await p.waitForTimeout(6000);
    await act(p);
    await p.addStyleTag({ content: ".demo{display:none}" });
    await p.screenshot({ path: `/tmp/out/app-${name}.jpg`, type: "jpeg", quality: 85, timeout: 90000 });
    await x.close();
  } catch (e) { console.log("ERR", name, e.message); }
  await b.close();
})();
