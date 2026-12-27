import { DAY_PARTS } from "../../../lib/dayparts";
import { Light, rgb } from "./light";
import { LANDS, SCENES } from "./scenes";
import { stop } from "./tour";

const bright = (c: number[]) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;

describe("landscapes", () => {
  it.each(LANDS)("%s leaves room for the weather and whoever lives there", (name) => {
    const { flats, floor } = SCENES[name];
    expect(flats[0].z).toBe(-32); // the sky, behind the weather's sun, moon and clouds
    for (const f of flats.slice(1)) {
      expect(f.z).toBeGreaterThan(-30); // hills and roofs stay in front of the rain clouds
      expect(f.z).toBeLessThan(-6); // nothing stands where the Finiboos play
    }
    expect(floor.back).toBeLessThan(-6);
  });

  it("lets things go by only behind the Finiboos, and out of sight before they come round again", () => {
    for (const name of LANDS) for (const m of SCENES[name].movers ?? []) {
      expect(m.flat.z).toBeGreaterThan(-30);
      expect(m.flat.z).toBeLessThan(-6);
      expect(Math.min(Math.abs(m.from), Math.abs(m.to))).toBeGreaterThan(30);
    }
  });

  it.each(DAY_PARTS)("shade is darker than sun in %s light", (part) => {
    const l = new Light(part);
    expect(bright(l.tone("#c0a080", 0))).toBeLessThan(bright(l.tone("#c0a080", 1)));
    expect(l.tone("#c0a080", 0.5, 1)).toEqual(rgb(l.mix.haze));
  });

  it("takes every battle of a cup somewhere else, and the same cup back to the same places", () => {
    const starts = new Set<string | null>();
    for (let tour = 1; tour < 60; tour++) {
      const way = LANDS.map((_, i) => stop(tour, i + 1, LANDS));
      expect(new Set(way).size).toBe(LANDS.length);
      expect(way).toEqual(LANDS.map((_, i) => stop(tour, i + 1, LANDS)));
      starts.add(way[0]);
    }
    expect(starts.size).toBe(6); // every cup opens in a city people know
  });
});
