/** Keeping score. */
export type Trick = "Rocket" | "Curve" | "Bounce";
export type Rally = { score: number; hits: number; combo: number; tricks: Trick[] };
export type Hit = { points: number; perfect: boolean; word: string };
export const start = (): Rally => ({ score: 0, hits: 0, combo: 0, tricks: [] });

/** You sent it back. `when` is 1 as the ring closes. Perfect ones in a row are worth more and more. */
export function returned(r: Rally, when: number): Hit {
  const off = Math.abs(when - 1), perfect = off < 0.11;
  r.hits++;
  r.combo = perfect ? r.combo + 1 : 0;
  const points = perfect ? 3 + Math.min(4, r.combo - 1) : off < 0.24 ? 2 : 1;
  r.score += points;
  return { points, perfect, word: perfect ? (r.combo > 1 ? `Perfect x${r.combo}` : "Perfect!") : off < 0.24 ? "Good" : "Phew!" };
}
/** A trick on top. A different one from last time is worth more. */
export function trick(r: Rally, t: Trick) {
  const points = r.tricks[r.tricks.length - 1] === t ? 1 : 4;
  r.tricks.push(t);
  r.score += points;
  return points;
}
