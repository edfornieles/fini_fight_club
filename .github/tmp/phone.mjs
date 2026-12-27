// the whole simulated phone, as one page from disk
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1000, height: 880 } });
p.on("pageerror", (e) => console.log("page:", e.message)); p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 200))); p.on("worker", (w) => console.log("worker", w.url().slice(0, 30)));
await p.addInitScript(() => {}); await p.goto("file://" + process.cwd() + "/widget/dist/finiboo-phone.html?demo=1"); await p.waitForTimeout(8000); await p.screenshot({ path: "shots/phone-0.jpg", type: "jpeg", quality: 85 });
const press = async (n) => { const x = p.locator(".beside").getByRole("button", { name: n, exact: true }); console.log(n, await x.count()); if (await x.count()) await x.first().click(); };
let i = 0; for (const [town, sky, time] of [["London", "Rain", "Evening"], ["Paris", "Clear", "Sunset"], ["New York", "Snow", "Midday"], ["Berlin", "Wind", "Morning"], ["Shanghai", "Fog", "Evening"], ["Los Angeles", "Hot", "Midday"], ["Tokyo", "Storm", "Evening"], ["Brighton", "Clear", "Golden hour"], ["Innsbruck", "Frost", "Morning"], ["York", "Day 6 of rain", "Sunset"]]) { await press(sky); await press(town); await press(time); await p.waitForTimeout(14000); await p.screenshot({ path: `shots/phone-${++i}-${town.replace(" ", "")}.jpg`, type: "jpeg", quality: 85, timeout: 90000 }); }
await b.close();
