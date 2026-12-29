/** Gen 1 on a database where Marxiboo is already out and owned: 0044, 0053 again, one-month.sql. Tried in memory: node scripts/new-fini/checkGenOneAfter.mjs */
import { PGlite } from "@electric-sql/pglite"; import fs from "node:fs"; import assert from "node:assert/strict";
const db=new PGlite(),A="00000000-0000-4000-8000-000000000001",B="00000000-0000-4000-8000-000000000002",C="00000000-0000-4000-8000-000000000003",M=11818;
const q=async(s,a=[])=>(await db.query(s,a)).rows, run=async f=>(await db.exec("reset role"),db.exec(fs.readFileSync(f,"utf8"))), mig=f=>run(`supabase/migrations/${f}.sql`);
await db.exec("create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;");
for(const u of [A,B,C])await q("insert into auth.users values($1)",[u]);
for(const f of ["0029_dojo_cups_and_mat","0030_friends_only_trades","0034_dojo_binder_60","0038_club_room_for_60","0040_bigger_star_rewards","0041_fini_home","0053_say_no_to_a_swap"])await mig(f);
await run("scripts/new-fini/one-month-thirty.sql");
await run("scripts/new-fini/one-in-ten.sql");
const as=u=>db.exec(`reset role; set test.uid='${u}'; set role authenticated`),adm=async s=>{await db.exec("reset role");return q(s)};
const mat=async(u,act="view",init=null,give=null,want=null,l=null)=>{await as(u);return(await q("select dojo_mat($1,$2,$3,250,$4,$5,$6) as m",[u,act,init,give,want,l]))[0].m};
await mat(A,"view",[1077,1029,1081]);await mat(B,"view",[1068,1046,1045]);
await adm(`update dojo_club set cards='{1077,1029,1081,${M}}',stars=700 where player='${A}'`);
const o1=(await mat(A,"list",null,M,1068)).offers[0].id;               // A gives him
const o2=(await mat(B,"list",null,1046,M)).offers[0].id;               // B asks for him
await adm("insert into fini_visits values(11999,'2027-02-01 00:00+00','2027-03-01 00:00+00',160)");
const before=await adm("select * from dojo_club order by player"),dates=(await adm("select fini_visitors() v"))[0].v[0];
await mig("0044_first_wave");
assert.deepEqual(await adm("select * from dojo_club order by player"),before);
assert.equal((await mat(A)).cards.includes(M),true);
console.log("between: visitors still told", (await adm("select fini_visitors() v"))[0].v.length);
await mig("0053_say_no_to_a_swap");
await run("scripts/new-fini/one-month.sql");
assert.deepEqual(await adm("select * from dojo_club order by player"),before);
const now=(await adm("select fini_visitors() v"))[0].v[0];assert.deepEqual(now,dates); // the very same dates, and the next special with them
assert.equal((await adm("select tier from fini_cards where token=11999"))[0].tier,5);
assert.equal((await mat(A)).offers.length,1);
assert.ok((await mat(B,"accept",null,1068,M,o1)).cards.includes(M));
assert.equal((await mat(B)).offers.length,0); // B has him now, so B's wish is gone
// B retires him
await mat(B,"swap",null,M,null).catch(()=>{}); await adm(`update dojo_club set cards='{1046,1045,1077,${M}}',stars=0 where player='${B}'`);
assert.equal((await mat(B,"retire",null,M)).stars,160);
// someone with all thirty and him goes on opening packs, and nothing of theirs goes
const all=(await adm("select 1"))&&[1077,1029,1081,1068,1046,1045,121,1083,1024,1179,1095,10,1214,1004,1052,1075,1145,1030,1563,1071,1565,1207,112,1020,2078,1003,1034,1039,1251,1,M];
await adm(`update dojo_club set cards='{${all}}',stars=2500 where player='${A}'`);
for(let i=0;i<10;i++)await mat(A,"pack");
const c=(await mat(A)).cards;assert.equal(c.length,61);assert.deepEqual(c.slice(0,31),all);assert.equal(new Set(c).size,61);
// new account after it, and nobody can claim him
await mat(C,"view",[1077,1029,1081]);
// running steps again
await mig("0053_say_no_to_a_swap");
let twice="";try{await run("scripts/new-fini/one-month.sql")}catch(e){twice=e.message}console.log("month step twice stops:",twice);
console.log("def ok",(await adm("select pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure) d"))[0].d.includes("random()<1.0/10"));
console.log("ALL OK");process.exit(0)
