/**
 * Per-Fini custom nicknames. Keyed by tokenId (works for real NFTs and off-chain
 * game-Finis alike), persisted locally. A nickname overrides the Fini's default
 * generated name wherever `displayFiniName` is used.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface FiniNamesState {
  namesByToken: Record<string, string>;
  setName: (tokenId: string | number, name: string) => void;
}

export const useFiniNames = create<FiniNamesState>()(
  persist(
    (set) => ({
      namesByToken: {},
      setName: (tokenId, name) =>
        set((s) => {
          const key = String(tokenId);
          const trimmed = name.trim().slice(0, 24);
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
