import { beforeEach, expect, it, vi } from "vitest";

let saved: Map<string, string>, sent: [string, object][], ok: boolean;
const fresh = () => { vi.resetModules(); return import("./softToys"); };
beforeEach(() => {
  saved = new Map(); sent = []; ok = true;
  vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) });
  vi.stubGlobal("fetch", async (url: string, o: { headers: object; body: string }) => {
    expect(Object.keys(o.headers).map((h) => h.toLowerCase())).not.toContain("authorization");
    sent.push([url.split("/").at(-1)!, JSON.parse(o.body)]);
    return { ok };
  });
});

it("counts one vote for each browser, however often it is pressed", async () => {
  const t = await fresh();
  expect(t.wanted()).toBeNull();
  await Promise.all([t.wantToy("pair"), t.wantToy("aliboo")]);
  expect(await t.wantToy("jenboo")).toBe(true);
  expect(await (await fresh()).wantToy("jenboo")).toBe(true);
  expect(sent).toEqual([["toy_vote", { which: "pair" }]]);
  expect((await fresh()).wanted()).toBe("pair");
});
it("lets them try again when it wasn't saved, and takes only the three", async () => {
  const t = await fresh();
  ok = false;
  expect(await t.wantToy("aliboo")).toBe(false);
  expect(t.wanted()).toBeNull();
  ok = true;
  expect(await t.wantToy("aliboo")).toBe(true);
  expect(await (await fresh()).wantToy("montague")).toBe(false);
});
it("keeps the email apart from the vote, and never keeps it on the device", async () => {
  const t = await fresh();
  expect([await t.tellMe("not one", "pair"), await t.tellMe(" a@b.example ", "pair")]).toEqual(["bad", "ok"]);
  ok = false;
  expect(await t.tellMe("a@b.example", "pair")).toBe("later");
  expect(sent[0]).toEqual(["toy_news_join", { address: "a@b.example", which: "pair" }]);
  expect([...saved.values()].join()).not.toMatch(/@/);
});
