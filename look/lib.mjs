import { chromium } from 'playwright';
export const ID='11111111-1111-4111-8111-111111111111', OFFER='22222222-2222-4222-8222-222222222222';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:ID,aud:'authenticated',role:'authenticated',email:'a@example.com',user_metadata:{},app_metadata:{}};
const exp=Math.floor(Date.now()/1000)+36000;
const session={access_token:`${b64({alg:'HS256',typ:'JWT'})}.${b64({sub:ID,exp,role:'authenticated'})}.eA`,refresh_token:'r',token_type:'bearer',expires_in:36000,expires_at:exp,user};
export const VIEW={phone:{viewport:{width:390,height:700},isMobile:true,hasTouch:true},desk:{viewport:{width:1440,height:860}}};
export const launch=()=>chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
// A stand-in for the server: the same answers dojo_mat gives.
export function server(o={}){return {cards:[1145,1207,1095,1068,1052,1563,1081,10],stars:183,offers:[],activity:[],friend:[],log:[],fail:false,...o};}
export async function open(b,view,sv,{signed=true,starters=true,scale=1,path='/trade',init}={}){
  const c=await b.newContext({...VIEW[view],deviceScaleFactor:scale}),p=await c.newPage();
  p.errors=[];p.on('pageerror',e=>p.errors.push(e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load|WebSocket|net::/.test(m.text()))p.errors.push(m.text().slice(0,250))});
  await p.route('**/fake.supabase.co/**',async r=>{const u=r.request().url(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:200,headers:h});
    if(u.includes('/auth/v1/user'))return r.fulfill({json:user,headers:h});
    if(!u.includes('dojo_mat'))return r.fulfill({json:[],headers:h});
    const q=r.request().postDataJSON();if(sv.slow&&q.action==='view')await new Promise(g=>setTimeout(g,sv.slow));sv.log.push(q);
    if(sv.fail&&q.action!=='view')return r.fulfill({status:400,json:{message:'no'},headers:h});
    if(q.action==='list')sv.offers.push({id:crypto.randomUUID(),mine:true,give:q.giving,want:q.wanted});
    if(q.action==='cancel')sv.offers=sv.offers.filter(x=>x.id!==q.listing);
    if(q.action==='accept'){sv.offers=[...sv.offers];sv.friend=[];sv.cards=sv.cards.map(x=>x===q.giving?q.wanted:x);sv.activity.unshift({id:crypto.randomUUID(),sent:q.giving,received:q.wanted,at:new Date().toISOString()});}
    return r.fulfill({json:{cards:sv.cards,stars:sv.stars,activity:sv.activity,offers:[...sv.offers,...sv.friend.filter(f=>f.id===q.listing)]},headers:h});});
  await p.addInitScript(([s,id,signed,starters,cards])=>{const st=(k,v)=>localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));if(localStorage.getItem('cute_tos_accepted_v1'))return;st('cute_tos_accepted_v1','1');const who=signed?id:'guest';st('fini.account.active',who);
    if(signed)st('fini-supabase-session-v1',s);if(starters)st(`fini.account.${who}.v1`,{hand:[...cards,1024,121].slice(0,10),starters:cards.slice(0,3),bench:cards.slice(3),stars:183});st(`fini.account.${who}.bestBud`,'1145');},[session,ID,signed,starters,sv.cards]);
  if(init)await p.addInitScript(init);
  await p.goto('http://localhost:5173'+path,{waitUntil:'commit'});return p;}
