import { creditFor, homeTown } from "./homeTown";

const watching = (lat: number, lng: number, sourceId = "weather") => ({ sourceId, spot: { lat, lng } });

describe("the town a Finiboo stands in", () => {
  it.each([["london", 51.5085, -0.1257], ["new-york", 40.7143, -74.006], ["shanghai", 31.2222, 121.4581], ["berlin", 52.5244, 13.4105]])("%s, for its owner", (town, lat, lng) => {
    expect(homeTown(true, watching(lat, lng))).toBe(town);
  });
  it("never shows to anybody else", () => expect(homeTown(false, watching(51.5085, -0.1257))).toBeNull());
  it("is the meadow anywhere that isn't painted, or before the weather has answered", () => {
    expect(homeTown(true, watching(53.7965, -1.5478))).toBeNull();
    expect(homeTown(true, watching(48.8566, 2.3522))).toBeNull();
    expect(homeTown(true, { sourceId: "weather", spot: null })).toBeNull();
  });
  it("is only for the weather, not for wherever a team or the moon is", () => expect(homeTown(true, watching(51.5085, -0.1257, "moon"))).toBeNull());
  it("credits the painter", () => expect(creditFor("london")).toContain("elevenlabs.io"));
});
