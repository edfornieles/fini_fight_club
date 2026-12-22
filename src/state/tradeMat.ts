import { create } from "zustand";
import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAccount, applyCollection, pendingCredits } from "./accountStore";

type Offer = { id: string; mine: boolean; give: number; want: number };
type Activity = { id: string; sent: number; received: number; at: string };
type Result = { cards: number[]; stars: number; offers: Offer[]; activity: Activity[] };
type Command = {
  action: "view" | "list" | "cancel" | "accept" | "swap" | "retire" | "pack";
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
};
const blank: Mat = { busy: false, ready: false, error: "", offers: [], activity: [] };
const store = create<Mat>(() => blank);
useAccount.subscribe((a, b) => {
  if (a.id !== b.id) store.setState({ ...blank, owner: undefined });
});

export async function sendTrade(command: Command = { action: "view" }) {
  const { id, email, starters, bench, stars } = useAccount.getState();
  if (!id || !email || !starters || store.getState().busy) return;
  store.setState({ busy: true, owner: id });
  const credits = pendingCredits(id);
  const { data, error } = await supabase
    .rpc("dojo_mat", {
      ...command,
      account: id,
      initial: [...starters, ...bench],
      balance: stars - credits.reduce((n, c) => n + c.amount, 0),
      credits,
    })
    .abortSignal(AbortSignal.timeout(8000));
  if (useAccount.getState().id !== id) return;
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
  store.setState({ ready: true, busy: false, error: "", offers: result.offers, activity: result.activity });
  return result;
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
    const refresh = () => {
      if (!document.hidden) void sendTrade();
    };
    refresh();
    const receipts = supabase
      .channel("dojo-receipts-" + id)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dojo_activity", filter: "player=eq." + id },
        refresh,
      )
      .subscribe();
    const timer = setInterval(refresh, 8000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      void supabase.removeChannel(receipts);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, signed]);
  return { ...mat, unread, online: !!id && id !== "guest", signed };
}
