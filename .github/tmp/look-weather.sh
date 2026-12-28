sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
case $1 in
  a) SIZE=540x960 $F film $OUT/paper.mp4 "sky=rain&pose=rain&where=london&phase=dusk&fini=1068" 0 13 ;;
  b) SIZE=300x420 $F everyone $OUT/all-paper.jpg "sky=rain&pose=rain&where=london" 5.8 ;;
  c) SIZE=540x960 $F film $OUT/cloud.mp4 "sky=cloud&pose=toast&where=new-york&fini=1068" 0 9
     SIZE=300x450 $F stills $OUT/chat.jpg "sky=cloud&pose=toast&where=new-york&panel=chat&fini=1068" 2 6
     SIZE=300x450 $F stills $OUT/chat-rain.jpg "sky=rain&pose=rain&where=new-york&panel=chat&fini=1068" 2 6 ;;
  d) cat > /tmp/city/pose.mjs <<'J'
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const ids = [...readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["([^"]+)", (\d+), \d, "/gm)].map((m) => m[2]);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => console.log(e.message));
await p.goto("http://localhost:5199/?look=poses&only=paper&finis=" + ids.join());
await p.waitForFunction(() => document.body.dataset.done, null, { timeout: 900000 });
await p.evaluate(() => { document.body.firstElementChild.style.position = "static"; });
await p.screenshot({ path: process.env.OUT + "/widget-paper.jpg", type: "jpeg", quality: 85, fullPage: true });
await b.close();
J
     node pose.mjs ;;
esac
