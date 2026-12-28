import type { Race } from "./race";
import { wrap, length } from "./course";

/** Between an item's name and what it does, when it comes out of a box. */
export const ITEM_SAYS = " · ";
// What it does in a few plain words, then the longer explanation for the guide.
export const items = {
  Pearl: ["Shoots ahead", "Save it to block one incoming shot, or fire it straight ahead.", 1, "#82f8ed"],
  Fizz: ["Splats rivals ahead", "Toss a fizzy fruit ahead. It bursts after a bounce, slowing nearby rivals.", 1, "#ff7e59"],
  Honey: ["Slows whoever's behind", "A sticky puddle slows the next kart.", 1, "#ffae31"],
  Hive: ["Three sticky puddles", "Three honey drops. Save one for the next bend.", 3, "#ffc039"],
  Puff: ["Bounces whoever's behind", "Bounce a tailgater sideways.", 1, "#ff76ae"],
  Acorn: ["Rolls ahead", "A rolling acorn ricochets down the road.", 1, "#c57a3e"],
  Oak: ["Rolls ahead, three times", "Three bank shots, fired separately.", 3, "#ad6023"],
  Wisp: ["Chases the one ahead", "Chase the racer just ahead. A Shellbell can clear it.", 1, "#40f1ee"],
  Choir: ["Three that chase", "Send out three seeking wisps, one at a time.", 3, "#42e6dd"],
  Crown: ["Chases the leader", "Send a golden comet after the leader.", 1, "#ffda44"],
  Peony: ["Bursts behind you", "A flower bursts on contact or after two seconds. Keep clear!", 1, "#ff5789"],
  Peach: ["Speed boost", "Burst forward, even over grass.", 1, "#ff956e"],
  Basket: ["Three speed boosts", "Three peach boosts. Time each exit.", 3, "#ff9d85"],
  Nectar: ["Keep tapping to go faster", "Tap repeatedly for four seconds of boosts.", 1, "#ffca46"],
  Kite: ["Flies you forward", "Ride the wind on autopilot and bump rivals aside.", 1, "#65beff"],
  Pollen: ["Slows everyone ahead", "Cover the edges of rivals’ goggles ahead. They ease off.", 1, "#d6ef73"],
  Frost: ["Slows every rival", "Briefly shrink and slow rivals. They lose their held item.", 1, "#8fdfff"],
  Aurora: ["Fast, and nothing hurts", "Three seconds of protected turbo. Bump rivals aside.", 1, "#89ffbb"],
  Ember: ["Keep tapping to shoot", "Fire bouncing sparks for four seconds.", 1, "#ff5837"],
  Maple: ["Flies out and back", "Three throws. Each leaf sweeps out and back.", 3, "#ff803a"],
  Bud: ["Guards you", "A little bloom clears nearby threats and boosts on contact.", 1, "#97ef57"],
  Shellbell: ["Clears what's near you", "Clear incoming shots and traps. Push back nearby rivals.", 1, "#ffb2e5"],
  Picnic: ["Eight items in a row", "Eight treats in order. Tap once for each.", 8, "#bf8aff"],
  Dew: ["A bit faster all race", "Gain two drops. Each adds a little top speed for this race, up to six.", 1, "#5cddea"],
  Spring: ["Jumps over trouble", "Leap over hazards and boost on landing.", 1, "#b9ff7b"],
  Veil: ["Steals an item", "Pass through hazards and borrow a rival’s held item.", 1, "#cebcff"],
} as const;
export type Item = keyof typeof items;
export function itemLook(kind: Item, track: Race["track"]) {
  if (track === "star" && (kind === "Acorn" || kind === "Oak")) {
    return {
      name: kind === "Acorn" ? "Moon Pebble" : "Pebble Trio",
      description: kind === "Acorn" ? "Fire a bouncy moon pebble." : "Fire three moon pebbles, one at a time.",
      color: "#b9a8ff",
      ball: true,
    };
  }
  if (track === "cove" && (kind === "Acorn" || kind === "Oak")) {
    return {
      name: kind === "Acorn" ? "Beach Ball" : "Ball Trio",
      description:
        kind === "Acorn"
          ? "Fire a beach ball that bounces off the rails."
          : "Fire three beach balls, one at a time.",
      color: "#3ddde8",
      ball: true,
    };
  }
  return { name: kind, description: items[kind][1], color: items[kind][3], ball: false };
}
export type Shot = {
  kind: Item;
  owner: number;
  target: number;
  windup: number;
  distance: number;
  lane: number;
  side: number;
  life: number;
  hit: number[];
};
const picnic: Item[] = ["Honey", "Acorn", "Peach", "Wisp", "Puff", "Spring", "Shellbell", "Aurora"];
const front: Item[] = [
  "Pearl",
  "Honey",
  "Puff",
  "Acorn",
  "Peony",
  "Dew",
  "Shellbell",
  "Spring",
  "Hive",
  "Bud",
  "Peach",
  "Maple",
];
const pack: Item[] = [
  "Fizz",
  "Pearl",
  "Wisp",
  "Basket",
  "Ember",
  "Maple",
  "Peach",
  "Oak",
  "Veil",
  "Shellbell",
  "Peony",
  "Pollen",
  "Bud",
  "Aurora",
  "Spring",
  "Dew",
  "Choir",
  "Honey",
];
const back: Item[] = [
  "Fizz",
  "Kite",
  "Nectar",
  "Crown",
  "Aurora",
  "Frost",
  "Picnic",
  "Basket",
  "Choir",
  "Veil",
  "Pollen",
  "Wisp",
  "Peach",
];
export function collect(r: Race, i: number) {
  const c = r.cars[i];
  const ahead = r.cars.filter((o) => o.distance > c.distance);
  const pool = !ahead.length
    ? front
    : ahead.length >= 3 && Math.max(...ahead.map((o) => o.distance)) - c.distance > 14
      ? back
      : pack;
  // Each racer has their own seeded draw sequence.
  c.seed = (Math.imul(c.seed, 1664525) + 1013904223) >>> 0;
  c.held = pool[Math.floor((c.seed / 4294967296) * pool.length)];
  c.uses = items[c.held][2];
  c.window = 0;
}
export function nextItem(c: Race["cars"][number]) {
  return c.held === "Picnic" ? picnic[8 - c.uses] : c.held;
}
function boost(r: Race, i: number, t: number) {
  if (i) r.cars[i].turbo = Math.max(r.cars[i].turbo, t);
  else r.boost = Math.max(r.boost, t);
}
export function announce(r: Race, text: string) {
  r.message = text;
  r.notice = 0.94;
  r.event++;
}
/** Gear that shrugs off a bump. True if this one won't stop them. */
export function spared(r: Race, i: number) {
  if (i || r.guard <= 0) return false;
  r.guard--;
  const c = r.cars[0];
  c.speed *= 0.8; // it still knocks a little out of them
  c.shield = Math.max(c.shield, 0.4); // and then they are past it
  announce(r, "Shrugged it off!");
  return true;
}
/** How long a bump slows this kart down. */
export const slowFor = (r: Race, i: number, seconds: number) => seconds * (i ? 1 : r.gear.recover ?? 1);
function hit(r: Race, i: number, t = 0.62) {
  const c = r.cars[i];
  if (c.finishTime || c.shield || c.air || c.slow || spared(r, i)) return;
  c.slow = slowFor(r, i, t);
  c.speed *= 0.6;
  c.turbo = 0;
  if (!i) {
    r.bump = 0.64;
    r.boost = 0;
  }
}
function pulse(r: Race, i: number, distance: number, lane: number, radius: number, color: string) {
  const near = (p: { distance: number; lane: number }) =>
    Math.hypot(wrap(p.distance - distance + length / 2) - length / 2, p.lane - lane) < radius;
  r.pulses.push({ distance, lane, radius, color, life: 0.48 });
  r.cars.forEach((c, j) => {
    if (j !== i && near(c)) hit(r, j);
  });
  for (const shot of r.shots) if (near(shot)) shot.life = 0;
  for (const trap of r.traps) if (near(trap)) trap.life = 0;
}
export function useItem(r: Race, i: number) {
  const c = r.cars[i],
    kind = nextItem(c);
  if (!kind || c.delay > 0 || c.roulette) return;
  const rivals = r.cars
    .map((o, j) => ({ o, j }))
    .filter(({ o, j }) => i !== j && !o.finishTime)
    .sort((a, b) => b.o.distance - a.o.distance);
  const ahead = rivals.filter(({ o }) => o.distance > c.distance);
  const timed = kind === "Nectar" || kind === "Ember";
  if (timed) {
    c.window ||= 4;
    c.uses = 0;
  } else if (--c.uses <= 0) c.held = null;
  c.delay = i ? 0.85 : 0.18;
  switch (kind) {
    case "Honey":
    case "Hive":
    case "Puff":
    case "Peony":
      r.traps.push({
        lane: c.lane,
        distance: wrap(c.distance - 2.4),
        owner: i,
        life: kind === "Peony" ? 2 : 9,
        kind: kind === "Hive" ? "Honey" : kind,
      });
      break;
    case "Basket":
    case "Peach":
    case "Nectar":
      boost(r, i, timed ? 0.82 : 1.55);
      break;
    case "Kite":
      c.pilot = 2.65;
      c.shield = 2.65;
      boost(r, i, 2.65);
      break;
    case "Aurora":
      c.shield = 3;
      boost(r, i, 3);
      break;
    case "Spring":
      c.air = 1;
      break;
    case "Dew":
      c.dew = Math.min(6, c.dew + 2);
      break;
    case "Shellbell":
      pulse(r, i, c.distance, c.lane, 9, items[kind][3]);
      break;
    case "Frost":
      for (const { o, j } of rivals)
        if (!o.shield) {
          o.tiny = 1.6;
          o.held = null;
          o.window = 0;
          hit(r, j, 0.72);
        }
      break;
    case "Pollen":
      for (const { o } of ahead) if (!o.shield) o.mist = 2.25;
      break;
    case "Bud":
      c.bud = 4;
      break;
    case "Veil": {
      const victim = rivals.find(({ o }) => o.held && !o.shield)?.o;
      c.shield = c.phase = 2.4;
      if (victim) {
        c.held = victim.held;
        c.uses = victim.uses;
        c.window = victim.window;
        victim.held = null;
        victim.window = 0;
      }
      break;
    }
    default: {
      const target =
        kind === "Crown" ? ahead[0] : kind === "Wisp" || kind === "Choir" ? ahead[ahead.length - 1] : null;
      r.shots.push({
        kind,
        owner: i,
        target: target?.j ?? -1,
        windup: target ? 0.55 : 0,
        distance: c.distance + 1.3,
        lane: c.lane,
        side: kind === "Acorn" || kind === "Oak" ? Math.sign(c.slide || 1) * 7 : 0,
        life: kind === "Crown" ? 8 : kind === "Fizz" ? 0.78 : 2,
        hit: [],
      });
    }
  }
  return kind;
}
export function tickItems(r: Race, dt: number) {
  r.pulses = r.pulses.filter((p) => (p.life -= dt) > 0);
  r.cars.forEach((c, i) => {
    for (const key of ["pilot", "mist", "tiny", "shield", "phase", "bud", "window"] as const)
      c[key] = Math.max(0, c[key] - dt);
    if (!c.window && (c.held === "Ember" || c.held === "Nectar") && c.uses === 0) c.held = null;
    if (c.finishTime) return;
    if (
      c.bud &&
      (r.traps.some((t) => t.life && t.owner !== i && wrap(t.distance - c.distance) < 5) ||
        r.shots.some((s) => s.owner !== i && Math.abs(s.distance - c.distance) < 5) ||
        r.cars.some(
          (o) => o !== c && !o.finishTime && Math.abs(o.distance - c.distance) < 4 && !o.slow && !o.shield,
        ))
    ) {
      pulse(r, i, c.distance, c.lane, 8, items.Bud[3]);
      boost(r, i, 0.85);
    }
    if (c.shield && !c.phase)
      r.cars.forEach((o, j) => {
        if (i !== j && Math.hypot(o.distance - c.distance, o.lane - c.lane) < 2.5) hit(r, j);
      });
  });
  for (const t of r.traps) {
    if (t.life <= 0) continue;
    t.life -= dt;
    if (
      t.kind === "Peony" &&
      (t.life <= 0 ||
        r.cars.some(
          (o, j) =>
            j !== t.owner &&
            !o.finishTime &&
            !o.air &&
            Math.hypot(wrap(o.distance) - t.distance, o.lane - t.lane) < 1.6,
        ))
    )
      pulse(r, t.owner, t.distance, t.lane, 7, items.Peony[3]);
  }
  r.traps = r.traps.filter((t) => t.life > 0);
  for (const s of r.shots) {
    if (s.life <= 0) continue;
    const target = r.cars[s.target],
      home = r.cars[s.owner];
    if (s.kind === "Fizz") {
      s.distance += dt * 42;
      s.life -= dt;
      if (s.life <= 0) pulse(r, s.owner, s.distance, s.lane, 6, items.Fizz[3]);
      continue;
    }
    const returning = s.kind === "Maple" && s.life < 1.35;
    if (returning && s.distance < home.distance) {
      s.life = 0;
      continue;
    }
    if (target?.finishTime) {
      s.life = 0;
      continue;
    }
    // Telegraph a seeker before it leaves the kart, even at point-blank range.
    if (s.windup > 0) {
      s.windup -= dt;
      s.distance = home.distance + 1.3;
      s.lane = home.lane;
      if (target && target.distance < home.distance) s.target = -1;
      continue;
    }
    const aim = returning ? home : target;
    s.distance += dt * (returning ? -19 : s.kind === "Crown" ? 105 : 56);
    if (aim) s.lane += (aim.lane - s.lane) * Math.min(1, dt * 9);
    else {
      s.lane += dt * s.side;
      if (Math.abs(s.lane) > 6) s.side = -Math.sign(s.lane) * 7;
    }
    s.life -= dt;
    r.cars.forEach((o, j) => {
      if (
        s.life <= 0 ||
        j === s.owner ||
        o.finishTime ||
        o.air ||
        o.phase ||
        s.hit.includes(j) ||
        (target && s.target !== j)
      )
        return;
      if (Math.abs(o.distance - s.distance) > 1.4 || Math.abs(o.lane - s.lane) > 1.55) return;
      if (o.held === "Pearl" && !o.roulette && !o.shield) {
        o.held = null;
        s.life = 0;
        r.pulses.push({ distance: o.distance, lane: o.lane, color: items.Pearl[3], radius: 3, life: 0.48 });
        return;
      }
      hit(r, j);
      s.hit.push(j);
      r.pulses.push({
        distance: o.distance,
        lane: o.lane,
        color: itemLook(s.kind, r.track).color,
        radius: 2.3,
        life: 0.48,
      });
      if (s.kind !== "Maple") s.life = 0;
    });
  }
  r.shots = r.shots.filter((s) => s.life > 0);
}
