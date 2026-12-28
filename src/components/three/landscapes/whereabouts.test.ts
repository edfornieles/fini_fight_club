import { landFor } from "./whereabouts";

describe("which place a town looks like", () => {
  it.each([
    ["london", 51.55, -0.02], ["new-york", 40.68, -73.94], ["shanghai", 31.23, 121.47], ["berlin", 52.5, 13.45], ["los-angeles", 34.02, -118.49], ["paris", 48.85, 2.29],
    ["big-city", 35.69, 139.69], ["big-city", 41.88, -87.63], ["big-city", -33.87, 151.21], ["big-city", 19.43, -99.13], ["big-city", 1.29, 103.85],
    ["mountains", 47.27, 11.39], ["mountains", 45.92, 6.87], ["mountains", 39.19, -106.82], ["mountains", 27.72, 85.32], ["mountains", 51.18, -115.57], ["mountains", 56.82, -5.11], ["mountains", -45.03, 168.66],
    ["seaside", 50.82, -0.14], ["seaside", 51.38, 1.39], ["seaside", 43.7, 7.27], ["seaside", 21.31, -157.86], ["seaside", 50.21, -5.48],
    ["old-town", 53.8, -1.55], ["old-town", 51.75, -1.26], ["old-town", 43.77, 11.25], ["old-town", 52.2, 0.12], ["old-town", 41.59, -93.62],
  ])("%s at %s, %s", (land, lat, lng) => expect(landFor({ lat, lng })).toBe(land));
});
