import { steerKart, driftBoost, driftTier } from "./handling";
import type { RaceGear } from "../gear";
import type { Spot, Use } from "./duel";
import { announce, ITEM_SAYS, collect, tickItems, useItem, itemLook, items, slowFor, spared, type Item, type Shot } from "./items";
import {
  cups,
  island,
  obstacles,
  obstacleLane,
  courses,
  type Track,
  tidePads,
  hoops,
  starLoop,
  starPipe,
  inStarRing,
  hoopRadius,
  length,
  ramp,
  stars,
  wrap,
} from "./course";

export const laps = 3;
export const finish = length * laps;
export type { Item } from "./items";
export type Controls = { gas: boolean; drop?: boolean; steer: number; drift: boolean };
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
/** How much of the day's edge (world/edge.ts, 3% at most) reaches a race: half a percent of the rivals' pace. */
const EDGE = 1 / 6;
/** `edge`: how well the thing the driver is linked to is doing. It moves the rivals, never the player's own kart, so a
 *  good day helps them place without helping them set a best time. */
export function newRace(seed = 1, cup = 0, track: Track = "wood", gear: RaceGear = {}, edge = 0) {
  return {
    rivals: 1 - edge * EDGE,
    /** What the player's own Finiboo is wearing. */
    gear,
    /** Bumps it will still shrug off. */
    guard: gear.guard ?? 0,
    /** Racing somebody live: the second kart is theirs, and goes where their phone says. See duel.ts. */
    friend: undefined as { spot: Spot | null; heard: number; used: Use[] } | undefined,
    seed,
    track,
    cup,
    stall: 0,
    throttle: false,
    pulses: [] as { distance: number; lane: number; radius: number; color: string; life: number }[],
    shots: [] as Shot[],
    elapsed: 0,
    place: 5,
    finished: false,
    lap: 1,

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
      coins: 0,
      chain: i ? 0 : gear.stars ?? 0,
      pods: 0,
      slide: 0,
      rack: 0,
      steerYaw: 0,
      hop: 0,
      roulette: 0,
      air: 0,
      soaring: false,
      branch: 0,
      uses: 1,
      window: 0,
      dew: 0,
      pilot: 0,
      phase: 0,
      shield: 0,
      mist: 0,
      bud: 0,
      tiny: 0,
      seed: (seed + i * 3113) >>> 0,
      held: null as Item | null,
      slow: 0,
      delay: 0,
      turbo: 0,
      grip: 0,
      finishTime: 0,
    })),
    traps: [] as { lane: number; distance: number; owner: number; life: number; kind: Item }[],
    readyAt: courses[track].pickups.map(() => 0),
  };
}
export type Race = ReturnType<typeof newRace>;
// Time remaining at the start of the final uninterrupted press.
export function launch(r: Race, remaining: number) {
  if (remaining > 2) {
    r.stall = 0.55;
    r.bump = 0.55;
    announce(r, "Too early!");
  } else if (remaining >= 1.48) {
    r.boost = 1.65 + (r.gear.start ?? 0);
    announce(r, "Perfect start!");
  } else if (remaining >= 0.82) {
    r.boost = 0.75 + (r.gear.start ?? 0);
    announce(r, "Quick start!");
  } else if (remaining > 0) {
    r.stall = 0.15;
    announce(r, "A little late!");
  }
}
function racingLine(r: Race, i: number) {
  const { pickups } = courses[r.track];
  const car = r.cars[i],
    base = [0, -3.8, 3.8, -1.25, 1.25][i] + Math.sin(car.distance * 0.035 + i) * 0.95;
  const skill = i + r.cup;
  let best = Infinity,
    lane = base;
  for (let j = 0; j < pickups.length; j++) {
    const [at, x] = pickups[j],
      gap = wrap(at - car.distance),
      pod = j >= stars.length;
    if (gap > 23 || !gap || (pod && car.held) || r.readyAt[j] > r.elapsed + gap / Math.max(1, car.speed))
      continue;
    const deviation = Math.abs(x - base);
    if (!pod && deviation > 1.6 + skill * 0.62) continue;
    const cost = gap + deviation * 1.8;
    if (cost < best) {
      best = cost;
      lane = x;
    }
  }
  // Quick rivals line up for the fork and predict where the acorn will roll.
  // They still have to steer there, and an item can spoil their timing.
  const at = wrap(car.distance);
  if (skill >= 4 && at > 216 && at < 235) return 3.7;
  if (skill >= 3 && !car.shield && car.speed > 10) {
    for (const gate of obstacles) {
      if (r.track === "star" && ((gate.at > starLoop.at && gate.at < starLoop.at + starLoop.n) || (gate.at > starPipe.from && gate.at < starPipe.to))) continue;
      const gap = gate.at - at;
      if (gap <= 0 || gap > 14) continue;
      const danger = obstacleLane(gate.at, r.elapsed + gap / (car.speed * (car.branch === 1 ? 1.24 : 1)));
      if (Math.abs(lane - danger) < 2) {
        if (gate.at === 254) return danger > 3.9 ? 2.5 : 5.55;
        return clamp(danger + (danger > car.lane ? -2.5 : 2.5), -5.35, 5.35);
      }
    }
  }
  if (r.track === "cove" && skill >= 3)
    for (const pad of tidePads) {
      const gap = wrap(pad.at - car.distance);
      if (gap < 19) return pad.lane;
    }
  return lane;
}

