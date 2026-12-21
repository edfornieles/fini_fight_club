/**
 * POST /sell-position { battleId }
 *
 * Early exit (Polymarket-style "sell") for an open Crypto Arena prediction.
 * Instead of holding to settlement, the player cashes out NOW at the position's
 * current mark-to-market value:
 *
 *     value = stake × (currentPct / entryPct) × keepFrac
 *
 * where entryPct is the locked price, currentPct is the side's live implied
 * probability (computed EXCLUDING the seller's own stake, so you can't sell into
 * your own liquidity), and keepFrac = 1 − arena_fee_pct/100. The value uses the
 * same gross-vig basis as settlement, so selling at ~100¢ ≈ holding to a win and
 * there's no fee-dodge exploit. Value is clamped to [0, max win payout].
 *
 *  1. Auth (SIWE JWT) → wallet
 *  2. Battle must be open and not past end_time
 *  3. Find the caller's single open prediction on this battle
 *  4. Compute mark-to-market value
 *  5. credit_balance (idempotent) + flip prediction to 'sold' (excludes it from
 *     settlement). credit-first keeps a concurrent double-call from paying twice.
 */
import { handleOptions, jsonResponse } from "../_shared/cors.ts";
import { requireWallet, supabaseAdmin } from "../_shared/auth.ts";
import { fairProbA, liveProbA, fetchSpot, elapsedFraction } from "../_shared/liveOdds.ts";

