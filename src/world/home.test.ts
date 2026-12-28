import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { MAX_ENERGY, PANTRY_SNACKS } from "../game/energy";
import type { Door } from "./account";
import { apply, cleanHome, closeness, dayOf, deed, emptyHome, favouriteFood, feedsLeft, giftNow, jobsFor, JOBS, newHome, type Act, type Home } from "./home";
import { act, alone, joinHome, leaveHome, saveHome, settle, shown, type Kept } from "./homeSync";

const T = Date.parse("2026-12-27T12:00:00Z"), DAY = 864e5;
const PIP = 1077;
// Joining a home reads the clock, so it has to be the same day as T.
beforeAll(() => { vi.useFakeTimers({ now: T, toFake: ["Date"] }); });
afterAll(() => { vi.useRealTimers(); });
const run = (h: Home, ...acts: Act[]) => acts.reduce((x, a) => apply(x, deed(a, T)).home, h);
const other = (Object.keys(PANTRY_SNACKS) as (keyof typeof PANTRY_SNACKS)[]).find((k) => k !== "picnic" && k !== favouriteFood(PIP))!;

test("the first three treats a day bring you closer even when full, then a full one leaves the next", () => {
  let h: Home = { ...newHome(), treats: { [other]: 9 } };
  for (let i = 0; i < 3; i++) h = run(h, { do: "feed", fini: PIP, treat: other });
  expect([closeness(h, PIP), h.treats[other], feedsLeft(h, PIP, T)]).toEqual([3, 6, 0]);
  expect(apply(h, deed({ do: "feed", fini: PIP, treat: other }, T)).ok).toBe(false);
  h = run(h, { do: "cup", finis: [PIP] });
  const fed = apply(h, deed({ do: "feed", fini: PIP, treat: other }, T));
  expect([fed.ok, fed.closer, fed.energy]).toEqual([true, 0, 1]);
  expect(apply(h, deed({ do: "feed", fini: PIP, treat: other }, T + DAY)).closer).toBe(1);
});
test("a favourite food counts double, and no treat means no meal", () => {
  const h = { ...newHome(), treats: { [favouriteFood(PIP)]: 1 } }, fed = apply(h, deed({ do: "feed", fini: PIP, treat: favouriteFood(PIP) }, T));
  expect(fed.closer).toBe(2);
  expect(apply(fed.home, deed({ do: "feed", fini: PIP, treat: favouriteFood(PIP) }, T)).ok).toBe(false);
});
test("one gift a day, in a row for a week, and a missed day starts again", () => {
  let h = newHome(), stars = 0;
  for (let d = 0; d < 7; d++) { const g = apply(h, deed({ do: "gift" }, T + d * DAY)); stars += g.stars; h = g.home; expect(apply(h, deed({ do: "gift" }, T + d * DAY)).ok).toBe(false); }
  expect(stars).toBe(265);
  expect([h.gift.streak, h.gear.starboots, h.treats.picnic]).toEqual([7, 1, 1]);
  expect(giftNow(h, T + 7 * DAY)).toEqual({ ready: true, day: 1 });
  expect(giftNow(h, T + 9 * DAY)).toEqual({ ready: true, day: 1 });
});
test("every day's jobs pay 90 once, and can all be done without a battle", () => {
  for (let d = 0; d < 40; d++) {
    const at = T + d * DAY, day = dayOf(at), doAll: Act[] = [{ do: "welcome", fini: PIP, day }, { do: "feed", fini: PIP, treat: "berry" }, { do: "visit", fini: PIP }, { do: "play", fini: PIP }];
    expect(new Set(jobsFor(day)).size).toBe(3);
    let h = newHome(), stars = 0;
    for (const a of [...doAll, ...doAll]) { const o = apply(h, deed(a, at)); h = o.home; stars += o.stars; }
    expect([stars, h.owed.reduce((n, o) => n + o.amount, 0), h.treats.honey ?? 0]).toEqual([90, 90, 1 + (favouriteFood(PIP) === "honey" ? 1 : 0)]);
  }
  expect(Object.values(JOBS).every((j) => j.need > 0)).toBe(true);
});
test("an adventure brings two treats once, one of them the favourite's favourite", () => {
  const o = apply(emptyHome(), deed({ do: "welcome", fini: PIP, day: dayOf(T) }, T));
  expect(o.treats).toHaveLength(2);
  expect(o.treats).toContain(favouriteFood(PIP));
  expect(apply(o.home, deed({ do: "welcome", fini: PIP, day: dayOf(T) }, T)).ok).toBe(false);
  expect(apply(emptyHome(), deed({ do: "welcome", fini: PIP, day: "2027-06-01" }, T)).ok).toBe(false);
});
test("gear moves between the bag and the Finiboo without being lost or copied", () => {
  let h = run(newHome(), { do: "gear", list: ["starboots", "teacosy"] }, { do: "wear", fini: PIP, gear: "starboots" });
  expect([h.gear.starboots, h.wearing[PIP]]).toEqual([0, "starboots"]);
  h = run(h, { do: "wear", fini: PIP, gear: "starboots" }, { do: "wear", fini: PIP, gear: "teacosy" });
  expect([h.gear.starboots, h.gear.teacosy, h.wearing[PIP]]).toEqual([1, 0, "teacosy"]);
  expect(run(h, { do: "use", finis: [PIP] }).wearing).toEqual({});
});
test("old treats become the new food one for one, and damaged data is dropped", () => {
  const h = cleanHome({ treats: { strawberry: 3, berry: 1, cookie: 2, honeycake: 1, jelly: 4, picnic: 1, gold: 9, chili: -2 }, energy: { [PIP]: { e: "x" } }, close: { 5: 3, [PIP]: 2 }, owed: [{ id: "a", amount: 9999 }] });
  expect(h.treats).toEqual({ berry: 4, acorn: 2, honey: 1, fizzy_pop: 4, picnic: 1 });
  expect([h.energy, h.close, h.owed]).toEqual([{}, { [PIP]: 2 }, []]);
  expect(cleanHome(null)).toEqual(emptyHome());
  const real = run(newHome(), { do: "gift" }, { do: "visit", fini: PIP }, { do: "cup", finis: [PIP] });
  expect(cleanHome(JSON.parse(JSON.stringify(real)))).toEqual(real);
});

