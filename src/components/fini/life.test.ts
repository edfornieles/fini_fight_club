import { describe, expect, it } from "vitest";
import { NO_GAME } from "../three/football/days";
import { lifeOf } from "./life";

const none = { mood: "happy", sourceId: null, weather: null, football: false, game: null, headline: null } as const;
const noon = { hour: 12, tired: false, woken: true };

describe("where a Finiboo lives", () => {
  it("lives in its town's weather", () => {
    expect(lifeOf({ ...none, sourceId: "weather", weather: "downpour", mood: "neutral" }, noon)).toMatchObject({ source: "weather", sky: "rain", mood: "calm" });
    expect(lifeOf({ ...none, sourceId: "weather", weather: "hail", mood: "sad" }, noon).sky).toBe("storm");
  });
  it("is at the football only for a football team", () => {
    const won = { ...none, sourceId: "sports", headline: "🎉 Arsenal beat Leeds 2–0" };
    const game = (kind: "win" | "match") => ({ ...NO_GAME, kind });
    expect(lifeOf({ ...won, football: true, game: game("win") }, noon)).toMatchObject({ source: "football", pose: "win", mood: "happy" });
    expect(lifeOf({ ...won, mood: "sad", football: true, game: game("match") }, noon).mood).toBe("calm");
    expect(lifeOf(won, noon).source).not.toBe("football");
    expect(lifeOf({ ...won, headline: "😞 Arsenal lost to Leeds 0–2", mood: "sad" }, noon)).toMatchObject({ pose: "loss", mood: "sad" });
  });
  it("isn't sad at bedtime", () => expect(lifeOf({ ...none, sourceId: "daycycle", mood: "sad" }, { ...noon, hour: 22 }).mood).toBe("happy"));
  it("sleeps at night, and wakes up once in the morning", () => {
    expect(lifeOf(none, { ...noon, hour: 2 }).sleep).toBe("night");
    expect(lifeOf(none, { ...noon, hour: 8, woken: false }).sleep).toBe("morning");
    expect(lifeOf(none, { ...noon, hour: 8 }).sleep).toBe("");
  });
});
