import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
// Run in memory with @electric-sql/pglite, without a linked Supabase project.
const db = new PGlite();
const ids = [1, 2, 3].map((i) => "00000000-0000-4000-8000-00000000000" + i);
const bigId = "00000000-0000-4000-8000-000000000004";
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
try {
  await db.exec(
    "create schema auth; create role anon;create role authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;",
  );
  for (let id of ids) await q("insert into auth.users values($1)", [id]);
  for (const file of ["0029_dojo_cups_and_mat", "0030_friends_only_trades", "0034_dojo_binder_60", "0038_club_room_for_60", "0040_bigger_star_rewards", "0041_fini_home", "0044_first_wave", "0053_say_no_to_a_swap", "0053_say_no_to_a_swap"])
    await db.exec(fs.readFileSync(`supabase/migrations/${file}.sql`, "utf8"));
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
  // Friends only: without the link nobody else sees the offer, even the player holding the wanted card.
  for (const stranger of [1, 2]) {
    assert.deepEqual((await mat(stranger)).offers, []);
    assert.deepEqual((await mat(stranger, "view", null, null, ids[0])).offers, []);
    await assert.rejects(q("select * from dojo_offers"), /permission denied/);
    // Knowing the exact pair is not enough to accept, or to learn that an offer exists.
    await assert.rejects(mat(stranger, "accept", 1068, 1077), /Offer changed/);
    await assert.rejects(mat(stranger, "accept", 1068, 1077, ids[0]), /Offer changed/);
  }
  await user(null);
  await assert.rejects(q("select * from dojo_offers"), /permission denied/);
  await assert.rejects(q("select dojo_mat($1,'view',null,0,null,null,$2)", [ids[1], offer]), /permission denied/);
  // The link shows that one offer and nothing else, and names no one.
  const other = (await mat(0, "list", 1029, 1046)).offers.find((o) => o.id !== offer).id;
  assert.deepEqual((await mat(1, "view", null, null, offer)).offers, [
    { id: offer, give: 1077, want: 1068, mine: false },
  ]);
  assert.deepEqual((await mat(1)).offers, []);
  // Holding a link does not let anyone else cancel the offer.
  await mat(1, "cancel", null, null, other);
  assert.equal((await mat(0)).offers.length, 2);
  assert.equal((await mat(0, "cancel", null, null, other)).offers.length, 1);
  await assert.rejects(mat(0, "accept", 1068, 1077, offer));
  await assert.rejects(mat(1, "accept", 1046, 1077, offer));
  let b = await mat(1, "accept", 1068, 1077, offer);
  assert.equal(b.cards[0], 1077);
  assert.equal(b.offers.length, 0);
  assert.deepEqual((await mat(2, "view", null, null, offer)).offers, []);
  await assert.rejects(mat(2, "accept", 1068, 1077, offer));
  assert.equal((await mat(0)).cards[0], 1068);
  assert.equal((await mat(0)).activity.length, 1);
  // A friend can turn an offer down. Its owner is told why, the link stops working and the card is free again.
  const turned = async (give, want, action, by = 1) => {
    const id = (await mat(0, "list", give, want)).offers.find((o) => o.give === give).id;
    await mat(0, "decline", null, null, id);
    assert.equal((await mat(0)).offers.find((o) => o.id === id).said, undefined); // not by its own owner
    const cards = (await mat(by)).cards;
    assert.deepEqual((await mat(by, action, null, null, id)).cards, cards);
    assert.deepEqual((await mat(2, "view", null, null, id)).offers, []);
    await assert.rejects(mat(by, "accept", want, give, id), /Offer already taken|Check your cards/);
    return (await mat(0)).offers.find((o) => o.id === id).said;
  };
  assert.equal(await turned(1029, 1046, "decline"), "no");
  assert.equal(await turned(1029, 1046, "favourite"), "favourite"); // offered again without clearing the old answer
  const answered = (await mat(0)).offers;
  assert.equal(answered.length, 1);
  assert.equal((await mat(0, "cancel", null, null, answered[0].id)).offers.length, 0);
  assert.equal(await turned(1068, 10, "favourite", 2), "have");
  await mat(0, "cancel", null, null, (await mat(0)).offers[0].id);
  await mat(1, "decline", null, null, ids[0]); // no such offer, and nothing is given away
  let c = (await mat(2, "list", 10, 1077)).offers[0].id;
  await mat(2, "cancel", null, null, c);
  await assert.rejects(mat(1, "accept", 1077, 10, c));
  let pack = await mat(1, "pack");
  assert.equal(pack.cards.length, 6);
  await assert.rejects(mat(1, "pack"));
  for (let j = 0; j < 2; j++)
    assert.equal((await mat(1, "view", null, null, null, [{ id: ids[2], amount: 25 }])).stars, 25);
  // The biggest single rewards the game pays (a Moonlit cup win, 355) must sync, or the player is stuck offline.
  await assert.rejects(mat(1, "view", null, null, null, [{ id: ids[0], amount: 401 }]), /Invalid credit/);
  assert.equal((await mat(1, "view", null, null, null, [{ id: ids[0], amount: 355 }])).stars, 380);
  // A big collection brought from the device still connects and can swap (0038 widened the old limit of 9).
  const big = [1068, 1046, 1045, 121, 1083, 1024, 1179, 1095, 10, 1214, 1004];
  await db.exec("reset role");
  await q("insert into auth.users values($1)", [bigId]);
  await db.exec("set role authenticated;set test.uid='" + bigId + "'");
  const asBig = async (action, giving = null, wanted = null) =>
    (await q("select dojo_mat($1,$2,$3,0,$4,$5) as mat", [bigId, action, big, giving, wanted]))[0].mat;
  assert.equal((await asBig("view")).cards.length, big.length);
  const bigOffer = (await asBig("list", 1214, 1029)).offers[0].id;
  assert.ok((await mat(0, "accept", 1029, 1214, bigOffer)).cards.includes(1214));
  await db.exec("set test.uid='" + bigId + "'");
  const after = (await asBig("view")).cards;
  assert.equal(after.length, big.length);
  assert.ok(after.includes(1029) && !after.includes(1214));
  await user(1);
  await assert.rejects(q("select * from dojo_club"));
  await user(0);
  assert.equal((await q("select * from dojo_activity")).length, 2);
  await user(2);
  assert.equal((await q("select * from dojo_activity")).length, 0);
  // Packs (0044): nobody can read or change the list of cards, and the odds are the ones players are told.
  await user(0);
  await assert.rejects(q("select * from fini_cards"), /permission denied/);
  await assert.rejects(q("select dojo_mat($1,'list',null,0,1046,4321)", [ids[0]]), /Check your cards/);
  await db.exec("reset role");
  const tiers = new Map((await q("select token,tier from fini_cards")).map((r) => [r.token, r.tier])), drawn = {};
  const everyone = [...tiers.keys()], rich = ids[2];
  await q("update dojo_club set stars=1000000 where player=$1", [rich]);
  for (let i = 0; i < 1500; i++) {
    await db.exec("reset role");
    await q("update dojo_club set cards='{1068,10,121}' where player=$1", [rich]);
    const { cards } = await mat(2, "pack");
    assert.equal(new Set(cards).size, 6);
    for (const id of cards.slice(3)) { const t = Math.max(2, tiers.get(id)); drawn[t] = (drawn[t] ?? 0) + 1; }
  }
  for (const [tier, share] of [[2, 55], [3, 25], [4, 14], [5, 5], [6, 1]]) {
    const got = drawn[tier] / 45;
    assert.ok(Math.abs(got - share) < 1 + Math.sqrt(share) / 2, `tier ${tier}: ${got} in 100, not ${share}`);
  }
  console.log("Drawn in 100:", Object.fromEntries(Object.entries(drawn).map(([t, n]) => [t, +(n / 45).toFixed(1)])));
  // The last two come together, and then there is no one left to charge for.
  await db.exec("reset role");
  await q("update dojo_club set cards=$1 where player=$2", [everyone.slice(0, -2), rich]);
  assert.equal((await mat(2, "pack")).cards.length, everyone.length);
  await assert.rejects(mat(2, "pack"), /You have everyone/);
  const worth = async (tier) => {
    const id = everyone.findLast((x, i) => i > 2 && tiers.get(x) === tier), before = (await mat(2)).stars;
    return (await mat(2, "retire", id)).stars - before;
  };
  assert.deepEqual([await worth(1), await worth(3), await worth(4), await worth(5), await worth(6)], [40, 65, 90, 160, 260]);
  // A first sign-in brings what a device can collect. What is over the limit stays out, and nobody is refused.
  const start = async (cards, stars) => {
    await db.exec("reset role");
    await q("delete from dojo_club where player=$1", [ids[1]]);
    await user(1);
    return (await q("select dojo_mat($1,'view',$2,$3) as mat", [ids[1], cards, stars]))[0].mat;
  };
  const old = [1077, 1029, 1081], rare = (tier) => everyone.filter((id) => tiers.get(id) === tier);
  const first = JSON.parse("[" + fs.readFileSync("supabase/migrations/0044_first_wave.sql", "utf8").match(/first_thirty constant int\[\] := '\{([\d,]+)\}'/)[1] + "]");
  assert.deepEqual(await start(first, 273).then((m) => [m.cards, m.stars]), [first, 273]);
  const fresh = (tier) => rare(tier).filter((id) => !first.includes(id));
  const honest = [...first, ...fresh(1).slice(0, 17), ...fresh(5).slice(0, 10), ...fresh(6).slice(0, 3)];
  assert.deepEqual((await start(honest, 5000)).cards, honest);
  assert.deepEqual((await start([...fresh(6), ...old], 100)).cards, [...fresh(6).slice(0, 3), ...old]);
  assert.deepEqual((await start([...old, ...fresh(5), ...fresh(6)], 100)).cards, [...old, ...fresh(5).slice(0, 10), ...fresh(6).slice(0, 3)]);
  const all = await start(everyone, 2000000000);
  assert.deepEqual([all.cards.length, all.stars, all.cards.slice(0, 3)], [60, 5000, everyone.slice(0, 3)]);
  // Once a collection is on the account, what a device says no longer matters.
  await user(1);
  assert.deepEqual((await q("select dojo_mat($1,'view',$2,9000) as mat", [ids[1], old]))[0].mat, all);
  await assert.rejects(start([1077, 1029, 4321], 100), /Check your team/);
  // Everyone's home is their own: nobody else can read it, change it or put one in their name.
  await user(0);
  await q("insert into fini_home(player,home) values($1,'{\"treats\":{\"berry\":3}}')", [ids[0]]);
  await assert.rejects(q("insert into fini_home(player,home) values($1,'{}')", [ids[0]]), /duplicate key/);
  await assert.rejects(q("insert into fini_home(player,home) values($1,'{}')", [ids[1]]), /row-level security/);
  const save = (from) => q("update fini_home set home='{}',version=$1 where player=$2 and version=$3 returning version", [from + 1, ids[0], from]);
  assert.equal((await save(1)).length, 1);
  assert.equal((await save(1)).length, 0); // too late: another device saved first
  await assert.rejects(q("update fini_home set player=$1", [ids[1]]), /row-level security/);
  await assert.rejects(q("update fini_home set home='[]'"), /check constraint/);
  await assert.rejects(q("update fini_home set home=$1", [JSON.stringify({ x: "y".repeat(40000) })]), /check constraint/);
  await user(1);
  assert.equal((await q("select * from fini_home")).length, 0);
  assert.equal((await q("update fini_home set home='{}' returning version")).length, 0);
  await user(null);
  await assert.rejects(q("select * from fini_home"), /permission denied/);
  console.log("Postgres checks passed");
} catch (e) {
  console.log(e.message, e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