/** The table as the server keeps it. `lose` drops the next answer after saving; `barge` lets another device in first. */
function server() {
  const s = { row: null as null | { home: Home; version: number }, lose: false, barge: null as null | (() => Promise<unknown>) };
  const door: Door = { url: "http://x", key: "k", token: async () => "t", fetch: (async (url: string, init: RequestInit) => {
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (init.method === "GET") return reply(200, s.row ? [JSON.parse(JSON.stringify(s.row))] : []);
    if (s.barge) { const go = s.barge; s.barge = null; await go(); }
    const b = JSON.parse(init.body as string);
    if (init.method === "POST") { if (s.row) return reply(409, { code: "23505" }); s.row = { home: b.home, version: b.version }; }
    else { if (!url.includes(`version=eq.${s.row!.version}&`)) return reply(200, []); s.row = { home: b.home, version: b.version }; }
    if (s.lose) { s.lose = false; throw new TypeError("gone"); }
    return reply(200, [{ version: b.version }]);
  }) as typeof fetch };
  return { s, sync: async (k: Kept) => settle(k, await saveHome(door, "p", k.waiting)) };
}
const does = (k: Kept, ...acts: Act[]) => acts.reduce((x, a) => act(x, a, T).kept, k);

test("two devices bring their things, keep each other's news, and claim the gift once", async () => {
  const { s, sync } = server();
  let web = joinHome(does(alone(), { do: "treats", list: ["honey"] }, { do: "visit", fini: PIP }), false);
  let app = joinHome(does(alone(), { do: "play", fini: PIP }), false), blank = joinHome(alone(), true);
  s.barge = async () => { app = await sync(app); }; // both arrive at an empty account together
  web = await sync(web);
  app = await sync(app);
  blank = await sync(blank);
  expect(shown(web).treats).toEqual({ berry: 6, acorn: 2, honey: 1 });
  expect(closeness(shown(app), PIP)).toBe(2);
  expect(shown(blank)).toEqual(shown(web));
  web = does(web, { do: "gift" });
  app = does(app, { do: "gift" }, { do: "feed", fini: PIP, treat: "berry" });
  s.barge = async () => { app = await sync(app); };
  web = await sync(web);
  app = await sync(app);
  expect(shown(web)).toEqual(shown(app));
  expect(web.waiting).toEqual([]);
  expect(shown(web).treats.berry).toBe(6); // 6, one from the one gift, one eaten
  expect(shown(web).owed.filter((o) => o.amount === 15)).toHaveLength(1);
});
test("a lost answer doesn't count anything twice, and news made while saving is kept", async () => {
  const { s, sync } = server();
  let k = joinHome(alone(), true);
  s.lose = true;
  await expect(sync(k)).rejects.toThrow();
  k = await sync(k);
  expect(shown(k).treats).toEqual(newHome().treats);
  const saving = sync(does(k, { do: "treats", list: ["honey"] }));
  await saving;
  k = does(k, { do: "treats", list: ["honey"] });
  s.lose = true;
  await expect(sync(k)).rejects.toThrow();
  k = await sync(k);
  expect(shown(k).treats.honey).toBe(2);
});
test("without the table the device carries on alone and hands over later", () => {
  const k = leaveHome(does(joinHome(does(alone(), { do: "visit", fini: PIP }), false), { do: "gift" }));
  expect([k.joined, k.waiting.length, k.home.gift.streak, closeness(k.home, PIP), k.home.treats.berry]).toEqual([false, 0, 1, 1, 4]);
});
test("a full home fits in the table", () => {
  let h = newHome();
  for (const day of [0, 1]) for (let i = 0; i < 100; i++) h = apply(h, deed({ do: "visit", fini: PIP }, T + day * DAY)).home;
  expect(MAX_ENERGY).toBe(5);
  expect(JSON.stringify(h).length).toBeLessThan(8000);
});
test("bought treats packed for a cup are used up, all of them or none", () => {
  const h = { ...newHome(), treats: { honey: 1, chili: 2 } };
  const packed = apply(h, deed({ do: "pack", list: ["honey", "chili"] }, T));
  expect([packed.ok, packed.home.treats.honey, packed.home.treats.chili]).toEqual([true, 0, 1]);
  const short = apply(h, deed({ do: "pack", list: ["chili", "honey", "honey"] }, T));
  expect([short.ok, short.home.treats]).toEqual([false, h.treats]);
});
