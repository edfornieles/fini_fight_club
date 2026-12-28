/**
 * Per-Fini custom nicknames. Keyed by tokenId (works for real Finis and
 * game-Finis alike), persisted locally. A nickname overrides the Fini's default
 * generated name wherever `displayFiniName` is used.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface FiniNamesState {
  namesByToken: Record<string, string>;
  setName: (tokenId: string | number, name: string) => void;
}

/** No longer than this, and never through the middle of an emoji. */
function cut(name: string, most: number): string {
  if (name.length <= most) return name;
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter().segment(name), (s) => s.segment) : Array.from(name);
  let kept = "";
  for (const l of letters) { if (kept.length + l.length > most) break; kept += l; }
  return kept.trimEnd();
}

export const useFiniNames = create<FiniNamesState>()(
  persist(
    (set) => ({
      namesByToken: {},
      setName: (tokenId, name) =>
        set((s) => {
          const key = String(tokenId);
          const trimmed = cut(name.trim(), 24);
          const next = { ...s.namesByToken };
          if (trimmed) next[key] = trimmed; else delete next[key];
          return { namesByToken: next };
        }),
    }),
    { name: "fini-names-v1" },
  ),
);

/** The custom nickname for a token, or null. */
export function finiNickname(tokenId: string | number): string | null {
  return useFiniNames.getState().namesByToken[String(tokenId)] ?? null;
}

/** Display name = custom nickname if set, else the Fini's default name. */
export function displayFiniName(fini: { id?: string | number; tokenId?: string | number; name?: string }): string {
  const key = fini.tokenId ?? fini.id;
  const nick = key != null ? finiNickname(key) : null;
  return nick ?? fini.name ?? "Finiboo";
}
