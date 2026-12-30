/** Tries 0058_soft_toys.sql on a database in memory: node scripts/new-fini/checkSoftToys.mjs */
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite(), ed = "00000000-0000-4000-8000-000000000001", other = "00000000-0000-4000-8000-000000000002", q = async (s, a = []) => (await db.query(s, a)).rows;
await db.exec(`create schema auth; create role anon; create role authenticated; create table auth.users(id uuid primary key); insert into auth.users values('${ed}'),('${other}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$; grant usage on schema auth to anon,authenticated;`);
const lookers = fs.readFileSync("supabase/migrations/0055_things_people_send.sql", "utf8");
for (const re of [/create table public\.library_lookers[^;]+;/, /create function public\.library_looker\(\)[\s\S]+?\$\$;/]) await db.exec(re.exec(lookers)[0]);
await db.exec(`insert into public.library_lookers values('${ed}')`);
await db.exec(fs.readFileSync("supabase/migrations/0058_soft_toys.sql", "utf8"));
const as = (id) => db.exec(`reset role; set test.uid='${id}'; set role ${id ? "authenticated" : "anon"}`);
await as("");
for (const t of ["pair", "pair", "aliboo"]) await q("select public.toy_vote($1)", [t]);
await assert.rejects(q("select public.toy_vote('montague')"), /Which toy/);
await q("select public.toy_news_join(' A@B.example','pair')"); await q("select public.toy_news_join('a@b.example','jenboo')");
await assert.rejects(q("select public.toy_news_join('nope','pair')"), /Not an email/);
for (const who of ["", other]) {
  await as(who);
  await assert.rejects(q("select * from public.toy_news"), /permission denied/); await assert.rejects(q("select * from public.toy_votes"), /permission denied/);
  await assert.rejects(q("insert into public.toy_votes values(current_date,'pair',999)"), /permission denied/);
}
assert.equal((await q("select public.toy_totals() t"))[0].t, null);
await as(""); await assert.rejects(q("select public.toy_totals()"), /permission denied/);
await as(ed);
assert.deepEqual((await q("select public.toy_totals() t"))[0].t, { aliboo: { votes: 1, emails: 0 }, jenboo: { votes: 0, emails: 0 }, pair: { votes: 2, emails: 1 } });
console.log("Soft toys: ok"); process.exit(0);
