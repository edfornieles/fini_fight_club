/** Saves friendship, diary and Fini names to the signed-in player's account, so a new phone
 *  or a cleared browser doesn't lose them. This device stays the source while playing: every
 *  sync reads the account, merges, and writes back only if something changed.
 *  Left out on purpose: what the player told their Fini in chat, and their own nickname. */
import { isOnline, supabase } from "../lib/supabase";
import { cleanBond, mergeBond, sameBond, type Bond } from "../game/bond";
import { useAccount } from "./accountStore";
import { useDiary } from "./diaryStore";
import { useFiniNames } from "./finiNamesStore";
import { useFriendship } from "./friendshipStore";

const baseKey = (id: string) => `fini.account.${id}.bond.names`;
const readBase = (id: string): Record<string, string> | null => {
  try { return JSON.parse(localStorage.getItem(baseKey(id)) ?? "null"); } catch { return null; }
};

/** The signed-in player's id once every store has switched to them, or null. */
function player(): string | null {
  const { id, email } = useAccount.getState();
  return id && email && useFriendship.getState().owner === id && useDiary.getState().owner === id ? id : null;
}
function here(): Bond {
  const { care, visited, lastSeen } = useFriendship.getState();
  return cleanBond({ care: { care, visited, lastSeen }, diary: useDiary.getState().entries, names: useFiniNames.getState().namesByToken });
}

let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false, again = false, applying = false, off = false, last = 0;

export async function syncBond(): Promise<void> {
  const id = player();
  if (!id || off) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    const { data, error } = await supabase.from("fini_bonds").select("care,diary,names").eq("player", id).maybeSingle();
    if (error) {
      // The table isn't there yet (migration 0037 not applied): play on from this device.
      if (error.code === "PGRST205" || error.code === "42P01") off = true;
      return;
    }
    if (player() !== id) return; // signed out or switched while we waited
    const { starters, bench } = useAccount.getState();
    const owned = [...(starters ?? []), ...bench].map(String);
    const remote = cleanBond(data ?? {});
    const merged = mergeBond(here(), remote, readBase(id), owned);
    applying = true;
    useFriendship.getState().absorb(merged.care);
    useDiary.getState().absorb(merged.diary);
    for (const t of owned)
      if ((useFiniNames.getState().namesByToken[t] ?? "") !== (merged.names[t] ?? "")) useFiniNames.getState().setName(t, merged.names[t] ?? "");
    applying = false;
    if (!data || !sameBond(merged, remote)) {
      const saved = await supabase.from("fini_bonds").upsert({ player: id, ...merged, updated_at: new Date().toISOString() });
      if (saved.error) return; // try again on the next change or visit
    }
    try { localStorage.setItem(baseKey(id), JSON.stringify(merged.names)); } catch { /* storage full or blocked */ }
    last = Date.now();
  } catch {
    /* offline: this device still has everything */
  } finally {
    applying = false;
    busy = false;
    if (again) { again = false; soon(); }
  }
}
function soon(ms = 1500) {
  if (applying || off) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncBond(), ms);
}

if (isOnline && typeof window !== "undefined") {
  let who: string | null = null;
  const signedIn = () => {
    const { id, email } = useAccount.getState();
    const now = email ? id : null;
    if (now !== who) { who = now; if (now) soon(50); }
  };
  useAccount.subscribe(signedIn);
  signedIn();
  useFriendship.subscribe(() => soon());
  useDiary.subscribe(() => soon());
  useFiniNames.subscribe(() => soon());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - last > 60_000) soon(50);
    if (document.visibilityState === "hidden") void syncBond();
  });
}
