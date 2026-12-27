/** The daily gift and the three daily jobs: a view of the player's home (homeStore.ts). */
import { create } from "zustand";
import { dayOf, giftNow, jobsFor, STREAK_GIFTS, type JobId, type StreakGift } from "../world/home";
import { atHome, useHome } from "./homeStore";

export { ALL_JOBS_BONUS, JOB_STARS, JOBS, STREAK_GIFTS } from "../world/home";

type Seen = {
  /** Today's gift: whether it's still there, and which day of the streak it is. */
  gift: { ready: boolean; day: number };
  jobs: JobId[];
  progress: Partial<Record<JobId, number>>;
  paid: JobId[];
};
type State = Seen & {
  /** Claim today's gift; returns it, or null if it was already claimed today, here or in the app. */
  claim: () => (StreakGift & { day: number }) | null;
  bump: (job: JobId, n?: number) => void;
};
const seen = (): Seen => {
  const { home } = useHome.getState(), day = dayOf(Date.now()), { today } = home, now = today.day === day;
  return { gift: giftNow(home), jobs: jobsFor(day), progress: now ? today.jobs : {}, paid: now ? today.paid : [] };
};
export const useDaily = create<State>(() => ({
  ...seen(),
  claim: () => {
    if (!atHome({ do: "gift" }).ok) return null;
    const { day } = giftNow(useHome.getState().home);
    return { ...STREAK_GIFTS[day - 1], day };
  },
  bump: (job, n = 1) => void atHome({ do: "job", job, n }),
}));
useHome.subscribe(() => useDaily.setState(seen()));
