import type { Race } from "./race";

export const driftColors = ["#fff5b0", "#3be6ff", "#ff963f", "#ee63ff"];
export const driftTier = (charge: number) => (charge >= 1 ? 3 : charge >= 0.69 ? 2 : charge >= 0.42 ? 1 : 0);
export const driftBoost = [0, 0.74, 1.25, 1.86];

// The road supplies the heading. Integrate the steering rack and sideways
// tyre velocity separately so a driver can catch a slide with opposite lock.
export function steerKart(c: Race["cars"][number], input: number, curve: number, drift: boolean, dt: number) {
  const speed = Math.min(1, c.speed / 39);
  const reversing = input * c.rack < 0;
  const travel = dt * (!input || reversing ? 22 : 17 - speed * 5);
  c.rack += Math.max(-travel, Math.min(travel, input - c.rack));
  const corner = Math.max(-1, Math.min(1, curve * 40));
  const turn = c.rack * Math.min(1, c.speed / 6);
  const lateral = turn * (drift ? 12 : 11 - speed * 1.4) - curve * c.speed * (drift ? 2 : 5.1);
  const grip = c.air ? 3.8 : drift ? (reversing ? 13 : 7.7) : 14;
  c.slide += (lateral - c.slide) * (1 - Math.exp(-dt * grip));
  const yaw = turn * (drift ? 0.26 : 0.115) + (drift ? corner * 0.23 : 0) + c.slide * 0.006;
  c.steerYaw += (yaw - c.steerYaw) * (1 - Math.exp(-dt * 11));
}
