/** Three real answers on this device before anyone is asked to log in. The server keeps its own count (0048_guest_chat.sql),
 *  so clearing this gets a few more but never many. */
import { create } from "zustand";

export const FREE_CHATS = 3;
const KEY = "fini.freechats";
type Kept = { used: number; /** The day the server had no free answers left. */ shut: string };
const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

function read(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { used: Math.max(0, Math.floor(Number(k?.used)) || 0), shut: typeof k?.shut === "string" ? k.shut : "" };
  } catch { return { used: 0, shut: "" }; }
}
function keep(k: Kept) {
  try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* blocked: it counts until the page closes */ }
  return k;
}

export const useFreeChats = create<Kept & { /** An answer came back. */ use: () => number; shutToday: () => void }>((set, get) => ({
  ...read(),
  use: () => {
    const used = get().used + 1;
    set(keep({ used, shut: get().shut }));
    return Math.max(0, FREE_CHATS - used);
  },
  shutToday: () => set(keep({ used: get().used, shut: today() })),
}));

export const freeLeft = (k: Kept, now = Date.now()) => (k.shut === today(now) ? 0 : Math.max(0, FREE_CHATS - k.used));
