import { create } from "zustand";
import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAccount, applyCollection, pendingCredits, forgiveSpending, serverOwnsCards, BONUS_PACK_SIZE } from "./accountStore";
import { privateOffers, savedLink, saveLink, type Offer } from "./tradeLinks";

type Activity = { id: string; sent: number; received: number; at: string };
type Result = { cards: number[]; stars: number; offers: Offer[]; activity: Activity[] };
type Command = {
  action: "view" | "list" | "cancel" | "accept" | "decline" | "favourite" | "swap" | "retire" | "pack";
  giving?: number;
  wanted?: number;
  listing?: string;
};
type Mat = {
  owner?: string;
  busy: boolean;
  ready: boolean;
  error: string;
  offers: Offer[];
  activity: Activity[];
  /** The one offer a friend's link pointed at. "gone" means taken, cancelled or turned down. */
  linked: { id: string; status: "looking" | "open" | "gone" } | null;
};
const blank: Omit<Mat, "linked"> = { busy: false, ready: false, error: "", offers: [], activity: [] };
const lookFor = (id: string | null): Mat["linked"] => (id ? { id, status: "looking" } : null);
const store = create<Mat>(() => ({ ...blank, linked: lookFor(savedLink()) }));
useAccount.subscribe((a, b) => {
  if (a.id !== b.id) store.setState({ ...blank, owner: undefined, linked: lookFor(savedLink()) });
});

/** Remember the offer from a friend's link, and fetch it as soon as the player is signed in. */
export function openOffer(id: string) {
  saveLink(id);
  store.setState({ linked: lookFor(id) });
  void sendTrade();
}
export function closeOffer() {
  saveLink(null);
  store.setState((s) => ({ linked: null, offers: privateOffers(s.offers, null) }));
}

/** `peek` never starts a collection on the server, for a device that may not know all of their cards. */
export async function sendTrade(command: Command = { action: "view" }, peek = false): Promise<Result | undefined> {
  const { id, email, starters, bench, stars } = useAccount.getState();
  if (!id || !email || !starters || store.getState().busy) return;
  store.setState({ busy: true, owner: id });
  const credits = pendingCredits(id);
  const asked = store.getState().linked?.id ?? null;
  const { data, error } = await supabase
    .rpc("dojo_mat", {
      ...(command.action === "view" && asked ? { listing: asked } : {}),
      ...command,
      account: id,
      initial: peek ? null : [...starters, ...bench],
      balance: stars - credits.reduce((n, c) => n + c.amount, 0),
      credits,
    })
    .abortSignal(AbortSignal.timeout(8000));
  if (useAccount.getState().id !== id) return;
  if (peek && error?.message === "Check your team") {
    store.setState({ busy: false }); // nothing on the server yet
    return;
  }
  // The same stars were spent here and on another device. Let this purchase go rather than refuse them for good.
  if (error?.message === "Not enough stars" && credits.some((c) => c.amount < 0)) {
    forgiveSpending(id);
    store.setState({ busy: false });
    return sendTrade(command, peek);
  }
  // A server that can't pass on a no yet says so. Nothing of this player's was at stake, so the mat stays open.
  if ((error || !data) && (command.action === "decline" || command.action === "favourite")) {
    store.setState({ busy: false });
    return;
  }
  if (error || !data) {
    store.setState({
      busy: false,
      ready: false,
      error:
        command.action === "view"
          ? "The player mat is offline. Your collection is saved here."
          : "Couldn’t confirm this change. Refresh to check your cards.",
    });
    return;
  }
  const result = data as Result;
  applyCollection(id, result.cards, result.stars, credits);
  store.setState((s) => {
    let linked = s.linked;
    let offers = privateOffers(result.offers, linked?.id ?? null);
    if (linked && command.action === "view" && linked.id === asked) {
      const found = offers.find((o) => o.id === asked);
      // Our own link needs no invitation; it is already listed with our offers.
      linked = found?.mine ? null : { id: linked.id, status: found ? "open" : "gone" };
      if (linked?.status !== "open") saveLink(null);
    } else if (linked && command.action === "accept" && command.listing === linked.id) {
      saveLink(null);
      linked = null;
    } else if (linked && !offers.some((o) => o.id === linked!.id)) {
      // Only a view asks for the linked offer, so keep the last copy until the next one.
      offers = [...offers, ...s.offers.filter((o) => o.id === linked!.id && !o.mine)];
    }
    return { ready: true, busy: false, error: "", offers, activity: result.activity, linked };
  });
  // A link opened while this request was in flight still needs looking up.
  const now = store.getState().linked;
  if (now?.status === "looking" && now.id !== asked) void sendTrade();
  return result;
}

