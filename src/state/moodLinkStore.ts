/**
 * Per-Fini "connect to data" links. Each Fini can be linked to ONE mood source
 * (cozy clock, weather, a sports team, your own game record, …). The
 * linked source drives that Fini's emotion wherever we render its mood — the
 * profile, and the standalone home-screen widget.
 *
 * Persisted to localStorage immediately, AND synced to the signed-in Supabase
 * user's `user_metadata.mood_links` when online (same seam as `accountStore.ts`),
 * so phone & desktop widgets agree without requiring a new migration.
 *
 * Fighters play explicit combat clips, never a data-driven mood. All that
 * reaches the games is a very small edge (see `world/edge.ts`).
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isOnline, supabase } from "../lib/supabase";
import { fixedLink } from "../world/fixedLinks";

export interface MoodLink {
  sourceId: string;
  config: Record<string, string>;
}

interface MoodLinkState {
  linksByToken: Record<string, MoodLink>;
  setLink: (tokenId: string | number, link: MoodLink) => void;
  clearLink: (tokenId: string | number) => void;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleRemoteSync(linksByToken: Record<string, MoodLink>) {
  if (!isOnline) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user?.email) return;
      await supabase.auth.updateUser({ data: { mood_links: linksByToken } });
    } catch {
      /* Local persistence stays authoritative while offline. */
    }
  }, 400);
}

export const useMoodLinks = create<MoodLinkState>()(
  persist(
    (set) => ({
      linksByToken: {},
      setLink: (tokenId, link) =>
        set((s) => {
          if (fixedLink(tokenId)) return s;
          const next = { ...s.linksByToken, [String(tokenId)]: link };
          scheduleRemoteSync(next);
          return { linksByToken: next };
        }),
      clearLink: (tokenId) =>
        set((s) => {
          const next = { ...s.linksByToken };
          delete next[String(tokenId)];
          scheduleRemoteSync(next);
          return { linksByToken: next };
        }),
    }),
    { name: "fini-mood-links-v1" },
  ),
);

if (isOnline) {
  supabase.auth.onAuthStateChange((_event, session) => {
    const remote = session?.user?.user_metadata?.mood_links;
    if (!session?.user?.email || !remote || typeof remote !== "object") return;
    // Merge remote links underneath any local edits made on this device.
    const merged = { ...(remote as Record<string, MoodLink>), ...useMoodLinks.getState().linksByToken };
    useMoodLinks.setState({ linksByToken: merged });
  });
}

/** The link for a token, for a component. One it was born with comes before anything saved. */
export const useMoodLink = (tokenId: string | number): MoodLink | undefined => {
  const saved = useMoodLinks((s) => s.linksByToken[String(tokenId)]);
  return fixedLink(tokenId) ?? saved;
};

/** The link for a token, or null — safe to call outside React. */
export function moodLinkFor(tokenId: string | number): MoodLink | null {
  return fixedLink(tokenId) ?? useMoodLinks.getState().linksByToken[String(tokenId)] ?? null;
}
