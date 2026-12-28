import { afterEach, expect, it, vi } from "vitest";
import { readJournal } from "./dojoStore";
import { BAG_SIZE, canPack, fillFree, newDojoRun } from "../game/dojo";

afterEach(() => vi.unstubAllGlobals());

it("gives a cup begun in the old shop a full bag, and leaves newer cups alone", () => {
  const { bag: _, ...old } = newDojoRun(3);
  const save = (cup: object) => vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ tierWins: {}, cup, resting: { a: cup } }) });
  save({ ...old, coins: 4, shop: [null, null, null, null], entered: true, round: 2 });
  const moved = readJournal("bagtest");
  expect([moved.cup?.bag.length, moved.cup?.round, moved.resting.a.bag.length]).toEqual([BAG_SIZE, 2, BAG_SIZE]);
  save({ ...old, bag: ["berry"] });
  expect(readJournal("bagtest").cup?.bag).toEqual(["berry"]);
});

it("fills any bag without spending a bought treat", () => {
  for (const size of [BAG_SIZE, BAG_SIZE + 1, 14]) {
    const bag = fillFree(size, ["honey"]);
    expect([bag.length, bag.filter((x) => x === "honey").length, fillFree(size).length]).toEqual([size, 1, size]);
  }
  expect([canPack("honey", {}, []), canPack("honey", { honey: 9 }, ["honey"]), canPack("berry", {}, ["berry"])]).toEqual([0, 1, 2]);
});
