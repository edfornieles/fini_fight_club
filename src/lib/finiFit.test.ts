import { describe, expect, it } from "vitest";
import { Box3, Group, PerspectiveCamera, Vector3 } from "three";
import { fitScale } from "./finiFit";

const view = (aspect: number) => { const c = new PerspectiveCamera(35, aspect, 0.1, 100); c.position.set(0, 1.02, 4.1); return c; };
const holder = () => { const g = new Group(); new Group().add(g); g.parent!.scale.setScalar(1.24); return g; };
const box = (half: number, tall: number) => new Box3(new Vector3(-half, 0, -0.4), new Vector3(half, tall, 0.4));

describe("fitting a Fini in its window", () => {
  it("leaves a small one alone", () => expect(fitScale(box(0.5, 1.4), holder(), view(0.83))).toBe(1));
  it("shrinks a wide hat and a tall one", () => {
    expect(fitScale(box(1, 1.4), holder(), view(0.83))).toBeLessThan(0.85);
    expect(fitScale(box(0.5, 2.2), holder(), view(0.83))).toBeLessThan(0.85);
  });
  it("shrinks less when there is more room", () => expect(fitScale(box(1, 1.4), holder(), view(1.4))).toBeGreaterThan(fitScale(box(1, 1.4), holder(), view(0.83))));
});
