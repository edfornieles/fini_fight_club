/** How today compares with what is usual for the very same thing, from -1 (a bad day for it) to 1 (a good one).
 *  Always against itself: a jumpy coin and a sleepy company get the same good and bad days, so there is no "best" thing to pick. */
export const clamp = (x: number, most = 1) => Math.max(-most, Math.min(most, x));

/** `latest` against the ones before it. Twice as far from the middle as usual is as good as it gets. Too few to tell is 0. */
export function against(before: readonly number[], latest: number): number {
  const v = before.filter(Number.isFinite);
  if (v.length < 4 || !Number.isFinite(latest)) return 0;
  const mid = v.reduce((a, b) => a + b, 0) / v.length, wide = Math.sqrt(v.reduce((a, b) => a + (b - mid) ** 2, 0) / v.length);
  return wide < 1e-9 ? 0 : clamp((latest - mid) / wide / 2);
}
/** Day by day, in per cent. */
export const moves = (closes: readonly number[]) => closes.slice(1).map((c, i) => (c / closes[i] - 1) * 100);