/** Moves a friend's kart to where it should be by now, smoothly. */
function followFriend(r: Race, car: Race["cars"][number], dt: number) {
  const { spot } = r.friend!;
  if (!spot) return;
  // Past this without news they are probably stuck, so the kart stops too.
  const since = clamp(r.elapsed - spot.t, 0, 1);
  const goal = spot.distance + spot.speed * since, next = car.distance + spot.speed * dt;
  car.speed = spot.speed;
  car.distance = Math.abs(goal - next) > 16 ? goal : Math.max(car.distance, next + (goal - next) * (1 - Math.exp(-dt * 6)));
  car.lane += (spot.lane - car.lane) * (1 - Math.exp(-dt * 9));
  car.air = Math.max(0, car.air - dt / (car.soaring ? 1.32 : 1));
  car.slow = Math.max(0, car.slow - dt);
  car.turbo = Math.max(0, car.turbo - dt);
  const d = wrap(car.distance);
  // Whether it caught them is for their phone to say. Here it is only used up.
  for (const trap of r.traps)
    if (trap.life && trap.kind !== "Peony" && trap.owner !== 1 && !car.air && !car.shield && Math.abs(trap.distance - d) < 1 && Math.abs(trap.lane - car.lane) < 1.45) {
      trap.life = 0;
      r.pulses.push({ distance: car.distance, lane: car.lane, life: 0.48, radius: 2.6, color: items[trap.kind][3] });
      announce(r, "Caught them!");
    }
}
/** Two karts touching push each other aside. */
function jostle(r: Race, car: Race["cars"][number], dt: number) {
  const hero = r.cars[0];
  if (hero.phase || car.phase || hero.air || car.air || Math.abs(hero.distance - car.distance) >= 1.7 || Math.abs(hero.lane - car.lane) >= 1.48) return;
  const push = Math.sign(hero.lane - car.lane) || 1;
  hero.lane = clamp(hero.lane + push * dt * 4, -6.05, 6.05);
  car.lane = clamp(car.lane - push * dt * 5, -6, 6);
  if (!r.bump && !r.boost) {
    hero.speed *= 0.89;
    r.bump = 0.52;
  }
}

