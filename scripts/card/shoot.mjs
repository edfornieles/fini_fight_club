import { chromium } from "playwright"; import fs from "node:fs";
const out = "shots"; fs.mkdirSync(out + "/f", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const at = "http://localhost:5199/scripts/card/card.html", what = process.argv[2];
if (what !== "film") { const p = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 }); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.goto(at); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(what ? 9000 : 5000); await p.screenshot({ path: out + "/card.jpg", type: "jpeg", quality: 90, timeout: 120000 }); }
if (what) {
  const p = await b.newPage({ viewport: { width: 640, height: 800 }, deviceScaleFactor: 1.5 }); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.goto(at + "?film"); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(9000);
  const N = +(process.env.N ?? 180), ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  for (let i = 0; i < N; i++) { const t = (i / N) * 7.2, flip = ease((t - 3.3) / 0.8) + ease((t - 6.2) / 0.8), k = Math.min(1, t * 3, (7.2 - t) * 3);
    await p.evaluate(([t, rx, ry, flip]) => { const s = document.querySelector(".fcard").style; s.setProperty("--rx", rx); s.setProperty("--ry", ry); s.setProperty("--flip", flip); window.step(t); }, [t + 1, Math.sin(t * 2.1) * k, Math.sin(t * 1.4 + 0.6) * 0.7 * k, flip]);
    await p.screenshot({ path: `${out}/f/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92, timeout: 120000 }); }
}
await b.close();
