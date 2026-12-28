/**
 * Resolve a Fini's current mood from whatever data source it's linked to.
 *
 * - No link  → calm default (happy), linked:false. This is the normal state and
 *   is what keeps un-linked Finis gently idling everywhere.
 * - Linked   → fetch the source, map to a mood, re-poll on an interval. Any
 *   failure falls back to neutral rather than breaking the Fini.
 */
import { useEffect, useState } from "react";
import { useMoodLinks } from "../state/moodLinkStore";
import { recordFor, useDojoCareer } from "../state/dojoStore";
import { useFiniRecords } from "../state/finiRecords";
import { lively, moodSourceById, readLink, type MoodReading, type DiaryEntry } from "../lib/moodSources";
import { keepEdge } from "../world/edge";
import type { FiniLiveMood } from "../lib/finiMood";
import type { Game } from "../components/three/football/days";
import type { WeatherKind } from "../lib/weather";

const REFRESH_MS = 10 * 60 * 1000, LIVE_MS = 60_000; // 10 min — these signals move slowly, unless its team is playing

export interface LinkedMood {
  mood: FiniLiveMood;
  linked: boolean;
  loading: boolean;
  headline: string | null;
  sourceId: string | null;
  error: string | null;
  /** The thing this Fini represents, e.g. "Arsenal". */
  subject: string | null;
  /** Live temperature (°C) when linked to weather. */
  tempC: number | null;
  /** What the sky is doing, when linked to weather. */
  weather: WeatherKind | null;
  /** Where that sky is. */
  spot: { lat: number; lng: number } | null;
  /** Linked to a team whose sport has a ground of its own. */
  football: boolean;
  /** What that ground shows today. */
  game: Game | null;
  diary: DiaryEntry[];
  /** Everything the link said, for whoever wants more than the above. */
  reading: MoodReading | null;
}

const CALM: Omit<LinkedMood, "linked" | "sourceId"> = {
  mood: "happy",
  loading: false,
  headline: null,
  error: null,
  subject: null,
  tempC: null,
  weather: null,
  spot: null,
  football: false,
  game: null,
  diary: [],
  reading: null,
};

export function useLinkedMood(tokenId: number): LinkedMood {
  const saved = useMoodLinks((s) => s.linksByToken[String(tokenId)]);
  const link = saved && moodSourceById(saved.sourceId) ? saved : undefined; // a source we no longer offer counts as not linked
  // Battles from the first arena, and every cup since.
  const old = useFiniRecords((s) => s.records[tokenId]), cups = recordFor(useDojoCareer(), tokenId);
  const wins = (old?.wins ?? 0) + cups.won, losses = (old?.losses ?? 0) + cups.fought - cups.won, draws = old?.draws ?? 0;
  const [got, setGot] = useState<{ key: string; r: MoodReading } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stable key so we refetch when the link or its config changes.
  const linkKey = link ? `${link.sourceId}:${JSON.stringify(link.config)}` : "";
  const reading = got?.key === linkKey ? got.r : null, setReading = (r: MoodReading | null) => setGot(r && { key: linkKey, r }); // never what the last link said

  useEffect(() => {
    if (!link) {
      setReading(null);
      setError(null);
      return;
    }
    let active = true, timer = 0;
    const ctrl = new AbortController();
    const run = async () => {
      let next = REFRESH_MS;
      setLoading(true);
      try {
        const ctx = {
          tokenId,
          gameRecord: { wins, losses, draws },
        };
        const r = await readLink(link, ctx);
        keepEdge(tokenId, link, r);
        if (active) { setReading(r); setError(null); }
        next = lively(r) ? LIVE_MS : REFRESH_MS;
      } catch (e) {
        if (active) { setReading({ mood: "neutral", headline: "Couldn't reach the data — resting" }); setError(String(e)); }
      } finally {
        if (active) { setLoading(false); timer = window.setTimeout(run, next); }
      }
    };
    void run();
    return () => { active = false; ctrl.abort(); clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkKey, tokenId, wins, losses, draws]);

  if (!link) return { ...CALM, linked: false, sourceId: null };
  return {
    mood: reading?.mood ?? "neutral",
    linked: true,
    loading,
    headline: reading?.headline ?? null,
    sourceId: link.sourceId,
    error,
    subject: reading?.subject ?? null,
    tempC: reading?.tempC ?? null,
    weather: reading?.weather ?? null,
    spot: reading?.spot ?? null,
    football: reading?.football ?? false,
    game: reading?.game ?? null,
    diary: reading?.diary ?? [],
    reading,
  };
}
