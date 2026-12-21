/**
 * Cloudflare Worker — server-side battle spawning + resolution.
 *
 * Runs on a cron trigger (every 5 min). Two jobs:
 *   1. POST /battle-factory   → spawn fresh battle instances with verified
 *      start prices (idempotent — re-runs in the same window are no-ops)
 *   2. Find battle_instances past end_time + still open, POST /resolve-battle
 *      for each so they settle server-side, consistently for all users.
 *
 * Secrets (wrangler secret put …):
 *   SUPABASE_URL, SUPABASE_ANON_KEY, INTERNAL_API_KEY
 */
export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(run(env));
  },
  // Allow manual trigger via GET for testing
  async fetch(_req, env) {
    await run(env);
    return new Response("ran", { status: 200 });
  },
};

// ── Durable Object: continuous bet-drip ──────────────────────────────────────
// Wakes every ~12s and trickles bot bets into open battles (emptiest first) so
// EVERY battle always has live action and growing volume — CUTE constantly
// flowing — instead of the lumpy 2-min cron bursts. It also periodically tops up
// bots that are running low so the flow never stops. Self-reschedules, so once
// pinged (by the cron, every 2 min) it runs forever and restarts if it ever dies.
export class BattleDripper {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(_req) {
    if ((await this.state.storage.getAlarm()) === null) {
      await this.state.storage.setAlarm(Date.now() + 1500);
    }
    return new Response("armed");
  }
  async alarm() {
    try { await dripOnce(this.env); } catch (e) { console.error("[drip] failed", e); }
    // Top up low bots ~once a minute (cheap, idempotency-bucketed server-side).
    if (Math.random() < 0.08) {
      try { await maybeAutoFund(this.env); } catch (e) { console.error("[autofund] failed", e); }
    }
    // Re-arm ~11–15s ahead with jitter (was ~5s). Slower cadence ≈ 2.5× fewer
    // drip read+write cycles → big Disk IO cut, with barely-noticeable effect on
    // arena liveliness. Pairs with the aggregate RPC (cheap reads) above.
    await this.state.storage.setAlarm(Date.now() + 11000 + Math.floor(Math.random() * 4000));
  }
}

// Dripper tunables.
const DRIP_BATTLES = 14;          // battles seeded per ~12s tick (emptiest first)
const AUTOFUND_FLOOR = 2000;      // a bot below this balance...
const AUTOFUND_TARGET = 60000;    // ...gets topped back up to this

async function run(env) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, INTERNAL_API_KEY } = env;
  const authHeaders = {
    "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
    "apikey": SUPABASE_ANON_KEY,
    "x-internal-key": INTERNAL_API_KEY,
    "Content-Type": "application/json",
  };

  // 1. Spawn fresh battles
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/battle-factory`, { method: "POST", headers: authHeaders });
    console.log("[battle-factory]", r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error("[battle-factory] failed", e); }

  // 2. Find ended-but-open battles and resolve each
  try {
    const nowIso = new Date().toISOString();
    const q = `${SUPABASE_URL}/rest/v1/battle_instances?status=eq.open&end_time=lt.${nowIso}&select=id&limit=50`;
    const res = await fetch(q, { headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": `Bearer ${SUPABASE_ANON_KEY}` } });
    const ended = await res.json();
    console.log(`[resolve] ${Array.isArray(ended) ? ended.length : 0} ended battles`);
    for (const b of (Array.isArray(ended) ? ended : [])) {
      try {
        const rr = await fetch(`${SUPABASE_URL}/functions/v1/resolve-battle`, {
          method: "POST", headers: authHeaders, body: JSON.stringify({ battleId: b.id }),
        });
        console.log(`[resolve] ${b.id} → ${rr.status}`);
      } catch (e) { console.error(`[resolve] ${b.id} failed`, e); }
    }
  } catch (e) { console.error("[resolve] query failed", e); }

  // 3. Keep the bet-drip Durable Object alive. It self-reschedules every ~12s to
  //    trickle bot bets into every open battle (constant CUTE flow), so we no
  //    longer do the lumpy 2-min betting burst here — we just make sure the
  //    dripper is armed (this also restarts it if it ever died).
  try {
    const stub = env.BATTLE_DRIPPER.get(env.BATTLE_DRIPPER.idFromName("singleton"));
    await stub.fetch("https://dripper/ensure");
  } catch (e) { console.error("[dripper-ping] failed", e); }
}

const SVC = (env) => ({ "apikey": env.SUPABASE_SERVICE_ROLE_KEY, "Authorization": `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" });

