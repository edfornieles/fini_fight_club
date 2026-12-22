import { it, expect, vi, afterEach } from "vitest";
import { recordKey, standings } from "./records";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("sorts saved times by driver within one account and skips invalid records", () => {
  const records = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => records.get(key) });
  const save = (owner: string, id: number, best: number) =>
    records.set(recordKey(owner, id), JSON.stringify({ best, races: 4, wins: 1, place: 1 }));
  save("guest", 1, 54);
  save("guest", 2, 52);
  save("loaner", 3, 50);
  records.set(recordKey("guest", 4), "{");
  const drivers = [1, 2, 3, 4].map((tokenId) => ({ tokenId }));
  expect(standings("guest", drivers).map((r) => r.f.tokenId)).toEqual([2, 1]);
  expect(standings("loaner", drivers).map((r) => r.f.tokenId)).toEqual([3]);
});
it("preserves a cup result with a damaged replay without loading it into the race", () => {
  const raw = {
    races: 1,
    wins: 0,
    best: 50,
    place: 2,
    cups: { 0: { time: 50, place: 2, seed: 1, trace: [null] } },
  };
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(raw) });
  const [driver] = standings("guest", [{ tokenId: 1 }]);
  expect(driver.book.cups?.[0]).toMatchObject({ time: 50, place: 2, trace: [] });
});
