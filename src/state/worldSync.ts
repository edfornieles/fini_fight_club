/** Keeps this browser in step with the player's account while it's open, so a favourite or a name changed in an
 *  app shows here without signing in again. The rules are shared with the apps: src/world/account.ts. */
import { mergeNames } from "../game/bond";
import { isOnline, supabase } from "../lib/supabase";
import { cleanNames } from "../world/account";
import { useAccount } from "./accountStore";
import { restoreBestBud, saveBestBud, unsavedBestBud, useBestBud } from "./bestBud";
import { useFiniNames } from "./finiNamesStore";
import { sendTrade } from "./tradeMat";

const baseKey = (id: string) => `fini.account.${id}.names.synced`;
const readBase = (id: string): Record<string, string> | null => {
  try { return JSON.parse(localStorage.getItem(baseKey(id)) ?? "null"); } catch { return null; }
};
const player = () => { const { id, email } = useAccount.getState(); return id && email ? id : null; };
const same = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false, again = false, applying = false, last = 0;

export async function syncWorld(): Promise<void> {
  const id = player();
  if (!id) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    const waiting = unsavedBestBud(id);
    if (waiting) await saveBestBud(id, waiting);
    const { data, error } = await supabase.auth.getUser();
    if (error || data.user?.id !== id || player() !== id) return;
    const about = data.user.user_metadata ?? {};
    const { starters, bench } = useAccount.getState();
    const owned = [...(starters ?? []), ...bench];

    // Chosen here long ago, but it never reached the account.
    const mine = useBestBud.getState().bestBud;
    if (!about.bestBud && mine && owned.includes(mine)) await saveBestBud(id, mine);
    if (!unsavedBestBud(id) && owned.includes(about.bestBud) && useBestBud.getState().bestBud !== about.bestBud) restoreBestBud(id, about.bestBud);

    const remote = cleanNames(about.names), here = useFiniNames.getState().namesByToken;
    const names = mergeNames(here, remote, readBase(id), owned.map(String));
    applying = true;
    for (const t of owned.map(String)) if ((here[t] ?? "") !== (names[t] ?? "")) useFiniNames.getState().setName(t, names[t] ?? "");
    applying = false;
    if (!same(names, remote) && (await supabase.auth.updateUser({ data: { names } })).error) return; // next time
    try { localStorage.setItem(baseKey(id), JSON.stringify(names)); } catch { /* storage full or blocked */ }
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
  if (applying) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncWorld(), ms);
}

if (isOnline && typeof window !== "undefined") {
  let who: string | null = null, cards = "";
  const changed = () => {
    const id = player(), { starters, bench, hand } = useAccount.getState();
    const now = [...(starters ?? []), ...bench].sort().join();
    if (id && (id !== who || now !== cards)) {
      soon(50);
      // Puts the collection on the server the first time, so an app they sign in to finds all of it. A browser
      // that only knows the team from the account must not do that: the rest of their cards are on another device.
      if (id !== who && starters) void sendTrade({ action: "view" }, !bench.length && !starters.every((x) => hand.includes(x)));
    }
    who = id;
    cards = now;
  };
  useAccount.subscribe(changed);
  changed();
  useFiniNames.subscribe(() => soon());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - last < 15_000) return;
    soon(50);
    void sendTrade({ action: "view" }, true); // stars and cards may have changed in an app
  });
}
