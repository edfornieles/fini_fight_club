import { beforeEach, describe, expect, it, vi } from "vitest";

const HOUR = 36e5, DAY = 24 * HOUR;
const first = new Date(2027, 0, 4, 20, 0).getTime();
let saved: Map<string, string>, sent: { what: string; first_day: string }[], ok: boolean;

async function site(host = "fini.boo", nav: object = {}) {
  vi.resetModules();
  vi.stubGlobal("location", { hostname: host });
  vi.stubGlobal("navigator", nav);
  return import("./visits");
}
beforeEach(() => {
  saved = new Map(); sent = []; ok = true;
  // Object.keys(localStorage) lists what is saved, as in a browser.
  vi.stubGlobal("localStorage", new Proxy({}, {
    get: (_, p) => p === "getItem" ? (k: string) => saved.get(k) ?? null : p === "setItem" ? (k: string, v: string) => void saved.set(k, v) : undefined,
    ownKeys: () => [...saved.keys()],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  }));
  vi.stubGlobal("fetch", async (_: string, o: { headers: object; body: string }) => {
    expect(Object.keys(o.headers).map((h) => h.toLowerCase())).not.toContain("authorization");
    sent.push(JSON.parse(o.body));
    return { ok };
  });
});
const whats = () => sent.map((s) => s.what);

describe("counting visits", () => {
  it("counts someone new once, then their return the next day and a week later", async () => {
    const v = await site();
    await v.countVisit(first);
    await v.countVisit(first + HOUR);
    await v.countVisit(first + 20 * HOUR);
    await v.countVisit(first + 21 * HOUR);
    await v.countVisit(first + 3 * DAY);
    await v.countVisit(first + 8 * DAY);
    await v.countVisit(first + 9 * DAY);
    await v.countVisit(first + 40 * DAY);
    expect(sent).toEqual(["new", "next_day", "week_later"].map((what) => ({ what, first_day: "2027-01-04" })));
  });
  it("doesn't call staying up past midnight coming back", async () => {
    const v = await site();
    await v.countVisit(first);
    await v.countVisit(first + 5 * HOUR);
    expect(whats()).toEqual(["new"]);
  });
  it("leaves out anyone who was here before counting began", async () => {
    saved.set("fini.freechats", "{}");
    const v = await site();
    await v.countVisit(first);
    await v.countVisit(first + DAY);
    await v.countOnce("spark", first + DAY);
    expect(sent).toEqual([]);
  });
  it("counts only a first spark and a first link", async () => {
    const v = await site();
    await v.countVisit(first);
    for (const w of ["spark", "link", "spark", "link"] as const) await v.countOnce(w, first + HOUR);
    expect(whats()).toEqual(["new", "spark", "link"]);
  });
  it("tries again when a count didn't arrive", async () => {
    const v = await site();
    ok = false; await v.countVisit(first);
    ok = true; await v.countVisit(first + HOUR);
    await v.countVisit(first + 2 * HOUR);
    expect(whats()).toEqual(["new", "new"]);
  });
  it("stops, and forgets the first day, when they switch it off", async () => {
    const v = await site();
    await v.countVisit(first);
    v.setCounted(false);
    expect(v.isCounted()).toBe(false);
    expect(saved.get("fini.visits.v1")).toBe('"off"');
    await v.countVisit(first + DAY);
    v.setCounted(true);
    await v.countVisit(first + DAY);
    expect(whats()).toEqual(["new"]);
  });
  it("only counts on the real site, and not where the browser says no", async () => {
    for (const [host, nav] of [["localhost", {}], ["fini-x.vercel.app", {}], ["fini.boo", { doNotTrack: "1" }], ["fini.boo", { globalPrivacyControl: true }], ["fini.boo", { webdriver: true }]] as const)
      await (await site(host, nav)).countVisit(first);
    expect(sent).toEqual([]);
    expect(saved.size).toBe(0);
  });
});
