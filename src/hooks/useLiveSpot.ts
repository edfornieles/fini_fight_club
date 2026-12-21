/**
 * useLiveSpot — a genuinely live (~1/second) spot-price feed for the handful of
 * assets currently on screen (a battle's one or two coins).
 *
 * The broad useLivePrices feed polls CoinGecko every 30s (multi-asset, rate-
 * limit-polite) — fine for the Explore grid, far too slow for a battle's price
 * graph and escalating odds. This hook subscribes to Binance's miniTicker
 * websocket (one push per symbol per second) and writes each tick into the same
 * velocity store the graph + odds model read, so both move accurately every
 * second. If the socket can't connect (blocked network, region), it falls back
 * to a 2s REST poll. Pauses entirely while the tab is hidden.
 *
 * It only WRITES into velocity — components keep reading via latestPrice() /
 * priceSeries() exactly as before.
 */
import { useEffect } from "react";
import { recordPrice } from "../lib/velocity";

const BINANCE: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", DOGE: "DOGEUSDT",
  BNB: "BNBUSDT", LINK: "LINKUSDT", AVAX: "AVAXUSDT", UNI: "UNIUSDT",
  XRP: "XRPUSDT", ADA: "ADAUSDT", MATIC: "POLUSDT", XTZ: "XTZUSDT",
};

export function useLiveSpot(assets: string[]): void {
  // Stable dependency: the sorted set of supported symbols.
  const key = [...new Set(assets.filter((a) => BINANCE[a]))].sort().join(",");

  useEffect(() => {
    const coins = key ? key.split(",") : [];
    if (!coins.length) return;

    const rev: Record<string, string> = {};            // BTCUSDT → BTC
    for (const a of coins) rev[BINANCE[a]] = a;

    let ws: WebSocket | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let gotWsData = false;
    let disposed = false;

    function startPoll() {
      if (poll || disposed) return;
      const syms = coins.map((a) => BINANCE[a]);
      const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(syms))}`;
      const tick = async () => {
        try {
          const r = await fetch(url);
          if (!r.ok) return;
          const rows = await r.json();
          for (const row of (Array.isArray(rows) ? rows : [])) {
            const a = rev[row.symbol];
            if (a) recordPrice(a, Number(row.price));
          }
        } catch { /* transient — try again next tick */ }
      };
      tick();
      poll = setInterval(tick, 2000);
    }
    function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }

    function startWs() {
      if (disposed || typeof WebSocket === "undefined") { startPoll(); return; }
      const streams = coins.map((a) => `${BINANCE[a].toLowerCase()}@miniTicker`).join("/");
      try {
        ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data as string);
            const d = msg?.data ?? msg;            // combined stream wraps in {stream,data}
            const a = rev[d?.s];                    // d.s = symbol, d.c = close/last price
            const p = Number(d?.c);
            if (a && Number.isFinite(p)) { gotWsData = true; recordPrice(a, p); }
          } catch { /* ignore malformed frame */ }
        };
        ws.onclose = () => { if (!disposed && !poll) startPoll(); };
        ws.onerror = () => { /* onclose follows; poll picks up */ };
      } catch { startPoll(); }
      // If the socket hasn't delivered anything in 4s, run the poll alongside it
      // (recordPrice de-dupes, so a brief overlap is harmless).
      setTimeout(() => { if (!disposed && !gotWsData) startPoll(); }, 4000);
    }

    function connect() { gotWsData = false; startWs(); }
    function disconnect() {
      stopPoll();
      if (ws) { try { ws.onclose = null; ws.close(); } catch { /* noop */ } ws = null; }
    }

    function onVis() {
      if (document.visibilityState === "visible") { if (!ws && !poll) connect(); }
      else disconnect();
    }

    connect();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVis);
      disconnect();
    };
  }, [key]);
}