type Crossing = { index: number; driver: number; time: number; offset: number };
const starTurbo = 0.7;
function resolvePickups(r: Race, crossings: Crossing[]) {
  // Order simultaneous contenders by fractional crossing time then centre accuracy.
  crossings.sort((a, b) => a.time - b.time || a.offset - b.offset);
  for (const { index, driver, time } of crossings) {
    const c = r.cars[driver],
      pod = index >= stars.length;
    if (r.readyAt[index] > time || (pod && c.held)) continue;
    r.readyAt[index] = time + (pod ? 1.1 : 0.8);
    if (pod) {
      collect(r, driver);
      c.pods++;
      c.roulette = 0.55;
      c.delay = driver ? 1.25 + driver * 0.39 : 0;
      if (!driver) announce(r, "Lucky box!");
    } else {
      c.coins++;
      c.chain = (c.chain + 1) % 3;
      if (c.chain === 0) {
        if (driver) c.turbo = Math.max(c.turbo, starTurbo);
        else {
          r.boost = Math.max(r.boost, starTurbo);
          announce(r, "Star turbo!");
        }
      } else if (!driver) announce(r, "Star " + c.chain + " / 3");
    }
    if (driver || pod)
      r.pulses.push({
        distance: c.distance,
        lane: c.lane,
        radius: 1.5,
        life: 0.48,
        color: pod ? "#bc5eff" : "#ffdc32",
      });
  }
}

