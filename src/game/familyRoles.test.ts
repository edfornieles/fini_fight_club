import { describe, it, expect } from "vitest";
import {
  roleForClan, CLAN_ROLE, familyCycleMultiplier, matchupMultiplier, roleDamageMultiplier,
} from "./familyRoles";

const GAME_CLANS = [
  "Miners", "Cavemen Cuties", "Mystics", "Soldiers", "Artists",
  "Townspeople", "Royals", "Farmers", "Cooks", "Arms of the State",
  "Scribes", "Hourly", "Twice Daily",
];

describe("roleForClan — roles come from clan, spread across families", () => {
  it("every game clan maps to an explicit role", () => {
    for (const c of GAME_CLANS) expect(CLAN_ROLE[c]).toBeDefined();
  });

  it("the 13 clans are roughly evenly distributed across the 3 roles", () => {
    const counts = { tank: 0, striker: 0, healer: 0 } as Record<string, number>;
    for (const c of GAME_CLANS) counts[roleForClan(c)]++;
    // 13 clans across 3 roles → each role has 4–5, none empty or dominant.
    for (const r of ["tank", "striker", "healer"]) {
      expect(counts[r]).toBeGreaterThanOrEqual(4);
      expect(counts[r]).toBeLessThanOrEqual(5);
    }
  });

  it("unknown clans still get a stable role (deterministic hash)", () => {
    expect(roleForClan("Some New Clan")).toBe(roleForClan("Some New Clan"));
    expect(["tank", "striker", "healer"]).toContain(roleForClan("Some New Clan"));
  });

  it("role is independent of family — same family, different clans, different roles", () => {
    // Soldiers=tank, Cooks=striker, Mystics=healer — a BTC Fini could be any.
    expect(roleForClan("Soldiers")).toBe("tank");
    expect(roleForClan("Cooks")).toBe("striker");
    expect(roleForClan("Mystics")).toBe("healer");
  });
});

describe("familyCycleMultiplier — small ±8% advantage wheel", () => {
  it("SOL edges ETH, ETH edges DOGE (the stated chain)", () => {
    expect(familyCycleMultiplier("SOL", "ETH")).toBeCloseTo(1.08);
    expect(familyCycleMultiplier("ETH", "DOGE")).toBeCloseTo(1.08);
  });
  it("is symmetric — the reverse is a disadvantage", () => {
    expect(familyCycleMultiplier("ETH", "SOL")).toBeCloseTo(0.92);
    expect(familyCycleMultiplier("DOGE", "ETH")).toBeCloseTo(0.92);
  });
  it("same family is neutral", () => {
    expect(familyCycleMultiplier("SOL", "SOL")).toBe(1);
  });
  it("the edge is SMALL vs the role triangle (±8% << ±30%)", () => {
    expect(Math.abs(1 - familyCycleMultiplier("SOL", "ETH"))).toBeLessThan(
      Math.abs(1 - roleDamageMultiplier("tank", "striker")),
    );
  });
});

describe("matchupMultiplier — role triangle × family cycle", () => {
  it("stacks a strong role matchup with a family edge", () => {
    // Soldiers(tank) SOL vs Cooks(striker) ETH: tank>striker (1.3) × SOL>ETH (1.08).
    const m = matchupMultiplier({ family: "SOL", clan: "Soldiers" }, { family: "ETH", clan: "Cooks" });
    expect(m).toBeCloseTo(1.3 * 1.08);
  });
  it("role triangle dominates; family cycle only nudges", () => {
    // Same role (neutral 1.0) but SOL>ETH → just the ±8% nudge.
    const m = matchupMultiplier({ family: "SOL", clan: "Soldiers" }, { family: "ETH", clan: "Arms of the State" });
    expect(m).toBeCloseTo(1.08);
  });
});
