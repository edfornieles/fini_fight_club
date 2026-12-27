import { DAY_PARTS } from "../../../lib/dayparts";
import { Light, rgb } from "./light";
import { LANDS, SCENES } from "./scenes";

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

  it.each(DAY_PARTS)("shade is darker than sun in %s light", (part) => {
    const l = new Light(part);
    expect(bright(l.tone("#c0a080", 0))).toBeLessThan(bright(l.tone("#c0a080", 1)));
    expect(l.tone("#c0a080", 0.5, 1)).toEqual(rgb(l.mix.haze));
  });
});
