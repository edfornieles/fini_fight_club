import { expect, it, vi } from "vitest";
import { cleanBond } from "../game/bond";
import { roster } from "../game/run/roster";
import { readJournal } from "../state/dojoStore";
import { newNames } from "./newNames";

it("gives what was written down before a name changed today's name, once", () => {
  expect(newNames("We beat Marxboo! Marxboo waved.")).toBe("We beat Marxiboo! Marxiboo waved.");
  expect(newNames(newNames("Marxboo"))).toBe("Marxiboo");
  expect(newNames(null)).toBe(null);
  expect(roster.find((f) => f.tokenId === 11818)!.name).toBe("Marxiboo");
  expect(roster.some((f) => newNames(f.name) !== f.name)).toBe(false);
});
it("reaches the diary from the account and the battles kept here", () => {
  expect(cleanBond({ diary: [{ at: 1, icon: "", text: "Marxboo got there before me." }] }).diary[0].text).toBe("Marxiboo got there before me.");
  const saved = JSON.stringify({ history: [{ at: 1, outcome: "you", rival: "Marxboo", round: 1, star: 1, ids: [1] }] });
  vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "fini.dojo.v2.names" ? saved : null) });
  expect(readJournal("names").history[0].rival).toBe("Marxiboo");
  vi.unstubAllGlobals();
});
