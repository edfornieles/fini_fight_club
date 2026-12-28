import { createRequire } from "node:module"; const { chromium } = createRequire(process.cwd()+"/")("playwright");
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("ERR", e.message));
await p.goto("http://localhost:5199/?desk"); await p.waitForTimeout(3000);
await p.getByRole("button",{name:"Midday",exact:true}).click(); await p.waitForTimeout(1500); for (const n of ["Down","Way up","A huge loss"]) { const btn=p.getByRole("button",{name:n,exact:true}).last(); await btn.click(); await p.waitForTimeout(7000); await p.screenshot({path:"widget/shots/app_"+n.replace(/ /g,"")+".png",clip:{x:100,y:20,width:420,height:860}}); await p.click(".homebar"); await p.waitForTimeout(2500);
 for (const s of [0,1,2]) { const k=p.locator('[aria-label="Widget size"] button').nth(s); if(await k.count()) {await k.click(); await p.waitForTimeout(2500);} else console.log("no",s);
 await p.screenshot({path:"/tmp/dd.png"}); await p.locator('.widget').first().screenshot({timeout:4000,path:`widget/shots/k_${n.replace(/ /g,"")}_${s}.png`}); } }
console.log(await p.locator('[aria-label="Widget size"]').innerText());
await b.close();