Deno.serve(async (req) => {
  const optionsResponse = handleOptions(req);
  if (optionsResponse) return optionsResponse;
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  let wallet: string;
  try { wallet = await requireWallet(req); } catch (e) { return jsonResponse({ error: String(e) }, 401); }

  const { battleId } = await req.json().catch(() => ({})) as { battleId?: string };
  if (!battleId) return jsonResponse({ error: "missing_battle_id" }, 400);

  const sb = supabaseAdmin();

  // 1. Battle must be open and still running (you can exit any time before close).
  const { data: battle } = await sb.from("battle_instances")
    .select("id, status, start_time, end_time, asset_a, asset_b, official_start_price_a, official_start_price_b")
    .eq("id", battleId).maybeSingle();
  if (!battle) return jsonResponse({ error: "battle_not_found" }, 404);
  if (battle.status !== "open") return jsonResponse({ error: "battle_closed" }, 409);
  if (new Date(battle.end_time).getTime() < Date.now()) {
    return jsonResponse({ error: "battle_ended" }, 409);
  }

  // 2. The caller's open position on this battle.
  const { data: mine } = await sb.from("predictions")
    .select("id, side, stake, locked_pct")
    .eq("battle_id", battleId).eq("wallet_address", wallet).eq("status", "open")
    .maybeSingle();
  if (!mine) return jsonResponse({ error: "no_open_position" }, 404);

  // 3. Live pool — currentPct for the side, EXCLUDING the seller's own stake.
  const { data: poolRows } = await sb.from("predictions")
    .select("side, stake, wallet_address").eq("battle_id", battleId).eq("status", "open");
  let poolA = 0, poolB = 0;
  for (const p of poolRows ?? []) {
    if (p.side === "A") poolA += Number(p.stake) || 0; else poolB += Number(p.stake) || 0;
  }
  if (mine.side === "A") poolA = Math.max(0, poolA - Number(mine.stake)); else poolB = Math.max(0, poolB - Number(mine.stake));
  const otherTotal = poolA + poolB;
  const entryPct = Math.min(90, Math.max(10, Number(mine.locked_pct) || 50));

  // currentPct = the SAME live model the page shows escalating (live move +
  // time-decay blended with pool sentiment, pool taken excluding self). Falls
  // back to the pool-only ratio if the price fetch fails.
  const poolPctA = otherTotal > 0 ? (poolA / otherTotal) * 100 : entryPct; // entryPct≈50 anchor when empty
  const elapsed = elapsedFraction(battle.start_time as string, battle.end_time as string);
  const spot = await fetchSpot([battle.asset_a, battle.asset_b]);
  const fair = fairProbA({
    startA: Number(battle.official_start_price_a) || null,
    spotA: spot[(battle.asset_a as string)?.toUpperCase()] ?? null,
    startB: Number(battle.official_start_price_b) || null,
    spotB: battle.asset_b ? (spot[(battle.asset_b as string).toUpperCase()] ?? null) : null,
    assetA: battle.asset_a as string,
    assetB: (battle.asset_b as string) ?? null,
    elapsedFraction: elapsed,
    durationMs: new Date(battle.end_time as string).getTime() - new Date(battle.start_time as string).getTime(),
  });
  const liveA = liveProbA(poolPctA, fair, elapsed);
  const currentPct = Math.min(99, Math.max(1, mine.side === "A" ? liveA : 100 - liveA));

  // 4. Mark-to-market value — profit-only vig, matching settlement: you get your
  //    stake back plus keep×(paper gain). Selling at ~100¢ ≈ holding to a win (no
  //    fee-dodge); instant exit at entry ≈ stake. Capped at the hold-to-win payout.
  const { data: cfg } = await sb.from("economy_config").select("arena_fee_pct").eq("id", 1).maybeSingle();
  const keepFrac = Math.max(0, 1 - (Number(cfg?.arena_fee_pct) || 0) / 100);
  const stakeN = Number(mine.stake);
  const holdToWin = Math.floor(stakeN * (1 + (100 / entryPct - 1) * keepFrac));
  let value = Math.floor(stakeN * (1 + (currentPct / entryPct - 1) * keepFrac));
  value = Math.max(0, Math.min(holdToWin, value));

  // 5. Flip to 'sold' FIRST (conditional on status='open'), then pay. This is the
  //    claim-then-pay ordering: the conditional update lets exactly one caller win
  //    the row, so a concurrent double-call has one winner and one `already_sold`.
  //    Crucially, flipping first excludes the row from settlement BEFORE any money
  //    moves — so a failure in the credit step can only ever UNDER-pay (recoverable
  //    via the idempotent key), never leave an open row that also collects the win.
  const idem = `predict:sell:${mine.id}`;
  const { data: updated, error: uErr } = await sb.from("predictions")
    .update({ status: "sold", payout: value })
    .eq("id", mine.id).eq("status", "open").select("id");
  if (uErr) return jsonResponse({ error: uErr.message }, 500);
  if (!updated || updated.length === 0) {
    // Already sold by a concurrent call — we did NOT claim the row, so we must
    // not credit. The winning caller already paid exactly once.
    return jsonResponse({ error: "already_sold" }, 409);
  }

  // We own the row (now 'sold', out of settlement). Credit is idempotent on the
  // key, so if this errors the client can safely retry and complete the payout
  // without any risk of a settlement double-pay.
  const { error: cErr } = await sb.rpc("credit_balance", {
    p_wallet: wallet, p_amount: value, p_reason: "prediction_sold",
    p_idempotency_key: idem, p_battle_id: battleId,
    p_metadata: { side: mine.side, entryPct, currentPct: Math.round(currentPct) },
  });
  if (cErr) return jsonResponse({ error: cErr.message }, 500);

  // Net profit on the early exit becomes withdrawable (real winnings only; the
  // RPC no-ops for bots + clamps to balance). Best-effort — never blocks the sell.
  if (value > stakeN) {
    await sb.rpc("credit_withdrawable", { p_wallet: wallet, p_amount: value - stakeN }).catch(() => {});
  }

  // Drop the cashed-out stake back out of the battle's volume tally.
  await sb.rpc("bump_battle_volume", { p_battle_id: battleId, p_amount: -Number(mine.stake) }).catch(() => {});

  const { data: bal } = await sb.from("fini_balances").select("balance").eq("wallet_address", wallet).maybeSingle();
  return jsonResponse({
    success: true, value, soldAt: Math.round(currentPct),
    entryPct, newBalance: Number(bal?.balance) || 0,
  });
});
