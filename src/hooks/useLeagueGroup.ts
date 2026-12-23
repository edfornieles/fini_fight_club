import { useEffect } from "react";
import { isOnline, supabase } from "../lib/supabase";
import { readGroup } from "../game/dojo/league";
import { roster } from "../game/run/roster";
import { useAccount } from "../state/accountStore";
import { useDojoCareer } from "../state/dojoStore";

const known = new Set(roster.map((f) => f.tokenId));

/** Shares this week's points and brings back the real teams in your group. Also fetches last week's final table. */
export async function syncLeague() {
  const { email, starters } = useAccount.getState();
  const { owner, league } = useDojoCareer.getState();
  if (!isOnline || !email || !starters || !league?.battles) return;
  const { data, error } = await supabase
    .rpc("dojo_league_sync", { season: league.week, score: league.points, fought: league.battles, trio: starters })
    .abortSignal(AbortSignal.timeout(8000));
  const group = error ? null : readGroup(data, known);
  const now = useDojoCareer.getState();
  if (!group || now.owner !== owner || now.league?.week !== league.week) return;
  if (JSON.stringify(group) !== JSON.stringify(now.league.group)) now.save({ league: { ...now.league, group } });
}

export function useLeagueGroup() {
  const email = useAccount((s) => s.email);
  const battles = useDojoCareer((s) => s.league?.battles);
  const owner = useDojoCareer((s) => s.owner);
  useEffect(() => {
    if (!email) return;
    void syncLeague();
    const timer = setInterval(syncLeague, 60000);
    return () => clearInterval(timer);
  }, [email, battles, owner]);
}
