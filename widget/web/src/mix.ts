/** Picks the same "random" number for the same three numbers every time. Trips.java does the same sums. */
export function mix(a: number, b: number, c: number) {
  let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) & 0x7fffffff;
}
