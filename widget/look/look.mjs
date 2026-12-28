import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const name of ["before", "after"]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => console.log(name, e.message.slice(0, 300)));
  await p.addInitScript(() => { let s = 11; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }); // the same Finiboo before and after
  await p.goto(`file:///tmp/${name}.html`);
  await p.waitForSelector('[aria-label="Weather"]');
  for (const [n, t] of [["down", "Down"], ["up", "Way up"]]) {
    await p.locator('[aria-label="Investments"] button').getByText(t, { exact: true }).click();
    await p.locator('[aria-label="Time of day"] button').getByText("Midday", { exact: true }).click();
    if (!(await p.locator(".homescreen").count())) await p.click(".homebar");
    await p.waitForSelector(".widget");
    await p.waitForTimeout(3000);
    await p.waitForSelector(".pat img[data-pose]", { timeout: 240000 }).catch(() => console.log("still posing", n));
    await p.waitForTimeout(3000);
    await p.screenshot({ path: `widget/look/${name}-${n}.png`, clip: await p.locator(".widget").boundingBox(), timeout: 120000 });
    await p.click(".words");
    await p.waitForTimeout(12000);
    await p.locator(".phone").screenshot({ path: `widget/look/${name}-${n}-app.jpg`, type: "jpeg", quality: 90, timeout: 120000 });
    console.log(name, n);
  }
  await p.close();
}
await b.close();
