import { CatmullRomCurve3, Vector3 } from "three";

// The road, lane markings, camera and physics all sample the same arc-length table.
const curve = new CatmullRomCurve3(
  [
    [0, 0],
    [0, 44],
    [-20, 72],
    [-60, 76],
    [-90, 46],
    [-132, 53],
    [-158, 30],
    [-153, -16],
    [-114, -27],
    [-78, -12],
    [-54, -34],
    [-62, -76],
    [-34, -101],
    [-3, -78],
    [0, -36],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
);
curve.arcLengthDivisions = 4000;
export const length = Math.round(curve.getLength());
export const wrap = (s: number) => ((s % length) + length) % length;
const points = curve.getSpacedPoints(length).slice(0, -1);
/** space: the road keeps its own heights (so it can climb, dive and pass over itself) and tilts hard into bends. */
function buildRoad(points: Vector3[], coast: boolean, space = false) {
  const samples = points.map((p, i) => {
    const dir = points[wrap(i + 1)].clone().sub(points[wrap(i - 1)]);
    dir.y = 0;
    dir.normalize();
    return { x: p.x, y: p.y, z: p.z, dx: dir.x, dz: dir.z };
  });
  // Ease the crossfall ahead of each turn, so a kart on the outer edge
  // doesn't suddenly drop when the road changes direction.
  const banks = coast
    ? points.map((_, s) => {
        let total = 0;
        for (let k = -10; k <= 10; k++) total += bend(s + k) * (11 - Math.abs(k));
        if (!space) return Math.max(-0.25, Math.min(0.25, (total * 4.8) / 121));
        // Anti-gravity: bends tilt up to ~50°, and one stretch corkscrews on its own.
        const twist = s > 300 && s < 370 ? Math.sin(((s - 300) / 70) * Math.PI * 2) * 0.9 : 0;
        // Level the road around the start/finish line so the grid and banner sit flat.
        const home = Math.min(s, length - s),
          calm = Math.min(1, Math.max(0, (home - 12) / 30));
        return Math.max(-1.2, Math.min(1.2, (total * 22) / 121 + twist)) * calm * calm * (3 - 2 * calm);
      })
    : null;
  function road(distance: number, lane = 0) {
    const d = wrap(distance),
      i = Math.floor(d),
      t = d - i,
      a = samples[i],
      b = samples[(i + 1) % length];
    const dx = a.dx + (b.dx - a.dx) * t,
      dz = a.dz + (b.dz - a.dz) * t;
    const x = a.x + (b.x - a.x) * t - dz * lane;
    const bank = banks ? banks[i] * (1 - t) + banks[(i + 1) % length] * t : 0;
    return {
      x,
      bank,
      /** Nose-up angle of the road here (space road only; the hills use slope()). */
      pitch: space ? Math.atan(b.y - a.y) : 0,
      roll: Math.atan(bank),
      up: [0, 1, 0] as [number, number, number],
      y: (space ? a.y + (b.y - a.y) * t : elevation(x)) - bank * lane,
      z: a.z + (b.z - a.z) * t + dx * lane,
      dx,
      dz,
      yaw: Math.atan2(dx, dz),
    };
  }
  function bend(distance: number) {
    const a = samples[Math.floor(wrap(distance - 5))],
      b = samples[Math.floor(wrap(distance + 5))];
    return (a.dx * b.dz - a.dz * b.dx) / 10;
  }

  return { road, bend };
}
export const { road, bend } = buildRoad(points, false);
// The high orchard and low village share one continuous hillside. Keep the
// race distance planar so the climb doesn't invalidate recorded times.
export function elevation(x: number) {
  const t = Math.min(1, Math.max(0, (-x - 19) / 108));
  return 14 * t * t * (3 - 2 * t);
}
export function slope(x: number) {
  return Math.atan(elevation(x + 0.5) - elevation(x - 0.5));
}
export const nearTrack = (x: number, z: number, r: number) =>
  points.some((p, i) => i % 3 === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
export const ramp = Math.round(length * 0.49);
const trails = [
  [31, -2],
  [61, 3],
  [92, 3],
  [133, -3],
  [169, -3],
  [216, 2],
  [ramp - 17, 0],
  [ramp + 13, 0],
  [ramp + 47, 2],
  [ramp + 88, -3],
  [ramp + 133, -3],
  [length - 95, 3],
  [length - 54, 2],
  [length - 19, -2],
];
// Three rewards per trail. A complete line earns exactly one turbo.
export const stars = trails.flatMap(([s, lane]) => [-7, 0, 7].map((offset) => [s + offset, lane]));
export const pods = [48, 187, ramp + 74, length - 115].flatMap((s) => [-3.8, 0, 3.8].map((lane) => [s, lane]));
export const pickups = [...stars, ...pods];

// Set-piece contract shared by physics, scenery, VFX and sound.
// The grove tunnel bores through the hill; the falls spill off the plateau edge.
export const tunnel = { from: 395, to: 447 };
export const inTunnel = (s: number) => {
  const d = wrap(s);
  return d >= tunnel.from && d < tunnel.to;
};
export const waterfall = { at: 343, span: 5 };
export const underFalls = (s: number) => Math.abs(wrap(s) - waterfall.at) < waterfall.span;
// Split around a planted island on the orchard bridge.
export const island = (s: number) =>
  s > 231 && s < 276 ? Math.min(1.65, (s - 231) * 0.23, (276 - s) * 0.23) : 0;
export const obstacles = [
  { at: 133, span: 4.5 },
  { at: 254, span: 1.65 },
  { at: 467, span: 4.3 },
];
export const obstacleLane = (at: number, t: number) =>
  at === 254 ? 3.8 + 1.65 * Math.sin(t * 2.7) : 4.3 * Math.sin(t * 1.65 + at);
export const cups = [
  { name: "Meadow", pace: 0.935, unlock: 0 },
  { name: "Sunset", pace: 0.98, unlock: 2 },
  { name: "Moonlit", pace: 1.04, unlock: 5 },
];

// Both circuits use the same lap distance so race timing, item ranges and
// replay sampling stay in metres. Scale the spline before computing normals.
const coastCurve = new CatmullRomCurve3(
  [
    [0, 0],
    [0, 48],
    [-22, 79],
    [-56, 68],
    [-85, 75],
    [-118, 51],
    [-153, 43],
    [-162, 9],
    [-131, -13],
    [-97, -7],
    [-79, -34],
    [-107, -72],
    [-79, -100],
    [-36, -91],
    [-8, -62],
    [0, -28],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
);
coastCurve.arcLengthDivisions = 4000;
const scale = length / coastCurve.getLength();
const coast = buildRoad(
  coastCurve
    .getSpacedPoints(length)
    .slice(0, -1)
    .map((p) => p.multiplyScalar(scale)),
  true,
);
// Starlight Loop: a ribbon road swooping between planets. Same lap distance as the others.
const skyCurve = new CatmullRomCurve3(
  // [x, height, z]: one big, smooth sweeping ring with rolling hills; the loop and tunnel are the wild parts.
  [
    [0.0, 0.0, 85.0],
    [25.9, 3.0, 82.1],
    [50.0, 5.2, 73.6],
    [70.7, 6.0, 60.1],
    [86.6, 5.2, 42.5],
    [96.6, 3.0, 22.0],
    [100.0, 0.0, 0.0],
    [96.6, -3.0, -22.0],
    [86.6, -5.2, -42.5],
    [70.7, -6.0, -60.1],
    [50.0, -5.2, -73.6],
    [25.9, -3.0, -82.1],
    [0.0, -0.0, -85.0],
    [-25.9, 3.0, -82.1],
    [-50.0, 5.2, -73.6],
    [-70.7, 6.0, -60.1],
    [-86.6, 5.2, -42.5],
    [-96.6, 3.0, -22.0],
    [-100.0, 0.0, -0.0],
    [-96.6, -3.0, 22.0],
    [-86.6, -5.2, 42.5],
    [-70.7, -6.0, 60.1],
    [-50.0, -5.2, 73.6],
    [-25.9, -3.0, 82.1],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
  true,
);
skyCurve.arcLengthDivisions = 4000;
/** Starlight Loop's stunts, in race metres: a vertical loop, a half-pipe tunnel, and a split onto two levels. */
/** Starlight Loop is drawn 1.5x bigger than its race distance, so a lap lasts longer (karts run at a matching pace). */
export const starScale = 1.5;
export const starLoop = { at: 230, n: 134, shift: 24 };
export const starPipe = { from: 100, to: 210 };
/** The stretch of tube that is fully round, where you can drive all the way round. */
export const inStarRing = (s: number) => wrap(s) > starPipe.from + 40 && wrap(s) < starPipe.to - 42;
export const inStarPipe = (s: number) => wrap(s) > starPipe.from + 6 && wrap(s) < starPipe.to - 6;
const starSplit = { from: -1, to: -1 }; // split removed: it tore the road surface
// The loop eases in and out (curvature grows from zero), so the road never rears up like a wall.
const loopShape = (() => {
  const along = [0],
    rise = [0],
    turn = [0];
  for (let j = 0; j < starLoop.n; j++) {
    const u = (j + 0.5) / starLoop.n,
      phi = 2 * Math.PI * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
    along.push(along[j] + Math.cos(phi) * starScale);
    rise.push(rise[j] + Math.sin(phi) * starScale);
    const v = (j + 1) / starLoop.n;
    turn.push(2 * Math.PI * (v - Math.sin(2 * Math.PI * v) / (2 * Math.PI)));
  }
  return { along, rise, turn, exit: Math.round(along[starLoop.n] / starScale) };
})();
let starPath: Vector3[] = [];
const skyPoints = (() => {
  const run = length - starLoop.n + loopShape.exit;
  const scale = (run * starScale) / skyCurve.getLength();
  const raw = skyCurve
    .getSpacedPoints(run)
    .slice(0, -1)
    .map((p) => p.multiplyScalar(scale));
  // Move the course so its start line sits at the origin facing +z, like the other courses
  // (the menu camera and start grid expect that).
  const o = raw[0].clone(),
    y0 = Math.atan2(raw[1].x - o.x, raw[1].z - o.z),
    c = Math.cos(y0),
    sn = Math.sin(y0);
  const pts = raw.map((p) => {
    const x = p.x - o.x,
      z = p.z - o.z;
    return new Vector3(x * c - z * sn, p.y - o.y, x * sn + z * c);
  });
  // The loop takes n metres of race distance but only moves you `exit` metres down the track.
  // Stretch the real curve between a and b over the loop's n metres, so the road either side keeps its heading.
  const room = Array.from({ length: starLoop.n }, (_, j) => {
    const u = starLoop.at + (j / starLoop.n) * loopShape.exit,
      i = Math.floor(u);
    return pts[i].clone().lerp(pts[i + 1], u - i);
  });
  starPath = pts;
  return [...pts.slice(0, starLoop.at), ...room, ...pts.slice(starLoop.at + loopShape.exit)];
})();
const skyBase = buildRoad(skyPoints, true, true);
const ease = (v: number) => v * v * (3 - 2 * v);
const lerpEdge = (a: number, b: number, t: number) => a + (b - a) * t;
function skyRoad(distance: number, lane = 0) {
  const d = wrap(distance);
  if (d >= starLoop.at && d < starLoop.at + starLoop.n) {
    // Loop-the-loop: up, over upside down, and back down; steering still slides you sideways.
    const c = skyBase.road(starLoop.at, 0),
      x = d - starLoop.at,
      j = Math.min(starLoop.n - 1, Math.floor(x)),
      t = x - j;
    const along = loopShape.along[j] + (loopShape.along[j + 1] - loopShape.along[j]) * t,
      rise = loopShape.rise[j] + (loopShape.rise[j + 1] - loopShape.rise[j]) * t,
      phi = loopShape.turn[j] + (loopShape.turn[j + 1] - loopShape.turn[j]) * t;
    // Follows the track's own curve between entry and exit, so it joins the road cleanly on both ends.
    const k = along / loopShape.along[starLoop.n],
      at = starLoop.at + Math.max(0, Math.min(1, k)) * loopShape.exit,
      i0 = Math.min(starPath.length - 2, Math.floor(at)),
      f = at - i0,
      A = starPath[i0],
      B = starPath[i0 + 1],
      dir = (i: number) => {
        const p = starPath[Math.max(0, i - 1)],
          q = starPath[Math.min(starPath.length - 1, i + 1)];
        return [q.x - p.x, q.z - p.z];
      },
      d0 = dir(i0),
      d1 = dir(i0 + 1);
    const cx = A.x + (B.x - A.x) * f,
      cy = A.y + (B.y - A.y) * f,
      cz = A.z + (B.z - A.z) * f,
      gx = d0[0] + (d1[0] - d0[0]) * f, // heading blends smoothly between path points (no sawtooth edges)
      gz = d0[1] + (d1[1] - d0[1]) * f,
      span = Math.hypot(gx, gz) || 1,
      fx = gx / span,
      fz = gz / span;
    const sx = -fz,
      sz = fx;
    // Measured against how far along the loop you are, so it starts and ends exactly in line with the road,
    // yet where the climb and the descent cross they sit a whole road-width apart.
    const w = ease(Math.min(1, x / 15, (starLoop.n - x) / 15)),
      b0 = skyBase.road(d, lane);
    const side = lane + starLoop.shift * (ease(x / starLoop.n) - ease(Math.max(0, Math.min(1, k))));
    return {
      ...c,
      dx: fx,
      dz: fz,
      yaw: Math.atan2(fx, fz),
      // The first and last 15 m blend in from the banked road, so the edges never step.
      x: lerpEdge(b0.x, cx + sx * side, w),
      y: lerpEdge(b0.y, cy + rise, w),
      z: lerpEdge(b0.z, cz + sz * side, w),
      bank: b0.bank * (1 - w),
      pitch: phi,
      roll: 0,
      up: [-fx * Math.sin(phi), Math.cos(phi), -fz * Math.sin(phi)] as [number, number, number],
    };
  }
  if (d >= starPipe.from && d < starPipe.to) {
    // A closed round tube: steering takes you up the wall and right round onto the ceiling.
    const c = skyBase.road(d, 0);
    const e = ease(Math.min(1, (d - starPipe.from) / 40, (starPipe.to - d) / 40));
    const wide = 1 + 2 * e, // full tube: about 11 m across, room for the camera // the tube's floor is roomier than the open road
      // Edge stripes (past lane 6) fold in only as the tube closes, so they never snap at its ends.
      cap = 6 + 1.6 * (1 - e),
      L = Math.max(-cap, Math.min(cap, lane)),
      arc = L * wide,
      theta = (L / 6) * Math.PI * e,
      R = theta ? arc / theta : 1e9;
    const across = theta ? R * Math.sin(theta) : arc,
      lift = theta ? R * (1 - Math.cos(theta)) : 0;
    const sx = -c.dz,
      sz = c.dx;
    // Blend from the banked open road into the tube, so neither end has a step.
    const b = skyBase.road(d, lane),
      bn = Math.hypot(1, b.bank),
      k = e,
      ux = (1 - k) * ((-b.dz * b.bank) / bn) + k * -sx * Math.sin(theta),
      uy = (1 - k) * (1 / bn) + k * Math.cos(theta),
      uz = (1 - k) * ((b.dx * b.bank) / bn) + k * -sz * Math.sin(theta),
      un = Math.hypot(ux, uy, uz) || 1;
    return {
      ...c,
      x: b.x + (c.x + sx * across - b.x) * k,
      y: b.y + (c.y + lift - b.y) * k,
      z: b.z + (c.z + sz * across - b.z) * k,
      bank: b.bank * (1 - k),
      roll: -theta,
      up: [ux / un, uy / un, uz / un] as [number, number, number],
    };
  }
  const p = skyBase.road(d, lane);
  const n = Math.hypot(1, p.bank);
  const up: [number, number, number] = [(-p.dz * p.bank) / n, 1 / n, (p.dx * p.bank) / n];
  if (d > starSplit.from && d < starSplit.to) {
    // The split: the right-hand road lifts up and away, the left dips, so you see rivals on the other level.
    const amt = ease(Math.min(1, (d - starSplit.from) / 14, (starSplit.to - d) / 14));
    const f = lane > 0 ? ease(Math.min(1, Math.max(0, (lane - 0.3) / 1.9))) : -ease(Math.min(1, Math.max(0, (-lane - 0.3) / 1.9)));
    const lift = (f > 0 ? 7 : 3) * f * amt,
      out = 3 * f * amt;
    return { ...p, x: p.x - p.dz * out, y: p.y + lift, z: p.z + p.dx * out, up };
  }
  return { ...p, up };
}
const sky = { road: skyRoad, bend: skyBase.bend };
export type Track = "wood" | "cove" | "star";
export const courses = {
  wood: { name: "Acornwood Circuit", road, bend, pickups },
  cove: {
    name: "Coral Cove",
    ...coast,
    pickups: pickups.map(([s, lane], i) => [s, i < stars.length && s < 200 ? -lane : lane]),
  },
  star: {
    name: "Starlight Loop",
    ...sky,
    pickups: pickups.map(([s, lane], i) => [s, i < stars.length && s > 300 ? -lane : lane]),
  },
};
/** Starlight Loop speed hoops: fly through one for a burst of speed. Chains of three come quick. */
export const hoops = [
  { at: 30, lane: 0 },
  { at: 62, lane: -2.6 },
  { at: 74, lane: 0 },
  { at: 86, lane: 2.6 },
  { at: 205, lane: 0 },
  { at: 560, lane: 2.2 },
  { at: 575, lane: -2.2 },
  { at: 455, lane: 0 },
  { at: 467, lane: 0 },
  { at: 545, lane: -2.4 },
];
export const hoopRadius = 2.3;
export const tidePads = [
  { at: 74, lane: 3 },
  { at: 369, lane: -3 },
  { at: 529, lane: 3 },
];
