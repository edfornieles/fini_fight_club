import { expect, it, vi } from "vitest";
import { useDojoCareer } from "./dojoStore";
import { useAccount } from "./accountStore";
import { newDojoRun, stepDojo } from "../game/dojo";
it("isolates people on one browser, restores a fight and commits one reward", () => {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
  });
  const switchTo = (id: string | null) => useAccount.setState({ id });
  try {
    switchTo("account1");
    const run = stepDojo(newDojoRun(3), { type: "fight" });
    const store = useDojoCareer.getState;
    store().save({ cup: run });
    switchTo("account2");
    expect(store().cup).toBeNull();
    switchTo("account1");
    const restored = store().cup!;
    expect(restored).toEqual(run);
    const next = stepDojo(restored, { type: "continue" });
    store().recordBattleResult(restored, next);
    store().recordBattleResult(restored, next);
    switchTo("account2");
    expect(store().bonds).toEqual({});
    switchTo("account1");
    expect(store().cup).toEqual(next);
    expect(Object.values(store().bonds)).toEqual([1, 1, 1]);
  } finally {
    switchTo(null);
    vi.unstubAllGlobals();
  }
});
