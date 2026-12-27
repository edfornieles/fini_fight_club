import { describe, it, expect } from "vitest";
import { finiVoiceLine } from "./finiVoice";
import { daycycleReading, moodSourceById } from "./moodSources";

describe("finiVoiceLine", () => {
  it("substitutes subject cleanly for weather and sports", () => {
    const weather = finiVoiceLine({ tokenId: 1077, mood: "happy", sourceId: "weather", weather: "clear", subject: "Tokyo" });
    expect(weather).toContain("Tokyo");
    expect(weather).not.toContain("{subject}");

    const sports = finiVoiceLine({ tokenId: 1077, mood: "sad", sourceId: "sports", subject: "Arsenal" });
    expect(sports).toContain("Arsenal");
    expect(sports).not.toContain("{subject}");
  });

  it("prioritizes care reactions over passive mood lines", () => {
    const line = finiVoiceLine({ tokenId: 1024, mood: "neutral", sourceId: "weather", weather: "rain", subject: "London", care: "feed", variant: 1 });
    expect(line).not.toContain("London");
    expect(line.length).toBeGreaterThan(5);
  });

  it("cycles deterministically across variants", () => {
    const a = finiVoiceLine({ tokenId: 1083, mood: "happy", variant: 0 });
    const b = finiVoiceLine({ tokenId: 1083, mood: "happy", variant: 1 });
    expect(a).not.toBe(b);
  });
});

describe("daycycle mood source", () => {
  it("is registered in MOOD_SOURCES with no required fields", () => {
    const src = moodSourceById("daycycle");
    expect(src).toBeDefined();
    expect(src?.fields).toHaveLength(0);
  });

  it("maps morning, evening, and night hours to cozy moods", () => {
    expect(daycycleReading(9).mood).toBe("happy");
    expect(daycycleReading(14).mood).toBe("happy");
    expect(daycycleReading(19).mood).toBe("neutral");
    expect(daycycleReading(23).mood).toBe("sad");
    expect(daycycleReading(3).mood).toBe("sad");
  });
});