// How many new bot bets to add to each open battle per tick, and the odds band
// the book is kept inside so no battle ever shows 0%/100% (which reads as broken,
// not Polymarket-like). Tune these to dial arena liveliness.
// Makers added to EACH open battle per 2-min tick. Higher = books fill faster so
// even short (15m) battles feel deep, not like ghost towns. Capped naturally at
// the bot count (one bet per bot per battle).
const MAKERS_PER_BATTLE = 12;
// Odds band — matches predict-place + settlement (both clamp locked_pct to
// 10..90, so max payout is 10×). Keeping the worker in the same band means a
// bot never locks an 8¢ longshot that settlement then pays at the 10¢ rate.
const MIN_PCT = 10, MAX_PCT = 90;

async function runHouseBots(env) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env;
  if (!SUPABASE_SERVICE_ROLE_KEY) { console.log("[house-bots] no service key — skipped"); return; }
  const h = SVC(env);

  // Operator kill switch: economy_config.bots_paused halts all bot play.
  try {
    const cfgRes = await fetch(`${SUPABASE_URL}/rest/v1/economy_config?id=eq.1&select=bots_paused`, { headers: h });
    const cfg = await cfgRes.json();
    if (Array.isArray(cfg) && cfg[0]?.bots_paused === true) {
      console.log("[house-bots] paused via economy_config — skipped");
      return;
    }
  } catch (e) { /* config unreadable → default to running */ }

  // Active bots, open battles, and all open predictions (to know current pools
  // + which bot is already in which battle).
  const [botsRes, battlesRes, predRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/house_bots?active=eq.true&select=wallet_address,handle,strategy_type,params,stake&limit=200`, { headers: h }),
    fetch(`${SUPABASE_URL}/rest/v1/battle_instances?status=eq.open&select=id,asset_a,asset_b,start_time,end_time,official_start_price_a,official_start_price_b&limit=60`, { headers: h }),
    fetch(`${SUPABASE_URL}/rest/v1/predictions?status=eq.open&select=battle_id,wallet_address,side,stake&limit=5000`, { headers: h }),
  ]);
  const bots = await botsRes.json();
  const battles = await battlesRes.json();
  const preds = await predRes.json();
  if (!Array.isArray(bots) || !Array.isArray(battles) || battles.length === 0) return;

  // Live underlying prices (Binance) — this is what makes the market move like
  // Polymarket: bots price each battle off the REAL crypto move so far, not a
  // coin-flip. One batched call covers every asset in play.
  const price = await fetchPrices(battles);

  // Current pool per battle + bot membership.
  const pool = new Map();      // battleId -> { A, B }
  const inBattle = new Set();  // `${wallet}:${battleId}`
  for (const p of (Array.isArray(preds) ? preds : [])) {
    const e = pool.get(p.battle_id) || { A: 0, B: 0 };
    e[p.side === "A" ? "A" : "B"] += (p.stake || 0);
    pool.set(p.battle_id, e);
    inBattle.add(`${p.wallet_address}:${p.battle_id}`);
  }

  let placed = 0;
  // Battle-centric: seed every open battle with balanced two-sided depth so the
  // odds are always live and within band — never one-sided.
  for (const battle of shuffle(battles)) {
    const e = pool.get(battle.id) || { A: 0, B: 0 };
    // pFair = the honest probability side A wins, from the live underlying move
    // so far + time left. null when we have no price (→ fall back to balancing).
    const pFair = fairProbA(battle, price);
    const cands = shuffle(bots.filter(b =>
      !inBattle.has(`${b.wallet_address}:${battle.id}`) && botAllows(b, battle)));
    let ci = 0;
    for (let m = 0; m < MAKERS_PER_BATTLE && ci < cands.length; m++) {
      const bot = cands[ci++];

      // Where the book sits right now (recomputed each bet — it moves as bots
      // pile in this tick), and where it *should* sit (pFair).
      const total = e.A + e.B;
      const pCur = total > 0 ? e.A / total : 0.5;

      // Each bot has its OWN view of fair value (momentum bots chase/overshoot
      // the move, contrarians fade it, value bots trust it) plus a personal
      // estimation error. They trade toward THEIR view, so the book settles on a
      // noisy consensus that wiggles and overshoots — not a clean glide.
      const pBot = perceivedProbA(pFair, bot);
      let side;
      if (pBot == null) {
        // No price signal → keep the book two-sided (old balancing behaviour).
        side = e.A <= e.B ? "A" : "B";
      } else if (Math.random() < 0.10) {
        // ~10% pure noise traders — keep both sides liquid even when fair is lopsided.
        side = Math.random() < 0.5 ? "A" : "B";
      } else {
        // Buy whichever side is underpriced vs this bot's perceived fair.
        side = pCur < pBot ? "A" : "B";
      }

      // locked_pct = the side's live implied probability BEFORE this bet
      // (Polymarket-style: you take the price that's on the board now).
      const sidePool = side === "A" ? e.A : e.B;
      const lockedPct = total > 0
        ? Math.min(MAX_PCT, Math.max(MIN_PCT, Math.round((sidePool / total) * 100)))
        : 50;

      // Bet bigger the more mispriced the book is vs this bot's view — so a real
      // move snaps the odds across quickly (news-shock feel) instead of crawling.
      let stake = variedStake();
      if (pBot != null) {
        const edge = Math.abs(pBot - pCur);
        // Softer than before (max +1.5×, was +2.5×) — still snappy convergence,
        // but one bot can't dump a huge longshot stake and blow up a battle's
        // house P&L when it happens to win.
        if (edge > 0.10) stake = Math.round(stake * (1 + Math.min(1.5, edge * 4)));
      }

      const idem = `housebot:${bot.wallet_address}:${battle.id}`;
      const debit = await fetch(`${SUPABASE_URL}/rest/v1/rpc/debit_balance`, {
        method: "POST", headers: h,
        body: JSON.stringify({ p_wallet: bot.wallet_address, p_amount: stake, p_reason: "prediction_stake", p_idempotency_key: idem }),
      });
      if (!debit.ok) continue; // insufficient balance or dup — skip

      const ins = await fetch(`${SUPABASE_URL}/rest/v1/predictions`, {
        method: "POST", headers: { ...h, "Prefer": "resolution=ignore-duplicates" },
        body: JSON.stringify({ battle_id: battle.id, wallet_address: bot.wallet_address, side, stake, locked_pct: lockedPct, idempotency_key: idem }),
      });
      if (ins.ok) {
        placed++;
        inBattle.add(`${bot.wallet_address}:${battle.id}`);
        if (side === "A") e.A += stake; else e.B += stake;
      } else if (new Date(battle.end_time).getTime() < Date.now() + 3 * 60_000) {
        // Debit landed but the prediction insert failed, and the battle closes
        // before the next tick can retry (debit idem no-op + insert) — without
        // this the stake would be debited forever with no pooled bet. Refunding
        // ONLY in the no-retry window means a later successful retry can never
        // double-credit. Idempotent key: at most one refund per bot+battle.
        await fetch(`${SUPABASE_URL}/rest/v1/rpc/credit_balance`, {
          method: "POST", headers: h,
          body: JSON.stringify({
            p_wallet: bot.wallet_address, p_amount: stake, p_reason: "admin_grant",
            p_idempotency_key: `housebot-refund:${bot.wallet_address}:${battle.id}`,
            p_battle_id: battle.id, p_metadata: { kind: "bot_insert_failed_refund" },
          }),
        }).catch(() => { /* ledger reconciliation will catch it */ });
      }
    }
    pool.set(battle.id, e);
  }
  console.log(`[house-bots] ${bots.length} active, placed ${placed} two-sided predictions across ${battles.length} battles`);
}

function shuffle(arr) {
  return arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

// Varied bet sizes — skewed toward small bets with the occasional whale, so
// pools build realistic depth and odds form smooth distributions, not 100-unit steps.
function variedStake() {
  const r = Math.random();
  const base = 50 + Math.floor(r * r * 450);                       // 50..~500, skewed small
  const whale = Math.random() < 0.08 ? Math.floor(Math.random() * 1500) : 0; // ~8% big bets
  return base + whale;
}

// Asset filter only (does the bot's mandate cover this battle's assets?).
function botAllows(bot, battle) {
  const params = bot.params || {};
  if (Array.isArray(params.assetFilter) && params.assetFilter.length) {
    const assets = [battle.asset_a, battle.asset_b].filter(Boolean);
    return assets.some(a => params.assetFilter.includes(a));
  }
  return true;
}

// ── Per-bot view of fair value (heterogeneity → realistic microstructure) ────

// Stable per-bot bias in [-0.5, 0.5], derived from the wallet so each bot has a
// consistent "personality" tick to tick rather than re-rolling every time.
function botBias(bot) {
  const s = bot.wallet_address || "";
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
  return h / 100000 - 0.5;
}

// What THIS bot thinks the fair P(A) is, given the true signal pFair. Momentum
// archetypes amplify the move (overshoot), contrarians/mean-reversion fade it,
// value bots trust it — all plus a personal error + a little live jitter.
function perceivedProbA(pFair, bot) {
  if (pFair == null) return null;
  const dev = pFair - 0.5;
  let p;
  switch (bot.strategy_type) {
    case "momentum":
    case "momentum_underlying":
    case "late_sniper":
      p = 0.5 + dev * (1.3 + 0.4 * Math.random()); break;   // chase / overshoot
    case "contrarian":
    case "mean_reversion":
      p = 0.5 + dev * (0.2 + 0.3 * Math.random()); break;   // fade toward 50/50
    default:
      p = pFair; break;                                      // value: trust fair
  }
  p += botBias(bot) * 0.06 + (Math.random() - 0.5) * 0.05;  // estimation error + jitter
  return Math.min(0.96, Math.max(0.04, p));
}

// ── Live-price signal → fair odds ────────────────────────────────────────────

// One batched Binance call for every asset across all open battles. Returns
// { BTC: 64500, ETH: 1672, ... }. Empty {} on any failure → bots fall back to
// book-balancing, so a price outage degrades gracefully rather than breaking.
async function fetchPrices(battles) {
  const assets = new Set();
  for (const b of battles) {
    if (b.asset_a) assets.add(b.asset_a.toUpperCase());
    if (b.asset_b) assets.add(b.asset_b.toUpperCase());
  }
  const symbols = [...assets].map((a) => `${a}USDT`);
  if (!symbols.length) return {};
  try {
    const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(JSON.stringify(symbols))}`;
    const r = await fetch(url);
    if (!r.ok) { console.log("[house-bots] price fetch", r.status); return {}; }
    const rows = await r.json();
    const out = {};
    for (const row of (Array.isArray(rows) ? rows : [])) {
      out[row.symbol.replace(/USDT$/, "")] = Number(row.price);
    }
    return out;
  } catch (e) { console.error("[house-bots] price fetch failed", e); return {}; }
}

