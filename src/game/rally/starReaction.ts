import { courses, wrap } from "./course";
import type { Race } from "./race";

// Visual and audio cues only. The pickup resolver still owns the crossing.
export function starReaction(r: Race, index: number) {
  if (r.readyAt[index] > r.elapsed) return "calm";
  const [at, lane] = courses[r.track].pickups[index];
  let soonest = Infinity;
  for (const car of r.cars) {
    if (car.finishTime || car.speed < 2 || Math.abs(lane - car.lane) >= 1.55) continue;
    const gap = wrap(at - car.distance);
    if (gap > 15) continue;
    soonest = Math.min(soonest, gap / car.speed);
  }
  if (soonest > 0.54) return "calm";
  // Give different stars a turn each lap, without rolling again every frame.
  return soonest <= 0.38 && (index + 2 * r.lap + (r.seed >>> 0)) % 5 === 0 ? "scream" : "gasp";
}
