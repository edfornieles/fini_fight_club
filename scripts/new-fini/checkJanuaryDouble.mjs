/** Tries january-double.sql on a database in memory: node scripts/new-fini/checkJanuaryDouble.mjs */
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";

const db = new PGlite(), me = "00000000-0000-4000-8000-000000000001", MARX = 11818, PAIR = [11820, 11821], N = 1000;
const q = async (sql, args = []) => (await db.query(sql, args)).rows, swap = fs.readFileSync("scripts/new-fini/january-double.sql", "utf8");
await db.exec("create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;");
await q("insert into auth.users values($1)", [me]);
for (const f of ["0029_dojo_cups_and_mat", "0030_friends_only_trades", "0034_dojo_binder_60", "0038_club_room_for_60", "0040_bigger_star_rewards", "0041_fini_home", "0044_first_wave", "0053_say_no_to_a_swap"]) await db.exec(fs.readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
await db.exec(fs.readFileSync("scripts/new-fini/one-month.sql", "utf8"));

const as = (id) => db.exec(`reset role; set test.uid='${id}'; set role ${id ? "authenticated" : "anon"}`);
const admin = async (sql) => { await db.exec("reset role"); await db.exec(sql); };
const mat = async (action = "view") => { await as(me); return (await q("select dojo_mat($1,$2,$3,250) as m", [me, action, [1077, 1029, 1081]]))[0].m; };
const here = async () => { await as(""); return (await q("select fini_visitors() as v"))[0].v.filter((v) => v.here).map((v) => v.token).sort(); };
const packs = async (n, own = []) => { const got = {}; for (let i = 0; i < n; i++) { await admin(`update dojo_club set cards='{${[1077, 1029, 1081, ...own]}}', stars=250 where player='${me}'`); for (const c of (await mat("pack")).cards) if (c > 9999 && !own.includes(c)) got[c] = (got[c] ?? 0) + 1; } return got; };

await mat();
await admin(`update fini_cards set opens=now()+interval '5 days', closes=now()+interval '33 days' where token=${MARX}`);
await assert.rejects(admin(swap), /Marxiboo is not here/, "stops when he isn't here"); await db.exec("rollback").catch(() => {});
assert.deepEqual(await here(), []);
await admin(`update fini_cards set opens=now()-interval '2 days', closes=now()+interval '30 days' where token=${MARX}`);
assert.deepEqual(await here(), [MARX]);
await admin(`update dojo_club set cards='{1077,1029,1081,${MARX}}' where player='${me}'`);
await admin(swap);
assert.deepEqual(await here(), PAIR, "both here, he isn't");
assert.ok((await mat()).cards.includes(MARX), "whoever has him keeps him");
const got = await packs(N), all = (got[11820] ?? 0) + (got[11821] ?? 0);
assert.ok(all > N * 0.07 && all < N * 0.135, `about 1 in 10, not ${all} of ${N}`);
assert.ok(got[11820] > all * 0.3 && got[11821] > all * 0.3, JSON.stringify(got)); assert.equal(got[MARX], undefined);
const next = await packs(N / 2, [11820]);
assert.ok(next[11821] > N * 0.025, `with her, the special is always him: ${JSON.stringify(next)}`);
await admin("update fini_cards set opens=now()-interval '40 days', closes=now()-interval '1 day' where token in (11820,11821)");
assert.deepEqual(await here(), []); assert.deepEqual(await packs(100), {}, "after their month");
console.log(`January's two: ok. In ${N} packs: ${JSON.stringify(got)}. For someone who has her: ${JSON.stringify(next)} in ${N / 2}.`);
process.exit(0);
