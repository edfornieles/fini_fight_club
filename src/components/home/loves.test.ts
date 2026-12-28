import { expect, it } from "vitest";
import { MOOD_SOURCES } from "../../lib/moodSources";
import { clockTown, loves } from "./loves";

it("offers only things that can really be linked", () => {
  const known = new Set(MOOD_SOURCES.map((s) => s.id));
  for (const l of loves("Europe/London")) {
    expect(known.has((l.link?.sourceId ?? l.sourceId)!), l.id).toBe(true);
    expect(!!l.link || l.ask!.popular.length > 3, l.id).toBe(true);
  }
});
it("leaves out what is a day late or never has a bad day", () => {
  for (const l of loves("Europe/London")) expect(["wonder", "moon"]).not.toContain(l.link?.sourceId ?? l.sourceId);
});
it("puts their own clock's city first, once", () => {
  const sky = (zone: string) => loves(zone).find((l) => l.id === "sky")!.ask!.popular.map((c) => c.label);
  expect(sky("Europe/London").filter((x) => x === "London")).toHaveLength(1);
  expect(sky("Europe/Madrid")[0]).toBe("Madrid");
  expect(clockTown("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  expect(clockTown("Etc/UTC")).toBe("");
  expect(clockTown("UTC")).toBe("");
});
