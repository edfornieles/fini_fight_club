import { useEffect } from "react";
import { supabase, isOnline } from "../lib/supabase";
import { opponent } from "../game/dojo/ghosts";
import { useDojoCareer } from "../state/dojoStore";
import { useAccount } from "../state/accountStore";
import type { DojoRun } from "../game/dojo";

export function useCupGhosts(run: DojoRun, enabled: boolean) {
  const { owner, pendingGhosts, save } = useDojoCareer();
  const signedIn = useAccount((s) => s.email);
  useEffect(() => {
    if (!isOnline || !pendingGhosts.length || (!signedIn && owner !== "guest")) return;
    let active = true;
    const rows = pendingGhosts.slice(0, 50);
    async function flush() {
      const { error } = await supabase.rpc("dojo_publish", { batch: rows });
      const current = useDojoCareer.getState();
      if (active && !error && current.owner === owner)
        save({ pendingGhosts: current.pendingGhosts.filter((g) => !rows.some((r) => r.id === g.id)) });
    }
    void flush();
    const retry = setInterval(flush, 60000);
    return () => {
      active = false;
      clearInterval(retry);
    };
  }, [pendingGhosts, owner, signedIn, save]);

  useEffect(() => {
    if (!enabled || run.phase !== "camp" || run.matched || !isOnline) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 1800);
    async function match() {
      const query = supabase
        .from("dojo_ghosts")
        .select("id,units")
        .eq("cup_tier", run.tier ?? "meadow")
        .eq("round", run.round)
        .eq("units->>attempt", String(run.round));
      const { data } = await query
        .order("created_at", { ascending: false })
        .limit(40)
        .abortSignal(controller.signal);
      const current = useDojoCareer.getState();
      if (!active || current.owner !== owner || current.cup !== run) return;
      const pool = (data ?? [])
        .filter((row) => !current.ownGhostIds.includes(row.id))
        .map((row) => opponent(row.units, run.round))
        .filter((team) => team !== null)
        .filter((team) => !team.some((u) => run.met?.includes(u.tokenId)));
      const rival = pool[Math.floor(Math.random() * pool.length)];
      save({
        cup: rival
          ? { ...run, rival, matched: "player", rivalLabel: "Another player's team" }
          : { ...run, matched: "generated" },
      });
    }
    void match();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [owner, enabled, run, save]);
}
