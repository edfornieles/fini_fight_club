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
const samples = points.map((p, i) => {
  const dir = points[wrap(i + 1)]
    .clone()
    .sub(points[wrap(i - 1)])
    .normalize();
  return { x: p.x, z: p.z, dx: dir.x, dz: dir.z };
});
// The high orchard and low village share one continuous hillside. Keep the
// race distance planar so the climb doesn't invalidate recorded times.
export function elevation(x: number) {
  const t = Math.min(1, Math.max(0, (-x - 19) / 108));
  return 14 * t * t * (3 - 2 * t);
}
export function slope(x: number) {
  return Math.atan(elevation(x + 0.5) - elevation(x - 0.5));
}
export function road(distance: number, lane = 0) {
  const d = wrap(distance),
    i = Math.floor(d),
    t = d - i,
    a = samples[i],
    b = samples[(i + 1) % length];
  const dx = a.dx + (b.dx - a.dx) * t,
    dz = a.dz + (b.dz - a.dz) * t;
  const x = a.x + (b.x - a.x) * t - dz * lane;
  return { x, y: elevation(x), z: a.z + (b.z - a.z) * t + dx * lane, dx, dz, yaw: Math.atan2(dx, dz) };
}
export function bend(distance: number) {
  const a = samples[Math.floor(wrap(distance - 5))],
    b = samples[Math.floor(wrap(distance + 5))];
  return (a.dx * b.dz - a.dz * b.dx) / 10;
}
export const nearTrack = (x: number, z: number, r: number) =>
  points.some((p, i) => i % 3 === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
export const ramp = Math.round(length * 0.49);
export const stars = [
  [31, -2],
  [61, 3],
  [92, 3],
  [133, -3],
  [169, -3],
  [216, 2],
  [ramp - 12, 0],
  [ramp + 13, 0],
  [ramp + 47, 2],
  [ramp + 88, -3],
  [ramp + 133, -3],
  [length - 95, 3],
  [length - 54, 2],
  [length - 19, -2],
];
export const pods = [
  [48, -1.8],
  [48, 2.4],
  [187, 0],
  [187, -3.8],
  [ramp + 74, 2],
  [ramp + 74, -2],
  [length - 115, 0],
  [length - 115, 4],
];
