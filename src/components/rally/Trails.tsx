import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { courses } from "../../game/rally/course";
import { driftTier } from "../../game/rally/handling";
import type { Race } from "../../game/rally/race";
import { trails as palettes, type TrailStyle } from "../../game/rally/closet";
import { altitude } from "./Kart";

// Luminous ribbons left in world space so they sweep around the bends:
// two wheel ribbons while drifting (tinted by spark tier), a wide comet
// streak while boosting, and thin streaks behind boosting rivals.
const N = 36;
type Point = { x: number; y: number; z: number; sx: number; sz: number; t: number };
class Ribbon {
  geometry = new T.BufferGeometry();
  points: Point[] = [];
  last = -1;
  constructor() {
    const index: number[] = [];
    for (let j = 1; j < N; j++) {
      const a = (j - 1) * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 6), 3).setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(N * 8), 4).setUsage(T.DynamicDrawUsage));
    this.geometry.setDrawRange(0, 0);
  }
  push(on: boolean, t: number, x: number, y: number, z: number, sx: number, sz: number) {
    if (t < this.last) this.points.length = 0;
    if (!on) {
      this.last = t;
      return;
    }
    // Restart instead of bridging a gap when the emitter switches back on.
    if (this.points.length && t - this.points[0].t > 0.08 && this.last > this.points[0].t) this.points.length = 0;
    if (t > this.last) this.points.unshift({ x, y, z, sx, sz, t });
    if (this.points.length > N) this.points.length = N;
    this.last = t;
  }
  draw(t: number, life: number, width: number, color: (j: number, age: number, c: T.Color) => T.Color, glow: number) {
    const pos = this.geometry.attributes.position as T.BufferAttribute,
      col = this.geometry.attributes.color as T.BufferAttribute;
    let n = 0;
    for (const p of this.points) {
      const age = (t - p.t) / life;
      if (age >= 1) break;
      const w = width * (1 - age * 0.7),
        c = color(n, age, tmp),
        a = glow * (1 - age) ** 1.6;
      pos.setXYZ(n * 2, p.x - p.sx * w, p.y, p.z - p.sz * w);
      pos.setXYZ(n * 2 + 1, p.x + p.sx * w, p.y, p.z + p.sz * w);
      col.setXYZW(n * 2, c.r, c.g, c.b, a);
      col.setXYZW(n * 2 + 1, c.r, c.g, c.b, a);
      n++;
    }
    this.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    pos.needsUpdate = col.needsUpdate = true;
  }
}
const tmp = new T.Color();
const tiers = ["#7ee8ff", "#5fc8ff", "#ffb33b", "#ff5fd2"].map((c) => new T.Color(c));

export function Trails({ race, trailStyle = "classic" }: { race: Race; trailStyle?: TrailStyle }) {
  const kit = useMemo(
    () => ({
      wheels: [new Ribbon(), new Ribbon()],
      comet: new Ribbon(),
      rivals: [1, 2, 3, 4].map(() => new Ribbon()),
    }),
    [],
  );
  const palette = useMemo(() => palettes[trailStyle].colors.map((c) => new T.Color(c)), [trailStyle]);
  useEffect(
    () => () => [...kit.wheels, kit.comet, ...kit.rivals].forEach((r) => r.geometry.dispose()),
    [kit],
  );
  useFrame(({ clock }) => {
    const t = race.elapsed,
      shimmer = clock.elapsedTime,
      road = courses[race.track].road;
    race.cars.forEach((car, i) => {
      const h = altitude(car),
        drift = !i && race.drifting && !car.air,
        boost = i ? car.turbo > 0 : race.boost > 0;
      if (!i) {
        kit.wheels.forEach((r, k) => {
          const p = road(car.distance - 0.75, car.lane + (k ? 0.72 : -0.72));
          r.push(drift && race.charge > 0.12, t, p.x, p.y + h + 0.06, p.z, p.dz, -p.dx);
        });
        const e = road(car.distance - 1.35, car.lane);
        kit.comet.push(boost, t, e.x, e.y + h + 0.5, e.z, p0(e.dz), p0(-e.dx));
      } else {
        const e = road(car.distance - 1.3, car.lane);
        kit.rivals[i - 1].push(boost && !car.finishTime, t, e.x, e.y + h + 0.48, e.z, e.dz, -e.dx);
      }
    });
    const tier = driftTier(race.charge);
    const custom = trailStyle !== "classic";
    kit.wheels.forEach((r) =>
      r.draw(
        t,
        0.42,
        0.13 + tier * 0.035,
        (j, age, c) =>
          custom ? c.copy(palette[(j + Math.floor(shimmer * 12)) % palette.length]) : c.copy(tiers[tier]).lerp(white, age * 0.5),
        0.95,
      ),
    );
    kit.comet.draw(
      t,
      0.38,
      0.36,
      (j, age, c) => c.copy(palette[(j + Math.floor(shimmer * 14)) % palette.length]).lerp(white, (1 - age) * 0.35),
      0.9,
    );
    kit.rivals.forEach((r) => r.draw(t, 0.28, 0.16, (_, age, c) => c.copy(tiers[0]).lerp(white, age), 0.55));
  });
  return (
    <>
      {[...kit.wheels, kit.comet, ...kit.rivals].map((r, i) => (
        <mesh key={i} geometry={r.geometry} frustumCulled={false} renderOrder={2}>
          <meshBasicMaterial
            vertexColors
            transparent
            depthWrite={false}
            side={T.DoubleSide}
            blending={T.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  );
}
const white = new T.Color("#ffffff");
const p0 = (v: number) => v;
