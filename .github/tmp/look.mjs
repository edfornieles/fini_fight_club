import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 500, height: 900 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.addInitScript(() => localStorage.setItem("fini", JSON.stringify({ adult: true, finis: [1077], favourite: 1077, links: { 1077: { source: "daylight", config: {} } } })));
await page.goto("http://localhost:5199/");
await page.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 120000 });
const url = await page.evaluate(async () => {
  const { finiBody, measure } = await import("/src/models.ts"), { snap } = await import("/src/studio.ts");
  const T = await import("/node_modules/.vite/deps/three.js").catch(() => import("/@id/three"));
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 2000; c.height = 800; g.fillStyle = "#b9d8b0"; g.fillRect(0, 0, 2000, 800);
  const info = [];
  for (let v = 0; v < 5; v++) {
    const body = await finiBody(1020), s = new T.Scene(), k = new T.DirectionalLight("#fff", 1.9); k.position.set(-3, 6.5, 6);
    s.add(body, k, new T.HemisphereLight("#eef6ff", "#f7e1d4", 1.25));
    body.traverse((o) => {
      if (!o.isMesh) return;
      if (!v) { const p = o.geometry.attributes.position; info.push([o.material.name, o.material.type, p.count, o.geometry.index?.count, o.material.side, !!o.material.vertexColors, Object.keys(o.geometry.attributes).join()]); }
      if (v === 4 && o.material.map) { const i = o.material.map.image; g.drawImage(i, 1600, info.filter((x) => x === 0).length ? 400 : o.material.name === "faceMesh" ? 400 : 0, 400, 400); }
      if (v === 1 && o.material.name === "transparent_flat") o.visible = false;
      if (v === 2 && o.material.name === "normal") o.visible = false;
      if (v === 3) { o.material = new T.MeshNormalMaterial({ side: 2 }); }
    });
    const b = measure(body), z = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), h = Math.max(z.x, z.y) * 0.54;
    const cam = new T.OrthographicCamera(-h, h, h, -h, 0.1, 20); cam.position.set(m.x + 1.2, m.y + 0.5, 6); cam.lookAt(m);
    if (v < 4) g.drawImage(snap(s, cam, 400), v * 400, 0);
  }
  return [c.toDataURL("image/jpeg", 0.85), JSON.stringify(info)];
});
console.log("INFO", url[1]);
writeFileSync("widget/shots/cocoa.jpg", Buffer.from(url[0].split(",")[1], "base64"));
await browser.close();
