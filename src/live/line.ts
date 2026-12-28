import type { RealtimeChannel } from "@supabase/supabase-js";
import { isOnline, supabase } from "../lib/supabase";
import type { OpenLine } from "./room";

/** The library hands back a channel of the same name until the last one has closed, so a new one waits its turn. */
let closing: Promise<unknown> = Promise.resolve();

/** Messages go straight through the server to the other phone. Nothing is stored. */
const overServer: OpenLine = (code, { hear, up }) => {
  let channel: RealtimeChannel | undefined, shut = false;
  void closing.then(() => {
    if (shut) return;
    channel = supabase
      .channel(`play-${code}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "said" }, ({ payload }) => hear(payload))
      .subscribe((status) => !shut && up(status === "SUBSCRIBED"));
  });
  return {
    send: (payload) => void channel?.send({ type: "broadcast", event: "said", payload }),
    close: () => {
      shut = true;
      if (channel) closing = supabase.removeChannel(channel).catch(() => {});
    },
  };
};

/** Without a server, as when working on the game: between tabs of the same browser. */
const betweenTabs: OpenLine = (code, { hear, up }) => {
  const channel = new BroadcastChannel(`play-${code}`);
  channel.onmessage = (e) => hear(e.data);
  const t = setTimeout(() => up(true));
  return {
    send: (msg) => channel.postMessage(msg),
    close: () => {
      clearTimeout(t);
      channel.close();
    },
  };
};
export const openLine: OpenLine = (code, on) => (isOnline ? overServer : betweenTabs)(code, on);
