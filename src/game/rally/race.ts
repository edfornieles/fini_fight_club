import { bend, length, pods, ramp, stars, wrap } from "./course";

export const laps = 3;
export const finish = length * laps;
export type Item = "Honey" | "Puff";
export type Controls = { drop?: boolean; steer: number; drift: boolean };
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export function newRace() {
  return {
    elapsed: 0,
    place: 5,
    finished: false,
    lap: 1,
    coins: 0,
    chain: 0,
    charge: 0,
    boost: 0,
    drifting: false,
    bump: 0,
    message: "",
    notice: 0,
    event: 0,
    passed: 0,
    draft: 0,
    draftTarget: 0,
    cars: [0, -4, 4, -1.4, 1.4].map((lane, i) => ({
      lane,
      distance: [0, 4, 4, 8, 8][i],
      speed: 0,
      slide: 0,
      air: 0,
      held: null as Item | null,
      slow: 0,
      delay: 0,
      turbo: 0,
      grip: 0,
      finishTime: 0,
    })),
    traps: [] as { lane: number; distance: number; owner: number; life: number; kind: Item }[],
    collected: stars.map(() => -1),
  };
}
export type Race = ReturnType<typeof newRace>;
function announce(r: Race, text: string) {
  r.message = text;
  r.notice = 0.94;
  r.event++;
}
export function step(r: Race, controls: Controls, dt: number) {
  if (r.finished) return;
  r.elapsed += dt;
  r.boost = Math.max(0, r.boost - dt);
  r.bump = Math.max(0, r.bump - dt);
  r.notice = Math.max(0, r.notice - dt);
  r.passed = Math.max(0, r.passed - dt);
  const hero = r.cars[0];
  const turn = bend(hero.distance);
  const grass = Math.abs(hero.lane) > 5.7;
  // Following a rival earns a pass, at the risk of running into their next drop.
  const target =
    r.elapsed > 2 && !grass && !hero.air && !hero.slow && !r.boost
      ? r.cars.findIndex(
          (c) =>
            !c.finishTime &&
            !c.air &&
            c.distance - hero.distance > 2.5 &&
            c.distance - hero.distance < 11 &&
            Math.abs(c.lane - hero.lane) < 1.45,
        )
      : -1;
  if (target !== r.draftTarget || target < 0) r.draft = 0;
  r.draftTarget = target;
  if (target > 0) {
    r.draft += dt / 0.7;
    if (r.draft >= 1) {
      r.boost = 1.35;
      r.draft = 0;
      announce(r, "Slipstream boost!");
    }
  }
  const canDrift = controls.drift && !grass && hero.speed > 13 && hero.air === 0;
  if (canDrift && Math.abs(turn) > 0.009) {
    const was = r.charge;
    r.charge = Math.min(1, r.charge + dt * (0.55 + Math.abs(turn) * 9));
    if (was < 1 && r.charge === 1) announce(r, "Release for turbo!");
  }
  if (!controls.drift || grass) {
    if (r.charge >= 0.42 && !grass) {
      r.boost = Math.max(r.boost, r.charge * 1.65);
      announce(r, r.charge === 1 ? "Super drift!" : "Drift boost!");
    }
    r.charge = 0;
  }
  r.drifting = canDrift;
  const prev = hero.distance;
  r.traps = r.traps.filter((trap) => (trap.life -= dt) > 0);

  r.cars.forEach((car, i) => {
    if (car.finishTime) return;
    car.turbo = Math.max(0, car.turbo - dt);
    car.slow = Math.max(0, car.slow - dt);
    car.delay = Math.max(0, car.delay - dt);
    if (car.held && car.air === 0 && (i ? car.delay === 0 : controls.drop)) {
      r.traps.push({ lane: car.lane, distance: wrap(car.distance - 2.4), owner: i, life: 9, kind: car.held });
      if (!i) announce(r, car.held + " dropped!");
      car.held = null;
    }
    const curve = i ? bend(car.distance) : turn;
    // Faster opponents bank corner exits more often. Their pace never depends on player rank.
    if (i > 1 && Math.abs(curve) > 0.012 && car.speed > 18) {
      car.grip += dt;
      if (car.grip > 3.32 - i * 0.45) {
        car.turbo = 1.25;
        car.grip = 0;
      }
    }
    const aiLane = [0, -3.8, 3.8, -1.25, 1.25][i] + Math.sin(car.distance * 0.035 + i) * 0.95;
    const slide = i
      ? (aiLane - car.lane) * 3
      : controls.steer * (canDrift ? 13 : 10) - curve * car.speed * (canDrift ? 2 : 5.4);
    car.slide += (slide - car.slide) * (1 - Math.exp(-dt * (!i && canDrift ? 5 : 9)));
    car.lane = clamp(car.lane + car.slide * dt, -7.3, 7.3);
    const target = i
      ? car.turbo
        ? 38
        : [0, 20, 25, 27, 28][i] + Math.sin(r.elapsed * 1.6 + i) * 1.4 - Math.abs(curve) * 41
      : grass
        ? 14
        : r.boost
          ? 39
          : canDrift
            ? 25
            : 27;
    car.speed +=
      ((car.slow ? 10 : target) - car.speed) *
      (1 - Math.exp(-dt * (i ? (car.turbo ? 4 : 2) : r.boost ? 5 : 2.4)));
    // The inside line covers less ground, but taking it too tightly costs speed on grass.
    const before = wrap(car.distance);
    car.distance += (car.speed * dt) / (1 - clamp(curve * car.lane, -0.17, 0.17));
    const d = wrap(car.distance);
    if (car.distance >= finish) {
      car.finishTime = r.elapsed - (dt * (car.distance - finish)) / (car.distance - finish + length - before);
      return;
    }
    if (!car.air) {
      for (const [s, lane] of pods) {
        if (before < s && d >= s && Math.abs(car.lane - lane) < 1.65 && !car.held) {
          car.held = (s + Math.floor(car.distance / length) + Math.round(lane)) % 2 ? "Honey" : "Puff";
          car.delay = 1.25 + i * 0.39;
          if (!i) announce(r, car.held + " ready!");
        }
      }
      for (const trap of r.traps) {
        if (
          !trap.life ||
          trap.owner === i ||
          car.slow ||
          Math.abs(trap.distance - d) > 1 ||
          Math.abs(trap.lane - car.lane) > 1.45
        )
          continue;
        trap.life = 0;
        if (trap.kind === "Puff") {
          car.air = 0.69;
          car.speed *= 0.52;
          car.slide = car.lane > 0 ? -12 : 12;
        } else {
          car.slow = 0.95;
          car.speed *= 0.55;
        }
        if (!i) {
          r.bump = 0.8;
          r.boost = 0;
          announce(r, trap.kind === "Honey" ? "Sticky wheels!" : "Puff bounce!");
        }
        if (!trap.owner) announce(r, "Caught a rival!");
        break;
      }
    }
    if (before < ramp && d >= ramp && Math.abs(car.lane) < 2.9) {
      car.air = 1;
      if (!i) announce(r, "Sky high!");
    }
    if (car.air > 0) {
      car.air = Math.max(0, car.air - dt);
      if (i && car.air === 0) car.turbo = 0.85;
      if (!i && car.air === 0) {
        r.boost = Math.max(0.85, r.boost);
        announce(r, "Landing boost!");
      }
    }
    if (
      i &&
      !hero.air &&
      !car.air &&
      Math.abs(hero.distance - car.distance) < 1.7 &&
      Math.abs(hero.lane - car.lane) < 1.48
    ) {
      const push = Math.sign(hero.lane - car.lane) || 1;
      hero.lane = clamp(hero.lane + push * dt * 4, -7.3, 7.3);
      car.lane = clamp(car.lane - push * dt * 5, -6, 6);
      if (!r.bump && !r.boost) {
        hero.speed *= 0.89;
        r.bump = 0.52;
      }
    }
  });
  stars.forEach(([s, lane], i) => {
    const at = s + (r.lap - 1) * length;
    if (prev < at && hero.distance >= at && Math.abs(hero.lane - lane) < 1.55) {
      r.collected[i] = r.lap;
      r.coins++;
      r.chain++;
      if (r.chain === 3) {
        r.chain = 0;
        r.boost = Math.max(r.boost, 1.6);
        announce(r, "Star turbo!");
      } else announce(r, "Star " + r.chain + " / 3");
    }
  });
  const rank =
    1 +
    r.cars
      .slice(1)
      .filter((c) =>
        hero.finishTime ? c.finishTime && c.finishTime < hero.finishTime : c.distance > hero.distance,
      ).length;
  if (rank < r.place && r.elapsed > 1) {
    r.passed = 0.7;
    if (!r.notice) announce(r, rank === 1 ? "In the lead!" : "Nice pass!");
  }
  r.place = rank;
  if (hero.finishTime) {
    r.elapsed = hero.finishTime;
    r.finished = true;
  } else if (hero.distance >= r.lap * length) {
    r.lap++;
    announce(r, r.lap === laps ? "Final lap!" : "Lap " + r.lap);
  }
}

export type RecordBook = { best: number; place: number; races: number; wins: number };
export function award(old: RecordBook | null, r: Race): RecordBook {
  return {
    best: Math.min(old?.best ?? Infinity, r.elapsed),
    place: Math.min(old?.place ?? 5, r.place),
    races: (old?.races ?? 0) + 1,
    wins: (old?.wins ?? 0) + Number(r.place === 1),
  };
}
export function clock(time: number) {
  const hundredths = Math.floor(time * 100);
  return (
    Math.floor(hundredths / 6000) +
    ":" +
    String(Math.floor(hundredths / 100) % 60).padStart(2, "0") +
    "." +
    String(hundredths % 100).padStart(2, "0")
  );
}
