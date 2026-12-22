import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
// Run in memory with @electric-sql/pglite, without a linked Supabase project.
const db = new PGlite();
const ids = [1, 2, 3].map((i) => "00000000-0000-4000-8000-00000000000" + i);
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
try {
  await db.exec(
    "create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;",
  );
  for (let id of ids) await q("insert into auth.users values($1)", [id]);
  await db.exec(fs.readFileSync("supabase/migrations/0029_dojo_cups_and_mat.sql", "utf8"));
  const user = async (i) =>
    db.exec("set role " + (i === null ? "anon" : "authenticated") + ";set test.uid='" + (ids[i] || "") + "'");
  const ghost = async (i) =>
    q("select dojo_publish($1)", [
      JSON.stringify([
        {
          id: ids[i ?? 2],
          owner_id: ids[i] ?? null,
          cup_tier: "meadow",
          round: 1,
          wins: 0,
          units: {
            attempt: 1,
            code: "v1.1077.3.8.shell_up.1.-~1029.4.6.first_bounce.1.-~1081.3.7.tea_time.1.-",
          },
        },
      ]),
    ]);
  await user(null);
  await assert.rejects(ghost(1));
  await ghost(null);
  await user(0);
  await ghost(0);
  await ghost(0);
  assert.equal((await q("select id,units from dojo_ghosts")).length, 1);
  async function mat(i, action = "view", giving = null, wanted = null, listing = null, credits = []) {
    await user(i);
    return (
      await q("select dojo_mat($1,$2,$3,250,$4,$5,$6,$7) as mat", [
        ids[i],
        action,
        [
          [1077, 1029, 1081],
          [1068, 1046, 1045],
          [1068, 10, 121],
        ][i],
        giving,
        wanted,
        listing,
        JSON.stringify(credits),
      ])
    )[0].mat;
  }
  for (let i = 0; i < 3; i++) await mat(i);
  let offer = (await mat(0, "list", 1077, 1068)).offers[0].id;
  await assert.rejects(mat(0, "accept", 1068, 1077, offer));
  await assert.rejects(mat(1, "accept", 1046, 1077, offer));
  let b = await mat(1, "accept", 1068, 1077, offer);
  assert.equal(b.cards[0], 1077);
  assert.equal(b.offers.length, 0);
  await assert.rejects(mat(2, "accept", 1068, 1077, offer));
  assert.equal((await mat(0)).cards[0], 1068);
  assert.equal((await mat(0)).activity.length, 1);
  let c = (await mat(2, "list", 10, 1077)).offers[0].id;
  await mat(2, "cancel", null, null, c);
  await assert.rejects(mat(1, "accept", 1077, 10, c));
  let pack = await mat(1, "pack");
  assert.equal(pack.cards.length, 6);
  await assert.rejects(mat(1, "pack"));
  for (let j = 0; j < 2; j++)
    assert.equal((await mat(1, "view", null, null, null, [{ id: ids[2], amount: 25 }])).stars, 25);
  await assert.rejects(q("select * from dojo_club"));
  await user(0);
  assert.equal((await q("select * from dojo_activity")).length, 1);
  await user(2);
  assert.equal((await q("select * from dojo_activity")).length, 0);
  console.log("Postgres checks passed");
} catch (e) {
  console.log(e.message, e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
