/** Keeps the Finiboos' notes in the player's account too, so they outlive this browser and follow to another device.
 *  Only after a yes. Never the chat itself. One private row each (supabase/migrations/0052_fini_memory.sql). */
import { isOnline, supabase } from "../lib/supabase";
import { ask, WorldError, type Door } from "../world/account";
import { noTable } from "../world/homeSync";
import { spelled, type Book, type May } from "../game/notes";
import { useAccount } from "./accountStore";
import { useChatMemory } from "./chatMemoryStore";

const TABLE = "/rest/v1/fini_memory";
type Saved = { may: May; byFini: Record<string, Book> };
const player = () => { const { id, email } = useAccount.getState(); return id && email && useChatMemory.getState().owner === id ? id : null; };
/** What goes to the account: everything but the lines of chat. */
const outgoing = (): Saved => {
  const { may, byFini } = useChatMemory.getState();
  return { may, byFini: Object.fromEntries(Object.entries(byFini).map(([id, { lines: _, ...book }]) => [id, book]).filter(([, b]) => (b as Book).notes.length || (b as Book).confessed || (b as Book).cleared)) };
};

/** Reads the account's copy, joins the two, and saves the result if the account's was behind. */
export async function saveMemory(door: Door, id: string, join: (theirs: Saved) => void, mine: () => Saved): Promise<void> {
  for (let tries = 0; tries < 5; tries++) {
    const [row] = await ask(door, "GET", `${TABLE}?select=memory,version&player=eq.${id}`);
    if (row) join(row.memory);
    const memory = mine();
    // Not asked yet: nothing leaves this device. After a no, there is only something to do if the account still has notes.
    if (!memory.may || (row ? spelled(row.memory) === spelled(memory) : !memory.may.yes)) return;
    const body = { memory, version: (row?.version ?? 0) + 1, updated_at: new Date().toISOString() };
    try {
      const landed = row
        ? await ask(door, "PATCH", `${TABLE}?player=eq.${id}&version=eq.${row.version}&select=version`, body, "return=representation")
        : await ask(door, "POST", `${TABLE}?select=version`, { player: id, ...body }, "return=representation");
      if (landed?.length) return;
    } catch (e) {
      if (!(e instanceof WorldError) || e.code !== "23505") throw e; // another device just made the row
    }
  }
}

const door: Door = {
  url: import.meta.env.VITE_SUPABASE_URL ?? "", key: import.meta.env.VITE_SUPABASE_ANON_KEY ?? "",
  token: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
};
let off = false, busy = false, again = false, timer: ReturnType<typeof setTimeout> | undefined;
async function sync() {
  const id = player();
  if (!id || off) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    await saveMemory(door, id, (theirs) => { if (player() === id) useChatMemory.getState().join(theirs); }, outgoing);
  } catch (e) {
    if (noTable(e)) off = true; // this database can't keep them: they stay on this device
  } finally {
    busy = false;
    if (again) { again = false; soon(); }
  }
}
const soon = (ms = 1500) => { clearTimeout(timer); if (player() && !off) timer = setTimeout(() => void sync(), ms); };

/** Starts with the first thing that needs it: a Finiboo saying hello, or the memory page. */
let begun = false;
export function keepInAccount() {
  if (begun || !isOnline || typeof window === "undefined") return;
  begun = true;
  let last = spelled(outgoing()), who = player();
  const look = () => {
    const now = spelled(outgoing()), p = player();
    if (now === last && p === who) return;
    last = now; who = p;
    soon();
  };
  useChatMemory.subscribe(look);
  useAccount.subscribe(look);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") soon(50); });
  soon(50);
}
