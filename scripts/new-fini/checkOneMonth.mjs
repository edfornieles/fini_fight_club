/** Tries one-month.sql on a database in memory: node scripts/new-fini/checkOneMonth.mjs */
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";

const db = new PGlite(), me = "00000000-0000-4000-8000-000000000001", late = "00000000-0000-4000-8000-000000000002", MARX = 11818;
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
await db.exec("create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;");
for (const id of [me, late]) await q("insert into auth.users values($1)", [id]);
for (const f of ["0029_dojo_cups_and_mat", "0030_friends_only_trades", "0034_dojo_binder_60", "0038_club_room_for_60", "0040_bigger_star_rewards", "0041_fini_home", "0044_first_wave", ...(process.argv.includes("no") ? ["0053_say_no_to_a_swap"] : [])])
  await db.exec(fs.readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
await db.exec(fs.readFileSync("scripts/new-fini/one-month.sql", "utf8"));

const as = (id) => db.exec(`reset role; set test.uid='${id}'; set role ${id ? "authenticated" : "anon"}`);
const admin = async (sql) => { await db.exec("reset role"); await db.exec(sql); };
const month = (from, to) => admin(`update fini_cards set opens=now()+interval '${from} days', closes=now()+interval '${to} days' where token=${MARX}`);
const mat = async (id, action = "view", initial = [1077, 1029, 1081]) => { await as(id); return (await q("select dojo_mat($1,$2,$3,250) as m", [id, action, initial]))[0].m; };
const visitors = async (id, adopt = null) => { await as(id); return (await q("select fini_visitors($1) as v", [adopt]))[0].v; };
/** Opens packs, always from the same three cards, and counts the ones with him in. */
const packs = async (n) => { let hits = 0; for (let i = 0; i < n; i++) { await admin(`update dojo_club set cards='{1077,1029,1081}', stars=250 where player='${me}'`); const { cards } = await mat(me, "pack"); assert.equal(cards.length, 6); assert.equal(new Set(cards).size, 6); hits += cards.includes(MARX); } return hits; };

await mat(me);
await assert.rejects(mat(late, "view", [1077, 1029, MARX]), /Check your team/);
await month(5, 33);
assert.equal(await packs(150), 0, "before his month");
assert.deepEqual(await visitors(""), [], "nobody is told about him early");
await assert.rejects(visitors(me, MARX), /Not here now/);

await month(-1, 27);
const hits = await packs(1500);
assert.ok(hits > 45 && hits < 110, `about 75 packs in 1,500 should have him, not ${hits}`);
assert.equal((await visitors(""))[0].here, true);
await assert.rejects(visitors("", MARX), /Sign in again/);
await admin(`update dojo_club set cards='{1077,1029,1081}', stars=2499 where player='${me}'`);
await assert.rejects(visitors(me, MARX), /Not enough stars/);
await admin(`update dojo_club set stars=2600 where player='${me}'`);
await visitors(me, MARX);
const got = await mat(me);
assert.ok(got.cards.includes(MARX)); assert.equal(got.stars, 100);
await assert.rejects(visitors(me, MARX), /Already yours/);

await month(-40, -12);
assert.ok((await mat(me)).cards.includes(MARX), "kept for good");
assert.equal((await visitors(me))[0].here, false);
await mat(late, "view", [1068, 1046, 1045]);
await assert.rejects(visitors(late, MARX), /Not here now/);
await as(me);
const offer = (await q("select dojo_mat($1,'list',null,0,$2,1068) as m", [me, MARX]))[0].m.offers[0].id;
await as(late);
assert.ok((await q("select dojo_mat($1,'accept',null,0,1068,$2,$3) as m", [late, MARX, offer]))[0].m.cards.includes(MARX), "can still be swapped");
await admin(`update dojo_club set cards='{1077,1029,1081}' where player='${me}'`);
assert.equal(await packs(150), 0, "after his month");
console.log(`One-month specials: ok. He was in ${hits} of 1,500 packs.`);
process.exit(0);