/** Sends something the player pressed. The regular look for news may be under way, and only one request goes out at a time. */
export async function askTrade(command: Command): Promise<Result | undefined> {
  const id = useAccount.getState().id;
  for (let i = 0; i < 90 && store.getState().busy; i++) await new Promise((go) => setTimeout(go, 100));
  return useAccount.getState().id === id ? sendTrade(command) : undefined;
}

/**
 * Opens a pack and says who was in it, or nobody if it couldn't be opened. Once the server keeps this
 * account's cards it has to deal the pack: cards dealt here would be gone at the next sync.
 */
export async function openStarPack(): Promise<number[]> {
  const id = useAccount.getState().id;
  // The regular look for news may be under way, and only one request goes out at a time.
  for (let i = 0; i < 90 && store.getState().busy; i++) await new Promise((go) => setTimeout(go, 100));
  if (useAccount.getState().id !== id) return [];
  if (store.getState().ready) return (await sendTrade({ action: "pack" }))?.cards.slice(-BONUS_PACK_SIZE) ?? [];
  return serverOwnsCards(id) ? [] : useAccount.getState().buyBonusPack();
}

let watch: { id: string; users: number; stop: () => void } | null = null, watches = 0;
/**
 * Keeps the mat up to date while anything on the page shows it. Everything shares one live channel: the
 * library hands back a channel of the same name until the server has closed it, and adding a listener to
 * one that is already open throws. So each new watch also gets a name of its own.
 */
export function watchSwaps(id: string) {
  if (watch?.id !== id) {
    watch?.stop();
    const refresh = () => {
      if (!document.hidden) void sendTrade();
    };
    refresh();
    const receipts = supabase
      .channel(`dojo-receipts-${id}-${++watches}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dojo_activity", filter: "player=eq." + id },
        refresh,
      )
      .subscribe();
    const timer = setInterval(refresh, 8000);
    document.addEventListener("visibilitychange", refresh);
    watch = {
      id,
      users: 0,
      stop: () => {
        void supabase.removeChannel(receipts);
        clearInterval(timer);
        document.removeEventListener("visibilitychange", refresh);
      },
    };
  }
  const mine = watch!;
  mine.users++;
  return () => {
    if (--mine.users || watch !== mine) return;
    mine.stop();
    watch = null;
  };
}

export function useTradeMat() {
  const id = useAccount((s) => s.id);
  const signed = useAccount((s) => !!s.email && !!s.starters);
  const mat = store();
  const latest = mat.activity[0]?.id;
  const seenKey = "fini.trade.seen." + id;
  let unread = false;
  try {
    unread = !!latest && localStorage.getItem(seenKey) !== latest;
  } catch {
    /* Storage unavailable */
  }
  useEffect(() => {
    if (latest && location.pathname === "/trade") {
      try {
        localStorage.setItem(seenKey, latest);
      } catch {
        /* Memory only */
      }
    }
  }, [latest, seenKey]);
  useEffect(() => {
    if (!signed || !id) return;
    return watchSwaps(id);
  }, [id, signed]);
  return { ...mat, unread, online: !!id && id !== "guest", signed };
}
