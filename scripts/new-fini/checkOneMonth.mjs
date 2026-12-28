/** Tries one-month-thirty.sql on a database in memory: node scripts/new-fini/checkOneMonth.mjs */
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";

const db = new PGlite(), me = "00000000-0000-4000-8000-000000000001", late = "00000000-0000-4000-8000-000000000002", MARX = 11818;
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
await db.exec("create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;");
for (const id of [me, late]) await q("insert into auth.users values($1)", [id]);
for (const f of ["0029_dojo_cups_and_mat", "0030_friends_only_trades", "0034_dojo_binder_60", "0038_club_room_for_60", "0040_bigger_star_rewards", "0041_fini_home", "0053_say_no_to_a_swap"])
  await db.exec(fs.readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
await db.exec(fs.readFileSync("scripts/new-fini/one-month-thirty.sql", "utf8"));
const def = async () => (await q("select pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure) as d"))[0].d;
const before = await def();
// Twice, because it must not matter.
for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync("scripts/new-fini/one-in-ten.sql", "utf8"));
assert.equal(await def(), before.replace("1.0/15", "1.0/10"), "nothing else changed");

const as = (id) => db.exec(`reset role; set test.uid='${id}'; set role ${id ? "authenticated" : "anon"}`);
const admin = async (sql) => { await db.exec("reset role"); await db.exec(sql); };
const month = (from, to) => admin(`update fini_visits set opens=now()+interval '${from} days', closes=now()+interval '${to} days' where token=${MARX}`);
const mat = async (id, action = "view", initial = [1077, 1029, 1081]) => { await as(id); return (await q("select dojo_mat($1,$2,$3,250) as m", [id, action, initial]))[0].m; };
const visitors = async (id) => { await as(id); return (await q("select fini_visitors() as v"))[0].v; };
/** Opens packs, always from the same three cards, and counts the ones with him in. */
const packs = async (n) => { let hits = 0; for (let i = 0; i < n; i++) { await admin(`update dojo_club set cards='{1077,1029,1081}', stars=250 where player='${me}'`); const { cards } = await mat(me, "pack"); assert.equal(cards.length, 6); assert.equal(new Set(cards).size, 6); hits += cards.includes(MARX); } return hits; };

await mat(me);
await assert.rejects(mat(late, "view", [1077, 1029, MARX]), /Check your team/);
await month(5, 33);
assert.equal(await packs(150), 0, "before his month");
assert.deepEqual(await visitors(""), [], "nobody is told about him early");

await month(-1, 27);
const hits = await packs(3000);
assert.ok(hits > 240 && hits < 360, `about 300 packs in 3,000 should have him, not ${hits}`);
assert.equal((await visitors(""))[0].here, true);
await admin(`update dojo_club set cards='{1077,1029,1081,${MARX}}' where player='${me}'`);

await month(-40, -12);
assert.ok((await mat(me)).cards.includes(MARX), "kept for good");
assert.equal((await visitors(me))[0].here, false);
await mat(late, "view", [1068, 1046, 1045]);
await as(me);
const offer = (await q("select dojo_mat($1,'list',null,0,$2,1068) as m", [me, MARX]))[0].m.offers[0].id;
await as(late);
assert.ok((await q("select dojo_mat($1,'accept',null,0,1068,$2,$3) as m", [late, MARX, offer]))[0].m.cards.includes(MARX), "can still be swapped");
await admin(`update dojo_club set cards='{1077,1029,1081}' where player='${me}'`);
assert.equal(await packs(150), 0, "after his month");
// Someone with all thirty: nothing new to deal, so a pack must never swap away a card they own.
const deck = [1077,1029,1081,1068,1046,1045,121,1083,1024,1179,1095,10,1214,1004,1052,1075,1145,1030,1563,1071,1565,1207,112,1020,2078,1003,1034,1039,1251,1];
await month(-1, 27);
for (let i = 0; i < 100; i++) { await admin(`update dojo_club set cards='{${deck}}', stars=250 where player='${me}'`); assert.deepEqual((await mat(me, "pack")).cards, deck); }
// One card short: he can take its place, and everyone they had stays.
let met = 0;
for (let i = 0; i < 300; i++) { await admin(`update dojo_club set cards='{${deck.slice(0, 29)}}', stars=250 where player='${me}'`); const { cards } = await mat(me, "pack"); assert.equal(cards.length, 30); assert.deepEqual(cards.slice(0, 29), deck.slice(0, 29)); met += cards.includes(MARX); }
assert.ok(met > 12 && met < 52, `he should be there about 30 times in 300, not ${met}`);
// Retiring one pays like others of its rarity.
await admin(`update dojo_club set cards='{1077,1029,1081,${MARX}}', stars=0 where player='${me}'`);
await as(me);
assert.equal((await q("select dojo_mat($1,'retire',null,0,$2) as m", [me, MARX]))[0].m.stars, 160);
// Nobody can read or change the dates.
await assert.rejects(q("select * from fini_visits"), /permission denied/);
// The way back: he leaves packs, and whoever has him keeps him.
await admin("update fini_visits set closes=now()");
assert.equal(await packs(50), 0);
// The next one takes over by itself. A made-up number, and a month that ends in a few seconds.
const NEXT = 11999, next = fs.readFileSync("scripts/new-fini/next-month.sql", "utf8"), filled = next.replace("int := null; -- NUMBER", `int := ${NEXT};`);
const met2 = async () => { const seen = new Set(); for (let i = 0; i < 200; i++) { await admin(`update dojo_club set cards='{1077,1029,1081}', stars=250 where player='${me}'`); for (const c of (await mat(me, "pack")).cards) if (c > 9999) seen.add(c); } return [...seen]; };
await db.exec("reset role");
await assert.rejects(db.exec(next), /number of the next special/);
await assert.rejects(db.exec(filled), /Nobody is here now/);
await admin(`update fini_visits set opens='2027-01-01', closes='2027-02-01 00:00+00'`);
await admin(filled);
assert.equal((await q(`select closes='2027-03-01 00:00+00' and opens='2027-02-01 00:00+00' as ok from fini_visits where token=${NEXT}`))[0].ok, true);
await admin(`update fini_visits set opens=now()-interval '1 day', closes=now()+interval '4 seconds' where token=${MARX}; update fini_visits set opens=(select closes from fini_visits where token=${MARX}) where token=${NEXT}`);
assert.deepEqual(await met2(), [MARX], "until the last moment only the first one");
assert.deepEqual((await visitors("")).map((v) => v.token), [MARX], "nobody is told about the next one early");
await admin(`update dojo_club set cards='{1068,1046,1045,1081}' where player='${late}'`);
const ask = () => q("select dojo_mat($1,'list',null,0,1081,$2)", [late, NEXT]);
await as(late);
await assert.rejects(ask(), (e) => { return e.message === "Check your cards"; }, "nor can it be asked for");
await db.exec("reset role");
while (!(await q(`select now()>=opens as ok from fini_visits where token=${NEXT}`))[0].ok) await new Promise((r) => setTimeout(r, 100));
assert.deepEqual((await visitors("")).filter((v) => v.here).map((v) => v.token), [NEXT], "never both, never neither");
assert.deepEqual(await met2(), [NEXT], "packs changed with it");
await as(late);
await ask(); // and now it can be asked for in a swap
console.log(`One-month specials: ok. He was in ${hits} of 3,000 packs.`);
process.exit(0);
