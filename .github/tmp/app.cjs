const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 880 }, deviceScaleFactor: 2 })).newPage(), shot = (n) => p.screenshot({ path: `/tmp/out/desk-${n}.jpg`, type: "jpeg", quality: 85, timeout: 90000 });
  p.on("pageerror", (e) => console.log("PAGEERR", e.message));
  const step = async (n, f) => { try { await f(); await shot(n); } catch (e) { console.log("ERR", n, e.message.slice(0, 300)); } };
  await p.goto("http://localhost:5199/?desk");
  await step("1", async () => { await p.waitForSelector(".pat img", { timeout: 90000 }); await p.waitForTimeout(100000); });
  await step("2", async () => { await p.click('.wbtn[aria-label="Choose another Fini"]'); await p.waitForTimeout(1500); });
  await step("3", async () => { await p.click(".picker button:nth-child(2)"); await p.click("text=Wide"); await p.waitForTimeout(3000); });
  await step("4", async () => { await p.click("text=Big"); await p.click('.wbtn[aria-label="Choose another Fini"]'); await p.click(".picker button:nth-child(1)"); await p.click("text=Skip to its adventure"); await p.click("text=Skip to it coming home"); await p.waitForTimeout(3000); });
  await b.close();
})();
