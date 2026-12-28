import { beforeEach, describe, expect, it, vi } from "vitest";

const HOUR = 36e5, DAY = 24 * HOUR, first = new Date(2027, 0, 4, 20, 0).getTime();
let kept: Map<string, string>, sent: { what: string; day: string; platform: string }[], ok: boolean, counts: boolean;

async function phone(state: object = { adult: true }) {
  vi.resetModules();
  kept = new Map([["fini", JSON.stringify(state)]]);
  sent = []; ok = true; counts = true;
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.stubGlobal("FiniNative", { load: () => kept.get("fini"), save: (s: string) => void kept.set("fini", s), status: () => JSON.stringify({ counts, platform: "android" }) });
  vi.stubGlobal("fetch", async (_: string, o: { headers: object; body: string }) => {
    expect(Object.keys(o.headers).sort()).toEqual(["apikey", "content-type"]);
    sent.push(JSON.parse(o.body));
    return { ok };
  });
  return import("./totals");
}
const whats = () => sent.map((s) => s.what);
beforeEach(() => vi.unstubAllGlobals());

describe("the daily totals", () => {
  it("counts a new phone once, its first spark, and its returns", async () => {
    const t = await phone();
    await t.countOpen(first);
    await t.countOnce("spark", first + HOUR);
    await t.countOnce("spark", first + HOUR);
    for (const later of [5 * HOUR, 20 * HOUR, 21 * HOUR, 3 * DAY, 8 * DAY, 9 * DAY, 40 * DAY]) await t.countOpen(first + later);
    expect(sent).toEqual(["new", "spark", "next_day", "week_later"].map((what) => ({ what, platform: "android", day: "2027-01-04" })));
  });
  it("tries again when there was no signal", async () => {
    const t = await phone();
    ok = false; await t.countOpen(first);
    ok = true; await t.countOpen(first + DAY);
    expect(whats()).toEqual(["new", "new", "next_day"]);
  });
  it("counts nobody in a test build, before the age question, or who already had Finiboos", async () => {
    let t = await phone(); counts = false; await t.countOpen(first); expect(sent).toEqual([]);
    t = await phone({}); await t.countOpen(first); expect(sent).toEqual([]);
    t = await phone({ adult: true, finis: [1077] }); await t.countOpen(first); await t.countOpen(first + DAY); expect(sent).toEqual([]);
  });
  it("stops when it is switched off, and never counts them as new again", async () => {
    const t = await phone();
    await t.countOpen(first);
    t.setCounted(false);
    await t.countOpen(first + DAY);
    expect(JSON.parse(kept.get("fini")!).uncounted).toBe(true);
    expect(kept.get("totals")).toBe('"before"');
    t.setCounted(true);
    await t.countOpen(first + DAY);
    expect(whats()).toEqual(["new"]);
  });
});
