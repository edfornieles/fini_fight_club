import { describe, expect, it } from "vitest";
import { BODIES, LOOP, PIECES, SHEET, blinking, burning, glintsAt, heat, moved, sparksAt, type Who } from "./motion";

const everyone = Object.keys(BODIES) as Who[];

describe("the moving Fight Club picture", () => {
  it("ends its loop exactly where it began", () => {
    for (const t of [0, 1.3, 4.75]) {
      for (const who of everyone) {
        const [x, y, w, h] = PIECES[who], a = moved(who, x + w / 3, y + h / 4, t), b = moved(who, x + w / 3, y + h / 4, t + LOOP);
        expect(b[0]).toBeCloseTo(a[0], 6); expect(b[1]).toBeCloseTo(a[1], 6);
        expect(blinking(who, t + LOOP)).toBe(blinking(who, t));
      }
      for (const i of [0, 1, 2]) expect(burning(i, t + LOOP)).toBeCloseTo(burning(i, t), 6);
      expect(heat(t + LOOP)).toBeCloseTo(heat(t), 6);
      expect(sparksAt(t + LOOP)).toHaveLength(sparksAt(t).length);
      expect(glintsAt(t + LOOP)).toHaveLength(glintsAt(t).length);
    }
  });

  it("only moves a little, so nobody shows the empty space behind them", () => {
    for (const who of everyone) {
      const [x, y, w, h] = PIECES[who];
      for (let t = 0; t < LOOP; t += 0.1) for (const u of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) {
        const px = x + w * u, py = y + h * v, [mx, my] = moved(who, px, py, t);
        expect(Math.hypot(mx - px, my - py)).toBeLessThan(22);
      }
    }
  });

  it("keeps every piece on the sheet", () => {
    for (const [, , w, h, sx, sy] of Object.values(PIECES)) { expect(sx + w).toBeLessThanOrEqual(SHEET[0]); expect(sy + h).toBeLessThanOrEqual(SHEET[1]); }
  });
});
