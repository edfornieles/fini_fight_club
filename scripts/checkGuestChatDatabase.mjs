import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
// Checks migration 0048 in memory, with no link to the hosted project. Setup: see DOJO_SYNC.md.
const db = new PGlite();
await db.exec("create role anon; create role authenticated;");
await db.exec(fs.readFileSync(process.argv[2] ?? "supabase/migrations/0048_guest_chat.sql", "utf8"));
const as = (role) => db.exec(`reset role; set role ${role};`);
const turn = async (who) => (await db.query("select public.guest_chat_turn($1) as ok", [who])).rows[0].ok;
const used = async (who) => (await db.query("select used from public.guest_chat_days where visitor=$1 and day=(now() at time zone 'utc')::date", [who])).rows[0]?.used;
const net = (n) => n.toString(16).padStart(32, "0");

await as("anon");
await assert.rejects(db.query("select * from public.guest_chat_days"));
await assert.rejects(db.query("insert into public.guest_chat_days values(current_date,'x',0)"));
for (const bad of [null, "", "all", "1.2.3.4", net(1) + "0"]) assert.equal(await turn(bad), false);
for (let i = 0; i < 60; i++) assert.equal(await turn(net(1)), true);
assert.equal(await turn(net(1)), false, "one network stops at 60");
assert.equal(await turn(net(2)), true, "another still can");
await db.exec("reset role");
assert.equal(await used("all"), 61, "a refused one isn't counted for everybody");
await db.exec("update public.guest_chat_days set used=1999 where visitor='all'; insert into public.guest_chat_days values(current_date-3,'all',9)");
await as("anon");
assert.equal(await turn(net(3)), true);
assert.equal(await turn(net(4)), false, "everybody stops at 2,000");
await db.exec("reset role");
assert.equal(await used(net(4)), undefined, "and leaves no row behind");
assert.equal((await db.query("select count(*)::int n from public.guest_chat_days where day<(now() at time zone 'utc')::date")).rows[0].n, 0, "old days are gone");
console.log("0048 holds: 60 a network, 2,000 in all, closed to readers");
