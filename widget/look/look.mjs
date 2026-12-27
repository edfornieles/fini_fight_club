import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const jobs = [
  ["before", 130, ["Weather/Rain/Midday/Big", "Weather/Clear/Night/Big", "Weather/Snow/Midday/Wide"]],
  ["after", 200, ["Weather/Rain/Midday/Big", "Weather/Clear/Midday/Big", "Weather/Snow/Midday/Big", "Weather/Storm//Big", "Weather/Fog//Big", "Weather/Clear/Night/Big", "Weather/Clear/Sunset/Big", "Weather/Snow/Midday/Wide", "Weather/Clear/Midday/Wide", "Weather/Rain/Midday/Small", "Weather/Clear/Midday/Small"]],
  ["money", 160, ["Investments/Way up//Big", "Investments/Way down//Big"]],
];
for (const [name, first, list] of jobs) {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => console.log(name, e.message.slice(0, 300)));
  await p.addInitScript(() => { let s = 11; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }); // the same Finiboo before and after
  await p.goto(`file:///tmp/${name === "before" ? "before" : "after"}.html`);
  await p.waitForSelector('[aria-label="Weather"]');
  let n = 0;
  for (const j of list) {
    const [g, t, time, size] = j.split("/");
    await p.locator(`[aria-label="${g}"] button`).getByText(t, { exact: true }).click();
    if (time) await p.locator('[aria-label="Time of day"] button').getByText(time, { exact: true }).click();
    if (!(await p.locator(".homescreen").count())) await p.click(".homebar");
    await p.waitForSelector(".widget");
    await p.locator('[aria-label="Widget size"] button').getByText(size, { exact: true }).click();
    if (name === "before") await p.waitForTimeout(n ? 6000 : first * 1000);
    else { await p.waitForTimeout(3000); await p.waitForSelector(".pat img[data-pose]", { timeout: 240000 }).catch(() => console.log("still posing", j)); await p.waitForTimeout(2500); }
    await p.locator(".phone").screenshot({ path: `widget/look/${name}-${n}.jpg`, type: "jpeg", quality: 88, timeout: 120000 });
    console.log(name, n++, j);
  }
  await p.close();
}
await b.close();
