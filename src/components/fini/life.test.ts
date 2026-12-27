import { describe, expect, it } from "vitest";
import { lifeOf } from "./life";

const none = { mood: "happy", sourceId: null, weather: null, football: false, headline: null } as const;
const noon = { hour: 12, tired: false, woken: true };

describe("where a Finiboo lives", () => {
  it("lives in its town's weather", () => {
    expect(lifeOf({ ...none, sourceId: "weather", weather: "downpour", mood: "neutral" }, noon)).toMatchObject({ source: "weather", sky: "rain", mood: "calm" });
    expect(lifeOf({ ...none, sourceId: "weather", weather: "hail", mood: "sad" }, noon).sky).toBe("storm");
  });
  it("is at the football only for a football team", () => {
    const won = { ...none, sourceId: "sports", headline: "🎉 Arsenal beat Leeds 2–0" };
    expect(lifeOf({ ...won, football: true }, noon)).toMatchObject({ source: "football", pose: "win" });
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
