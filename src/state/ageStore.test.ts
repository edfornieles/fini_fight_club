import { beforeEach, expect, it, vi } from "vitest";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), clear: () => kept.clear() });
const { useAccount } = await import("./accountStore");
const { useAge } = await import("./ageStore");

beforeEach(() => { localStorage.clear(); useAccount.setState({ id: null }); useAge.setState({ owner: "guest", age: null }); });

it("keeps one answer for each account on this device", () => {
  useAge.getState().say("grown");
  useAccount.setState({ id: "a" });
  expect(useAge.getState().age).toBeNull();
  useAge.getState().say("unsaid");
  useAccount.setState({ id: null });
  expect(useAge.getState().age).toBe("grown");
  expect(localStorage.getItem("fini.account.a.age")).toBe("unsaid");
});
it("asks again if what was kept makes no sense", () => {
  localStorage.setItem("fini.account.b.age", "constructor");
  useAccount.setState({ id: "b" });
  expect(useAge.getState().age).toBeNull();
});
