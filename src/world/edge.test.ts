import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../lib/supabase", () => ({ isOnline: false, supabase: {} }));
import { useMoodLinks } from "../state/moodLinkStore";
import { edgeOf, edgeWords, forgetEdges, freshen, keepEdge, MOST } from "./edge";
import { feltOf, homecoming, inkOf } from "./soul";
import { MOOD_SOURCES } from "../lib/moodSources";
import { bubbles } from "../lib/bubbles";

const moon = { sourceId: "moon", config: {} }, NOW = 1.8e12;
beforeEach(() => { forgetEdges(); useMoodLinks.setState({ linksByToken: { 1: moon } }); });

describe("the edge a link gives in games", () => {
  it("is never more than three per cent, either way", () => {
    keepEdge(1, moon, { form: 99, subject: "The Moon" }, NOW);
    expect(edgeOf(1, NOW)).toBe(MOST);
    keepEdge(1, moon, { form: -99 }, NOW);
    expect(edgeOf(1, NOW)).toBe(-0.03);
    keepEdge(1, moon, { form: 0.5 }, NOW);
    expect(edgeOf(1, NOW)).toBeCloseTo(0.015);
  });
  it("is nothing without a link, without news, with old news, or with another link's news", () => {
    expect(edgeOf(2, NOW)).toBe(0);
    expect(edgeOf(1, NOW)).toBe(0);
    keepEdge(1, moon, { form: 1, subject: "The Moon" }, NOW);
    expect(edgeOf(1, NOW + 25 * 36e5)).toBe(0);
    useMoodLinks.setState({ linksByToken: { 1: { sourceId: "lights", config: {} } } });
    expect(edgeOf(1, NOW)).toBe(0);
    expect(edgeWords(1, NOW)).toBe("");
  });
  it("tells you in its own words, without a number", () => {
    keepEdge(1, moon, { form: 0.9, subject: "The Moon" }, NOW);
    expect(edgeWords(1, NOW)).toBe("Best day in ages for the Moon. I'm buzzing.");
    keepEdge(1, moon, { form: 0.1, subject: "The Moon" }, NOW);
    expect(edgeWords(1, NOW)).toBe("");
  });
  it("can be brought up to date, and never breaks a game", async () => {
    await freshen([1, 2]);
    expect(Math.abs(edgeOf(1))).toBeLessThanOrEqual(MOST);
    useMoodLinks.setState({ linksByToken: { 1: { sourceId: "gone", config: {} } } });
    await expect(freshen([1])).resolves.toBeUndefined();
  });
});

it("comes home with something to say about every kind of link, in a few short bubbles", () => {
  for (const s of MOOD_SOURCES) {
    const told = homecoming(s.id, { mood: "happy", headline: "x", subject: "The Moon", now: "Something true about today." });
    expect(told, s.id).toContain("Something true about today.");
    expect(bubbles(told).length, s.id).toBeLessThanOrEqual(4);
    expect(inkOf(s.id, { mood: "happy", headline: "", subject: "The Moon" })).toMatch(/^Today something moved into me/);
  }
});

it("never says on the shared picture where someone lives or what day they are waiting for", () => {
  for (const id of ["weather", "sea", "bigday"]) for (const weather of ["clear", "rain", "snow", "storm", "wind", "frost", "fog", "grey"] as const)
    expect(feltOf(id, { mood: "neutral", headline: "Rain in Leeds", subject: "Leeds", now: "It's raining in Leeds.", weather }).card, id).not.toContain("Leeds");
});
it("feels a narrow loss as a loss, although the calm mood calls it neutral", () => {
  expect(feltOf("sports", { mood: "neutral", headline: "Arsenal lost to Chelsea 0–1", subject: "Arsenal" }).card).toMatch(/lost/);
  expect(feltOf("sports", { mood: "neutral", headline: "Leeds beat Hull 1–0", subject: "Leeds" }).card).toMatch(/won/);
  expect(feltOf("weather", { mood: "neutral", headline: "", subject: "Leeds", weather: "rain" }).after).toMatch(/lovely/);
});
