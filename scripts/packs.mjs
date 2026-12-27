import { chromium } from "playwright";
const out = process.argv[2], wait = +(process.env.WAIT ?? 15000), b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [n, o] of [["desk", { viewport: { width: 1280, height: 800 } }], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  const p = await b.newPage(o), shot = (i) => p.screenshot({ path: `${out}/pack-${n}-${i}.png`, timeout: 120000 });
  await p.addInitScript(() => localStorage.setItem("cute_tos_accepted_v1", "1"));
  await p.goto("http://localhost:5199/"); await p.waitForTimeout(wait);
  await p.locator(".home-hero__key").dispatchEvent("click", {}, { timeout: 60000 }); await p.waitForTimeout(wait); await shot(1);
  for (let i = 0; i < 5; i++) { const go = p.locator(".home-pick button.fb-button").first(); if (!(await go.count())) break; if ((await go.textContent()).includes("over")) await go.dispatchEvent("click"); await p.waitForTimeout(wait * 0.6); if (i === 0 || i === 4) await shot(i + 2); }
  await p.close();
}
await b.close();
