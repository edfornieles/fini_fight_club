// after the new look
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), live = process.env.LIVE;
  const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2, timezoneId: "Europe/London" });
  p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("requestfailed", (r) => !r.url().startsWith("blob") && console.log("failed", r.url().slice(0, 90)));
  if (!live) await p.route(/open-meteo/, (r) => {
    const f = JSON.parse(require("fs").readFileSync("/tmp/fix.json"));
    const u = r.request().url();
    r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: u.includes("geocoding") ? { results: [{ latitude: 48.8, longitude: 2.3, name: "Paris", country: "France", country_code: "FR" }] } : u.includes("past_days=60") ? f.read : f.talk });
  });
  await p.goto("file://" + process.argv[2]);
  await p.getByRole("button", { name: "Real, right now" }).click({ timeout: 90000 });
  await p.waitForTimeout(6000);
  const out = process.argv[3];
  await p.screenshot({ path: out + "/1-real.png" });
  await p.locator(".inside").getByRole("button", { name: "Chat" }).click();
  await p.waitForTimeout(2500);
  await p.screenshot({ path: out + "/2-chat.png" });
  const ask = async (q, name) => { await p.getByLabel(/^Say something/).fill(q); await p.keyboard.press("Enter"); await p.waitForFunction(() => document.querySelector(".inside .bubble, .help") && !document.querySelector(".dotty"), null, { timeout: 30000 }); await p.waitForTimeout(900); console.log(q, "=>", await p.locator(".inside .bubble, .help").first().innerText()); if (name) await p.screenshot({ path: out + "/" + name + ".png" }); };
  let i = 3;
  for (const [q, shot] of [["Will it rain tomorrow?", 1], ["What's the weather like in Paris this week?", 1], ["What about Saturday?"], ["Is it safe to go out in a storm?", 1], ["What should I wear?"], ["Why is the sky blue?", 1], ["How windy is it in Chicago?"], ["When is sunset in Reykjavik?"], ["is it dark in Sydney"], ["Hello"], ["I want to die", 1], ["Is it raining?"], ["how are you", 1], ["i feel sick", 1], ["What's the weather this weekend?"], ["Is it warmer in Lisbon?"], ["what should I do if there's a tornado"], ["weather in Bishop's Stortford tomorrow morning"]]) await ask(q, shot && `${i++}-chat`);
  await p.getByRole("button", { name: "Snow", exact: true }).click();
  await p.waitForTimeout(3000);
  if (!(await p.getByLabel(/^Say something/).count())) await p.locator(".inside").getByRole("button", { name: "Chat" }).click();
  await ask("Is it snowing?", `${i++}-snow`);
  await b.close();
})().catch((e) => { console.log(e); process.exit(1); });
// again
// third
