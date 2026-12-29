/** Pats and snacks on the iPhone's home screen while the app is shut: Care.java, with the same rules. What happens waits in a list, and the app counts it when it next opens. */
import type { Done } from "../native";

export const FEEDS_A_DAY = 3;
export type Larder = { day?: string; treats?: Record<string, number>; loves?: Record<string, string>; fed?: Record<string, number> };
/** The day turns at midnight UTC, the same as on fini.boo. */
const day = (at: number) => new Date(at).toISOString().slice(0, 10);

/** Which treat it had, "" when there are none left, or null when it's too full. */
export function feed(larder: Larder, done: Done[], fini: number, now: number): { ate: string | null; done: Done[] } {
  const left = { ...larder.treats };
  let fed = larder.day === day(now) ? larder.fed?.[fini] ?? 0 : 0;
  for (const d of done) if (d.do === "feed") {
    left[d.treat] = (left[d.treat] ?? 0) - 1;
    if (d.fini === fini && day(d.at) === day(now)) fed++;
  }
  const best = larder.loves?.[fini] ?? "", most = Math.max(0, ...Object.values(left)), treat = left[best] > 0 ? best : most > 0 ? Object.keys(left).find((t) => left[t] === most)! : "";
  if (!treat) return { ate: "", done };
  if (fed >= FEEDS_A_DAY) return { ate: null, done };
  return { ate: treat, done: [...done, { do: "feed", fini, treat, at: now }] };
}
/** Always welcome, and only the first few in a day are worth telling the app about. */
export const pat = (done: Done[], fini: number, now: number): Done[] =>
  done.filter((d) => d.do === "cuddle" && d.fini === fini && day(d.at) === day(now)).length < FEEDS_A_DAY ? [...done, { do: "cuddle", fini, treat: "", at: now }] : done;
