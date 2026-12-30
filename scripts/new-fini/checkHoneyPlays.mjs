/** Tries 0059_honey_plays.sql and 0060_honey_dropped.sql on a database in memory: node scripts/new-fini/checkHoneyPlays.mjs */
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite(), ed = "00000000-0000-4000-8000-000000000001", other = "00000000-0000-4000-8000-000000000002", q = async (s, a = []) => (await db.query(s, a)).rows;
await db.exec(`create schema auth; create role anon; create role authenticated; create table auth.users(id uuid primary key); insert into auth.users values('${ed}'),('${other}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$; grant usage on schema auth to anon,authenticated;`);
const lookers = fs.readFileSync("supabase/migrations/0055_things_people_send.sql", "utf8");
for (const re of [/create table public\.library_lookers[^;]+;/, /create function public\.library_looker\(\)[\s\S]+?\$\$;/]) await db.exec(re.exec(lookers)[0]);
await db.exec(`insert into public.library_lookers values('${ed}')`);
await db.exec(fs.readFileSync("supabase/migrations/0059_honey_plays.sql", "utf8"));
await db.exec(fs.readFileSync("supabase/migrations/0060_honey_dropped.sql", "utf8"));
const as = (id) => db.exec(`reset role; set test.uid='${id}'; set role ${id ? "authenticated" : "anon"}`);
await as("");
for (const a of [["start", true], ["start", true], ["start", false], ["person", true], ["m1", true]]) await q("select public.honey_count($1,$2)", a);
await q("select public.honey_count('secs',true,60)"); await q("select public.honey_count('secs',true,9999)"); await q("select public.honey_count('secs',true,-5)");
await q("select public.honey_count('start',true,500)"); await q("select public.honey_count('nonsense',true)"); await q("select public.honey_count('nogl',true)"); await q("select public.honey_count('dropped',true)"); await q("select public.honey_count(null,true)"); await q("select public.honey_count('start',null)");
for (const who of ["", other]) { await as(who); await assert.rejects(q("select * from public.honey_plays"), /permission denied/); await assert.rejects(q("insert into public.honey_plays values(current_date,true,'start',9)"), /permission denied/); }
assert.equal((await q("select public.honey_totals() t"))[0].t, null);
await as(""); await assert.rejects(q("select public.honey_totals()"), /permission denied/);
await as(ed); const t = (await q("select public.honey_totals() t"))[0].t;
assert.deepEqual(t.all, { start: { phone: 3, computer: 1 }, person: { phone: 1, computer: 0 }, m1: { phone: 1, computer: 0 }, nogl: { phone: 1, computer: 0 }, dropped: { phone: 1, computer: 0 }, secs: { phone: 180, computer: 0 } });
assert.equal(t.days.length, 1); assert.equal(t.days[0].plays, 4); assert.equal(t.days[0].secs, 180);
console.log("Honey plays: ok"); process.exit(0);
