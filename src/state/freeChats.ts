/** Three real answers on this device before anyone is asked to log in. The server keeps its own count (0048_guest_chat.sql),
 *  so clearing this gets a few more but never many. */
import { create } from "zustand";

export const FREE_CHATS = 3;
/** Once on each device, when someone sounds sad or scared: nobody should meet a log-in box in the middle of that. */
const A_FEW_MORE = 5;
const KEY = "fini.freechats";
type Kept = { used: number; extra: number; /** The day the server had no free answers left. */ shut: string };
const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

function read(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { used: Math.max(0, Math.floor(Number(k?.used)) || 0), extra: k?.extra === A_FEW_MORE ? A_FEW_MORE : 0, shut: typeof k?.shut === "string" ? k.shut : "" };
  } catch { return { used: 0, extra: 0, shut: "" }; }
}
function keep(k: Kept) {
  try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* blocked: it counts until the page closes */ }
  return k;
}

export const useFreeChats = create<Kept & { /** An answer came back. */ use: () => number; /** They sound low, so there are a few more. */ stay: () => void; shutToday: () => void }>((set, get) => ({
  ...read(),
  use: () => {
    const used = get().used + 1;
    set(keep({ used, extra: get().extra, shut: get().shut }));
    return Math.max(0, FREE_CHATS + get().extra - used);
  },
  stay: () => { if (!get().extra) set(keep({ used: get().used, extra: A_FEW_MORE, shut: get().shut })); },
  shutToday: () => set(keep({ used: get().used, extra: get().extra, shut: today() })),
}));

export const freeLeft = (k: Kept, now = Date.now()) => (k.shut === today(now) ? 0 : Math.max(0, FREE_CHATS + k.extra - k.used));

/** Sad, scared, lonely, or in the middle of something hard. Only used to be kinder about the limit and to answer and stand quietly (gentle.ts). It is never kept, and the chat only hears it with that one message. */
const LOW = /\b(sad|scared|afraid|frightened|terrified|lonely|alone|crying|cried|cry|upset|worried|heartbroken|devastated|hopeless|miserable|bullied|bullying|grieving|died|dying|dead|funeral|hospital|cancer|poorly|(really|very|so|is|been) (ill|sick)|passed away|broke up|dumped me|left me|(argument|argued|fight|fighting|row|fell out|falling out) with (my |a |me )?(best |old )?(friend|mate|bestie|mum|mom|dad|sister|brother|parents|boyfriend|girlfriend|cousin|nan|gran)s?|blanked me|ignoring me|hates me|hate myself|hate my life|panic(king)?|can'?t cope|(awful|horrible|terrible|worst|rubbish) (day|week|time)|feel(ing)? (awful|horrible|terrible|down|low|empty))\b/i;
export const soundsLow = (text: string) => LOW.test(text.replace(/[’‘]/g, "'"));
