import { beforeEach, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});

it("gives three, and still knows after a reload", async () => {
  const { useFreeChats, freeLeft } = await import("./freeChats");
  expect(freeLeft(useFreeChats.getState())).toBe(3);
  expect([1, 2, 3].map(() => useFreeChats.getState().use())).toEqual([2, 1, 0]);
  vi.resetModules();
  const again = await import("./freeChats");
  expect(again.freeLeft(again.useFreeChats.getState())).toBe(0);
});
it("closes for the day when the server has none left, and keeps the rest for tomorrow", async () => {
  const { useFreeChats, freeLeft } = await import("./freeChats");
  useFreeChats.getState().use();
  useFreeChats.getState().shutToday();
  expect(freeLeft(useFreeChats.getState())).toBe(0);
  expect(freeLeft(useFreeChats.getState(), Date.now() + 864e5)).toBe(2);
});
it("puts up with nonsense in storage", async () => {
  kept.set("fini.freechats", "{\"used\":\"lots\"}");
  const { useFreeChats, freeLeft } = await import("./freeChats");
  expect(freeLeft(useFreeChats.getState())).toBe(3);
});
