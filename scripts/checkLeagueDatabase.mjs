// Checks 0031 in a disposable in-memory database. See DOJO_SYNC.md for how to run these.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (i) => "00000000-0000-4000-8000-" + String(i).padStart(12, "0");
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
await db.exec(
  "create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;",
);
for (let i = 1; i <= 18; i++) await q("insert into auth.users values($1)", [id(i)]);
await db.exec(fs.readFileSync("supabase/migrations/0031_dojo_league.sql", "utf8"));
const [{ week, old }] = await q("select date_trunc('week',now() at time zone 'utc')::date::text week,(date_trunc('week',now() at time zone 'utc')::date-21)::text old");
const as = (i) => db.exec(`set role ${i ? "authenticated" : "anon"};set test.uid='${i ? id(i) : ""}'`);
const sync = async (i, points, battles, finis = [1077, 1029, 1081], w = week) => {
  await as(i);
  return (await q("select dojo_league_sync($1,$2,$3,$4) r", [w, points, battles, finis]))[0].r;
};
await assert.rejects(sync(0, 3, 1));
await assert.rejects(sync(1, 999, 1), /Impossible/);
await assert.rejects(sync(1, 3, 31), /Impossible/);
await assert.rejects(sync(1, 3, 1, [1077, 1029]));
assert.equal(await sync(1, 0, 0), null); // looking doesn't join
assert.equal(await sync(1, 3, 1, undefined, old), null); // past weeks are closed
for (let i = 1; i <= 18; i++) await sync(i, i, 5);
const first = await sync(1, 1, 5);
assert.equal(first.rivals.length, 15);
assert.deepEqual(Object.keys(first.rivals[0]).sort(), ["finis", "points", "seat"]);
assert.equal((await sync(17, 17, 5)).rivals.length, 1); // 17 and 18 share the second group
await sync(2, 1, 5); // scores never go down
assert.equal((await sync(1, 1, 5)).rivals.find((r) => r.seat === 1).points, 2);
await as(1);
await assert.rejects(q("select * from dojo_league"));
await assert.rejects(q("insert into dojo_league values($1,$2,99,1,1,'{1,2,3}')", [week, id(1)]));
console.log("League database checks passed");
await db.close();
