// Every Fini's own face picture, as it comes.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const ids = [...readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["([^"]+)", (\d+), \d, "/gm)].map((m) => [m[1], +m[2]]);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1200, height: 1000 } });
await p.goto("http://localhost:5199/?place=meadow");
const info = await p.evaluate(async (ids) => {
  const { finiBody } = await import("/src/models.ts");
  document.body.innerHTML = '<div id="g" style="position:fixed;inset:0;display:grid;grid-template-columns:repeat(6,200px);background:#8ab;z-index:9"></div>';
  const g = document.getElementById("g"), out = [];
  for (const [n, id] of ids) {
    const root = await finiBody(id);
    let found = 0;
    root.traverse((o) => [].concat(o.material ?? []).forEach((m) => {
      if (m.name !== "faceMesh" || !m.map || found++) return;
      const i = m.map.image, c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, seen = {}; let clear = 0;
      for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 128) clear++; else { const q = [d[k] >> 4, d[k + 1] >> 4, d[k + 2] >> 4].join(); seen[q] = (seen[q] ?? 0) + 1; } }
      out.push([n, id, i.width, i.height, m.type, m.transparent, m.alphaTest, (clear / d.length * 4).toFixed(2), Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 8).map((e) => e.join(":")).join(" ")].join("|"));
      c.style.width = "200px"; g.append(c);
    }));
    if (!found) out.push(n + " no face");
  }
  return out;
}, ids);
console.log(info.join("\n"));
await p.screenshot({ path: "/tmp/out/faces.jpg", type: "jpeg", quality: 82 });
await b.close();