export function step(r: Race, controls: Controls, dt: number) {
  if (r.finished) return;
  r.elapsed += dt;
  r.throttle = controls.gas;
  r.stall = Math.max(0, r.stall - dt);
  r.boost = Math.max(0, r.boost - dt);
  r.bump = Math.max(0, r.bump - dt);
  r.notice = Math.max(0, r.notice - dt);
  r.passed = Math.max(0, r.passed - dt);
  const hero = r.cars[0];
  const { bend, pickups } = courses[r.track];
  const turn = bend(hero.distance);
  // Riding the half-pipe walls on Starlight Loop is the point, so they never count as off-road.
  const grass = Math.abs(hero.lane) > 5.7 && r.track !== "star"; // space road has soft rails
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
      announce(r, "Boost!");
    }
  }
  const canDrift = controls.drift && !grass && hero.speed > 13 && hero.air === 0 && !hero.slow && !hero.pilot;
  hero.hop = Math.max(0, hero.hop - dt);
  if (canDrift && !r.drifting && !hero.hop) hero.hop = 0.24;
  if (canDrift && Math.abs(turn) > 0.009) {
    const was = r.charge;
    r.charge = Math.min(
      1,
      r.charge + dt * (0.55 + Math.abs(turn) * 9 + Math.max(0, Math.sign(turn) * hero.rack) * 0.23),
    );
    if (driftTier(r.charge) > driftTier(was))
      announce(r, ["", "Blue sparks!", "Amber sparks!", "Let go now!"][driftTier(r.charge)]);
  }
  if (!controls.drift || grass || hero.slow) {
    if (r.charge >= 0.42 && !grass && !hero.slow) {
      r.boost = Math.max(r.boost, driftBoost[driftTier(r.charge)] + (driftTier(r.charge) === 3 ? r.gear.drift ?? 0 : 0));
      announce(r, r.charge === 1 ? "Super slide!" : "Slide boost!");
    }
    r.charge = 0;
  }
  r.drifting = canDrift;
  const crossings: Crossing[] = [];
  const slowed = hero.slow;
  tickItems(r, dt);
  if (!slowed && hero.slow) announce(r, hero.tiny ? "Frost!" : "Bumped!");

  r.cars.forEach((car, i) => {
    if (car.finishTime) return;
    if (i && r.friend) {
      followFriend(r, car, dt);
      return jostle(r, car, dt);
    }
    car.turbo = Math.max(0, car.turbo - dt);
    car.slow = Math.max(0, car.slow - dt);
    if (car.roulette) {
      car.roulette = Math.max(0, car.roulette - dt);
      if (!i && !car.roulette && car.held) {
        announce(r, itemLook(car.held, r.track).name + ITEM_SAYS + items[car.held][0]);
        r.notice = 1.8; // long enough to read
      }
    }
    car.delay = Math.max(0, car.delay - dt);
    if (car.held && car.air === 0 && (i ? car.delay === 0 : controls.drop)) {
      const kind = useItem(r, i);
      if (!i && kind) announce(r, itemLook(kind, r.track).name);
      if (!i && kind) r.friend?.used.push({ n: r.friend.used.length + 1, kind, lane: car.lane, distance: car.distance });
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
    const aiLane = i ? racingLine(r, i) : 0;
    if (!i && !car.pilot) steerKart(car, controls.steer, curve, canDrift, dt);
    else {
      const slide = car.pilot ? -car.lane * 5 : clamp((aiLane - car.lane) * (3 + r.cup * 0.6), -10, 10);
      car.slide += (slide - car.slide) * (1 - Math.exp(-dt * 9));
      car.steerYaw = car.slide * 0.015;
    }
    car.lane += car.slide * dt;
    // In the fully round part of Starlight's tube you can go right round: over the ceiling and back down.
    if (r.track === "star" && inStarRing(car.distance) && Math.abs(car.lane) > 6) car.lane -= Math.sign(car.lane) * 12;
    else car.lane = clamp(car.lane, -6.05, 6.05);
    // Leaving Starlight's tube: ease everyone back down off the wall before it flattens into road.
    if (r.track === "star") {
      const toEnd = starPipe.to - (((car.distance % length) + length) % length);
      if (toEnd > 0 && toEnd < 44) car.lane *= Math.exp(-dt * 2.6);
    }
    const at = wrap(car.distance);
    const divider = island(at);
    if (divider) {
      car.branch ||= car.lane > 0 ? 1 : -1;
      car.lane = car.branch * Math.max(divider + 0.74, car.branch * car.lane);
    } else car.branch = 0;
    const target = car.pilot
      ? 45
      : i
        ? car.turbo
          ? 38
          : [0, 20, 25, 27, 28][i] + Math.sin(r.elapsed * 1.6 + i) * 1.4 - Math.abs(curve) * 41
        : r.stall || (!controls.gas && !r.boost)
          ? 0
          : grass && !r.boost
            ? r.cup === 0
              ? 17
              : 14
            : r.boost
              ? 39
              : canDrift
                ? 25
                : 27;
    car.speed +=
      ((target === 0
        ? 0
        : car.slow
          ? Math.min(10, target)
          : (target + car.dew * 0.32) * (i ? cups[r.cup].pace * r.rivals : 1) * (car.mist ? 0.86 : 1) * (r.track === "star" ? 0.85 : 1)) -
        car.speed) *
      (1 - Math.exp(-dt * (i ? (car.turbo ? 4 : 2) : r.boost ? 5 : !target ? 1.5 : 2.4)));
    // The inside line covers less ground, but taking it too tightly costs speed on grass.
    const before = wrap(car.distance);
    car.distance +=
      (car.speed * dt * (car.branch === 1 ? 1.24 : 1)) / (1 - clamp(curve * car.lane, -0.17, 0.17));
    const d = wrap(car.distance);
    if (car.distance >= finish) {
      car.finishTime = r.elapsed - (dt * (car.distance - finish)) / (car.distance - finish + length - before);
      return;
    }
    for (let j = 0; j < pickups.length; j++) {
      const [s, lane] = pickups[j];
      if (before >= s || d < s || d < before) continue;
      const pod = j >= stars.length,
        offset = Math.abs(car.lane - lane);
      if ((pod && car.air) || offset >= (pod ? 1.65 : 1.55)) continue;
      crossings.push({ index: j, driver: i, offset, time: r.elapsed - (dt * (d - s)) / (d - before) });
    }
    if (!car.air) {
      for (const trap of r.traps) {
        if (
          !trap.life ||
          trap.kind === "Peony" ||
          car.shield ||
          car.phase ||
          trap.owner === i ||
          car.slow ||
          Math.abs(trap.distance - d) > 1 ||
          Math.abs(trap.lane - car.lane) > 1.45
        )
          continue;
        trap.life = 0;
        if (spared(r, i)) break;
        r.pulses.push({
          distance: car.distance,
          lane: car.lane,
          life: 0.48,
          radius: 2.6,
          color: items[trap.kind][3],
        });
        if (trap.kind === "Puff") {
          car.air = 0.69;
          car.speed *= 0.52;
          car.slide = car.lane > 0 ? -12 : 12;
        } else {
          car.slow = slowFor(r, i, 0.95);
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
    for (const gate of obstacles) {
      if (r.track === "star" && ((gate.at > starLoop.at && gate.at < starLoop.at + starLoop.n) || (gate.at > starPipe.from && gate.at < starPipe.to))) continue;
      if (
        before < gate.at &&
        d >= gate.at &&
        !car.shield &&
        !car.phase &&
        !car.air &&
        Math.abs(car.lane - obstacleLane(gate.at, r.elapsed)) < 1.42 &&
        !spared(r, i)
      ) {
        car.speed *= 0.64;
        car.slow = slowFor(r, i, 0.58);
        car.turbo = 0;
        r.pulses.push({ distance: car.distance, lane: car.lane, life: 0.48, radius: 2.8, color: "#ffb31f" });
        if (!i) {
          r.boost = 0;
          r.bump = 0.52;
          announce(r, r.track === "cove" ? "Beach ball bump!" : r.track === "star" ? "Moon pebble bump!" : "Acorn bump!");
        }
      }
    }
    if (!i && before < 194 && d >= 194) announce(r, "Shortcut →");
    if (r.track === "star")
      for (const hoop of hoops) {
        if (before < hoop.at && d >= hoop.at && Math.abs(car.lane - hoop.lane) < hoopRadius) {
          r.pulses.push({ distance: car.distance, lane: car.lane, life: 0.6, radius: 3.4, color: "#ff8fe0" });
          if (i) car.turbo = Math.max(car.turbo, 1.3);
          else {
            r.boost = Math.max(r.boost, 1.35);
            announce(r, "Star hoop!");
          }
        }
      }
    if (r.track === "cove" && !car.air)
      for (const pad of tidePads) {
        if (before < pad.at && d >= pad.at && Math.abs(car.lane - pad.lane) < 1.55) {
          if (i) car.turbo = Math.max(car.turbo, 1.1);
          else {
            r.boost = Math.max(r.boost, 1.1);
            announce(r, "Tide boost!");
          }
        }
      }
    if (r.track !== "star" && before < ramp && d >= ramp && Math.abs(car.lane) < 2.9) {
      car.air = 1;
      car.soaring = true;
      r.pulses.push({ distance: car.distance, lane: car.lane, life: 0.48, radius: 3, color: "#51ffea" });
      if (!i) announce(r, "Sky high!");
    }
    if (car.air > 0) {
      car.air = Math.max(0, car.air - dt / (car.soaring ? 1.32 : 1));
      if (!car.air) car.soaring = false;
      if (i && car.air === 0) car.turbo = 0.85;
      if (!i && car.air === 0) {
        r.boost = Math.max(0.85, r.boost);
        announce(r, "Landing boost!");
      }
    }
    if (i) jostle(r, car, dt);
  });
  resolvePickups(r, crossings);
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

/** `best` is their own best, whatever they wore. `board` is the best without gear, the only time that goes on the shared
 *  leaderboard; null if they have only raced in gear, missing in records from before gear did anything in a race. */
export type RecordBook = { best: number; place: number; races: number; wins: number; board?: number | null };
export const boardTime = (b: RecordBook | null | undefined) => (!b ? null : b.board === undefined ? b.best : b.board);
export function award(old: RecordBook | null, r: Race): RecordBook {
  const clean = boardTime(old),
    dressed = Object.keys(r.gear).length > 0;
  return {
    best: Math.min(old?.best ?? Infinity, r.elapsed),
    place: Math.min(old?.place ?? 5, r.place),
    races: (old?.races ?? 0) + 1,
    wins: (old?.wins ?? 0) + Number(r.place === 1),
    board: dressed ? clean : Math.min(clean ?? Infinity, r.elapsed),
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
