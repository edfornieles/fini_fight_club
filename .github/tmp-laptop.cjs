const { chromium } = require('playwright');(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1280,height:720}}); let bad=0;
 p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text().slice(0,300))}); p.on('pageerror',e=>console.log('PAGE',e.message.slice(0,300)));
 p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))console.log('NET',r.url())});
 const s=n=>p.screenshot({path:'/tmp/L'+n+'.jpg',type:'jpeg',timeout:60000});
 await p.goto('file://'+process.argv[2]); await p.waitForSelector('text=16 or over',{timeout:60000}); await s(1);
 await p.click('text=16 or over'); await p.waitForFunction(()=>document.documentElement.dataset.ready==='1',null,{timeout:60000}); await p.waitForTimeout(1500); await s(2);
 const r=await p.evaluate(()=>{const r=document.getElementById('root').getBoundingClientRect();return[r.x,r.y,r.width,r.height]}); console.log(r); const X=f=>r[0]+r[2]*f,Y=f=>r[1]+r[3]*f;
 await p.mouse.move(X(.2),Y(.28)); await p.mouse.down(); for(let f=.2;f<1;f+=.04){await p.mouse.move(X(f),Y(.28));await p.waitForTimeout(50)} await p.mouse.up();
 for(let i=0;i<5;i++){ await p.waitForSelector('text=turn it over',{timeout:20000}); await p.waitForTimeout(700); await p.mouse.click(X(.5),Y(.45)); await p.waitForSelector('.reveal button',{timeout:20000}); await p.waitForTimeout(1500); if(!i)await s(3); await p.click('.reveal button'); }
 await p.waitForTimeout(4000); await p.mouse.click(X(.5),Y(.55)); await p.waitForTimeout(1500); await s(4); await p.click('text=Yes,'); await p.click('text=Football'); await p.fill('.big','Leeds'); await p.click('.found button'); await p.waitForTimeout(1500); await p.click('text=Add the widget'); await p.waitForTimeout(3000); await s(5);
 await p.click('text=Feed'); await p.waitForTimeout(2500); await s(6); await p.click('text=Chat'); await p.click('text=Tell me a joke'); await p.waitForTimeout(2500); await s(7);
 await p.reload(); await p.waitForSelector('text=Feed',{timeout:60000}); console.log('kept after reload'); await b.close();
})().catch(e=>{console.log('STOP',e.message.slice(0,400));process.exit(1)})
