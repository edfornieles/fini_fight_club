import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { line } from "../game/budTalk";
import { clipUrl } from "./clipCache";
import { DETERMINED, isSulking, SO_SO, SULKS } from "./sulks";

const now = 1_800_000_000_000, minute = 60_000;
const battle = (outcome: "you" | "them" | "draw", ago: number, ids = [1, 2, 3]) => ({ outcome, at: now - ago * minute, ids });

describe("losing", () => {
  it("only uses faces that are on the sheet, and never a smile", () => {
    for (const f of [...SULKS.map((s) => s.face), DETERMINED, SO_SO]) {
      expect(Math.min(f.eyes, f.mouth, f.brows)).toBeGreaterThanOrEqual(0);
      expect(f.mouth).toBeGreaterThan(0); // 0 keeps their own mouth, which smiles
    }
  });
  it("only uses moves that can be fetched, or they would stand there happily instead", () => {
    for (const s of SULKS) {
      expect(clipUrl(s.clip)).toBeTruthy();
      expect(existsSync(`public/anim/${s.clip}.glb`)).toBe(true);
    }
  });
  it("lasts until they win, are cheered up, or enough time goes by", () => {
    expect(isSulking(1, [battle("them", 5)], undefined, now)).toBe(true);
    expect(isSulking(9, [battle("them", 5)], undefined, now)).toBe(false);
    expect(isSulking(1, [battle("you", 1), battle("them", 5)], undefined, now)).toBe(false);
    expect(isSulking(1, [battle("draw", 1)], undefined, now)).toBe(false);
    expect(isSulking(1, [battle("them", 5)], now - 2 * minute, now)).toBe(false);
    expect(isSulking(1, [battle("them", 5)], now - 9 * minute, now)).toBe(true);
    expect(isSulking(1, [battle("them", 121)], undefined, now)).toBe(false);
    expect(isSulking(1, undefined, undefined, now)).toBe(false);
  });
  it("never blames whoever chose the team", () => {
    for (let i = 0; i < 12; i++) expect(line("lost", i * 1000)).not.toMatch(/\b(you|your|order|we stood)\b/i);
  });
});
