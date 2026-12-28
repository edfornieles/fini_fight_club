import { afterEach, beforeEach, expect, test, vi } from "vitest";

const reload = vi.fn();
beforeEach(() => {
  vi.resetModules();
  reload.mockClear();
  const kept = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.stubGlobal("location", { reload });
});
afterEach(() => vi.unstubAllGlobals());

test("a new version reloads the page, once a minute at most", async () => {
  vi.stubGlobal("fetch", async () => new Response());
  const { reloadForNewVersion, partMissing } = await import("./staleReload");
  expect(await reloadForNewVersion()).toBe(true);
  expect(partMissing()).toBe(false);
  expect(await reloadForNewVersion()).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(partMissing()).toBe(true);
});

test("with no connection it stays on the page and says so", async () => {
  vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch"); });
  const { reloadForNewVersion, onPartMissing, partMissing, forgetMissing } = await import("./staleReload");
  const told = vi.fn();
  onPartMissing(told);
  expect(await reloadForNewVersion()).toBe(false);
  expect(reload).not.toHaveBeenCalled();
  expect(told).toHaveBeenCalledOnce();
  expect(partMissing()).toBe(true);
  forgetMissing(); // they went to another page
  expect(partMissing()).toBe(false);
  expect(told).toHaveBeenCalledTimes(2);
});
