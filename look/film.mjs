// Films the page by stepping its clock, so every frame is there however slowly it is drawn.
import {launch,open,server,OFFER} from './lib.mjs';import fs from 'node:fs';
const [view,what]=process.argv.slice(2),FPS=24,dir=`/tmp/${view}-${what}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const b=await launch(),sv=server(what==='friend'?{friend:[{id:OFFER,mine:false,give:1024,want:1207}]}:{});
const p=await open(b,view,sv,{scale:view==='phone'?1.6:1,path:what==='friend'?'/trade#offer='+OFFER:'/trade',init:()=>{navigator.share=async()=>{}}});
let n=0;slow0:{await p.evaluate(()=>Promise.all([1095,1045,1207,1024].map(i=>fetch('https://fini.boo/fini-assets/characters/'+i+'.glb').then(r=>r.arrayBuffer()).then(b=>console.log(i,b.byteLength)))).catch(e=>console.log('pre '+e)))}
await p.waitForSelector('.swap-room.is-3d',{timeout:40000,state:'attached'});
await p.clock.install();if(what==='friend')await p.reload();
await p.clock.pauseAt(Date.now()+60000);
const step=async(shoot=true)=>{if(slow>0){slow--;await p.waitForTimeout(500)}await p.clock.runFor(1000/FPS);await p.evaluate(ms=>{const T=window.__t=(window.__t??0)+ms,seen=window.__seen??=new Map();for(const a of document.getAnimations()){if(!seen.has(a)){seen.set(a,T-ms);a.pause()}const at=T-seen.get(a),end=a.effect.getComputedTiming().endTime;if(at>=end)a.finish();else a.currentTime=at}},1000/FPS);if(shoot)await p.screenshot({path:`${dir}/${String(n++).padStart(4,'0')}.jpg`,type:'jpeg',quality:92})};
const load=async()=>{for(let i=0;i<40;i++)await p.waitForTimeout(250)};
const run=async s=>{for(let i=0;i<s*FPS;i++)await step()};
const until=async(sel,max=6)=>{for(let i=0;i<max*FPS&&!(await p.locator(sel).count());i++)await step()};
let slow=0;const tap=async(l,w=0)=>{await l.dispatchEvent('click');slow=w};
for(let i=0;i<(what==='friend'?0:30);i++)await step(false);
if(what==='friend'){for(let i=0;i<200&&!(await p.locator('.swap-room.is-3d').count());i++){await step(false);await p.waitForTimeout(30)}
 slow=60;await run(3.6);await tap(p.getByRole('button',{name:'Swap',exact:true}));await run(1.9);await tap(p.getByRole('button',{name:'Yes, swap'}),14);for(let i=0;i<60&&!(await p.locator('.swap-stage').count());i++){await p.waitForTimeout(50);await step()}
 for(let i=0;i<40&&!(await p.locator('.swap-play canvas').count());i++){await p.waitForTimeout(50);await step(false)}await run(6.2);
}else{await run(1);await tap(p.locator('.swap-tray__cards button:enabled').nth(1),22);await run(2);await tap(p.locator('.swap-tray__cards button:enabled').nth(3),22);await run(3);await tap(p.getByRole('button',{name:'Make the offer'}));await run(2);await tap(p.getByRole('button',{name:'Yes, make it'}));for(let i=0;i<10;i++){await p.waitForTimeout(30);await step()}await run(6)}
console.log(view,what,n,p.errors.length);await b.close();