// Rough daily volatility per asset — used to scale how strongly a given % move
// should swing the odds. Bigger vol → the same move means less, so odds move
// more gradually. Default covers anything not listed.
const DAILY_VOL = { BTC: 0.025, ETH: 0.035, BNB: 0.035, SOL: 0.05, XRP: 0.04, ADA: 0.05, LINK: 0.05, UNI: 0.05, DOGE: 0.06, AVAX: 0.05, MATIC: 0.05 };
const dailyVol = (a) => DAILY_VOL[(a || "").toUpperCase()] ?? 0.04;
// Std-dev of the asset's return over the battle window (vol scales with √time).
function windowSigma(asset, startISO, endISO) {
  const mins = Math.max(1, (new Date(endISO).getTime() - new Date(startISO).getTime()) / 60000);
  return dailyVol(asset) * Math.sqrt(mins / 1440);
}
// Logistic approximation of the normal CDF (no erf in plain JS).
const normCdf = (x) => 1 / (1 + Math.exp(-1.702 * x));
const clampP = (p) => Math.min(0.94, Math.max(0.06, p));

// P(side A wins) given the live move so far and time remaining. Models the
// terminal return as current-return + a normal shock whose size shrinks as the
// clock runs out — so early it's near 50/50, and it converges toward 0/1 at close.
// Returns null when we can't price it (missing start/live price).
function fairProbA(b, price) {
  const a0 = Number(b.official_start_price_a);
  const pa = price[(b.asset_a || "").toUpperCase()];
  if (!a0 || !pa) return null;

  const now = Date.now();
  const t0 = new Date(b.start_time).getTime();
  const t1 = new Date(b.end_time).getTime();
  let f = (now - t0) / Math.max(1, t1 - t0);     // elapsed fraction
  f = Math.min(0.999, Math.max(0, f));
  const remaining = Math.max(0.02, 1 - f);        // floor so it converges, not diverges

  if (b.asset_b) {
    // Outperform: A wins if A's return beats B's return.
    const b0 = Number(b.official_start_price_b);
    const pb = price[(b.asset_b || "").toUpperCase()];
    if (!b0 || !pb) return null;
    const rRel = (pa - a0) / a0 - (pb - b0) / b0;
    const sigA = windowSigma(b.asset_a, b.start_time, b.end_time);
    const sigB = windowSigma(b.asset_b, b.start_time, b.end_time);
    const sig = Math.sqrt(sigA * sigA + sigB * sigB) || 0.01;
    return clampP(normCdf(rRel / (sig * Math.sqrt(remaining))));
  }
  // Up/down: A = up. r = return so far.
  const r = (pa - a0) / a0;
  const sig = windowSigma(b.asset_a, b.start_time, b.end_time) || 0.01;
  return clampP(normCdf(r / (sig * Math.sqrt(remaining))));
}

