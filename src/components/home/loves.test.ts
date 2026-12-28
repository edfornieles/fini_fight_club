import { expect, it } from "vitest";
import { MOOD_SOURCES } from "../../lib/moodSources";
import { askFor } from "../three/football/teams";
import { clockTown, loves } from "./loves";

it("offers only things that can really be linked", () => {
  const known = new Set(MOOD_SOURCES.map((s) => s.id));
  for (const l of loves("Europe/London")) {
    expect(known.has((l.link?.sourceId ?? l.sourceId)!), l.id).toBe(true);
    expect(!!l.link || l.ask!.popular.length > 3, l.id).toBe(true);
  }
});
it("leaves out what is a day late or never has a bad day, and prices we may not sell on", () => {
  for (const l of loves("Europe/London")) expect(["wonder", "moon", "company", "coin"]).not.toContain(l.link?.sourceId ?? l.sourceId);
});
it("starts with teams from where they are, all of them ones it has scores for", () => {
  const teams = (zone: string) => loves(zone)[0].ask!.popular.map((c) => c.config.team);
  expect(teams("Europe/London")[0]).toBe("Arsenal");
  expect(new Set(teams("America/New_York").map((t) => askFor(t).sport)).size).toBe(5);
  for (const t of [...teams("Europe/London"), ...teams("America/New_York")]) expect(askFor(t).id, t).not.toBe("");
});
it("puts their own clock's city first, once", () => {
  const sky = (zone: string) => loves(zone).find((l) => l.id === "sky")!.ask!.popular.map((c) => c.label);
  expect(sky("Europe/London").filter((x) => x === "London")).toHaveLength(1);
  expect(sky("Europe/Madrid")[0]).toBe("Madrid");
  expect(clockTown("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  expect(clockTown("Etc/UTC")).toBe("");
  expect(clockTown("UTC")).toBe("");
});
