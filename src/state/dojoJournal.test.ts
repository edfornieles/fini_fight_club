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
    expect(store().recordBattleResult(restored, next)).toBeTruthy();
    expect(store().recordBattleResult(restored, next)).toBeNull();
    // The result stays up, and even a fresh look at it doesn't pay again.
    expect(store().recordBattleResult(store().cup!, next)).toBeNull();
    switchTo("account2");
    expect(store().bonds).toEqual({});
    switchTo("account1");
    expect(store().cup).toEqual({ ...run, settled: { ...next, share: 1 } });
    store().save({ cup: store().cup!.settled });
    expect(Object.values(store().bonds)).toEqual([1, 1, 1]);
    // The whole cup is one of the day's games, and later ones pay less.
    expect(store().paid?.used).toBe(1);
    const again = { ...store().cup!, battle: restored.battle };
    store().save({ cup: again });
    store().recordBattleResult(again, next);
    expect(store().paid?.used).toBe(1);
    expect(Array.from({ length: 5 }, () => store().payRace())).toEqual([1, 1, 1, 1, 0.25]);
  } finally {
    switchTo(null);
    vi.unstubAllGlobals();
  }
});
