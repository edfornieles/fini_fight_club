/** Which episodes this player has watched to the end (world/drama.ts). It stays on this device. */
import { useAccount } from "./accountStore";

const key = (o = useAccount.getState().id ?? "guest") => `fini.account.${o}.episodes`;
export function seenEpisodes(): string[] {
  try { const v = JSON.parse(localStorage.getItem(key()) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
/** The page that shows an episode calls this when it ends. From then on their Finiboos talk about it freely. */
export function sawEpisode(id: string) {
  const seen = seenEpisodes();
  if (!seen.includes(id)) try { localStorage.setItem(key(), JSON.stringify([...seen, id].slice(-200))); } catch { /* blocked */ }
}
