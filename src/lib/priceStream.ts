/**
 * priceStream — a single, shared, always-on live price feed for ALL supported
 * assets. Stage-1 generalisation of useLiveSpot (which opens one socket per
 * on-screen battle) into ONE ref-counted socket the whole app shares.
 *
 * Why: the arena grid, each open battle, and the Fini mood engine all want live
 * prices. Today each mounts its own Binance socket. This module opens exactly
 * one combined-stream socket, writes every tick into the same `velocity` ring
 * buffer the graphs + odds already read (via latestPrice/priceSeries), and lets
 * any number of callers subscribe. When the last caller releases, the socket
 * closes. Tab-hidden pauses the socket; returning resumes it.
 *
 * This is the price half of the "run it for free" architecture: prices come
 * straight from the exchange to the browser — Supabase is never in the hot path.
 *
 * NON-BREAKING: nothing imports this yet. useLiveSpot keeps working unchanged
 * until we flip callers over to `useSharedPriceStream` in the Stage-1 migration.
 */
import { recordPrice } from "./velocity";

const BINANCE: Record<string, string> = {
  BTC: "BTCUSDT", ETH: "ETHUSDT", SOL: "SOLUSDT", DOGE: "DOGEUSDT",
  BNB: "BNBUSDT", LINK: "LINKUSDT", AVAX: "AVAXUSDT", UNI: "UNIUSDT",
  XRP: "XRPUSDT", ADA: "ADAUSDT", MATIC: "POLUSDT", XTZ: "XTZUSDT",
};
const REV: Record<string, string> = {};
for (const [sym, pair] of Object.entries(BINANCE)) REV[pair] = sym;

const ALL_SYMBOLS = Object.keys(BINANCE);

type TickListener = (symbol: string, price: number) => void;

const listeners = new Set<TickListener>();
let ws: WebSocket | null = null;
let poll: ReturnType<typeof setInterval> | null = null;
let refCount = 0;
let gotWsData = false;
let reconnectDelay = 1_000;                 // exponential backoff, capped
const RECONNECT_MAX = 30_000;
let visBound = false;
// StrictMode double-mounts effects (mount→unmount→mount). If we tore the socket
// down synchronously on the unmount half, the remount would race a dead socket.
// Instead we DEFER teardown; a remount within the grace window cancels it and
// reuses the live socket. Also lets brief route changes reuse the warm socket.
let teardownTimer: ReturnType<typeof setTimeout> | null = null;
const TEARDOWN_GRACE_MS = 1_000;

function emit(symbol: string, price: number) {
  recordPrice(symbol, price);               // feed the shared ring buffer
  for (const fn of listeners) { try { fn(symbol, price); } catch { /* isolate */ } }
}

function startPoll() {
  if (poll || typeof fetch === "undefined") return;
  const syms = ALL_SYMBOLS.map(a => BINANCE[a]);
  const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(syms))}`;
  const tick = async () => {
    try {
      const r = await fetch(url);
      if (!r.ok) return;
      const rows = await r.json();
      for (const row of (Array.isArray(rows) ? rows : [])) {
        const a = REV[row.symbol];
        if (a) emit(a, Number(row.price));
      }
    } catch { /* transient — next tick */ }
  };
  tick();
  poll = setInterval(tick, 2_000);
}
function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }

function startWs() {
  if (typeof WebSocket === "undefined") { startPoll(); return; }
  const streams = ALL_SYMBOLS.map(a => `${BINANCE[a].toLowerCase()}@miniTicker`).join("/");
  try {
    ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
    ws.onopen = () => { reconnectDelay = 1_000; };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string);
        const d = msg?.data ?? msg;
        const a = REV[d?.s];
        const p = Number(d?.c);
        if (a && Number.isFinite(p)) { gotWsData = true; stopPoll(); emit(a, p); }
      } catch { /* ignore malformed frame */ }
    };
    ws.onclose = () => {
      ws = null;
      if (refCount > 0 && isVisible()) {
        // Reconnect with backoff; keep the REST poll alive meanwhile.
        startPoll();
        setTimeout(() => { if (refCount > 0 && !ws && isVisible()) startWs(); }, reconnectDelay);
        reconnectDelay = Math.min(RECONNECT_MAX, reconnectDelay * 2);
      }
    };
    ws.onerror = () => { /* onclose handles recovery */ };
  } catch { startPoll(); }
  // If the socket is silent for 4s, run the poll alongside (emit de-dupes).
  setTimeout(() => { if (refCount > 0 && !gotWsData) startPoll(); }, 4_000);
}

function isVisible() {
  return typeof document === "undefined" || document.visibilityState === "visible";
}

function connect() {
  if (ws) return;                    // idempotent — never open a second socket
  gotWsData = false;
  // Connect unconditionally (mirrors the proven useLiveSpot). We do NOT gate on
  // current visibility: a page can load while reported 'hidden' (prerender,
  // background tab, headless) and would then never fire a visibilitychange to
  // recover. The onVis handler still PAUSES the socket on an actual hide event.
  // (This is an external Binance socket, not Supabase — pausing it is a battery
  // nicety, not part of the DB-cost budget.)
  startWs();
}
function disconnect() {
  stopPoll();
  if (ws) { try { ws.onclose = null; ws.close(); } catch { /* noop */ } ws = null; }
}

function onVis() {
  if (!refCount) return;
  if (isVisible()) { if (!ws && !poll) connect(); }
  else disconnect();
}

/**
 * Acquire the shared stream. Returns a release fn — call it (e.g. in a React
 * effect cleanup) when you no longer need live prices. The socket opens on the
 * first acquire and closes on the last release. `onTick` is optional; most
 * callers just want the side effect of feeding `velocity` and will read via
 * latestPrice()/priceSeries().
 */
export function acquirePriceStream(onTick?: TickListener): () => void {
  if (onTick) listeners.add(onTick);
  refCount++;
  // A pending teardown from a just-released ref (or StrictMode's unmount half)?
  // Cancel it and reuse the still-live socket.
  if (teardownTimer) { clearTimeout(teardownTimer); teardownTimer = null; }
  if (refCount === 1) {
    connect();
    if (!visBound && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVis);
      visBound = true;
    }
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (onTick) listeners.delete(onTick);
    refCount = Math.max(0, refCount - 1);
    if (refCount === 0) {
      // Defer the actual teardown so a StrictMode remount (or a fast route
      // change) within the grace window keeps the socket warm.
      if (teardownTimer) clearTimeout(teardownTimer);
      teardownTimer = setTimeout(() => {
        teardownTimer = null;
        if (refCount > 0) return;      // re-acquired during the grace window
        disconnect();
        if (visBound && typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", onVis);
          visBound = false;
        }
      }, TEARDOWN_GRACE_MS);
    }
  };
}

/** Symbols this stream can serve (uppercase tickers). */
export function streamSymbols(): string[] { return [...ALL_SYMBOLS]; }
