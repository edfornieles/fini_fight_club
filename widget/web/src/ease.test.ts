import { expect, it } from "vitest";
import { ease } from "./ease";

/** Plays a phone whose frames take this long at each sharpness, and says how sharp it ends up. */
function play(ms: (sharp: number) => number, frames = 3000) {
  const next = ease();
  let sharp = 1.75;
  for (let i = 0; i < frames; i++) sharp = next(ms(sharp)) ?? sharp;
  return sharp;
}

it("leaves a quick phone as sharp as can be", () => expect(play(() => 16.7)).toBe(1.75));
it("softens the picture until a slower phone keeps up", () => expect(play((s) => 13 * s * s)).toBe(1.4));
it("goes as low as it may for a very slow one", () => expect(play((s) => 60 * s * s)).toBe(1));
it("stays sharp when it's the phone's own limit, not the drawing", () => expect(play(() => 33.3)).toBe(1.75));
it("takes no notice of a pause", () => { let n = 0; expect(play(() => (n++ % 50 ? 16.7 : 4000))).toBe(1.75); });