// ── Drip helpers (used by the BattleDripper Durable Object) ───────────────────

function elapsedFrac(startIso, endIso) {
  const t0 = new Date(startIso).getTime(), t1 = new Date(endIso).getTime();
  if (!(t1 > t0)) return 1;
  return Math.min(1, Math.max(0, (Date.now() - t0) / (t1 - t0)));
}
// Blend pool sentiment with the time-decayed fair value (must match the client +
// edge `liveProbA`) so a bot's locked price = the escalating price users see.
function liveBlendA(poolPctA, fair, elapsed) {
  if (fair == null) return poolPctA;
  const f = Math.min(1, Math.max(0, elapsed));
  const w = Math.min(0.95, 0.35 + 0.6 * f * f);
  return (1 - w) * poolPctA + w * fair * 100;
}

// One drip tick (~every 5s): trickle a bet into the emptiest open battles so
// every battle always has fresh action + growing volume.
async function dripOnce(env) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env;
  if (!SUPABASE_SERVICE_ROLE_KEY) { console.log("[drip] no service key — skipped"); return; }
  const h = SVC(env);

  // Operator kill switch.
  try {
    const cfgRes = await fetch(`${SUPABASE_URL}/rest/v1/economy_config?id=eq.1&select=bots_paused`, { headers: h });
    const cfg = await cfgRes.json();
    if (Array.isArray(cfg) && cfg[0]?.bots_paused === true) return;
  } catch { /* default to running */ }

  const nowIso = new Date().toISOString();
  const [botsRes, battlesRes, poolsRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/house_bots?active=eq.true&select=wallet_address,handle,strategy_type,params&limit=400`, { headers: h }),
    fetch(`${SUPABASE_URL}/rest/v1/battle_instances?status=eq.open&end_time=gt.${nowIso}&select=id,asset_a,asset_b,start_time,end_time,official_start_price_a,official_start_price_b&limit=80`, { headers: h }),
    // Aggregated open pools (per battle/side), summed server-side via the
    // open_battle_pools() RPC — reads only OPEN rows through the partial index
    // and returns ~160 rows instead of pulling up to 8,000 raw rows per tick.
    fetch(`${SUPABASE_URL}/rest/v1/rpc/open_battle_pools`, { method: "POST", headers: h, body: "{}" }),
  ]);
  const bots = await botsRes.json();
  const battles = await battlesRes.json();
  const poolRows = await poolsRes.json();
  if (!Array.isArray(bots) || !bots.length || !Array.isArray(battles) || !battles.length) return;

  // Current pool per battle (already summed in Postgres via the RPC).
  const pool = new Map();
  if (Array.isArray(poolRows)) {
    for (const r of poolRows) {
      const e = pool.get(r.battle_id) || { A: 0, B: 0 };
      e[r.side === "A" ? "A" : "B"] += Number(r.total || 0);
      pool.set(r.battle_id, e);
    }
  } else {
    // Fallback: open_battle_pools() not present yet (worker deployed before the
    // 0024 migration). Sum the raw open rows the old way so deploy order doesn't
    // matter — this path goes away as soon as the RPC exists.
    console.warn("[drip] open_battle_pools RPC unavailable — raw-scan fallback");
    const pr = await fetch(`${SUPABASE_URL}/rest/v1/predictions?status=eq.open&select=battle_id,side,stake&limit=8000`, { headers: h });
    const preds = await pr.json();
    for (const p of (Array.isArray(preds) ? preds : [])) {
      const e = pool.get(p.battle_id) || { A: 0, B: 0 };
      e[p.side === "A" ? "A" : "B"] += (p.stake || 0);
      pool.set(p.battle_id, e);
    }
  }

  // Emptiest battles first, so nothing sits at 0 for long.
  const ranked = battles
    .map((b) => ({ b, e: pool.get(b.id) || { A: 0, B: 0 } }))
    .sort((x, y) => (x.e.A + x.e.B) - (y.e.A + y.e.B))
    .slice(0, DRIP_BATTLES);

  const price = await fetchPrices(battles);
  let placed = 0;

  for (const { b, e } of ranked) {
    const cands = shuffle(bots.filter((bt) => botAllows(bt, b)));
    if (!cands.length) continue;
    const bot = cands[0];

    const pFair = fairProbA(b, price);
    const pBot = perceivedProbA(pFair, bot);
    const total = e.A + e.B;
    const pCur = total > 0 ? e.A / total : 0.5;

    let side;
    if (pBot == null) side = e.A <= e.B ? "A" : "B";
    else if (Math.random() < 0.1) side = Math.random() < 0.5 ? "A" : "B";
    else side = pCur < pBot ? "A" : "B";

    // Lock at the live model price (pool + fair + time-decay), matching the UI.
    const elapsed = elapsedFrac(b.start_time, b.end_time);
    const liveA = liveBlendA(total > 0 ? pCur * 100 : 50, pFair, elapsed);
    const sidePct = side === "A" ? liveA : 100 - liveA;
    const lockedPct = Math.min(MAX_PCT, Math.max(MIN_PCT, Math.round(sidePct)));

    let stake = variedStake();
    if (pBot != null) {
      const edge = Math.abs(pBot - pCur);
      if (edge > 0.1) stake = Math.round(stake * (1 + Math.min(1.5, edge * 4)));
    }

    // Per-second idempotency bucket → a bot can re-bet a battle on later ticks
    // (sustains flow) but never double-fires within one tick.
    const idem = `drip:${bot.wallet_address}:${b.id}:${Math.floor(Date.now() / 1000)}`;
    const debit = await fetch(`${SUPABASE_URL}/rest/v1/rpc/debit_balance`, {
      method: "POST", headers: h,
      body: JSON.stringify({ p_wallet: bot.wallet_address, p_amount: stake, p_reason: "prediction_stake", p_idempotency_key: idem }),
    });
    if (!debit.ok) continue; // insufficient balance or dup — skip
    const ins = await fetch(`${SUPABASE_URL}/rest/v1/predictions`, {
      method: "POST", headers: { ...h, "Prefer": "resolution=ignore-duplicates" },
      body: JSON.stringify({ battle_id: b.id, wallet_address: bot.wallet_address, side, stake, locked_pct: lockedPct, idempotency_key: idem }),
    });
    if (ins.ok) { placed++; if (side === "A") e.A += stake; else e.B += stake; }
  }
  console.log(`[drip] placed ${placed} across ${ranked.length} battles`);
}

// Top up any active bot that's run low, so constant betting never drains the
// roster to zero. The server-side function uses a 10-min idempotency bucket, so
// calling this often is safe (it only actually credits a given bot once / 10min).
async function maybeAutoFund(env) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/topup_low_bots`, {
    method: "POST", headers: SVC(env),
    body: JSON.stringify({ p_floor: AUTOFUND_FLOOR, p_target: AUTOFUND_TARGET }),
  });
  if (!r.ok) console.log("[autofund]", r.status, (await r.text()).slice(0, 120));
}
